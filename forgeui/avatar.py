"""Turn one picture into a character that talks: opens the maker on a page of your own computer.

    python -m forgeui avatar robin.png                      mark the face, try it, save robin.json
    MINIMAX_API_KEY=... python -m forgeui avatar robin.png  ... and let MiniMax find the face and draw better parts
    python -m forgeui avatar robin.png --find               only ask where the face is, print the answer, no page

Without a key nothing leaves this computer. With one, the picture goes to the service when you press a button, and
the page says how many pictures it will ask for and about what they cost before it sends anything.

look() and edit() are plain functions without other packages, so a server can copy them: docs/AVATARS.md.
"""

from __future__ import annotations

import argparse
import base64
import http.client
import http.server
import json
import mimetypes
import os
import re
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path
from typing import Any, Dict, List, Optional

from . import head_html, static_dir, vendor

BASE = "https://api.minimax.io/v1"
LOOK_MODEL = "MiniMax-M3"
EDIT_MODEL = "MiniMax-H3-Image"
PRICE = 0.043  # dollars for one picture of size 1K made from another, paid by use (December 2026)
MOST = 24 * 1024 * 1024
KINDS = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}


class ServiceError(Exception):
    """kind: key, money, plan, refused, busy, input or service."""

    def __init__(self, kind: str, message: str):
        super().__init__(message)
        self.kind = kind


# The service's own code, or else the HTTP status, and what a person can do about it.
SAID = {
    1004: ("key", "the key was not accepted"),
    2049: ("key", "the key was not accepted"),
    1008: ("money", "the account has no money left"),
    2053: ("money", "the account has no credit left"),
    2056: ("plan", "the plan's limit is used up for now"),
    2067: ("plan", "the plan's limit is used up, and paying by use is switched off"),
    2068: ("plan", "the plan does not include this model. Nothing was drawn and nothing else was tried"),
    1026: ("refused", "the service turned the picture or the text down"),
    1027: ("refused", "the service turned its own drawing down"),
    1002: ("busy", "too many requests: wait a minute"),
    400: ("input", "the service did not understand the request"),
    401: ("key", "the key was not accepted"),
    402: ("money", "the account or the plan does not cover this"),
    403: ("key", "the key may not do this"),
    404: ("service", "the service does not know this model or address"),
    413: ("input", "the picture is too large"),
    422: ("refused", "the service turned the picture or the text down"),
    429: ("busy", "too many requests, or the plan's limit is used up"),
}


def explain(status: int, body: Any) -> ServiceError:
    error = body.get("error") if isinstance(body, dict) else None
    base = body.get("base_resp") if isinstance(body, dict) else None
    text = str((error or {}).get("message") or "") if isinstance(error, dict) else str(error or "")
    found = re.search(r"\((\d{4})\)\s*$", text)
    code = int(found.group(1)) if found else (error or {}).get("code") if isinstance(error, dict) else None
    if isinstance(base, dict) and base.get("status_code"):
        code, text = base["status_code"], text or str(base.get("status_msg") or "")
    try:
        code = int(code)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        code = 0
    kind, said = SAID.get(code) or SAID.get(status) or ("service", f"the service failed ({status})")
    return ServiceError(kind, said + (f" ({code})" if code else ""))


class _Stay(urllib.request.HTTPRedirectHandler):
    """A redirect would carry the key to another address."""

    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None


