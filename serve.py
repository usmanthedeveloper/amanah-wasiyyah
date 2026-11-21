"""Local development server for Amanah.

Serves this folder on http://localhost:8000 and tells the browser not to cache,
so you always see the latest version of the files after editing them.

    python serve.py
"""
import http.server
import os


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".amanah": "application/json"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    print("Amanah running at http://localhost:8000  (Ctrl+C to stop)")
    http.server.ThreadingHTTPServer(("127.0.0.1", 8000), NoCacheHandler).serve_forever()
