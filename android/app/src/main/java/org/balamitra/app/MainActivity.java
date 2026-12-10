package org.balamitra.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.view.View;
import android.view.WindowInsets;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Balamitra for Android: a standalone app. The Balamitra web app and its server code are packed inside the APK
 * (assets/www, built by scripts/build-mobile.js) and run entirely on the phone. No server, no address, no internet.
 *
 * The pages are served to the WebView from the APK under a private https address (https://app.balamitra.local/)
 * that never touches the network. The server code runs inside the page and keeps its records in a private file
 * in an on-device SQLite database (LocalDb) through dbLoad/dbSave below.
 *
 * Native help the web page gets through window.BalamitraAndroid:
 *  - dbLoad() / dbSave(payload): the app's records in SQLite (private to the app, see LocalDb);
 *  - wisprStatus() / openWispr() / openWisprStore(): whether Wispr Flow is installed, and opening it or its
 *    Play Store page. Wispr Flow offers no SDK or intent for other apps to start a dictation; it dictates through
 *    its own Flow Bubble into whichever text box is focused, so Balamitra only focuses its command box for it;
 *  - showKeyboard() / online(): show the keyboard for the focused box (the Flow Bubble appears with it), and
 *    whether the phone has internet (Wispr Flow needs it; Balamitra itself does not);
 *  - shareFile(name, text, mime): saves an export to Downloads/Balamitra (Android 10+) and opens the share sheet;
 *  - print(title): Android's print screen for the page, which also offers "Save as PDF".
 * Photo inputs with capture="environment" open the camera; the photo is handed back to the page.
 */
public class MainActivity extends Activity {
    static final String HOST = "app.balamitra.local";
    static final String HOME = "https://" + HOST + "/";
    static final String WISPR_PACKAGE = "com.wispr.flowapp"; // Wispr Flow on Google Play
    static final int REQ_FILE = 1;
    static final int REQ_CAMERA_PERMISSION = 2;
    static final int REQ_MIC_PERMISSION = 3;

    private WebView web;
    private ValueCallback<Uri[]> pendingChooser;
    private WebChromeClient.FileChooserParams pendingParams;
    private Uri pendingPhoto;
    private LocalDb db;
    private VoiceInput voice;
    private String micLang = "en-IN";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        db = new LocalDb(this);
        FrameLayout root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        keepClearOfSystemBars(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setUserAgentString(s.getUserAgentString() + " BalamitraAndroid/" + BuildConfig.VERSION_NAME);
        web.addJavascriptInterface(new Bridge(), "BalamitraAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        if (savedInstanceState == null || !restoreWeb(savedInstanceState)) web.loadUrl(HOME);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    /** Android 15+ draws apps edge to edge; pad the content so it is not hidden under the status bar or keyboard. */
    private void keepClearOfSystemBars(View root) {
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { goBack(); } // Android 12 and below

    private void goBack() {
        if (web.canGoBack()) web.goBack();
        else finish();
    }

    private boolean restoreWeb(Bundle state) {
        return web.restoreState(state) != null;
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    // ---------------- pages ----------------
    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (HOST.equals(request.getUrl().getHost())) return false;
            // Anything else (help links, government portals) opens in the phone's browser.
            try { startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl())); } catch (ActivityNotFoundException ignored) { }
            return true;
        }

        /** Serves the app's own pages from the APK. Nothing for this address ever goes to the network. */
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath();
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            headers.put("X-Content-Type-Options", "nosniff");
            if (path.contains("..")) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
            try {
                InputStream in = getAssets().open("www" + path);
                return new WebResourceResponse(mimeFor(path), "utf-8", 200, "OK", headers, in);
            } catch (java.io.IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
            }
        }
    }

    static String mimeFor(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    // ---------------- photos ----------------
    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (pendingChooser != null) pendingChooser.onReceiveValue(null);
            pendingChooser = callback;
            pendingParams = params;
            if (params.isCaptureEnabled() && getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) {
                if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_PERMISSION);
                } else {
                    openCamera();
                }
            } else {
                openPicker();
            }
            return true;
        }
    }

    private void openCamera() {
        pendingPhoto = CaptureProvider.uriFor("photo-" + System.currentTimeMillis() + ".jpg");
        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        i.putExtra(MediaStore.EXTRA_OUTPUT, pendingPhoto);
        i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { startActivityForResult(i, REQ_FILE); }
        catch (ActivityNotFoundException e) { pendingPhoto = null; openPicker(); }
    }

    private void openPicker() {
        pendingPhoto = null;
        try { startActivityForResult(pendingParams.createIntent(), REQ_FILE); }
        catch (ActivityNotFoundException e) { finishChooser(null); }
    }

    private void finishChooser(Uri[] result) {
        if (pendingChooser != null) pendingChooser.onReceiveValue(result);
        pendingChooser = null;
        pendingParams = null;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == REQ_MIC_PERMISSION) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) voice().start(micLang);
            else voice().send("error", "permission", 9);
            return;
        }
        if (requestCode != REQ_CAMERA_PERMISSION) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) openCamera();
        else { Toast.makeText(this, "Camera not allowed. Choose a saved photo instead.", Toast.LENGTH_LONG).show(); openPicker(); }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_FILE) return;
        if (pendingPhoto != null) finishChooser(resultCode == RESULT_OK ? new Uri[]{pendingPhoto} : null);
        else finishChooser(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
        pendingPhoto = null;
    }

    // ---------------- bridge for the web page ----------------
    private class Bridge {
        @JavascriptInterface
        public String version() { return BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + ")"; }

        // ---- on-device database ----
        @JavascriptInterface
        public String dbLoad() { return db.loadAll(); }

        @JavascriptInterface
        public boolean dbSave(String payload) { return db.save(payload); }

        /** Records saved by version 1.1.0 (a JSON file), read once on the first start after the update. */
        @JavascriptInterface
        public String legacyData() {
            File f = LocalDb.legacyFile(MainActivity.this);
            if (!f.exists()) return "";
            try (InputStream in = new java.io.FileInputStream(f)) { return read(in, Integer.MAX_VALUE); }
            catch (Exception e) { return ""; }
        }

        /** Called after the legacy records are safely in SQLite. */
        @JavascriptInterface
        public void legacyMigrated() {
            File f = LocalDb.legacyFile(MainActivity.this);
            if (f.exists()) f.renameTo(new File(getFilesDir(), "balamitra.json.migrated"));
        }

        @JavascriptInterface
        public void dbClear() { db.clear(); }

        // ---- one-tap listening: Android's speech recognition (not Wispr Flow) ----
        @JavascriptInterface
        public boolean speechAvailable() { return android.speech.SpeechRecognizer.isRecognitionAvailable(MainActivity.this); }

        @JavascriptInterface
        public void startListening(String lang) {
            runOnUiThread(() -> {
                micLang = lang == null || lang.isEmpty() ? "en-IN" : lang;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC_PERMISSION);
                else voice().start(micLang);
            });
        }

        @JavascriptInterface
        public void stopListening() { runOnUiThread(() -> { if (voice != null) voice.stop(); }); }

        // ---- Wispr Flow (an input method of its own; Balamitra cannot start its recording) ----
        @JavascriptInterface
        public String wisprStatus() {
            boolean installed;
            try { getPackageManager().getPackageInfo(WISPR_PACKAGE, 0); installed = true; }
            catch (PackageManager.NameNotFoundException e) { installed = false; }
            return "{\"installed\":" + installed + ",\"androidOk\":" + (Build.VERSION.SDK_INT >= 33) + ",\"sdk\":" + Build.VERSION.SDK_INT + "}";
        }

        @JavascriptInterface
        public void openWispr() {
            runOnUiThread(() -> {
                Intent i = getPackageManager().getLaunchIntentForPackage(WISPR_PACKAGE);
                if (i != null) startActivity(i); else openStore();
            });
        }

        @JavascriptInterface
        public void openWisprStore() { runOnUiThread(MainActivity.this::openStore); }

        @JavascriptInterface
        public void showKeyboard() {
            runOnUiThread(() -> {
                web.requestFocus();
                InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT);
            });
        }

        @JavascriptInterface
        public boolean online() {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        }

        /** Saves an export and opens the share sheet (WhatsApp, Drive, e-mail, Files). */
        @JavascriptInterface
        public void shareFile(String name, String text, String mime) {
            final String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            final String type = mime == null || mime.isEmpty() ? "text/plain" : mime;
            new Thread(() -> {
                try {
                    byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
                    File f = new File(CaptureProvider.dir(MainActivity.this), safe);
                    try (OutputStream o = new FileOutputStream(f)) { o.write(bytes); }
                    boolean inDownloads = saveToDownloads(safe, type, bytes);
                    runOnUiThread(() -> {
                        if (inDownloads) Toast.makeText(MainActivity.this, "Saved to Downloads/Balamitra: " + safe, Toast.LENGTH_LONG).show();
                        Intent send = new Intent(Intent.ACTION_SEND);
                        send.setType(type);
                        send.putExtra(Intent.EXTRA_STREAM, CaptureProvider.uriFor(safe));
                        send.putExtra(Intent.EXTRA_SUBJECT, safe);
                        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        try { startActivity(Intent.createChooser(send, "Share " + safe)); } catch (ActivityNotFoundException ignored) { }
                    });
                } catch (Exception e) {
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not save the file.", Toast.LENGTH_LONG).show());
                }
            }).start();
        }

        /** Android's print screen for the page on show; it also offers "Save as PDF". */
        @JavascriptInterface
        public void print(String title) {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                String t = title == null || title.isEmpty() ? "Balamitra" : title;
                pm.print(t, web.createPrintDocumentAdapter(t), null);
            });
        }
    }

    private VoiceInput voice() { if (voice == null) voice = new VoiceInput(this, web); return voice; }

    @Override
    protected void onPause() {
        super.onPause();
        if (voice != null) voice.stop(); // never keep the microphone on in the background
    }

    private void openStore() {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + WISPR_PACKAGE))); }
        catch (ActivityNotFoundException e) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + WISPR_PACKAGE))); }
            catch (ActivityNotFoundException ignored) { }
        }
    }

    private boolean saveToDownloads(String name, String mime, byte[] bytes) {
        if (Build.VERSION.SDK_INT < 29) return false; // older phones: the share sheet still works
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, mime);
            v.put(MediaStore.Downloads.RELATIVE_PATH, "Download/Balamitra");
            Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) return false;
            try (OutputStream o = getContentResolver().openOutputStream(u)) { if (o == null) return false; o.write(bytes); }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static String read(InputStream in, int limit) throws java.io.IOException {
        java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0 && b.size() < limit) b.write(buf, 0, n);
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }
}
