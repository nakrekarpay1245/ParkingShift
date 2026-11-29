"""Optional zero-dependency preview server for the standalone PARKSHIFT game."""
from argparse import ArgumentParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

GAME = Path(__file__).resolve().with_name("PARKSHIFT.html")


class GamePage(BaseHTTPRequestHandler):
    def send_game(self, body=True):
        if urlsplit(self.path).path not in ("/", "/index.html", "/PARKSHIFT.html"):
            self.send_error(404)
            return
        try:
            data = GAME.read_bytes()
        except FileNotFoundError:
            self.send_error(503, "Build PARKSHIFT.html with npm run build first")
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        if body:
            self.wfile.write(data)

    def do_GET(self):
        self.send_game()

    def do_HEAD(self):
        self.send_game(body=False)


if __name__ == "__main__":
    ap = ArgumentParser(description="PARKSHIFT yerel önizlemesi")
    ap.add_argument("--port", type=int, default=5173)
    ap.add_argument("--bind", default="127.0.0.1")
    args = ap.parse_args()
    print(f"PARKSHIFT · http://{args.bind}:{args.port}", flush=True)
    ThreadingHTTPServer((args.bind, args.port), GamePage).serve_forever()
