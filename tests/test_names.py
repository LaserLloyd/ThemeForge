"""The list of public names, and the size of the pages an assistant reads. Standard library only."""

import importlib.util
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("public_names", ROOT / "tools" / "public_names.py")
names = importlib.util.module_from_spec(spec)
spec.loader.exec_module(names)

OLD = {"2.1.0": {"token": ["--a", "--b"]}}


class NameTests(unittest.TestCase):
    def test_new_names_are_added_and_unreleased_ones_may_change(self):
        first = names.grow(OLD, {"token": {"--a", "--b", "--c"}}, "2.2.0")
        self.assertEqual(first["2.2.0"], {"token": ["--c"]})
        again = names.grow(first, {"token": {"--a", "--b", "--d"}}, "2.2.0")
        self.assertEqual(again["2.2.0"], {"token": ["--d"]})
        self.assertEqual(names.problems(first, {}, {"token": {"--a", "--b", "--d"}}, "2.2.0"), [])

    def test_a_released_name_cannot_go_quietly(self):
        now = {"token": {"--a"}}
        self.assertEqual(names.grow(OLD, now, "2.2.0"), OLD)
        self.assertIn("the token --b (public since 2.1.0) is gone", names.problems(OLD, {}, now, "2.2.0")[0])

    def test_removal_needs_a_major_version_unless_it_was_internal(self):
        now = {"token": {"--a"}}
        minor = {"2.2.0": {"removed": {"--b": "--a"}}}
        self.assertIn("needs a new major", names.problems(OLD, minor, now, "2.2.0")[0])
        self.assertEqual(names.problems(OLD, {"3.0.0": {"removed": {"--b": "--a"}}}, now, "3.0.0"), [])
        self.assertEqual(names.problems(OLD, {"2.2.0": {"internal": ["--b"]}}, now, "2.2.0"), [])

    def test_versions_stay_in_order(self):
        ledger = names.grow({"2.10.0": {"token": ["--b"]}, "2.9.0": {"token": ["--a"]}}, {"token": {"--a", "--b", "--c"}}, "2.11.0")
        self.assertEqual(list(ledger), ["2.9.0", "2.10.0", "2.11.0"])
        self.assertEqual(json.loads(names.dump(ledger)), ledger)

    def test_every_kind_is_found_in_the_bundle(self):
        bundle = {p.relative_to(ROOT / "ui-theme").as_posix(): p.read_text(encoding="utf-8")
                  for p in (ROOT / "ui-theme").rglob("*") if p.is_file()}
        found = names.collect(bundle)
        self.assertEqual([k for k, v in found.items() if not v], [])
        for kind, name in (("token", "--accent"), ("class", "ui-btn--primary"), ("script", "UIComponents.toast"),
                           ("tag", "ui-window"), ("event", "ui-minimise"), ("word", "cancel"), ("theme", "glacier"),
                           ("icon", "settings"), ("attribute", "data-palette")):
            self.assertIn(name, found[kind])


class PageSizeTests(unittest.TestCase):
    """An assistant reads one of these instead of the source, so they stay short."""

    def test_part_pages(self):
        for page in sorted((ROOT / "docs" / "parts").glob("*.md")):
            with self.subTest(page.name):
                self.assertLessEqual(page.stat().st_size, 5120, "split it, or cut what the reader can see in the code")

    def test_every_script_method_a_page_names_exists(self):
        types = (ROOT / "src" / "ui-theme.d.ts").read_text(encoding="utf-8")
        for page in sorted((ROOT / "docs" / "parts").glob("*.md")):
            for method in set(re.findall(r"UIComponents\.(\w+)", page.read_text(encoding="utf-8"))):
                with self.subTest(f"{page.name}: {method}"):
                    self.assertRegex(types, rf"\b{method}\??[(<:]")


if __name__ == "__main__":
    unittest.main()
