import json
import struct
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

SECRET = "test-secret"
LEASE = "lease-1"

FACES = [
    (0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7), (0, 1, 5), (0, 5, 4),
    (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7),
]  # fmt: skip


def box_stl(width, depth, height, origin=(0, 0, 0)):
    x, y, z = origin
    corners = [
        (x + a * width, y + b * depth, z + c * height)
        for c in (0, 1)
        for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))
    ]
    body = b"".join(
        struct.pack("<12fH", 0, 0, 0, *(value for i in face for value in corners[i]), 0)
        for face in FACES
    )
    return b"\0" * 80 + struct.pack("<I", len(FACES)) + body


def make_job(**changes):
    return {
        "id": "job-1",
        "lease": LEASE,
        "parts": [{"id": "part-1", "material": "body"}, {"id": "part-2", "material": "top"}],
        "combinations": [
            {
                "id": "ivory",
                "materials": {
                    "body": {"hex": "F1EBDF", "roughness": 0.62},
                    "top": {"hex": "6F5034", "roughness": 0.38},
                },
            },
            {
                "id": "coal",
                "materials": {
                    "body": {"hex": "2B2B2D", "roughness": 0.62},
                    "top": {"hex": "2B2B2D", "roughness": 0.62},
                },
            },
        ],
        "views": {},
        "done": [],
        "model": True,
        "model_done": False,
    } | changes


class FakeMedusa:
    def __init__(self):
        self.jobs = []
        self.files = {"part-1": box_stl(40, 20, 30), "part-2": box_stl(10, 10, 20, (15, 5, 30))}
        self.photos = {}
        self.models = {}
        self.completed = []
        self.failed = []
        self.heartbeats = 0
        self.lease_lost = False
        self.break_next = 0
        self.refuse = {}
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def reply(self, status, body=b""):
                self.send_response(status)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def handle_any(self):
                body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                if self.headers.get("Authorization") != f"Bearer {SECRET}":
                    return self.reply(401)
                if outer.break_next:
                    outer.break_next -= 1
                    return self.reply(503)
                path = self.path.strip("/").split("/")
                if path == ["render", "jobs", "claim"]:
                    if not outer.jobs:
                        return self.reply(204)
                    return self.reply(200, json.dumps(outer.jobs.pop(0)).encode())
                if self.headers.get("X-Render-Lease") != LEASE or outer.lease_lost:
                    return self.reply(409)
                if path[3] in outer.refuse:
                    return self.reply(outer.refuse[path[3]])
                match path[3:]:
                    case ["parts", part]:
                        return self.reply(200, outer.files[part])
                    case ["photos", combination, view]:
                        outer.photos[f"{combination}/{view}"] = body
                    case ["model"]:
                        outer.models[path[2]] = body
                    case ["heartbeat"]:
                        outer.heartbeats += 1
                    case ["complete"]:
                        outer.completed.append(json.loads(body))
                    case ["fail"]:
                        outer.failed.append(json.loads(body))
                    case _:
                        return self.reply(404)
                return self.reply(204)

            do_GET = do_POST = do_PUT = handle_any

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, args=(0.01,), daemon=True).start()


@pytest.fixture
def medusa():
    fake = FakeMedusa()
    yield fake
    fake.server.shutdown()
    fake.server.server_close()
