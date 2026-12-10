# Finale gap analysis

Scaler × Wispr Flow "India Runs on Voice" grand finale, 13 Dec 2026. Written 8 Dec 2026, before the build. Status columns were updated after the build; see [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for what is verified.

## 1. What the repository was on 8 Dec

The Round 2 app (commit `2949aeb`) is a vanilla-JS single-page app on Node 20 and Express with an in-memory store. It had:

- Voice intake (Web Speech API plus a rule-based parser, EN/HI/TE/KN/MR), child registry, growth engine, Connect the Dots, speech screener, activity suggestions, an attendance toggle and a Poshan CSV export.
- Four tabs: Today, Observe, Children, Insights.

It did **not** have any of the following, which the finale brief assumed might already exist. They were built new, as additions, without replacing the existing tabs:

| Brief assumed | Reality on 8 Dec |
|---|---|
| Role-based accounts | None. The "demo login" modal only changed a display name. |
| Pregnancy and maternal records | None. |
| Age classification from date of birth | None. Age was a typed integer (`ageYears`). |
| Registers and monthly report | A children master list and one CSV only. |
| Offline queue / PWA | None. |
| Image observation | None. |
| Sign-in or audit trail | None. |

## 2. Feature inventory

Legend: **Full** = built and tested here. **Partial** = works, with a stated limit. **Missing** = not built. "Wispr" = benefits from Wispr Flow typing into it.

| Area | Status | Notes |
|---|---|---|
| Voice intake, child profile, growth trend, Connect the Dots, speech screener, activities | Full (Round 2, unchanged) | Kept as is for the worker. |
| Authentication and RBAC (worker, teacher, both) | Full | scrypt password hashes, bearer tokens (in memory), permission strings, 401/403 tested. Since 9 Dec: one user can hold both roles (`staff.lakshmi`), and 5 wrong passwords lock an ID for 10 minutes. |
| Age engine from DOB with configurable bands | Full | 0-6 m, 6 m-3 y, 3-6 y. Legacy typed ages get an *estimated* DOB, flagged "DOB estimated". |
| Age-aware dashboards, registration, search, registers, growth (month-based median proxy), AI context | Partial | Dashboards, registration, registers, growth and the command engine use the computed band. The original speech-screener guidance still keys on whole years. |
| Maternal module (register, nutrition, home visits, health coordination, referral, birth transition) | Full | Birth creates the linked child, keeps the pregnancy as history. No medical interpretation. |
| Telangana Arogya Lakshmi entitlements | Partial | Entitlement profile (hot meal, egg, 200 ml milk) is configurable in `src/config/programme.js`. Stock quantities are placeholders. |
| Nutrition education | Partial | 6 topics in EN/HI/TE, no doses. **Telugu and Hindi need native-speaker review.** |
| Visual observation | Partial | 8 categories, original schematics, consent, device-side quality gate, worker checklist, the four fixed outcomes, referral routing, consent withdrawal deletes the photo. **No image model is enabled** (see section 5). |
| Registers (13 views) | Full | Computed from the same records. CSV download and, since 9 Dec, Print / PDF. No search, edit or delete inside a register; no `.xlsx`. Not all are claimed to be statutory registers (each page says which). |
| Daily task assistant, missing-record detection | Full | Rule-based, no AI claim. |
| Monthly report (EN/HI/TE summary) | Full | Templated from numbers. Stated on screen as not written by a language model. |
| Voice-to-action | Full for 7 intents | Register pregnancy, nutrition distribution, home visit, growth weight, preschool attendance, classroom activity, missing-growth query, plus navigation, tasks and find. Preview, confirm, server re-check, audit, duplicate block. |
| Offline queue and sync states | Full for the queued writes | Saved on device, pending, syncing, synced, conflict, error. Replay safe by `X-Client-Op`. Opening offline needs one prior online visit. |
| PWA install | Partial | Manifest and service worker present. Not tested on a physical phone here. |
| Wispr Personal Dictionary and Snippets | Documented | Setup guide only. Cannot be imported by the app. See [WISPR_INTEGRATION_STATUS.md](WISPR_INTEGRATION_STATUS.md). |
| Wispr MCP integration | **Not built, on purpose** | Read-only access to meeting notes. No use for this app. |
| Android app | Built, **not installed on a device** | Standalone: the web app and the server code run on the phone, with records stored on the phone, and no server or internet needed. Debug-signed `release/Balamitra.apk` (951 KB). Validated with aapt and apksigner, and tested in Chromium without a server. No device or emulator was available. Phones do not sync with each other. See [FINAL_RELEASE_REPORT.md](FINAL_RELEASE_REPORT.md). |
| iOS app | **Missing, not claimed** | The web app works in Safari. |
| Server-side persistence across restarts | Partial | Optional `DATA_FILE`, enabled in `docker-compose.yml`. A single JSON file, not a database. Sessions are in memory, so a restart signs everyone out. |
| Kannada and Marathi on the new screens | Missing | Original screens keep KN/MR. New screens are translated to Telugu and Hindi (finale-i18n.js); KN/MR fall back to English there. |
| Real health-record integration, Poshan Tracker API | Missing | Export-compatible CSV only. |

## 3. Priorities

**P0 (must work in the demo)**: sign-in as both roles; role-restricted views; command bar for the demo sentences; nutrition distribution; growth entry that updates profile, register and report; preschool attendance; pregnancy registration; birth to child; photo observation; offline demo. *All done.*

**P1 (should be there)**: registers and CSV; tasks; monthly report; duplicate prevention; audit; age transitions; persistence option. *Done.*

**P2 (nice)**: stock reconciliation view; supervisor analytics; AI daily summary. *Stock register done. Supervisor role and LLM summaries not built (below).*

## 4. Better demonstrated than built

| Idea | Why it stays out |
|---|---|
| A supervisor role and cross-centre analytics | Needs more than one centre's data. Would be invented numbers. |
| LLM daily summary | Needs a key, breaks `docker compose up` with no keys, and adds a hallucination risk to health records. The templated summary is honest and works offline. |
| Voice biometrics, speaker ID | Not required, not safe to fake. |
| An image classification model | No clinically validated model is available to us. See section 5. |
| Native apps | No time to build and test. PWA is what exists. |

## 5. Clinical safety position (image observation)

Balamitra does **not** analyse the photo. The worker ticks what she can see against a reference guide. The server only returns one of four fixed outcomes, adds a referral for the ANM or PHC when a feature is ticked, and always says that "no obvious concern" is not proof of health. There are no probabilities, no condition names, no genetic inference. The `visualModel` adapter is a disabled stub so that a validated model can be plugged in later, and the audit trail records that none was used.

## 6. Schedule, 8 to 13 Dec

| Date | Work |
|---|---|
| 8 Dec | Research, audit, backend (auth, age, maternal, registers, commands, visual), frontend, tests. **Done.** |
| 9 Dec | **Check the finale RSVP / acknowledgement email (the brief said it is due 9 Dec).** Run `docker compose up --build` on a clean machine (not done here: Docker Desktop was not running). Run the demo script end to end twice. |
| 10 Dec | Native speaker review of Telugu and Hindi strings. Phone test (install, camera, offline). |
| 11 Dec | Wispr Flow dry run with the dictionary and snippets. Record a fallback video of the demo. |
| 12 Dec | Freeze. Rehearse the 3-minute and 8-minute versions. Charge devices. |
| 13 Dec | Finale. |

## 6a. Open questions that only the organisers can answer

The judging rubric, demo length, whether Wi-Fi is provided and whether Docker will be available on the demo machine were not published in anything we could find. See section 9 of [COMPETITION_ANALYSIS.md](COMPETITION_ANALYSIS.md). Nothing in this repository assumes an answer.

## 7. Final audit, 9 Dec (evening)

The full audit is in [QA_AUDIT_REPORT.md](QA_AUDIT_REPORT.md), and the Wispr findings are in [WISPR_FLOW_AUDIT.md](WISPR_FLOW_AUDIT.md).

**Closed:**
- **P0:**
  - unescaped names in the older screens could run script;
  - the Poshan CSV invented 12.5 kg / 92 cm for unmeasured children;
  - age bands could be off by a day on a non-IST server.
- **P1:**
  - security headers and JSON errors;
  - login lock-out;
  - `__proto__` register id returned 500;
  - dual-role user;
  - Print / PDF;
  - voice examples 5 and 6, and Telugu and Hindi names.
- **Android:** debug APK built.

**Still open:**
- **Blocked by hardware:** installing the APK on a phone or emulator.
- **Not done:** a signed release (needs the owner's keystore).
- **Not built:**
  - register search, edit and delete;
  - `.xlsx` export;
  - a user admin screen;
  - Wispr Flow on a real phone (not tested).
