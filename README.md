<p align="center">
  <img src="public/balamitra_logo.png" alt="Balamitra logo" width="160">
</p>

<h1 align="center">Balamitra</h1>
<p align="center"><b>बालमित्र · బాలమిత్ర · ಬಾಲಮಿತ್ರ</b></p>
<p align="center">A voice-first co-pilot for India's Anganwadi workers.<br>Speak once. Track growth. Act early. Export in one tap.</p>

<p align="center">
  Scaler × Wispr Flow · <b>Build for Bharat</b> · Round 2 · Team Balamitra
</p>

---

## Run it in one command

```bash
git clone https://github.com/nithyahasinialle-rgb/Balamitra-SxW.git
cd Balamitra-SxW
docker compose up --build
```

Open **http://localhost:3000**. That is all. No `.env` file, no sign-up and no keys are needed.

Prefer Node? `npm install && npm start` (Node 18 or newer) opens the same app on port 3000.

> Use Chrome or Edge to try the live microphone. In every other browser you can still type a sentence or tap one of the sample voice notes.

## The problem

India has about **14 lakh Anganwadi centres**. Each one is usually run by a single worker who looks after the young children of her village, keeps a stack of paper registers and then types the same data again into the Poshan Tracker app.

- In July 2026 the Lok Sabha took up a question on the extra digital load placed on Anganwadi workers.
- In December 2025, unions representing **1.10 lakh workers** in Maharashtra went to the Bombay High Court over app glitches, server downtime and unpaid overtime.
- In November 2026 the Wayanad MP wrote to the Centre about network failures and Hindi-only training videos for Malayalam-speaking workers.

The result is that workers spend their day recording instead of observing, and small warning signs get missed. A two-year-old's weight can slip after a fever while she still shows as "Normal" on paper.

## What Balamitra does

| Step | What the worker does | What Balamitra does |
|---|---|---|
| **Speak** | Says one sentence in her own language: *"Chitti weighs 11 kg, ate rice and dal, had fever last week"* | Turns it into a draft record: child, weight, height, meals, illness and development notes |
| **Confirm** | Checks the draft and taps once | Saves growth, nutrition and development together |
| **Understand** | Opens the child's story | Shows the weight trend, a WHO-median growth estimate and a plain "Connect the Dots" explanation |
| **Act** | Chooses **Do Activity**, **Change** or **Skip** on a suggested activity or meal | Logs her decision and the child's response for next time |
| **Report** | Taps export | Downloads a 13-column, Poshan Tracker-compatible CSV, so nothing is typed twice |

### Features

- **Voice intake in 5 languages:** Telugu, Hindi, Kannada, Marathi and English (`te-IN`, `hi-IN`, `kn-IN`, `mr-IN`, `en-IN`). The interface switches script instantly.
- **Deterministic parser:** rule-based extraction with number words in every language and fuzzy name matching (Levenshtein distance of 2 or less). No language model ever touches a clinical number.
- **Growth engine:** weight trend (increasing, stable or decreasing) and weight-for-age and height-for-age estimates against WHO medians.
- **Connect the Dots:** links illness, meals, weight change and classroom behaviour into one short, explainable story with a "Why this?" reason.
- **5-day nutrition strip:** a dietary diversity score and a concrete meal suggestion using local foods.
- **Inclusive by default:** profiles, adapted activities and diet plans for children with speech and hearing needs, cerebral palsy and sensory needs, plus a speech screener with age-based red flags from 12 months to 6 years and RBSK / DEIC referral guidance.
- **Register-aligned:** a searchable master register with admission dates, THR (6 months to 3 years) and hot cooked meal (3 to 6 years) badges, and a one-tap attendance register.
- **Accessible:** high-contrast text, large tap targets, a typed fallback for every voice step and a guided 6-step tour for evaluators.
- **Human in the loop:** it suggests and never diagnoses. The worker always decides.

## Try this in two minutes

1. Open the app and press **Tour** for a guided walkthrough, or pick a language at the top.
2. Go to **Observe**, tap the microphone (or a sample voice note) and speak about a child.
3. Check the draft and press confirm.
4. Open **Children**, then **Chitti**, to see how the engine caught her drop from 11.4 kg to 11.0 kg after a fever.
5. Look at **Shiva**, **Radha** or **Mahesh** for the adapted activities and the speech screener.
6. Under **Insights**, export the Poshan Tracker CSV.

The app ships with 15 sample children at a demo centre. Every name, parent and Aadhaar digit in the sample data is made up.

## How it is built

```
Browser (public/)                         Node + Express (server.js)
┌──────────────────────────────┐         ┌──────────────────────────────────┐
│ Web Speech API (5 locales)   │  text   │ /api/voice/parse → voiceParser   │
│ Typed fallback, sample notes │ ──────► │ /api/observations                │
│ Today · Observe · Children   │         │ growthEngine · connectDotsEngine │
│ Insights · Tour              │ ◄────── │ speechGuidelines · seedData      │
└──────────────────────────────┘  JSON   │ /api/poshan-csv                  │
                                         └──────────────────────────────────┘
```

- **Backend:** Node.js 20 and Express 4, which is the only runtime dependency.
- **Frontend:** plain HTML, CSS and JavaScript with no build step.
- **Container:** `node:20-alpine`, port 3000.
- **Storage:** in memory and seeded on start. Records you add reset when the server restarts, which keeps every demo identical.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full API, the engines and the data model.

## Project layout

```
.
├── server.js               Express server, API routes, in-memory store
├── src/
│   ├── voiceParser.js      Multilingual sentence → structured observation
│   ├── growthEngine.js     Weight trend and WHO-median estimates
│   ├── connectDotsEngine.js  Explainable child story and "what changed"
│   ├── speechGuidelines.js Age milestones, red flags, referral guidance
│   └── seedData.js         15 sample children, observations, activities
├── public/                 index.html, app.js, styles.css, logo
├── docs/                   Architecture notes and the pitch deck
├── Dockerfile
└── docker-compose.yml
```

## Responsible design

- **No diagnosis.** The growth figures are estimates against WHO medians, not the full WHO LMS method, and the wording stays neutral and observational.
- **No language model on clinical data.** Parsing and growth logic are plain, testable rules.
- **Less personal data.** Only the last four Aadhaar digits are ever stored or exported.
- **The worker decides.** Every suggestion can be done, changed or skipped, and her choice is logged.

## Configuration

Nothing is required. `.env.example` lists the optional settings:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `NODE_ENV` | `production` | Node environment |
| `BHASHINI_API_KEY` | not set | Reserved for a future Bhashini speech fallback. It is not used yet; `/api/health` only reports whether it is set. |

## Pitch deck

[docs/Balamitra_Pitch_Deck.pdf](docs/Balamitra_Pitch_Deck.pdf)

## Team

**Team Balamitra**, VNR Vignana Jyothi Institute of Engineering and Technology, Hyderabad

- Alle Nithya Hasini
- Sharan Tangalapally

Built for the Scaler × Wispr Flow **Build for Bharat** hackathon, Round 2.
