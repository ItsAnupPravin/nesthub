# NestHub product requirements
## Vision
A private family operating system with the feel of a premium digital frame. A quiet default surface for daily life; a powerful planning workspace when wanted; optional connected services. Self-hosted, not tied to proprietary screen hardware, usable locally without paid subscriptions. Household data belongs to the family.

## Devices and environment
- **Development now:** Fedora 45 Surface Laptop 3 touchscreen, SELinux enforcing; local Codex and Git. Verify touch, animation, landscape/portrait here.
- **Production host later:** Dell Latitude 7490 (or existing Ubuntu HP Elite Mini PC if preferred), 24/7 on household LAN; Docker Compose, persistent volume and backup. Avoid unnecessary compute on clients.
- Galaxy Tab S10+ landscape primary large tablet; Meta Portal 2 landscape 1280x800, Immortal Launcher and PortalHub retained; Android phones and Linux desktop.
- Dedicated apps and widgets are product scope, not only a web page. PWA first as shared reference and fallback; Android/Portal native wrapper or lightweight Kotlin client as appropriate; desktop app/widgets. Native iOS/iPadOS/macOS deferred, not discarded.
- Existing Portal 2 must not be rooted, reflashed, or wiped; no assumptions of modern Android WebView or Google Play Services. Validate reversible installation first.

## Experience: three spaces
1. **Home / ambient:** photo-led always-on; local family album, visual slideshow, live large time/date, next appointment + today tasks/chores, dinner, optional compact weather; no backlog or admin. Full screen, real wake-lock where supported, dimming/night/quiet hours, optional automatic return after inactivity, pause/next/photo controls; selectable layouts, photo crop, portrait/landscape, accessible colors/contrast. Respect OLED/LCD device limitations and power settings. Offline last-known state and last-sync cue; avoid fake data.
2. **Everyday:** today schedule, calendar, to-do, chores/rewards, meals, groceries, notes, family profiles and notifications. Simple app navigation with additional modules in More. Touch-first and dark/reduced-motion options.
3. **Plan:** personal or shared inbox/backlog, projects/Kanban, task lists, filtering/tagging/priority/duration/due date, optional dependencies/subtasks, recurring tasks; drag backlog into calendar or choose date/time/duration/person, undo, reschedule, return to backlog. No date means backlog, not today's list. Daily list comprises scheduled tasks plus appropriate routines/chores; completing updates the same record everywhere. Conflicts flagged and explicitly resolved, no automatic destructive changes.

