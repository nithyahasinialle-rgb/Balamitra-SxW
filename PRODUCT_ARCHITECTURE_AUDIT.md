# Product architecture audit

Balamitra 1.2.0, audited and changed on 10 Dec 2026. This file describes the application as it is now, what was found,
and what was changed. Every statement here was checked against the code or a test run; nothing was tested on a physical
Android device.

## 1. One application, two ways to run it

| | Android app (`release/Balamitra.apk`) | Server version (Docker or Node) |
|---|---|---|
| Who it is for | One Anganwadi centre on one phone | Several devices sharing one set of records |
| Where the logic runs | Inside the app: the same `server.js` + `src/*` code, bundled by `scripts/build-mobile.js` into `local-api.js` | Node.js process |
| Where records are kept | SQLite database on the phone (`LocalDb.java`) | JSON file (`DATA_FILE`) |
| Network needed | No (only for speech recognition without an offline pack, and for Wispr Flow) | Yes, between browser and server |
| Docker | Not used | Optional (`Dockerfile`, `docker-compose.yml` kept for later deployment) |

There is one code base and one data model. The app does not embed a development server: `mobile/bridge.js` replaces
`fetch("/api/...")` with direct calls into the bundled Express router (through `mobile/shims/express.js`), so no port is
opened and no `localhost` URL is used. The only `localhost` text left in the APK is the console message in the server's
`listen` branch, which never runs inside the app.

## 2. Components

| Area | Files | Notes |
|---|---|---|
| Android shell | `android/.../MainActivity.java` | WebView at `https://app.balamitra.local/`, bridge object `BalamitraAndroid`, file chooser for camera and gallery, back button, mic permission |
| Local database | `LocalDb.java`, `mobile/shims/node.js` | Table `records(row_key, collection, data, updated_at)`; each collection is split into rows (arrays in chunks of 200, objects one row per key) and only changed collections are written |
| Speech | `VoiceInput.java`, `public/finale.js` (`FIN.listener`) | Android `SpeechRecognizer`; in a browser the Web Speech API. Not Wispr Flow, and labelled as such |
| Wispr Flow | `MainActivity.java` (`wisprStatus`, `openWispr`, `openWisprStore`), `public/finale.js` | Detects whether Wispr Flow is installed and gives language instructions. Dictation arrives as typed text |
| Command engine | `src/commands.js` | Text → intent → preview → confirmation → the same record functions the forms use |
| Interface languages | `public/i18n.js`, `public/locales/{en,te,hi,mr,kn}.js` | Translates every text node and attribute in place; switching keeps the screen and anything typed |
| Records | `src/maternal.js`, `src/records.js`, `src/registers.js`, `src/visual.js`, `src/media.js`, `server.js` | Shared by both roles; permissions in `src/auth.js` |
| Roles | `src/auth.js` | Worker: everything. Teacher: 3 to 6 year group only, no maternal, growth, nutrition, Aadhaar or health photos |

## 3. Findings and what was done

| Finding | Severity | Action |
|---|---|---|
| Android 1.1.0 kept all records in one JSON file rewritten on every save | High | SQLite with per-collection rows; old file migrated once, then renamed `balamitra.json.migrated` |
| The sync panel in the app said "web app (PWA), not a native Android app" and "Connected to the server" | High (untrue) | The app shows "Saved on this phone" and explains where records are kept; the web text was corrected |
| Kannada voice commands were not understood at all; Marathi only partly | High | Kannada and Marathi numbers, keywords, units, case endings and name patterns added; every example shown in the app is tested in all five languages |
| `\b` does not work with Indian scripts, so "खोलो" and "తెరువు" (open) never matched | Medium | Removed `\b` around those words |
| Hindi "उपस्थित" (present) was not recognised as attendance | Medium | Added |
| The example "Register pregnant woman Swathi" always failed: the sample data already has Swathi | Medium | Example changed to a new name in every language |
| Interface text was split between `app.js` STRINGS and `finale-i18n.js`, with Marathi and Kannada mostly missing | High | One locale file per language; 816 phrases and 106 sentence patterns in each of te, hi, mr, kn |
| Child profile labels (Latest Weight, WHO Status, day names and others) were English in every language | Medium | Translated |
| Speech guidance had unreachable duplicate Kannada and Marathi blocks inside the Telugu and Hindi branches | Low | Dead copies removed; output unchanged (checked for all five languages) |
| Monthly report summary, nutrition education and activities had no Marathi or Kannada | Medium | Added on the server side |
| No way to keep classroom photos with consent | Feature | `src/media.js`: consent per child, manual tagging, withdrawal deletes |

## 4. What needs internet

| Function | Internet |
|---|---|
| All records, registers, reports, tasks, voice command understanding, language switching, photos | No |
| Speaking to the mic (Android speech recognition) | Usually yes, unless the phone has the offline language pack for that language |
| Wispr Flow | Always |
| Sharing CSV or PDF | Only to send it somewhere |

There is no cloud service, no API key and no remote endpoint in the APK. Synchronisation between phones is not part of
the Android app: each phone holds its own records. The server version keeps the offline queue and replay protection for
browsers.

## 5. Known limits

- Not installed on a physical device or emulator. Speech recognition, camera and Wispr Flow were not exercised on a phone.
- The APK is debug-signed. A Play Store release needs a release keystore, which this repository does not contain.
- Translations were written for this release and have not yet been reviewed by native speakers (see `MULTILINGUAL_IMPLEMENTATION_REPORT.md`).
- Sample-data text that a worker would type (meal notes, observation notes) stays in the language it was entered in, like names.
