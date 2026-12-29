import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  NativeModules,
  NativeEventEmitter,
  SafeAreaView,
  Clipboard,
  Platform,
  StatusBar as RNStatusBar,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Feather, Ionicons } from "@expo/vector-icons";

const { YoutubeDLModule } = NativeModules;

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
  "139": "Audio Low (48 kbps)",
  "249": "Audio Low (50 kbps)",
  "250": "Audio Medium (70 kbps)",
  "140": "Audio High (128 kbps)",
  "251": "Audio Best (160 kbps)",
};

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${Math.round(mb)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export default function App() {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [videoFormats, setVideoFormats] = useState([]);
  const [audioFormats, setAudioFormats] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [selectedAudio, setSelectedAudio] = useState(null);
  const [loadingFormats, setLoadingFormats] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [savedPath, setSavedPath] = useState("");

  useEffect(() => {
    if (!YoutubeDLModule) return;
    const emitter = new NativeEventEmitter(YoutubeDLModule);
    const sub = emitter.addListener("YoutubeDLProgress", (event) => {
      if (typeof event.progress === "number" && event.progress >= 0) {
        setProgress(Math.round(event.progress));
      }
      if (event.line) {
        setStatus(event.line);
      }
    });
    return () => sub.remove();
  }, []);

  const handlePaste = async () => {
    try {
      const text = await Clipboard.getString();
      if (text) setUrl(text.trim());
    } catch {
      // Ignore clipboard errors
    }
  };

  const fetchFormats = async () => {
    if (!url.trim()) {
      setStatus("Please enter a valid YouTube URL");
      return;
    }
    if (!YoutubeDLModule) {
      setStatus("Native YoutubeDLModule not available");
      return;
    }

    setLoadingFormats(true);
    setStatus("Fetching formats...");
    setSavedPath("");
    setVideoFormats([]);
    setAudioFormats([]);
    setSelectedVideo(null);
    setSelectedAudio(null);

    try {
      const info = await YoutubeDLModule.getFormats(url.trim());
      setTitle(info.title || "YouTube Video");
      const all = info.formats || [];
      const videos = all
        .filter((f) => f.formatId && f.vcodec && f.vcodec !== "none")
        .reverse();
      const audios = all
        .filter(
          (f) =>
            f.formatId &&
            (!f.vcodec || f.vcodec === "none") &&
            f.acodec &&
            f.acodec !== "none"
        )
        .reverse();
      setVideoFormats(videos);
      setAudioFormats(audios);
      setStatus(
        videos.length || audios.length
          ? "Select video & audio (or tap Download for best)"
          : "No formats found"
      );
    } catch (err) {
      setStatus("Failed to fetch formats: " + (err?.message || err));
    } finally {
      setLoadingFormats(false);
    }
  };

  const startDownload = async () => {
    if (!url.trim()) {
      setStatus("Please enter a valid YouTube URL");
      return;
    }
    if (!YoutubeDLModule) {
      setStatus("Native YoutubeDLModule not available");
      return;
    }

    setIsDownloading(true);
    setProgress(0);
    setSavedPath("");
    setStatus("Downloading...");

    try {
      let formatArg = null;
      if (selectedVideo && selectedAudio) {
        formatArg = `${selectedVideo.formatId}+${selectedAudio.formatId}`;
      } else if (selectedVideo) {
        formatArg = selectedVideo.formatId;
      } else if (selectedAudio) {
        formatArg = selectedAudio.formatId;
      }
      const path = await YoutubeDLModule.download(url.trim(), formatArg);
      setProgress(100);
      setStatus("Download complete");
      setSavedPath(path);
    } catch (err) {
      setStatus("Download failed: " + (err?.message || err));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Feather name="download" size={22} color="#3ef3c3" />
            <Text style={styles.headerTitle} numberOfLines={1}>
              YT Downloader
            </Text>
          </View>
          <View style={styles.pill}>
            <View style={styles.pillDot} />
            <Text style={styles.pillText}>On-Device • Mobile IP</Text>
          </View>
        </View>

        {/* Video URL */}
        <Text style={styles.label}>Video URL</Text>
        <View style={styles.inputRow}>
          <Feather name="link-2" size={16} color="#7c8fa8" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="https://youtu.be/..."
            placeholderTextColor="#7c8fa8"
            value={url}
            onChangeText={setUrl}
            editable={!isDownloading}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity
            style={styles.pasteBtn}
            onPress={handlePaste}
            disabled={isDownloading}
          >
            <Text style={styles.pasteBtnText}>Paste</Text>
          </TouchableOpacity>
        </View>

        {/* Check Formats */}
        <TouchableOpacity
          style={[
            styles.checkBtn,
            (loadingFormats || isDownloading) && styles.disabled,
          ]}
          onPress={fetchFormats}
          disabled={loadingFormats || isDownloading}
        >
          {loadingFormats ? (
            <ActivityIndicator color="#3ef3c3" size="small" />
          ) : (
            <View style={styles.btnContent}>
              <Feather name="search" size={16} color="#3ef3c3" />
              <Text style={styles.checkBtnText}>Check Formats</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Video Title Preview */}
        {title ? (
          <View style={styles.previewCard}>
            <View style={styles.previewThumb}>
              <Ionicons name="play-circle-outline" size={32} color="#3ef3c3" />
            </View>
            <View style={styles.previewInfo}>
              <Text style={styles.previewTitle} numberOfLines={2}>
                {title}
              </Text>
              <Text style={styles.previewSub}>Ready to download</Text>
            </View>
          </View>
        ) : null}

        {/* Choose Format */}
        {(videoFormats.length > 0 || audioFormats.length > 0) && (
          <View style={styles.section}>
            {videoFormats.length > 0 && (
              <>
                <Text style={styles.label}>Video Quality</Text>
                <View style={styles.formatList}>
                  {videoFormats.map((f) => {
                    const isSelected = Boolean(
                      selectedVideo &&
                        f.formatId &&
                        selectedVideo.formatId === f.formatId
                    );
                    const sizeText = formatBytes(f.fileSize);
                    return (
                      <TouchableOpacity
                        key={`v-${f.formatId}`}
                        style={[
                          styles.formatRow,
                          isSelected && styles.formatRowSelected,
                        ]}
                        onPress={() =>
                          setSelectedVideo(isSelected ? null : f)
                        }
                        disabled={isDownloading}
                      >
                        <View style={styles.formatLeft}>
                          <View
                            style={[
                              styles.radioOuter,
                              isSelected && styles.radioOuterSelected,
                            ]}
                          >
                            {isSelected && <View style={styles.radioInner} />}
                          </View>
                          <Text style={styles.formatName} numberOfLines={1}>
                            {FORMAT_LABELS[f.formatId] ||
                              f.formatNote ||
                              f.formatId}{" "}
                            {f.ext?.toUpperCase()}
                          </Text>
                        </View>
                        {sizeText ? (
                          <Text style={styles.formatSize}>{sizeText}</Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {audioFormats.length > 0 && (
              <>
                <Text style={[styles.label, { marginTop: 14 }]}>
                  Audio Quality
                </Text>
                <View style={styles.formatList}>
                  {audioFormats.map((f) => {
                    const isSelected = Boolean(
                      selectedAudio &&
                        f.formatId &&
                        selectedAudio.formatId === f.formatId
                    );
                    const sizeText = formatBytes(f.fileSize);
                    return (
                      <TouchableOpacity
                        key={`a-${f.formatId}`}
                        style={[
                          styles.formatRow,
                          isSelected && styles.formatRowSelected,
                        ]}
                        onPress={() =>
                          setSelectedAudio(isSelected ? null : f)
                        }
                        disabled={isDownloading}
                      >
                        <View style={styles.formatLeft}>
                          <View
                            style={[
                              styles.radioOuter,
                              isSelected && styles.radioOuterSelected,
                            ]}
                          >
                            {isSelected && <View style={styles.radioInner} />}
                          </View>
                          <Text style={styles.formatName} numberOfLines={1}>
                            {FORMAT_LABELS[f.formatId] ||
                              f.formatNote ||
                              f.formatId}{" "}
                            {f.ext?.toUpperCase()}
                          </Text>
                        </View>
                        {sizeText ? (
                          <Text style={styles.formatSize}>{sizeText}</Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        )}

        {/* Download Button */}
        <TouchableOpacity
          style={[styles.downloadBtn, isDownloading && styles.disabled]}
          onPress={startDownload}
          disabled={isDownloading}
        >
          <View style={styles.btnContent}>
            <Feather name="download" size={18} color="#0b0f14" />
            <Text style={styles.downloadBtnText}>
              {isDownloading ? `Downloading (${progress}%)` : "Download"}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Progress & Status */}
        {(isDownloading || progress > 0 || status) && (
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressStatus}>
                {status || (isDownloading ? "Downloading..." : "")}
              </Text>
              {(isDownloading || progress > 0) && (
                <Text style={styles.progressPercent}>{progress}%</Text>
              )}
            </View>

            {(isDownloading || progress > 0) && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progress}%` }]} />
              </View>
            )}

            {savedPath ? (
              <View style={styles.savedRow}>
                <Ionicons name="checkmark-circle" size={16} color="#3ef3c3" />
                <Text style={styles.savedText} numberOfLines={1}>
                  Saved to {savedPath}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0f14",
    paddingTop: Platform.OS === "android" ? (RNStatusBar.currentHeight || 32) + 10 : 0,
  },
  scroll: { padding: 14, paddingBottom: 28 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
    gap: 8,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  headerTitle: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "700",
    flexShrink: 1,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#141a22",
    borderColor: "#27313d",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
  },
  pillDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#3ef3c3",
  },
  pillText: { color: "#d6e2f0", fontSize: 10, fontWeight: "500" },
  label: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#141a22",
    borderColor: "#27313d",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  inputIcon: { marginRight: 8 },
  input: {
    flex: 1,
    color: "#d6e2f0",
    fontSize: 13,
    paddingVertical: 6,
  },
  pasteBtn: {
    backgroundColor: "#3ef3c3",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 6,
  },
  pasteBtnText: { color: "#0b0f14", fontWeight: "700", fontSize: 12 },
  checkBtn: {
    backgroundColor: "#0b0f14",
    borderColor: "#27313d",
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 14,
  },
  btnContent: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkBtnText: { color: "#3ef3c3", fontWeight: "700", fontSize: 14 },
  previewCard: {
    flexDirection: "row",
    backgroundColor: "#141a22",
    borderColor: "#27313d",
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    marginBottom: 16,
    alignItems: "center",
    gap: 12,
  },
  previewThumb: {
    width: 84,
    height: 54,
    borderRadius: 8,
    backgroundColor: "#0b0f14",
    alignItems: "center",
    justifyContent: "center",
  },
  previewInfo: { flex: 1 },
  previewTitle: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  previewSub: { color: "#7c8fa8", fontSize: 12, marginTop: 2 },
  section: { marginBottom: 14 },
  formatList: { gap: 8 },
  formatRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#141a22",
    borderColor: "#27313d",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  formatRowSelected: {
    borderColor: "#3ef3c3",
    backgroundColor: "#102422",
  },
  formatLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexShrink: 1,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: "#7c8fa8",
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterSelected: { borderColor: "#3ef3c3" },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#3ef3c3",
  },
  formatName: { color: "#ffffff", fontSize: 13, fontWeight: "600", flexShrink: 1 },
  formatSize: { color: "#7c8fa8", fontSize: 12, marginLeft: 8 },
  downloadBtn: {
    backgroundColor: "#3ef3c3",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  downloadBtnText: { color: "#0b0f14", fontWeight: "700", fontSize: 15 },
  disabled: { opacity: 0.6 },
  progressSection: { marginTop: 16 },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  progressStatus: { color: "#ffffff", fontSize: 13, fontWeight: "600", flexShrink: 1 },
  progressPercent: { color: "#ffffff", fontSize: 13, fontWeight: "700", marginLeft: 8 },
  progressTrack: {
    height: 6,
    backgroundColor: "#141a22",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: "#3ef3c3" },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  savedText: { color: "#3ef3c3", fontSize: 12, flexShrink: 1 },
});
