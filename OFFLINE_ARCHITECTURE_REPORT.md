# Offline architecture report

## Android app: offline by construction

The Android app contains the whole application: the interface, the business logic and the database. It does not need a network for any record.

| Layer | Implementation |
|---|---|
| Pages | Bundled in the APK (`assets/www`) and served under `https://app.balamitra.local/`, an address that never reaches the network |
| API | `mobile/bridge.js` answers every `/api/...` call by running the bundled Express routes (`local-api.js`) in the page. No port is opened |
| Database | SQLite, `balamitra.db` (`LocalDb.java`), table `records(row_key, collection, data, updated_at)` |
| Write path | After a change, only the collections that changed are written: arrays in chunks of 200 items, objects one row per key, so each photo is its own row. There is also a save when the app goes to the background or closes |
| Update from 1.1.0 | The old `files/balamitra.json` is read once, then renamed `balamitra.json.migrated` |
| Session | Sign-in lasts until sign-out or 12 hours, across restarts |
| Backups | `android:allowBackup="false"`, so records are not copied to cloud backups |

**What survives:**
- closing the app, and a phone restart: yes, since the records are in SQLite in the app's private storage;
- losing the internet connection: yes, nothing in the record path uses the network;
- uninstalling the app or clearing its storage: no, the records are deleted.

These follow from the design and from the browser tests below. They were **not** tested on a physical phone.

## What needs internet

| Function | Internet |
|---|---|
| Records, registers, reports, tasks, insights, language switching, activity photos, consent | No |
| Understanding a voice command (text → action) | No, it runs in the app (`src/commands.js`) |
| Turning speech into text with Android speech recognition | Usually yes. Some phones can work offline if that language's offline speech pack is installed |
| Wispr Flow | Always. Balamitra says so and never claims Wispr works offline |
| Sharing a CSV or PDF to another app | Only to send it on |

## Synchronisation

- The Android app is standalone. Each phone keeps its own records, and there is no sync between phones.
- The status panel in the app says this plainly.
- The **server version** (Docker or Node, kept in the repository) keeps its own offline support for browsers:
  - an IndexedDB write queue;
  - an `X-Client-Op` id on each write, so a replayed write is not saved twice;
  - a `DUPLICATE` response, so the device can offer "Replace";
  - a read cache;
  - a service worker.

  These are covered by the existing API tests.

## How it was tested

- The APK's `assets/www` was served by a plain static file server, with no Balamitra server running, and used in the browser.
  - Every `/api` call was answered inside the page.
  - Records, including activity photos, survived a reload.
  - In this test the storage was the browser's local storage standing in for the SQLite bridge.
- `LocalDb.java` compiles and is in the APK. **It has not been run on a device or emulator.**
