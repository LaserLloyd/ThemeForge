"""@@NAME@@: the server. Standard library only.

    python app.py --set-pin      choose the PIN
    python app.py                http://127.0.0.1:8000

Every request passes Handler.answer(), and everything that is not in OPEN needs a session. Keep it that way
when you add a route.
"""

from __future__ import annotations

import argparse
import getpass
import hashlib
import html
import json
import mimetypes
import socket
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from urllib.parse import unquote, urlsplit

from pinlock import PinLock, save_json

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
SLUG = "@@SLUG@@"
COOKIE = SLUG + "_session"     # a name of its own: cookies are shared by every port of one computer
MOST_BYTES = 1_000_000

# What a locked app still answers: the page without anything in it, and what draws the PIN pad.
OPEN = {("GET", "/"), ("GET", "/api/session"), ("POST", "/api/unlock"), ("GET", "/sw.js"), ("GET", "/manifest.webmanifest")}

HEADERS = {
    "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; "
                               "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
}


# ---------------------------------------------------------------- the page


def version(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]


def page_files() -> Tuple[List[str], List[str], Dict[str, str]]:
    """Stylesheets and scripts in loading order, and the theme's settings, all from forgeui.json: a new part is
    one word there and a refresh."""
    manifest = json.loads((ROOT / "forgeui.json").read_text(encoding="utf-8"))
    copy = ROOT / manifest["dest"]
    table = json.loads((copy / "files.json").read_text(encoding="utf-8"))["parts"]
    parts: List[str] = []

    def add(name: str) -> None:
        for need in table[name]["needs"]:
            add(need)
        if name not in parts:
            parts.append(name)
    for name in manifest["parts"]:
        add(name)
    folder = "/" + manifest["dest"].strip("/") + "/"
    has = lambda name, kind: (copy / "parts" / f"ui-{name}{kind}").is_file()
    styles = [folder + "ui-theme-base.css", folder + "ui-components.css",
              *(f"{folder}parts/ui-{p}.css" for p in parts if has(p, ".css")), "/web/app.css", folder + "ui-theme.css"]
    scripts = [folder + "ui-theme.js", folder + "ui-components.js",
               *(f"{folder}parts/ui-{p}.js" for p in parts if has(p, ".js")), "/web/app.js"]
    settings = {"data-" + k.replace("_", "-"): ",".join(v) if isinstance(v, list) else str(v)
                for k, v in manifest.get("settings", {}).items()}
    return styles, scripts, settings


def stamped(address: str) -> str:
    return address + "?v=" + version(ROOT / address.lstrip("/"))


def page() -> bytes:
    styles, scripts, settings = page_files()
    attrs = "".join(f' {k}="{html.escape(v, quote=True)}"' for k, v in settings.items())
    # The theme comes first and blocks, so the page is never painted in the wrong colours.
    tags = [f'<script src="{stamped(scripts[0])}"{attrs}></script>',
            *(f'<link rel="stylesheet" href="{stamped(s)}">' for s in styles),
            *(f'<script src="{stamped(s)}" defer></script>' for s in scripts[1:])]
    return (WEB / "index.html").read_text(encoding="utf-8").replace("<!-- themeforge -->", "\n".join(tags)).encode("utf-8")


def service_worker() -> bytes:
    """The offline worker with today's list of files, so nobody has to keep one by hand."""
    styles, scripts, _settings = page_files()
    files = ["/", *map(stamped, [*styles, *scripts]), "/" + json.loads((ROOT / "forgeui.json").read_text(encoding="utf-8"))["dest"] + "/icons.svg"]
    name = SLUG + "-" + hashlib.sha256((json.dumps(files) + version(WEB / "index.html")).encode()).hexdigest()[:10]
    text = (WEB / "sw.js").read_text(encoding="utf-8")
    return text.replace("'@@CACHE@@'", json.dumps(name)).replace("['@@FILES@@']", json.dumps(files)).encode("utf-8")


# ---------------------------------------------------------------- what the app keeps


class Items:
    """The example's data: one JSON file with a version number, so a later version can read an old file.
    rev counts the changes: a page that has not seen the latest one is told so, and never writes over it."""

    def __init__(self, path: Path):
        self.path, self.turn = path, threading.Lock()
        self.items: List[dict] = []
        self.rev = 0
        if path.exists():
            data = json.loads(path.read_text(encoding="utf-8"))
            if data["version"] != 1:
                raise SystemExit(f"{path} was written by a newer version of this app")
            self.items, self.rev = data["items"], data.get("rev", 0)

    def now(self) -> dict:
        with self.turn:
            return {"items": self.items, "rev": self.rev}

    def replace(self, wanted: object, rev: object) -> dict:
        if not isinstance(wanted, list) or len(wanted) > 1000:
            raise ValueError("items must be a list of at most 1000")
        clean = []
        for item in wanted:
            if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not isinstance(item.get("text"), str):
                raise ValueError("an item has an id and a text")
            clean.append({"id": item["id"][:64], "text": item["text"][:500], "done": item.get("done") is True})
        with self.turn:
            if rev != self.rev:
                raise Refused(409, "something else changed the list; load it and try again")
            save_json(self.path, {"version": 1, "rev": self.rev + 1, "items": clean})
            self.items, self.rev = clean, self.rev + 1
            return {"items": clean, "rev": self.rev}


