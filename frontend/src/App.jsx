import { useState, useEffect, useRef } from "react";

function App() {
  const [url, setUrl] = useState("");

  const [percent, setPercent] = useState(0);
  const [speed, setSpeed] = useState("");
  const [eta, setEta] = useState("");
  const [status, setStatus] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  // New states for format selection
  const [showFormats, setShowFormats] = useState(false);
  const [loadingFormats, setLoadingFormats] = useState(false);
  const [formatsError, setFormatsError] = useState("");
  const [allFormats, setAllFormats] = useState([]);
  const [videoFormats, setVideoFormats] = useState([]);
  const [audioFormats, setAudioFormats] = useState([]);
  const [selectedVideoFormat, setSelectedVideoFormat] = useState(null);
  const [selectedAudioFormat, setSelectedAudioFormat] = useState(null);

  const eventSourceRef = useRef(null);

  const fetchFormats = async () => {
    if (!url.trim()) {
      setFormatsError("❌ Please enter a valid YouTube URL");
      return;
    }

    setLoadingFormats(true);
    setFormatsError("");
    setShowFormats(true);

    try {
      const params = new URLSearchParams({ url });
      const response = await fetch(`http://localhost:5000/formats?${params}`);

      if (!response.ok) {
        throw new Error("Failed to fetch formats");
      }

      const data = await response.json();
      setAllFormats(data.allFormats || []);
      setVideoFormats(data.videoFormats || []);
      setAudioFormats(data.audioFormats || []);
      setSelectedVideoFormat(data.videoFormats?.[0]?.id || null);
      setSelectedAudioFormat(data.audioFormats?.[0]?.id || null);
    } catch (error) {
      setFormatsError("❌ Failed to fetch formats: " + error.message);
      setShowFormats(false);
    } finally {
      setLoadingFormats(false);
    }
  };

  const startDownload = () => {
    if (!url.trim()) {
      setStatus("❌ Please enter a valid YouTube URL");
      return;
    }

    if (!selectedVideoFormat && !selectedAudioFormat) {
      setStatus("❌ Please select at least one format (video or audio)");
      return;
    }

    setIsDownloading(true);
    setPercent(0);
    setSpeed("");
    setEta("");
    
    // Show what was selected
    const videoLabel = videoFormats.find(f => f.id === selectedVideoFormat)?.id || "none";
    const audioLabel = audioFormats.find(f => f.id === selectedAudioFormat)?.id || "none";
    setStatus(`📥 Starting download\nVideo: ${videoLabel} | Audio: ${audioLabel}`);

    if (eventSourceRef.current) eventSourceRef.current.close();

    const params = new URLSearchParams({
      url,
      videoFormatId: selectedVideoFormat || "",
      audioFormatId: selectedAudioFormat || "",
    });

    const es = new EventSource(`http://localhost:5000/download?${params}`);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      if (event.data === "__DONE__") {
        es.close();
        return;
      }

      try {
        const data = JSON.parse(event.data);

        if (data.percent !== undefined) {
          setPercent(data.percent);
          setSpeed(data.speed || "");
          setEta(data.eta || "");
          setStatus("Downloading stream…");
        }

        if (data.success) {
          setStatus("✅ Transfer complete");
          setIsDownloading(false);
        }

        if (data.error) {
          setStatus("❌ " + data.error);
          setIsDownloading(false);
        }
      } catch {}
    };

    es.onerror = () => {
      setStatus("❌ Connection interrupted");
      setIsDownloading(false);
      es.close();
    };
  };

  useEffect(() => {
    return () => eventSourceRef.current?.close();
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#0b0f14] text-[#d6e2f0]">
      <div className="w-full max-w-xl bg-[#141a22] border border-[#27313d] rounded-[28px] p-10 shadow-[0_0_40px_#3ef3c320]">

        {/* Title */}
        <h2 className="text-3xl font-bold text-center tracking-wide mb-2">
          Private YouTube Downloader
        </h2>
        <p className="text-center text-[#7c8fa8] mb-10">
          silent • fast • personal
        </p>

        {/* URL */}
        <input
          type="text"
          placeholder="Drop YouTube URL here"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={isDownloading}
          className="
            w-full px-5 py-4 rounded-xl
            bg-[#0b0f14] border border-[#27313d]
            text-lg placeholder-[#7c8fa8]
            focus:outline-none focus:ring-2 focus:ring-[#3ef3c3]
            transition mb-4
          "
        />

        {/* Check Formats Button */}
        <button
          onClick={fetchFormats}
          disabled={isDownloading || !url.trim() || loadingFormats}
          className="
            w-full py-2 rounded-xl mb-8
            bg-[#27313d] text-[#d6e2f0] font-semibold
            hover:bg-[#3a4557] transition
            disabled:opacity-50
            text-sm
          "
        >
          {loadingFormats ? "Loading formats..." : "📊 Check Available Formats"}
        </button>

        {/* Format Selection Panel */}
        {showFormats && (
          <div className="mb-8 p-5 rounded-xl border border-[#27313d] bg-[#0b0f14]">
            {formatsError && (
              <p className="text-red-400 text-sm mb-4">{formatsError}</p>
            )}

            {!formatsError && videoFormats.length > 0 && (
              <>
                {/* Video Format Selection */}
                <div className="mb-5">
                  <label className="block text-sm font-semibold mb-2 text-[#3ef3c3]">
                    Video Format
                  </label>
                  <select
                    value={selectedVideoFormat || ""}
                    onChange={(e) => setSelectedVideoFormat(e.target.value)}
                    disabled={isDownloading}
                    className="
                      w-full px-3 py-2 rounded-lg
                      bg-[#0b0f14] border border-[#27313d]
                      text-sm focus:outline-none
                      focus:ring-2 focus:ring-[#3ef3c3]
                      max-h-40 overflow-y-auto
                    "
                  >
                    <option value="">-- No video --</option>
                    {videoFormats.map((fmt) => (
                      <option key={fmt.id} value={fmt.id}>
                        {fmt.id} - {fmt.ext.toUpperCase()} - {fmt.info.substring(0, 60)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Audio Format Selection */}
                {audioFormats.length > 0 && (
                  <div className="mb-5">
                    <label className="block text-sm font-semibold mb-2 text-[#3ef3c3]">
                      Audio Format
                    </label>
                    <select
                      value={selectedAudioFormat || ""}
                      onChange={(e) => setSelectedAudioFormat(e.target.value)}
                      disabled={isDownloading}
                      className="
                        w-full px-3 py-2 rounded-lg
                        bg-[#0b0f14] border border-[#27313d]
                        text-sm focus:outline-none
                        focus:ring-2 focus:ring-[#3ef3c3]
                        max-h-40 overflow-y-auto
                      "
                    >
                      <option value="">-- No audio --</option>
                      {audioFormats.map((fmt) => (
                        <option key={fmt.id} value={fmt.id}>
                          {fmt.id} - {fmt.ext.toUpperCase()} - {fmt.info.substring(0, 60)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <p className="text-xs text-[#7c8fa8] mt-3">
                  💡 Select your preferred video and audio format
                </p>
              </>
            )}

            {loadingFormats && (
              <p className="text-center text-[#7c8fa8]">Loading formats...</p>
            )}
          </div>
        )}

        {/* Button */}
        <button
          onClick={startDownload}
          disabled={isDownloading}
          className="
            w-full py-4 rounded-xl
            bg-[#3ef3c3] text-black font-semibold text-lg
            hover:brightness-110 transition
            shadow-[0_0_30px_#3ef3c350]
            disabled:opacity-50
          "
        >
          {isDownloading ? "Downloading…" : "Start Download"}
        </button>

        {/* Progress */}
        {isDownloading && (
          <div className="mt-10">
            <div className="text-center mb-6">
              <p className="text-3xl font-bold text-[#3ef3c3]">
                {Math.round(percent)}%
              </p>

              {(speed || eta) && (
                <p className="text-[#7c8fa8] mt-2">
                  {speed && <span>{speed} • </span>}
                  {eta && <span>ETA {eta}</span>}
                </p>
              )}

              <p className="text-[#7c8fa8] mt-2">{status}</p>
            </div>

            <div className="w-full bg-[#27313d] rounded-full h-7 overflow-hidden">
              <div
                className="h-full bg-[#3ef3c3] transition-all duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Status */}
        {!isDownloading && status && (
          <p className="mt-10 text-center text-lg">{status}</p>
        )}
      </div>
    </div>
  );
}

export default App;
