# YT Downloader (Mobile APK & Local Web App)

A private, on-device YouTube & media downloader built to run on your **own IP** (mobile or home network) instead of cloud datacenter IPs.

Includes:
- **Android App (`mobile/`)**: Standalone Expo (React Native) APK powered by `youtubedl-android` (`yt-dlp` + `ffmpeg`)—no external server or Termux required.
- **Local Web App (`backend/` + `frontend/`)**: Node.js + Express backend serving a React + Tailwind UI on `http://localhost:5000`.

---

## Features

- Fetch all available **Video** and **Audio** formats with human-readable quality labels (`144p` to `1080p Full HD`, `48–160 kbps` audio).
- Select **both** a video stream and an audio stream—automatically merged into `.mp4` using **FFmpeg**.
- Tap **Download** without selecting a format to download `bestvideo+bestaudio/best`.
- Live download progress bar and status updates.
- Saves directly to `Downloads/YTDownloader` on Android.

---

## Project Structure

```text
yt-local-downloader/
├── mobile/          # Expo React Native Android app (EAS Build)
│   ├── plugins/     # Custom Expo config plugin for youtubedl-android & ffmpeg
│   ├── App.js       # Mobile UI
│   ├── app.json     # Expo & Android permissions config
│   └── eas.json     # EAS Build APK profile
├── backend/         # Node.js + Express server (yt-dlp + ffmpeg)
└── frontend/        # React + Vite + Tailwind web UI (PWA-ready)
```

---

## 1. Android APK (`mobile/`)

Build a standalone `.apk` in the cloud using **Expo EAS Build** (no Android Studio required):

```bash
cd mobile
npm install
npx eas login
npx eas build -p android --profile preview
```

Once the build finishes, download and install the `.apk` directly on your Android device.

---

## 2. Local Web App (`backend/` + `frontend/`)

### Build the frontend
```bash
cd frontend
npm install
npm run build
```

### Start the server
```bash
cd backend
npm install
node server.js
```

Open `http://localhost:5000` in your browser.
