# NestHub — self-hosted family operating system
Development starter for Anup's Surface Laptop 3, with eventual Dell Latitude 7490 / mini-PC deployment.

## Start here
- `AGENTS.md`: persistent guidance for Codex.
- `docs/PRODUCT.md`: complete consolidated product scope and acceptance criteria.
- `docs/ARCHITECTURE.md`: proposed architecture, platforms, data, and deployment.
- `docs/ROADMAP.md`: implementation order, feature stories, release gates.
- `docs/CODEX_START.md`: first Codex task and development workflow.
- `prototype/`: exact approved interactive visual design (the latest ambient home, all twenty-plus feature screens, animations, tablet/Portal/phone previews).

The prototype is working frontend demonstration code, NOT a production application. No authentication, live integrations, backend, persistent household data, background services, or native apps are implemented yet. It contains illustrative family names, dates, and photographs. Demo photos should be replaced with personally owned/licensed images before publishing the product. The core product must remain usable without subscription or external cloud services. Integrations are optional/consent-based.

## Preview on Fedora / Ubuntu (no dependencies beyond Python)
```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory prototype
```
Open <http://localhost:8080> in Chrome or Firefox on the Surface. Tap the display icon to enter presentation mode; use the preview selector to compare device layouts. This local server is for the prototype, not production. Stop with Ctrl+C. Screen wake lock is browser/OS-dependent; do not infer Portal support until tested.

Optional check:
```bash
node --check prototype/app.js
python3 scripts/check_prototype.py
```

## Source control
For a new repository:
```bash
git init -b main
git add .
git commit -m "Import approved NestHub prototype and product plan"
# Create a private, empty remote repository first, then replace the URL.
git remote add origin https://github.com/YOUR_USERNAME/nesthub.git
git push -u origin main
```
If you already have a nonempty repository, do not overwrite files or history: clone it, copy these files into a new branch, review and commit. Do not copy deployment credentials, device keys, or household data. Keep this archive's prototype unchanged as a visual benchmark.

## Start working in Codex
```bash
cd /path/to/NestHub
codex
```
Read `docs/CODEX_START.md` and paste the First task prompt. Use the existing Codex installation and sign in if prompted. Create frequent Git checkpoints. The first implementation milestone establishes a real persistent server, shared data model, and production web app; all modules in PRODUCT.md stay in scope for the complete product.
