# 🎥 YouTube Downloader

A full-stack YouTube downloader built with **React**, **Node.js**,
**Express**, **yt-dlp**, and **FFmpeg**.

## Features

-   Fetch all available video and audio formats.
-   Select custom video and audio quality.
-   Download MP4 or MP3.
-   Real-time download progress using Server-Sent Events (SSE).
-   Automatically merges separate video and audio streams into a single
    MP4 using **FFmpeg**.

------------------------------------------------------------------------

# Why FFmpeg is Required

For high-quality videos, YouTube usually provides:

-   🎥 Video-only stream
-   🔊 Audio-only stream

Your backend downloads both streams using **yt-dlp** and then **FFmpeg
merges them into a single MP4 file**.

Flow:

``` text
React Frontend
      │
      ▼
Express Backend
      │
      ▼
yt-dlp
      │
      ├── Downloads Video Stream
      └── Downloads Audio Stream
              │
              ▼
        FFmpeg Merge
              │
              ▼
     Final MP4 File
              │
              ▼
downloads/
```

Without FFmpeg, high-quality video downloads would often have **no
audio**, because YouTube delivers the best video and audio separately.

------------------------------------------------------------------------

# Project Structure

``` text
yt-downloader/
│
├── backend/
│   ├── server.js
│   ├── package.json
│   ├── downloads/
│   ├── cookies.txt      (Create manually)
│   ├── yt-dlp.exe       (Download manually)
│   └── ffmpeg.exe       (Download manually)
│
└── frontend/
    ├── src/
    ├── public/
    └── package.json
```

------------------------------------------------------------------------

# Setup

## 1. Install Node.js

Install Node.js (v18 or later).

------------------------------------------------------------------------

## 2. Download yt-dlp

Download the latest Windows executable from:

https://github.com/yt-dlp/yt-dlp/releases/latest

Place it here:

``` text
backend/yt-dlp.exe
```

------------------------------------------------------------------------

## 3. Download FFmpeg

Download a Windows build from:

https://www.gyan.dev/ffmpeg/builds/

Extract `ffmpeg.exe` and place it here:

``` text
backend/ffmpeg.exe
```

------------------------------------------------------------------------

## 4. Export Cookies

Export your YouTube cookies and save them as:

``` text
backend/cookies.txt
```

------------------------------------------------------------------------

## 5. Install Dependencies

### Backend

``` bash
cd backend
npm install
```

### Frontend

``` bash
cd frontend
npm install
```

------------------------------------------------------------------------

## 6. Run

Backend:

``` bash
cd backend
node server.js
```

Frontend:

``` bash
cd frontend
npm run dev
```

------------------------------------------------------------------------

# Backend Architecture

``` text
             User
               │
               ▼
        React Frontend
               │
               ▼
        Express Backend
               │
               ▼
            yt-dlp
      ┌────────┴────────┐
      │                 │
      ▼                 ▼
 Video Stream     Audio Stream
      │                 │
      └──────┬──────────┘
             ▼
      FFmpeg Merge
             ▼
     Final MP4 / MP3
             ▼
 downloads/
             ▼
 Progress via SSE
             ▼
 React UI
```

------------------------------------------------------------------------

# API Endpoints

## Get Formats

`GET /formats?url=<youtube-url>`

Returns:

-   Video formats
-   Audio formats
-   Format IDs

------------------------------------------------------------------------

## Download

`GET /download`

Supports:

-   Custom video format
-   Custom audio format
-   MP4
-   MP3
-   Live progress

------------------------------------------------------------------------

# Technologies

-   React
-   Vite
-   Node.js
-   Express
-   yt-dlp
-   FFmpeg
-   Server-Sent Events (SSE)

------------------------------------------------------------------------

# Notes

The following are intentionally excluded from Git:

-   `backend/ffmpeg.exe`
-   `backend/yt-dlp.exe`
-   `backend/cookies.txt`
-   `backend/downloads/`
-   `backend/node_modules/`
-   `frontend/node_modules/`

After cloning the repository, download the required executables and
place them in the `backend` folder before starting the application.
