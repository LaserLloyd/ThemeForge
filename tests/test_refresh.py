"""python -m forgeui refresh and scripts/themeforge/check.py, on small repositories made here."""

import contextlib
import datetime
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from forgeui import refresh, vendor  # noqa: E402

spec = importlib.util.spec_from_file_location("themeforge_check", ROOT / "project" / "check.py")
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)

HAVE_GIT = (ROOT / ".git").exists() and subprocess.run(
    ["git", "-C", str(ROOT), "cat-file", "-e", "HEAD:project/parts.json"], capture_output=True).returncode == 0


@unittest.skipUnless(HAVE_GIT, "needs a git checkout of ThemeForge with project/ committed")
class Refresh(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.tmp.cleanup)
        self.app = Path(self.tmp.name) / "app"
        self.app.mkdir()
        self.git("init", "--quiet", "-b", "dev")
        for key, value in (("user.name", "t"), ("user.email", "t@example.invalid"), ("commit.gpgsign", "false"),
                           ("core.autocrlf", "false")):
            self.git("config", key, value)
        self.write("README.md", "# App\n\nText.\n\n## License\n\nMIT\n")
        self.manifest()
        self.commit()
        self.origin = refresh.Origin(ROOT, "HEAD")

    def git(self, *args):
        return subprocess.run(["git", "-C", str(self.app), *args], check=True, capture_output=True, text=True).stdout

    def write(self, rel, text):
        path = self.app / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")

    def manifest(self, **changes):
        data = {"dest": "web/ui-theme", "version": "2", "adapters": [], "parts": [],
                "files": ["ui-theme.js", "ui-theme.css"], "settings": {"themes": ["glacier"], "default": "glacier"}}
        data.update(changes)
        self.write("forgeui.json", json.dumps({k: v for k, v in data.items() if v is not None}, indent=2))

    def commit(self, message="work"):
        self.git("add", "--all")
        self.git("commit", "--quiet", "-m", message)
        return self.git("rev-parse", "HEAD").strip()

    def run_it(self, **options):
        return refresh.refresh(self.app, self.origin, **options)

    def stopped(self, words, **options):
        before = self.git("rev-parse", "dev"), self.git("status", "--porcelain")
        report = self.run_it(**options)
        self.assertEqual((report["state"], words in report["why"]), ("stopped", True), report)
        self.assertEqual((self.git("rev-parse", "dev"), self.git("status", "--porcelain")), before, "left as it was")
        self.assertEqual(len(self.git("worktree", "list").splitlines()), 1, "no worktree is left behind")

    # ---- the ordinary way

    def test_first_run_then_nothing_to_do_then_back(self):
        start = self.git("rev-parse", "HEAD").strip()
        report = self.run_it()
        self.assertEqual(report["state"], "updated", report)
        self.assertEqual(self.git("rev-list", "--count", start + "..HEAD").strip(), "1", "one commit")
        self.assertEqual(self.git("status", "--porcelain"), "")
        self.assertEqual(check.problems(self.app), [])
        self.assertTrue((self.app / "web/ui-theme/parts/core.md").is_file())
        self.assertFalse((self.app / "web/ui-theme/parts/windows.md").exists(), "only the parts asked for")
        self.assertFalse((self.app / "web/ui-theme/ui-components.js").exists(), "only the files asked for")
        self.assertEqual(json.loads((self.app / "web/ui-theme/app.json").read_text())["settings"]["default"], "glacier")
        # The copy describes itself: the same head from app.json as from forgeui.json, parts included.
        import forgeui
        self.assertEqual(forgeui.head_html_from_manifest(self.app / "web/ui-theme/app.json"),
                         forgeui.head_html_from_manifest(self.app / "forgeui.json"))
        readme = (self.app / "README.md").read_text(encoding="utf-8")
        self.assertLess(readme.index("docs/UI.md"), readme.index("## License"))
        self.assertEqual(self.run_it()["state"], "current")
        self.git("revert", "--no-edit", "HEAD")
        self.assertEqual(self.git("diff", start, "HEAD"), "", "one revert undoes all of it")
        self.assertEqual(self.run_it()["state"], "updated", "and it can be done again")

    def test_a_part_brings_what_it_needs_and_can_be_taken_out(self):
        self.manifest(parts=["windows"])
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        parts = self.app / "web/ui-theme/parts"
        self.assertTrue((parts / "ui-layers.js").is_file() and (parts / "ui-windows.css").is_file())
        self.assertIn("parts/windows.md", (self.app / "docs/UI.md").read_text(encoding="utf-8"))
        self.manifest(parts=[])
        self.assertEqual(len(check.problems(self.app)), 0)
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertFalse((parts / "ui-windows.css").exists())

    def test_hand_written_half_and_own_files_stay(self):
        self.write("docs/UI.md", "# App\n\nMine.\n")
        self.commit()
        self.run_it()
        self.write("docs/UI.md", (self.app / "docs/UI.md").read_text(encoding="utf-8").replace("Mine.", "Still mine."))
        self.manifest(parts=["viewer"])
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        page = (self.app / "docs/UI.md").read_text(encoding="utf-8")
        self.assertTrue("Still mine." in page and "viewer.md" in page and page.count("themeforge:start") == 1)

    def test_another_branch_checked_out(self):
        self.git("checkout", "--quiet", "-b", "feature")
        self.write("half.txt", "not committed")
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertIn("Refresh the shared parts", self.git("log", "-1", "--format=%s", "dev"))
        self.assertFalse((self.app / "forgeui.lock.json").exists(), "the branch in use is left alone")

    def test_branch_checked_out_elsewhere_names_the_way_out(self):
        self.git("checkout", "--quiet", "-b", "work")
        self.git("worktree", "add", "--quiet", str(Path(self.tmp.name) / "other"), "dev")
        report = self.run_it()
        self.assertEqual(report["state"], "stopped")
        self.assertIn("--branch", report["why"])

    def test_check_writes_nothing(self):
        before = self.git("rev-parse", "dev")
        report = self.run_it(check=True)
        self.assertEqual((report["state"], "forgeui.lock.json" in report["changed"]), ("would-update", True))
        self.assertEqual(self.git("rev-parse", "dev"), before)

    def test_project_parts_only(self):
        self.write("forgeui.json", json.dumps({"project": ["check"]}))
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertEqual(check.problems(self.app), [])
        self.assertFalse((self.app / "VERSION").exists())

    def test_the_name_in_the_manifest_is_used(self):
        self.manifest(name="Robin's Notes")
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertIn("Robin's Notes", (self.app / "docs/UI.md").read_text(encoding="utf-8").split("\n")[0])
        self.manifest(name="a\nb")
        self.assertRaises(vendor.VendorError, vendor.load_manifest, self.app / "forgeui.json")

    def test_the_version_asked_for_is_raised(self):
        self.manifest(version="1.0")
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertEqual(json.loads((self.app / "forgeui.json").read_text())["version"],
                         ".".join(self.origin.version.split(".")[:2]))

    # ---- taking over a copy that has no lock

    def test_adopt(self):
        for name in ("ui-theme.js", "ui-theme.css", "VERSION"):
            self.write("web/ui-theme/" + name, self.origin.source.files[name].decode("utf-8"))
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")

    def test_adopt_refuses_an_edited_copy(self):
        self.write("web/ui-theme/ui-theme.js", "// mine")
        self.write("web/ui-theme/VERSION", self.origin.source.files["VERSION"].decode("utf-8"))
        self.commit()
        self.stopped("edited by hand: web/ui-theme/ui-theme.js")

    # ---- leaving a repository as it was

    def test_uncommitted_changes(self):
        self.write("new.txt", "x")
        self.stopped("uncommitted")

    def test_edited_copy(self):
        self.run_it()
        self.write("web/ui-theme/ui-theme.css", "/* mine */")
        self.assertIn("was edited here", " ".join(check.problems(self.app)))
        self.commit()
        self.stopped("edited by hand: web/ui-theme/ui-theme.css")
        self.assertEqual(self.run_it(force=True)["state"], "updated")

    def test_a_failing_test(self):
        self.manifest(test=["python -c \"import sys; print('the page broke'); sys.exit(1)\""])
        self.commit()
        self.stopped("the page broke")

    def test_an_older_source(self):
        self.run_it()
        lock = json.loads((self.app / "forgeui.lock.json").read_text())
        lock.update(date="2999-01-01T00:00:00+00:00", version="9.0.0")
        self.write("forgeui.lock.json", json.dumps(lock))
        self.commit()
        self.stopped("newer")

    def test_a_release_number_with_other_contents(self):
        self.run_it()
        lock = json.loads((self.app / "forgeui.lock.json").read_text())
        lock.update(kind="release", hash="000000000000")
        self.write("forgeui.lock.json", json.dumps(lock))
        self.commit()
        self.stopped("other contents under that number")

    def test_a_name_that_is_gone(self):
        self.origin.source.files["changes.json"] = json.dumps(
            {"99.0.0": {"removed": {"--old-name": "--new-name"}}}).encode()
        self.write("web/app.css", "a { color: var(--old-name); }\nb { color: var(--old-name-2); }")
        self.commit()
        self.stopped("web/app.css:1 uses --old-name, now --new-name")

    def test_hold(self):
        self.manifest(hold={"reason": "exam week", "until": "2027-02-01"})
        self.commit()
        self.assertEqual(self.run_it(today=datetime.date(2027, 1, 31))["state"], "held")
        self.assertEqual(self.run_it(today=datetime.date(2027, 2, 1))["state"], "updated")

    def test_an_unknown_part(self):
        self.manifest(parts=["teleport"])
        self.commit()
        self.stopped("unknown part")

    def test_a_lock_that_points_outside(self):
        self.run_it()
        lock = json.loads((self.app / "forgeui.lock.json").read_text())
        lock["files"]["../../victim"] = "0"
        self.write("forgeui.lock.json", json.dumps(lock))
        self.commit()
        self.stopped("inside its folder")

    # ---- the guards of the older tools

    def test_vendor_and_update_stop_at_a_lock(self):
        self.run_it()
        said = []
        self.assertEqual(vendor.run(self.app / "forgeui.json", out=said.append), 2)
        self.assertIn("forgeui refresh", said[0])
        done = subprocess.run([sys.executable, str(ROOT / "tools/update.py"), "--dest", str(self.app / "web/ui-theme")],
                              capture_output=True, text=True)
        self.assertEqual((done.returncode, "forgeui refresh" in done.stderr), (2, True))

    # ---- the check an app runs

    def test_check(self):
        self.write("own/extra.css", "a{}")
        self.manifest(extra_files={"adapters/app-extra.css": "own/extra.css"})
        self.commit()
        self.run_it()
        self.assertEqual(check.problems(self.app), [])
        self.write("own/extra.css", "b{}")
        self.assertIn("--overlays", check.problems(self.app)[0])
        subprocess.run([sys.executable, "scripts/themeforge/check.py", "--overlays"], cwd=self.app, check=True,
                       capture_output=True)
        self.write("web/ui-theme/mine.js", "1")
        (self.app / "web/ui-theme/ui-theme.js").unlink()
        self.write("README.md", "# App\n")
        found = "\n".join(check.problems(self.app))
        for words in ("mine.js is not a ThemeForge file", "ui-theme.js is missing", "README.md: the part between"):
            self.assertIn(words, found)
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertIn("unreleased", " ".join(check.problems(self.app, release=True)))

    def test_windows_line_ends_are_no_edit(self):
        self.run_it()
        for rel in ("web/ui-theme/ui-theme.css", "docs/UI.md", "README.md"):
            path = self.app / rel
            path.write_bytes(path.read_bytes().replace(b"\n", b"\r\n"))
        self.assertEqual(check.problems(self.app), [])


if __name__ == "__main__":
    unittest.main()
