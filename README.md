<div align="center">

<img src="app/src/main/res/mipmap-xxxhdpi/ic_launcher.png" width="128" alt="Webmini logo">

# Webmini

**Privacy-focused Gemini WebView wrapper, built for GMS-free devices.**

[![Kotlin](https://img.shields.io/badge/Kotlin-7F52FF?logo=kotlin&logoColor=white)](https://kotlinlang.org/)
[![Material Design 3](https://img.shields.io/badge/Material%20Design-3-6750A4?style=flat&logo=materialdesign&logoColor=white)](https://m3.material.io/)
[![Android 5.0+](https://img.shields.io/badge/Android-5.0%2B-3DDC84?logo=android&logoColor=white)](#for-developers)
[![Latest release](https://img.shields.io/github/v/release/MrHuaweiFan/webmini?logo=github&label=release)](https://github.com/MrHuaweiFan/webmini/releases/latest)
[![Last Commit](https://img.shields.io/github/last-commit/MrHuaweiFan/webmini?logo=github&label=last%20commit)](https://github.com/MrHuaweiFan/webmini)
[![GitHub downloads](https://img.shields.io/github/downloads/MrHuaweiFan/webmini/total?logo=github&label=downloads)](https://github.com/MrHuaweiFan/webmini/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

> **Webmini is an independent, unofficial client.** It is not affiliated with, endorsed by, or sponsored by Google. The Webmini name, icon and source code are this project's own and do not use the Gemini trademark or logo. Webmini loads the public `gemini.google.com` website inside an Android WebView, the same way any general-purpose browser would. "Gemini" is a trademark of Google LLC.

## Screenshots

<p align="center">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/1.png" width="30%" alt="Webmini screenshot 1">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/2.png" width="30%" alt="Webmini screenshot 2">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/3.png" width="30%" alt="Webmini screenshot 3">
</p>
<p align="center">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/4.png" width="30%" alt="Webmini screenshot 4">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/5.png" width="30%" alt="Webmini screenshot 5">
</p>

## Why Webmini?

Webmini is not a simple WebView wrapper. It is [WebGPT](https://github.com/MrHuaweiFan/WebGPT) adapted to Gemini: a flexible WebView switcher, Android sharing integration, and downloads that also work for files created inside Gemini's sandboxed frames.

## What's new in 2.0

Webmini 2.0 is rebuilt on the WebGPT 6.30 framework. Webmini 1.15 was built on the Java code of WebGPT 6.23, so 2.0 also brings everything WebGPT gained since then. It is 100 % Kotlin.

- **Download PDF works.** Gemini lays the PDF out in a hidden frame that Android ignores, so the button used to do nothing. Webmini now prints that frame through Android's print screen: choose **Save as PDF**.
- **Digital assistant.** Webmini can be your device's assistant (Settings → **Set as assistant**). The assistant gesture or button opens the app.
- **More reliable sign-in.** Google sign-in finishes inside the app: the popup follows Google's redirects and the page refreshes when you are logged in. Fixed a crash on Android 15 when tapping "Continue with Google". Google's "unusual traffic" check (the CAPTCHA page) opens in the app, so it can be solved and remembered.
- **Sharing fixed.** Shares go through a transparent relay that opens Webmini in its own task, so it no longer opens inside the other app's task. A shared file is kept ready and attaches with **+** then **Files**.
- **New loading progress bar** (optional, in Settings). It completes only when the page is really ready, not on the page's early "loaded" signal.
- **UI improvements.** The logo animation is smooth, the launch splash uses the loading screen's color, the status bar follows system dark and light switches without a restart, and Settings and the WebView Manager are polished. The light-mode bars are `#FAF9F9`. External links no longer flash a fullscreen frame.
- **Stability.** No more random relaunches: the app keeps the page when you use floating windows, split-screen, rotation or fold the device.
- **Downloads rebuilt.** Files Gemini creates in sandboxed frames and the export popup download reliably.
- **Improved security.** See [Security and privacy](#security-and-privacy).
- **Removed** the desktop-mode toggle. Links to anything other than Gemini and Google sign-in open in your browser.

## Features

### Main Features
- **Smooth loading screen.** The Webmini logo fades out with no white flash. An optional page-progress bar can be turned on in Settings.
- **Bars that match your device.** The status and navigation bars follow the theme and the orientation: `#FAF9F9` in light mode, OLED black `#000000` in dark mode, and `#0F0F0F` on a tablet held in landscape.
- **Privacy.** Camera and microphone permissions are requested only when Gemini asks for them, and only for `gemini.google.com`. Links to anything other than Gemini and Google sign-in open in your default browser.
- **Downloads.** Code files, images, Docs and Sheets exports and other attachments go to your `Download` folder, including the ones Gemini creates in sandboxed frames (`blob:null/...`).
- **Download PDF** (conversation menu) opens Android's print screen with the conversation; choose **Save as PDF** there.
- **Long-press an image** to share it or save it.
- **Digital assistant.** Webmini can be chosen as your device's assistant: tap **Set as assistant** in Settings, or pick it under `Android Settings` → `Apps` → `Default apps` → `Digital assistant app`. The assistant gesture or button then opens Webmini. It does not read your screen, listen, or open from the lock screen.
- **Settings menu.** There is a hidden settings menu under `Android Settings` → `Apps` → `Webmini` and tap the gear icon. There you can pick a WebView, show the page-progress bar and check for updates.

### Sign-in and stability
- **Sign-in stays in the app.** The Google sign-in popup follows the redirects and the main page refreshes after login. Google's "unusual traffic" check (the CAPTCHA page) loads in the app, so the check is solved in the same WebView that Google remembers.
- **No random relaunches.** Floating windows, split-screen, rotation and folding keep the live page instead of reloading it.
- **Crash recovery.** A crashed WebView renderer is rebuilt and reopens the chat you had.

### Security and privacy
- **Fewer permissions.** No location, Wi-Fi, vibrate, wake-lock, download-without-notification or read-storage permissions. Writing to storage is requested only on Android 9 and below. Camera and microphone are requested only when Gemini asks, and only for `gemini.google.com`.
- **No backups, no cleartext.** Android backup is off and the app uses HTTPS only.
- **The page-to-app bridge is origin-gated.** Only Gemini and Google sign-in pages can use it, and a popup loses it for good if it leaves Google.
- **Guarded transfers.** Files that leave the page are size-capped, validated and limited to four at a time. A shared file attaches only through the main chat's file picker, within 60 seconds and once.
- **Verified build.** CI validates the Gradle wrapper.

### Sharing
- **Share to Webmini** from any app. Shared text is copied to the clipboard and opens a new chat for you to paste into. A shared file is kept ready: tap **+** in Gemini, then **Files** (WebGPT attaches it by itself because ChatGPT's page allows that; Gemini's does not).
- **Ask Webmini** appears in the text-selection menu and copies the selected text to the clipboard.

### WebView switcher
- Choose between 13 WebView providers: Android System WebView, Chrome (stable, beta, dev, canary), Thorium, Mulch, Huawei WebView and Amazon WebView.
- A built-in downloader tab links to Google Play, Thorium (GitHub) and Mulch (GitLab).
- If the app crashes 3 times in a row, it sends you to Settings so you can pick another WebView.
- An optional "Optimize WebView performance" switch can improve speed on some devices.

## Known limitations

- **Voice dictation** may refuse to start even with permissions granted. Thorium WebView is the usual workaround.
- **Google sign-in** is sometimes blocked by Google in Android WebViews ("browser or app may not be secure"). Email sign-in works, and trying another WebView can help.

## For developers

| Document | What it covers |
| --- | --- |
| [BUILD.md](BUILD.md) | How to build and sign the app |
| [WEBSITE_SPECIFICS.md](WEBSITE_SPECIFICS.md) | Everything specific to `gemini.google.com`: hosts, sign-in, the page contract, sandboxed-frame downloads, bar colors, and what is still unverified |
| [WEBVIEW_SWITCHER.md](WEBVIEW_SWITCHER.md) | How the in-app WebView switcher works. The design doc predates the Kotlin tree and still names the old Java files. |

Webmini is the Gemini member of the WebGPT family of WebView wrappers. Since 2.0 it runs on the WebGPT 6.30 framework (100 % Kotlin). Webmini 1.x was built on the Java code of WebGPT 6.23. The site-specific code is `SiteConfig.kt` and the scripts in `app/src/main/assets/js/`.

The app is written in Kotlin with Material 3. Tech stack: AGP 8.2.2, Gradle 8.5, JDK 17+, compileSdk 34, minSdk 21, targetSdk 34, Material 1.12.0, androidx.recyclerview 1.3.2, androidx.webkit 1.10.0, androidx.core-splashscreen 1.0.1, R8 enabled.

The repository ships F-Droid / Fastlane metadata under `fastlane/metadata/android/en-US/`. The changelog for each release is `changelogs/<versionCode>.txt`.

## Credits

- Based on [WebGPT](https://github.com/MrHuaweiFan/WebGPT), which is based on the [webapp](https://github.com/wskang12138/webapp) template by `wskang12138`.
- The WebView switcher is reverse-engineered from Better xCloud.

## License

Webmini is free software under the [MIT License](LICENSE).
