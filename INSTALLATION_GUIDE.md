# Installation guide

Balamitra has two parts:
1. **The server**: Node.js, holding all records.
2. **The app**: any modern browser, or the Balamitra Android app.

The Android app holds no records; it connects to a server.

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

## 3. Install the Android app

1. Copy `release/Balamitra.apk` to the phone (USB, Drive or WhatsApp to yourself), or install it from a computer:
   ```powershell
   C:\android_sdk\platform-tools\adb.exe install -r "release\Balamitra.apk"
   ```
2. On the phone, allow "Install unknown apps" for the app you open the file with, then tap the APK.
   - This is a debug-signed build; Play Protect may warn about an unknown developer.
3. Open **Balamitra**. Enter the server address (for example `192.168.1.20:3000`) and tap **Connect**.
   - The app checks the address answers as a Balamitra server and remembers it.
4. Sign in.

**Requirements:** Android 7.0 or later. The phone must reach the server (same Wi-Fi, or a public HTTPS address).

### Inside the app

- **Voice:** use the keyboard's mic or the Wispr Flow Bubble in the command box. The web app's own mic button is not available inside the app.
- **Share CSV** saves the file to Downloads/Balamitra and opens the share sheet.
- **Print / PDF** opens Android's print screen; choose "Save as PDF" to keep a copy.
- **Observe:** the camera opens for photo observation. Allow the camera when asked.
- **Back** returns to the previous screen, then the start screen.

## 4. At the finale (no internet needed)

1. Laptop: `docker compose up`. Note the laptop's IPv4 address.
2. Phone: join the same Wi-Fi (or the laptop's hotspot) and open Balamitra at `<laptop address>:3000`.
3. If the venue Wi-Fi isolates devices, use the laptop's or phone's hotspot instead.

Wispr Flow needs internet on the phone. Without it, type, or use the keyboard's own voice input.

## 5. Build the APK yourself

You need JDK 17+ and the Android SDK (platform 36, build-tools 36). `android/local.properties` must point to the SDK, for example `sdk.dir=C:/android_sdk`.

```powershell
cd android; .\gradlew.bat assembleDebug
```

The output is `android/app/build/outputs/apk/debug/app-debug.apk`. FINAL_RELEASE_REPORT.md explains a signed release build.
