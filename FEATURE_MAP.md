# Feature Map

| Path | Responsibility |
| --- | --- |
| `Website/index.html` | Single-screen K-Lab VPM portal shell (Catfood 2.0 `klab-aero`) with dark/light theme toggle, `ja` / `en` / `zh` switcher, `Add to VCC / ALCOM` deep link, readonly URL copy bar, dynamic package list container, and minimal footer. |
| `Website/styles.css` | Catfood 2.0 `klab-aero` layered stylesheet (`cf.reset` -> `vpm.page`): dark/light semantic tokens, frosted sticky header, 100% opaque footer, hover glow + 1px press feedback, 0px flush 1px hairline package rule-grid, and responsive breakpoints (`720px` / `640px` / `480px`). |
| `Website/app.js` | Theme/language initialization & persistence, instant `ja` / `en` / `zh` switching, clipboard copy feedback, and dynamic `./index.json` package rendering with per-package `PACKAGE_EXTRAS` dictionary fallback. |
| `Website/index.json` | VPM repository manifest (`K-Lab VPM`) consumed by VCC, ALCOM, and `Website/app.js` (preserves `com.the-cattail.afk-motion-patcher` `2.0.3` and `zipSHA256`). |
| `Website/icons/afk-motion-patcher.png` | Package icon asset for AFK Motion Patcher (`512x512`). |
| `Website/CNAME` | GitHub Pages custom domain (`vpm.k-neco.com`). |
| `source.json` | Repository-level VPM metadata (`K-Lab VPM`). |
| `scripts/update-index.py` | CLI tool to compute `zipSHA256`, validate URLs/fields, and update `Website/index.json` from a `package.json` + `.zip` release. |
| `scripts/verify.sh` | Verification runner invoked by `.githooks/pre-push`: ensures `.github/` is absent, runs `tests/validate_listing.py`, and verifies version hygiene, branding, `vcc://` deep link, and trilingual UI. |
| `tests/validate_listing.py` | Automated gate checking `source.json`, `Website/*`, branding hygiene (zero personal ID or forbidden legacy strings), immutable package ID/`zipSHA256`, and optional `.zip` SHA-256 verification. |
| `.githooks/pre-push` | Local git pre-push hook (enable with `git config core.hooksPath .githooks`) that execs `scripts/verify.sh`. |
