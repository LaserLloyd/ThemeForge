"""python -m forgeui new: the app runs its own tests, takes a part, and is updated without losing its own work."""

import contextlib
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from forgeui import bundle_version, head_html_from_manifest, new, refresh, vendor  # noqa: E402


def git(folder, *args):
    return subprocess.run(["git", "-C", str(folder), *args], check=True, capture_output=True, text=True, encoding="utf-8").stdout


class New(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.work = Path(folder.name)
        self.said = []

    def make(self, name="My app", **more):
        folder = self.work / "my-app"
        self.assertEqual(new.run(str(folder), name, out=self.said.append, **more), 0, self.said)
        return folder

    @staticmethod
    def stamp(kit, table):
        """What tools/sync_theme.py build writes last: the hash of every file, and of them all."""
        data = json.loads(table.read_text(encoding="utf-8"))
        bundle = {rel: (table.parent / rel).read_bytes() for rel in data["files"]}
        data["hash"] = vendor.bundle_hash(bundle)
        (table.parent / "VERSION").write_bytes(f"ThemeForge {data['version']} {data['hash']}\n".encode())
        data["files"] = {rel: hashlib.sha256((table.parent / rel).read_bytes().replace(b"\r\n", b"\n")).hexdigest() for rel in bundle}
        table.write_bytes((json.dumps(data, indent=2) + "\n").encode())

    def test_it_runs_its_own_tests(self):
        app = self.make('Tom & Jo\'s <list>')
        done = subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", "tests"], cwd=app, capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("<title>Tom &amp; Jo's &lt;list&gt;</title>", (app / "web" / "index.html").read_text(encoding="utf-8"))
        self.assertEqual(json.loads((app / "web" / "manifest.webmanifest").read_text(encoding="utf-8"))["name"], "Tom & Jo's <list>")
        for path in app.rglob("*"):
            if path.is_file() and "ui-theme" not in path.parts and "__pycache__" not in path.parts:
                for word in ("@@NAME@@", "@@SLUG@@", "@@KIT@@"):
                    self.assertNotIn(word, path.read_text(encoding="utf-8"), path.name)

    def test_the_head_is_what_forgeui_writes(self):
        """The starter builds its own tags, so that it runs without this package: the same files in the same order."""
        app = self.make()
        ours = head_html_from_manifest(app / "forgeui.json", prefix="/web/ui-theme")
        theirs = subprocess.run([sys.executable, "-c", "import app, sys; sys.stdout.buffer.write(app.page())"], cwd=app, capture_output=True, check=True).stdout.decode()
        tags = lambda text: [line for line in text.splitlines() if "ui-theme/" in line]  # noqa: E731
        self.assertEqual(sorted(tags(theirs)), sorted(tags(ours)))
        files = lambda text, ending: [line for line in tags(text) if ending in line]  # noqa: E731
        for ending in (".js", ".css"):
            self.assertEqual(files(theirs, ending), files(ours, ending))

    def test_a_word_of_its_own(self):
        self.assertEqual(new.slug_of("My app", "x"), "my-app")
        self.assertEqual(new.slug_of("家計簿", "Kakeibo"), "kakeibo")
        self.assertNotEqual(new.slug_of("家計簿", "家"), new.slug_of("日記", "家"))

    def test_git_that_knows_nobody_leaves_nothing_behind(self):
        from unittest import mock
        real = subprocess.run
        nobody = lambda args, **more: subprocess.CompletedProcess(args, 128, b"", b"") if args[:2] == ["git", "var"] else real(args, **more)  # noqa: E731
        with mock.patch.object(new.subprocess, "run", nobody), contextlib.redirect_stderr(io.StringIO()) as said:
            self.assertEqual(new.run(str(self.work / "my-app"), "My app", git=True, out=self.said.append), 2)
        self.assertIn("user.name", said.getvalue())
        self.assertFalse((self.work / "my-app").exists())

    def test_only_into_an_empty_folder(self):
        (self.work / "my-app").mkdir()
        (self.work / "my-app" / "mine.txt").write_text("mine", encoding="utf-8")
        for name in ("My app", 'a"b', "x" * 61):
            with contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(new.run(str(self.work / ("my-app" if name == "My app" else "other")), name, out=self.said.append), 2)
        self.assertEqual([p.name for p in self.work.rglob("*")], ["my-app", "mine.txt"])

    def test_with_git_then_a_part_then_an_update(self):
        kit = self.work / "kit"      # a ThemeForge of its own, so that an update can be made
        kit.mkdir()
        for name in ("ui-theme", "project"):
            shutil.copytree(ROOT / name, kit / name)
        commit = lambda folder, text: (git(folder, "add", "--all"), git(folder, "commit", "--quiet", "-m", text))  # noqa: E731
        git(kit, "init", "--quiet")
        for key, value in (("user.name", "t"), ("user.email", "t@example.test")):
            git(kit, "config", key, value)
        commit(kit, "one")
        who = {"GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@example.test", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@example.test"}
        before = {k: os.environ.get(k) for k in who}
        os.environ.update(who)
        self.addCleanup(lambda: [os.environ.pop(k) if v is None else os.environ.__setitem__(k, v) for k, v in before.items()])

        app = self.make(git=True, checkout=kit)
        self.assertEqual(git(app, "branch", "--show-current").strip(), "dev")
        self.assertEqual(git(app, "status", "--porcelain"), "")
        self.assertEqual(json.loads((app / "forgeui.lock.json").read_text(encoding="utf-8"))["version"], bundle_version())
        update = lambda **more: refresh.run([str(app)], checkout=kit, out=self.said.append, **more)  # noqa: E731

        manifest = app / "forgeui.json"
        manifest.write_text(manifest.read_text(encoding="utf-8").replace('"live"]', '"live", "frames"]'), encoding="utf-8")
        own = app / "web" / "app.css"
        own.write_text(own.read_text(encoding="utf-8") + "/* mine */\n", encoding="utf-8")
        commit(app, "the frame editor, and a style")
        self.assertEqual(update(), 0, self.said)
        self.assertTrue((app / "web" / "ui-theme" / "parts" / "ui-frames.js").is_file())
        self.assertIn("frames", (app / "docs" / "UI.md").read_text(encoding="utf-8"))

        # The kit moves on; what the app wrote stays.
        part = kit / "ui-theme" / "parts" / "ui-frames.js"
        table = kit / "ui-theme" / "files.json"
        text = part.read_text(encoding="utf-8") + "/* newer */\n"
        part.write_bytes(text.encode())
        self.stamp(kit, table)
        commit(kit, "two")
        self.assertEqual(update(), 0, self.said)
        self.assertIn("/* newer */", (app / "web" / "ui-theme" / "parts" / "ui-frames.js").read_text(encoding="utf-8"))
        self.assertIn("/* mine */", own.read_text(encoding="utf-8"))

        # A copy edited by hand is not overwritten.
        copy = app / "web" / "ui-theme" / "ui-components.css"
        copy.write_text(copy.read_text(encoding="utf-8") + "/* by hand */\n", encoding="utf-8")
        commit(app, "an edit in the wrong place")
        part.write_bytes((text + "/* newest */\n").encode())
        self.stamp(kit, table)
        commit(kit, "three")
        head = git(app, "rev-parse", "HEAD")
        self.assertEqual(update(), 1)
        self.assertIn("ui-components.css", self.said[-1])
        self.assertEqual(git(app, "rev-parse", "HEAD"), head)
        self.assertIn("/* by hand */", copy.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
