# Finale demo script

Everything shown must be real, working behaviour. All people and numbers in the demo are **sample data** (labelled in the app and the README). We have no adoption numbers, no clinical results and no government endorsement, and we say so if asked.

Before you start: `docker compose up --build`, open http://localhost:3000, click **Status** in the header once to confirm "Online, all synced". If Wispr Flow is on the demo machine, test it in the command box beforehand (see [WISPR_SETUP.md](WISPR_SETUP.md)). Press the header worker chip, then **Reload sample data**, for a clean start.

## The one-minute version (judges should get the value in the first minute)

> "An Anganwadi worker looks after pregnant women, new mothers and children from birth to six. She keeps a dozen registers and re-types the same facts into an app, often with no signal. Balamitra lets her **say what she did**. Wispr Flow turns her voice into text; Balamitra works out what she meant, shows her exactly what it will change, and one tap updates the profile, the register, the stock and the monthly report together. Her colleague, the pre-primary teacher, sees only the classroom. It works with no connection, and it never gives a diagnosis."

## The 16 steps (suggested sequence), with the exact words

| # | Step | Say or do | What to point at |
|---|---|---|---|
| 1 | The problem | Short story from the one-minute version. | Worker spends the day recording instead of observing. |
| 2 | Open Balamitra | Open the app. | Sign-in appears first. Nothing is visible before sign-in. |
| 3 | Worker login | Tap **Continue as Anganwadi Worker**. | Today shows a task list computed from records (nutrition not yet recorded, children needing weights, Anusha's delivery in 12 days). |
| 4 | Teacher login | In another window or after the worker part, sign in as the **Pre-Primary Teacher**. | Only 4 tabs. Only the 3 to 6 year group. No mothers tab, no growth, no photos. Try to "register pregnant woman" in the command bar: it is refused with a clear message. |
| 5 | Register a pregnant beneficiary (Wispr) | Tap the mic button. Dictate: **"Register pregnant woman Lata, age 24, due in 6 months"**. Press Enter. | Preview with name, age, due date, and a warning that the village is missing. Tap **Confirm and save**. Open Mothers: Lata is there, marked incomplete. |
| 6 | Nutrition distribution by voice | Dictate: **"Distributed nutrition to 5 pregnant women, Meena absent, 1 absent"**. | The preview shows 5 served, 1 absent, entry type "named". Confirm. |
| 7 | Automatic register updates | Open Registers, then **Nutrition**, **Food stock**, then **Pregnancy**. Open the monthly report. | One sentence changed the distribution register, each woman's history, the stock and the report. "Enter once, update everywhere." |
| 8 | Open a child profile | Children tab, tap Chitti. | Existing growth story and Connect the Dots are unchanged. |
| 9 | Automatic age classification | Children tab. Use the age filters. Open **Vihaan**. | Age comes from date of birth: Vihaan is 35 months and moves to the 3 to 6 group in about two weeks, automatically. Say that "DOB estimated" badges are old records with no birth date. |
| 10 | Growth by voice | Dictate: **"Record weight 9.1 kg for Ananya"**. Then try **"Record weight 91 kg for Ananya"**. | The first updates the profile, growth register and report. The second is refused as a likely dictation slip. |
| 11 | Image observation | Observe tab, **Start photo observation**. Pick a child, the *Eyes* category, show the reference drawing, tick consent, take or choose a photo, tick one feature. | Result reads **"Visible feature requiring professional assessment"**. Open "what happened, step by step". Say clearly: the app does not look at the photo and does not diagnose; the worker ticks what she sees. |
| 12 | Referral documentation | Registers, **Referrals**. | The referral to the ANM was created with the reason, source and date. |
| 13 | Pre-school attendance and activities | As the teacher, dictate **"Complete preschool attendance with 9 present"**. Tick the absent child. Then **"Classroom activity rhymes and counting, 9 children"**. | The class has 10 children. Say "22 present" and show that it is refused, because only 10 are registered. |
| 14 | Telugu or Hindi voice | Dictate **"చిట్టి బరువు 8.4 కిలో"** or **"24 गर्भवती महिलाओं को पोषण दिया, 2 अनुपस्थित"**. | Understood in the same preview. The second says 24 served and 2 absent, which does not match the 6 registered, so it warns and saves a headcount only. |
| 15 | Monthly report by voice | Dictate **"Open monthly report"**. Switch the report language to Telugu or Hindi. | Say plainly: the summary is calculated from records, not written by an AI. |
| 16 | Mobile compatibility | Resize the browser to phone width or open on a phone. Show the bottom navigation and the install-to-home-screen option. | Say it is a web app that installs as a PWA. **Do not say native app.** |

## Fallback: connectivity failure (or any live failure)

Use this on purpose, as step 17, if there is time. It also saves you if the network drops.

1. Turn Wi-Fi off (or the machine is already offline).
2. The header shows **Offline**. Do a pre-school attendance, or dictate a growth entry.
3. The app says **"Saved on this device. It will sync when you are online."** The header shows "Offline, 1 saved on device".
4. Turn Wi-Fi on. The chip changes to Syncing, then "Online, all synced". The register shows the record.
5. Say: it works only after at least one online visit on that device, and the server restarts sign everyone out. Both are in the README.

**If the app itself will not start**: play the recorded demo video from the Round 2 submission, then show the repository, `npm test` (42 passing tests) and the registers code. Do not improvise numbers.

**If Wispr Flow misbehaves**: type the sentence. The box is an ordinary text box. Say so.

## Talking points

**Architecture, in four lines**
- Browser app (vanilla JS, no build step) and a Node/Express server. Data lives in memory or an optional JSON file. Docker Compose with no keys.
- A permission-based role model; the server removes fields the teacher must not see.
- A date-of-birth age engine with configurable bands drives dashboards, registration, registers, growth and the command engine.
- A rule-based multilingual command engine: preview, confirm, server re-check, audit. No language model is in the loop, so it works offline and cannot hallucinate a clinical number.

**Wispr Flow's contribution (accurate wording)**
"Wispr Flow is how the worker speaks. We have no Wispr API and do not claim one. We built the app to be dictated into: one labelled box that is already focused, a vocabulary list and snippet cues for Wispr's own dictionary, and a parser that copes with how dictated numbers and mixed languages arrive."

**Impact (no invented numbers)**
- Fewer re-typings: one spoken sentence updates up to four records.
- Fewer silent errors: typo checks, duplicate blocks, a preview before every save.
- Works when the network does not.
- Role separation protects mothers' records from classroom access.
- We have not measured time saved with real workers. If asked, say so and say what we would measure.

**Differentiation**
Role-aware (worker versus teacher), age-aware from birth date, maternal plus child in one record, registers that stay in sync, honest image observation (no diagnosis), offline-first, and runs with `docker compose up` and no keys.

**Questions to be ready for**
- "Is the image AI accurate?" There is no image model. It is a structured observation aid with a referral. That is deliberate.
- "Is this a Wispr integration?" Wispr is the input method. We say exactly what we built around it.
- "Where is the data stored?" Memory, or a JSON file you choose. A real deployment needs a database and proper consent management; we say that.
- "Are the Telugu and Hindi texts reviewed?" Not yet by a native speaker. Every screen switches with the language buttons; tap తెలుగు or हिन्दी during any step to show it.
