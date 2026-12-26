#!/usr/bin/env python3
"""Serve the repository root or one standalone website for local preview."""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import mimetypes
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def add_mime_types() -> None:
    for ext, mime in {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".webp": "image/webp",
        ".avif": "image/avif",
        ".woff": "font/woff",
        ".woff2": "font/woff2",
        ".mp4": "video/mp4",
        ".webm": "video/webm",
        ".glb": "model/gltf-binary",
    }.items():
        mimetypes.add_type(mime, ext, strict=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt: str, *args: object) -> None:
        sys.stderr.write("[preview] %s\n" % (fmt % args))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("slug", nargs="?", help="serve one website document root instead of the repo root")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()

    if args.slug:
        directory = ROOT / "websites" / args.slug
        if not (directory / "index.html").is_file():
            parser.error(f"unknown website slug: {args.slug!r} (expected websites/{args.slug}/index.html)")
    else:
        directory = ROOT

    add_mime_types()
    handler = functools.partial(Handler, directory=str(directory))
    try:
        server = http.server.ThreadingHTTPServer((args.host, args.port), handler)
    except OSError as exc:
        print(f"error: cannot listen on {args.host}:{args.port}: {exc}", file=sys.stderr)
        return 1

    port = server.server_address[1]
    base = f"http://{args.host}:{port}"
    try:
        if args.slug:
            print(f"Serving websites/{args.slug}/ at {base}/")
        else:
            print(f"Serving repository root at {base}/")
            manifest = ROOT / "manifest.json"
            if manifest.is_file():
                try:
                    entries = json.loads(manifest.read_text(encoding="utf-8")).get("websites", [])
                    slugs = [e["slug"] for e in entries if e.get("status") == "built"]
                    if slugs:
                        print("Standalone preview URLs:")
                        for slug in slugs:
                            print(f"  {base}/websites/{slug}/")
                except (OSError, ValueError, KeyError, TypeError):
                    pass
        print("Press Ctrl+C to stop.")
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
