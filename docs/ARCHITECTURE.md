# Balamitra architecture

Balamitra is a small Node.js app with no build step. One Express server sends the static frontend from `public/` and a JSON API from `server.js`. All the logic for parsing, growth and explanations lives in plain modules under `src/`, so you can read and test it without a browser.

## Request flow

1. The worker speaks in the **Observe** tab. The browser's Web Speech API turns her speech into text in the chosen locale (`te-IN`, `hi-IN`, `kn-IN`, `mr-IN` or `en-IN`). She can also type the sentence or tap a sample note.
2. The text goes to `POST /api/voice/parse`. `voiceParser.js` returns a draft record. Nothing is saved yet.
3. The worker checks the draft and confirms. `POST /api/observations` saves growth, nutrition and development entries together, and enrols a new child if the name is not on the register.
4. `GET /api/state?lang=xx` sends back every child with a computed weight trend, growth estimate, 5-day nutrition strip, Connect the Dots story, speech guidance and a suggested activity, all in the chosen language.
5. `GET /api/poshan-csv` builds the export straight from the same store.

## Modules

| File | What it does |
|---|---|
| `src/voiceParser.js` | Finds the child by name aliases in all five scripts, with Levenshtein fuzzy matching up to distance 2. It reads number words and digits for age, weight in kg and height in cm, and picks out meals, illness words and the development domain. It is fully rule-based. |
| `src/growthEngine.js` | `evaluateTrajectory` reports a gain above 0.05 kg as INCREASING and a loss above 0.2 kg as DECREASING. `computeWhoZScoreProxy` estimates weight-for-age and height-for-age against WHO medians for ages 1 to 6, using an approximate SD rather than the full WHO LMS method. It also gives the trend summary in five languages. |
| `src/connectDotsEngine.js` | Joins the latest weight trend, recent illness, meals and development follow-ups into a headline, a short story and a recommendation, with dedicated stories for each special-needs profile. `getWhatChangedSummary` gives the "What changed?" view. |
| `src/speechGuidelines.js` | Age milestones and red flags from 12 months to 6 years in five bands, plus localised RBSK / DEIC referral guidance. |
| `src/seedData.js` | 15 sample children at a demo centre (three with special-needs profiles), their growth, nutrition and development history, and the activity library. All of it is made up. |
| `public/app.js` | The single-page UI: the Today, Observe, Children and Insights tabs, a child story view, a guided 6-step tour, language switching and the microphone. |

## API

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/health` | none | Status, plus whether the optional Bhashini key is set |
| GET | `/api/state?lang=en\|te\|hi\|kn\|mr` | none | Enriched children, attendance, speech milestones and the last 10 worker decisions |
| POST | `/api/voice/parse` | `{ spokenText }` | Draft observation (not saved) |
| POST | `/api/observations` | `{ childId or name, ageYears, weightKg, heightCm, mealDetails, observationText, rawSpeech, hadIllness, needsFollowUp, domain }` | `{ ok, childId, childName }` |
| POST | `/api/children` | `{ name, ageYears, gender, fatherName, motherName, villageWard, weightKg, heightCm, notes }` | New child |
| POST | `/api/attendance/toggle` | `{ childId }` | Attendance map |
| POST | `/api/attendance/mark-all` | none | Attendance map |
| POST | `/api/activity-feedback` | `{ childId, activityId, decision, notes }` | `{ ok }`. `decision` is the worker's choice, such as `CHANGE` or `SKIP` |
| POST | `/api/reobserve` | `{ childId, activityTitle, outcome, notes }` | `{ ok }`. `outcome` is `COMPLETED_EASILY`, `NEEDED_HELP` or anything else for disengaged |
| GET | `/api/poshan-csv` | none | `text/csv` |

### Poshan Tracker CSV columns

`Beneficiary_ID, Child_Name, Age_Months, Gender, Father_Name, Mother_Name, Aadhaar_Last4, Weight_Kg, Height_Cm, Growth_Category, THR_Given, Meal_Provided, Sync_Status`

THR is marked for children under 3 and the hot cooked meal for children aged 3 to 6. Only the last four Aadhaar digits are stored.

## Storage

The store is in memory and is copied from `seedData.js` at start-up. Anything you add lasts until the server restarts. This is on purpose for the demo: every judge sees the same starting centre, and no real child data ever sits on disk.

## Quick API check

```bash
curl http://localhost:3000/api/health
curl -X POST http://localhost:3000/api/voice/parse \
  -H "Content-Type: application/json" \
  -d '{"spokenText":"Chitti weight 11 kg, ate rice and dal, had fever"}'
```

## Finale additions (December 2026)

The Round 2 architecture above is unchanged. The finale build adds modules next to it; see the README for the user-facing summary and [DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md) for what was verified.

- `src/auth.js`: roles and permission strings, scrypt-hashed demo passwords, in-memory bearer tokens. `server.js` runs `authenticate` on every `/api` route except `/api/health` and `/api/auth/*`, and projects the child list per role.
- `src/ageClass.js` and `src/config/programme.js`: age group from date of birth against configurable bands; entitlements per programme profile.
- `src/maternal.js`, `src/records.js`, `src/visual.js`: write paths. Each exports plain functions (`registerMother`, `recordDistribution`, `recordGrowth`, ...) used by both the form routes and the command executor, so voice and forms cannot drift apart.
- `src/registers.js`: registers, tasks and the monthly report. All are computed views over the same records.
- `src/commands.js`: `parse` (no writes) and `execute` (re-parses on the server, re-validates, then calls the functions above). Idempotent through the `X-Client-Op` header.
- `src/store.js`: extra collections, the audit trail, optional `DATA_FILE` persistence.
- Browser: `finale-core.js` (loads first: sign-in, offline queue in IndexedDB, read cache), `finale.js` (navigation by role, command bar, tasks, sync panel), `finale-screens.js` (mothers, registers, pre-school, photo observation), `finale-i18n.js` (loads last: shows the new screens in Telugu or Hindi by translating rendered text in place, so screen code and server logic stay unchanged).
