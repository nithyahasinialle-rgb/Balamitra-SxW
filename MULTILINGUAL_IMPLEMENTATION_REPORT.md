# Multilingual implementation report

Languages: English (en), Telugu (te), Hindi (hi), Marathi (mr), Kannada (kn).

## How it works

- `public/locales/<lang>.js` holds each language:
  - `messages`: an English phrase and its translation;
  - `patterns`: sentence shapes that contain numbers or names, such as "11 children need a growth measurement".
- `public/i18n.js` translates every text node on the page, plus the `placeholder`, `aria-label` and `title` attributes, and it watches for new content. It remembers each original English text, so switching language again re-translates in place.
- **Switching language** (the header switch, or anything that calls `BMI18N.setLang`) changes the whole interface at once.
  - The current screen, an open dialog and anything already typed are kept.
  - If no form holds unsaved input, text that comes from the app's own logic (insights, the report summary, education cards) is loaded again in the new language.
- **The choice is saved** on the device (`balamitra-lang`) and restored at the next start.
- **Never translated:** names, numbers, dates, IDs and anything a worker typed. A pattern keeps its `$n` groups exactly as they are.

## Coverage

| | te | hi | mr | kn |
|---|---|---|---|---|
| Interface phrases | 816 | 816 | 816 | 816 |
| Sentence patterns | 106 | 106 | 106 | 106 |
| Monthly report summary | yes | yes | yes | yes |
| Nutrition education cards | yes | yes | yes | yes |
| Classroom activities (sample content) | yes | yes | yes | yes |
| Child insights and speech guidance | yes | yes | yes | yes |
| Voice commands understood | yes | yes | yes | yes |
| "Try saying" examples in that language | yes | yes | yes | yes |

The test `i18n: every language has every message and every sentence pattern` fails the build if one language lacks a phrase or pattern that another has.

## Checked in the browser

The standalone bundle was opened and signed in as the dual-role user, then switched to Marathi, Kannada and Telugu. In each language:
- every tab and every dialog opened by a button was visited;
- every text node still in English was listed with `BMI18N.missing()`.

**What remains in English, by design:** names, parents' occupations, measurements (WAZ, DDS), dates, and abbreviations used as such (SAM, MAM, THR, HCM, MoWCD). Meal notes and observation notes from the sample data also stay in the language they were entered in.

Screens were checked at 375 px for clipped Indic text. None was seen.

## Fonts

- The font list puts the phone's own system font first.
- After it come Noto Sans Telugu, Noto Sans Devanagari and Noto Sans Kannada, which are built into Android, and Nirmala UI on Windows.
- Indic languages get a taller line height, so vowel signs above and below the line are not cut off.
- No font files are bundled.

## Voice in each language

`src/commands.js` understands, in all five languages:
- digits and number words, including decimals ("8.4", "eight point four");
- units (kg, cm, months, years);
- keywords and case endings.

A name written in Telugu, Kannada or Devanagari matches its Latin spelling in the records: "ಅನನ್ಯಾಳ" finds Ananya.

Tests: `commands: every example shown to the worker parses in every language` and `commands: Kannada and Marathi details are read correctly`.

## Limits

- The Telugu, Hindi, Marathi and Kannada text was written for this release and **has not been reviewed by native speakers**. It should be reviewed before field use.
- Dates are shown as stored (for example 2026-12-10). Month names are not translated.
- Wispr Flow's own language is set inside Wispr Flow. Balamitra cannot change it.
- Report table field names (for example "PREGNANT: 5") stay in English.
