package org.balamitra.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Balamitra for Android: a thin WebView shell around the Balamitra web app.
 *
 * The app holds no data and no secrets of its own. On first start it asks for the address of a Balamitra
 * server (a hosted HTTPS address, or a laptop on the same Wi-Fi), checks that the server answers
 * /api/health as Balamitra, remembers it, and then shows that server's pages. All records stay on the server.
 *
 * Native help the web page gets through window.BalamitraAndroid:
 *  - shareFile(name, text, mime): saves an export to Downloads/Balamitra (Android 10+) and opens the share sheet;
 *    a WebView cannot download blob: files by itself.
 *  - print(title): opens Android's print screen for the current page, which also offers "Save as PDF".
 *  - connect(url) / savedUrl() / defaultUrl() / forget(): used by the start screen.
 * Photo inputs with capture="environment" open the camera; the photo is handed back to the page.
 */
public class MainActivity extends Activity {
    static final String PREFS = "balamitra";
    static final String KEY_URL = "serverUrl";
    static final String LAUNCHER = "file:///android_asset/launcher.html";
    static final int REQ_FILE = 1;
    static final int REQ_CAMERA_PERMISSION = 2;

    private WebView web;
    private ValueCallback<Uri[]> pendingChooser;
    private WebChromeClient.FileChooserParams pendingParams;
    private Uri pendingPhoto;
    private String serverOrigin;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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

        String saved = prefs().getString(KEY_URL, "");
        if (!saved.isEmpty()) serverOrigin = originOf(saved);
        // On a fresh start with a saved server, the start screen connects by itself.
        web.loadUrl(LAUNCHER + (savedInstanceState == null && !saved.isEmpty() ? "?auto=1" : ""));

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
        String url = web.getUrl();
        if (web.canGoBack()) web.goBack();
        else if (url != null && !url.startsWith(LAUNCHER)) web.loadUrl(LAUNCHER);
        else finish();
    }

    private SharedPreferences prefs() { return getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static String originOf(String url) {
        Uri u = Uri.parse(url);
        return u.getScheme() + "://" + u.getHost() + (u.getPort() > 0 ? ":" + u.getPort() : "");
    }

    /** "192.168.1.5:3000" -> "http://192.168.1.5:3000". Returns null when it is not a usable web address. */
    static String normalise(String raw) {
        if (raw == null) return null;
        String s = raw.trim();
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        if (s.isEmpty()) return null;
        if (!s.matches("(?i)^https?://.*")) s = "http://" + s;
        Uri u = Uri.parse(s);
        if (u.getHost() == null || u.getHost().isEmpty()) return null;
        return s;
    }

    private void callJs(String fn, boolean ok, String message) {
        String js = "window." + fn + " && window." + fn + "(" + ok + "," + JSONObject.quote(message) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    // ---------------- pages ----------------
    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            String url = request.getUrl().toString();
            if (url.startsWith(LAUNCHER)) return false;
            if (serverOrigin != null && (url.startsWith(serverOrigin + "/") || url.equals(serverOrigin))) return false;
            // Anything else (help links, government portals) opens in the phone's browser.
            try { startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl())); } catch (ActivityNotFoundException ignored) { }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            String url = request.getUrl().toString();
            if (url.startsWith(LAUNCHER)) return;
            view.loadUrl(LAUNCHER + "?error=" + Uri.encode("Could not reach the Balamitra server (" + error.getDescription() + "). Check the Wi-Fi or the address."));
        }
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
        public String savedUrl() { return prefs().getString(KEY_URL, ""); }

        @JavascriptInterface
        public String defaultUrl() { return BuildConfig.DEFAULT_SERVER_URL; }

        @JavascriptInterface
        public String version() { return BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + ")"; }

        @JavascriptInterface
        public void forget() { prefs().edit().remove(KEY_URL).apply(); serverOrigin = null; }

        /** Checks that the address answers as a Balamitra server, then opens it. Result goes to window.onConnectResult. */
        @JavascriptInterface
        public void connect(String raw) {
            final String url = normalise(raw);
            if (url == null) { callJs("onConnectResult", false, "Enter the server address, for example 192.168.1.20:3000"); return; }
            new Thread(() -> {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(url + "/api/health").openConnection();
                    c.setConnectTimeout(7000);
                    c.setReadTimeout(7000);
                    int code = c.getResponseCode();
                    String body = code == 200 ? read(c.getInputStream()) : "";
                    if (code != 200 || !body.contains("Balamitra")) {
                        callJs("onConnectResult", false, "That address answered, but it is not a Balamitra server (HTTP " + code + ").");
                        return;
                    }
                    prefs().edit().putString(KEY_URL, url).apply();
                    serverOrigin = originOf(url);
                    callJs("onConnectResult", true, url);
                    runOnUiThread(() -> web.loadUrl(url + "/"));
                } catch (Exception e) {
                    callJs("onConnectResult", false, "Could not reach " + url + ". Is the phone on the same Wi-Fi and the server running? (" + e.getClass().getSimpleName() + ")");
                } finally {
                    if (c != null) c.disconnect();
                }
            }).start();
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

    private static String read(InputStream in) throws java.io.IOException {
        byte[] buf = new byte[4096];
        StringBuilder sb = new StringBuilder();
        int n, total = 0;
        while ((n = in.read(buf)) > 0 && total < 65536) { sb.append(new String(buf, 0, n, StandardCharsets.UTF_8)); total += n; }
        return sb.toString();
    }
}
