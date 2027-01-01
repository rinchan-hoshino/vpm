#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ -d "$ROOT/.github" ]; then
  echo "[verify] ERROR: .github directory must not exist (GitHub Actions disabled)." >&2
  exit 1
fi

echo "[verify] Running validate_listing.py..."
python3 "$ROOT/tests/validate_listing.py"

echo "[verify] Checking Website/index.json version hygiene, branding, and trilingual UI..."
python3 - "$ROOT" <<'PY'
import json, sys
from pathlib import Path

root = Path(sys.argv[1])
index_path = root / "Website" / "index.json"
listing = json.loads(index_path.read_text(encoding="utf-8"))

assert listing.get("name") == "K-Lab VPM", f"Unexpected listing name: {listing.get('name')!r}"
assert listing.get("author") == "K-Lab", f"Unexpected listing author: {listing.get('author')!r}"

pkgs = listing.get("packages", {})
assert set(pkgs.keys()) == {"com.the-cattail.afk-motion-patcher"}, f"Unexpected packages: {list(pkgs.keys())}"

versions = pkgs["com.the-cattail.afk-motion-patcher"]["versions"]
assert list(versions.keys()) == ["2.0.3"], f"Expected only 2.0.3, got: {list(versions.keys())}"
for v in versions:
    assert not v.startswith("1."), f"Forbidden 1.x version found: {v}"

pkg_203 = versions["2.0.3"]
assert pkg_203["zipSHA256"] == "c9adada5c9ff6a265419635a248f50c2ce096d4fddb4202c7b28c13ae4640012"

raw_index = json.dumps(listing)
for forbidden in (
    "chocolat-afk-adapters",
    "k-neco-" + "lab",
    "k-neco.com" + "/vpm",
    "v1.0.0",
    "THE_" + "cattail",
    "GoGo" + "Loco",
):
    assert forbidden not in raw_index, f"Forbidden string {forbidden!r} in Website/index.json"

html = (root / "Website" / "index.html").read_text(encoding="utf-8")
app = (root / "Website" / "app.js").read_text(encoding="utf-8")
assert "vcc://vpm/addRepo?url=https%3A%2F%2Fvpm.k-neco.com%2Findex.json" in html
for lang in ("ja", "en", "zh"):
    assert f'data-lang="{lang}"' in html, f"Missing data-lang={lang} in index.html"
    assert f"{lang}:" in app or f'"{lang}"' in app, f"Missing {lang} translations in app.js"

for forbidden in ("THE_" + "cattail", "GoGo" + "Loco"):
    assert forbidden not in html, f"Forbidden string {forbidden!r} in Website/index.html"
    assert forbidden not in app, f"Forbidden string {forbidden!r} in Website/app.js"

print("[verify] K-Lab VPM listing and trilingual UI OK (2.0.3 only).")
PY
