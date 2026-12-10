# QA audit report

9 Dec 2026, branch `main` (working tree on top of commit `4621f82`). Everything marked "verified" was run during this audit. Anything that was not run is marked as such.

How it was tested:
- `npm test`: 42 API tests using Node's test runner against an in-process server. All 42 pass.
- Scripted probes in Node against a running server:
  - positive and negative edge cases, about 150 checks across two passes;
  - the six voice-to-action examples;
  - Telugu, Hindi and mixed input;
  - age boundaries in three server time zones.
- Chromium driven by Playwright at 412 px width:
  - signing in with all three demo accounts;
  - the dual-role tabs;
  - registers and the monthly report;
  - Print/PDF layout, rendered to an A4 PDF and inspected;
  - HTML-escaping of names.
- The Android APK was checked with `aapt dump badging`, `apksigner verify` and an unzip scan. It was **not installed on a device** (section 7).

## 1. Feature inventory

**Status key:**
- **Working**: verified end to end.
- **Partial**: works, with a stated gap.
- **UI-only**: screen without real backing.
- **Not built**: not implemented.
- **Not verified**: could not be tested here.

### Sign-in and roles

| Feature | Status | Evidence / note |
|---|---|---|
| Sign in with ID and password (scrypt hashes, 12 h bearer token) | Working | Tests |
| One-tap demo sign-in | Working | Can be turned off with `DEMO_QUICK_LOGIN=false` |
| Lock-out after 5 wrong passwords (10 min, per user ID) | Working | **New**; test. Other users are unaffected |
| Anganwadi Worker role (all modules) | Working | Tests, browser |
| Pre-Primary Teacher role, restricted | Working | Tests: 403 on maternal, growth, visual, distribution, CSV, pregnancy register, child creation. The teacher sees only 3 to 6 year children, without Aadhaar, growth or nutrition history |
| One person holding both roles | Working | **New**: demo user `staff.lakshmi` gets the union of permissions and 7 tabs (worker tabs plus Pre-school). Test and browser |
| Self sign-up and user management | Not built | Users are defined in `src/auth.js`. A real deployment needs an admin screen or an identity provider |

### Children and age groups

| Feature | Status | Evidence / note |
|---|---|---|
| One shared child database | Working | Both roles read the same `db.children`; the teacher view is a filtered projection |
| Age group from date of birth: 0–6 m, 6 m–3 y, 3–6 y, then above 6 (history only) | Working | Recomputed on every read. Boundaries checked to the day (section 3) |
| Next age-group change date | Working | **Fixed**: a child born on the 31st now changes group on the 1st of the following month, matching the band logic |
| Typed age without a DOB | Partial | Stored with an estimated DOB (`dobEstimated`) and shown as estimated |
| Enrol a child: validation and duplicate warning | Working | Tests |
| Edit or delete a child or register row | Not built | Records are corrected by entering a new one. Replacing works for a same-day distribution |

### Maternal and nutrition

| Feature | Status | Evidence / note |
|---|---|---|
| Pregnancy registration, EDD, birth to lactating, then completed | Working | Tests |
| Supplementary nutrition distribution | Working | Tests: per group (pregnant, lactating, 6 m–3 y THR, 3–6 y hot meal), duplicate blocked, stock deducted |
| Poshan 2.0 / Arogya Lakshmi rules | Partial | Rules are configurable in `src/config/programme.js`. The Telangana profile notes Arogya Lakshmi figures with a "verify with the district office" caveat. Not presented as official national rules |
| Home visits, health events, referrals | Working | Tests |
| Clinical measurements (Hb, BP) | By design | Recorded only with a named source (ANM, PHC, MCP card). No diagnosis or treatment advice |

### Growth, pre-school and photos

| Feature | Status | Evidence / note |
|---|---|---|
| Growth measurement, typo guard, missing-measurement list | Working | Tests, voice example 4 |
| Pre-school attendance, activities, learning notes, concern to worker | Working | Tests, browser |
| Photo observation | Partial, honestly labelled | A structured checklist with photo quality checks, consent, four outcomes and referral. **No AI image model**: `src/visualModel.js` is a disabled stub and the report says "automated model: not enabled". No diagnosis and no syndrome classification |

### Voice and parent communication

| Feature | Status | Evidence / note |
|---|---|---|
| Voice/typed command bar (EN, HI, TE, mixed) | Working | Section 4 |
| Parent communication | Partial | Counselling script panel only. Nothing is sent to parents |

### Registers and reports

| Feature | Status | Evidence / note |
|---|---|---|
| Registers: view, filter by register | Working | Browser |
| Register search | Partial | Children list has search; register tables do not |
| Register export: CSV | Working | In the Android app it saves to Downloads/Balamitra and opens the share sheet (**new**) |
| Register export: Excel | Partial | CSV opens in Excel; no `.xlsx` |
| Register export: PDF and print | Working | **New** "Print / PDF" button on registers and the monthly report, with a print stylesheet. Verified by rendering an A4 PDF |
| Monthly report (EN/TE/HI) | Working | Browser. Calculated from records, not written by a language model |
| Poshan Tracker CSV | Working | **Fixed**: unmeasured children now get blank weight and height and "Not measured" instead of a placeholder 12.5 kg / 92 cm |

### Offline and Android

| Feature | Status | Evidence / note |
|---|---|---|
| Offline queue, sync, conflict resolution | Working | Verified in the 9 Dec walkthrough (DEVELOPMENT_STATUS.md). Not re-run in this audit |
| Android app (standalone, runs and stores everything on the phone) | Built, not installed | Section 7 |

