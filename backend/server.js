const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const app = express();

app.use(cors());
app.use(express.json());

const downloadsDir = path.join(__dirname, "downloads");

if (!fs.existsSync(downloadsDir)) {
  fs.mkdirSync(downloadsDir);
}

/*
=====================================================
IMPORTANT:
Replace this path with YOUR latest yt-dlp.exe path
Find it using:

where yt-dlp
=====================================================
*/

const ytDlpPath =
  process.platform === "win32"
    ? "C:\\Users\\revan\\AppData\\Local\\Programs\\Python\\Python310\\Scripts\\yt-dlp.exe"
    : "yt-dlp";

const cookiesPath = path.join(__dirname, "cookies.txt");

// =========================
// GET AVAILABLE FORMATS
// =========================

app.get("/formats", (req, res) => {
  const { url } = req.query;

  if (!url) {
    return res.status(400).json({
      error: "No URL provided",
    });
  }

  console.log("\n========== FETCHING FORMATS FOR ==========");
  console.log("URL:", url);
  console.log("Cookies Path:", cookiesPath);
  console.log("=========================================\n");

  const yt = spawn(ytDlpPath, ["--js-runtimes", "node", "--list-formats", "--cookies", cookiesPath, url]);

  let output = "";
  let errorOutput = "";

  yt.stdout.on("data", (data) => {
    output += data.toString();
  });

  yt.stderr.on("data", (data) => {
    errorOutput += data.toString();
  });

  yt.on("close", (code) => {
    if (code !== 0) {
      console.log("\n========== YT-DLP ERROR ==========");
      console.log("Exit Code:", code);
      console.log("Error Output:", errorOutput);
      console.log("==================================\n");

      return res.status(400).json({
        error: "Failed to fetch formats",
        details: errorOutput,
      });
    }

    // Parse the formats
    const lines = output.split("\n");
    const formats = [];
    const videoFormats = [];
    const audioFormats = [];

    let foundFormatsHeader = false;

    for (const line of lines) {
      const trimmed = line.trim();

      // Skip empty lines
      if (!trimmed) continue;

      // Look for the start of formats list
      if (trimmed.includes("Available formats")) {
        foundFormatsHeader = true;
        continue;
      }

      // Skip headers and separators
      if (
        trimmed.includes("ID") ||
        trimmed.includes("EXT") ||
        trimmed.includes("RESOLUTION") ||
        trimmed.includes("─") ||
        !foundFormatsHeader
      ) {
        continue;
      }

      // Parse format lines
      // Format: ID  EXT  RESOLUTION  ...  INFO
      // Example: 248-sr webm 1920x1080 ... 1080p, AI-upscaled, webm_dash
      // Example: 251    webm audio only ... medium, webm_dash

      const parts = trimmed.split(/\s+/);
      
      if (parts.length >= 2) {
        const id = parts[0];
        const ext = parts[1];
        const info = parts.slice(2).join(" ");

        // Skip if it looks like a storyboard or not a real format
        if (id.startsWith("sb") || !ext) continue;

        const format = {
          id,
          ext,
          info,
          isAudio: info.includes("audio only"),
          isVideo: !info.includes("audio only"),
        };

        formats.push(format);

        if (format.isAudio) {
          audioFormats.push(format);
        } else if (format.isVideo) {
          videoFormats.push(format);
        }
      }
    }

    console.log("\n========== FORMATS PARSED ==========");
    console.log("Video Formats:", videoFormats.map(f => f.id));
    console.log("Audio Formats:", audioFormats.map(f => f.id));
    console.log("====================================\n");

    res.json({
      allFormats: formats,
      videoFormats: videoFormats,
      audioFormats: audioFormats,
    });
  });
});

