#!/usr/bin/env python3
"""Two whole pages in a real browser, with real mouse and keyboard input:

    python tests/run_pages_in_browser.py [--browser PATH]

1. specimen/kit.html and face.html at three widths: nothing sticks out, no two controls lie on each other, no text is cut.
   Then the frame editor by mouse: pull a side, move, copy with Ctrl, a point by double-click, an option off.
2. A new app from `python -m forgeui new`: the PIN pad, the list, the menu, a reload, the server gone, locked again.
3. Every template of `python -m forgeui new --template`: each screen at three widths, then used on a desk and on a phone.

Any script error or anything its Content-Security-Policy refuses fails it. Standard library only.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]
from forgeui import avatar, new  # noqa: E402
from run_browser_tests import PipeBrowser, QuietHandler, find_browser  # noqa: E402

WATCH = """window.__bad = [];
addEventListener('error', (e) => __bad.push('error: ' + (e.message || (e.target && (e.target.src || e.target.href)))), true);
addEventListener('unhandledrejection', (e) => __bad.push('promise: ' + (e.reason && e.reason.stack || e.reason)));
document.addEventListener('securitypolicyviolation', (e) => __bad.push('policy: ' + e.violatedDirective + ' ' + e.blockedURI + ' ' + e.sample));"""

LAYOUT = r"""(() => {
  const out = [], name = (n) => n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + '.' + [...n.classList].join('.') + ' "' + (n.getAttribute('aria-label') || n.textContent || '').trim().slice(0, 24) + '"';
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) out.push('the page is ' + wide + ' px too wide');
  const shown = (n) => n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && n.getBoundingClientRect().width > 0;
  // Where a scrolling or cutting box leaves the element visible.
  const seen = (n) => { let r = n.getBoundingClientRect(), b = [r.left, r.top, r.right, r.bottom];
    for (let p = n.parentElement; p; p = p.parentElement) { if (getComputedStyle(p).overflowX !== 'visible') { r = p.getBoundingClientRect(); b = [Math.max(b[0], r.left), Math.max(b[1], r.top), Math.min(b[2], r.right), Math.min(b[3], r.bottom)]; } }
    return b; };
  const controls = [...document.querySelectorAll('button, input, select, textarea, a[href], [role="separator"]')].filter((n) => shown(n) && !n.closest('svg'));
  const boxes = controls.map(seen);
  controls.forEach((n, i) => {
    const a = boxes[i];
    if (a[2] > innerWidth + 1 || a[0] < -1) out.push(name(n) + ' sticks out of the page');
    for (let j = i + 1; j < controls.length; j++) {
      const m = controls[j], b = boxes[j];
      if (n.contains(m) || m.contains(n) || n.closest('label') && n.closest('label') === m.closest('label')) continue;
      const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
      if (w > 2 && h > 2) out.push(name(n) + ' lies on ' + name(m) + ' by ' + Math.round(w) + 'x' + Math.round(h));
    }
  });
  for (const n of document.querySelectorAll('button, th, td, h1, h2, h3, p, label, li, strong, span')) {
    const s = getComputedStyle(n);
    if (shown(n) && s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 2) out.push(name(n) + ' is cut');
  }
  for (const n of document.querySelectorAll('svg.ui-icon')) if (shown(n)) { const u = n.querySelector('use'); try { if (u && !u.getBBox().width) out.push('an empty icon ' + u.getAttribute('href')); } catch (e) { /* not drawn */ } }
  return out;
})()"""


class Page:
    def __init__(self, browser: PipeBrowser, url: str, width: int = 1200, height: int = 900):
        self.browser, self.held = browser, 0
        target = browser.call("Target.createTarget", {"url": "about:blank"})["targetId"]
        self.session = browser.call("Target.attachToTarget", {"targetId": target, "flatten": True})["sessionId"]
        self.call("Page.enable")
        self.call("Page.addScriptToEvaluateOnNewDocument", source=WATCH)
        self.size(width, height)
        self.open(url)

    def call(self, method: str, **params) -> dict:
        return self.browser.call(method, params, self.session)

    def size(self, width: int, height: int) -> None:
        self.call("Emulation.setDeviceMetricsOverride", width=width, height=height, deviceScaleFactor=1, mobile=False)

    def open(self, url: str) -> None:
        self.call("Page.navigate", url=url)
        self.until("location.href !== 'about:blank' && document.readyState === 'complete'")
        time.sleep(0.4)

    def js(self, text: str):
        answer = self.call("Runtime.evaluate", expression=text, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in answer:
            raise RuntimeError(text[:80] + ": " + json.dumps(answer["exceptionDetails"].get("exception", {}).get("description", ""))[:400])
        return answer["result"].get("value")

    def until(self, text: str, seconds: float = 10) -> bool:
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            try:
                if self.js("!!(" + text + ")"):
                    return True
            except RuntimeError:
                pass
            time.sleep(0.05)
        return False

    def mouse(self, kind: str, x: float, y: float, clicks: int = 0, button: str = "none") -> None:
        self.call("Input.dispatchMouseEvent", type=kind, x=x, y=y, button=button, clickCount=clicks, modifiers=self.held,
                  buttons=1 if button == "left" and kind != "mouseReleased" else 0)

    def click(self, at, times: int = 1, button: str = "left") -> None:
        if isinstance(at, str):
            at = self.js(f"(() => {{ const n = {at}; n.scrollIntoView({{ block: 'center' }}); const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }})()")
        self.mouse("mouseMoved", *at)
        for n in range(1, times + 1):
            self.mouse("mousePressed", *at, clicks=n, button=button)
            self.mouse("mouseReleased", *at, clicks=n, button=button)
        time.sleep(0.15)

    def drag(self, a, b, keys: int = 0) -> None:
        self.held = keys
        self.mouse("mouseMoved", *a)
        self.mouse("mousePressed", *a, clicks=1, button="left")
        for k in (0.2, 0.6, 1, 1):
            self.mouse("mouseMoved", a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, button="left")
        self.mouse("mouseReleased", *b, clicks=1, button="left")
        self.held = 0
        time.sleep(0.15)

    def write(self, text: str) -> None:
        self.call("Input.insertText", text=text)

    def press(self, key: str, code: int) -> None:
        for kind in ("keyDown", "keyUp"):
            self.call("Input.dispatchKeyEvent", type=kind, key=key, code=key, windowsVirtualKeyCode=code,
                      **({"text": {"Enter": "\r"}.get(key, key)} if key in ("Enter", " ") and kind == "keyDown" else {}))
        time.sleep(0.1)


bad = []
count = 0


def check(name: str, got, want=True) -> None:
    global count
    count += 1
    if got != want:
        bad.append(name)
        print(f"  FAIL {name}: got {json.dumps(got, ensure_ascii=False)[:1500]}, want {json.dumps(want)[:300]}")


def specimen(browser: PipeBrowser, address: str) -> None:
    page = Page(browser, address + "/specimen/kit.html?theme=glacier")
    for width in (1200, 760, 360):
        page.size(width, 900)
        time.sleep(0.5)
        check(f"kit.html, {width} px wide", page.js(LAYOUT), [])
    face = Page(browser, address + "/specimen/face.html?theme=glacier")
    for width in (1200, 760, 360):
        face.size(width, 800)
        time.sleep(0.4)
        check(f"face.html, {width} px wide", face.js(LAYOUT), [])
    face.js("document.getElementById('talk').click(); true")
    time.sleep(0.8)
    check("face.html: Talk makes it talk", face.js("[UIComponents.stage(document.getElementById('stage')).now.state, document.getElementById('talk').textContent]"), ["talking", "Stop"])
    # The microphone button, with a silent stream standing in for the microphone.
    face.js("window.__made = []; navigator.mediaDevices.getUserMedia = async () => { const s = new AudioContext().createMediaStreamDestination().stream; __made.push(s); return s; }; true")
    mic = "[UIComponents.stage(document.getElementById('stage')).now.state, (document.getElementById('mic') || {getAttribute: () => null}).getAttribute('aria-pressed'), __made.map((s) => s.getTracks()[0].readyState)]"
    face.js("document.getElementById('mic')?.click(); true")
    time.sleep(0.5)
    check("face.html: the microphone button makes it listen", face.js(mic), ["listening", "true", ["live"]])
    face.js("document.getElementById('talk').click(); true")
    time.sleep(0.5)
    check("face.html: ... and Talk lets the microphone go", face.js(mic), ["talking", "false", ["ended"]])
    check("face.html: the movement maker has the width of its box", face.js("(() => { const box = document.getElementById('moving'); box.open = true; const wide = document.getElementById('motion').clientWidth > box.clientWidth * .8; box.open = false; return wide; })()"), True)
    now = "UIComponents.stage(document.getElementById('stage')).now.state"
    face.js("document.getElementById('stream')?.click(); true")
    time.sleep(0.4)
    check("face.html: a sent text is thought about first", face.js(now), "thinking")
    time.sleep(2.2)
    check("face.html: ... and then talked while it comes in", face.js(now), "talking")
    # The list without handles: a finger that rests on a row first can drag it.
    page.js("document.getElementById('touch-order')?.scrollIntoView({ block: 'center' }); true")
    time.sleep(0.4)
    order = "[...document.querySelectorAll('#touch-order > li')].map((li) => li.dataset.id).join()"
    page.js("""(async () => { const rows = document.querySelectorAll('#touch-order > li'); if (!rows.length) return;
      const at = (n, type, y) => { const r = n.getBoundingClientRect(); rows[0].dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: r.left + 20, clientY: r.top + r.height * y })); };
      at(rows[0], 'pointerdown', .5); await new Promise((ok) => setTimeout(ok, 400));
      at(rows[2], 'pointermove', .5); at(rows[2], 'pointermove', .9); at(rows[2], 'pointerup', .9); })()""")
    time.sleep(0.8)
    check("kit.html: a row without a handle moves after a finger rests on it", page.js(order), "b,c,a")
    page.js("true")
    page.size(1200, 900)
    page.js("document.getElementById('frames').scrollIntoView({ block: 'center' })")
    time.sleep(0.4)
    ed = "UIComponents.frames(document.getElementById('frames'))"
    page.js(f"{ed}.load([{{ polygon: [[100,100],[300,100],[300,300],[100,300]] }}]); true")
    shape = lambda n=0: page.js(f"{ed}.value()[{n}].polygon.map((p) => p.map(Math.round))")  # noqa: E731
    left, top, k = page.js("(() => { const r = document.querySelector('#frames .ui-frames__shapes').getBoundingClientRect(); return [r.left, r.top, r.width / 900]; })()")
    at = lambda x, y: (left + x * k, top + y * k)  # noqa: E731

    def is_at(name: str, want: list, got=None) -> None:
        got = got or shape()
        same = len(got) == len(want) and all(abs(a - b) <= 3 for p, w in zip(got, want) for a, b in zip(p, w))
        check(name, want if same else got, want)

    page.mouse("mouseMoved", *at(300, 200))
    check("frames: over a side, the pointer says so", page.js("document.querySelector('#frames .ui-frames__shapes').style.cursor"), "ew-resize")
    page.drag(at(300, 200), at(380, 230))
    is_at("frames: a side follows the mouse, and only that side", [[100, 100], [380, 100], [380, 300], [100, 300]])
    page.drag(at(200, 200), at(260, 250))
    is_at("frames: inside moves it all", [[160, 150], [440, 150], [440, 350], [160, 350]])
    check("frames: nothing lies over a corner of the chosen frame", page.js(f"document.elementFromPoint({at(440, 350)[0]}, {at(440, 350)[1]}).closest('.ui-frames__shapes, .ui-frames > *').getAttribute('class')"), "ui-frames__shapes")
    page.drag(at(440, 350), at(500, 420))
    is_at("frames: a corner goes alone", [[160, 150], [440, 150], [500, 420], [160, 350]])
    page.js(f"{ed}.undo(); true")
    page.drag(at(300, 250), at(700, 300), keys=2)
    check("frames: Ctrl and a drag makes a second", page.js(f"{ed}.value().length"), 2)
    is_at("frames: ... and leaves the first", [[160, 150], [440, 150], [440, 350], [160, 350]])
    page.js(f"{ed}.undo(); true")
    page.click(at(300, 150), 2)
    check("frames: a double-click on a side adds a point", len(shape()), 5)
    page.click("[...document.querySelectorAll('#frames .ui-frames__bar button, #frames button')].find((b) => b.getAttribute('aria-haspopup') === 'menu')")
    check("frames: Options opens with a tick for each helper", page.js("document.querySelectorAll('.ui-menu [role=\"menuitemcheckbox\"]').length >= 6"))
    was = page.js(f"{ed}.features.snapFrames")
    page.click("document.querySelector('.ui-menu [role=\"menuitemcheckbox\"]')")
    check("frames: one press turns it off, and the list stays", [page.js(f"Object.values({ed}.features).includes(false)"), was, page.js("!!document.querySelector('.ui-menu')")], [True, True, True])
    page.press("Escape", 27)
    # Empty ground: the grey beside a narrow picture, then a key.
    page.js("document.getElementById('frames').style.setProperty('--ui-frames-fit', '300px'); document.getElementById('frames').scrollIntoView({ block: 'center' }); true")
    time.sleep(0.4)
    beside = page.js("(() => { const r = document.querySelector('#frames .ui-frames__pane').getBoundingClientRect(); document.activeElement.blur(); return [r.left + 8, r.top + 40, scrollY]; })()")
    before = page.js(f"{ed}.value().length")
    page.click(beside[:2])
    page.press("n", 78)
    check("frames: after a press on empty ground N still adds a frame, and nothing scrolls", [page.js(f"{ed}.value().length"), page.js("scrollY")], [before + 1, beside[2]])
    check("kit.html: no error", page.js("__bad"), [])


class Running:
    """An app of `forgeui new`, started on a free port; start() again after stop()."""

    def __init__(self, folder: Path, name: str, template: str | None = None):
        self.folder = folder
        if new.run(str(folder), name, out=lambda _line: None, template=template):
            raise SystemExit("forgeui new failed")
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            self.port = probe.getsockname()[1]
        self.url = f"http://127.0.0.1:{self.port}/"

    def start(self) -> None:
        self.server = subprocess.Popen([sys.executable, "app.py", "--port", str(self.port)], cwd=self.folder, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                socket.create_connection(("127.0.0.1", self.port), 0.1).close()
                return
            except OSError:
                time.sleep(0.1)

    def stop(self) -> None:
        self.server.terminate()
        self.server.wait(10)


def starter(browser: PipeBrowser, folder: Path) -> None:
    running = Running(folder / "app", "Test app")
    app, url = running.folder, running.url
    subprocess.run([sys.executable, "-c", "import pinlock; pinlock.PinLock('data/lock.json').set_pin('482193')"], cwd=app, check=True)
    running.start()
    try:
        page = Page(browser, url, 390, 800)
        check("app: it starts locked, with nothing behind the pad", [page.until("document.querySelector('.ui-lock')"), page.js("document.getElementById('app').hidden")], [True, True])
        check("app: the pad on a phone", page.js(LAYOUT), [])
        page.write("111111")
        time.sleep(1)
        check("app: a wrong PIN stays out", page.js("document.getElementById('app').hidden && !!document.querySelector('.ui-lock')"))
        page.write("482193")
        check("app: the right one opens it", page.until("!document.getElementById('app').hidden && !document.querySelector('.ui-lock')"))
        for text in ("Paint the door", "Order timber"):
            page.click("document.querySelector('#add input')")
            page.write(text)
            page.press("Enter", 13)
        check("app: two things on the list", page.until("document.querySelectorAll('#items li').length === 2"))
        check("app: the page on a phone", page.js(LAYOUT), [])
        page.click("document.getElementById('more')")
        check("app: the menu opens", page.js("!!document.querySelector('.ui-menu')"))
        page.press("Escape", 27)
        page.click("document.querySelector('#items [aria-label^=\"Remove\"]')")
        check("app: removed", page.until("document.querySelectorAll('#items li').length === 1"))
        page.click("document.querySelector('.ui-toast__action')")
        check("app: ... and back with Undo", page.until("document.querySelectorAll('#items li').length === 2"))
        page.click("document.querySelector('#items label')", button="right")
        time.sleep(0.4)
        check("app: a right click opens the row's menu, and letting go leaves it", page.js("[...document.querySelectorAll('.ui-menu [role=\"menuitem\"]')].some((n) => n.textContent.includes('Copy'))"))
        page.press("Escape", 27)
        # Another device adds something; this page has not heard of it when the next change is made.
        page.js("fetch('/api/items').then((a) => a.json()).then((now) => fetch('/api/items', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rev: now.rev, items: now.items.concat([{ id: 'far', text: 'From afar', done: false }]) }) })).then((a) => a.status)")
        page.js("document.querySelector('#items input').focus()")
        page.press(" ", 32)
        check("app: a change made elsewhere is kept beside this one", [page.until("document.querySelectorAll('#items li').length === 3"), page.js("document.querySelector('#items input').checked")], [True, True])
        check("app: ... and the keyboard stays where it was", page.js("document.activeElement === document.querySelector('#items input')"))
        page.click("document.querySelector('[data-id=\"far\"] [aria-label^=\"Remove\"]')")
        check("app: ... and it can go again", page.until("document.querySelectorAll('#items li').length === 2"))
        page.open(url)
        check("app: a reload keeps the list and the session", page.until("document.querySelectorAll('#items li').length === 2 && !document.querySelector('.ui-lock')"))
        page.js("navigator.serviceWorker.ready.then(() => true)")
        time.sleep(1)
        check("app: no error", page.js("__bad"), [])
        running.stop()
        page.open(url)
        check("app: without its server it still opens, and says so", page.until("document.querySelector('.ui-link')"))
        check("app: ... with nothing of the list kept in the browser", page.js("caches.keys().then((all) => Promise.all(all.map((n) => caches.open(n).then((c) => c.keys())))).then((all) => all.flat().filter((r) => r.url.includes('/api/')).length)"), 0)
        running.start()
        check("app: ... and goes on by itself when it is back", page.until("document.querySelectorAll('#items li').length === 2 && !document.querySelector('.ui-link')", 40))
        page.click("document.getElementById('more')")
        page.click("[...document.querySelectorAll('.ui-menu [role=\"menuitem\"]')].pop()")
        check("app: Lock locks, and the list is gone from the page", [page.until("document.querySelector('.ui-lock')"), page.js("document.querySelectorAll('#items li').length"), page.js("fetch('/api/items').then((a) => a.status)")], [True, 0, 401])
        subprocess.run([sys.executable, "-c", "import pinlock; pinlock.PinLock('data/lock.json').set_pin('1357')"], cwd=app, check=True)
        page.open(url)
        page.until("document.querySelector('.ui-lock')")
        page.write("1357")
        check("app: a PIN chosen while it runs holds at once", page.until("!document.getElementById('app').hidden && !document.querySelector('.ui-lock')"))
    finally:
        running.stop()


OPENED = "!document.getElementById('app').hidden"


def template(browser: PipeBrowser, folder: Path, name: str, use) -> None:
    """Every screen of a template at three widths, then `use(page, url)`: what one does with it, on a desk and on a phone."""
    running = Running(folder / name, "Test app", name)
    running.start()
    try:
        page = Page(browser, running.url, 1280, 800)
        page.running = running
        check(f"{name}: it opens at once", page.until(OPENED), True)
        screens = page.js("window.Shell.config.nav.map((n) => n.id)")
        for width, height in ((1280, 800), (820, 1100), (390, 844)):
            page.size(width, height)
            for screen in screens:
                page.js(f"Shell.go('{screen}')")
                page.js("document.querySelectorAll('.ui-toast').forEach((n) => UIComponents.dismissToast(n))")      # it lies over things, as it should
                time.sleep(0.7)
                check(f"{name}: {screen}, {width} px wide", [page.js(LAYOUT), page.js(f"!!document.querySelector('[data-screen={screen}]:not([hidden])')")], [[], True])
        for width in (1280, 390):
            page.size(width, 844)
            page.open(running.url + "#/")
            page.until(OPENED)
            use(page, "phone" if width == 390 else "desk")
        # The PIN from the settings screen, and the server gone: once, since every template has the same frame.
        if name == "chat":
            page.js("Shell.go('settings/safety')")
            time.sleep(0.5)
            page.click("document.querySelector('.shell-pin [name=pin]')")
            page.write("2468")
            page.press("Enter", 13)
            time.sleep(1.5)
            check("frame: a PIN set on the page holds, and this device stays in", [page.until(OPENED), page.js("fetch('/api/session').then((a) => a.json()).then((s) => s.pin && s.open)")], [True, True])
            page.js("Shell.lock()")
            check("frame: Lock locks", [page.until("document.querySelector('.ui-lock')"), page.js("fetch('/api/settings').then((a) => a.status)"), page.js("document.getElementById('app').hidden")], [True, 401, True])
            page.write("2468")
            check("frame: ... and the PIN opens it", page.until(OPENED + " && !document.querySelector('.ui-lock')"))
            page.js("navigator.serviceWorker.ready.then(() => true)")
            running.stop()
            check("frame: the server gone, the page says so", page.until("document.querySelector('.ui-link')"))
            page.open(running.url)
            check("frame: ... and still opens", page.until("document.querySelector('.shell-cover')"))
            running.start()
            check("frame: ... and goes on by itself", page.until(OPENED + " && !document.querySelector('.shell-cover')", 40))
        # Charts and tables measure themselves anew when the window changes; the browser remarks on it, and nothing is wrong.
        check(f"{name}: no error", [b for b in page.js("__bad") if "ResizeObserver loop" not in b], [])
    finally:
        running.stop()


def use_chat(page: Page, where: str) -> None:
    page.js("Shell.go('chats/new/bolt')")
    page.until("!document.getElementById('hello').hidden && document.getElementById('partner').textContent.includes('Bolt')")
    time.sleep(0.9)
    page.click("document.querySelector('#ask textarea')")
    page.write("Compare tea and coffee")
    page.click("document.querySelector('#ask .ui-composer__send')")
    check(f"chat, {where}: the reply grows, with its thinking and a table", page.until("document.querySelector('#thread .ui-think') && document.querySelector('#thread table')", 20))
    check(f"chat, {where}: ... and ends", page.until("!document.querySelector('#ask [data-ui-busy]')", 20))
    time.sleep(0.4)          # the icons of the new buttons
    check(f"chat, {where}: the page then", page.js(LAYOUT), [])
    page.click("document.querySelector('[data-ui-role=assistant] .ui-chat__foot [title*=gain]')")
    page.until("document.querySelector('#ask [data-ui-busy]')")
    page.click("document.querySelector('#ask .ui-composer__send')")
    check(f"chat, {where}: once more, and stopped", page.until("!document.querySelector('#ask [data-ui-busy]') && document.querySelector('.ui-chat__versions')"))
    page.js("UIComponents.composer.of(document.getElementById('ask')).quote('> Works after')")
    page.click("document.querySelector('#ask textarea')")
    page.write("Not sent yet")
    time.sleep(0.5)
    if where == "phone":
        page.click("document.getElementById('shell-back')")
        time.sleep(0.6)
    check(f"chat, {where}: it is in the list", page.until("[...document.querySelectorAll('#chats .ui-item')].some((n) => n.checkVisibility() && n.textContent.includes('Compare tea'))"))
    here = page.js("Shell.api('/api/chats').then((all) => all[0].id)")
    page.js("Shell.go('chats/new/olive')")
    page.until("document.getElementById('partner').textContent.includes('Olive')")
    check(f"chat, {where}: another conversation has its own box", page.until("document.querySelector('#ask textarea').value === ''"))
    page.js(f"Shell.go('chats/{here}')")
    check(f"chat, {where}: ... and the draft and the quote wait in the first", page.until("document.querySelector('#ask textarea').value === 'Not sent yet' && document.querySelector('#ask .ui-composer__quote')"))
    page.js("UIComponents.composer.of(document.getElementById('ask')).clear()")


def use_dashboard(page: Page, where: str) -> None:
    page.until("document.querySelector('#stats .ui-card')")
    before = page.js("document.getElementById('stats').textContent")
    check(f"dashboard, {where}: the numbers move by themselves", page.until("document.getElementById('stats').textContent !== " + json.dumps(before)))
    if where == "desk":
        page.click("document.querySelector('#trouble button')")
        check("dashboard: a service starts again, and the warning goes", page.until("!document.querySelector('#trouble > *') && !document.querySelector('[data-to=services] .ui-count')"))
    page.js("Shell.go('jobs')")
    time.sleep(0.6)
    page.until("document.querySelector('#jobs tbody tr:nth-child(4) td:nth-child(2)')")  # a busy machine fills the table later
    page.click("document.querySelector('#jobs tbody tr:nth-child(4) td:nth-child(2)')")
    check(f"dashboard, {where}: a row opens", page.until("document.querySelector('#jobs .job .ui-btn')"))
    rows = page.js("Shell.api('/api/jobs').then((all) => all.length)")
    page.click("document.querySelector('#jobs .job .ui-btn')")
    check(f"dashboard, {where}: a job runs again, live in the table", [page.until("document.querySelector('#jobs .ui-progress')"), page.js("Shell.api('/api/jobs').then((all) => all.length)") > rows], [True, True])
    page.js("Shell.go('log')")
    check(f"dashboard, {where}: the log follows", page.until("document.querySelectorAll('#log *').length > 60"))


def use_inbox(page: Page, where: str) -> None:
    page.until("document.querySelector('#items .line-row')")
    count = "Shell.api('/api/items').then((all) => all.filter((i) => i.place === 'done').length)"
    done, first = page.js(count), page.js("document.querySelector('#items .line-row').dataset.id")
    if where == "desk":
        page.press("j", 74)
        page.until("document.querySelector('#reader h2')")
        page.press("e", 69)
    else:
        page.click("document.querySelector('#items .ui-item')")
        check("inbox: on a phone the reader has the screen to itself", page.until("document.querySelector('#reader h2') && document.getElementById('reader').checkVisibility() && !document.getElementById('items').checkVisibility()"))
        time.sleep(0.6)
        page.click("document.querySelector('#acts .ui-btn--primary')")
    check(f"inbox, {where}: put away, and the next one opens", [page.until(f"!document.querySelector('#items [data-id=\"{first}\"]') && document.querySelector('#reader h2')"), page.js(count)], [True, done + 1])
    page.click("document.querySelector('.ui-toast__action')")
    check(f"inbox, {where}: Undo brings it back", [page.until(f"document.querySelector('#items [data-id=\"{first}\"]')"), page.js(count)], [True, done])
    page.js("Shell.go('inbox')")
    time.sleep(0.6)
    page.click("document.getElementById('find')")
    page.write("canal")
    check(f"inbox, {where}: a word that stands only in a text finds it", page.until("document.querySelectorAll('#items .line-row').length === 1"))
    page.js("Shell.api('/api/arrive', { method: 'POST' })")
    page.js("document.getElementById('find').value = ''; document.getElementById('find').dispatchEvent(new Event('input'))")
    check(f"inbox, {where}: what arrives is there at once", page.until("document.querySelector('#items .line-row').textContent.includes('One more thing')"))


def use_tool(page: Page, where: str) -> None:
    page.until("document.querySelector('#modes button')")
    page.click("document.querySelector('#modes button')")
    page.click("document.getElementById('example')")
    page.click("document.getElementById('start')")
    check(f"tool, {where}: the example comes out, with a file", page.until("document.querySelector('#out a[download=\"table.json\"]') && document.getElementById('out').textContent.includes('Rye loaf')"))
    check(f"tool, {where}: the file is there", page.js("fetch(document.querySelector('#out a[download]').href).then((a) => a.json()).then((rows) => rows.length)"), 4)
    page.click("document.querySelector('#modes button:nth-child(2)')")
    page.click("document.getElementById('example')")
    page.click("document.getElementById('start')")
    check(f"tool, {where}: a question is answered with its place", page.until("document.getElementById('out').textContent.includes('sentence 4')"))
    page.click("document.getElementById('text')")
    page.js("document.getElementById('text').value = 'When is lunch?'")
    page.click("document.getElementById('start')")
    check(f"tool, {where}: what cannot be done says why", page.until("document.getElementById('out').textContent.includes('only a question')"))
    before = page.js("Shell.api('/api/runs').then((all) => all.length)")
    page.js("Shell.go('history')")
    page.until("document.querySelector('#past .past__row')")
    time.sleep(0.5)
    page.click("document.querySelector('#past [aria-label=More]')")
    page.click("[...document.querySelectorAll('.ui-menu [role=menuitem]')].pop()")
    check(f"tool, {where}: deleted from the history", page.until(f"document.querySelectorAll('#past .past__row').length === {before - 1}"))
    page.click("[...document.querySelectorAll('.ui-toast__action')].pop()")
    check(f"tool, {where}: ... and back with Undo", page.until(f"document.querySelectorAll('#past .past__row').length === {before}"))


def use_board(page: Page, where: str) -> None:
    page.js("Shell.go('board/lark')")
    check(f"board, {where}: an address opens its row", page.until("document.querySelector('#table .detail')"))
    view = {"sort": [{"key": "price", "way": "asc"}], "filters": {"kind": {"in": ["City"]}}}
    page.js("Shell.go('board/view/' + encodeURIComponent(" + json.dumps(json.dumps(view)) + "))")
    names = "[...document.querySelectorAll('#table tbody tr[data-id]')].map((r) => r.dataset.id)"
    check(f"board, {where}: a shared view has its filter and its order", [page.until(f"{names}.length === 4"), page.js(names)], [True, ["kettle", "pebble", "heron-3", "stork-28"]])
    page.js("Shell.go('compare/lark/mole')")
    check(f"board, {where}: two beside each other, the better marked", page.until("document.querySelectorAll('#pair-rest .wins').length > 2 && document.getElementById('one').value === 'lark'"))
    time.sleep(0.5)
    page.click("document.getElementById('swap')")
    check(f"board, {where}: they change places", page.until("document.getElementById('one').value === 'mole'"))
    if where == "desk":
        file = page.running.folder / "results.csv"
        file.write_text(file.read_text(encoding="utf-8") + "Newcomer,Test,City,20,20,20,20,5,9,100,2026-12-30,New\n", encoding="utf-8")
        page.js("Shell.go('board')")
        check("board: a line saved in the file is on the open page", page.until("document.getElementById('best').textContent.includes('Newcomer')", 12))
        file.write_text(file.read_text(encoding="utf-8").rsplit("Newcomer", 1)[0], encoding="utf-8")
        page.until("!document.getElementById('best').textContent.includes('Newcomer')", 12)


def use_tasks(page: Page, where: str) -> None:
    lanes = "UIComponents.lanes.of(document.getElementById('lanes'))"
    page.until(f"document.querySelector('#lanes') && {lanes}")
    count = "Shell.api('/api/board').then((b) => b.lanes.map((l) => l.cards.length).join())"
    start = [int(n) for n in page.js(count).split(",")]
    page.click("document.getElementById('new-task')")
    page.write("Buy string")
    page.press("Enter", 13)
    page.press("Escape", 27)
    after = ",".join(map(str, [start[0] + 1, *start[1:]]))
    check(f"tasks, {where}: written, and kept", [page.until(f"{lanes}.lanes[0].cards.some((c) => c.title === 'Buy string')"), page.until(f"window.__n === '{after}' || ({count}.then((n) => {{ window.__n = n; }}), false)")], [True, True])
    page.js("UIComponents.layers.closeAll()")
    page.js(f"{lanes}.focus({lanes}.lanes[0].cards.at(-1).id)")
    page.press("Enter", 13)
    check(f"tasks, {where}: it opens", page.until("document.getElementById('task').open && document.getElementById('task-form').elements.title.value === 'Buy string'"))
    page.click("document.getElementById('task-step')")
    page.write("Ask for the thick one")
    page.press("Enter", 13)
    page.js("(() => { const s = document.getElementById('task-form').elements.lane; s.value = 'done'; s.dispatchEvent(new Event('change', { bubbles: true })); })()")
    time.sleep(0.5)
    page.js("document.getElementById('task').close()")
    done = page.js("Shell.api('/api/board').then((b) => b.lanes.at(-1).cards.find((c) => c.title === 'Buy string'))") or {}
    check(f"tasks, {where}: a step, and into the last lane: done today", [len(done.get("steps", [])), bool(done.get("done"))], [1, True])
    page.js("Shell.api('/api/tasks', { method: 'POST', body: { title: 'From elsewhere' } })")
    check(f"tasks, {where}: a task from a script is there at once", page.until(f"{lanes}.lanes[0].cards.some((c) => c.title === 'From elsewhere')"))
    page.js(f"{lanes}.remove({lanes}.lanes[0].cards.find((c) => c.title === 'From elsewhere').id); {lanes}.remove({lanes}.lanes.at(-1).cards.find((c) => c.title === 'Buy string').id)")
    page.until(f"{lanes}.lanes[0].cards.length === {start[0]}")


TEMPLATES = {"tasks": use_tasks, "chat": use_chat, "dashboard": use_dashboard, "inbox": use_inbox, "tool": use_tool, "board": use_board}


def avatar_page(browser: PipeBrowser, work: Path) -> None:
    """The page of `python -m forgeui avatar`, without a key: it opens, looks for a face and, where there is none, asks for taps."""
    server = avatar.Server(ROOT / "docs" / "images" / "specimen-slate.png", work / "face.json")
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        page = Page(browser, server.url)
        check("avatar: the page looks for a face and goes on", page.until("document.querySelector('[data-ui-phase=ready], [data-ui-phase=tap]') && true"), True)
        for width in (1200, 360):
            page.size(width, 800)
            time.sleep(0.4)
            check(f"avatar: the page, {width} px wide", page.js(LAYOUT), [])
        check("avatar: nothing went wrong on the page", page.js("window.__bad"), [])
    finally:
        server.shutdown()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--browser")
    parser.add_argument("--only", metavar="WORD", help="only this template")
    args = parser.parse_args()
    files = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=files.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(prefix="tf-pages-", ignore_cleanup_errors=True) as work:
        browser = PipeBrowser(find_browser(args.browser), work + "/profile")
        try:
            for run in (lambda: specimen(browser, f"http://127.0.0.1:{files.server_address[1]}"), lambda: avatar_page(browser, Path(work)), lambda: starter(browser, Path(work)),
                        *(functools.partial(template, browser, Path(work), name, use) for name, use in TEMPLATES.items())):
                if args.only and getattr(run, "args", ("", "", ""))[2] != args.only:
                    continue
                try:
                    run()
                except (RuntimeError, TimeoutError, KeyError, TypeError) as exc:
                    check("ran to its end", repr(exc), "")
        finally:
            browser.close()
            files.shutdown()
    print(f"whole pages: {count - len(bad)}/{count} passed")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
