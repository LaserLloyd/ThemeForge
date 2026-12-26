"""python -m forgeui avatar: the requests it sends, what it makes of refusals, and who may talk to its page.
A stub stands in for the service, so no test spends anything."""

import base64
import http.client
import http.server
import json
import sys
import tempfile
import threading
import unittest
import unittest.mock
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from forgeui import avatar  # noqa: E402

PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
URL = "data:image/png;base64," + base64.b64encode(PNG).decode()


class Stub(http.server.BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.seen.append((self.path, self.headers.get("Authorization"), body))
        status, data = self.server.reply
        self.send_response(status)
        if status == 307:
            self.send_header("Location", "/elsewhere")
        self.end_headers()
        self.wfile.write(data if isinstance(data, bytes) else json.dumps(data).encode())


class Avatar(unittest.TestCase):
    def start(self, server):
        threading.Thread(target=server.serve_forever, kwargs={"poll_interval": .01}, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return server

    def setUp(self):
        self.stub = self.start(http.server.ThreadingHTTPServer(("127.0.0.1", 0), Stub))
        self.stub.seen, self.stub.reply = [], (200, {})
        self.base = f"http://127.0.0.1:{self.stub.server_address[1]}/v1"

    def test_look_sends_the_picture_and_returns_the_text(self):
        self.stub.reply = (200, {"choices": [{"message": {"content": '{"mouth": 1}'}}]})
        self.assertEqual(avatar.look(URL, "where?", "k", base=self.base), '{"mouth": 1}')
        path, key, body = self.stub.seen[0]
        self.assertEqual((path, key, body["thinking"]), ("/v1/chat/completions", "Bearer k", {"type": "disabled"}))
        self.assertEqual(body["messages"][0]["content"][1]["image_url"]["url"], URL)

    def test_edit_asks_for_one_small_picture(self):
        self.stub.reply = (200, {"data": [{"b64_json": base64.b64encode(PNG).decode()}]})
        self.assertEqual(avatar.edit([URL], "draw", "k", "3:2", base=self.base), URL)
        path, _, body = self.stub.seen[0]
        self.assertEqual((path, body["n"], body["area"], body["aspect_ratio"], body["images"]),
                         ("/v1/images/edits", 1, "1K", "3:2", [{"image_url": URL}]))

    def test_every_refusal_has_a_kind_and_is_asked_once(self):
        for reply, kind in (((402, {"error": {"message": "your plan does not support this model (2068)"}}), "plan"),
                            ((402, {"error": {"message": "balance (1008)"}}), "money"), ((401, b"<html>"), "key"),
                            ((422, {"error": {"message": "no (1026)"}}), "refused"), ((429, {}), "busy"), ((500, b""), "service"),
                            ((200, {"data": [{"error": {"code": 1027, "message": "no"}}]}), "refused"),
                            ((200, {"base_resp": {"status_code": 1004, "status_msg": "no"}}), "key"),
                            ((200, {"data": []}), "service"), ((200, {"data": [{"b64_json": "aGVsbG8="}]}), "service"),
                            ((200, b"not json"), "service"), ((307, {}), "service")):
            with self.subTest(reply=reply):
                self.stub.seen.clear()
                self.stub.reply = reply
                with self.assertRaises(avatar.ServiceError) as got:
                    avatar.edit([URL], "draw", "secret-key", base=self.base)
                self.assertEqual((got.exception.kind, len(self.stub.seen)), (kind, 1))
                self.assertNotIn("secret-key", str(got.exception))

    def test_a_key_never_goes_over_plain_http(self):
        with self.assertRaises(avatar.ServiceError):
            avatar.look(URL, "x", "k", base="http://example.com/v1")

    def test_a_broken_key_is_not_repeated(self):
        with self.assertRaises(avatar.ServiceError) as got:
            avatar.look(URL, "x", "sk-one\ntwo", base=self.base)
        self.assertNotIn("sk-one", str(got.exception))

    def test_no_answer_in_time_says_so(self):
        for late in (TimeoutError("timed out"), urllib.error.URLError(TimeoutError("timed out"))):
            with unittest.mock.patch.object(avatar.urllib.request.OpenerDirector, "open", side_effect=late):
                with self.assertRaises(avatar.ServiceError) as got:
                    avatar.post("/images/edits", {}, "k", self.base, 900)
            self.assertEqual(got.exception.kind, "service")
            self.assertIn("did not answer within 900 seconds", str(got.exception))
            self.assertIn("may have been paid", str(got.exception))
        with unittest.mock.patch.object(avatar.urllib.request.OpenerDirector, "open", side_effect=ConnectionRefusedError(111, "refused")):
            with self.assertRaises(avatar.ServiceError) as got:
                avatar.post("/images/edits", {}, "k", self.base)
        self.assertIn("could not be reached", str(got.exception))

    def test_a_broken_answer(self):
        broken = http.client.IncompleteRead(b"half")
        with unittest.mock.patch.object(avatar.urllib.request.OpenerDirector, "open", side_effect=broken):
            with self.assertRaises(avatar.ServiceError):
                avatar.look(URL, "x", "k", base=self.base)

    def test_another_file_is_not_replaced(self):
        with tempfile.TemporaryDirectory() as folder:
            other = Path(folder) / "package.json"
            other.write_text('{"name": "app"}', encoding="utf-8")
            with self.assertRaises(avatar.vendor.VendorError):
                avatar.free(other)
            other.write_text('{"format": "forge-rig"}', encoding="utf-8")
            self.assertEqual(avatar.free(other), other)

    def ask(self, server, path, data=None, token=None, host=None):
        root = server.url.split("#")[0].rstrip("/")
        headers = {"X-Token": server.token if token is None else token, **({"Host": host} if host else {})}
        request = urllib.request.Request(root + path, None if data is None else json.dumps(data).encode(), headers)
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request, timeout=10) as answer:
                return answer.status, answer.read()
        except urllib.error.HTTPError as exc:
            with exc:
                return exc.code, exc.read()

    def test_the_page(self):
        with tempfile.TemporaryDirectory() as folder:
            picture = Path(folder) / "robin.png"
            picture.write_bytes(PNG)
            server = self.start(avatar.Server(picture, Path(folder) / "robin.json", "k", self.base))
            for path in ("/", "/page.js", "/page.css", "/theme/ui-components.js", "/theme/parts/ui-maker.js", "/theme/parts/ui-maker.css"):
                self.assertEqual(self.ask(server, path)[0], 200, path)
            page = self.ask(server, "/")[1].decode()
            for part in ("ui-components.js", "ui-components.css", "parts/ui-stage.js", "parts/ui-maker.js", "parts/ui-maker.css"):
                self.assertIn("/theme/" + part, page)
            for path in ("/theme/../forgeui/avatar.py", "/theme/%2e%2e/README.md", "/robin.png", "/theme/"):
                self.assertEqual(self.ask(server, path)[0], 404, path)
            self.assertEqual(self.ask(server, "/", host="evil.example")[0], 403)
            self.assertEqual(self.ask(server, "/settings", {}, token="wrong")[0], 403)
            status, body = self.ask(server, "/settings", {})
            self.assertEqual((status, json.loads(body)["picture"], json.loads(body)["key"]), (200, URL, True))
            self.assertNotIn(server.token.encode(), self.ask(server, "/")[1])
            self.stub.reply = (200, {"choices": [{"message": {"content": "{}"}}]})
            self.assertEqual(json.loads(self.ask(server, "/look", {"picture": URL, "prompt": "x"})[1]), {"text": "{}"})
            self.stub.reply = (402, {"error": {"message": "no (2068)"}})
            status, body = self.ask(server, "/edit", {"pictures": [URL], "prompt": "x"})
            self.assertEqual((status, json.loads(body)["kind"]), (502, "plan"))
            self.assertEqual(self.ask(server, "/save", {"rig": {"format": "other"}})[0], 400)
            self.assertEqual(self.ask(server, "/save", {"rig": {"format": "forge-rig", "name": "R\u00f3b"}})[0], 200)
            self.assertEqual(json.loads((Path(folder) / "robin.json").read_text(encoding="utf-8"))["name"], "R\u00f3b")

    def test_only_pictures(self):
        with tempfile.TemporaryDirectory() as folder:
            for name, raw in (("a.txt", b"x"), ("a.png", b"")):
                (Path(folder) / name).write_bytes(raw)
                with self.assertRaises(avatar.vendor.VendorError):
                    avatar.data_url(Path(folder) / name)


if __name__ == "__main__":
    unittest.main()
