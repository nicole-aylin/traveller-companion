"""Local web server for the app and its test pages, with the right type for .js modules
(Windows can map .js to text/plain, which browsers refuse for modules).
Usage: python app/tools/serve.py [port] [folder]   (folder defaults to the Traveller folder)"""
import http.server, sys, functools, os
from pathlib import Path

port = int(os.environ.get('PORT') or (sys.argv[1] if len(sys.argv) > 1 else 8766))
root = sys.argv[2] if len(sys.argv) > 2 else str(Path(__file__).resolve().parents[2])

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()

http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
