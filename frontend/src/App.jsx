import { useState, useEffect, useRef } from "react";

const API_BASE = import.meta.env.DEV ? "http://localhost:5000" : "";

const FORMAT_LABELS = {
  "160": "144p",
  "278": "144p",
  "394": "144p",
  "133": "240p",
  "242": "240p",
  "395": "240p",
  "134": "360p",
  "18": "360p (Video+Audio)",
  "243": "360p",
  "396": "360p",
  "135": "480p",
  "244": "480p",
  "397": "480p",
  "136": "720p HD",
  "22": "720p HD (Video+Audio)",
  "247": "720p HD",
  "398": "720p HD",
  "137": "1080p Full HD",
  "248": "1080p Full HD",
  "248-sr": "1080p Full HD",
  "399": "1080p Full HD",
  "399-sr": "1080p Full HD",
  "139": "Low (48 kbps)",
  "249": "Low (50 kbps)",
  "250": "Medium (70 kbps)",
  "140": "High (128 kbps)",
  "251": "Best (160 kbps)",
};

function App() {
  const [serverStatus, setServerStatus] = useState("checking");
  const [url, setUrl] = useState("");

  const [percent, setPercent] = useState(0);
  const [speed, setSpeed] = useState("");
  const [eta, setEta] = useState("");
  const [status, setStatus] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  const [showFormats, setShowFormats] = useState(false);
  const [loadingFormats, setLoadingFormats] = useState(false);
  const [formatsError, setFormatsError] = useState("");
  const [allFormats, setAllFormats] = useState([]);
  const [videoFormats, setVideoFormats] = useState([]);
  const [audioFormats, setAudioFormats] = useState([]);
  const [selectedVideoFormat, setSelectedVideoFormat] = useState(null);
  const [selectedAudioFormat, setSelectedAudioFormat] = useState(null);

  const eventSourceRef = useRef(null);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setUrl(text.trim());
    } catch {
      // Clipboard permission denied or unavailable
    }
  };

  const fetchFormats = async () => {
    if (!url.trim()) {
      setFormatsError("Please enter a valid YouTube URL");
      return;
    }

    setLoadingFormats(true);
    setFormatsError("");
    setShowFormats(true);

    try {
      const params = new URLSearchParams({ url });
      const response = await fetch(`${API_BASE}/formats?${params}`);

      if (!response.ok) {
        throw new Error("Failed to fetch formats");
      }

      const data = await response.json();
      setAllFormats(data.allFormats || []);
      setVideoFormats(data.videoFormats || []);
      setAudioFormats(data.audioFormats || []);
    } catch (error) {
      setFormatsError("Failed to fetch formats: " + error.message);
    } finally {
      setLoadingFormats(false);
    }
  };

  const startDownload = () => {
    if (!url.trim()) {
      setStatus("Please enter a valid YouTube URL");
      return;
    }

    if (showFormats && !selectedVideoFormat && !selectedAudioFormat) {
      setStatus("Please select at least one format (video or audio)");
      return;
    }

    setIsDownloading(true);
    setPercent(0);
    setSpeed("");
    setEta("");
    setStatus("Initializing...");

    let formatString = null;
    const vidId = selectedVideoFormat?.id || selectedVideoFormat?.format_id;
    const audId = selectedAudioFormat?.id || selectedAudioFormat?.format_id;
    if (vidId && audId) {
      formatString = `${vidId}+${audId}`;
    } else if (vidId) {
      formatString = vidId;
    } else if (audId) {
      formatString = audId;
    }

    const params = new URLSearchParams({ url });
    if (formatString) {
      params.append("format", formatString);
    }

    const es = new EventSource(`${API_BASE}/download?${params}`);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      if (event.data === "__DONE__") {
        es.close();
        setIsDownloading(false);
        return;
      }

      const data = JSON.parse(event.data);

      if (data.percent !== undefined) {
        setPercent(data.percent);
      }
      if (data.speed) {
        setSpeed(data.speed);
      }
      if (data.eta) {
        setEta(data.eta);
      }
      if (data.status) {
        setStatus(data.status);
      }

      if (data.success) {
        setPercent(100);
        setStatus("Transfer complete");
        es.close();
        setIsDownloading(false);
      }

      if (data.error) {
        setStatus(data.error);
        es.close();
        setIsDownloading(false);
      }
    };

    es.onerror = () => {
      setStatus("Connection interrupted");
      es.close();
      setIsDownloading(false);
    };
  };

  const checkServer = async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      setServerStatus(res.ok ? "online" : "offline");
    } catch {
      setServerStatus("offline");
    }
  };

  const stopServer = async () => {
    try {
      await fetch(`${API_BASE}/stop`, { method: "POST" });
    } catch {
      // Server may close connection immediately
    }
    setServerStatus("offline");
  };

  useEffect(() => {
    checkServer();
    const timer = setInterval(checkServer, 5000);
    return () => {
      clearInterval(timer);
      eventSourceRef.current?.close();
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#0b0f14] text-[#d6e2f0] flex justify-center px-3 py-4">
      <div className="w-full max-w-md flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2 min-w-0">
            <svg
              className="w-5 h-5 text-[#3ef3c3] shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"
              />
            </svg>
            <h1 className="text-base font-bold text-white truncate">
              YT Downloader
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={checkServer}
              className="flex items-center gap-1.5 bg-[#141a22] border border-[#27313d] rounded-full px-2.5 py-1 text-[11px] text-[#d6e2f0]"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  serverStatus === "online"
                    ? "bg-[#3ef3c3]"
                    : serverStatus === "checking"
                    ? "bg-yellow-400"
                    : "bg-red-500"
                }`}
              />
              <span className="capitalize">{serverStatus}</span>
            </button>
            {serverStatus === "online" && (
              <button
                onClick={stopServer}
                className="px-2 py-1 text-[11px] rounded-full bg-red-500/15 border border-red-500/40 text-red-400"
              >
                Stop
              </button>
            )}
          </div>
        </div>

        {/* Video URL */}
        <div>
          <label className="block text-xs font-bold text-white mb-1.5">
            Video URL
          </label>
          <div className="flex items-center bg-[#141a22] border border-[#27313d] rounded-xl px-2.5 py-1.5 gap-2">
            <svg
              className="w-4 h-4 text-[#7c8fa8] shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
              />
            </svg>
            <input
              type="text"
              placeholder="https://youtu.be/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={isDownloading}
              className="flex-1 min-w-0 bg-transparent text-xs text-[#d6e2f0] placeholder-[#7c8fa8] focus:outline-none py-1"
            />
            <button
              onClick={handlePaste}
              disabled={isDownloading}
              className="bg-[#3ef3c3] text-[#0b0f14] font-bold text-xs px-2.5 py-1 rounded-lg shrink-0"
            >
              Paste
            </button>
          </div>
        </div>

        {/* Check Formats */}
        <button
          onClick={fetchFormats}
          disabled={isDownloading || !url.trim() || loadingFormats}
          className="w-full py-2.5 rounded-xl bg-[#0b0f14] border border-[#27313d] text-[#3ef3c3] font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"
            />
          </svg>
          <span>{loadingFormats ? "Fetching Formats..." : "Check Formats"}</span>
        </button>

        {formatsError && (
          <p className="text-xs text-red-400">{formatsError}</p>
        )}

        {/* Choose Format */}
        {showFormats && !loadingFormats && (videoFormats.length > 0 || audioFormats.length > 0) && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold text-white">Choose format</p>
            <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
              {videoFormats.slice(0, 6).map((f) => {
                const fid = f.id || f.format_id;
                const selId = selectedVideoFormat?.id || selectedVideoFormat?.format_id;
                const isSelected = Boolean(selId && fid && selId === fid);
                return (
                  <button
                    key={fid}
                    onClick={() =>
                      setSelectedVideoFormat(isSelected ? null : f)
                    }
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition ${
                      isSelected
                        ? "border-[#3ef3c3] bg-[#102422]"
                        : "border-[#27313d] bg-[#141a22]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? "border-[#3ef3c3]" : "border-[#7c8fa8]"
                        }`}
                      >
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-[#3ef3c3]" />
                        )}
                      </span>
                      <span className="text-xs font-semibold text-white truncate">
                        {f.resolution ||
                          f.quality ||
                          FORMAT_LABELS[fid] ||
                          f.format_note ||
                          fid}{" "}
                        {f.ext?.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#7c8fa8] shrink-0 ml-2">
                      Video
                    </span>
                  </button>
                );
              })}

              {audioFormats.slice(0, 4).map((f) => {
                const fid = f.id || f.format_id;
                const selId = selectedAudioFormat?.id || selectedAudioFormat?.format_id;
                const isSelected = Boolean(selId && fid && selId === fid);
                return (
                  <button
                    key={fid}
                    onClick={() =>
                      setSelectedAudioFormat(isSelected ? null : f)
                    }
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition ${
                      isSelected
                        ? "border-[#3ef3c3] bg-[#102422]"
                        : "border-[#27313d] bg-[#141a22]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? "border-[#3ef3c3]" : "border-[#7c8fa8]"
                        }`}
                      >
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-[#3ef3c3]" />
                        )}
                      </span>
                      <span className="text-xs font-semibold text-white truncate">
                        Audio{" "}
                        {f.abr
                          ? `${f.abr} kbps`
                          : FORMAT_LABELS[fid] || f.quality || fid}{" "}
                        {f.ext?.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#7c8fa8] shrink-0 ml-2">
                      Audio
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Download Button */}
        <button
          onClick={startDownload}
          disabled={isDownloading}
          className="w-full py-3 rounded-xl bg-[#3ef3c3] text-[#0b0f14] font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"
            />
          </svg>
          <span>{isDownloading ? `Downloading (${percent}%)` : "Download"}</span>
        </button>

        {/* Progress & Status */}
        {(isDownloading || percent > 0 || status) && (
          <div className="mt-1 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white font-semibold truncate">
                {status}
              </span>
              <span className="text-white font-bold shrink-0 ml-2">
                {percent}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#141a22] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#3ef3c3] transition-all duration-200"
                style={{ width: `${percent}%` }}
              />
            </div>
            {(speed || eta) && (
              <div className="flex justify-between text-[11px] text-[#7c8fa8]">
                <span>{speed}</span>
                <span>{eta}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
