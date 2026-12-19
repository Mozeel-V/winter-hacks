"""Local-only in-memory development server. NEVER deploy or expose this server."""

from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlsplit, parse_qs
from _common import ROOT, write
from warmnet.repositories.memory import MemoryRepository
from warmnet.repositories.snapshots import MemorySnapshots
from warmnet.services.demo import seed
from warmnet.services.operations import Operations
from warmnet.auth import Principal
from warmnet.api import handle

r = MemoryRepository()
s = MemorySnapshots(r)
seed(r, s, volunteer_id="local-coordinator", operator_id="local-coordinator")
ops = Operations(r, s)
principal = Principal(
    "local-coordinator", frozenset({"COORDINATOR", "VOLUNTEER", "OPERATOR"})
)


class H(BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "http://localhost:5173")
        self.send_header(
            "Access-Control-Allow-Headers", "Authorization,Content-Type,Idempotency-Key"
        )
        self.send_header("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def run(self):
        u = urlsplit(self.path)
        size = int(self.headers.get("Content-Length", 0))
        if size > 32768:
            self.send_error(413)
            return
        e = {
            "rawPath": u.path,
            "requestContext": {"http": {"method": self.command}},
            "headers": dict(self.headers),
            "queryStringParameters": {k: v[-1] for k, v in parse_qs(u.query).items()},
            "body": self.rfile.read(size).decode() if size else None,
        }
        out = handle(e, ops, principal)
        self.send_response(out["statusCode"])
        for k, v in out["headers"].items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(out["body"].encode())

    do_GET = do_POST = do_PUT = run


if __name__ == "__main__":
    write(
        ROOT / "frontend/public/runtime-config.json",
        {
            "apiUrl": "http://127.0.0.1:8000/v1",
            "region": "local",
            "issuer": "",
            "clientId": "",
            "domain": "",
            "localDemo": True,
        },
    )
    print(
        "Local demo only at 127.0.0.1:8000. Data resets on restart. Run frontend at http://localhost:5173.",
        flush=True,
    )
    ThreadingHTTPServer(("127.0.0.1", 8000), H).serve_forever()
