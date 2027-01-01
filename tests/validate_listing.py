#!/usr/bin/env python3
"""Validate K-Lab VPM listing metadata, static website files, and optional release archives."""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import re
import urllib.request
import zipfile
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
WEBSITE = ROOT / "Website"

LISTING_URL = "https://vpm.k-neco.com/index.json"
LISTING_REPO_URL = "https://github.com/rinchan-hoshino/vpm"
PACKAGE_REPO_URL = "https://github.com/rinchan-hoshino/afk-motion-patcher"
BOOTH_URL = "https://the-cattail.booth.pm/items/8783972"
PACKAGE_ID = "com.the-cattail.afk-motion-patcher"
EXPECTED_VERSION = "2.0.3"
EXPECTED_SHA256 = "c9adada5c9ff6a265419635a248f50c2ce096d4fddb4202c7b28c13ae4640012"
EXPECTED_VCC_LINK = "vcc://vpm/addRepo?url=https%3A%2F%2Fvpm.k-neco.com%2Findex.json"

FORBIDDEN_STRINGS = (
    "k-neco-" + "lab",
    "https://k-neco.com" + "/vpm",
    "THE_" + "cattail",
    "GoGo" + "Loco",
)

SHA256_RE = re.compile(r"^[0-9a-f]{64}$")


def assert_https_url(label: str, url: object) -> None:
    assert isinstance(url, str) and url.strip(), f"{label} must be non-empty"
    parsed = urlparse(url)
    assert parsed.scheme == "https" and parsed.netloc, f"{label} must be https://: {url!r}"


def verify_remote_archive(version_entry: dict, local_zip: str | None) -> None:
    package_url = version_entry["url"]
    package_sha256 = version_entry["zipSHA256"]

    if local_zip:
        package_bytes = Path(local_zip).read_bytes()
    else:
        with urllib.request.urlopen(package_url, timeout=30) as response:
            package_bytes = response.read()

    actual_sha = hashlib.sha256(package_bytes).hexdigest()
    assert actual_sha == package_sha256, (
        f"SHA-256 mismatch for {version_entry['version']}: expected {package_sha256}, got {actual_sha}"
    )

    with zipfile.ZipFile(io.BytesIO(package_bytes)) as archive:
        manifest = json.loads(archive.read("package.json"))

    assert manifest["name"] == version_entry["name"]
    assert manifest["version"] == version_entry["version"]


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate K-Lab VPM listing.")
    parser.add_argument(
        "--verify-remote",
        action="store_true",
        help="Download release .zip archives and verify SHA-256 against index.json.",
    )
    args = parser.parse_args()

    source = json.loads((ROOT / "source.json").read_text(encoding="utf-8"))
    listing = json.loads((WEBSITE / "index.json").read_text(encoding="utf-8"))
    html = (WEBSITE / "index.html").read_text(encoding="utf-8")
    app = (WEBSITE / "app.js").read_text(encoding="utf-8")
    styles = (WEBSITE / "styles.css").read_text(encoding="utf-8")

    assert (WEBSITE / "CNAME").read_text(encoding="utf-8").strip() == "vpm.k-neco.com"
    assert (WEBSITE / "icons" / "afk-motion-patcher.png").is_file(), "Package icon missing"

    # source.json checks
    assert source["url"] == LISTING_URL
    assert source["name"] == "K-Lab VPM"
    assert source["author"]["name"] == "K-Lab"
    assert "email" not in source["author"]
    assert source["infoLink"]["url"] == LISTING_REPO_URL
    assert source["githubRepos"] == ["rinchan-hoshino/afk-motion-patcher"]

    # Website/index.json checks
    assert listing["url"] == LISTING_URL
    assert listing["name"] == "K-Lab VPM"
    assert listing["author"] == "K-Lab"
    assert set(listing["packages"]) == {PACKAGE_ID}

    versions = listing["packages"][PACKAGE_ID]["versions"]
    assert list(versions.keys()) == [EXPECTED_VERSION], f"Expected {EXPECTED_VERSION}, got {list(versions.keys())}"
    for ver_key, pkg in versions.items():
        assert pkg["name"] == PACKAGE_ID
        assert pkg["version"] == ver_key
        assert pkg["repo"] == LISTING_URL
        assert pkg["author"]["name"] == "K-Lab"
        assert "email" not in pkg["author"]
        assert pkg["zipSHA256"] == EXPECTED_SHA256
        assert_https_url(f"{ver_key}.url", pkg.get("url"))
        assert_https_url(f"{ver_key}.author.url", pkg["author"].get("url"))
        for opt_field in ("documentationUrl", "changelogUrl", "licensesUrl", "iconUrl"):
            if opt_field in pkg and pkg[opt_field] is not None:
                assert_https_url(f"{ver_key}.{opt_field}", pkg[opt_field])
        assert SHA256_RE.match(pkg.get("zipSHA256", "")), f"Invalid zipSHA256 in {ver_key}"

    # Static frontend checks
    assert EXPECTED_VCC_LINK in html
    assert LISTING_URL in html
    assert "K-Lab VPM" in html
    assert "K-Lab · vpm.k-neco.com" in html
    assert 'data-lang="ja"' in html
    assert 'data-lang="en"' in html
    assert 'data-lang="zh"' in html
    assert "steps-grid" not in html
    assert BOOTH_URL not in html, "BOOTH URL must not be hardcoded in index.html"
    assert "@fluentui/web-components" not in html

    assert 'fetch("./index.json"' in app
    assert LISTING_URL in app
    assert "PACKAGE_EXTRAS" in app
    assert "BOOTH_ITEM_URL" not in app, "Global BOOTH_ITEM_URL must not exist"
    assert PACKAGE_REPO_URL in app
    assert BOOTH_URL in app
    assert "@media (max-width: 720px)" in styles

    # Trilingual action button dictionary completeness checks
    expected_button_i18n = {
        "ja": ("VCC / ALCOM に追加", "URL をコピー", "コピーしました"),
        "en": ("Add to VCC / ALCOM", "Copy URL", "Copied"),
        "zh": ("添加到 VCC / ALCOM", "复制 URL", "已复制"),
    }
    for lang, (add_label, copy_label, copied_label) in expected_button_i18n.items():
        block_match = re.search(rf"\b{lang}:\s*\{{(.*?)\n\s*\}},", app, re.DOTALL)
        assert block_match, f"Missing I18N block for {lang!r} in Website/app.js"
        block = block_match.group(1)
        assert f'addToVcc: "{add_label}"' in block, f"Missing/unlocalized addToVcc for {lang!r}"
        assert f'copyUrl: "{copy_label}"' in block, f"Missing/unlocalized copyUrl for {lang!r}"
        assert f'copied: "{copied_label}"' in block, f"Missing/unlocalized copied for {lang!r}"

    # Forbidden legacy / personal ID / third-party brand references check across repository
    for path in ROOT.rglob("*"):
        if path.is_file() and ".git" not in path.parts:
            try:
                text = path.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                continue
            for forbidden in FORBIDDEN_STRINGS:
                assert forbidden not in text, f"Forbidden reference {forbidden!r} found in {path}"

    # Optional release archive verification
    local_zip = os.environ.get("VPM_PACKAGE_FILE")
    if args.verify_remote or os.environ.get("VPM_VERIFY_REMOTE") == "1" or local_zip:
        for pkg in versions.values():
            verify_remote_archive(pkg, local_zip)

    print("VPM listing validation passed")


if __name__ == "__main__":
    main()