## 2. Role checks

| Check | Result |
|---|---|
| Teacher cannot read or write maternal, growth, visual, distribution, CSV, pregnancy register; cannot create children | 403 on each (test) |
| Teacher state contains no Aadhaar, growth or nutrition history and only 3–6 y children | Confirmed (test) |
| Teacher voice command for pregnancy registration | Refused with the role named (earlier walkthrough) |
| Dual-role user reads maternal and pre-school; sees all age groups | Confirmed (test) |
| Register ids `__proto__`, `constructor`, `toString` | 404. Before this audit they returned 500 (**fixed**) |

## 3. Age boundaries

`classify(dob, on)` was checked on the day before and the day of each boundary:

| DOB | Day before | On the day |
|---|---|---|
| 2026-06-09 (6 months on 2026-12-09) | CHILD_0_6M | CHILD_6M_3Y |
| 2023-12-09 (3 years) | CHILD_6M_3Y | CHILD_3_6Y |
| 2020-12-09 (6 years) | CHILD_3_6Y | ABOVE_6Y (kept in history, out of active lists) |
| 2024-02-29 (leap day) | 2027-02-28: CHILD_6M_3Y | 2027-03-01: CHILD_3_6Y |

**Fixed:** a date-only DOB was read as midnight UTC. On a server west of UTC, that could put a child in the wrong band for a day. It is now read as a calendar day. The same results were confirmed with the server time zone set to Asia/Kolkata, UTC and America/New_York.

## 4. Voice-to-action results

The examples are from the audit brief. Each was parsed, then executed where a write applies.

| # | Input | Result |
|---|---|---|
| 1 | Register Lakshmi as a pregnant beneficiary… | Pregnancy registered |
| 2 | 24 pregnant women…, two absent | Parsed 24 / 2. Warns that only 5 are registered, so it is saved as a headcount |
| 3 | Ananya weight 8.4 kg | Growth recorded |
| 4 | Which children are missing growth measurement | Lists 4 children |
| 5 | Twenty-two children attended… | **Fixed**: hyphenated numbers now parse. Refused because the class has 10 children; with 8 present it asks the worker to tick the 2 absent |
| 6 | Generate this month's report | **Fixed**: now opens the monthly report |
| TE | అనన్య బరువు 8.4 కిలోలు | **Fixed**: Telugu-script name now matches Ananya |
| HI | अनन्या का वजन 8.4 किलो | **Fixed**: Devanagari name now matches |
| TE | లక్ష్మి అనే గర్భిణీ… | **Fixed**: the name is extracted before అనే |

Matching uses transliteration of Telugu and Devanagari letters with a small spelling tolerance. Every command shows a preview and writes nothing until confirmed.

## 5. Defects fixed in this audit

1. **Age-band time zone:** a date-only DOB was parsed as UTC, so a child could be in the wrong band for a day on a non-IST server.
2. **Month-end dates:** the next band-change date was wrong for DOBs on the 29th–31st.
3. **Prototype keys:** `/api/registers/__proto__` and `/constructor` returned 500.
4. **Error leaks:**
   - Express HTML error pages exposed file paths; errors are now short JSON.
   - Malformed JSON now returns 400 with a plain message.
5. **Headers:** `X-Powered-By` was exposed. It is removed, and `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and a CSP (`frame-ancestors`, `object-src`, `base-uri`) are added.
6. **Login rate limit:** there was none. Now 5 failures lock the ID for 10 minutes, and unknown IDs still compute a hash so timing does not reveal which IDs exist.
7. **Fabricated CSV values:** the Poshan CSV put a placeholder 12.5 kg / 92 cm on unmeasured children.
8. **Duplicate photo features:** feature ids repeated in one photo observation were stored twice.
9. **Unescaped HTML in the older screens:** child, parent and village names were inserted into the page unescaped. A name like `<img src=x onerror=…>` could have run script.
   - Those values are now escaped, and the CSV preview is escaped too.
   - Verified in Chromium: the name shows as plain text and no script runs.
10. **Voice parsing:**
    - hyphenated numbers;
    - "generate report";
    - Telugu and Hindi script names;
    - Telugu name before అనే.
11. **No print or PDF:** registers and reports had none. A "Print / PDF" button and a print stylesheet were added.
12. **Dual role:** users could hold only one role.

## 6. Known issues not fixed

| Issue | Severity | Note |
|---|---|---|
| scrypt runs synchronously on login | Low | Lock-out limits abuse. Make it async before many users |
| Sessions and data are in memory unless `DATA_FILE` is set; sessions are lost on restart | Medium for production | Fine for the demo; a database is needed for a pilot |
| Growth entries may be back-dated up to 400 days | Low | Deliberate for catch-up entry; could be narrowed |
| `referredTo` accepts free text beyond the configured targets | Low | |
| No cap on stored photos | Low | Photos are not uploaded to the server in full. Check before a pilot |
| No register search, edit or delete; no `.xlsx` | Medium | Section 1 |
| No self sign-up or admin screen for users | Medium for production | |
| CSP is minimal because the existing UI uses inline handlers | Low | A strict script policy needs the handlers moved to JS |

## 7. Android app

See FINAL_RELEASE_REPORT.md. In short:
- the debug-signed APK was built, and its structure, permissions and signature were validated;
- the app is standalone: the web app and the unchanged server code run on the phone, with records stored on the phone;
- the bundled app was tested in Chromium with no server: both roles, a saved voice command, a photo observation, records kept after a reload, and no request left the page;
- **installation on a device or emulator was not performed**: no device was connected and no emulator system image is installed.
