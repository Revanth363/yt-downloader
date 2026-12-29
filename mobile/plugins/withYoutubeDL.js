const {
  withProjectBuildGradle,
  withAppBuildGradle,
  withMainApplication,
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const YOUTUBE_DL_VERSION = "0.17.2";

const YOUTUBE_DL_MODULE_KT = `package com.ytlocal.downloader

import android.os.Environment
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import com.yausername.ffmpeg.FFmpeg
import java.io.File

class YoutubeDLModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var initialized = false

  override fun getName(): String = "YoutubeDLModule"

  private fun ensureInit() {
    if (!initialized) {
      YoutubeDL.getInstance().init(reactContext)
      FFmpeg.getInstance().init(reactContext)
      try {
        YoutubeDL.getInstance().updateYoutubeDL(reactContext, YoutubeDL.UpdateChannel.STABLE)
      } catch (_: Exception) {}
      initialized = true
    }
  }

  private fun sendProgress(progress: Float, etaInSeconds: Long, line: String) {
    val params = Arguments.createMap().apply {
      putDouble("progress", progress.toDouble())
      putDouble("eta", etaInSeconds.toDouble())
      putString("line", line)
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("YoutubeDLProgress", params)
  }

  @ReactMethod
  fun getFormats(url: String, promise: Promise) {
    Thread {
      try {
        ensureInit()
        val request = YoutubeDLRequest(url)
        val info = YoutubeDL.getInstance().getInfo(request)
        val result = Arguments.createMap()
        result.putString("title", info.title ?: "YouTube Video")

        val formatsArray = Arguments.createArray()
        info.formats?.forEach { f ->
          val item = Arguments.createMap().apply {
            putString("formatId", f.formatId ?: "")
            putString("ext", f.ext ?: "")
            putString("formatNote", f.formatNote ?: "")
            putString("vcodec", f.vcodec ?: "none")
            putString("acodec", f.acodec ?: "none")
            putDouble("fileSize", (f.fileSize ?: 0L).toDouble())
          }
          formatsArray.pushMap(item)
        }
        result.putArray("formats", formatsArray)
        promise.resolve(result)
      } catch (e: Exception) {
        promise.reject("FORMATS_ERROR", e.message, e)
      }
    }.start()
  }

  @ReactMethod
  fun download(url: String, formatId: String?, promise: Promise) {
    Thread {
      try {
        ensureInit()
        val downloadsDir = File(
          Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
          "YTDownloader"
        )
        if (!downloadsDir.exists()) downloadsDir.mkdirs()

        val request = YoutubeDLRequest(url)
        request.addOption("-o", "\${downloadsDir.absolutePath}/%(title)s.%(ext)s")
        request.addOption("--merge-output-format", "mp4")
        if (!formatId.isNullOrEmpty()) {
          request.addOption("-f", formatId)
        } else {
          request.addOption("-f", "bestvideo+bestaudio/best")
        }

        YoutubeDL.getInstance().execute(request) { progress, eta, line ->
          sendProgress(progress, eta, line ?: "")
        }

        promise.resolve(downloadsDir.absolutePath)
      } catch (e: Exception) {
        promise.reject("DOWNLOAD_ERROR", e.message, e)
      }
    }.start()
  }
}
`;

const YOUTUBE_DL_PACKAGE_KT = `package com.ytlocal.downloader

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class YoutubeDLPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(YoutubeDLModule(reactContext))
  }

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
    return emptyList()
  }
}
`;

function withYoutubeDL(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app && app.$) {
      app.$["android:extractNativeLibs"] = "true";
    }
    return cfg;
  });

  config = withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes("https://jitpack.io")) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        "allprojects {\n    repositories {",
        "allprojects {\n    repositories {\n        maven { url 'https://jitpack.io' }"
      );
    }
    return cfg;
  });

  config = withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('abiFilters "arm64-v8a"')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        "defaultConfig {",
        'defaultConfig {\n        ndk {\n            abiFilters "arm64-v8a"\n        }'
      );
    }
    if (!cfg.modResults.contents.includes("youtubedl-android")) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        "dependencies {",
        `dependencies {\n    implementation 'io.github.junkfood02.youtubedl-android:library:${YOUTUBE_DL_VERSION}'\n    implementation 'io.github.junkfood02.youtubedl-android:ffmpeg:${YOUTUBE_DL_VERSION}'`
      );
    }
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes("YoutubeDLPackage()")) {
      if (/PackageList\(this\)\.packages\.apply\s*\{/.test(contents)) {
        contents = contents.replace(
          /PackageList\(this\)\.packages\.apply\s*\{/,
          "PackageList(this).packages.apply {\n              add(YoutubeDLPackage())"
        );
      } else if (contents.includes("PackageList(this).packages")) {
        contents = contents.replace(
          "PackageList(this).packages",
          "PackageList(this).packages.toMutableList().apply { add(YoutubeDLPackage()) }"
        );
      }
      cfg.modResults.contents = contents;
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    "android",
    async (cfg) => {
      const pkgDir = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "java",
        "com",
        "ytlocal",
        "downloader"
      );
      fs.mkdirSync(pkgDir, { recursive: true });
      fs.writeFileSync(path.join(pkgDir, "YoutubeDLModule.kt"), YOUTUBE_DL_MODULE_KT);
      fs.writeFileSync(path.join(pkgDir, "YoutubeDLPackage.kt"), YOUTUBE_DL_PACKAGE_KT);

      const proguardPath = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "proguard-rules.pro"
      );
      if (fs.existsSync(proguardPath)) {
        const pg = fs.readFileSync(proguardPath, "utf8");
        if (!pg.includes("com.ytlocal.downloader")) {
          fs.appendFileSync(
            proguardPath,
            "\n-keep class com.ytlocal.downloader.** { *; }\n-keep class com.yausername.** { *; }\n"
          );
        }
      }
      return cfg;
    },
  ]);

  return config;
}

module.exports = withYoutubeDL;
