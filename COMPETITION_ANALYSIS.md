# Competition analysis: Scaler × Wispr Flow "India Runs on Voice"

Prepared 8 Dec 2026 for the Round 3 finale on 13 Dec 2026.

**How to read this.** Everything under "Confirmed" comes from a source we could read: the public site, Wispr's own pages, or the emails Scaler sent to the team. Everything under "Recommendation" is our own judgement and is labelled as such. Where a rule is not published, it is listed in section 9 and was not guessed.

Sources read:

| Tag | Source |
|---|---|
| WEB | https://hackos.scaler.com/wispr/ (read 8 Dec 2026) |
| E-R2 | Scaler email "Round 2 is live. Time to build" (27 Nov) |
| E-F1 | Scaler email "Congratulations, you made it to the Finale!" (4 Dec) |
| E-F2 | Scaler email "Lots to look forward to at the Finale" (7 Dec) |
| E-F3 | Scaler email "Finale FAQs: Everything you need to know" (8 Dec) |
| WF | https://wisprflow.ai/features, https://wisprflow.ai/developers, https://docs.wisprflow.ai/ |
| MCP | https://github.com/Wispr-AI/wispr-flow-plugin (README) |

## 1. Confirmed competition objectives

- Theme: **India Runs on Voice**. Build voice-first tools "where voice is the main way in, made for how India lives and works, and built hands-free with Wispr Flow." (WEB)
- The product is meant to be something "millions of people could use." (WEB)
- Participants are encouraged to build the product itself by voice: "dictate your requirements, prompt your AI coding tool by voice, and write your README and deck out loud." (E-R2)
- Round 3 "picks up right where Round 2 left off. You'll keep building on the prototype you created in Round 2, taking it from a promising start to a finished product that shows what voice can do for India." (E-F2)

## 2. Applicable track

Five tracks are published: Civic services, Healthcare, Education, Small business, Everyday access. (WEB)

- **Primary: Healthcare.** The site's example is "Symptom intake in regional languages" and the stated unlock is "Care for patients who think in their mother tongue." Balamitra's Anganwadi workers are frontline health and nutrition workers.
- **Secondary: Education.** The pre-primary teacher role (ages 3 to 6) connects to the Education track's "Learning for first-generation students."
- Whether a team's track choice is scored is not stated anywhere we could read. See section 9.

## 3. Published evaluation criteria

**None are published.** The site says: "The evaluation criteria for each round are shared in that round's details when it goes live." (WEB, FAQ 07)

The only scoring-related statements we found are these, and they are Round 2 hints, not a rubric:

- "If 'docker compose up' doesn't start your app, your submission isn't score[d]." (E-R2)
- "Make sure your deck describes what your code actually does. The two are checked against each other." (E-R2)
- The 1st to 3rd places are decided by "highest total score." (WEB). The components of that score are not listed.

No Round 3 rubric has been sent. Detailed Round 3 instructions "will be shared closer to the event date." (E-F3)

## 4. Mandatory requirements

Confirmed for **Round 2** (already submitted, but Round 3 builds on it, so the same hygiene should hold):

- Public repo on the Docker Compose template; `docker compose up` starts the app with no extra steps; environment variables or API keys listed in the README. (E-R2)
- Public YouTube video of the prototype running its core flow. (E-R2)
- Investment-style deck: problem, solution, addressable market, downstream dependencies (voice providers, models, APIs), go-to-market. (E-R2)

Confirmed for **Round 3 / finale day** (E-F1, E-F3):

- Attend in person at Scaler's campus, Electronic City, Bengaluru, **Sunday 13 Dec 2026**. Check-in opens 7:30 AM, the day ends 8:00 PM. Each team gets its own check-in slot, shared 1 to 2 days before.
- Bring: a **laptop and charger**, a **valid government photo ID**, and the **acknowledgement email** confirming participation (due from Scaler by end of day Wed 9 Dec).
- Team membership is locked.
- Entry is limited to registered participants. Exceptions (for example a guardian or child) go through wispr.support@scaler.com.
- RSVP form: the finale emails asked finalists to confirm by 8 and then 9 Dec. **We have not verified that it was submitted.**

## 5. Finale expectations

Confirmed:

- Teams "build and demo in person, in front of Wispr leadership, AI founders and investors." (WEB)
- Round 3 is a continuation of the Round 2 prototype. (E-F2, E-F3)
- 500 teams were shortlisted. The prize pool of ₹30 lakh goes to the top 15 only. 4th to 15th place get ₹1.25 lakh each. (E-F3, WEB)
- Every finalist gets: Wispr Flow Pro for 12 months, Emergent AI credits, merchandise, mentor feedback (30+ mentors), and a chance at interviews and a sponsored trip to Singapore. (E-F2, E-F3)
- The jury (E-F2): Pratik Poddar (Nexus Ventures), Chandra Ranganathan (MoneyControl), Dhruv Jain (PeakXV), Gajendra Jangid (Cars24), Kaushik Srinivasan (Together Fund), Suhas Motwani (The Product Folks), Kiran Bangalore (Microsoft), Amar Srivastava (Scaler).
- Venue note: "The venue will be busy, so a dedicated mic helps." A headset or earphones with a built-in mic is recommended. (E-F3)

