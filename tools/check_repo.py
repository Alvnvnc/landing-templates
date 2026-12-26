#!/usr/bin/env python3
"""Check manifest.json, websites/, packages/, and verification.json for consistency."""

from __future__ import annotations

import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def sha256_stream(handle) -> str:
    digest = hashlib.sha256()
    for chunk in iter(lambda: handle.read(1024 * 1024), b""):
        digest.update(chunk)
    return digest.hexdigest()


def load_json(path: Path, failures: list[str]):
    if not path.is_file():
        failures.append(f"missing {path.name}")
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except ValueError as exc:
        failures.append(f"invalid JSON in {path.name}: {exc}")
        return None


def website_files(directory: Path) -> dict[str, Path]:
    return {p.relative_to(directory).as_posix(): p for p in directory.rglob("*") if p.is_file()}


def main() -> int:
    failures: list[str] = []
    manifest = load_json(ROOT / "manifest.json", failures)
    verification = load_json(ROOT / "verification.json", failures)
    if manifest is None or verification is None:
        for failure in failures:
            print(f"FAIL {failure}")
        return 1

    entries = manifest.get("websites")
    if not isinstance(entries, list):
        print("FAIL manifest.json has no websites list")
        return 1

    built = [entry for entry in entries if entry.get("status") == "built"]
    unavailable = [entry for entry in entries if entry.get("status") != "built"]
    if manifest.get("websiteCount") != len(built):
        failures.append(f"manifest websiteCount={manifest.get('websiteCount')} but built entries={len(built)}")
    if manifest.get("unavailableCount") != len(unavailable):
        failures.append(f"manifest unavailableCount={manifest.get('unavailableCount')} but unavailable entries={len(unavailable)}")

    seen: set[str] = set()
    verified = {item.get("slug"): item for item in verification.get("websites", []) if isinstance(item, dict)}
    for entry in entries:
        slug = entry.get("slug")
        if not isinstance(slug, str) or not SLUG_RE.match(slug):
            failures.append(f"invalid slug: {slug!r}")
            continue
        if slug in seen:
            failures.append(f"duplicate slug: {slug}")
        seen.add(slug)
    for entry in entries:
        slug = entry.get("slug")
        if entry.get("status") != "built":
            reason = entry.get("reason", "unavailable")
            print(f"SKIP {slug:<13} unavailable: {reason}")
            continue
        if not isinstance(slug, str):
            continue
        site_failures: list[str] = []
        site_dir = ROOT / "websites" / slug
        index = site_dir / "index.html"
        if not index.is_file():
            site_failures.append("websites/<slug>/index.html missing")
            files: dict[str, Path] = {}
        else:
            files = website_files(site_dir)
        content_bytes = sum(path.stat().st_size for path in files.values())
        if entry.get("root") != f"websites/{slug}/":
            site_failures.append(f"unexpected root field: {entry.get('root')!r}")
        if entry.get("fileCount") != len(files):
            site_failures.append(f"fileCount {entry.get('fileCount')} != {len(files)} actual files")
        if entry.get("contentBytes") != content_bytes:
            site_failures.append(f"contentBytes {entry.get('contentBytes')} != {content_bytes} actual bytes")

        archive = ROOT / "packages" / f"{slug}.zip"
        if not archive.is_file():
            site_failures.append("packages/<slug>.zip missing")
        else:
            if archive.stat().st_size != entry.get("zipBytes"):
                site_failures.append(f"zipBytes {entry.get('zipBytes')} != {archive.stat().st_size}")
            digest = sha256_file(archive)
            if digest != entry.get("zipSha256"):
                site_failures.append(f"zip SHA-256 mismatch ({digest[:12]} != {str(entry.get('zipSha256'))[:12]})")
            try:
                with zipfile.ZipFile(archive) as bundle:
                    bad = bundle.testzip()
                    if bad is not None:
                        site_failures.append(f"ZIP CRC failure at {bad}")
                    names = [name for name in bundle.namelist() if not name.endswith("/")]
                    if "index.html" not in names:
                        site_failures.append("index.html missing at ZIP root")
                    if len(names) != entry.get("fileCount"):
                        site_failures.append(f"ZIP entries {len(names)} != fileCount {entry.get('fileCount')}")
                    for name in names:
                        parts = Path(name).parts
                        if name.startswith("/") or ".." in parts:
                            site_failures.append(f"unsafe ZIP path: {name}")
                    if set(names) == set(files):
                        for name, path in files.items():
                            with bundle.open(name) as handle:
                                if sha256_stream(handle) != sha256_file(path):
                                    site_failures.append(f"ZIP content differs from websites/: {name}")
                                    break
                    else:
                        missing = sorted(set(files) - set(names))[:3]
                        extra = sorted(set(names) - set(files))[:3]
                        site_failures.append(f"ZIP file list differs from websites/ (missing={missing}, extra={extra})")
            except zipfile.BadZipFile as exc:
                site_failures.append(f"invalid ZIP: {exc}")

        check = verified.get(slug)
        if not isinstance(check, dict):
            site_failures.append("missing verification.json entry")
        else:
            if check.get("status") != "built":
                site_failures.append(f"verification status is {check.get('status')!r}")
            if check.get("ok") is not True:
                site_failures.append("verification ok is not true")
            checks = check.get("checks")
            if isinstance(checks, dict):
                bad_checks = sorted(name for name, value in checks.items() if value is not True)
                if bad_checks:
                    site_failures.append(f"verification checks not all true: {bad_checks}")

        if site_failures:
            for failure in site_failures:
                failures.append(f"{slug}: {failure}")
            print(f"FAIL {slug:<13} " + "; ".join(site_failures))
        else:
            print(f"OK   {slug:<13} {len(files):>3} files  {content_bytes:>10} bytes  {str(entry.get('zipSha256', ''))[:16]}…")

    for slug, item in verified.items():
        if slug not in seen:
            failures.append(f"verification.json has unknown slug: {slug}")
        if item.get("status") == "unavailable" and any(e.get("slug") == slug and e.get("status") == "built" for e in entries):
            failures.append(f"{slug}: marked unavailable in verification but built in manifest")
    if verification.get("websiteCount") != len(built):
        failures.append(f"verification websiteCount={verification.get('websiteCount')} but built entries={len(built)}")
    if verification.get("passed") != sum(1 for item in verified.values() if item.get("ok") is True):
        failures.append("verification passed count does not match ok entries")

    print()
    print(f"Verified {len(built)} website roots and {len([e for e in built if (ROOT / 'packages' / (str(e.get('slug')) + '.zip')).is_file()])} ZIP packages.")
    print(f"verification.json: {verification.get('passed')}/{verification.get('websiteCount')} passed; failed={verification.get('failedSlugs')}")
    if failures:
        print(f"\n{len(failures)} failure(s):")
        for failure in failures:
            print(f"  - {failure}")
        return 1
    print("All repository integrity checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
