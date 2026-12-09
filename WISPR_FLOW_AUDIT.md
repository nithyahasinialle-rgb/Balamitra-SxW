# Wispr Flow audit

9 Dec 2026. This covers how Balamitra works with Wispr Flow, what was tested, and what was not.

## What Wispr Flow is to Balamitra

Wispr Flow is a **dictation input method**. On desktop it uses the Flow Bar. On Android it uses the Flow Bubble, and on iOS a keyboard. It types the user's speech into whatever text box has focus.

Balamitra does not call any Wispr API, and none is needed. Every Balamitra text box takes Flow's text like typed text. The command bar then turns that text into a previewed action.

**About the Wispr MCP server** (`https://api.wisprflow.ai/connect/mcp`):
- It gives read-only access to Notetaker data: meetings, transcripts, scratchpad notes and calendar, with an OAuth sign-in.
- It is **not a dictation or speech-to-text API**, and Balamitra does not use it.
- Nothing in this repository claims otherwise.

## Tested here

| Area | Method | Result |
|---|---|---|
| Command bar accepts dictated text (EN, HI, TE, mixed) | Sentences sent through the same parse/execute API that the command bar calls | Works. QA_AUDIT_REPORT.md §4 has the six brief examples plus Telugu and Hindi |
| Free-text fields take inserted text | Text typed and inserted into the fields in Chromium | Works. All are standard `input` or `textarea` elements, with no custom editor that would block insertion |
| Edits after dictation | The preview shows what was understood; the worker can edit the text and press Understand again | Works |
| Writes only after confirmation | Test: preview writes nothing; execute writes once; a replay with the same id does not write twice | Works |

## Not tested

The Wispr Flow app itself was not exercised in this audit: no Flow account, and no Android or iOS device with Flow installed. Specifically:
- the Android Flow Bubble inside the Balamitra app or Chrome;
- the iOS Flow keyboard;
- personal dictionary and snippets.

Expected behaviour comes from Wispr's public documentation, read 9 Dec:
- **Android Flow Bubble** (docs.wisprflow.ai, "first dictation on Android" and "install on Android"):
  - needs Android 13 or later, an internet connection, and permission for the microphone, display over apps and accessibility;
  - sessions last up to 5 minutes;
  - the bubble is **hidden in password, number-only and phone-number fields**;
  - if insertion fails, the text goes to the clipboard with a Paste option.
- **Consequence for Balamitra:** the bubble will not appear in the numeric fields, because they use `type="number"`. These are weight, height, Hb, headcounts and the mobile number field.
  - This is acceptable. The intended voice path is the command bar ("Ananya weight 8.4 kg"), which is a text area and fills those numbers itself.
  - The numeric fields stay numeric so the phone shows the number pad.

## Setting up Flow for an Anganwadi worker

1. Install Wispr Flow from the Play Store (Android 13+) and grant the permissions it asks for.
2. Open Balamitra (the Android app or Chrome), tap the round command button, and tap in the text box.
3. Tap the Flow Bubble and speak, for example: "Ananya weight 8.4 kg" or "24 pregnant women got the hot meal, two absent".
4. Check the preview, then confirm.

**Personal dictionary.** In Flow's settings, add names and words that Flow tends to mishear:
- children's and mothers' names in the centre;
- local scheme words: Anganwadi, Poshan, Arogya Lakshmi, THR, ANM, ASHA, MCP card, Bachupally.

Balamitra also matches names with some spelling tolerance and across Telugu, Hindi and English script, but a correct name in the dictionary helps most.

**Snippets** (suggested phrases, set up in Flow):
- "hot meal all present", expanding to "Distributed hot cooked meal to all children aged 3 to 6 years present today";
- "growth pending", expanding to "Which children are missing growth measurement".

These were not created or tested here.

## In-app microphone

The web app also has a mic button that uses the browser's own speech recognition (`SpeechRecognition`) where available, as in Chrome on desktop and Android.
- **Inside the Balamitra Android app** (a WebView) that API does not exist. The button hides itself, and the start screen says to use the voice keyboard or the Flow Bubble instead.
