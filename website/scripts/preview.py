"""Serve the exported site on loopback with code treated as text."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys

class Site(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.py': 'text/plain; charset=utf-8',
                      '.js': 'text/javascript', '.wasm': 'application/wasm', '.zip': 'application/zip'}

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

if __name__ == '__main__':
    folder = Path(__file__).resolve().parents[1]/'dist'
    if not (folder/'index.html').is_file():
        raise SystemExit('Run npm run build first.')
    port = int(sys.argv[1]) if len(sys.argv)>1 else 4321
    with ThreadingHTTPServer(('127.0.0.1',port),lambda *a: Site(*a,directory=str(folder))) as server:
        print(f'http://127.0.0.1:{port}/zh/', flush=True)
        server.serve_forever()
