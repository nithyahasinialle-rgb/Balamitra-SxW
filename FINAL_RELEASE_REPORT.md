# Final release report: Balamitra for Android

## Artifact

| Field | Value |
|---|---|
| File | `release/Balamitra.apk` |
| Size | 973,461 bytes (951 KB) |
| SHA-256 | `40cfcddbaed6502c210e1ffd8735af411ca8dad8b69cdb652e70cf993a72db0b` |
| Package id | `org.balamitra.app` |
| App name | Balamitra |
| Version name / code | 1.1.0 / 2 |
| Min SDK / target SDK / compile SDK | 24 (Android 7.0) / 36 (Android 16) / 36 |
| Build type | debug |
| Signing | Android debug certificate (`CN=Android Debug`), APK Signature Scheme v2, verified by `apksigner verify` |
| Built | 10 Dec 2026, 12:07 IST |
| Toolchain | Gradle 8.14, Android Gradle Plugin 8.11.1, JDK 21, build-tools 36.1.0, Node 24 for the web bundle |
| Permissions | INTERNET, ACCESS_NETWORK_STATE, CAMERA (camera hardware optional) |
| Third-party libraries | None |

## A standalone app

The app needs no server, no address and no internet. It opens straight to the Balamitra sign-in screen.

**How it works:**
- `scripts/build-mobile.js` packs the web app (`public/`) and the server code (`server.js`, `src/`) into the APK's `assets/www`.
  - It is a small CommonJS bundler with no dependencies.
  - Gradle runs it before every Android build.
- The server code runs **inside the app**, unchanged, on small stand-ins:
  - `mobile/shims/express.js`: routing, mounted routers, async handlers and error handlers;
  - `mobile/shims/node.js`: `fs`, `path`, `crypto` and `process`.
- `mobile/bridge.js` answers the page's `/api/...` requests from that code, so the same routes, role checks, validation, voice commands, registers and reports run on the phone.
- The pages are served from the APK under a private address (`https://app.balamitra.local/`), which never goes to the network.

**Data:**
- Records are saved on the phone in a private file in the app's storage (`files/balamitra.json`).
  - It is written to a temporary file and then swapped in.
  - It is saved within 300 ms of a change and again when the app goes to the background.
- Sign-in lasts until sign-out or 12 hours, also across app restarts.
- Each phone has its own records. There is no sync between phones; that needs the server version.
- Uninstalling the app or clearing its data deletes the records.

**Other behaviour:**
- **Passwords on the phone** are hashed with salted, iterated SHA-256, because scrypt is not available in the WebView. The server version still uses scrypt. The demo users and the `balamitra-demo` password are part of the sample data, not a secret.
- **Native help:**
  - CSV export saves to Downloads/Balamitra (Android 10+) and opens the share sheet.
  - Print / PDF opens Android's print screen.
  - Photo observation opens the camera.
- **Voice:** the keyboard's mic or the Wispr Flow Bubble. The web page's own mic button is hidden, because the WebView has no speech recognition. Wispr Flow itself needs internet; the app does not.
- **Layout:** the back button goes back, then exits. Content stays clear of the status bar, notches and keyboard. The app has its own icon and splash screen.

## Why a debug build

No release keystore exists for this project, and none was invented.
- A debug-signed APK installs on any phone with "Install unknown apps" allowed.
- It cannot go to the Play Store.

To sign a release, the owner creates a keystore once and keeps it safe:

```powershell
keytool -genkeypair -v -keystore balamitra-release.jks -alias balamitra -keyalg RSA -keysize 4096 -validity 10000
```

Then build with the keystore supplied through environment variables, which `android/app/build.gradle` reads:

```powershell
$env:BALAMITRA_KEYSTORE="C:\keys\balamitra-release.jks"; $env:BALAMITRA_KEYSTORE_PASSWORD="…"; $env:BALAMITRA_KEY_ALIAS="balamitra"; $env:BALAMITRA_KEY_PASSWORD="…"; cd android; .\gradlew.bat assembleRelease
```

## Verification

| Check | Result |
|---|---|
| `gradlew assembleDebug` (offline, runs the web bundle first) | BUILD SUCCESSFUL |
| `aapt dump badging` | Package, versions, SDKs, label and permissions as above |
| `apksigner verify` | Verifies (v2 scheme) |
| APK contents scanned for addresses and keys | The only "localhost" is a log line inside `app.listen`, which never runs in the app. No keys or secrets |
| **The bundled app with no server**, in Chromium (412 px, files served by a plain static file server, so any `/api` request would fail) | See the items below. No page errors, and no `/api` request left the page |
| `npm test` (server version) | 42 of 42 pass |
| **Installation on a phone or emulator** | **Not performed.** `adb devices` lists no device, and no emulator image is installed |

The Chromium check of the bundled app covered:
- **Worker:** all 6 tabs; a voice command ("Ananya weight 8.4 kg") saved and was still there after a reload.
- **Photo observation:** saved with its photo; the duplicate feature was removed; "automated model: not enabled".
- **Dual-role user:** 7 tabs, still signed in after a restart.
- **Teacher:** 4 tabs; 403 on maternal records.
- **Errors:** wrong password 401, malformed JSON 400, unknown route 404.
- **Exports:** Poshan CSV and the Telugu monthly report work.

## Install and check on a phone

1. Copy `Balamitra.apk` to the phone and tap it, or install it from a computer:
   ```powershell
   C:\android_sdk\platform-tools\adb.exe install -r "release\Balamitra.apk"
   ```
2. Open Balamitra. It should go straight to sign-in.
3. Check:
   - both roles;
   - a voice command through the Wispr Flow Bubble;
   - a photo in Observe;
   - Share CSV;
   - Print / PDF;
   - closing and reopening the app (still signed in, records kept);
   - airplane mode (everything except Wispr Flow still works).
