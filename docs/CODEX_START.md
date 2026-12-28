# Start the entire product in Codex on Surface Laptop 3
Run `codex` from the repository root. Start a session dedicated to NestHub. This is the first development task, not a request to stop after prototype.

## First task prompt
Act as the senior full-stack architect and implementation partner for this complete self-hosted NestHub family operating system. Read AGENTS.md, README.md, docs/PRODUCT.md, docs/ARCHITECTURE.md and docs/ROADMAP.md in full. Inspect the approved interactive prototype in prototype/, preserve its ambient photo-led dashboard and separate planning UI as the visual benchmark. The goal is the entire product scope F01–F22, not a mock dashboard and not only a calendar.

First inspect this Fedora Surface Laptop 3 environment and Git status (no destructive operations, no changing SELinux or installing system software without asking). Establish a working, tested production foundation using the proposed modular TypeScript/Next.js stack or document a justified alternate choice. Implement Phase 1 and start the Phase 2 real vertical slice: persistent household, authentication/permissions, calendar event, task/backlog scheduling, synchronized home dashboard. Build the production UI to match the APPROVED distinct NestHub styling and verify on the Surface touchscreen. Keep sample data separate from real data. Make a full implementation plan and track every requirement F01–F22 in the repo, including later native apps/widgets, Portal 2 coexistence/compatibility, smart home, health integrations, meals, chores, photos, shopping, settings, automations, and deployment. Use incremental working branches, run tests and build, update documentation, do not claim an integration is live until verified, and ask before any action on physical Portal/Dell devices. When the foundation works, report exact local URL, startup commands, tests, and remaining feature backlog so we can progress through every phase.

## Workflow
1. Commit the imported prototype and docs as baseline. Keep changes in a feature branch.
2. Ask Codex to implement a bounded vertical slice; inspect the diff and run tests.
3. Start the development server and verify visually/touch. Update feature/acceptance status.
4. Commit after testing; continue to next slice. Document blockers, not fake completion.
5. Connect a private personal remote repository once its URL is known. Do not commit credentials, device secrets, databases, family photos or health data.

A production app is not yet implemented. Server/data persistence and native clients require real development; the GUI mock is a reference. Current proposed stack reconciles earlier Next.js and Go/Kotlin ideas into one server and a benchmarked device-client approach.
