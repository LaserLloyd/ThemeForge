"""A PIN for a small app, checked on the server: standard library only, no framework.

    lock = PinLock("data/lock.json")
    lock.set_pin("4821")
    answer = lock.unlock("4821", remember=True)      # .token for the cookie, or .retry_after in seconds
    lock.valid(token)                                # ask this before every page, file, call and socket
    lock.close(token)                                # lock again

What it keeps: a slow salted hash of the PIN (scrypt), hashes of the session tokens, and the count of wrong
tries. Never the PIN, never a token. The count is for the whole app, because a PIN has few possibilities and
an attacker has many addresses. People who are already in stay in while others wait.

It keeps people out of the app. It does not encrypt the files the app stores.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import tempfile
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Optional

FREE_TRIES = 5            # wrong tries before the first wait
FIRST_WAIT = 30           # seconds; doubles with each further wrong try
LONGEST_WAIT = 15 * 60
SHORT = 12 * 3600         # how long a session lasts
LONG = 30 * 24 * 3600     # ... on a device that is to be remembered
MOST_SESSIONS = 100
SCRYPT = {"n": 2 ** 15, "r": 8, "p": 1}
EMPTY = {"version": 1, "pin": None, "sessions": {}, "wrong": 0, "wait_until": 0}


@dataclass
class Answer:
    ok: bool
    token: str = ""
    seconds: int = 0       # how long the session lasts
    retry_after: int = 0   # wait this long before another try


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _slow(pin: str, salt: bytes, how: dict) -> bytes:
    return hashlib.scrypt(pin.encode("utf-8"), salt=salt, dklen=32, maxmem=128 * 1024 * 1024, **how)


class PinLock:
    def __init__(self, path: "str | os.PathLike[str]", clock: Callable[[], float] = time.time):
        self.path = Path(path)
        self.clock = clock
        self._turn = threading.RLock()
        self._data = dict(EMPTY)
        self._seen: Optional[tuple] = None
        self._fresh()

    def _stamp(self) -> Optional[tuple]:
        try:
            now = self.path.stat()
        except FileNotFoundError:
            return None
        return (now.st_mtime_ns, now.st_ino, now.st_size)

    def _fresh(self) -> None:
        """Take in what another process wrote since: a PIN chosen while the app runs holds at once.
        A file that cannot be read is an error, never an app without a PIN; one that is gone changes nothing."""
        stamp = self._stamp()
        if stamp is not None and stamp != self._seen:
            self._data = {**EMPTY, **json.loads(self.path.read_text(encoding="utf-8"))}
            self._seen = stamp

    @property
    def is_set(self) -> bool:
        with self._turn:
            self._fresh()
            return self._data["pin"] is not None

    def set_pin(self, pin: str) -> None:
        """A new PIN; everybody has to come in again."""
        if not (pin.isascii() and pin.isdigit() and 4 <= len(pin) <= 32):
            raise ValueError("a PIN has 4 to 32 digits")
        salt = secrets.token_bytes(16)
        with self._turn:
            self._fresh()
            self._data.update(pin={"salt": salt.hex(), "hash": _slow(pin, salt, SCRYPT).hex(), "length": len(pin), **SCRYPT},
                              sessions={}, wrong=0, wait_until=0)
            self._save()

    @property
    def length(self) -> int:
        """How many digits the page shows. Not a secret: people see each other type."""
        with self._turn:
            self._fresh()
            return (self._data["pin"] or {}).get("length", 0)

    def unlock(self, pin: str, remember: bool = False) -> Answer:
        with self._turn:       # one try at a time, so many at once cannot slip under the count
            self._fresh()
            now, kept = self.clock(), self._data["pin"]
            left = self._data["wait_until"] - now
            if left > 0:
                return Answer(False, retry_after=int(left) + 1)
            if kept is None:
                return Answer(False)
            how = {k: kept[k] for k in ("n", "r", "p")}
            right = hmac.compare_digest(_slow(str(pin)[:64], bytes.fromhex(kept["salt"]), how), bytes.fromhex(kept["hash"]))
            if not right:
                self._data["wrong"] += 1
                over, wait = self._data["wrong"] - FREE_TRIES, 0
                if over >= 0:
                    wait = min(LONGEST_WAIT, FIRST_WAIT * 2 ** min(over, 10))
                    self._data["wait_until"] = now + wait
                self._save()
                return Answer(False, retry_after=wait)
            seconds, token = LONG if remember else SHORT, secrets.token_urlsafe(32)
            open_now = {k: until for k, until in self._data["sessions"].items() if until > now}
            for key in sorted(open_now, key=open_now.get)[:max(0, len(open_now) - MOST_SESSIONS + 1)]:
                del open_now[key]
            open_now[_digest(token)] = now + seconds
            self._data.update(sessions=open_now, wrong=0, wait_until=0)
            self._save()
            return Answer(True, token=token, seconds=seconds)

    def valid(self, token: Optional[str]) -> bool:
        with self._turn:
            self._fresh()
            return bool(token) and self._data["sessions"].get(_digest(token), 0) > self.clock()

    def close(self, token: Optional[str]) -> None:
        with self._turn:
            self._fresh()
            if token and self._data["sessions"].pop(_digest(token), None) is not None:
                self._save()

    def close_all(self) -> None:
        with self._turn:
            self._fresh()
            self._data["sessions"] = {}
            self._save()

    def _save(self) -> None:
        save_json(self.path, self._data)
        self._seen = self._stamp()


def save_json(path: Path, data: object) -> None:
    """Whole or not at all: a crash half way leaves the old file. Only this account may read it."""
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, name = tempfile.mkstemp(dir=path.parent, prefix=path.name + ".")
    try:
        with os.fdopen(handle, "w", encoding="utf-8", newline="\n") as out:
            json.dump(data, out, indent=2, ensure_ascii=False)
            out.flush()
            os.fsync(out.fileno())
        os.replace(name, path)
    except BaseException:
        os.unlink(name)
        raise
