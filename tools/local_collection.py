"""Serve the station UI and private collection on this computer."""

import argparse
from contextlib import closing
from datetime import date
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import sqlite3
import threading
import webbrowser
from urllib.parse import urlsplit

PORT = 8790
HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
MAX_REQUEST = 8 * 1024 * 1024 + 4096
ROOT = Path(__file__).resolve().parent.parent / "dist"
EMPTY = {
    "format": "model-station-collection",
    "version": 1,
    "garage": {"format": "n-gauge-garage", "version": 1, "trains": []},
    "trades": [],
}


def default_database():
    if os.name == "nt":
        return Path(os.environ["LOCALAPPDATA"]) / "ModelStation" / "collection.sqlite3"
    data_root = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share")
    return data_root / "model-station" / "collection.sqlite3"


class Collection:
    def __init__(self, path):
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.write_lock = threading.Lock()
        with closing(self.connect()) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS collection (id INTEGER PRIMARY KEY CHECK (id = 1), "
                       "revision INTEGER NOT NULL, data TEXT NOT NULL)")
            db.execute("INSERT OR IGNORE INTO collection VALUES (1, 0, ?)", (json.dumps(EMPTY),))

    def connect(self):
        return sqlite3.connect(self.path, timeout=8)

    def read(self):
        with closing(self.connect()) as db:
            revision, data = db.execute("SELECT revision, data FROM collection WHERE id = 1").fetchone()
        return {"revision": revision, "data": json.loads(data)}

    def write(self, revision, data):
        encoded = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        if len(encoded.encode("utf-8")) > 8 * 1024 * 1024:
            raise ValueError("Collection too large")
        with self.write_lock, closing(self.connect()) as db:
            current, = db.execute("SELECT revision FROM collection WHERE id = 1").fetchone()
            if current != revision:
                return False
            self.daily_backup(db)
            with db:
                cursor = db.execute("UPDATE collection SET revision = revision + 1, data = ? "
                                    "WHERE id = 1 AND revision = ?", (encoded, revision))
                return cursor.rowcount == 1

    def daily_backup(self, db):
        folder = self.path.parent / "backups"
        folder.mkdir(exist_ok=True)
        backup = folder / f"collection-{date.today():%Y-%m-%d}.sqlite3"
        if backup.exists():
            return
        temporary = backup.with_suffix(".tmp")
        with closing(sqlite3.connect(temporary)) as target:
            db.backup(target)
        temporary.replace(backup)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, collection, **kwargs):
        self.collection = collection
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("X-Frame-Options", "DENY")
        super().end_headers()

    def json_reply(self, status, data):
        body = json.dumps(data, ensure_ascii=True).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def allowed_host(self):
        if self.headers.get("Host") in HOSTS:
            return True
        self.send_error(403)
        return False

    def do_HEAD(self):
        if self.allowed_host():
            super().do_HEAD()

    def do_GET(self):
        if not self.allowed_host():
            return
        if urlsplit(self.path).path == "/api/collection":
            try:
                self.json_reply(200, self.collection.read())
            except (sqlite3.Error, OSError, ValueError):
                self.json_reply(500, {"error": "Database unavailable"})
            return
        super().do_GET()

    def do_PUT(self):
        if not self.allowed_host():
            return
        if urlsplit(self.path).path != "/api/collection":
            self.send_error(404)
            return
        if (self.headers.get("Origin") != "http://" + self.headers["Host"] or
                self.headers.get_content_type() != "application/json"):
            self.json_reply(403, {"error": "Same-origin JSON required"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_REQUEST:
                raise ValueError("Request too large")
            payload = json.loads(self.rfile.read(size))
            data, revision = payload["data"], payload["revision"]
            garage = data["garage"]
            if (type(revision) is not int or revision < 0 or
                    data.get("format") != EMPTY["format"] or data.get("version") != 1 or
                    garage.get("format") != EMPTY["garage"]["format"] or garage.get("version") != 1 or
                    not isinstance(garage.get("trains"), list) or not isinstance(data.get("trades"), list)):
                raise ValueError("Invalid collection")
            saved = self.collection.write(revision, data)
        except (ValueError, TypeError, KeyError, AttributeError, UnicodeError):
            self.json_reply(400, {"error": "Invalid collection"})
            return
        except (sqlite3.Error, OSError):
            self.json_reply(500, {"error": "Database write failed"})
            return
        self.json_reply(200 if saved else 409, {"saved": saved})

    def list_directory(self, path):
        self.send_error(404)
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=default_database(), help="SQLite file outside the repository")
    parser.add_argument("--open", action="store_true", help="Open the local station board in the default browser")
    args = parser.parse_args()
    path = args.db.resolve()
    if path.is_relative_to(ROOT.parent):
        parser.error("Store your database outside the website repository.")
    collection = Collection(path)
    with ThreadingHTTPServer(("127.0.0.1", PORT), partial(Handler, collection=collection)) as server:
        print(f"Model Station: http://127.0.0.1:{PORT}/trades.html\nDatabase: {path}", flush=True)
        if args.open:
            webbrowser.open(f"http://127.0.0.1:{PORT}/")
        server.serve_forever()


if __name__ == "__main__":
    main()
