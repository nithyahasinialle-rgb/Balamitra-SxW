# Development status

As of 8 Dec 2026, branch `finale-round3`. This file only claims what was actually run.

## Verified

| What | How | Result |
|---|---|---|
| API behaviour: auth, RBAC, age bands, maternal, birth transition, distribution, growth, preschool, visual, tasks, reports, commands | `npm test` (Node's built-in test runner, 26 tests, in-process server) | 26 pass |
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

## Verified in Docker (8 Dec)

`docker compose up --build` on Docker Desktop: container starts with no keys, `/api/health` ok, `/` serves the app, unauthenticated API returns 401, teacher gets 403 on maternal, a voice-command registration survives `docker compose restart` (named volume + `DATA_FILE`). This found a real bug: a record written within 300 ms of a stop was lost. Fixed by flushing on SIGTERM/SIGINT/exit.

## Not verified (do not claim)

- **Service worker / PWA install**: the in-app browser logged an error when registering `sw.js`, so the service worker has **not** been seen working anywhere. Reloading the page with the server unreachable has therefore not been verified. What *was* verified is offline *saving* from an already loaded page.
- **Real phone**: PWA install and camera capture were not tried on a physical device.
- **Wispr Flow itself**: the app was never typed into by Wispr here. The claim is only that it is an ordinary labelled `textarea`.
- **Browser microphone** (Web Speech API) was not exercised; it needs Chrome or Edge and a mic.
- **Screen readers**: labels and roles are set, but no screen-reader pass was done.
- **Telugu and Hindi wording** in the education cards and report summaries has not been reviewed by a native speaker.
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
Client: `public/finale-core.js` (sign-in, offline queue), `finale.js` (navigation, command bar, tasks, sync panel), `finale-screens.js` (mothers, registers, pre-school, photo), `finale.css`, `manifest.webmanifest`, `sw.js`.
Changed: `server.js` (wiring, role projection, DOB-based age), `public/app.js` (small, listed in the commit), `public/index.html`, `src/growthEngine.js`, `src/voiceParser.js` (exports only).

## Existing functionality

Every original endpoint is still there. The ones that write now need a role. The original Today, Observe, Children and Insights tabs render for the worker as before; the Children list gained age badges and a filter, and "Add child" now asks for a date of birth instead of a typed age.
