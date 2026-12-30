# NestHub Implementation & Acceptance Status

Tracks every requirement F01–F22 from `docs/PRODUCT.md`, release gates from `docs/ROADMAP.md`, and measured hardware status in `docs/DEVICES.md`.
Status values: `Not started` | `In progress` | `Implemented (local)` | `Verified`.

## Phase Gates
| Phase | Summary | Status | Notes |
|---|---|---|---|
| 0 | Repo, toolchain, ADR 0001, F01–F22 tracker, prototype check | Verified | `main` synced; ADR 0001 added; prototype checks pass in CI |
| 1 | Next.js/TS/Tailwind, SQLite/Prisma WAL, auth/household, REST + SSE, tests | Verified | Next.js 15 App Router, Prisma/SQLite WAL, Zod REST + SSE, Vitest unit tests, GitHub Actions CI |
| 2 | Ambient photo/clock, Calendar, Tasks/Backlog/Plan, Household profiles | Verified | DAKboard/Skylight wall display, 3 presets, Auto Sun theme, idle screensaver, Split-Day/Week/Month/Agenda calendar, unified 4-column Kanban |
| 3 | Chores/rewards, routines, shopping, meals/recipes, notes, maintenance, budget | Implemented (local) | Chores idempotence, Rewards progress bar, Routines, Meals -> Shopping one-tap button, Noticeboard, Maintenance, Private Budget |
| 4 | Integration framework (Google/ICS/CalDAV, weather, Immich, Home Assistant) | Implemented (local) | ICS parser, capability checks, explicit `MOCK`/`DISCONNECTED` status |
| 5 | PWA offline, Android/Portal 2 probe & APK, device pairing, desktop shell | Verified | PWA manifest/SW v2; **Portal 2 (`omni_prod`, API 29) & Galaxy Tab S10+ (`SM_X826B`)** APK installed & verified; Tauri v2 desktop scaffolded |
| 6 | Fitness/Health consent, Ollama assistant, automations, admin export | Implemented (local) | Private-by-default health summaries, Ollama preview mode, quiet hours rules, JSON export |
| 7 | RC1 deployment scaffolding (Podman/Docker Compose, backups, SELinux) | Implemented (local) | `deploy/` Containerfile, compose.yaml (`:Z`), backup/restore scripts; pending Fedora/Dell host verification |

## Feature Matrix (F01–F22)
| ID | Module | Implementation | Tests | Integration / Device Status |
|---|---|---|---|---|
| F01 | Household and profiles | Verified | Unit tests | Member roles (`ADMIN`/`ADULT`/`CHILD`) & household isolation; one-tap Home filter chips |
| F02 | Ambient photo dashboard | Verified | Build & device verified | DAKboard-style full-bleed backdrop, 3 presets, Auto Sun theme, idle screensaver, tap-to-wake Sleep fix (`eea314c`) |
| F03 | Calendar | Verified | Unit tests | Split-Day / Week / Month / Family / Agenda + DST-safe recurrence + editing + touch `‹`/`›` shift & drag-and-drop |
| F04 | Tasks and backlog | Verified | Unit tests | Unscheduled backlog isolated in `/plan`; schedule/unschedule & SSE sync |
| F05 | Projects | Verified | Unit tests | Unified 4-column Kanban board sharing same Task record |
| F06 | Chores and rewards | Implemented (local) | Unit tests | Idempotent daily completion, `RewardLedger`, Home rewards progress bar |
| F07 | Routines and habits | Implemented (local) | Build verified | Morning/Evening routines & daily completion |
| F08 | Meals and recipes | Implemented (local) | Unit tests | Meal calendar, recipes, one-tap **Add Ingredients** to shopping list |
| F09 | Shopping | Implemented (local) | Build verified | Shared list on Home & `/meals`, check/clear, SSE sync |
| F10 | Memories | Implemented (local) | Build verified | Local album upload/delete/serve; Immich adapter explicit `DISCONNECTED` |
| F11 | Weather/transport | Implemented (local) | Unit tests | 5-day forecast strip on Home; explicit `MOCK`/`DISCONNECTED` status |
| F12 | Family fitness | Implemented (local) | Unit tests | Consent/revoke & private-by-default summaries; Health Connect pending Android |
| F13 | Noticeboard and family coordination | Implemented (local) | Build verified | Pinned notices & Home Family Bulletin block |
| F14 | Household maintenance | Implemented (local) | Build verified | Due-date maintenance items |
| F15 | Household budget | Implemented (local) | Unit tests | Private by default (`ADMIN`/`ADULT` only; 403 for `CHILD`/`DISPLAY`) |
| F16 | Smart home | Implemented (local) | Unit tests | Home Assistant adapter with explicit `MOCK`/`DISCONNECTED` status |
| F17 | Optional AI assistant | Implemented (local) | Unit tests | Local Ollama preview-only mode; disabled without `OLLAMA_URL` |
| F18 | Automations | Implemented (local) | Unit tests | Quiet hours & rule storage with audit logging |
| F19 | Widgets and notifications | Not started | — | Pending native Android/desktop widget builds |
| F20 | Devices | Verified | Unit tests | 10-min pairing codes, scoped bearer tokens, revocation; measured Portal 2 & Tab S10+ specs in `docs/DEVICES.md` |
| F21 | Admin | Implemented (local) | Build verified | Full JSON household export; backup/restore scripts in `deploy/` |
| F22 | Cross-platform apps | Verified | APK built & installed | PWA (`sw.js` v2); `apps/android/` APK verified on Galaxy Tab S10+ & Portal 2; `apps/desktop/` Tauri v2 scaffolded |