# ---------------------------------------------------------------- the server


def in_address(host: str) -> str:
    return f"[{host}]" if ":" in host and not host.startswith("[") else host


class App(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, address: Tuple[str, int], data: Path, allow_hosts: Optional[List[str]] = None, https: bool = False):
        self.lock = PinLock(data / "lock.json")
        self.items = Items(data / "items.json")
        self.https = https
        # A page elsewhere can point a name of its own at this computer. Only these names are answered.
        self.hosts = {"127.0.0.1", "localhost", "[::1]", *(in_address(h.lower()) for h in [address[0], *(allow_hosts or [])])}
        if address[0] not in ("127.0.0.1", "::1", "localhost") and not self.lock.is_set:
            raise SystemExit("choose a PIN first (python app.py --set-pin): without one the app stays on this computer")
        if ":" in address[0]:
            self.address_family = socket.AF_INET6
        super().__init__(address, Handler)


class Refused(Exception):
    def __init__(self, status: int, message: str, headers: Optional[Dict[str, str]] = None):
        super().__init__(message)
        self.status, self.headers = status, headers or {}


class Handler(BaseHTTPRequestHandler):
    server: App
    protocol_version = "HTTP/1.1"
    timeout = 30

    def do_GET(self) -> None:
        self.answer("GET")

    def do_HEAD(self) -> None:
        self.answer("GET")

    def do_POST(self) -> None:
        self.answer("POST")

    def do_PUT(self) -> None:
        self.answer("PUT")

    def answer(self, method: str) -> None:
        self.read = False
        try:
            path = unquote(urlsplit(self.path).path)
            self.known_host()
            if method != "GET":
                self.from_here()
            if not self.is_open(method, path) and not self.allowed():
                # The length too: the PIN may be another one since this page was loaded.
                return self.send(401, {"error": "locked", "pin": True, "length": self.server.lock.length})
            self.route(method, path)
        except Refused as no:
            self.send(no.status, {"error": str(no)}, headers=no.headers)
        except ValueError as no:
            self.send(400, {"error": str(no)})
        except ConnectionError:
            self.close_connection = True
        except Exception:                          # the details go to the log, not to the page
            self.log_error("%s", __import__("traceback").format_exc())
            self.send(500, {"error": "something went wrong"})

    # ---- who may

    def is_open(self, method: str, path: str) -> bool:
        return (method, path) in OPEN or (method == "GET" and path.startswith("/web/"))

    def token(self) -> str:
        # By hand: the standard library's reader stops at the first cookie it finds odd, and another app on
        # this computer may have set it.
        for piece in "; ".join(self.headers.get_all("Cookie") or []).split(";"):
            name, _is, value = piece.strip().partition("=")
            if name == COOKIE:
                return value
        return ""

    def allowed(self) -> bool:
        return not self.server.lock.is_set or self.server.lock.valid(self.token())

    def known_host(self) -> None:
        name = (self.headers.get("Host") or "").lower()
        if (name.rsplit(":", 1)[0] if not name.endswith("]") else name) not in self.server.hosts:
            raise Refused(421, "this address is not known here; start the app with --allow-host")

    def from_here(self) -> None:
        """A change has to come from this app's own page."""
        origin = self.headers.get("Origin")
        if origin and urlsplit(origin).netloc.lower() != (self.headers.get("Host") or "").lower():
            raise Refused(403, "this came from another site")
        if self.headers.get("Sec-Fetch-Site", "same-origin") not in ("same-origin", "none"):
            raise Refused(403, "this came from another site")
        if (self.headers.get("Content-Type") or "").split(";")[0].strip().lower() != "application/json":
            raise Refused(415, "send JSON")

    # ---- what there is

    def route(self, method: str, path: str) -> None:
        lock = self.server.lock
        if (method, path) == ("GET", "/"):
            self.send(200, page(), "text/html; charset=utf-8")
        elif (method, path) == ("GET", "/sw.js"):
            self.send(200, service_worker(), "text/javascript; charset=utf-8")
        elif (method, path) == ("GET", "/manifest.webmanifest"):
            self.send(200, (WEB / "manifest.webmanifest").read_bytes(), "application/manifest+json")
        elif method == "GET" and path.startswith("/web/"):
            self.file(path)
        elif (method, path) == ("GET", "/api/session"):
            self.send(200, {"open": self.allowed(), "pin": lock.is_set, "length": lock.length})
        elif (method, path) == ("POST", "/api/unlock"):
            self.unlock(self.body())
        elif (method, path) == ("POST", "/api/lock"):
            self.body()
            lock.close(self.token())
            self.send(200, {"ok": True}, headers={"Set-Cookie": self.cookie("", 0)})
        elif (method, path) == ("GET", "/api/items"):
            self.send(200, self.server.items.now())
        elif (method, path) == ("PUT", "/api/items"):
            body = self.body()
            self.send(200, self.server.items.replace(body.get("items"), body.get("rev")))
        else:
            raise Refused(404, "nothing here")

    def unlock(self, body: dict) -> None:
        answer = self.server.lock.unlock(str(body.get("pin") or ""), body.get("remember") is True)
        if answer.ok:
            self.send(200, {"ok": True}, headers={"Set-Cookie": self.cookie(answer.token, answer.seconds if body.get("remember") is True else None)})
        elif answer.retry_after:
            raise Refused(429, "too many tries", {"Retry-After": str(answer.retry_after)})
        else:
            # The length as well: the PIN may be another one since the page was loaded.
            self.send(401, {"error": "wrong PIN", "length": self.server.lock.length})

    def cookie(self, value: str, seconds: Optional[int]) -> str:
        age = "" if seconds is None else f"; Max-Age={seconds}"
        return f"{COOKIE}={value}; Path=/; HttpOnly; SameSite=Strict{age}{'; Secure' if self.server.https else ''}"

    def file(self, path: str) -> None:
        target = (ROOT / path.lstrip("/")).resolve()
        if WEB not in target.parents or not target.is_file():
            raise Refused(404, "nothing here")
        kind = {".js": "text/javascript", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json"}.get(
            target.suffix) or mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if kind.startswith("text/"):
            kind += "; charset=utf-8"
        # An address with ?v= names these very contents; any other is asked about each time.
        lasting = urlsplit(self.path).query == "v=" + version(target)
        self.send(200, target.read_bytes(), kind, {"Cache-Control": "max-age=31536000, immutable" if lasting else "no-cache"})

    # ---- in and out

    def body(self) -> dict:
        if self.headers.get("Transfer-Encoding"):
            raise Refused(411, "say how long it is")
        told = self.headers.get_all("Content-Length") or ["0"]
        if len(told) > 1 or not (told[0].isascii() and told[0].isdigit()):
            raise ValueError("one length, in digits")
        length = int(told[0])
        if length > MOST_BYTES:
            raise Refused(413, "too much")
        data = json.loads(self.rfile.read(length) or b"{}")
        self.read = True
        if not isinstance(data, dict):
            raise ValueError("send an object")
        return data

    def send(self, status: int, data: "dict | bytes", kind: str = "application/json", headers: Optional[Dict[str, str]] = None) -> None:
        raw = data if isinstance(data, bytes) else json.dumps(data).encode("utf-8")
        announced = self.headers.get("Transfer-Encoding") or (self.headers.get_all("Content-Length") or ["0"]) != ["0"]
        if announced and not self.read:
            self.close_connection = True           # what was not read would be taken for the next request
        self.send_response(status)
        for name, value in {**HEADERS, "Cache-Control": "no-store", **(headers or {}), "Content-Type": kind, "Content-Length": str(len(raw)),
                            **({"Connection": "close"} if self.close_connection else {})}.items():
            self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(raw)

    def log_message(self, text: str, *args: object) -> None:
        sys.stderr.write(f"{self.log_date_time_string()} {text % args}\n")


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--host", default="127.0.0.1", help="the address to listen on (default: only this computer)")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--allow-host", action="append", metavar="NAME", help="a name or address people reach the app by; repeat for more")
    parser.add_argument("--https", action="store_true", help="the app is behind HTTPS: send the cookie over HTTPS only")
    parser.add_argument("--data", type=Path, default=ROOT / "data", help="where the app keeps its files")
    parser.add_argument("--set-pin", action="store_true", help="choose a new PIN and stop; everybody has to come in again")
    args = parser.parse_args(argv)
    if args.set_pin:
        pin = getpass.getpass("New PIN (4 to 32 digits): ")
        if pin != getpass.getpass("Once more: "):
            print("They differ; nothing changed.", file=sys.stderr)
            return 1
        try:
            PinLock(args.data / "lock.json").set_pin(pin)
        except ValueError as no:
            print(no, file=sys.stderr)
            return 1
        print("The PIN is set. It holds at once, also where the app is running.")
        return 0
    server = App((args.host, args.port), args.data, args.allow_host, args.https)
    print(f"http://{in_address(args.host)}:{args.port}" + ("" if server.lock.is_set else "   (no PIN yet: python app.py --set-pin)"))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