app.get("/download", (req, res) => {
  const { url, videoFormatId, audioFormatId, format = "mp4" } = req.query;

  if (!url) {
    return res.status(400).json({
      error: "No URL provided",
    });
  }

  // =========================
  // SSE HEADERS
  // =========================

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  res.flushHeaders();

  res.write(
    `data: ${JSON.stringify({
      percent: 0,
      speed: "",
      eta: "",
      status: "Starting...",
    })}\n\n`
  );

  // =========================
  // OUTPUT TEMPLATE
  // =========================

  const outputTemplate = path.join(
    downloadsDir,
    "%(title)s.%(ext)s"
  );

  let args = [];

  // =========================
  // CUSTOM FORMAT DOWNLOAD
  // =========================

  if (videoFormatId || audioFormatId) {
    // User selected custom formats
    const formatStr = videoFormatId && audioFormatId
      ? `${videoFormatId}+${audioFormatId}`
      : videoFormatId || audioFormatId;

    const outputTemplate = path.join(
      downloadsDir,
      "%(title)s.%(ext)s"
    );

    console.log(
      `\n========== USER SELECTED ==========`
    );
    console.log(`Video Format: ${videoFormatId || "None"}`);
    console.log(`Audio Format: ${audioFormatId || "None"}`);
    console.log(`Combined: ${formatStr}`);
    console.log("===================================\n");

    args = [
      "--js-runtimes",
      "node",
      "--cookies",
      cookiesPath,
      "-f",
      formatStr,
      "-o",
      outputTemplate,
      url,
    ];
  }

  // =========================
  // LEGACY FORMAT DOWNLOAD
  // =========================

  else if (format === "mp3") {
    args = [
      "-x",
      "--audio-format",
      "mp3",

      "--audio-quality",
      "0",

      "-o",
      outputTemplate,

      url,
    ];
  }

  // =========================
  // MP4 DOWNLOAD
  // =========================

  else {
    /*
    BEST QUALITY LOGIC

    bv*  = best video
    ba   = best audio
    /b   = fallback merged format
    */

    const formatSelector =
      resolution === "best"
        ? "bv*+ba/b"
        : `bv*[height<=${resolution}]+ba/b`;

    args = [
      /*
      Use node runtime for modern YouTube extraction
      */
      "--js-runtimes",
      "node",

      /*
      Better YouTube client handling
      */
      "--extractor-args",
      "youtube:player_client=android,web",

      /*
      Format selection
      */
      "-f",
      formatSelector,

      /*
      Merge using ffmpeg
      */
      "--merge-output-format",
      "mp4",

      /*
      Output path
      */
      "-o",
      outputTemplate,

      /*
      URL
      */
      url,
    ];
  }

  // =========================
  // DEBUG LOG
  // =========================

  console.log("\n========== STARTING yt-dlp ==========");
  console.log(ytDlpPath, args.join(" "));
  console.log("=====================================\n");

  // =========================
  // SPAWN PROCESS
  // =========================

  const yt = spawn(ytDlpPath, args);

  // =========================
  // RAW TERMINAL OUTPUT
  // =========================

  yt.stdout.on("data", (data) => {
    process.stdout.write(data.toString());
  });

  yt.stderr.on("data", (data) => {
    process.stderr.write(data.toString());
  });

  // =========================
  // PROGRESS PARSER
  // =========================

  const parseProgress = (line) => {
    line = line.trim();

    /*
    Example:
    [download]  12.3% of 50.00MiB at 2.10MiB/s ETA 00:20
    */

    const match = line.match(
      /\[download\]\s+([\d.]+)%.*?at\s+([^\s]+).*?ETA\s+([0-9:]+)/
    );

    if (match) {
      const percent = parseFloat(match[1]);
      const speed = match[2];
      const eta = match[3];

      res.write(
        `data: ${JSON.stringify({
          percent,
          speed,
          eta,
          status: "Downloading...",
        })}\n\n`
      );
    }

    // Finished

    if (line.includes("[download] 100%")) {
      res.write(
        `data: ${JSON.stringify({
          percent: 100,
          speed: "",
          eta: "00:00",
          status: "Download completed",
        })}\n\n`
      );
    }

    // Merging

    if (
      line.includes("[Merger]") ||
      line.includes("Merging formats") ||
      line.includes("[ExtractAudio]")
    ) {
      res.write(
        `data: ${JSON.stringify({
          status: "Processing audio/video...",
        })}\n\n`
      );
    }
  };

  yt.stdout.on("data", (data) => {
    data
      .toString()
      .split("\n")
      .forEach(parseProgress);
  });

  yt.stderr.on("data", (data) => {
    data
      .toString()
      .split("\n")
      .forEach(parseProgress);
  });

  // =========================
  // PROCESS FINISHED
  // =========================

  yt.on("close", (code) => {
    console.log(
      `\n========== yt-dlp FINISHED (${code}) ==========\n`
    );

    if (code === 0) {
      res.write(
        `data: ${JSON.stringify({
          success: true,
          status: "Completed successfully",
        })}\n\n`
      );
    } else {
      res.write(
        `data: ${JSON.stringify({
          error: "Download failed",
        })}\n\n`
      );
    }

    res.write(`data: __DONE__\n\n`);

    res.end();
  });

  // =========================
  // CLIENT DISCONNECT
  // =========================

  req.on("close", () => {
    console.log("\nClient disconnected — stopping yt-dlp\n");

    yt.kill("SIGTERM");
  });
});

// =========================
// SERVER HEALTH & CONTROL
// =========================

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/stop", (req, res) => {
  res.json({ status: "stopping" });
  console.log("Stop requested from UI — shutting down server...");
  setTimeout(() => {
    process.exit(0);
  }, 200);
});

const frontendDist = path.join(__dirname, "..", "frontend", "dist");
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get("/", (req, res) => {
    res.sendFile(path.join(frontendDist, "index.html"));
  });
}

app.listen(5000, "0.0.0.0", () => {
  console.log("Backend running on http://localhost:5000");
});