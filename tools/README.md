# Tools

Small local helpers for previewing, checking, and verifying this repository. No site content lives here.

| Tool | Requirements | Purpose |
|---|---|---|
| `preview.py` | Python 3.10+ (stdlib only) | Serve one standalone website at `/` or serve the repository root so every `websites/<slug>/` can be opened. |
| `check_repo.py` | Python 3.10+ (stdlib only) | Validate `manifest.json`, `verification.json`, `websites/` and `packages/` (file counts, byte counts, ZIP CRC, SHA-256, ZIP contents vs website folders). |
| `verify_sites.mjs` | Node.js 18+ and Playwright Chromium | Load every website over local HTTP (desktop + mobile) and offline `file://`, checking rendering, text, overflow, console/page errors, failed requests, external requests and broken above-fold images. |

## Quick commands

From the repository root:

```bash
# Integrity check without installing anything
python3 tools/check_repo.py

# Preview one site at http://127.0.0.1:8080/
python3 tools/preview.py payload

# Preview all sites from the repository root
python3 tools/preview.py
```

Browser verification (one-time dependency install):

```bash
npm --prefix tools install
(cd tools && npx playwright install chromium)

node tools/verify_sites.mjs
node tools/verify_sites.mjs --slug kbnk,payload
node tools/verify_sites.mjs --slug sstr --out /tmp/verify-sstr --screenshots
```

See the main [README](../README.md) for the full usage guide and current verification status.
