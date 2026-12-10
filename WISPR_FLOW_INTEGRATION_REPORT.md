# Wispr Flow integration report

## What Wispr Flow offers on Android (from Wispr's own documentation)

- The Flow Bubble: a floating button that types dictated text into the text field that has focus. It needs Android 13
  or later, the overlay and accessibility permissions, and internet.
- It hides itself in number, phone and password fields, and in some apps (for example banking apps).
- Languages are chosen in Wispr Flow under Settings, Languages, then Save. On Android there is no automatic detection.
  Hindi is recognised automatically on other platforms; Telugu, Kannada and Marathi must be selected explicitly, and only
  one such language should be selected. Hindi and English mixed speech uses "Hinglish".
- New users are opted in to "Improve the model for everyone" by default.
- Package name on Google Play: `com.wispr.flowapp`.

There is no public SDK, no intent and no deep link that lets another app start Wispr dictation or receive its text
directly. Balamitra therefore does not call Wispr Flow. It receives Wispr's text the only supported way: as typing in a
text box.

## How Balamitra works with it

| Step | What happens |
|---|---|
| Tap the floating mic (bottom right) | Balamitra starts **Android speech recognition** for one command. The mic turns gold only while listening. The sheet says: "Listening uses this phone's speech recognition, not Wispr Flow." |
| Long dictation | "Type or use Wispr Flow" focuses the text box and opens the keyboard; the Wispr Flow bubble appears beside it and the person speaks. |
| Text arrives | Balamitra notices dictated text (a burst of characters at once, or "yes"/"no" while a preview is open) and reads it after a short pause. |
| Understanding | `src/commands.js` finds the intent and details, and shows a preview. Nothing is saved yet. |
| Confirmation | The person says or taps yes, no, or a correction such as "8.6 kg". |
| Saving | The same record functions the forms use write the record; the result is shown. |

The app also checks, through the bridge, whether Wispr Flow is installed and whether the phone runs Android 13 or later.
It then shows one of: a "Get Wispr Flow" button (Play Store), a note that Wispr Flow needs Android 13, or the language
instructions for the current interface language with an "Open Wispr Flow settings" button.

## What is not claimed

- The mic button does not record through Wispr Flow and never says so.
- Wispr Flow does not work offline; the app says so when there is no internet.
- No Wispr API is used, no Wispr branding is copied. The mic icon is an original five-bar voice-wave mark.
- None of this was tested on a phone with Wispr Flow installed. The detection code (`PackageManager` query for
  `com.wispr.flowapp`, declared in `<queries>`) compiles and is part of the APK but has not been run on a device.

## Which input to use

| Need | Better choice |
|---|---|
| Quick command ("Record Ananya's weight as 8.4 kg") | The Balamitra mic: one tap, no setup |
| Long note in English or Hindi | Wispr Flow: cleaner punctuation and editing |
| Telugu, Kannada, Marathi | The Balamitra mic, or Wispr Flow only after selecting that language in Wispr |
| No internet | Typing; Android speech only with the offline language pack |
