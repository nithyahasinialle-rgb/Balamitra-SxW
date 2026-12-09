# Development status

As of 9 Dec 2026, branch `main`. This file only claims what was actually run.

## Verified

| What | How | Result |
|---|---|---|
| API behaviour: auth, RBAC, age bands, maternal, birth transition, distribution, growth, preschool, visual, tasks, reports, commands | `npm test` (Node's built-in test runner, 42 tests since the 9 Dec final audit, in-process server) | 42 pass |
| Teacher cannot reach maternal, growth, visual, distribution, CSV, pregnancy register, child creation | tests | 403 on each |
| Teacher state contains no Aadhaar, growth or nutrition history | test | confirmed |
| Age boundaries (35 vs 36 months, 71 vs 72) | unit checks while building | correct |
| Duplicate distribution blocked, replace works, stock deducts | test | correct |
| Weight typo (84 kg for 8.4) blocked | test | blocked |
| Preview writes nothing; execute writes once; replay with the same `X-Client-Op` returns the first result | test | correct |
| Audit entries carry `via: voice` | test | correct |
| Hindi and Telugu sentences for 5 intents | test | classified correctly |
| Persistence via `DATA_FILE` survives a restart | manual script | correct |
| UI as worker: all 6 tabs render, 19 age badges, command bar, preview, registers, monthly report, photo flow with a generated image | in-app browser at about 400 px width | no script errors from our code; the console shows one "unknown error when fetching the script" on each load, which is almost certainly the service worker registration being refused by the in-app browser (the file itself is served with 200). Not investigated further |
| UI as teacher: 4 tabs, tasks, attendance | in-app browser | correct |
| Offline: server stopped, attendance saved on device, status chip showed "Offline, 1 saved on device"; after restart and sign-in the record synced and the register showed 9 of 10 present | in-app browser | correct |

## Full walkthrough in real Chromium (9 Dec)

Driven with Playwright (Chromium) at 390 x 844 against a local server. Every step below was run and its result read back.

| Flow | Result |
|---|---|
| Worker: command bar intents, pregnancy registration, birth (weight needs a source), lactating group, distribution, home visit, registers, CSV | correct |
| Worker: photo observation with a generated image (quality check, consent required, "unsure" outcome) | correct, no diagnosis wording |
| Worker: add child by DOB (missing DOB refused), age-group filter | correct |
| Teacher: 4 tabs, attendance with one absent, classroom activity (empty title refused inline), learning note, concern sent to the worker, pregnancy command denied | correct |
| Service worker | `navigator.serviceWorker.ready` resolves with an active worker |
| Offline reload: network cut, page reloaded | opens from the saved copy with the role's tabs and an "Offline" chip |
| Offline save then reconnect | queued command synced; audit shows it with `via: voice` |
| Offline record that clashes with one saved online the same day | shown as a conflict with "Replace with mine / Keep the existing one"; Replace updated the register |
| Telugu UI at 390 px | no sideways scrolling; all six tabs fit |
| Telugu and Hindi on the new screens (9 Dec): worker Today, Mothers, distribution form, Registers, command preview, photo observation and result; teacher Today, Pre-school, My class, Registers, denied command | translated in place; names, numbers and dates kept; switching back to English restores the original text |
| English regression after the translation layer: voice weight command, distribution, pregnancy registration, add child by DOB, Poshan export, Tour, growth register, offline reload | unchanged, no script errors |

Fixed during this pass:
- Offline reload hung on "Initializing": the health check had no offline answer, and the signed-in user was not remembered, so the saved copy was never used. Both fixed in `finale-core.js`.
- An offline voice command that duplicated today's record came back as a plain error, so only "Try again" was offered (which would always fail). It is now reported as `DUPLICATE` (409), so the device offers Replace or Keep.
- "Nothing was changed." appeared twice on an unknown command. "On confirm this updates..." showed even when nothing could run. The "Done" button on read-only answers did nothing. Escape did not close dialogs.
- The sign-in screen left the app behind it reachable by keyboard and screen readers; it is now `inert` while signing in.
- The monthly summary said "1 new registrations" and similar; singular and plural are now correct (English).
- On a 375-390 px phone the six-tab bar and the language row pushed the page sideways.

## Edge-case (positive and negative) test run (9 Dec)

About 250 scripted API checks plus load and race probes were run against the real server (auth, roles, every write form, voice commands, photo observation, registers, CSV, headers, 300 parallel reads, 25-way duplicate submissions). Role privacy, idempotent voice replay, duplicate-day guards and the photo safety rules held up. Six defects were found and fixed, each with a regression test:

- Voice registration dropped the second word of a name ("Lakshmi Devi" became "Lakshmi"). Names of up to three words are now kept, and a keyword such as "age" is never taken as a name.
- The child form accepted a negative or huge typed age, no age at all (silently 3 years), and impossible dates such as 2024-02-30. It now needs a real date of birth (or an age from 0 to 6), and the shared date check rejects impossible calendar dates on every form.
- The admission weight and height were not validated ("abc" was stored as blank, 900 kg accepted). They use the growth form's ranges now.
- The Poshan CSV did not escape quotes and let a name starting with `=` run as a spreadsheet formula. Cells are quoted, quotes are doubled and a leading `= + - @` is defused.
- Pre-school attendance counted a repeated child more than once. Each child now counts once.
- The same name and date of birth could be enrolled twice. This now returns 409 `DUPLICATE_CHILD` unless the worker confirms (`allowDuplicate`). Enrollment IDs are also checked for collisions.

Found but not yet fixed (low severity): no login rate limit (and password hashing blocks the event loop briefly); no security headers and `X-Powered-By` is exposed; malformed or oversized requests return Express's HTML error page with file paths; `/api/registers/__proto__` and `/api/registers/constructor` return 500; a duplicate photo feature id is stored twice and stored photos have no cap (memory); referral destination, growth back-dating (400 days accepted) and name length are loose; sessions are not capped. The Poshan CSV also fills weight 12.5 kg and height 92 cm for a child with no measurement, which is a placeholder rather than a recorded value.

Not covered by this run: the screens, offline mode, a real phone, Wispr Flow typing. A load run on Windows ended with `ECONNREFUSED` from the test client's own socket limit after thousands of rapid connections; the same 300-request burst passes when run alone. Not repeated on Linux or in Docker.

## Verified in Docker (8 Dec)

`docker compose up --build` on Docker Desktop: container starts with no keys, `/api/health` ok, `/` serves the app, unauthenticated API returns 401, teacher gets 403 on maternal, a voice-command registration survives `docker compose restart` (named volume + `DATA_FILE`). This found a real bug: a record written within 300 ms of a stop was lost. Fixed by flushing on SIGTERM/SIGINT/exit.

## Not verified (do not claim)

- **PWA install to a home screen**: not tried. The service worker and offline reload were verified in desktop Chromium only (see above); the Claude desktop in-app browser refuses to register service workers, which is a limit of that browser.
- **Real phone**: PWA install and camera capture were not tried on a physical device.
- **Wispr Flow itself**: the app was never typed into by Wispr here. The claim is only that it is an ordinary labelled `textarea`.
- **Browser microphone** (Web Speech API) was not exercised; it needs Chrome or Edge and a mic.
- **Screen readers**: labels and roles are set, but no screen-reader pass was done.
- **Telugu and Hindi wording** in the education cards, report summaries and the new-screen translations (`public/finale-i18n.js`) has not been reviewed by a native speaker.
- **Kannada and Marathi** are not translated on the new screens (they fall back to English); the original screens keep them. Command suggestions ("Try saying") stay as English examples. A few composite lines (home-visit history, stock units) stay in English.
- **Load, concurrency, security review**: none. This is an in-memory demo server with demo accounts.

## Known limits

- Server data is in memory by default. Enable `DATA_FILE` (set in `docker-compose.yml`) for a JSON file. It is not a database and not multi-writer safe.
- Sessions are in memory. A server restart signs everyone out; queued offline records then sync after sign-in.
- Offline reload needs one online visit first. Offline *reads* come from a copy cached in the browser's IndexedDB, cleared on sign-out.
- A photo is sent to the server as a data URL (about 900 KB limit) and held in memory or the JSON file.
- The demo quick-login is on by default so judges can try both roles. Turn it off with `DEMO_QUICK_LOGIN=false`.
- Sample data (mothers, new children, distributions) is invented and labelled `sample: true`.
- Counts that do not match the register (for example "24 pregnant women" when 5 are registered) are saved as a **headcount only** with a visible warning; individual histories are not updated.
- The monthly report counts days without a distribution record as missed, and does not know holidays.
- The WHO weight-for-age value is a month-interpolated approximation of the boys' median. It is a prompt to ask health staff, not a diagnosis.

## Files added

Server: `src/auth.js`, `ageClass.js`, `clock.js`, `store.js`, `maternal.js`, `records.js`, `registers.js`, `commands.js`, `visual.js`, `visualModel.js`, `education.js`, `seedFinale.js`, `config/programme.js`.
Client: `public/finale-core.js` (sign-in, offline queue), `finale.js` (navigation, command bar, tasks, sync panel), `finale-screens.js` (mothers, registers, pre-school, photo), `finale-i18n.js` (Telugu and Hindi for the new screens), `finale.css`, `manifest.webmanifest`, `sw.js`.
Changed: `server.js` (wiring, role projection, DOB-based age), `public/app.js` (small, listed in the commit), `public/index.html`, `src/growthEngine.js`, `src/voiceParser.js` (exports only).

## Existing functionality

Every original endpoint is still there. The ones that write now need a role. The original Today, Observe, Children and Insights tabs render for the worker as before; the Children list gained age badges and a filter, and "Add child" now asks for a date of birth instead of a typed age.

## Final audit (9 Dec, evening)

| What | How | Result |
|---|---|---|
| Age boundaries at 6 months, 3 years and 6 years, the day before and on the day, including the leap day and the 31st | Unit probe; server time zone set to IST, UTC and New York | Correct after two fixes (date-only DOB read as a calendar day; month-end change date) |
| Dual-role user `staff.lakshmi` | Test and Chromium | Union of permissions; 7 tabs including Pre-school |
| Login lock-out, security headers, JSON errors, prototype register ids | Tests | Pass |
| A name containing an HTML tag | Chromium | Shown as text; no script runs |
| Print / PDF of a register and the monthly report | Chromium print emulation and an A4 PDF render | Only the content prints; wide tables fit |
| Voice examples 1–6, Telugu and Hindi names | Probe and tests | See QA_AUDIT_REPORT.md §4 |
| Android APK | `gradlew assembleDebug assembleRelease`, `aapt dump badging`, `apksigner verify`, contents scan | Built and valid; **not installed** (no device or emulator) |

**Not run in this pass:**
- the offline queue (verified earlier the same day);
- Wispr Flow itself;
- anything on a physical phone.
