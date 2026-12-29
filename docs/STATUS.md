# NestHub Implementation & Acceptance Status

Tracks every requirement F01–F22 from `docs/PRODUCT.md` and release gates from `docs/ROADMAP.md`.
Status values: `Not started` | `In progress` | `Implemented (local)` | `Verified`.

## Phase Gates
| Phase | Summary | Status | Notes |
|---|---|---|---|
| 0 | Repo, toolchain, ADR 0001, F01–F22 tracker, prototype check | Verified | `feature/foundation` synced; ADR 0001 added; prototype checks pass |
| 1 | Next.js/TS/Tailwind, SQLite/Prisma WAL, auth/household, REST + SSE, tests | Implemented (local) | Next.js 15 App Router, Prisma/SQLite WAL, Zod REST + SSE, Vitest unit tests |
| 2 | Ambient photo/clock, Calendar, Tasks/Backlog/Plan, Household profiles | Implemented (local) | Slideshow, Night Mode, DST-safe recurrence, Family view, unified 4-column Kanban |
| 3 | Chores/rewards, routines, shopping, meals/recipes, notes, maintenance, budget | Implemented (local) | Chores idempotence, Routines, Meals/Recipes -> Shopping, Noticeboard, Maintenance, Private Budget |
| 4 | Integration framework (Google/ICS/CalDAV, weather, Immich, Home Assistant) | Implemented (local) | ICS parser, capability checks, explicit MOCK/DISCONNECTED status |
| 5 | PWA offline, Android/Portal 2 probe, device pairing | Implemented (local) | Manifest/SW offline shell, pairing codes & revocation, read-only Portal 2 ADB probe script |
| 6 | Fitness/Health consent, Ollama assistant, automations, admin export | Implemented (local) | Private-by-default health summaries, Ollama preview mode, quiet hours rules, JSON export |
| 7 | RC1 deployment scaffolding (Podman/Docker Compose, backups, SELinux) | Implemented (local) | `deploy/` Containerfile, compose.yaml (`:Z`), backup/restore scripts; pending real-host verification |

## Feature Matrix (F01–F22)
| ID | Module | Implementation | Tests | Integration / Device Status |
|---|---|---|---|---|
| F01 | Household and profiles | Implemented (local) | Unit tests | Member roles (ADMIN/ADULT/CHILD) & household isolation |
| F02 | Ambient photo dashboard | Implemented (local) | Build verified | Live clock/date, slideshow, night mode, dinner slot, reconnect badge |
| F03 | Calendar | Implemented (local) | Unit tests | Day/Week/Month/Family/Agenda + DST-safe recurrence + event editing |
| F04 | Tasks and backlog | Implemented (local) | Unit tests | Backlog, schedule/unschedule, completion sync via SSE |
| F05 | Projects | Implemented (local) | Unit tests | Unified 4-column Kanban board sharing same Task record |
| F06 | Chores and rewards | Implemented (local) | Unit tests | Idempotent daily completion & RewardLedger |
| F07 | Routines and habits | Implemented (local) | Build verified | Morning/Evening routines & daily completion |
| F08 | Meals and recipes | Implemented (local) | Unit tests | Meal calendar, recipes, & deduplicated shopping generation |
| F09 | Shopping | Implemented (local) | Build verified | Shared list, check/clear, SSE sync |
| F10 | Memories | Implemented (local) | Build verified | Local album upload/delete/serve; Immich adapter explicit DISCONNECTED |
| F11 | Weather/transport | Implemented (local) | Unit tests | Explicit MOCK/DISCONNECTED status; live env adapters ready |
| F12 | Family fitness | Implemented (local) | Unit tests | Consent/revoke & private-by-default summaries; Health Connect pending Android |
| F13 | Noticeboard and family coordination | Implemented (local) | Build verified | Pinned notices & household sharing |
| F14 | Household maintenance | Implemented (local) | Build verified | Due-date maintenance items |
| F15 | Household budget | Implemented (local) | Unit tests | Private by default (Adult/Admin only; 403 for Child/Display) |
| F16 | Smart home | Implemented (local) | Unit tests | Home Assistant adapter with explicit MOCK/DISCONNECTED status |
| F17 | Optional AI assistant | Implemented (local) | Unit tests | Local Ollama preview-only mode; disabled without `OLLAMA_URL` |
| F18 | Automations | Implemented (local) | Unit tests | Quiet hours & rule storage with audit logging |
| F19 | Widgets and notifications | Not started | — | Pending native Android/desktop widget builds |
| F20 | Devices | Implemented (local) | Unit tests | 10-min pairing codes, scoped bearer tokens, device revocation |
| F21 | Admin | Implemented (local) | Build verified | Full JSON household export; backup/restore scripts in `deploy/` |
| F22 | Cross-platform apps | Implemented (local) | Build verified | PWA manifest & SW; Android/Kotlin Galaxy Tab S10+ & Portal 2 scaffold (`apps/android/`); APK build requires Android SDK |
