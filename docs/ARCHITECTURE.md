# Proposed architecture
The following is a starting design, not an already implemented backend. Confirm in initial ADR and update as measured.

## Baseline
Use a modular monolith with Next.js App Router + TypeScript + Tailwind, SQLite/Prisma, Zod request validation, REST endpoints (documented OpenAPI), and SSE for invalidation/version events. Reuse design tokens from prototype. React web app/PWA optimized for large display, touch and desktop. If splitting Vite frontend is justified, preserve one domain/API and explicitly write an ADR. Prior discussions considered Go plus separate frontend, but do not build two backends by default. Keep Android client lightweight: native Kotlin Android Views, local Room cache and OkHttp/SSE or WebSocket if Portal WebView limitations demand native; Capacitor may be suitable for modern Android only after compatibility tests. Linux desktop Tauri is an option; choose after web baseline. Defer native iOS/macOS. Real integrations should be adapter modules with mocks and explicit capabilities.

## Suggested repository structure (to implement)
```
NestHub/
  AGENTS.md
  README.md
  docs/
  prototype/                   # immutable design reference
  apps/web/                    # production UI + routes/API
  packages/domain/             # pure domain logic, shared validation/contracts
  packages/ui/                 # tokens and shared UI
  packages/integrations/       # calendar, weather, Home Assistant, photos, fitness
  apps/android/                # native app later
  apps/portal/                 # device build/compatibility later
  apps/desktop/                # native desktop later
  prisma/                      # schema, migrations, seeds
  tests/                       # unit/API/e2e/fixtures
  deploy/                      # Dockerfiles, compose, scripts, healthcheck
```
This layout is proposed; avoid empty scaffolding and duplicate code.

## Data and APIs
Household, User, Membership/Role, Profile, CalendarSource, CalendarEvent, RecurrenceException, Task, TaskSchedule, Project, ProjectMembership, ChoreDefinition, ChoreCompletion, RewardLedger, Routine/Occurrence, MealPlan/Recipe/Ingredient, ShoppingList/ShoppingItem, Photo/Album, Note/Document, Maintenance, Budget/Expense, HealthConsent/FitnessSummary, Device/PairCode/DeviceToken, IntegrationConnection, AutomationRule/Run, Notification, AuditEntry, SyncCursor/Outbox. Assign stable UUIDs and timestamps; all household data has ownership and auth checks, version/concurrency metadata as needed.
- Task scheduling is distinct from due date. Prefer single task plus optional schedule record (later multiple time blocks if needed); return to backlog removes schedule not task; progress is done state independent from scheduled history.
- Date-times: UTC instant + IANA timezone and explicit local-date/all-day/recurrence representation; tests around DST. No fixed demo date.
- REST example: GET/POST /api/v1/tasks, PATCH /api/v1/tasks/:id, PUT/DELETE /api/v1/tasks/:id/schedule, GET /api/v1/calendar?from=&to=, GET /api/v1/home, /api/v1/stream for SSE. Server is authoritative, clients optimistic only with rollback/conflict UX.
- Session/auth: secure cookie for web + scoped revocable device bearer tokens; short-lived pairing codes, role checks server side; no bypass in production. Add CSRF protection as appropriate, rate limiting, trusted network and secure remote access via VPN/reverse proxy separately.
- SSE/versioned invalidation and refetch + reconnect backoff. PWA offline capability includes encrypted or appropriately scoped local client cache; queued mutations explicitly supported per domain, server validates on reconnect. Do not claim full offline write support before tests.
- Private files/SQLite DB stored in host volume and excluded from Git. Thumbnail generation/background jobs on server; user-upload file bounds and sanitization; signed or authenticated serving.
- Sync adapters use per-provider incremental cursor and stable remote IDs, retry/backoff, read-only vs writable status, conflict handling and audit. Fitness permissions provider/platform dependent; use Health Connect on Android with user consent and optional provider APIs where permitted. Do not store raw health data indiscriminately.

## Server and device strategy
Surface host for development; run bind to localhost by default; enable LAN testing only deliberately with firewall and auth. Build Docker Compose with persistent named volume, healthcheck, unprivileged user, restart policy and environment example. For Fedora SELinux use correctly labelled bind mounts (e.g. :Z for private bind mounts) or named volumes; never disable SELinux. Keep production config/data separated from development. Test backup/restore with stopped/consistent SQLite snapshot or proper backup API; document migration to Dell or HP mini PC. No production service installation until user approves.
Portal 2: read-only ADB diagnostics only with permission: firmware, SDK, supported architecture, available RAM/storage, WebView version, resolution and boot behavior. Validate simple standalone APK and performance before a full device client. No root, ROM flash, disabling boot/security, uninstall or change of PortalHub/Immortal Launcher. Verify compatibility rather than assuming a supported WebView. Keep screen awake, auto-start, dimming, offline and reconnect only if supported and user approved. Install reversible signed app; external network not required for LAN.
Android tablet/phone: native app and widgets via Kotlin or shell around shared web experience only after assessing touch/offline/wake lock/background restrictions. PWA is intermediate.
Linux desktop: web/PWA first; Tauri desktop application and widget/tray later.