## Functional requirements and acceptance
| ID | Module | Required behavior and acceptance |
|---|---|---|
| F01 | Household and profiles | Create households, color-coded avatars/profiles, adult/admin/child permissions, shared vs private fields; correct household isolation, no child seeing private admin data; invite, disable and remove devices/accounts safely. |
| F02 | Ambient photo dashboard | Real clock/date/time zone, family album slideshow, current scheduled tasks and next event; mark task complete; photo rotate/pause/skip, fullscreen and manual dim/night mode, configurable idle return; display stale/offline label. User's photos persist after restart with authorization. |
| F03 | Calendar | Day, week, month, agenda and family columns; all-day/timed/recurrence, multi-day, family filters, event create/edit/delete, optional location, timezone/DST; edits appear on all clients. External Google, Outlook, Apple/CalDAV, ICS subscriptions via adapters; distinguish read-only vs writable calendars; avoid duplicate events and handle recurrence exceptions/conflicts. |
| F04 | Tasks and backlog | Inbox, personal/shared task lists, assignment, labels, priority, subtasks, effort, due date vs schedule, sort/search; tasks may remain unscheduled, schedule by click or drag with date/time/duration, conflict warning, unschedule without loss; completion/idempotence/sync and audit. |
| F05 | Projects | Project detail, Kanban Backlog/In progress/Done, milestones, grouping, task assignment and progress; link same task model to calendar. No duplicate checklist state. |
| F06 | Chores and rewards | Repeating chores, check-off, per-member progress, due/overdue, optional parent approval; points recorded exactly once, redemption and audit; child-specific views. |
| F07 | Routines and habits | Morning/evening and scheduled routines, configurable steps, recurrence/streaks; reminders, skip/complete for date; accessible household view. |
| F08 | Meals and recipes | Weekly meal calendar, breakfast/lunch/dinner optional, recipe library, ingredients and portions, shopping list generation with dedupe; menu on ambient home. |
| F09 | Shopping | Shared grocery/custom lists, category, quantity, quick add, tick off, offline capture/reconcile, optional pantry; meals can generate missing items. |
| F10 | Memories | Local album management, uploads with type/size validation, thumbnails, EXIF orientation, private/shared consent; optional Immich integration, photo idle frame and display policies. |
| F11 | Weather/transport | Optional location-based forecast/temperature, next-event weather if known, public transit/commute (Sweden first), show last updated and provider limitations, no invented forecast or forced location sharing. |
| F12 | Family fitness | Per-member permissions and opt-in sharing, steps/activity/workouts/sleep where supported, personal reports, challenges/goals and export. Android Health Connect, Samsung Health as supported, Suunto/Garmin via permitted provider APIs; HealthKit later. No account scraping or unverified integrations, no medical diagnosis. Raw metrics private, only consented summaries visible on common screen. |
| F13 | Noticeboard and family coordination | Shared notes, announcements, reminders, optional messaging and family documents with role permissions, pinned notice and expiry, export. |
| F14 | Household maintenance | Recurring maintenance/renewals, reminders, household inventory/assets, documents where appropriate; task/calendar linkage, private attachments. |
| F15 | Household budget | Manual categories, expenses, simple summaries, budget limits and export; private by default, no bank connections in baseline, no financial recommendations. |
| F16 | Smart home | Home Assistant integration with authorized scoped credentials, room/status/control, climate/sensors/scenes, optionally energy/electricity/transport data and camera views when explicitly enabled. Show unavailable states; confirm sensitive actions, no insecure home exposure. |
| F17 | Optional AI assistant | Local Ollama as optional provider; text/voice (later), interpret event/task/shopping/meal request, preview proposed changes then require explicit confirmation; no secret/health data leakage; feature remains disabled without provider. |
| F18 | Automations | Time/event-based rules, quiet hours, routines/reminders, ambient return/dimming, Home Assistant optional triggers; dry-run, rule audit, avoid automation loops, idempotent jobs. |
| F19 | Widgets and notifications | Per-device/personal vs shared widgets, current tasks, calendar, meals, shopping, fitness as permission allows; notifications, quiet hours, offline cache; Android native widgets and desktop tray/widget after core. |
| F20 | Devices | Setup/pairing with short-lived codes, scoped tokens (device display vs personal), rename/revoke, last-seen and health, fullscreen/kiosk, reconnect/retry/offline. Gallery/display mode and device capacity benchmark. |
| F21 | Admin | Settings, user/permissions, logs, sync health, data backup/restoration/export, optional diagnostics, migration path Fedora to host, secrets management, theme/device policies. |
| F22 | Cross-platform apps | PWA install, manifest/service worker/offline fallback; dedicated Android/Portal app, Android home widget; Linux desktop app/tray/widget; iOS/macOS deferred. Portal auto-start if supported and approved, launch via Immortal without interfering with PortalHub. |

## Nonfunctional requirements
- Local-first: base calendar, task, chores, meals and photos continue on LAN without internet. External sync providers may require network. Never expose a development server to the internet.
- Privacy/security: admin + adult + child + shared display grants; strongest private data (fitness, locations, budget, docs), per-field opt-in sharing, authenticated APIs, secure secrets, no unencrypted sensitive export by default, consent and revocation.
- Reliable: one authoritative database, recurrence/DST tests, idempotent mutations and synchronization, recovery after network/power loss, stale-state indicator, backups and tested restore, no permanent hidden demo state.
- Touch large hit areas, keyboard and screen reader access, configurable contrast/dark theme, reduced animation, moderate CPU/memory, no continuous expensive animation for Portal 2; 90-second ambient return configurable and disable while editing.
- Responsive layout at 1280x800 Portal, tablet landscape, portrait phones, desktop. Users must be able to read current tasks from across the room.
- Localization: English initially; Swedish regional formatting, SEK, Europe/Stockholm timezone, 24-hour time, Monday-start week; localization support later.
- Release claims: report unimplemented or unavailable connectors accurately. Tests, build, install/run steps and migration/backup instructions required for RC1.