def post(path: str, data: Dict[str, Any], key: str, base: str = BASE, timeout: float = 60) -> Dict[str, Any]:
    """One request, once. It is never sent again by itself: a drawing may have been paid for even if no answer came."""
    parts = urllib.parse.urlsplit(base)
    if parts.scheme != "https" and parts.hostname not in ("127.0.0.1", "localhost", "::1"):
        raise ServiceError("input", "the address of the service must start with https")
    request = urllib.request.Request(base.rstrip("/") + path, json.dumps(data).encode("utf-8"), method="POST",
                                     headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    try:
        with urllib.request.build_opener(_Stay).open(request, timeout=timeout) as answer:
            status, raw = answer.status, answer.read(80 * 1024 * 1024)
    except urllib.error.HTTPError as exc:
        status, raw = exc.code, exc.read(1024 * 1024)
    except ValueError:  # its text would hold the key
        raise ServiceError("key", "the request could not be made: look at the key and the address") from None
    except (urllib.error.URLError, http.client.HTTPException, OSError) as exc:
        reason = getattr(exc, "reason", exc)
        if isinstance(reason, TimeoutError):  # it was reached and is still at work, or lost: which, nobody can tell
            raise ServiceError("service", f"the service did not answer within {round(timeout)} seconds. "
                               "What was asked for may have been paid for all the same, and is not asked for again by itself") from None
        raise ServiceError("service", f"the service could not be reached: {reason}") from None
    try:
        body = json.loads(raw)
    except ValueError:
        body = None
    if status >= 300 or not isinstance(body, dict):
        raise explain(status, body)
    if isinstance(body.get("base_resp"), dict) and body["base_resp"].get("status_code"):
        raise explain(status, body)
    return body


def look(picture: str, prompt: str, key: str, model: str = LOOK_MODEL, base: str = BASE) -> str:
    """What a vision model says about a picture (a data: address). An OpenAI-style chat request, so other services fit."""
    data: Dict[str, Any] = {"model": model, "messages": [{"role": "user", "content": [
        {"type": "text", "text": prompt}, {"type": "image_url", "image_url": {"url": picture}}]}]}
    if model == "MiniMax-M3":
        data["thinking"] = {"type": "disabled"}
    body = post("/chat/completions", data, key, base, 120)
    try:
        text = body["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        text = None
    if not isinstance(text, str) or not text.strip():
        raise ServiceError("service", "the service gave no answer about the picture")
    return text


def edit(pictures: List[str], prompt: str, key: str, aspect: str = "1:1", area: str = "1K", model: str = EDIT_MODEL,
         base: str = BASE) -> str:
    """A picture drawn from others (data: addresses in, one out). It can take minutes."""
    body = post("/images/edits", {"model": model, "prompt": prompt, "images": [{"image_url": p} for p in pictures], "n": 1,
                                  "aspect_ratio": aspect, "area": area, "output_format": "png",
                                  "response_format": "b64_json"}, key, base, 900)
    items = body.get("data")
    item = items[0] if isinstance(items, list) and items and isinstance(items[0], dict) else {}
    if item.get("error"):
        raise explain(200, item)
    raw = item.get("b64_json")
    if not isinstance(raw, str) or not raw:
        raise ServiceError("service", "the service sent no picture")
    try:
        start = base64.b64decode(raw[:64])
    except ValueError:
        raise ServiceError("service", "the service sent something that is not a picture") from None
    kind = "image/png" if start.startswith(b"\x89PNG") else "image/jpeg" if start.startswith(b"\xff\xd8") else \
        "image/webp" if start[8:12] == b"WEBP" else ""
    if not kind:
        raise ServiceError("service", "the service sent something that is not a picture")
    return f"data:{kind};base64,{raw}"


PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>A character that talks</title>
@@HEAD@@
<link rel="stylesheet" href="/page.css">
<script src="/page.js" defer></script></head>
<body><main class="page"><h1 class="ui-heading">A character that talks</h1><div id="maker"></div></main></body></html>
"""
CSS = ".page { box-sizing: border-box; max-width: 960px; margin: 0 auto; padding: 24px 16px; display: grid; gap: 16px; }\n"
SCRIPT = """(async () => {
  const token = location.hash.slice(1), UI = window.UIComponents, headers = { 'Content-Type': 'application/json', 'X-Token': token };
  const ask = async (path, data, signal) => { const r = await fetch(path, { method: 'POST', headers, body: JSON.stringify(data), signal }), a = await r.json().catch(() => ({})); if (!r.ok) throw new Error(a.error || 'the page lost its program: start it again'); return a; };
  const s = await ask('/settings', {}).catch((e) => { document.getElementById('maker').textContent = e.message; }); if (!s) return;
  UI.maker(document.getElementById('maker'), {
    picture: s.picture, name: s.name, price: s.price, plan: true, provider: s.provider, words: { use: 'Save ' + s.out },
    look: s.key ? async ({ picture, prompt, signal }) => (await ask('/look', { picture, prompt }, signal)).text : null,
    edit: s.key ? async ({ pictures, prompt, aspect, area, signal }) => (await ask('/edit', { pictures, prompt, aspect, area }, signal)).picture : null,
    onAccept: async ({ rig }) => { try { await ask('/save', { rig }); UI.toast('Saved as ' + s.out, { kind: 'success' }); } catch (e) { UI.toast(e.message, { kind: 'danger' }); } }
  });
})();
"""


def data_url(path: Path) -> str:
    kind = KINDS.get(path.suffix.lower())
    if not kind:
        raise vendor.VendorError("the picture must be a PNG, JPEG or WebP file")
    raw = path.read_bytes()
    if not raw or len(raw) > MOST:
        raise vendor.VendorError(f"the picture must have between 1 byte and {MOST // 1024 // 1024} MB")
    return f"data:{kind};base64,{base64.b64encode(raw).decode('ascii')}"


def free(out: Path) -> Path:
    """The file may be new, or a character from before; anything else is not ours to replace."""
    if out.exists():
        try:
            ours = json.loads(out.read_text(encoding="utf-8")).get("format") == "forge-rig"
        except (OSError, ValueError, AttributeError):
            ours = False
        if not ours:
            raise vendor.VendorError(f"{out} is there already and is not a character: name another file with --out")
    return out


class Server(http.server.ThreadingHTTPServer):
    """Only for this computer, and only for the page it opened: a loopback address, a token, and its own name as host."""

    daemon_threads = True

    def __init__(self, picture: Path, out: Path, key: str = "", base: str = BASE, look_model: str = LOOK_MODEL,
                 edit_model: str = EDIT_MODEL, port: int = 0):
        self.picture, self.out, self.key, self.base = data_url(picture), free(out), key, base
        self.look_model, self.edit_model, self.token, self.stem = look_model, edit_model, secrets.token_urlsafe(24), picture.stem
        super().__init__(("127.0.0.1", port), Handler)

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_address[1]}/#{self.token}"


class Handler(http.server.BaseHTTPRequestHandler):
    server: Server
    server_version, sys_version = "ThemeForge", ""

    def log_message(self, *args: Any) -> None:
        pass

    def send(self, status: int, body: bytes, kind: str = "application/json") -> None:
        self.send_response(status)
        for name, value in (("Content-Type", kind), ("Content-Length", str(len(body))), ("Cache-Control", "no-store"),
                            ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"),
                            ("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; style-src 'self' "
                             "'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")):
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def answer(self, status: int, data: Any) -> None:
        self.send(status, json.dumps(data).encode("utf-8"))

    def ours(self) -> bool:
        # Another web page can point a name of its own at this address; it cannot change what the browser calls us.
        if self.headers.get("Host") == f"127.0.0.1:{self.server.server_address[1]}":
            return True
        self.answer(403, {"error": "not for you"})
        return False

    def do_GET(self) -> None:
        if not self.ours():
            return
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        fixed = {"/": (PAGE.replace("@@HEAD@@", head_html(prefix="/theme", parts=["maker"])), "text/html; charset=utf-8"),
                 "/page.js": (SCRIPT, "text/javascript; charset=utf-8"), "/page.css": (CSS, "text/css; charset=utf-8")}.get(path)
        if fixed:
            return self.send(200, fixed[0].encode("utf-8"), fixed[1])
        root = static_dir().resolve()
        file = (root / path[len("/theme/"):]).resolve() if path.startswith("/theme/") else None
        if file is None or root not in file.parents or not file.is_file():
            return self.answer(404, {"error": "not here"})
        kind = {".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml"}.get(
            file.suffix, mimetypes.guess_type(file.name)[0] or "application/octet-stream")
        self.send(200, file.read_bytes(), kind)

    def do_POST(self) -> None:
        if not self.ours():
            return
        if not secrets.compare_digest(self.headers.get("X-Token", "").encode("utf-8", "replace"), self.server.token.encode("ascii")):
            return self.answer(403, {"error": "this page is from an earlier run: open the address the program printed"})
        try:
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= 2 * MOST:
                return self.answer(413, {"error": "that is too large"})
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError("not an object")
            self.answer(200, self.act(data))
        except ServiceError as exc:
            self.answer(502, {"error": str(exc), "kind": exc.kind})
        except (ValueError, KeyError, TypeError) as exc:
            self.answer(400, {"error": f"the request could not be read: {exc}"})
        except OSError as exc:
            self.answer(500, {"error": str(exc)})

    def act(self, data: Dict[str, Any]) -> Dict[str, Any]:
        s = self.server
        if self.path == "/settings":
            return {"picture": s.picture, "name": s.stem, "out": s.out.name, "key": bool(s.key), "price": PRICE,
                    "provider": urllib.parse.urlsplit(s.base).hostname}
        if self.path == "/save":
            if not isinstance(data.get("rig"), dict) or data["rig"].get("format") != "forge-rig":
                raise ValueError("that is not a character")
            spare = s.out.with_name(s.out.name + ".tmp")
            spare.write_text(json.dumps(data["rig"], ensure_ascii=False), encoding="utf-8")
            os.replace(spare, s.out)
            print(f"wrote {s.out}", flush=True)
            return {"saved": s.out.name}
        if self.path in ("/look", "/edit") and not s.key:
            raise ServiceError("key", "there is no key: set MINIMAX_API_KEY and start again")
        if self.path == "/look":
            return {"text": look(str(data["picture"]), str(data["prompt"]), s.key, s.look_model, s.base)}
        if self.path == "/edit":
            return {"picture": edit([str(p) for p in data["pictures"]][:4], str(data["prompt"]), s.key,
                                    str(data.get("aspect") or "1:1"), "1K", s.edit_model, s.base)}
        raise ValueError("no such thing here")


# The same question as lookPrompt() in ui-maker.js asks, in short: for --find, to see whether a key works at all.
FIND = ('Where is the face in this picture? Answer with one JSON object and nothing else: {"head": [x, y, width, height], '
        '"eyes": {"left": [...], "right": [...]}, "mouth": {"box": [...]}}. All numbers are shares of the picture, 0 to 1.')


def build_parser(p: argparse.ArgumentParser) -> argparse.ArgumentParser:
    p.add_argument("picture", help="a PNG, JPEG or WebP file: one face, seen from the front")
    p.add_argument("--out", help="the file to write (default: the picture's name with .json)")
    p.add_argument("--find", action="store_true", help="only ask where the face is, and print it: tries the key, costs next to nothing")
    p.add_argument("--no-open", action="store_true", help="print the address and leave the browser alone")
    p.add_argument("--port", type=int, default=0)
    p.add_argument("--look-model", default=LOOK_MODEL)
    p.add_argument("--edit-model", default=EDIT_MODEL)
    p.add_argument("--base", default=BASE, help="another address that speaks the same requests")
    return p


def run(args: argparse.Namespace) -> int:
    picture, key = Path(args.picture), os.environ.get("MINIMAX_API_KEY", "").strip()
    out = Path(args.out) if args.out else picture.with_suffix(".json")
    if not all("!" <= c <= "~" for c in key):
        raise vendor.VendorError("the key in MINIMAX_API_KEY holds a space, a line break or a letter that no key has")
    if args.find:
        if not key:
            raise vendor.VendorError("--find needs a key in MINIMAX_API_KEY")
        try:
            print(look(data_url(picture), FIND, key, args.look_model, args.base))
        except ServiceError as exc:
            raise vendor.VendorError(str(exc)) from None
        return 0
    with Server(picture, out, key, args.base, args.look_model, args.edit_model, args.port) as server:
        print(f"open {server.url}\n" + ("with your MiniMax key: finding a face and drawing parts are on" if key else
              "no MINIMAX_API_KEY: everything stays on this computer") + "\nCtrl+C ends it", flush=True)
        if not args.no_open:
            webbrowser.open(server.url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print()
    return 0


if __name__ == "__main__":
    sys.exit(run(build_parser(argparse.ArgumentParser(description=__doc__)).parse_args()))
