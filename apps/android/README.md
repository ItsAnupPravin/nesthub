# NestHub Android Client (Galaxy Tab S10+ & Meta Portal 2)

Lightweight Kotlin Android client wrapping the self-hosted NestHub web app with:
- **Landscape-first (`sensorLandscape`)** tuned for **Galaxy Tab S10+** and **Meta Portal 2 (1280×800)**.
- **Immersive fullscreen** with swipe-to-reveal system bars.
- **Screen keep-awake (`FLAG_KEEP_SCREEN_ON`)** while NestHub is in the foreground.
- **Editable LAN server URL** with an offline/reconnect fallback screen.
- **Safe coexistence:** No root, no ROM flashing, no Google Play Services required, and does not modify **Immortal Launcher** or **PortalHub**.

## Build & Install (requires Android Studio or Android SDK)
1. Open `apps/android/` in **Android Studio** (or install Android SDK + JDK 17).
2. Connect your **Galaxy Tab S10+** (USB debugging enabled) or **Meta Portal 2** (after running `scripts/portal_probe.sh` first to verify WebView & SDK compatibility).
3. Build & run:
   ```bash
   cd apps/android
   ./gradlew assembleDebug
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```
4. Launch **NestHub** and point it to your local server URL (e.g. `http://192.168.1.100:3000`).

> **Note:** On **Galaxy Tab S10+**, you can also install NestHub directly from Chrome as a **PWA** (`Add to Home screen`) using the built-in `manifest.webmanifest` and `sw.js` service worker.
> **Verified Devices:** Debug APK built with Gradle 8.10.2 / JDK 17 / Android SDK 35 and installed/launched via ADB on:
> - **Samsung Galaxy Tab S10+ (`SM_X826B`)**
> - **Meta Portal 2 (`omni_prod`, Android 10 / API 29, `1280×800` landscape, WebView `com.facebook.portal.webview` 16.0.1.0.0.1038095491)** — see `docs/DEVICES.md`.
