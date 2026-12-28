# Full implementation framework
This is a release-oriented roadmap, not a feature reduction. The prototype screens illustrate the target UX; all functionality must be implemented, tested and verified in increments. Keep a status table and record decisions in ADRs. Each sprint should end with a runnable build.

| Phase | Deliverable | Exit gate |
|---|---|---|
| 0 — repo and environment | Import prototype; baseline Git, toolchain, test/lint; architecture ADR; design tokens; verify Surface touchscreen | Local preview plus repeatable startup, clean repo and defined test commands |
| 1 — real foundation | Production Next.js/TS app, SQLite/Prisma, household/account/session, API/validation, device grants, SSE, seed/test fixtures, Docker dev workflow | Data survives reload/restart; household isolation tests; two tabs stay synced; no hardcoded production demo date |
| 2 — essential family workflow | Ambient photo/clock + current tasks, calendar day/week/month/family, tasks/project/backlog/Plan with date/time/priority, household profiles | End-to-end create event -> two clients update; create backlog task -> schedule -> Home and calendar -> complete -> consistent; unschedule -> backlog; photos persist |
| 3 — household daily life | Chores/rewards, routines, shopping, meals/recipes, notes, maintenance, budget | recurring chore reward idempotent; meals generate editable list; shopping changes sync; private budget access test |
| 4 — integration framework | Calendar sync Google/ICS/CalDAV/Outlook, weather, photos/Immich, Home Assistant, optional transit/energy | signed mock fixtures and at least one explicitly configured real provider tested, duplicate/conflict handling and clear disconnected status; privacy and secret handling verified |
| 5 — ambient and clients | PWA offline read/capture with supported mutations; tablet and Android widgets, device pairing/kiosk; Portal compatible APK after probe; Linux desktop app; presentation auto-return/night mode | Touch/e2e test on Surface; Galaxy and Portal measured; no change to PortalHub; airplane mode/reconnect; kiosk fallback |
| 6 — advanced ecosystem | Fitness/Health Connect and permitted sources, reports, privacy & consent, assistant/Ollama, rule engine, widgets & notifications | consent/revoke and data export; AI preview/confirmation; automation dry-run/idempotence; quiet hours |
| 7 — RC1 and deployment | Security review, error/logs/monitoring, backups, restore, fresh host Docker setup, actual-device benchmarks, documentation | Clean install on new host; tested restore; full acceptance matrix; no simulated functionality presented as live; user-approved deployment. |

## Cross-cutting acceptance matrix
- [ ] F01 to F22 in PRODUCT.md tracked individually with implementation, test, and integration status.
- [ ] Actual date/time/date range across midnight/DST; calendar recurring edit handling.
- [ ] Auth scopes, multiple households, child/shared display/privacy, device revocation.
- [ ] Same task record appears in planner, calendar, ambient and today's list, and state persisted on restart.
- [ ] Unscheduled task remains backlog only; schedule date/time/duration/assignee can be edited without duplicates.
- [ ] High-quality responsive photo-led Home, full-screen chrome hidden, accessible task controls, low-motion and night mode.
- [ ] Remote adapter unavailable/degraded state and last-known data; no mocked integrations outside test/demo mode.
- [ ] 1280x800 Portal 2, tablet, Surface, phone; real measured memory/CPU/latency; wake lock and kiosk actual device tested.
- [ ] Backup and restore, export, Docker volumes/SELinux, migration to Dell/HP host.
- [ ] Native apps/widgets scope tracked; iOS/macOS deferred as agreed.

## Working Git branches
`main` contains stable tested releases. `feature/foundation`, `feature/calendar`, `feature/planning`, etc.; small focused commits, review changes and test before merging. Do not force-push or overwrite a preexisting project. Use version tags once milestones pass, not before.
