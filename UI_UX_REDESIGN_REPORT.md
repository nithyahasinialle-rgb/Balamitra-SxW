# UI and UX redesign report

The Balamitra colours are unchanged: gold `#F0B31C`, black `#121212`, cream `#FBF9F4`, white cards, and the same green, amber and red for status. Only shape, type, spacing and amount of text changed. There are no charts or graphs anywhere in the app.

## iOS-style layer (`public/finale.css`)

| Element | Now |
|---|---|
| Font | The phone's system font (Apple's system font on iPhone and Mac, Roboto on Android), with semibold headings. No font files are downloaded or bundled |
| Header | A flat gold bar with a hairline bottom edge, in place of the rounded curve |
| Language switch | A full-width segmented control: grey track, with the chosen language on a raised white segment. Before, "EN" was hidden and had to be scrolled to |
| Cards and rows | White, no border, 12–14 px corners, a `›` arrow on rows that open something, and large screen titles |
| Buttons | Filled rounded rectangles 50 px tall; small buttons are 34 px capsules. A pressed button fades, as on iOS |
| Text fields | Grey filled fields 48 px tall that turn white with a gold outline while you type |
| Filters | Grey capsules; the selected one is black |
| Tab bar | Translucent white with a hairline top edge; the active tab is black with a gold icon, and the bar respects the phone's safe area |
| Dialogs | On a phone they rise from the bottom as a sheet with a grab handle; on wide screens they stay centred |
| Toasts | A dark translucent capsule |

## Less text

| Screen | Removed or shortened |
|---|---|
| Header | Centre code removed. The long role line is replaced by the user's name (the role is still in the account panel). Name and sync status share one line. The header is about 25% shorter |
| Today | Removed three cards that repeated other controls: the tour card (the header has a Tour button), the date and clock card, and "Speak Observation" (the floating mic does this). Also removed: the "worked out from the records" line and "SNP Register: HCM & THR Active" |
| Children | Rows went from 7 lines to 3: name with age group and age, then mother · ward. Father, ICDS ID, Aadhaar and enrolment date are still on the profile and still searchable. Two overlapping filter rows became one (All, the three age groups, Special care). The subtitle and the centre banner were removed |
| Mothers, Registers | The explanatory sentences under the titles were removed. The register caveat now sits under the table |
| Observe | Shorter labels ("Child", "Samples"). The photo observation note is now "Never names a condition." |
| Insights | Removed "Generates calibrated CSV registers matching Ministry of Women & Child Development columns", which claimed more than can be shown |
| Activity photos | The notice is now one line |

**Kept on purpose:** the consent and no-face-matching notice, "Never names a condition", "DOB estimated", the register caveat, and the Wispr Flow explanations in the voice sheet.

## Voice button

- An original five-bar voice-wave mark, with no text and no Wispr branding.
- A 64 px circle at the bottom right.
- It is black when idle and turns gold, with moving bars, only while it is listening. It listens only after a tap.
- While a sheet is open, it moves into the dimmed area above the sheet, so it never covers a form field or button.

## Accessibility

- Touch targets are at least 44 px; most controls are 48–50 px.
- There is a visible focus ring for keyboard use.
- Moving animations are switched off for people who ask their device to reduce motion.
- Text size controls (A, A+, A++) are in the header.
- Indic scripts get a taller line height.

## How it was checked

- Screenshots in the browser pane at 375 × 812 (phone) and at desktop width, in English and Kannada.
- A scripted check of every tab for page errors and for untranslated interface text.
- Not checked on a physical phone.
