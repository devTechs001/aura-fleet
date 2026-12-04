#!/usr/bin/env python3
"""Static-only regional preview; same public paths as the C++ preview.

No simulator API. Exact asset allowlist and constrained data basenames only;
never exposes the repository, raw inputs or credentials. Bind 0.0.0.0 for preview.
"""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ASSETS = {
    '/': ('tools/regional_explorer.html', 'text/html; charset=utf-8'),
    '/regions': ('tools/regional_explorer.html', 'text/html; charset=utf-8'),
    '/regions/': ('tools/regional_explorer.html', 'text/html; charset=utf-8'),
    '/regions.css': ('tools/regional_explorer.css', 'text/css; charset=utf-8'),
    '/regions.js': ('tools/regional_explorer.js', 'application/javascript'),
    '/regional-core.js': ('tools/regional_core.js', 'application/javascript'),
    '/atlas-core.js': ('tools/atlas_core.js', 'application/javascript'),
    '/source-building-mesh.js': ('tools/source_building_mesh.js', 'application/javascript'),
    '/three.js': ('tools/web/three.min.js', 'application/javascript'),
    '/region-guide': ('docs/REGIONAL_EXPLORER.md', 'text/plain; charset=utf-8'),
}


def resolve(route, data):
    if route in ASSETS:
        path, mime = ASSETS[route]
        return ROOT / path, mime
    if route.startswith('/region-data/'):
        name = route[len('/region-data/'):]
        if name == 'index.json' or re.fullmatch(r'[a-z0-9-]+-[a-f0-9]{20}\.json', name):
            return Path(data) / name, 'application/json'
    return None


def handler(data):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            item = resolve(urlsplit(self.path).path, data)
            if item is None or not item[0].is_file():
                self.send_error(404, 'Preview asset unavailable')
                return
            raw = item[0].read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', item[1])
            self.send_header('Content-Length', str(len(raw)))
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Cache-Control', 'no-cache')
            self.end_headers()
            self.wfile.write(raw)
    return Handler


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--port', type=int, default=8081)
    ap.add_argument('--data', type=Path, default=ROOT / 'data/generated/regions')
    args = ap.parse_args()
    print(f'Regional source explorer on 0.0.0.0:{args.port}', flush=True)
    ThreadingHTTPServer(('0.0.0.0', args.port), handler(args.data)).serve_forever()


if __name__ == '__main__':
    main()
