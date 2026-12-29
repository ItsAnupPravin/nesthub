# NestHub Implementation & Acceptance Status

Tracks every requirement F01–F22 from `docs/PRODUCT.md` and release gates from `docs/ROADMAP.md`.
Status values: `Not started` | `In progress` | `Implemented (local)` | `Verified`.

## Phase Gates
| Phase | Summary | Status | Notes |
|---|---|---|---|
| 0 | Repo, toolchain, ADR 0001, F01–F22 tracker, prototype check | Verified | `feature/foundation` synced with `main`; ADR 0001 added; prototype checks pass |
| 1 | Next.js/TS/Tailwind, SQLite/Prisma WAL, auth/household, REST + SSE, tests | Implemented (local) | Next.js 15 App Router, Prisma/SQLite WAL, Zod REST + SSE, Vitest unit tests, build passing |
| 2 | Ambient photo/clock, Calendar, Tasks/Backlog/Plan, Household profiles | Implemented (local) | Ambient slideshow, Day/Week/Month/Agenda calendar, Projects Kanban, Member profiles |
| 3 | Chores/rewards, routines, shopping, meals/recipes, notes, maintenance, budget | Implemented (local) | Chores idempotence, Routines, Meals/Recipes -> Shopping, Noticeboard, Maintenance, Private Budget |
| 4 | Integration framework (Google/ICS/CalDAV, weather, Immich, Home Assistant) | Implemented (local) | ICS parser, capability checks, explicit MOCK/DISCONNECTED status |
| 5 | PWA offline, Android/Portal 2 probe & client, Linux desktop, kiosk/night mode | Not started | — |
| 6 | Fitness/Health Connect, Ollama assistant, automations, widgets/notifications | Not started | — |
| 7 | RC1 security review, backup/restore, fresh-host Podman/Docker deploy | Not started | — |

## Feature Matrix (F01–F22)
| ID | Module | Implementation | Tests | Integration / Device Status |
|---|---|---|---|---|
| F01 | Household and profiles | Implemented (local) | Unit tests | Member roles (ADMIN/ADULT/CHILD) & household isolation |
| F02 | Ambient photo dashboard | Implemented (local) | Build verified | Live clock/date, ambient slideshow, focus mode, today tasks |
| F03 | Calendar | Implemented (local) | Unit tests | Day/Week/Month/Agenda + scheduled tasks; external adapters Phase 4 |
| F04 | Tasks and backlog | Implemented (local) | Unit tests | Backlog, schedule/unschedule, completion sync via SSE |
| F05 | Projects | Implemented (local) | Unit tests | Projects & Kanban board sharing same Task record |
| F06 | Chores and rewards | Implemented (local) | Build verified | Idempotent daily completion & RewardLedger |
| F07 | Routines and habits | Implemented (local) | Build verified | Morning/Evening routines & daily completion |
| F08 | Meals and recipes | Implemented (local) | Build verified | Meal calendar, recipes, & shopping list generation |
| F09 | Shopping | Implemented (local) | Build verified | Shared list, check/clear, SSE sync |
| F10 | Memories | Implemented (local) | Build verified | Local album upload/delete/serve; Immich adapter pending Phase 4 |
| F11 | Weather/transport | Implemented (local) | Unit tests | Explicit MOCK/DISCONNECTED status; live env adapters ready |
| F12 | Family fitness | Not started | — | Health Connect pending Phase 6 |
| F13 | Noticeboard and family coordination | Implemented (local) | Build verified | Pinned notices & household sharing |
| F14 | Household maintenance | Implemented (local) | Build verified | Due-date maintenance items |
| F15 | Household budget | Implemented (local) | Unit tests | Private by default (Adult/Admin only; 403 for Child/Display) |
| F16 | Smart home | Implemented (local) | Unit tests | Home Assistant adapter with explicit MOCK/DISCONNECTED status |
| F17 | Optional AI assistant | Not started | — | Ollama optional pending Phase 6 |
| F18 | Automations | Not started | — | — |
| F19 | Widgets and notifications | Not started | — | — |
| F20 | Devices | Not started | — | — |
| F21 | Admin | Not started | — | — |
| F22 | Cross-platform apps | Not started | — | PWA Phase 1/5; Portal 2 probe Phase 5 |