Not confirmed: demo length, whether there is a slide pitch, whether a live build task is set, wifi availability, scoring weights.

## 6. Rules and restrictions

Confirmed:

- Any editor, terminal or AI tool is allowed ("ChatGPT, Claude or Cursor"). (WEB FAQ 09)
- Any Indian language is allowed, and "Flow detects the language you're speaking, so you can switch mid-sentence." (WEB FAQ 08)
- Teams may not change membership. (E-F3)

Not published: restrictions on third-party APIs, models, datasets or pre-existing code; rules on sample data; rules on demo hardware.

## 7. What Wispr Flow actually is (confirmed capabilities only)

From WF and MCP:

| Capability | What the sources say | What it means for Balamitra |
|---|---|---|
| Dictation in any app or website | "Flow works everywhere: Notion, Gmail, Google Docs, WhatsApp, Cursor, anything with a text field." | Balamitra needs **real, focusable, labelled text fields**. Wispr types into whatever field has focus. |
| 100+ languages, auto-detect, mid-sentence switching | Features page, FAQ | A single text box can take Telugu, Hindi and English together. The app must handle mixed-script text. |
| Personal Dictionary | Learns corrections; terms can also be added manually | We can ship a recommended vocabulary list to paste in. |
| Snippets | "Speak the cue, and Flow pastes the full, formatted text" | We can ship ready-made entry templates. |
| Styles | "Only available in English and on desktop." | Do not rely on it for Telugu or Hindi. |
| Backtrack, filler removal, auto punctuation, numbered lists | Features page | Helps dictated numbers and lists arrive clean. |
| Devices | Mac, Windows, iPhone, Android | Mobile use is through Wispr's own apps. Names such as "Flow Bubble" and "iOS Flow Keyboard" were **not** found on the pages we read, so we do not repeat them as fact. |
| Command Mode | A help-centre article exists ("How to use Command Mode") | We did not read it. We make no claim about it. |
| MCP server | `https://api.wisprflow.ai/connect/mcp`. Sign in with your Wispr account via OAuth, no API key. **Read-only**: search and read meetings, transcripts, scratchpad notes and calendar events. Needs Notetaker with Cloud Sync. Not available for HIPAA-covered accounts. | It does **not** insert text into apps and is **not** a dictation API. It is useful only for pulling our own meeting notes into an AI coding tool. |
| Developer page | A marketing page about dictation for coders (syntax-aware, file tagging). It shows a "dictation API" graphic but gives **no API documentation**. | **No public Wispr dictation API was found.** We must not call or invent one. |

**Consequence.** Wispr Flow is the *input method*, not a service we call. The honest and strongest architecture is:

> Wispr Flow turns speech into text in any field → Balamitra's own rule-based engine reads that text → the worker confirms → Balamitra saves.

Balamitra must keep its own microphone fallback (the browser's speech recognition), because a worker may not have Wispr installed.

## 8. Opportunities for differentiation (Recommendation)

These are our judgement, not competition rules.

1. **Be the best Wispr-native web app in the room.** Make one always-visible command field with correct focus, labels and mobile keyboard hints, so dictation from Wispr "just works" on a phone and a laptop. Most teams will build a custom mic button and ignore Wispr's real strength.
2. **Voice to action with confirmation.** Speak one sentence, see exactly what will be saved, tap once. That is safer than free-form LLM output and easy to demo.
3. **Enter once, update everywhere.** One spoken entry updating the profile, the register, the stock count and the monthly report is concrete and visible.
4. **Honest AI.** Judges who are investors and AI founders will probe fake AI. A product that states plainly "rule-based, no diagnostic model" and shows its guardrails is more credible than one that overclaims.
5. **Offline-first for rural reality.** A queue with visible "saved locally / pending / synced" states is a strong, demonstrable reliability story.
6. **Two roles, one app.** The Anganwadi worker and the pre-primary teacher see different, permission-checked views of the same records.

## 9. Missing information requiring confirmation

Items we looked for and could not find. **Do not assume answers.** Ask on the day or at wispr.support@scaler.com.

1. The Round 3 scoring rubric and weights.
2. The Round 3 detailed instructions ("closer to the event date").
3. Demo format and length: stage pitch, table demo, or both; whether a deck is needed on the day.
4. Whether a live build task is part of Round 3 ("build and demo in person").
5. Internet and wifi availability at the venue, and whether mobile hotspots are allowed. (This decides whether the offline fallback is the main demo or the backup.)
6. Whether a Docker environment is available on the demo machine. (Bring the app so it also runs with plain `node server.js`.)
7. Whether sample or synthetic data is acceptable and how it should be labelled. (We label it regardless.)
8. Whether the repo must stay frozen at the Round 2 commit or may keep receiving commits until the finale.
9. Whether the finale RSVP form was submitted by the team, and whether the acknowledgement email arrived by 9 Dec.
10. Check-in slot (due 1 to 2 days before the event).
11. Whether Round 3 judging uses the Healthcare and Education track choice.
