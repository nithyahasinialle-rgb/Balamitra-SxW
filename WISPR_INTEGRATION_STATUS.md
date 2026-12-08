# Wispr Flow integration status

## The short, honest version

**Balamitra does not call any Wispr API.** Wispr Flow is the *input method*: it turns speech into text in whichever field has focus. Balamitra makes sure the right fields exist, are labelled and are focusable, then understands the text with its own rule-based engine.

```
Worker speaks  ->  Wispr Flow types text into the command box  ->  Balamitra parses it (rules, EN/HI/TE)
   ->  preview + warnings  ->  worker confirms  ->  server re-checks and saves  ->  audit entry
```

Nothing in this repository claims a Wispr partnership, endorsement, usage statistics or results. We have **not** run Wispr Flow against the app in this build; see "Not tested".

## What was investigated

Sources: the public Wispr Flow site and help pages, and the Wispr MCP page (details in [COMPETITION_ANALYSIS.md](COMPETITION_ANALYSIS.md), section 7).

| Item | Finding | Decision |
|---|---|---|
| Dictation in any text field | Documented. | Build for it (below). |
| Personal Dictionary, Snippets | Documented as user features. | Ship recommended entries as a setup guide ([docs/WISPR_SETUP.md](docs/WISPR_SETUP.md)). The app cannot install them. |
| Public dictation API / SDK | **None found.** The developer page is marketing. | Do not call or invent one. |
| MCP server (`https://api.wisprflow.ai/connect/mcp`) | Read-only access to meeting notes, transcripts, scratchpad and calendar, via OAuth. Not a way to insert text, not a dictation API. | **Not configured and not used.** It does not help an Anganwadi worker enter records. |
| Command Mode | An article exists; we did not read it. | No claim. |
| Mobile | Wispr has iPhone and Android apps. Product names for the mobile input surface were not confirmed on the pages read. | We only say "use Wispr Flow on your phone or computer". |

## What Balamitra did to be Wispr-friendly

1. **One obvious place to dictate.** A floating microphone button (and the `Alt+V` shortcut) opens a command bar whose multi-line `textarea` is focused automatically, so dictation lands in it with no tap.
2. **Real, labelled fields everywhere.** Every input has a `<label for>`, a `name`, the correct `type` and `inputmode` for numbers and phone numbers, and no custom widgets that swallow text. Dates are native date inputs.
3. **Plain text in, structured meaning out.** The parser normalises Hindi and Telugu digits, English number words ("twenty four"), and "point" decimals ("eight point four"), because dictation tools vary in whether they output digits.
4. **Mixed language is fine.** Names match in Latin, Telugu or Hindi script, with one-letter spelling tolerance, so "చిట్టి బరువు 8.4 కిలో" works.
5. **Never trust a dictated number silently.** A weight of 84 kg is rejected, headcount mismatches are warned, and every command shows a preview and needs a tap to confirm.
6. **Own microphone as a fallback.** If Wispr is not installed, Chrome or Edge can use the built-in speech button; otherwise the text box still works with the keyboard.
7. **Voice navigation.** "Open registers", "what should I do today", "show monthly report" work from the same box.

## Where each Wispr feature helps

| Wispr feature | Where it helps in Balamitra |
|---|---|
| Dictation everywhere | Command bar, home-visit concerns, pre-school learning notes, referral reasons. |
| Personal Dictionary | Names (Telugu villages, scheme names like Arogya Lakshmi, THR, ANM, PHC), so they are typed correctly. |
| Snippets | Spoken cues that expand into a complete command sentence the parser understands. |
| Backtrack and filler removal | Cleaner dictated numbers. |
| Mid-sentence language switching | Telugu names inside an English sentence. |

## Tested vs not tested

**Tested here:** the command engine on typed English, Hindi and Telugu sentences (automated tests), focus and labelling of the command box (in the in-app browser).

**Not tested:** Wispr Flow dictating into the app, on any device. Real-world accuracy, latency and how Wispr formats Telugu numerals are unknown until someone runs it. Do the dry run on 11 Dec (see [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)). Whatever it shows, report what it showed.

## What we will not say on stage

- That Balamitra "integrates with the Wispr API" or "uses the Wispr MCP".
- Any accuracy, speed-up or usage number for Wispr, because we have none.
- That Wispr works in the app on phones, until it has been tried on a phone.
