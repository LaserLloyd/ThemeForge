"""Tests for the repository tools. Standard library only:

    python -m unittest discover -s tests -v

They read the repository and write only to temporary folders.
"""

from __future__ import annotations

import contextlib
import hashlib
import importlib.util
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest import mock
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(name: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


sync = load("sync_theme")
contrast = load("check_contrast")
update = load("update")
lint = load("lint_colors")


def quiet(fn, *args):
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        code = fn(*args)
    return code, out.getvalue() + err.getvalue()


def repo_tarball(files: dict, top: str = "ThemeForge-1.0.0", extra: list | None = None) -> bytes:
    """A GitHub-style repository archive holding ui-theme/ (and anything in extra)."""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        def add(name, data):
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
        add(f"{top}/README.md", b"repo readme")
        for rel, text in files.items():
            add(f"{top}/ui-theme/{rel}", text.encode("utf-8") if isinstance(text, str) else text)
        for member, data in extra or []:
            if isinstance(member, tarfile.TarInfo):
                tar.addfile(member, io.BytesIO(data) if data is not None else None)
            else:
                add(member, data)
    return buf.getvalue()


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.data = sync.load_registry()
        self.bundle = sync.bundle_files(self.data)

    def test_generated_files_are_current(self):
        code, out = quiet(sync.main, ["check"])
        self.assertEqual(code, 0, out)

    def test_the_app_registry_and_install_are_gone(self):
        """Removed in 2.0: apps vendor with `python -m forgeui vendor` and a forgeui.json."""
        for argv in (["install", "--to", "x"], ["check", "--apps", "x"], ["list", "--apps", "x"]):
            with self.assertRaises(SystemExit) as raised, contextlib.redirect_stderr(io.StringIO()):
                sync.main(argv)
            self.assertEqual(raised.exception.code, 2, argv)
        for name in ("cmd_install", "registry_dir", "load_manifest", "app_copy", "APPS_ENV"):
            self.assertFalse(hasattr(sync, name), name)

    def test_bundle_is_deterministic(self):
        self.assertEqual(self.bundle, sync.bundle_files(self.data))

    def test_version_and_manifest(self):
        name, version, digest = self.bundle["VERSION"].split()
        self.assertEqual((name, version), ("ThemeForge", self.data["version"]))
        manifest = json.loads(self.bundle["files.json"])
        self.assertEqual(manifest["hash"], digest)
        self.assertEqual(set(manifest["files"]), set(self.bundle) - {"files.json"})
        for rel, h in manifest["files"].items():
            self.assertEqual(hashlib.sha256(self.bundle[rel].encode("utf-8")).hexdigest(), h, rel)

    def test_runtime_carries_registry_and_version(self):
        js = self.bundle["ui-theme.js"]
        self.assertIn(f"version: /*@version*/'{self.data['version']}'", js)
        self.assertIn('"slug": "night-red"', js)
        self.assertNotIn("UI_THEME_MANIFEST =", js)

    def test_runtime_registry_carries_the_contrast_profile(self):
        js = self.bundle["ui-theme.js"]
        self.assertIn('"contrastProfile": "night"', js)
        self.assertEqual(js.count('"contrastProfile": "high"'), 2)
        self.assertEqual(js.count('"contrastProfile": "standard"'), len(self.data["themes"]) - 3)
        self.assertIn("data-contrast-profile", js)
        self.assertIn("contrastProfile: 'standard' | 'high' | 'night'", self.bundle["ui-theme.d.ts"])

    def test_no_apple_only_mono_names(self):
        """SFMono-Regular and Menlo resolve to a proportional sans on Linux; ui-monospace covers Apple."""
        css = self.bundle["ui-theme.css"]
        for line in css.splitlines():
            value = line.split("/*")[0]
            if "--font-mono" in value and ":" in value:
                self.assertNotIn("SFMono", value, line)
                self.assertNotIn("Menlo", value, line)

    def test_public_registry_has_no_private_fields(self):
        registry = json.loads(self.bundle["themes.json"])
        allowed = {"slug", "name", "family", "ground", "colorScheme", "themeColor", "set", "swatch",
                   "fonts", "contrastProfile", "description"}
        for theme in registry["themes"]:
            self.assertLessEqual(set(theme), allowed, theme["slug"])

    def test_shipped_javascript_parses(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node not installed")
        for rel in sorted(r for r in self.bundle if r.endswith(".js")):
            with tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / Path(rel).name
                path.write_text(self.bundle[rel], encoding="utf-8")
                result = subprocess.run([node, "--check", str(path)], capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, f"{rel}: {result.stderr}")

    def test_every_file_is_lf(self):
        for rel, text in self.bundle.items():
            self.assertNotIn("\r", text, rel)

    def test_tokens_are_dtcg_shaped(self):
        tokens = sync.token_files(self.data)
        doc = json.loads(tokens["glacier.json"])
        colour = doc["surfaces"]["surface-0"]
        self.assertEqual(colour["$type"], "color")
        self.assertEqual(colour["$value"]["colorSpace"], "srgb")
        self.assertEqual(colour["$value"]["hex"], "#000000")
        self.assertEqual(doc["geometry"]["radius-md"], {"$type": "dimension", "$value": {"value": 12, "unit": "px"}})
        self.assertTrue(doc["component-tokens"]["slider-color"]["$value"].startswith("{"))
        self.assertIn("--accent-rgb", doc["$extensions"]["com.laserlloyd.themeforge"]["css"])


class IconTests(unittest.TestCase):
    def setUp(self):
        self.icons = sync.load_icons()
        self.bundle = sync.bundle_files(sync.load_registry())

    def test_the_set_stays_curated(self):
        self.assertLessEqual(len(self.icons["icons"]), sync.ICON_LIMIT)
        self.assertLessEqual(sync.ICON_LIMIT, 120)

    def test_sprite_has_one_symbol_per_icon_and_no_colour(self):
        sprite = self.bundle["icons.svg"]
        ids = re.findall(r'<symbol id="([^"]+)"', sprite)
        self.assertEqual(ids, list(self.icons["icons"]))
        self.assertNotIn("stroke-width", sprite)  # it comes from .ui-icon (strict CSP)
        self.assertNotRegex(sprite, r"#[0-9a-fA-F]{3,8}\b|rgba?\(")

    def test_components_carry_the_emoji_map(self):
        js = self.bundle["ui-components.js"]
        table = json.loads(re.search(r"/\*@icons\*/(.*?)/\*@end-icons\*/", js).group(1))
        self.assertEqual(list(table), list(self.icons["icons"]))
        self.assertIn("⚙", table["settings"])
        self.assertNotRegex(re.search(r"/\*@icons\*/.*?/\*@end-icons\*/", js).group(0), r"[^\x00-\x7f]")

    def test_pointing_icons_mirror_right_to_left(self):
        css = self.bundle["ui-components.css"]
        # Zero specificity (an app's own transform wins) and both id forms (a sprite inlined
        # from another origin has #ui-icon-<name> ids).
        rule = re.search(r":where\(svg\.ui-icon:dir\(rtl\):not\(\.ui-icon--no-mirror\):has\(> :is\((.*?)\)\)\) \{ transform: scaleX\(-1\); \}", css)
        self.assertIsNotNone(rule)
        named = re.findall(r'#([a-z0-9-]+)"\]', rule.group(1))
        mirrored = [n for n, e in self.icons["icons"].items() if e.get("mirror")]
        self.assertEqual(named, [x for n in mirrored for x in (n, "ui-icon-" + n)])
        named = named[::2]
        for name in ("arrow-left", "chevron-right", "send", "reply", "log-out"):
            self.assertIn(name, named)
        for name in ("check", "clock", "play", "refresh-cw"):
            self.assertNotIn(name, named)
        self.assertTrue(json.loads(self.bundle["icons.json"])["icons"]["send"]["mirror"])

    def test_sprite_has_no_style_attributes(self):
        """A strict CSP (style-src without 'unsafe-inline') drops style attributes of an
        inlined sprite; the stroke width comes from .ui-icon instead."""
        self.assertNotIn("style=", self.bundle["icons.svg"])
        self.assertRegex(self.bundle["ui-components.css"], r"\.ui-icon \{[^}]*stroke-width: var\(--icon-stroke, 2\)")

    def test_mirror_must_be_true_or_absent(self):
        msg = self._broken(lambda data, folder: data["icons"]["send"].__setitem__("mirror", "yes"))
        self.assertIn("mirror is true or left out", msg)

    def test_mask_file_has_every_icon_as_a_data_url(self):
        masks = self.bundle["ui-icon-masks.css"]
        names = re.findall(r"--ui-mask-([a-z0-9-]+): url\(\"data:image/svg\+xml,", masks)
        self.assertEqual(names, list(self.icons["icons"]))
        self.assertNotIn("#", masks.split(":root {", 1)[1])  # escaped, so the URL is valid
        self.assertNotRegex(masks, r"#[0-9a-fA-F]{3,8}\b|rgba?\(")

    def test_layered_entry_imports_the_three_stylesheets_in_order(self):
        css = self.bundle["ui-layered.css"]
        self.assertIn("@layer tf.base, tf.components, tf.themes;", css)
        imports = re.findall(r'@import url\("([^"]+)"\) layer\(([\w.]+)\);', css)
        self.assertEqual(imports, [("ui-theme-base.css", "tf.base"), ("ui-components.css", "tf.components"),
                                   ("ui-theme.css", "tf.themes")])
        self.assertIn("ui-layered.css", json.loads(self.bundle["files.json"])["files"])

    def test_the_layered_entry_without_base_has_the_same_layers(self):
        full, nobase = self.bundle["ui-layered.css"], self.bundle["ui-layered-nobase.css"]
        order = re.compile(r"^@layer [^;{]+;", re.M)
        self.assertEqual(order.findall(full), order.findall(nobase))
        self.assertEqual([u for u in re.findall(r'^@import url\("([^"]+)"\)', full, re.M) if "base" not in u],
                         re.findall(r'^@import url\("([^"]+)"\)', nobase, re.M))

    def test_the_script_knows_the_languages_that_ship(self):
        listed = re.search(r"var SHIPPED = \[([^\]]+)\]", self.bundle["ui-components.js"]).group(1)
        self.assertEqual(sorted(re.findall(r"'(\w+)'", listed) + ["en"]),
                         sorted(rel[8:-5] for rel in self.bundle if rel.startswith("locales/")))

    def test_every_language_file_has_every_word(self):
        words = {rel: json.loads(text) for rel, text in self.bundle.items() if rel.startswith("locales/")}
        for rel, table in words.items():
            with self.subTest(rel=rel):
                self.assertEqual(set(table), set(words["locales/en.json"]))
                self.assertTrue(all(isinstance(v, str) and v.strip() for v in table.values()))

    def test_types_name_every_icon(self):
        dts = self.bundle["ui-theme.d.ts"]
        for name in self.icons["icons"]:
            self.assertIn(f"'{name}'", dts)

    def test_docs_examples_use_icons_that_exist(self):
        known = {path.stem for path in (ROOT / "src" / "icons" / "svg").glob("*.svg")}
        used = re.compile(r"""\bicon(?:\(|:\s*)['"]([^'"]+)['"]""")
        found = [(path.name, name) for path in sorted((ROOT / "docs").rglob("*.md")) for name in used.findall(path.read_text(encoding="utf-8"))]
        self.assertGreater(len(found), 5)
        self.assertEqual([x for x in found if x[1] not in known], [])

    def test_the_icons_are_mit0_and_our_own(self):
        self.assertIn("MIT No Attribution", self.bundle["icons-LICENSE.txt"])
        self.assertNotIn("ISC", self.bundle["icons-LICENSE.txt"])
        self.assertIn("MIT-0", self.bundle["icons.svg"])
        self.assertEqual(self.icons["source"]["license"], "MIT-0")
        for path in sorted((sync.ICONS / "svg").glob("*.svg")):
            text = path.read_text(encoding="utf-8").lower()
            for mark in ("lucide", "tabler", "feather", "@license", "<!--"):
                self.assertNotIn(mark, text, f"{path.name} looks copied from another icon set")

    def test_nothing_in_the_kit_carries_another_license(self):
        marks = re.compile(r"copyright|\(c\) ?\d{4}|@license|@preserve|spdx-|mit license|apache license|\bgpl|creative commons|all rights reserved", re.I)
        for name, text in self.bundle.items():
            if name != "icons-LICENSE.txt":
                found = marks.search(text)
                self.assertIsNone(found, f"{name}: {found and found.group(0)!r}. Only MIT-0 work goes into the kit")

    def _broken(self, change):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        folder = Path(tmp.name) / "icons"
        shutil.copytree(sync.ICONS, folder)
        data = json.loads((folder / "icons.json").read_text(encoding="utf-8"))
        change(data, folder)
        (folder / "icons.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        old = sync.ICONS
        sync.ICONS = folder
        try:
            with self.assertRaises(sync.SyncError) as ctx:
                sync.bundle_files(sync.load_registry())
        finally:
            sync.ICONS = old
        return str(ctx.exception)

    def test_an_emoji_under_two_icons_is_refused(self):
        msg = self._broken(lambda d, f: d["icons"]["trash"]["emoji"].append("⚙️"))
        self.assertIn("settings", msg)

    def test_an_icon_without_a_source_is_refused(self):
        msg = self._broken(lambda d, f: (f / "svg" / "bell.svg").unlink())
        self.assertIn("bell", msg)

    def test_a_source_nobody_lists_is_refused(self):
        msg = self._broken(lambda d, f: d["icons"].pop("bell"))
        self.assertIn("bell", msg)

    def test_more_than_the_cap_is_refused(self):
        def grow(d, f):
            for i in range(sync.ICON_LIMIT + 1):
                d["icons"][f"extra-{i}"] = dict(d["icons"]["bell"], emoji=[], material=[])
        self.assertIn(str(sync.ICON_LIMIT), self._broken(grow))

    def test_a_material_name_under_two_icons_is_refused(self):
        msg = self._broken(lambda d, f: d["icons"]["bell"]["material"].append("delete_forever"))
        self.assertIn("trash", msg)

    def test_a_material_name_that_names_another_icon_is_refused(self):
        msg = self._broken(lambda d, f: d["icons"]["plug"]["material"].append("power"))
        self.assertIn("another icon", msg)

    def test_the_public_registry_carries_material_names(self):
        icons = json.loads(self.bundle["icons.json"])["icons"]
        self.assertIn("delete_forever", icons["trash"]["material"])

    def test_a_filled_or_styled_source_is_refused(self):
        def fill(d, f):
            path = f / "svg" / "bell.svg"
            path.write_text(path.read_text(encoding="utf-8").replace('fill="none"', 'fill="red"'), encoding="utf-8")
        self.assertIn("bell.svg", self._broken(fill))


class DocGateTests(unittest.TestCase):
    """The docs gate allows sibling LaserLloyd links in a "Used by" section only."""

    def test_used_by_may_link_sibling_repositories(self):
        text = ("## Used by\n\n- [A](https://github.com/LaserLloyd/StudioForge): a\n"
                "- [B](https://github.com/LaserLloyd/DisPatch_Chat): b\n\n## Read more\n")
        self.assertEqual(sync.repo_link_problems(text, "README.md"), [])

    def test_sibling_links_elsewhere_are_still_rejected(self):
        text = "## Install\n\nSee https://github.com/LaserLloyd/StudioForge for more.\n"
        self.assertEqual(len(sync.repo_link_problems(text, "README.md")), 1)

    def test_used_by_section_ends_at_the_next_heading(self):
        text = ("## Used by\n\n- https://github.com/LaserLloyd/StudioForge\n\n"
                "## License\n\nhttps://github.com/LaserLloyd/MailForge\n")
        problems = sync.repo_link_problems(text, "README.md")
        self.assertEqual(len(problems), 1)
        self.assertIn("MailForge", problems[0])

    def test_used_by_may_not_link_the_archived_repository(self):
        text = "## Used by\n\n- https://github.com/LaserLloyd/UnifyingTheme\n"
        self.assertIn("archived", sync.repo_link_problems(text, "README.md")[0])

    def test_own_repository_is_always_fine(self):
        self.assertEqual(sync.repo_link_problems("https://github.com/LaserLloyd/ThemeForge/releases\n", "x.md"), [])

    def test_the_readme_passes_the_gate(self):
        self.assertEqual([p for p in sync.doc_consistency(sync.load_registry()) if "links" in p], [])

    def problems_with_readme(self, edit):
        """doc_consistency() with README.md read through `edit`."""
        real = sync.read
        readme = sync.ROOT / "README.md"
        def read(path):
            text = real(path)
            return edit(text) if Path(path) == readme else text
        with mock.patch.object(sync, "read", read):
            return sync.doc_consistency(sync.load_registry())

    def test_the_installer_one_liner_is_pinned_to_the_release(self):
        version = sync.load_registry()["version"]
        url = f"raw.githubusercontent.com/LaserLloyd/ThemeForge/v{version}/ui-theme/update.py"
        for name in ("README.md", "AGENTS.md", "docs/install.md"):
            text = (ROOT / name).read_text(encoding="utf-8")
            self.assertIn(url, text, name)
            self.assertNotIn("ThemeForge/main/", text, name)
        self.assertEqual(self.problems_with_readme(lambda t: t), [])

    def test_a_branch_or_stale_installer_url_fails_check(self):
        version = sync.load_registry()["version"]
        on_main = self.problems_with_readme(lambda t: t.replace(f"ThemeForge/v{version}/ui-theme", "ThemeForge/main/ui-theme"))
        self.assertTrue([p for p in on_main if "'main' ref" in p], on_main)
        stale = self.problems_with_readme(lambda t: t.replace(f"ThemeForge/v{version}/ui-theme", "ThemeForge/v1.9.0/ui-theme"))
        self.assertTrue([p for p in stale if "pins v1.9.0" in p], stale)

    def test_build_stamps_the_installer_url(self):
        version = sync.load_registry()["version"]
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "docs").mkdir()
            line = "exec(u.urlopen('https://raw.githubusercontent.com/LaserLloyd/ThemeForge/v1.9.0/ui-theme/update.py').read())\n"
            for name in ("README.md", "AGENTS.md", "docs/install.md"):
                (root / name).write_text(line, encoding="utf-8")
            with mock.patch.object(sync, "ROOT", root):
                self.assertEqual(sorted(sync.stamp_bootstrap({"version": version})), ["AGENTS.md", "README.md", "docs/install.md"])
                self.assertEqual(sync.stamp_bootstrap({"version": version}), [], "a second run changes nothing")
            self.assertIn(f"/v{version}/ui-theme/update.py", (root / "README.md").read_text(encoding="utf-8"))

    def test_an_icon_count_that_disagrees_with_icons_json_fails_check(self):
        count = len(sync.load_icons()["icons"])
        problems = self.problems_with_readme(lambda t: t.replace(f"{count} outline icons", f"{count - 2} outline icons", 1))
        self.assertTrue([p for p in problems if f"says {count - 2} icons" in p], problems)


class LocaleTests(unittest.TestCase):
    """The shipped word tables: every language has every key, placeholders survive."""

    def tables(self):
        return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((ROOT / "src" / "locales").glob("*.json"))}

    def test_all_eight_languages_ship(self):
        bundle = sync.bundle_files(sync.load_registry())
        for lang in ("en", "ar", "de", "es", "fr", "ja", "pt", "zh"):
            self.assertIn(f"locales/{lang}.json", bundle)

    def test_every_language_has_exactly_the_english_keys(self):
        tables = self.tables()
        for name, table in tables.items():
            self.assertEqual(sorted(table), sorted(tables["en"]), name)
            self.assertEqual(table["$locale"], name)

    def test_values_are_filled_and_keep_placeholders(self):
        import re
        tables = self.tables()
        for name, table in tables.items():
            for key, value in table.items():
                self.assertIsInstance(value, str, f"{name}.{key}")
                self.assertTrue(value.strip(), f"{name}.{key}")
                self.assertEqual(sorted(re.findall(r"\{\w+\}", value)),
                                 sorted(re.findall(r"\{\w+\}", tables["en"][key])), f"{name}.{key}")

    def test_js_defaults_name_the_same_keys(self):
        import re
        source = (ROOT / "src" / "ui-components.js").read_text(encoding="utf-8")
        block = source[source.index("var DEFAULTS = {"):source.index("};", source.index("var DEFAULTS = {"))]
        keys = re.findall(r"^\s{4}(\w+):", block, re.M)
        words = {k: v for k, v in self.tables()["en"].items() if not k.startswith("$")}
        self.assertEqual(sorted(keys), sorted(words))


class ThemeSystemDocTests(unittest.TestCase):
    """docs/THEME_SYSTEM.md is the index; its theme list must equal src/themes.json."""

    def setUp(self):
        self.data = sync.load_registry()
        self.tmp = tempfile.TemporaryDirectory()
        self.docs = Path(self.tmp.name)
        self.real_docs = sync.DOCS
        sync.DOCS = self.docs

    def tearDown(self):
        sync.DOCS = self.real_docs
        self.tmp.cleanup()

    def put(self, text):
        (self.docs / "THEME_SYSTEM.md").write_text(text, encoding="utf-8")

    def real(self):
        return (self.real_docs / "THEME_SYSTEM.md").read_text(encoding="utf-8")

    def test_the_real_index_matches_the_registry(self):
        sync.DOCS = self.real_docs
        self.assertEqual(sync.theme_system_problems(self.data), [])
        for t in self.data["themes"]:
            self.assertIn(f"| `{t['slug']}` |", self.real())

    def test_a_missing_file_is_a_problem(self):
        self.assertIn("is missing", sync.theme_system_problems(self.data)[0])

    def test_a_missing_block_is_a_problem(self):
        self.put("# no block here\n")
        self.assertIn("must hold one", sync.theme_system_problems(self.data)[0])

    def test_a_dropped_theme_is_named(self):
        text = "\n".join(line for line in self.real().splitlines() if not line.startswith("| `slate` |")) + "\n"
        self.put(text)
        problems = sync.theme_system_problems(self.data)
        self.assertEqual(len(problems), 1)
        self.assertIn("missing slate", problems[0])

    def test_an_unknown_theme_is_named(self):
        text = self.real().replace("| `slate` | Slate |", "| `slate` | Slate |\n| `bogus` | Bogus | dark | core | `bogus` | standard |", 1)
        self.put(text)
        self.assertIn("not in the registry: bogus", sync.theme_system_problems(self.data)[0])

    def test_a_reordered_list_is_a_problem(self):
        lines = self.real().splitlines()
        i = next(n for n, line in enumerate(lines) if line.startswith("| `purple` |"))
        lines[i], lines[i + 1] = lines[i + 1], lines[i]
        self.put("\n".join(lines) + "\n")
        self.assertIn("order differs", sync.theme_system_problems(self.data)[0])

    def test_a_stale_cell_is_a_problem_and_build_fixes_it(self):
        self.put(self.real().replace("| high |", "| standard |", 1))
        self.assertIn("stale", sync.theme_system_problems(self.data)[0])
        self.assertTrue(sync.refresh_theme_system(self.data))
        self.assertEqual(sync.theme_system_problems(self.data), [])
        self.assertFalse(sync.refresh_theme_system(self.data), "a second refresh changes nothing")

    def test_doc_consistency_reports_it(self):
        self.put(self.real().replace("| `slate` |", "| `slate-x` |", 1))
        problems = sync.doc_consistency(self.data)
        self.assertTrue([p for p in problems if "theme list differs" in p], problems)


class WriteAllTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def test_version_is_written_last(self):
        """A copy's VERSION line is what check and update.py trust, so it must be
        the last file written: a copy that failed partway never reads as current."""
        order: list[str] = []
        files = {"ui-theme.css": "a", "VERSION": "ThemeForge x y", "adapters/z.css": "b", "README.md": "c"}
        target = self.base / "order"
        real_open = open

        def spy_open(path, *a, **k):
            order.append(Path(path).relative_to(target).as_posix())
            return real_open(path, *a, **k)

        sync.open = spy_open  # the module's global shadows the builtin
        try:
            quiet(sync.write_all, target, files)
        finally:
            del sync.open
        self.assertEqual(order[-1], "VERSION", order)
        self.assertEqual(sorted(order[:-1]), ["README.md", "adapters/z.css", "ui-theme.css"])
        self.assertEqual((target / "VERSION").read_text(encoding="utf-8"), "ThemeForge x y")


class ContrastTests(unittest.TestCase):
    def test_every_theme_passes(self):
        _report, summary = contrast.build_report(None)
        self.assertEqual({r["slug"]: r["failures"] for r in summary if r["failures"]}, {})

    def test_color_mix(self):
        mixed = contrast.parse_color("color-mix(in srgb, #ffffff 50%, #000000)")
        self.assertEqual([round(c) for c in mixed[:3]], [128, 128, 128])
        self.assertEqual(mixed[3], 1.0)
        self.assertIsNone(contrast.parse_color("color-mix(in oklch, #fff, #000)"))

    def test_outlined_quasar_buttons_use_the_text_shades(self):
        css = (ROOT / "adapters" / "quasar.css").read_text(encoding="utf-8")
        rule = re.search(r"\.q-btn--outline,\n\.q-btn--flat \{(.*?)\}", css, re.S).group(1)
        for quasar, ours in (("positive", "success"), ("negative", "danger"), ("info", "info"), ("warning", "warning")):
            self.assertRegex(rule, rf"--q-{quasar}:\s+var\(--{ours}-text\) !important")

    def test_state_step_ignores_profile_floors(self):
        checks = contrast.apply_profile(contrast.build_checks({}), "night")
        step = [c for c in checks if c["label"].startswith("text-secondary vs text-disabled")]
        self.assertEqual([c["floor"] for c in step], [1.5])

    def test_notify_idle_is_a_ceiling(self):
        """--notify-idle must stay quiet: a loud idle mark FAILS its row even though
        its ratio is above the number in the floor column."""
        base = contrast.load_base_props(contrast.read(ROOT / "src" / "css" / "theme-base.css"))
        surface0 = contrast.parse_color(contrast.resolve("--surface-0", base))
        idle = [c for c in contrast.build_checks(base) if c["fg"] == "notify-idle" and c["bg"] == "surface-0"]
        self.assertEqual(len(idle), 1)
        self.assertTrue(idle[0]["ceiling"])
        ok = contrast.evaluate(idle[0], base, surface0)
        self.assertTrue(ok["pass"], ok)
        loud = contrast.evaluate(idle[0], dict(base, **{"--notify-idle": "#ffffff"}), surface0)
        self.assertFalse(loud["pass"], loud)
        self.assertGreater(loud["ratio"], 3)
        self.assertTrue(loud["ceiling"])
        # And the unread mark itself is a plain floor.
        mark = [c for c in contrast.build_checks(base) if c["fg"] == "notify" and c["bg"] == "surface-0"]
        self.assertFalse(mark[0]["ceiling"])
        self.assertFalse(contrast.evaluate(mark[0], dict(base, **{"--notify": "#38385c"}), surface0)["pass"])

    def test_primary_action_leads_every_theme(self):
        """The primary button (--accent) is never the quiet one: a selected control
        (--selected) may not stand out from the ground far more than it does, and the
        accent may not share the danger hue (Primary must not read as Delete). The red
        night profile is red by design and is exempt from the hue rule."""
        import colorsys
        base = contrast.load_base_props(contrast.read(ROOT / "src" / "css" / "theme-base.css"))
        problems = []
        for theme in contrast.load_registry():
            props = contrast.merged_props(theme, base)
            col = lambda n: contrast.parse_color(contrast.resolve(n, props))  # noqa: E731
            ground, accent, selected, danger = col("--surface-1"), col("--accent"), col("--selected"), col("--danger")
            weight = contrast.contrast_ratio(accent[:3], ground[:3]) / contrast.contrast_ratio(selected[:3], ground[:3])
            if weight < 0.35:
                problems.append(f"{theme['slug']}: primary {weight:.2f}x as strong as a selected control")
            hue = lambda c: colorsys.rgb_to_hls(*[v / 255 for v in c[:3]])[0] * 360  # noqa: E731
            gap = abs(hue(accent) - hue(danger))
            if min(gap, 360 - gap) < 30 and theme.get("contrastProfile") != "night":
                problems.append(f"{theme['slug']}: accent and danger share a hue")
        self.assertEqual(problems, [])

    def test_every_theme_resolves_the_unread_pair_and_cta_gradient(self):
        base = contrast.load_base_props(contrast.read(ROOT / "src" / "css" / "theme-base.css"))
        for theme in contrast.load_registry():
            props = contrast.merged_props(theme, base)
            for name in ("--notify", "--notify-idle"):
                self.assertIsNotNone(contrast.parse_color(contrast.resolve(name, props)), f"{theme['slug']} {name}")
            self.assertNotEqual(contrast.resolve("--notify", props), contrast.resolve("--notify-idle", props), theme["slug"])
            self.assertTrue(contrast.resolve("--cta-gradient", props).startswith("linear-gradient("), theme["slug"])


class HighContrastTests(unittest.TestCase):
    """The dedicated high-contrast pair, Slate, and the audit that keeps them honest."""

    def setUp(self):
        self.registry = {t["slug"]: t for t in sync.load_registry()["themes"]}
        self.base = contrast.load_base_props((ROOT / "src" / "css" / "theme-base.css").read_text(encoding="utf-8"))

    def props(self, slug):
        return contrast.merged_props(self.registry[slug], self.base)

    def test_pair_slate_and_sets(self):
        dark, light = self.registry["high-contrast"], self.registry["high-contrast-light"]
        self.assertEqual((dark["family"], light["family"]), ("high-contrast", "high-contrast"))
        self.assertEqual((dark["ground"], light["ground"]), ("dark", "light"))
        self.assertEqual((dark["contrastProfile"], light["contrastProfile"]), ("high", "high"))
        self.assertEqual((self.registry["slate"]["set"], dark["set"], light["set"]), ("core", "core", "core"))
        self.assertNotIn("contrastProfile", self.registry["slate"])

    def test_text_is_seven_to_one_everywhere(self):
        for slug in ("high-contrast", "high-contrast-light"):
            checks = contrast.apply_profile(contrast.build_checks(self.props(slug)), "high")
            for c in checks:
                if c["fg"] in ("text-tertiary", "text-link", "text-secondary") or c["fg"].endswith("-text"):
                    if c.get("fixed") or c["fg"] == "text-disabled":
                        continue
                    self.assertGreaterEqual(c["floor"], 7, f"{slug}: {c['label']}")

    def test_no_translucent_colour_token(self):
        for slug in ("high-contrast", "high-contrast-light"):
            self.assertEqual(contrast.translucency_audit(self.props(slug)), [], slug)

    def test_the_audit_catches_a_translucent_token(self):
        props = dict(self.props("high-contrast"))
        props["--surface-2"] = "rgba(23,23,23,.9)"
        props["--shadow-2"] = "0 4px 12px rgba(0,0,0,.4)"
        names = [n for n, _v in contrast.translucency_audit(props)]
        self.assertIn("--surface-2", names)
        self.assertIn("--shadow-2", names)
        # transparent, alpha 1 and the exempt dimming overlays pass
        props = dict(self.props("high-contrast"))
        props["--accent-glow"] = "transparent"
        props["--scrim-media"] = "linear-gradient(to top, rgba(0,0,0,.9), rgba(0,0,0,0))"
        self.assertEqual(contrast.translucency_audit(props), [])

    def test_a_weak_high_contrast_theme_fails(self):
        props = dict(self.props("high-contrast"))
        props["--text-tertiary"] = "#6a6a6a"
        surface0 = contrast.parse_color(contrast.resolve("--surface-0", props))
        checks = contrast.apply_profile(contrast.build_checks(props), "high")
        rows = [contrast.evaluate(c, props, surface0) for c in checks]
        self.assertTrue([r for r in rows if r["fg_token"] == "text-tertiary" and not r["pass"]])

    def test_report_runs_the_opacity_audit(self):
        report, summary = contrast.build_report(["high-contrast-light"])
        self.assertIn("Opacity audit (high profile)", report)
        self.assertEqual(summary[0]["failures"], 0)

    def test_slate_is_denser_than_purple(self):
        slate = self.props("slate")
        self.assertEqual((slate["--control-h-md"], slate["--radius-sm"]), ("32px", "4px"))
        self.assertEqual((self.base["--control-h-md"], self.base["--radius-sm"]), ("40px", "6px"))  # comfortable since 2.1
        own = contrast.load_theme_own_props((ROOT / "src" / "css" / "theme-slate.css").read_text(encoding="utf-8"), "slate")
        self.assertFalse([k for k in own if k.startswith("--z-")], "layers are never overridden by a theme")


class ForcedColoursTests(unittest.TestCase):
    """Marks drawn with a background colour vanish under forced colours unless a rule gives
    them a system colour. Every such mark of the components has one."""

    def test_colour_only_marks_have_a_forced_colours_rule(self):
        css = (sync.CSS / "components.css").read_text(encoding="utf-8")
        block = css[css.index("@media (forced-colors: active)"):]
        for sel in (".ui-typing > span", ".ui-item[data-unread]:not(:has(.ui-count, .ui-badge)) .ui-item__head::after",
                    ".ui-separator--unread::before", ".ui-reaction[aria-pressed=\"true\"]",
                    ".ui-tabbar__item[aria-current]", ".ui-dialog__handle::before", ".ui-dot"):
            self.assertIn(sel, block, sel)


class BrowserRunnerTests(unittest.TestCase):
    """The browser gate reads the page in real time over the DevTools pipe. Full Chrome no
    longer acts on --dump-dom/--virtual-time-budget in headless mode, and the old runner
    sat there until its timeout."""

    def setUp(self):
        spec = importlib.util.spec_from_file_location("runner", ROOT / "tests" / "run_browser_tests.py")
        self.runner = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.runner)
        try:
            self.browser = self.runner.find_browser(None)
        except SystemExit:
            self.skipTest("no Chromium-based browser found")

    @unittest.skipIf(sys.platform == "win32", "the pipe runner is POSIX only")
    def test_reads_a_late_title_in_real_time_and_exits(self):
        import time
        page = ("data:text/html,<title>running</title><p id=summary>running</p>"
                "<script>setTimeout(function(){document.title='PASS 1/1 passed'},700)</script>")
        start = time.monotonic()
        report, err = self.runner.run_pipe(self.browser, page, 30)
        self.assertIsNotNone(report, err[-500:])
        self.assertEqual(report["title"], "PASS 1/1 passed")
        self.assertLess(time.monotonic() - start, 30)


