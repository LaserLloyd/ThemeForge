"""The lock, the data and the page. python -m unittest discover -s tests"""

import http.client
import json
import re
import socket
import sys
import tempfile
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import app  # noqa: E402
import pinlock  # noqa: E402

pinlock.SCRYPT = {"n": 2 ** 10, "r": 8, "p": 1}     # quick here; the real one is slow on purpose


class Lock(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.now = 1000.0
        self.path = Path(self.folder.name) / "lock.json"
        self.lock = pinlock.PinLock(self.path, clock=lambda: self.now)
        self.lock.set_pin("4821")

    def test_sessions(self):
        token = self.lock.unlock("4821").token
        self.assertTrue(self.lock.valid(token))
        self.assertFalse(self.lock.valid(token + "x") or self.lock.valid("") or self.lock.valid(None))
        self.assertTrue(pinlock.PinLock(self.path, clock=lambda: self.now).valid(token), "a restart keeps it")
        self.now += pinlock.SHORT + 1
        self.assertFalse(self.lock.valid(token), "it ends")
        token = self.lock.unlock("4821").token
        self.lock.set_pin("9999")
        self.assertFalse(self.lock.valid(token), "a new PIN ends every session")

    def test_nothing_secret_is_kept(self):
        token = self.lock.unlock("4821").token
        text = self.path.read_text(encoding="utf-8")
        self.assertNotIn(token, text)
        self.assertNotIn('"4821"', text)

    def test_guessing_gets_slower(self):
        waits = []
        for _ in range(8):
            waits.append(self.lock.unlock("0000").retry_after)
            self.now += waits[-1]
        self.assertEqual(waits, [0, 0, 0, 0, 30, 60, 120, 240])
        self.lock.unlock("0000")
        self.assertFalse(self.lock.unlock("4821").ok, "the right one has to wait too")
        self.assertGreater(pinlock.PinLock(self.path, clock=lambda: self.now).unlock("4821").retry_after, 0, "a restart does not help")
        self.now += pinlock.LONGEST_WAIT
        self.assertTrue(self.lock.unlock("4821").ok)

    def test_a_pin_chosen_elsewhere_holds_at_once(self):
        token = self.lock.unlock("4821").token
        pinlock.PinLock(self.path, clock=lambda: self.now).set_pin("77777")
        self.assertFalse(self.lock.valid(token), "everybody has to come in again")
        self.assertEqual(self.lock.length, 5)
        self.assertFalse(self.lock.unlock("4821").ok)
        self.assertTrue(self.lock.unlock("77777").ok)
        self.assertFalse(pinlock.PinLock(self.path, clock=lambda: self.now).unlock("4821").ok, "the old one was not written back")
        self.path.unlink()
        self.assertTrue(self.lock.is_set, "a file that is gone does not open the app")

    def test_a_broken_file_is_not_an_open_app(self):
        self.path.write_text("{", encoding="utf-8")
        with self.assertRaises(ValueError):
            pinlock.PinLock(self.path)
        with self.assertRaises(ValueError):
            self.lock.valid("x")


class Server(unittest.TestCase):
    pin = "4821"

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        data = Path(self.folder.name)
        if self.pin:
            pinlock.PinLock(data / "lock.json").set_pin(self.pin)
        app.Handler.log_message = lambda *a: None
        self.server = app.App(("127.0.0.1", 0), data)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def ask(self, method, path, body=None, **headers):
        line = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1], timeout=10)
        self.addCleanup(line.close)
        if body is not None:
            headers.setdefault("Content_Type", "application/json")
        line.request(method, path, None if body is None else json.dumps(body), {k.replace("_", "-"): v for k, v in headers.items()})
        answer = line.getresponse()
        return answer, answer.read()

    def enter(self, **more):
        answer, _ = self.ask("POST", "/api/unlock", {"pin": self.pin, **more})
        return answer.getheader("Set-Cookie")


