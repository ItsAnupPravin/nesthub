# NestHub Deployment (Podman / Docker Compose)

Designed for **Fedora (SELinux enforcing)** on Surface Laptop 3 and 24/7 migration to a **Dell Latitude 7490** or mini-PC.

## Quick start
1. Copy `.env.example` to `.env` and set a strong `SESSION_SECRET` (at least 32 random chars).
2. Run with Podman or Docker Compose:
   ```bash
   podman compose -f deploy/compose.yaml up --build -d
   # or: docker compose -f deploy/compose.yaml up --build -d
   ```
3. Verify healthcheck:
   ```bash
   curl -fsS http://127.0.0.1:3000/api/v1/health
   ```
   The container binds to `127.0.0.1:3000` by default. Expose on your LAN only behind a firewall/VPN/reverse proxy with HTTPS and auth enabled.

## SELinux note (Fedora)
- `deploy/compose.yaml` keeps `:Z` volume relabelling enabled. Never disable SELinux.

## Backups & Restore
```bash
./deploy/backup.sh ./backups ./data/nesthub.db
./deploy/restore.sh ./backups/nesthub-YYYYMMDD-HHMMSS.db ./data/nesthub.db
```
Stop the NestHub container before restoring to avoid active WAL writes.