class LintTests(unittest.TestCase):
    def test_self_test(self):
        code, out = quiet(lint.main, ["--self-test"])
        self.assertEqual(code, 0, out)

    def test_shipped_and_example_files_have_no_raw_colours(self):
        paths = [str(ROOT / "ui-theme" / "ui-components.css"), str(ROOT / "ui-theme" / "ui-components.js"),
                 str(ROOT / "specimen"), str(ROOT / "examples")]
        code, out = quiet(lint.main, [p for p in paths if Path(p).exists()] + ["--quiet"])
        self.assertEqual(code, 0, out)


class UpdateTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        self.bundle = sync.bundle_files(sync.load_registry())
        self.archive = self.base / "repo.tar.gz"
        self.archive.write_bytes(repo_tarball(self.bundle))
        self.dest = self.base / "app" / "static" / "ui-theme"

    def tearDown(self):
        self.tmp.cleanup()

    def run_update(self, *extra):
        return quiet(update.main, ["--source", str(self.archive), "--dest", str(self.dest), *extra])

    def test_first_install_and_rerun(self):
        code, out = self.run_update()
        self.assertEqual(code, 0, out)
        self.assertEqual(sync.folder_drift(self.dest, self.bundle), [])
        code, out = self.run_update()
        self.assertEqual(code, 0)
        self.assertIn("already up to date", out)

    def test_crlf_copy_is_not_an_edit(self):
        self.run_update()
        css = self.dest / "ui-theme.css"
        css.write_bytes(css.read_bytes().replace(b"\n", b"\r\n"))
        code, out = self.run_update()
        self.assertEqual(code, 0, out)
        self.assertNotIn("edited by hand", out)

    def test_hand_edit_is_refused_then_forced(self):
        self.run_update()
        (self.dest / "ui-theme.css").write_text("/* mine */", encoding="utf-8")
        code, out = self.run_update()
        self.assertEqual(code, 1)
        self.assertIn("edited by hand", out)
        code, out = self.run_update("--force")
        self.assertEqual(code, 0, out)
        self.assertEqual(sync.folder_drift(self.dest, self.bundle), [])

    def test_foreign_files_are_kept_and_old_files_removed(self):
        self.run_update()
        (self.dest / "adapters" / "mine.css").write_text(".x{}", encoding="utf-8")
        manifest = json.loads((self.dest / "files.json").read_text(encoding="utf-8"))
        old = self.dest / "adapters" / "old-adapter.css"
        old.write_text("old", encoding="utf-8")
        manifest["files"]["adapters/old-adapter.css"] = update.digest(b"old")
        manifest["hash"] = "000000000000"
        (self.dest / "files.json").write_text(json.dumps(manifest), encoding="utf-8")
        code, out = self.run_update()
        self.assertEqual(code, 0, out)
        self.assertTrue((self.dest / "adapters" / "mine.css").is_file())
        self.assertFalse(old.exists())

    def test_tampered_files_json_cannot_remove_files_outside_the_folder(self):
        self.run_update()
        victim = self.base / "app" / "keep.txt"
        victim.write_text("keep", encoding="utf-8")
        manifest = json.loads((self.dest / "files.json").read_text(encoding="utf-8"))
        manifest["files"]["../../keep.txt"] = update.digest(b"keep")
        manifest["hash"] = "000000000000"
        (self.dest / "files.json").write_text(json.dumps(manifest), encoding="utf-8")
        for extra in ((), ("--force",)):
            code, out = self.run_update(*extra)
            self.assertEqual(code, 2, out)
            self.assertIn("unsafe path", out)
            self.assertTrue(victim.is_file(), extra)

    @unittest.skipIf(sys.platform == "win32", "symlinks need privileges on Windows")
    def test_a_linked_subfolder_is_not_written_through(self):
        # An older copy that had no locales/ yet, whose locales folder is a link out: the
        # new bundle's locale files are new to it, so only the write itself can catch this.
        self.run_update()
        manifest = json.loads((self.dest / "files.json").read_text(encoding="utf-8"))
        manifest["files"] = {k: v for k, v in manifest["files"].items() if not k.startswith("locales/")}
        manifest["hash"] = "000000000000"
        (self.dest / "files.json").write_text(json.dumps(manifest), encoding="utf-8")
        outside = self.base / "elsewhere"
        outside.mkdir()
        shutil.rmtree(self.dest / "locales")
        (self.dest / "locales").symlink_to(outside, target_is_directory=True)
        code, out = self.run_update()
        self.assertEqual(code, 2, out)
        self.assertIn(f"{self.dest.resolve() / 'locales'} is a link that leaves the folder; refusing to write through it", out)
        self.assertNotIn("new bundle", out)                   # it is the copy's link, not the download's path
        self.assertEqual(list(outside.iterdir()), [])

    @unittest.skipIf(sys.platform == "win32", "POSIX permission bits")
    def test_written_files_are_readable_by_other_users(self):
        old = os.umask(0o022)
        try:
            self.assertEqual(self.run_update()[0], 0)
        finally:
            os.umask(old)
        for rel in ("ui-theme.css", "VERSION", "files.json"):
            self.assertEqual((self.dest / rel).stat().st_mode & 0o777, 0o644, rel)

    def test_copy_without_manifest_is_upgraded(self):
        self.dest.mkdir(parents=True)
        (self.dest / "VERSION").write_text("ThemeForge 0.9.0 abc\n", encoding="utf-8")
        (self.dest / "adapters").mkdir()
        (self.dest / "adapters" / "app-only.css").write_text(".x{}", encoding="utf-8")
        code, out = self.run_update()
        self.assertEqual(code, 0, out)
        self.assertTrue((self.dest / "adapters" / "app-only.css").is_file())
        self.assertTrue((self.dest / "files.json").is_file())

    def test_copy_stamped_ui_theme_date_is_upgraded(self):
        self.dest.mkdir(parents=True)
        (self.dest / "VERSION").write_text("ui-theme 2026-09-24 638060cc7dc6\n", encoding="utf-8")
        (self.dest / "ui-theme.css").write_text("old", encoding="utf-8")
        code, out = quiet(update.main, ["--source", str(self.archive), "--dest", str(self.dest)])
        self.assertEqual(code, 0, out)
        self.assertTrue((self.dest / "VERSION").read_text(encoding="utf-8").startswith("ThemeForge "))

    def test_copy_under_the_old_name_is_upgraded(self):
        """ThemeForge shipped as unifyingTheme: such a copy is still this bundle."""
        self.dest.mkdir(parents=True)
        (self.dest / "VERSION").write_text("unifyingTheme 0.9.0 abc\n", encoding="utf-8")
        (self.dest / "ui-theme.css").write_text("/* old */", encoding="utf-8")
        code, out = self.run_update()
        self.assertEqual(code, 0, out)
        self.assertTrue((self.dest / "VERSION").read_text(encoding="utf-8").startswith("ThemeForge "))

    def test_unrelated_folder_is_refused(self):
        self.dest.mkdir(parents=True)
        (self.dest / "index.html").write_text("<p>app</p>", encoding="utf-8")
        code, out = self.run_update()
        self.assertEqual(code, 2)
        self.assertIn("not a ui-theme folder", out)

    def test_corrupt_download_is_refused(self):
        bad = dict(self.bundle)
        bad["ui-theme.css"] = bad["ui-theme.css"] + "tampered"
        self.archive.write_bytes(repo_tarball(bad))
        code, out = self.run_update()
        self.assertEqual(code, 2)
        self.assertIn("corrupt ui-theme.css", out)
        self.assertFalse(self.dest.exists())

    def test_unsafe_archive_members_are_refused(self):
        self.archive.write_bytes(repo_tarball(self.bundle, extra=[("ThemeForge-1.0.0/ui-theme/../../evil.txt", b"x")]))
        self.assertEqual(self.run_update()[0], 2)
        link = tarfile.TarInfo("ThemeForge-1.0.0/ui-theme/link.css")
        link.type = tarfile.SYMTYPE
        link.linkname = "/etc/passwd"
        self.archive.write_bytes(repo_tarball(self.bundle, extra=[(link, None)]))
        code, out = self.run_update()
        self.assertEqual(code, 2)
        self.assertIn("link", out)

    def test_interrupted_update_resumes(self):
        self.run_update()
        newer = dict(self.bundle)
        for rel in ("ui-theme.css", "ui-components.css", "ui-theme-base.css"):
            newer[rel] = newer[rel] + "/* newer */\n"
        manifest = json.loads(newer["files.json"])
        for rel in newer:
            if rel != "files.json":
                manifest["files"][rel] = update.digest(newer[rel].encode("utf-8"))
        # A real newer build: its own stamp, in VERSION and in files.json.
        manifest["hash"] = update.bundle_hash({k: v.encode("utf-8") for k, v in newer.items()})
        newer["VERSION"] = f"ThemeForge {manifest['version']} {manifest['hash']}\n"
        manifest["files"]["VERSION"] = update.digest(newer["VERSION"].encode("utf-8"))
        newer["files.json"] = json.dumps(manifest)
        self.archive.write_bytes(repo_tarball(newer))
        real_write, calls = update.write_file, []

        def flaky(path, data):
            calls.append(path)
            if len(calls) == 2:
                raise PermissionError("held open")
            real_write(path, data)

        update.write_file = flaky
        try:
            code, out = self.run_update()
        finally:
            update.write_file = real_write
        self.assertEqual(code, 2, out)
        self.assertIn("resumes", out)
        code, out = self.run_update()
        self.assertEqual(code, 0, out)
        self.assertNotIn("edited by hand", out)
        expected = {k: v.encode("utf-8") if isinstance(v, str) else v for k, v in newer.items()}
        for rel, data in expected.items():
            self.assertEqual((self.dest / rel).read_bytes(), data, rel)

    def test_bootstrap_without_dest_is_a_clear_error(self):
        source = (ROOT / "tools" / "update.py").read_bytes()
        err = io.StringIO()
        namespace = {"__name__": "bootstrap"}
        exec(compile(source, "update.py", "exec"), namespace)
        namespace.pop("__file__", None)
        with contextlib.redirect_stderr(err):
            code = namespace["main"]([])
        self.assertEqual(code, 2)
        self.assertIn("--dest", err.getvalue())

    def test_check_with_source(self):
        self.run_update()
        code, out = self.run_update("--check")
        self.assertEqual(code, 0, out)
        self.assertIn("up to date", out)

    # -- a new major version is installed only when --ref (or --source) says so

    def set_installed(self, version, hash_="000000000000"):
        """Make the installed copy look like an older release (its files stay as they are)."""
        manifest = json.loads((self.dest / "files.json").read_text(encoding="utf-8"))
        manifest["version"], manifest["hash"] = version, hash_
        (self.dest / "files.json").write_text(json.dumps(manifest), encoding="utf-8")

    def run_latest(self, *extra, latest="2.0.0"):
        """update.py against a pretend GitHub whose newest release is ``latest``. Returns (code, output,
        the URLs fetched). The archive is this repository's bundle whatever the number says."""
        urls = []
        archive = self.archive.read_bytes()

        def fetch(url):
            urls.append(url)
            if url.endswith("/files.json"):
                return self.bundle["files.json"].encode("utf-8")
            build = json.loads(self.bundle["files.json"])["hash"] if latest == self.version else "abc123def456"
            return f"ThemeForge {latest} {build}\n".encode() if "raw.githubusercontent" in url else archive

        real, update.fetch = update.fetch, fetch
        try:
            code, out = quiet(update.main, ["--dest", str(self.dest), *extra])
        finally:
            update.fetch = real
        return code, out, urls

    def test_a_new_major_is_not_installed_without_ref(self):
        self.run_update()
        self.set_installed("1.4.0")
        before = {p.relative_to(self.dest).as_posix(): p.read_bytes() for p in self.dest.rglob("*") if p.is_file()}
        code, out, urls = self.run_latest()
        self.assertEqual(code, 1, out)
        self.assertIn("1.4.0 -> 2.0.0 is a major release: read CHANGELOG.md "
                      "(https://github.com/LaserLloyd/ThemeForge/blob/main/CHANGELOG.md), then rerun with --ref v2.0.0", out)
        self.assertEqual([u for u in urls if "codeload" in u], [])             # not even downloaded
        self.assertEqual({p.relative_to(self.dest).as_posix(): p.read_bytes()
                          for p in self.dest.rglob("*") if p.is_file()}, before)  # nothing written
        code, out, _ = self.run_latest("--force")                              # --force is not the yes
        self.assertEqual(code, 1, out)
        self.assertIn("is a major release", out)

    def test_check_reports_a_major_as_an_available_update(self):
        self.run_update()
        self.set_installed("1.4.0")
        code, out, urls = self.run_latest("--check")
        self.assertEqual(code, 1, out)
        self.assertIn("update available", out)
        self.assertIn("1.4.0 -> 2.0.0 is a major release", out)
        self.assertIn("--ref v2.0.0", out)
        shutil.rmtree(self.dest)
        self.run_update()
        code, out, _ = self.run_latest("--check", latest=self.version)
        self.assertEqual((code, "major" in out, "up to date" in out), (0, False, True), out)

    # -- the copy itself: "up to date" and "whole" are never said of a copy that is not

    @property
    def version(self):
        return json.loads(self.bundle["files.json"])["version"]

    def assertDamaged(self, what):
        """Every way of asking says no: offline, against GitHub, and against an archive."""
        for name, (code, out) in {
            "--verify": quiet(update.main, ["--dest", str(self.dest), "--verify"]),
            "--check": self.run_latest("--check", latest=self.version)[:2],
            "--check --source": self.run_update("--check"),
        }.items():
            with self.subTest(what=what, asked=name):
                self.assertEqual(code, 1, out)
                self.assertNotIn("up to date", out)
                self.assertNotIn("whole and unaltered", out)

    def test_a_whole_copy_verifies_without_the_network(self):
        self.run_update()
        code, out = quiet(update.main, ["--dest", str(self.dest), "--verify"])
        self.assertEqual((code, "whole and unaltered" in out), (0, True), out)
        code, out = quiet(update.main, ["--dest", str(self.base / "nowhere"), "--verify"])
        self.assertEqual(code, 1, out)

    def test_a_half_copied_bundle_is_never_up_to_date_and_a_rerun_completes_it(self):
        self.run_update()
        (self.dest / "ui-components.css").unlink()
        shutil.rmtree(self.dest / "locales")
        self.assertDamaged("two parts missing")
        code, out = self.run_update()
        self.assertEqual(code, 0, out)
        self.assertNotIn("already up to date", out)
        self.assertEqual(sync.folder_drift(self.dest, self.bundle), [])

    def test_an_altered_file_is_found_even_when_files_json_was_altered_to_match(self):
        self.run_update()
        css = self.dest / "ui-theme.css"
        css.write_text(css.read_text(encoding="utf-8") + "/* altered */\n", encoding="utf-8")
        self.assertDamaged("altered")
        manifest = json.loads((self.dest / "files.json").read_text(encoding="utf-8"))
        manifest["files"]["ui-theme.css"] = update.digest(css.read_bytes())
        (self.dest / "files.json").write_text(json.dumps(manifest), encoding="utf-8")
        self.assertDamaged("altered, table rewritten")
        code, out = self.run_update()
        self.assertEqual(code, 1, out)
        self.assertIn("edited by hand: ui-theme.css", out)
        self.assertEqual(self.run_update("--force")[0], 0)
        self.assertEqual(sync.folder_drift(self.dest, self.bundle), [])

    def test_two_versions_mixed_do_not_verify(self):
        self.run_update()
        (self.dest / "VERSION").write_text("ThemeForge 2.0.0 5df07280a9fe\n", encoding="utf-8")
        manifest = json.loads((self.dest / "files.json").read_text(encoding="utf-8"))
        manifest["files"]["VERSION"] = update.digest((self.dest / "VERSION").read_bytes())
        (self.dest / "files.json").write_text(json.dumps(manifest), encoding="utf-8")
        self.assertDamaged("VERSION from another release")

    def test_a_copy_with_chosen_adapters_is_whole(self):
        self.run_update()
        for path in (self.dest / "adapters").iterdir():
            path.unlink()
        manifest = json.loads((self.dest / "files.json").read_text(encoding="utf-8"))
        manifest["files"] = {k: v for k, v in manifest["files"].items() if not k.startswith("adapters/")}
        manifest["subset"] = {"adapters": []}
        (self.dest / "files.json").write_text(json.dumps(manifest), encoding="utf-8")
        self.assertEqual(quiet(update.main, ["--dest", str(self.dest), "--verify"])[0], 0)
        self.assertEqual(self.run_latest("--check", latest=self.version)[0], 0)
        self.assertEqual(self.run_update("--check")[0], 0)

    def test_a_download_cut_short_or_oversized_is_a_plain_error(self):
        whole = self.archive.read_bytes()
        for size in (10, len(whole) // 2):
            with self.subTest(size=size):
                self.archive.write_bytes(whole[:size])
                code, out = self.run_update()
                self.assertEqual(code, 2, out)
                self.assertIn("error:", out)
                self.assertFalse(self.dest.exists() and any(self.dest.iterdir()), "nothing may be written")
        self.archive.write_bytes(whole)
        real, update.MAX_BYTES = update.MAX_BYTES, 1000
        try:
            code, out = self.run_update()
        finally:
            update.MAX_BYTES = real
        self.assertEqual((code, "refusing it" in out), (2, True), out)

    # -- a copy newer than the latest release (from a checkout, or a release not published yet)

    def test_a_copy_newer_than_the_latest_release_is_left_alone(self):
        self.run_update()
        before = {p: p.read_bytes() for p in self.dest.rglob("*") if p.is_file()}
        for extra in ([], ["--check"], ["--force"]):
            with self.subTest(extra=extra):
                code, out, urls = self.run_latest(*extra, latest="2.0.1")
                self.assertEqual(code, 0, out)
                self.assertIn("newer than the latest published release (2.0.1)", out)
                self.assertNotIn("update available", out)
                self.assertEqual([u for u in urls if "codeload" in u], [])
        self.assertEqual({p: p.read_bytes() for p in self.dest.rglob("*") if p.is_file()}, before)
        code, out, urls = self.run_latest("--ref", "v2.0.1", latest="2.0.1")  # named: the deliberate way back
        self.assertTrue([u for u in urls if u.endswith("/v2.0.1")], urls)
        self.assertNotIn("nothing to update", out)

    def test_a_damaged_copy_newer_than_the_latest_release_is_not_called_fine(self):
        self.run_update()
        (self.dest / "ui-components.css").unlink()
        for extra in ([], ["--check"]):
            with self.subTest(extra=extra):
                code, out, _ = self.run_latest(*extra, latest="2.0.1")
                self.assertEqual((code, "2.0.1 cannot repair it" in out), (1, True), out)
        self.assertFalse((self.dest / "ui-components.css").exists())

    def test_an_app_file_at_a_path_the_new_release_adds_is_not_overwritten(self):
        self.run_update()
        table = self.dest / "files.json"
        manifest = json.loads(table.read_text(encoding="utf-8"))
        del manifest["files"]["ui-layered-nobase.css"]  # an older release did not have it
        manifest["version"], manifest["hash"] = "2.0.1", "000000000000"
        table.write_text(json.dumps(manifest), encoding="utf-8")
        mine = self.dest / "ui-layered-nobase.css"
        mine.write_text("/* the app's */", encoding="utf-8")
        code, out = self.run_update()
        self.assertEqual((code, "ui-layered-nobase.css" in out), (1, True), out)
        self.assertEqual(mine.read_text(encoding="utf-8"), "/* the app's */")

    def test_a_copy_of_chosen_files_is_left_to_vendor(self):
        self.run_update()
        table = self.dest / "files.json"
        manifest = json.loads(table.read_text(encoding="utf-8"))
        manifest.update(version="2.0.1", hash="000000000000", subset={"files": ["ui-theme.css"]})
        table.write_text(json.dumps(manifest), encoding="utf-8")
        for extra in ([], ["--force"]):
            code, out = self.run_update(*extra)
            self.assertEqual((code, "forgeui vendor" in out), (1, True), out)
        self.assertEqual(table.read_text(encoding="utf-8"), json.dumps(manifest))
        code, out = quiet(update.main, ["--dest", str(self.dest), "--verify"])
        self.assertEqual((code, "forgeui vendor" in out), (1, True), out)

    def test_an_overlay_in_a_copy_of_chosen_files_is_not_an_edit(self):
        self.run_update()
        table = self.dest / "files.json"
        manifest = json.loads(table.read_text(encoding="utf-8"))
        del manifest["files"]["ui-components.css"]
        manifest["subset"] = {"files": ["ui-theme.css"]}
        table.write_text(json.dumps(manifest), encoding="utf-8")
        (self.dest / "ui-components.css").write_text("/* the app's overlay */", encoding="utf-8")
        code, out = self.run_update("--check")
        self.assertEqual((code, "up to date" in out), (0, True), out)

    def test_an_edit_is_not_lost_with_files_json_and_force_repairs_the_table(self):
        for damage in (None, '{"files": {'):
            with self.subTest(damage=damage):
                self.run_update("--force")
                table, css = self.dest / "files.json", self.dest / "ui-theme.css"
                table.unlink() if damage is None else table.write_text(damage, encoding="utf-8")
                css.write_text("/* mine */", encoding="utf-8")
                code, out = quiet(update.main, ["--dest", str(self.dest), "--verify"])
                self.assertEqual((code, "DAMAGED" in out), (1, True), out)
                self.assertEqual(self.run_update()[0], 1)
                self.assertEqual(css.read_text(encoding="utf-8"), "/* mine */")
                self.assertEqual(self.run_update("--force")[0], 0)
                self.assertEqual(sync.folder_drift(self.dest, self.bundle), [])

    def test_versions_compare_as_numbers(self):
        self.assertTrue(update.is_newer("2.10.0", "2.9.9"))
        for a, b in (("2.1.0", "2.1.0"), ("2.0.1", "2.1.0"), ("", "2.1.0"), ("20261201", "2.1.0")):
            self.assertFalse(update.is_newer(a, b), (a, b))

    def test_another_build_of_the_same_version_is_not_up_to_date(self):
        self.run_update()
        def check(tagged, manifest=None):
            def stamp(repo, ref):  # main moved on after the tag: its stamp decides nothing
                if ref != "main" and not tagged:
                    raise update.UpdateError("HTTP 500")
                return self.version, "ffffffffffff" if ref == "main" else tagged
            with mock.patch.object(update, "remote_stamp", stamp), \
                    mock.patch.object(update, "remote_manifest", return_value=manifest):
                code, out, _ = self.run_latest("--check", latest=self.version)
            return code, "another build" in out, "not compared" in out
        ours = json.loads(self.bundle["files.json"])
        self.assertEqual(check("abc123def456"), (1, True, False))
        self.assertEqual(check(ours["hash"]), (0, False, False))
        self.assertEqual(check(None, ours), (0, False, False))
        self.assertEqual(check(None), (0, False, True))

    def test_a_first_install_that_stopped_early_resumes(self):
        self.dest.mkdir(parents=True)
        (self.dest / "README.md").write_bytes(self.bundle["README.md"].encode("utf-8"))
        code, out = self.run_update()
        self.assertEqual(code, 0, out)
        self.assertEqual(sync.folder_drift(self.dest, self.bundle), [])

    def test_an_explicit_ref_or_source_is_the_yes_to_a_major(self):
        self.run_update()
        self.set_installed("1.4.0")
        code, out, urls = self.run_latest("--ref", "v2.0.0")
        self.assertEqual(code, 0, out)
        self.assertNotIn("major", out)
        self.assertTrue(any("codeload" in u and u.endswith("/v2.0.0") for u in urls), urls)
        self.assertEqual(sync.folder_drift(self.dest, self.bundle), [])
        self.set_installed("1.4.0")
        code, out = self.run_update()                                          # --source
        self.assertEqual(code, 0, out)
        self.assertEqual(json.loads((self.dest / "files.json").read_text(encoding="utf-8"))["version"],
                         json.loads(self.bundle["files.json"])["version"])

    def test_minor_patch_and_first_installs_are_not_held_back(self):
        self.run_update()
        for installed, latest in (("2.0.0", "2.1.0"), ("2.0.0", "2.0.1"), ("1.2.0", "1.3.0")):
            with self.subTest(installed=installed, latest=latest):
                self.set_installed(installed)
                code, out, urls = self.run_latest(latest=latest)
                self.assertEqual(code, 0, out)
                self.assertNotIn("major", out)
                self.assertTrue(any("codeload" in u for u in urls), urls)
        shutil.rmtree(self.dest)
        code, out, _ = self.run_latest()                                       # nothing installed yet
        self.assertEqual(code, 0, out)

    def test_the_major_guard_reads_a_copy_that_has_no_files_json(self):
        self.dest.mkdir(parents=True)
        (self.dest / "VERSION").write_text("ThemeForge 1.1.0 abc\n", encoding="utf-8")
        self.assertEqual(self.run_latest()[0], 1)
        # a date-stamped copy has no major version to compare
        (self.dest / "VERSION").write_text("ui-theme 2026-09-24 638060cc7dc6\n", encoding="utf-8")
        self.assertEqual(self.run_latest()[0], 0)



class ExampleTests(unittest.TestCase):
    """The FastAPI example renders and serves the theme (skipped without FastAPI)."""

    def test_fastapi_example(self):
        try:
            from fastapi.testclient import TestClient  # noqa: F401
        except ImportError:
            self.skipTest("fastapi not installed")
        import sys
        sys.path.insert(0, str(ROOT / "examples" / "fastapi-jinja"))
        try:
            spec = importlib.util.spec_from_file_location("example_app", ROOT / "examples" / "fastapi-jinja" / "app.py")
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
        finally:
            sys.path.pop(0)
        client = TestClient(module.app)
        page = client.get("/")
        self.assertEqual(page.status_code, 200)
        self.assertLess(page.text.index("ui-theme.js"), page.text.index("ui-theme-base.css"))
        self.assertLess(page.text.index("app.css"), page.text.index("ui-theme/ui-theme.css"))
        script = client.get("/static/ui-theme/ui-theme.js")
        self.assertEqual(script.headers.get("cache-control"), "no-cache")


class PartStylesheetTests(unittest.TestCase):
    def test_each_part_says_truly_whether_it_has_a_stylesheet(self):
        # A part that says it has one, and has none, warns about a missing file on every page that loads it.
        parts = sorted((ROOT / "src" / "parts").glob("ui-*.js"))
        self.assertGreater(len(parts), 15)
        for part in parts:
            said = re.findall(r"UI\.part\('[\w-]+', /\*@version\*/'', (true|false)\)", part.read_text(encoding="utf-8"))
            self.assertEqual(said, ["true" if part.with_suffix(".css").exists() else "false"], part.name)


class VendorFolderTests(unittest.TestCase):
    def test_other_peoples_files_are_unchanged_and_carry_their_license(self) -> None:
        for source in (ROOT / "vendor").glob("*/SOURCE.json"):
            told = json.loads(source.read_text(encoding="utf-8"))
            have = {p.name for p in source.parent.iterdir()} - {"SOURCE.json"}
            self.assertEqual(have, set(told["files"]))
            self.assertIn("LICENSE", have)
            for name, facts in told["files"].items():
                self.assertEqual(hashlib.sha256((source.parent / name).read_bytes()).hexdigest(), facts["sha256"], name)

    def test_the_part_asks_for_files_that_are_there(self) -> None:
        named = re.findall(r"'([\w.-]+\.(?:mjs|bin))'", (ROOT / "src" / "parts" / "ui-lips.js").read_text(encoding="utf-8"))
        self.assertEqual(len(named), 3)
        for name in named:
            self.assertTrue((ROOT / "vendor" / "headaudio" / name).is_file(), name)


class PreviewImageTests(unittest.TestCase):
    def test_the_preview_redirect_does_not_name_the_container_port(self) -> None:
        """`/` must redirect with a relative Location (/specimen/), so the redirect keeps working
        when the container's port 8080 is published on a different host port."""
        dockerfile = (ROOT / "Dockerfile").read_text(encoding="utf-8")
        self.assertIn("absolute_redirect off;", dockerfile)
        self.assertIn("location = / { return 302 /specimen/; }", dockerfile)


if __name__ == "__main__":
    unittest.main()
