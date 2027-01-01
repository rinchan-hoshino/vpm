# K-Lab VPM

VPM package repository for VRChat avatar editor tools (**VCC** & **ALCOM**).

- **Web Portal**: <https://vpm.k-neco.com/>
- **Repository JSON**: <https://vpm.k-neco.com/index.json>
- **One-Click Add**: `vcc://vpm/addRepo?url=https%3A%2F%2Fvpm.k-neco.com%2Findex.json`

## Included Packages

| Package ID | Display Name | Source | BOOTH |
| --- | --- | --- | --- |
| `com.the-cattail.afk-motion-patcher` | AFK Motion Patcher | [GitHub](https://github.com/rinchan-hoshino/afk-motion-patcher) | [BOOTH](https://the-cattail.booth.pm/items/8783972) |

> Package IDs (`com.the-cattail.afk-motion-patcher`) are kept immutable to preserve upgrade compatibility for existing VCC / ALCOM users.

## Updating `Website/index.json`

Use [`scripts/update-index.py`](scripts/update-index.py) when publishing a new package release:

```bash
python3 scripts/update-index.py \
  --package-json path/to/package.json \
  --zip path/to/com.the-cattail.afk-motion-patcher-x.y.z.zip \
  --zip-url https://github.com/rinchan-hoshino/afk-motion-patcher/releases/download/vx.y.z/com.the-cattail.afk-motion-patcher-x.y.z.zip
```

## Validation

Run the verification suite locally before committing:

```bash
bash scripts/verify.sh
```

Pass `--verify-remote` to `tests/validate_listing.py` (or set `VPM_VERIFY_REMOTE=1`) to also download the release `.zip` and verify its SHA-256 against `Website/index.json`.

## Local Preview

```bash
python3 -m http.server 8080 --directory Website
```
