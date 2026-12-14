#!/usr/bin/env python3
"""Tiny local dev server with correct MIME types.

    python serve.py            # http://localhost:8080
    python serve.py 3000       # custom port

Why not `python -m http.server`? On Windows its MIME table often reports
.js as text/plain, which makes browsers refuse ES modules.
"""
import http.server
import socketserver
import sys
import os

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
os.chdir(os.path.dirname(os.path.abspath(__file__)))

Handler = http.server.SimpleHTTPRequestHandler
Handler.extensions_map.update({
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".json": "application/json",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".css": "text/css",
    ".png": "image/png",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
})


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with Server(("", PORT), Handler) as httpd:
        print(f"Purrfect dev server -> http://localhost:{PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nbye")
