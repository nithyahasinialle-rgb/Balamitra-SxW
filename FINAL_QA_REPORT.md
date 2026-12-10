# Final QA report

Balamitra 1.2.0, 10 Dec 2026.

**Evidence used:**
- `npm test`: 51 of 51 pass. It runs four files: `test/api.test.js`, `i18n.test.js`, `commands-i18n.test.js` and `media.test.js`.
- Scripted checks of the command engine.
- Walkthroughs in the browser pane of the standalone bundle (the APK's `assets/www` on a plain static file server, with no Balamitra server).
- Android SDK tools run on the APK.

**Nothing was tested on a physical Android phone or an emulator.** No device was connected, and no emulator image is installed.

Result key: **Pass** means tested and passed. **Partial** means tested, with the gap stated. **Not tested** means the check was not done.

| # | Area | Result | Evidence |
|---|---|---|---|
| A | Authentication | Pass | Tests: sign-in required, wrong password rejected, lock after repeated failures, security headers |
| B | Both user roles | Pass | Tests: teacher limited to the 3–6 year group with sensitive fields hidden, and blocked from maternal, growth, visual, distribution and CSV; dual-role user gets both sets of permissions |
| C | Shared child records | Pass | Tests: one growth entry updates the profile, the register and the report; pre-school attendance updates the live register |
| D | Age classification | Pass | Tests: bands change exactly on the 6-month, 3-year and 6-year birthdays; a future date of birth is rejected |
| E | Pregnancy management | Pass | Tests: register, duplicate blocked, birth creates a linked child, birth weight needs a source, lactation period ends |
| F | Nutrition management | Pass | Tests: duplicate distribution blocked and replace works, stock deducted, Poshan CSV escaping and blank unmeasured children |
| G | Pre-school attendance | Pass | Tests: each child counted once, real dates only, attendance larger than the class refused, voice asks who was absent |
| H | Classroom activities | Pass | Sample activities in 5 languages; screen checked in the browser |
| I | Learning records | Partial | The learning note form was used in the browser. There is no dedicated automated test |
| J | Parent communication | Partial | Nutrition education cards in 5 languages, checked in the browser. No messaging feature is claimed |
| K | Digital registers | Pass | Tests: registers are role-filtered; browser: CSV and print buttons present. In the app, CSV goes to the Android share sheet, which was not tested on a device |
| L | AI image processing | Pass (as scoped) | Test: photo observation needs consent, passes a quality gate, has only four outcomes and never gives a diagnosis. No image model is switched on, and none is claimed |
| M | Facial identification | Not built (deliberate) | Manual tagging only, `faceMatching: "NOT_ENABLED"`; see `FACIAL_RECOGNITION_PRIVACY_REPORT.md`. Media tests cover consent, withdrawal, duplicates and role limits |
| N | Voice interaction | Partial | Tests: every example parses in all 5 languages; preview does not write; execute writes once; corrections, sanity checks (84 kg refused), unknown text changes nothing. Speech-to-text on a phone was **not tested**: the browser pane blocks the microphone |
| O | Wispr Flow compatibility | Not tested | The detection code compiles and is in the APK. No phone with Wispr Flow was available. Dictated text arrives as typing in the text box, which was tested by typing |
| P | All five interface languages | Pass | Tests: every language has every phrase and pattern; names unchanged. Browser sweep of every tab in mr, kn and te. Native-speaker review is still needed |
| Q | Language switching | Pass | Test: the choice persists. Browser: switching keeps the screen and typed text |
| R | Local database persistence | Partial | Browser: records and photos survived a reload through the same storage code. SQLite (`LocalDb.java`) compiles but was **not run** on a device |
| S | Offline workflows | Partial | The standalone bundle made no network requests in the browser. Server-version offline queue covered by the API tests. Not tested on a phone in airplane mode |
| T | Media uploads | Pass (browser) | Browser: a photo was taken from a file, resized, tagged, saved, reloaded, then deleted by withdrawing consent. Phone camera not tested |
| U | Android permissions | Partial | `aapt`: INTERNET, ACCESS_NETWORK_STATE, CAMERA, RECORD_AUDIO. The runtime permission prompts were not seen on a device |
| V | Mobile responsiveness | Pass (emulated) | Screenshots at 375 × 812 and at desktop width; no clipped Indic text seen |
| W | Application startup | Not tested on a device | The bundle starts in the browser with no server. Starting the APK itself was not observed |
| X | Production API connectivity | Not applicable | The app has no remote API. APK scan: no `localhost` URL is used, and no keys or secrets are present |
| Y | Data synchronisation | Not applicable to the app; Pass for the server version | The app is single-phone by design. Server version: replay protection and the duplicate/replace flow are tested |

## Defects found and fixed in this release

- Kannada commands were not understood, and Marathi only partly.
- `\b` failed next to Indian scripts, so the "open" words in Hindi and Telugu never matched.
- Hindi "उपस्थित" (present) was not read as attendance.
- A suggested example always failed because of a duplicate pregnancy in the sample data.
- The Android status panel claimed it was a web app connected to a server.
- Speech-guidance code that could never run was removed (its output is unchanged).
- The mic button covered form fields in sheets.
- The language switch hid "EN".

## Known open items

1. Install and run the APK on a real phone. Check voice, the camera, SQLite persistence across a restart, and Wispr Flow.
2. Native-speaker review of the Telugu, Hindi, Marathi and Kannada text.
3. A release keystore for a Play Store build.
