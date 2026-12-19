#!/usr/bin/env python3
"""Serve a generated source-city preview without cross-build browser caches."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class CityPreviewHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # Same four repository-owned CC0 maps as the native preview endpoint.
        # Exact allowlist: never resolve user-supplied paths outside the city pack.
        if path in {'/environment/road01_c.jpg', '/environment/road01_n.jpg',
                    '/environment/grass01_c.jpg', '/environment/grass01_n.jpg'}:
            return str(Path(__file__).resolve().parents[1] / 'assets' / path.lstrip('/'))
        return super().translate_path(path)

    def send_head(self):
        # Different city builds may occupy the same preview URL. Never return a
        # 304 based on a timestamp inherited from a previous directory/build.
        for field in ('If-Modified-Since', 'If-None-Match'):
            if field in self.headers:
                del self.headers[field]
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, required=True)
    parser.add_argument('--port', type=int, default=8081)
    args = parser.parse_args()
    root = args.directory.resolve()
    if not (root/'index.html').is_file() or not (root/'index.json').is_file():
        parser.error('directory must contain a built source-city preview')
    if not 1 <= args.port <= 65535:
        parser.error('port must be within 1..65535')
    handler = partial(CityPreviewHandler, directory=str(root))
    with ThreadingHTTPServer(('0.0.0.0', args.port), handler) as server:
        print(f'Source-city preview: {root} on port {args.port} (no-store)', flush=True)
        server.serve_forever()


if __name__ == '__main__':
    main()
