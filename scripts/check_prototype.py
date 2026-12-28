"""Verify starter static assets and basic references; not production tests."""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
p = root / "prototype"
for name in ("index.html", "app.js", "style.css", "lake.jpg", "sunset.jpg", "pasta.jpg"):
    path = p / name
    assert path.is_file() and path.stat().st_size > 0, f"Missing/empty {path}"
html = (p / "index.html").read_text()
for ref in re.findall(r'(?:src|href)="([^"]+)"', html):
    if not ref.startswith(("http", "#")):
        assert (p / ref).is_file(), f"Missing reference {ref}"
js = (p / "app.js").read_text()
for marker in ('ambient:ambientView', 'calendar:calendarView', 'plan:planView', 'tasks:tasksView', 'projects:', 'chores:', 'health:', 'smart:', 'admin:'):
    assert marker in js, f"Missing prototype module {marker}"
print("Static prototype asset and module checks passed.")
