# NestHub Desktop App (Windows, Linux, macOS)

Lightweight **Tauri v2** desktop shell that connects to your self-hosted NestHub server without duplicating backend logic.

## Build prerequisites
- **Node.js** + **Rust (`cargo`)** + platform WebView dependencies:
  - **Windows:** WebView2 (built into Windows 11/10)
  - **Linux (Fedora/Ubuntu):** `webkit2gtk4.1-devel`, `gtk3-devel`, `libayatana-appindicator3-devel`
  - **macOS:** Xcode Command Line Tools

## Run / Build
```bash
cd apps/desktop
npm install
npx tauri dev     # launch desktop window
npx tauri build   # produce native installer (.msi/.exe, .AppImage/.rpm/.deb, .dmg)
```

> **Note:** Rust (`cargo`) is not yet installed on this Windows machine, so native desktop binaries have not been compiled here yet. In the meantime, you can install NestHub as an app immediately from Chrome/Edge via **Install NestHub (PWA)**.
