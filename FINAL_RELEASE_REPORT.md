# Final release report: Balamitra for Android

## Artifact

| Field | Value |
|---|---|
| File | `release/Balamitra.apk` |
| Size | 158,759 bytes (155 KB) |
| SHA-256 | `8269fa53c69d33dbef8240aa3734c6cfa789fdf0a344be19a2ff56d20074f559` |
| Package id | `org.balamitra.app` |
| App name | Balamitra |
| Version name / code | 1.0.0 / 1 |
| Min SDK / target SDK / compile SDK | 24 (Android 7.0) / 36 (Android 16) / 36 |
| Build type | debug |
| Signing | Android debug certificate (`CN=Android Debug`), APK Signature Scheme v2, verified by `apksigner verify` |
| Built | 9 Dec 2026, 22:55 IST |
| Toolchain | Gradle 8.14, Android Gradle Plugin 8.11.1, JDK 21, build-tools 36.1.0 |
| Permissions | INTERNET, ACCESS_NETWORK_STATE, CAMERA (camera hardware optional) |
| Third-party libraries | None (Android framework only) |

## Why a debug build

No release keystore exists for this project, and none was invented.
- `assembleRelease` was also built, but it is unsigned and cannot be installed.
- A debug-signed APK installs on any phone with "Install unknown apps" allowed. It is right for the finale demo, but it cannot go to the Play Store.

To produce a signed release, the owner creates a keystore once and keeps it safe, because losing it means the app can never be updated:

```powershell
keytool -genkeypair -v -keystore balamitra-release.jks -alias balamitra -keyalg RSA -keysize 4096 -validity 10000
```

Then build with the keystore supplied through environment variables. `android/app/build.gradle` reads these variables; nothing secret is stored in the repository.

```powershell
$env:BALAMITRA_KEYSTORE="C:\keys\balamitra-release.jks"; $env:BALAMITRA_KEYSTORE_PASSWORD="…"; $env:BALAMITRA_KEY_ALIAS="balamitra"; $env:BALAMITRA_KEY_PASSWORD="…"; cd android; .\gradlew.bat assembleRelease
```

## How the app is built

The app is a native Android WebView shell in `android/`: two Java classes, no Capacitor and no npm packages. That was the least disruptive option:
- the web app and server are unchanged;
- one codebase serves the browser and the phone;
- the APK is 155 KB.

### Start screen

- Asks for the Balamitra server address:
  - a hosted HTTPS address;
  - or a laptop on the same Wi-Fi, such as `192.168.1.20:3000`.
- Checks that `/api/health` answers as Balamitra, then remembers the address and connects automatically next time.
- "Use a different server" clears the address.

**No localhost and no server address is built in.** A default address can be pre-filled at build time with `BALAMITRA_SERVER_URL`; it is not a secret. There is no deployed Balamitra server yet, so the start screen is empty on first run.

### Links, back button and network

- Links to other sites open in the phone's browser.
- The back button goes back within the app, then to the start screen, then exits. This works on Android 13+ with predictive back and on older versions.
- Plain HTTP is allowed so the app can reach a laptop on the local Wi-Fi. HTTPS is used whenever the address is https.

### Native help for the web page (`window.BalamitraAndroid`)

- **CSV export** saves to Downloads/Balamitra on Android 10+ and opens the share sheet. A WebView cannot download files by itself.
- **Print / PDF** opens Android's print screen, which offers "Save as PDF".
- **Photo observation** opens the camera through a private content provider, and the photo goes back to the page.

### Layout

- Content is kept clear of the status bar, notches and keyboard (Android 15+ edge-to-edge).
- **Icon and splash:** the Balamitra logo, with the Android 12+ system splash on cream `#FBF9F4`.

### Limits inside the app

- The web app's own mic button is hidden: WebView has no speech recognition. Voice input is through the keyboard or the Wispr Flow Bubble.
- The service worker (offline reload) needs HTTPS or localhost. Over plain HTTP on a LAN address it does not register, so offline reload works only against an HTTPS server.

## Verification

| Check | Result |
|---|---|
| `gradlew assembleDebug assembleRelease` (offline) | BUILD SUCCESSFUL |
| `aapt dump badging` | Package, versions, SDKs, label, permissions and launcher activity as in the table above |
| `apksigner verify --verbose --print-certs` | Verifies (v2 scheme), debug certificate |
| APK contents scanned for `localhost`, `127.0.0.1`, the demo password, "api key", "secret" and "password" | None found |
| Web app changes that the APK relies on (Print / PDF, share, escaping) | Verified in Chromium; the APK bridge paths themselves were not run |
| **Installation on a device or emulator** | **Not performed.** `adb devices` lists no device, and no emulator system image or AVD is installed (`C:\android_sdk\system-images` does not exist) |
| Both roles inside the app | **Not verified on a phone.** The app shows the same web pages that were verified in Chromium for both roles and the dual role |

To verify installation, connect an Android phone with USB debugging on, then run:

```powershell
C:\android_sdk\platform-tools\adb.exe install -r "release\Balamitra.apk"
```

Alternatively, install an emulator image (about 1.5 GB download) and create an AVD.

**What to check on the phone:**
- the start screen;
- connecting to the laptop server;
- signing in as both roles;
- taking a photo in Observe;
- Share CSV;
- Print / PDF;
- the back button.

## Web app changes in this release

These are on top of commit `4621f82`. Details are in QA_AUDIT_REPORT.md §5.
- Security headers and JSON error handling.
- Login lock-out.
- Dual-role user.
- Age-band time-zone and month-end fixes.
- Poshan CSV no longer invents measurements.
- HTML escaping in the older screens.
- Print / PDF.
- Android share bridge.
- Voice parsing for Telugu and Hindi names, hyphenated numbers and report requests.

`npm test`: 42 of 42 pass.
