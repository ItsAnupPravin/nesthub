# NestHub — self-hosted family operating system

Privacy-first, self-hosted family operating system built as a modular **Next.js 15 App Router + TypeScript + Tailwind CSS + Prisma/SQLite (WAL) + Zod + REST + SSE + PWA** monolith, with a companion **Android/Kotlin** client scaffold for **Galaxy Tab S10+** and **Meta Portal 2 (1280×800)**.

> **Visual Reference:** The original approved interactive demonstration remains untouched in `prototype/`.

## Repository Structure
```
NestHub/
  apps/
    web/            # Next.js App Router UI, REST API (/api/v1/*), SSE (/api/v1/stream), PWA
    android/        # Lightweight Kotlin client for Galaxy Tab S10+ & Meta Portal 2
  prisma/           # SQLite schema (WAL mode)
  tests/            # Vitest unit tests
  deploy/           # Containerfile, Podman/Docker Compose (SELinux :Z), backup/restore scripts
  scripts/          # Prototype checks & read-only Portal 2 ADB probe
  docs/             # PRODUCT.md, ARCHITECTURE.md, ROADMAP.md, STATUS.md, DEVICES.md, ADR 0001
  prototype/        # Immutable approved visual benchmark
```

## Quick Start (Local Development)
1. Copy `.env.example` to `.env` and set a strong `SESSION_SECRET`.
2. Install dependencies, push the SQLite schema, and start the dev server:
   ```bash
   npm install
   npm run db:generate
   npm run db:push
   npm run dev
   ```
3. Open **http://127.0.0.1:3000** to create your household admin account.

## Verification Commands
```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run check:prototype
```

## Implemented Modules (see [docs/STATUS.md](docs/STATUS.md))
- **Home (`/`)**: Full-bleed **DAKboard / Skylight-inspired** wall display with 3 layout presets (`Ambient Photo + Agenda`, `Family Command Grid`, `Full-Screen Calendar`), **Warm Daylight / Ambient Dark / Auto Sunrise-Sunset** theme engine, idle photo screensaver, scheduled Sleep/Night dim overlay (tap anywhere to wake), **Family Member Filter Chips**, 5-day Weather strip, **Split-Day / Week / Month / Agenda** calendar switcher, Chores & Rewards progress bar, **What's for Dinner** + one-tap **Add Ingredients**, Shared Shopping List, and Family Bulletin.
- **Calendar (`/calendar`)**: Day / Week / Month / Family / Agenda views, event editing, scheduled tasks, and DST-safe recurrence (`DAILY` / `WEEKLY` / `MONTHLY`).
- **Plan (`/plan`)**: Unified 4-column Kanban board (**Backlog**, **Scheduled**, **In Progress**, **Done**) with project filter pills, drag-and-drop, and schedule/unschedule without data loss.
- **Chores & Routines (`/chores`)**: Idempotent daily chore completions with `RewardLedger`, plus morning/evening routines.
- **Meals & Shopping (`/meals`)**: Weekly dinner plan, recipes, deduplicated shopping list generation, and shared grocery list.
- **More →** Household (`Noticeboard`, `Maintenance`, private `Budget`), `Memories` (local JPEG/PNG/WebP album), `Family` (ADMIN/ADULT/CHILD profiles), `Integrations` (ICS parser + explicit `MOCK`/`DISCONNECTED` status for Weather, Immich, Home Assistant), `Devices` (10-min pairing codes, scoped tokens, revocation), and `Admin` (Fitness consent, optional local Ollama preview, Automations/quiet hours, JSON export).

## Clients & Deployment
| Platform | App / Client | Status |
|---|---|---|
| **Web / PWA** (all platforms) | `apps/web/` (`manifest.webmanifest` + `sw.js`) | Ready now — install from Chrome/Edge/Safari |
| **Android** (Galaxy Tab S10+, phones) | `apps/android/` (Kotlin Views + WebView, `sensorLandscape`, keep-awake) | Scaffolded; build APK in Android Studio |
| **Meta Portal 2 (`1280×800`)** | `apps/android/` + `scripts/portal_probe.sh` | Safe coexistence with Immortal Launcher & PortalHub |
| **Desktop** (Windows / Linux / macOS) | `apps/desktop/` (Tauri v2 shell) | Scaffolded; requires Rust (`cargo`) to compile |
| **iOS / iPadOS** | PWA (`Add to Home Screen` via Safari) | Native Xcode app deferred per `docs/PRODUCT.md` |

- **Galaxy Tab S10+ & Meta Portal 2:** See [apps/android/README.md](apps/android/README.md) and measured specs/aspect ratios in [docs/DEVICES.md](docs/DEVICES.md). Both devices verified via ADB (`SM_X826B` and `Portal` Android 10 / API 29, safe coexistence with Immortal Launcher & PortalHub).
- **Desktop (Windows / Linux / macOS):** See [apps/desktop/README.md](apps/desktop/README.md).
- **Podman / Docker Compose (Fedora SELinux enforcing):** See [deploy/README.md](deploy/README.md).
- **Portal 2 Diagnostics (read-only):** `scripts/portal_probe.sh`.

## Privacy & Security
- Never commit `.env`, SQLite databases (`data/`), uploaded photos (`uploads/`), backups, credentials, or health data.
- Demo photos in `prototype/` should be replaced with personally owned/licensed images before public release.
- External integrations remain explicitly labeled `MOCK` / `DISCONNECTED` until real credentials are provided via environment variables.
