# Final release report: Balamitra 1.2.0 for Android

## Artifact

| Field | Value |
|---|---|
| File | `release/Balamitra.apk` |
| Size | 1,171,329 bytes (1.1 MB) |
| SHA-256 | `b9c5c4177f6aeb44306bd68bcd966e224396d42a6b34201b669d0af787084d52` |
| Package id | `org.balamitra.app` |
| Version name / code | 1.2.0 / 3 |
| Min / target / compile SDK | 24 (Android 7.0) / 36 / 36 |
| Build type | debug |
| Signing | Android debug certificate (`CN=Android Debug`), APK Signature Scheme v2, verified with `apksigner verify` |
| Built | 10 Dec 2026, 22:34 IST, with Gradle 8.14 (offline), AGP 8.11.1, JDK 21 |
| Permissions | INTERNET, ACCESS_NETWORK_STATE, CAMERA, RECORD_AUDIO. Camera and microphone are requested only when used |
| Third-party libraries | None |
| Build manifest | `release/BUILD_INFO.txt` |

## What is new since 1.1.0

| Area | Change | Details |
|---|---|---|
| Storage | SQLite database on the phone, replacing the single JSON file; 1.1.0 data is migrated once | `OFFLINE_ARCHITECTURE_REPORT.md` |
| Voice | Floating voice button at the bottom right: tap once to speak a command (Android speech recognition), see what was understood, confirm or correct it by voice, then it is saved. Wispr Flow is supported for long dictation into the text box, and the app checks whether it is installed | `WISPR_FLOW_INTEGRATION_REPORT.md` |
| Languages | Whole interface in English, Telugu, Hindi, Marathi and Kannada, switched in place; voice commands understood in all five | `MULTILINGUAL_IMPLEMENTATION_REPORT.md` |
| Photos | Activity photos with parent consent and manual tagging; withdrawing consent deletes the photos; no face matching | `FACIAL_RECOGNITION_PRIVACY_REPORT.md` |
| Design | iOS-style layer in the same colours, much less text, bottom sheets; no charts | `UI_UX_REDESIGN_REPORT.md` |
| Honesty fixes | The status panel no longer claims a server connection, and an over-claiming export description was removed | `PRODUCT_ARCHITECTURE_AUDIT.md` |

Docker (`Dockerfile`, `docker-compose.yml`) is kept in the repository for a later server deployment. The app does not use it.

## Verification

| Check | Result |
|---|---|
| `npm test` | 51 of 51 pass |
| `gradlew --offline assembleDebug` | Successful |
| `aapt dump badging` | Package, version, SDKs and permissions as above |
| `apksigner verify` | Verified (v2) |
| APK scan for addresses and secrets | No `localhost` URL is used: the only occurrence is a log line in the server's `listen` branch, which never runs in the app. No keys or tokens |
| Standalone bundle in the browser, no server | All tabs, both roles, 5 languages, voice commands typed in, activity photos with consent and withdrawal, reload persistence. No page errors |
| **Installation on a phone or emulator** | **Not performed.** `adb devices` lists no device, and no emulator system image is installed |

A per-area result for each of the A–Y test areas is in `FINAL_QA_REPORT.md`.

## Not verified

- Installing and starting the APK on a phone.
- Android speech recognition, the camera and the runtime permission prompts on a phone.
- SQLite persistence across an app restart and a phone restart. The code is in the APK; the logic around it was tested in the browser with another storage back end.
- Wispr Flow detection and dictation with Wispr Flow installed.
- Native-speaker review of the translations.

## Why a debug build

No release keystore exists for this project, and none was invented.
- A debug-signed APK installs on any phone once "Install unknown apps" is allowed.
- It cannot be published on the Play Store.

To sign a release, the owner creates a keystore once and keeps it safe:

```powershell
keytool -genkeypair -v -keystore balamitra-release.jks -alias balamitra -keyalg RSA -keysize 4096 -validity 10000
```

Then build with the keystore supplied through environment variables, which `android/app/build.gradle` reads:

```powershell
$env:BALAMITRA_KEYSTORE="C:\keys\balamitra-release.jks"; $env:BALAMITRA_KEYSTORE_PASSWORD="…"; $env:BALAMITRA_KEY_ALIAS="balamitra"; $env:BALAMITRA_KEY_PASSWORD="…"; cd android; .\gradlew.bat assembleRelease
```

## Checklist for the first phone install

1. Install with `adb install -r release\Balamitra.apk`, or copy the file to the phone and tap it.
2. Sign in with a demo account; the accounts are listed on the sign-in screen.
3. Tap the mic and say "Record Ananya's weight as 8.4 kg". Allow the microphone, check the preview, then say "yes".
4. Switch to Kannada; check that the screen and any typed text stay.
5. Pre-school → Activity photos: record a parent's consent, take a photo, tag the child.
6. Close the app, reopen it, and restart the phone. Check that the records and the photo are still there.
7. Turn on airplane mode. Records still work; the speech mic may not, unless an offline speech pack is installed.
8. If Wispr Flow is installed (Android 13 or later): open the voice sheet, tap "Type or use Wispr Flow" and dictate.
