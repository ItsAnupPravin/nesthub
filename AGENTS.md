# NestHub repository instructions

## Mission
Build the complete, privacy-first, self-hosted family operating system in docs/PRODUCT.md. The approved `prototype/` is the visual and interaction reference, not production backend code. Do not reduce the product to a single calendar/dashboard or silently omit requirements. Follow docs/ARCHITECTURE.md and docs/ROADMAP.md; record decisions and blockers explicitly.

## UX rules (user-approved)
- Default always-on ambient dashboard: dominant family photo with a large live clock/date, restrained side panel with next event/current actionable tasks/dinner. Choose readable contrast and large touch targets; muted Scandinavian palette, calm motions, accessible reduced motion, dark theme. No backlog or complex admin controls in this surface.
- Dedicated calendar (Day/Week/Month/family views), Today, chores, meals, etc. one tap away; separate Plan workspace includes unscheduled backlog, projects, Kanban, priorities and schedule/time-block workflow. Unscheduled work must not pollute daily tasks.
- Pull any task from backlog to a chosen date/time/duration/person; reschedule/unschedule/complete a single shared record; completion must be reflected on all clients. Use actual time zones and recurrence, not fixed sample dates.
- Preserve photo-led dashboard and interaction quality while converting the prototype to reusable accessible components. Never copy a competitor's proprietary UI pixel-for-pixel.
- Surface touchscreen first; test Galaxy Tab S10+ landscape, Portal 2 1280x800 landscape, Android phones and Linux desktop. No root/ROM flashing/deleting existing Portal software. Portal client must coexist with Immortal Launcher and PortalHub.

## Implementation
- Recommended baseline: modular TypeScript/Next.js, Tailwind, validated REST API, Prisma/SQLite, SSE, installable PWA, Docker Compose. Review existing repo before deciding; avoid two backend implementations or premature microservices. Device-specific lightweight native Android/Kotlin client after capability probe, and desktop Tauri as an option. No Go reimplementation without documented evidence.
- Use durable data, migration/backup tests, correct authorization and cross-device consistency. Keep simulated integration adapters clearly labelled, not fake live functionality. No personal secrets, tokens, health data or photos committed.
- Use least-privilege app permissions, scoped device tokens, local auth, household/user authorization, protected records, data export/restore, explicit consent for health/location and external integrations. Never disable Fedora SELinux or weaken security to make development pass.
- Avoid uncontrolled third-party network calls; use mock/stub adapters for development, configure credentials via environment variables, verify provider capabilities before using them.
- Use small implementation branches, write tests for each feature/API, run build/lint/typecheck/test and smoke tests, keep README and docs/ROADMAP.md accurate. Treat every failure honestly. Commit only after reviewing changes. No autonomous public deployment or destructive changes.
- Keep production app and test fixtures separate. Preserve original prototype directory as reference and create or update an ADR for architectural changes.
