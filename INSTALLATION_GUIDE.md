# Installation guide

Balamitra can be used in two ways:
1. **The Android app**: standalone. Everything runs and is stored on the phone. No server, no internet.
2. **The server version**: Node.js, used from any browser. One shared set of records for several devices.

## 1. Run the server

### With Docker (recommended)

```powershell
docker compose up --build
```

The app is then at `http://localhost:3000` on that computer.

### Without Docker

You need Node.js 20 or later.

```powershell
npm install
```

```powershell
npm start
```

### Options (environment variables)

| Variable | Effect |
|---|---|
| `PORT` | Port to listen on (default 3000) |
| `DATA_FILE` | Path of a JSON file to keep records across restarts (otherwise records are in memory) |
| `DEMO_QUICK_LOGIN=false` | Hides the one-tap demo sign-in buttons |
| `DEMO_PASSWORD` | Password of the demo users (default `balamitra-demo`) |
| `PROGRAMME_STATE=TG` | Telangana profile (Arogya Lakshmi notes) |

### Demo users

All demo users have the password `balamitra-demo`, and all their data is sample data.

| User ID | Role |
|---|---|
| `aww.padmavathi` | Anganwadi Worker |
| `teacher.sunitha` | Pre-Primary Teacher |
| `staff.lakshmi` | Both roles (worker screens plus Pre-school) |

## 2. Use it in a browser

Open the server address in Chrome on a phone or computer.
- **On a phone on the same Wi-Fi:** use the computer's address, for example `http://192.168.1.20:3000`.
  - Find the computer's address with `ipconfig` (Windows), under "IPv4 Address".
  - Windows may ask to allow Node or Docker through the firewall. Allow it on private networks.
- Chrome can "Add to Home screen" to install it as a web app.

## 3. Install the Android app (standalone)

1. Copy `release/Balamitra.apk` to the phone (USB, Drive or WhatsApp to yourself), or install it from a computer:
   ```powershell
   C:\android_sdk\platform-tools\adb.exe install -r "release\Balamitra.apk"
   ```
2. On the phone, allow "Install unknown apps" for the app you open the file with, then tap the APK.
   - This is a debug-signed build; Play Protect may warn about an unknown developer.
3. Open **Balamitra** and sign in. The demo accounts are on the sign-in screen.

**Requirements:** Android 7.0 or later. No server is needed. Records need no internet; speech recognition and Wispr Flow usually do.

### Records

- Records are kept in a database on the phone, in the app's private storage, and stay after the app is closed. Updating from 1.1.0 keeps existing records.
- Each phone has its own records. Phones do not share records with each other; that needs the server version.
- Uninstalling the app or clearing its storage deletes the records.
- "Reload sample data" in the account menu resets them to the demo data.

### Inside the app

- **Voice:** tap the round mic at the bottom right and speak one command, for example "Record Ananya's weight as 8.4 kg".
  - The app shows what it understood; say "yes", "no" or a correction.
  - This uses the phone's speech recognition, which usually needs internet unless the phone has that language's offline speech pack.
  - For long dictation, tap "Type or use Wispr Flow" and use the Wispr Flow bubble (Android 13 or later, needs internet). In Wispr Flow, choose your language under Settings → Languages.
- **Language:** the switch under the header changes the whole app at once. The choice is remembered.
- **Activity photos** (Pre-school screen): record a parent's consent first, then take the photo and tag the children by hand. Withdrawing consent deletes that child's photos. There is no face recognition.
- **Share CSV** saves the file to Downloads/Balamitra and opens the share sheet.
- **Print / PDF** opens Android's print screen; choose "Save as PDF" to keep a copy.
- Allow the microphone and camera when asked; they are used only when you tap them.

## 4. At the finale

- **The phone app needs nothing else.** Install the APK and open it.
- **For the browser or server version on a laptop:**
  1. Run `docker compose up` and open `http://localhost:3000`.
  2. Phones on the same Wi-Fi can open `http://<laptop address>:3000` in Chrome.

## 5. Build the APK yourself

You need JDK 17+, Node.js 18+ and the Android SDK (platform 36, build-tools 36). `android/local.properties` must point to the SDK, for example `sdk.dir=C:/android_sdk`. Gradle first runs `node scripts/build-mobile.js`, which packs `public/`, `server.js` and `src/` into the app.

```powershell
cd android; .\gradlew.bat assembleDebug
```

The output is `android/app/build/outputs/apk/debug/app-debug.apk`. FINAL_RELEASE_REPORT.md explains a signed release build.
