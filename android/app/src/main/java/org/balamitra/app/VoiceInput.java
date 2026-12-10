package org.balamitra.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.webkit.WebView;

import org.json.JSONObject;

import java.util.ArrayList;

/**
 * One-tap listening for the Balamitra mic button, using Android's own speech recognition service
 * (android.speech.SpeechRecognizer, normally Google's speech service on the phone).
 *
 * This is the phone's speech recognition, not Wispr Flow: Wispr Flow offers no way for another app to start a
 * dictation, so it stays available separately through its Flow Bubble on the keyboard. The page is told which
 * engine is listening and never shows this as Wispr.
 *
 * Audio goes to the phone's speech service only while the mic button is on, and Balamitra never stores audio.
 * Whether recognition works offline depends on the phone (offline language packs); the page says so.
 *
 * Events go to the page as window.BMVoice.onEvent({type, ...}):
 *   ready, speaking, partial {text}, final {text}, end, error {code, message}.
 */
class VoiceInput {
    private final Activity act;
    private final WebView web;
    private SpeechRecognizer rec;
    private String pendingLang;

    VoiceInput(Activity act, WebView web) { this.act = act; this.web = web; }

    boolean available() { return SpeechRecognizer.isRecognitionAvailable(act); }

    /** Called on the UI thread once the microphone permission is granted. */
    void start(String lang) {
        stop();
        pendingLang = lang;
        rec = SpeechRecognizer.createSpeechRecognizer(act);
        rec.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle b) { send("ready", null, 0); }
            @Override public void onBeginningOfSpeech() { send("speaking", null, 0); }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onError(int code) { send("error", message(code), code); release(); }
            @Override public void onResults(Bundle b) { send("final", best(b), 0); send("end", null, 0); release(); }
            @Override public void onPartialResults(Bundle b) { String t = best(b); if (t != null && !t.isEmpty()) send("partial", t, 0); }
            @Override public void onEvent(int t, Bundle b) { }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1800L);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName());
        rec.startListening(i);
    }

    void stop() {
        if (rec != null) { try { rec.cancel(); } catch (Exception ignored) { } release(); }
    }

    private void release() {
        if (rec != null) { try { rec.destroy(); } catch (Exception ignored) { } rec = null; }
    }

    private static String best(Bundle b) {
        ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return r == null || r.isEmpty() ? "" : r.get(0);
    }

    private static String message(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "nothing-heard";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_SERVER: return "network";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "permission";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "busy";
            case 12: case 13: return "language"; // ERROR_LANGUAGE_NOT_SUPPORTED / ERROR_LANGUAGE_UNAVAILABLE (API 31+)
            default: return "other";
        }
    }

    void send(String type, String text, int code) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", type);
            if (text != null) o.put(type.equals("error") ? "message" : "text", text);
            if (code != 0) o.put("code", code);
            final String js = "window.BMVoice&&BMVoice.onEvent(" + o + ")";
            act.runOnUiThread(() -> web.evaluateJavascript(js, null));
        } catch (Exception ignored) { }
    }

    String pendingLang() { return pendingLang; }
}
