# ADR 0001: Baseline Modular Monolith Architecture

- **Status:** Accepted
- **Date:** 2026-12-29
- **Context:** NestHub requires a privacy-first, self-hosted family operating system covering F01–F22 (`docs/PRODUCT.md`), starting from an approved static prototype (`prototype/`) and targeting Fedora/Ubuntu/Windows development, a 24/7 Linux mini-PC/laptop host, Galaxy Tab S10+, Android phones, and Meta Portal 2 (1280x800).

## Decision
1. **Single authoritative backend & web app:** Build a modular monolith in `apps/web` using **Next.js (App Router) + TypeScript + Tailwind CSS**, avoiding a split Go/frontend dual-backend setup until measured need justifies it.
2. **Persistence:** Use **SQLite with Prisma ORM** in **WAL mode** (`PRAGMA journal_mode = WAL;`) stored outside Git on a persistent volume/data directory, with strict household ownership and authorization checks.
3. **Validation, API & Realtime:** Validate all API inputs with **Zod**, expose versioned REST endpoints under `/api/v1/*`, and push versioned invalidation events over **Server-Sent Events (SSE)** (`/api/v1/stream`) so connected clients stay synchronized.
4. **Shared visual tokens:** Extract design tokens from `prototype/style.css` into reusable, accessible UI components (dark theme default for ambient, Scandinavian muted palette, large touch targets, reduced-motion support) while keeping `prototype/` untouched as the visual reference.
5. **Integrations & clients:** Keep external integrations behind explicit adapter interfaces with clearly labeled mock/test adapters. Defer native Android/Portal Kotlin (`apps/android`, `apps/portal`) and Linux desktop (`apps/desktop`) until the web/PWA baseline is verified and Portal 2 capabilities are probed.

## Consequences
- Fast iteration with one TypeScript codebase, shared Zod schemas, and end-to-end type safety.
- Simple single-container Podman/Docker Compose deployment with straightforward SQLite snapshot backup/restore.
- Clear migration path to add native Kotlin/Tauri clients consuming `/api/v1/*` and `/api/v1/stream` without duplicating business logic.