class Locked(Server):
    def test_nothing_without_the_pin(self):
        for method, path, body in (("GET", "/api/items", None), ("PUT", "/api/items", {"items": []}), ("POST", "/api/lock", {}),
                                   ("GET", "/anything", None), ("GET", "/data/lock.json", None)):
            self.assertEqual(self.ask(method, path, body)[0].status, 401, path)
        self.assertEqual(self.ask("GET", "/")[0].status, 200, "the page itself holds nothing")

    def test_in_and_out(self):
        self.assertEqual(self.ask("POST", "/api/unlock", {"pin": "1111"})[0].status, 401)
        cookie = self.enter()
        for word in ("HttpOnly", "SameSite=Strict", "Path=/"):
            self.assertIn(word, cookie)
        self.assertNotIn("Max-Age", cookie)
        self.assertIn("Max-Age", self.enter(remember=True))
        cookie = cookie.split(";")[0]
        self.assertEqual(self.ask("GET", "/api/items", Cookie=cookie)[0].status, 200)
        self.ask("POST", "/api/lock", {}, Cookie=cookie)
        self.assertEqual(self.ask("GET", "/api/items", Cookie=cookie)[0].status, 401, "the server forgot it, not only the page")

    def test_the_cookies_of_other_apps(self):
        cookie = self.enter().split(";")[0]
        for others in ('odd[name]=1; ', 'a="b; c=d; ', "json={x,y}; ", "; ;=; "):
            self.assertEqual(self.ask("GET", "/api/items", Cookie=others + cookie)[0].status, 200, others)

    def test_one_answer_to_one_request(self):
        """What a request says it brings, and nobody read, is not taken for the next request."""
        inner = b"GET /api/session HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n"
        size = str(len(inner)).encode()
        for head in (b"GET / HTTP/1.1\r\nContent-Length: " + size, b"GET / HTTP/1.1\r\nTransfer-Encoding: chunked",
                     b"POST /api/unlock HTTP/1.1\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked",
                     b"POST /api/unlock HTTP/1.1\r\nContent-Type: application/json\r\nContent-Length: 2\r\nContent-Length: " + size,
                     b"POST /api/unlock HTTP/1.1\r\nContent-Type: application/json\r\nContent-Length: +5",
                     b"POST /api/nothing HTTP/1.1\r\nContent-Type: application/json\r\nContent-Length: " + size):
            with socket.create_connection(self.server.server_address[:2], 10) as line:
                line.sendall(head + b"\r\nHost: 127.0.0.1\r\n\r\n" + inner)
                got = b""
                try:
                    while True:
                        more = line.recv(65536)
                        if not more:
                            break
                        got += more
                except ConnectionResetError:
                    pass          # closed with something unread: the answer came before
            self.assertLessEqual(got.count(b"HTTP/1.1 "), 1, head)

    def test_too_many_tries(self):
        for _ in range(pinlock.FREE_TRIES):
            answer, _body = self.ask("POST", "/api/unlock", {"pin": "0000"})
        self.assertEqual(answer.status, 429)
        self.assertGreater(int(answer.getheader("Retry-After")), 0)

    def test_only_from_its_own_page(self):
        cookie = self.enter().split(";")[0]
        self.assertEqual(self.ask("PUT", "/api/items", {"items": []}, Cookie=cookie, Origin="http://elsewhere.test")[0].status, 403)
        self.assertEqual(self.ask("PUT", "/api/items", {"items": []}, Cookie=cookie, Content_Type="text/plain")[0].status, 415)
        self.assertEqual(self.ask("GET", "/", Host="elsewhere.test")[0].status, 421)


class Open(Server):
    pin = None

    def test_the_data(self):
        item = {"id": "a", "text": "<b>one</b>", "done": True}
        self.assertEqual(json.loads(self.ask("PUT", "/api/items", {"items": [item], "rev": 0})[1]), {"items": [item], "rev": 1})
        self.assertEqual(app.Items(self.server.items.path).items, [item])
        for bad in ({"items": "x"}, {"items": [{"id": 1}]}, []):
            self.assertEqual(self.ask("PUT", "/api/items", bad)[0].status, 400)
        for old in ({"items": [], "rev": 0}, {"items": []}):
            self.assertEqual(self.ask("PUT", "/api/items", old)[0].status, 409, "a page that missed a change does not write over it")
        self.assertEqual(json.loads(self.ask("GET", "/api/items")[1]), {"items": [item], "rev": 1})

    def test_files_stay_in_their_folder(self):
        for path in ("/web/../app.py", "/web/%2e%2e/app.py", "/web/..%2fpinlock.py", "/app.py"):
            self.assertEqual(self.ask("GET", path)[0].status, 404, path)

    def test_the_page_loads_what_it_names(self):
        for text in (self.ask("GET", "/")[1].decode(), self.ask("GET", "/sw.js")[1].decode()):
            found = re.findall(r'"(/web/[^"]+)"', text)
            self.assertGreater(len(found), 8)
            for address in found:
                self.assertEqual(self.ask("GET", address)[0].status, 200, address)
            self.assertNotIn("@@", text)

    def test_not_on_a_network_without_a_pin(self):
        with self.assertRaises(SystemExit):
            app.App(("0.0.0.0", 0), Path(self.folder.name))

    def test_the_other_kind_of_address(self):
        try:
            server = app.App(("::1", 0), Path(self.folder.name))
        except OSError:
            self.skipTest("no IPv6 here")
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        line = http.client.HTTPConnection("::1", server.server_address[1], timeout=10)
        self.addCleanup(line.close)
        line.request("GET", "/api/session")
        self.assertEqual(line.getresponse().status, 200)


if __name__ == "__main__":
    unittest.main()
