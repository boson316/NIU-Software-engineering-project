import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from database import ROOT, initialize_database
from matches import MATCHES, get_matches, save_match
from rosters import ROSTERS_PATH, ROSTER_POST_PATHS, get_rosters, post_roster


ASSETS = {
    "/": ("volleyball.html", "text/html"),
    "/volleyball.html": ("volleyball.html", "text/html"),
    "/volleyball.css": ("volleyball.css", "text/css"),
    "/volleyball.js": ("volleyball.js", "text/javascript"),
    "/volleyball-setup.js": ("volleyball-setup.js", "text/javascript"),
    "/volleyball-scoring.js": ("volleyball-scoring.js", "text/javascript"),
    "/volleyball-court.js": ("volleyball-court.js", "text/javascript"),
    "/volleyball-records.js": ("volleyball-records.js", "text/javascript"),
}


class VolleyballHandler(BaseHTTPRequestHandler):
    def send_content(self, status, mime, body):
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, status, data):
        self.send_content(status, "application/json", json.dumps(data).encode("utf-8"))

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == MATCHES or path.startswith(MATCHES + "/"):
            get_matches(self, path)
            return
        if path == ROSTERS_PATH:
            get_rosters(self)
            return

        asset = ASSETS.get(path)
        if asset is None:
            self.send_error(404)
            return
        filename, mime = asset
        self.send_content(200, mime, (ROOT / filename).read_bytes())

    def do_POST(self):
        path = urlsplit(self.path).path
        if path != MATCHES and path not in ROSTER_POST_PATHS:
            self.send_error(404)
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"error": "Expected application/json"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= (1048576 if path == MATCHES else 8192):
                raise ValueError
            draft = json.loads(self.rfile.read(length))
        except (ValueError, RecursionError):
            self.send_json(400, {"error": "Invalid JSON body"})
            return

        if not isinstance(draft, dict):
            self.send_json(400, {"error": "Expected a JSON object"})
            return
        if path == MATCHES:
            save_match(self, draft)
        else:
            post_roster(self, path, draft)


if __name__ == "__main__":
    initialize_database()
    with ThreadingHTTPServer(("127.0.0.1", 8000), VolleyballHandler) as server:
        print("http://127.0.0.1:8000", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
