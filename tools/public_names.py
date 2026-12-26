#!/usr/bin/env python3
"""The list of names apps may use, so that no release drops one by accident.

``src/names.json`` holds every public name with the version it first shipped in. ``sync_theme.py
build`` adds new names to it; ``sync_theme.py check`` fails when a listed name is no longer in the
bundle. A name that has not been released yet may still be changed freely.

To take a released name out, raise the major version and say in ``src/changes.json`` what to use
instead (an empty string when nothing replaces it). ``forgeui refresh`` reads the same file and
stops, with the file and line, at an app that still uses the name:

    { "3.0.0": { "removed": { "--old-name": "--new-name" } } }

A name that was never meant for apps goes under "internal" instead, in any version:

    { "2.4.0": { "internal": ["--helper"] } }

Standard library only.
"""

from __future__ import annotations

import json
import re

COMMENT = re.compile(r"/\*.*?\*/", re.S)


def collect(files: dict[str, str]) -> dict[str, set[str]]:
    """Every public name in a bundle, by kind."""
    css = COMMENT.sub("", "\n".join(t for n, t in files.items() if n.endswith(".css")))
    js = "\n".join(t for n, t in files.items() if n.endswith(".js"))
    script = set()
    for owner, body in re.findall(r"^  interface (\w+Api)\b[^{]*\{\n(.*?)^  \}", files.get("ui-theme.d.ts", ""), re.S | re.M):
        owner = owner.replace("Api", "").replace("UIThemeForge", "UITheme")
        script |= {f"{owner}.{m}" for m in re.findall(r"^    (?:readonly )?(\w+)\??[(<:]", body, re.M)}
    return {
        "attribute": set(re.findall(r"\[(data-[a-z][\w-]*)", css + js)),
        "class": set(re.findall(r"\.(ui-[a-zA-Z][\w-]*)", css)),
        "event": set(re.findall(r"(?:emit\(\w+, |EVENT = |CustomEvent\()'(ui-[\w-]+)'", js)),
        "file": set(files),
        "icon": set(re.findall(r'<symbol id="([\w-]+)"', files.get("icons.svg", ""))),
        "script": script,
        "tag": set(re.findall(r"customElements\.define\('([\w-]+)'", js)),
        "theme": {t["slug"] for t in json.loads(files.get("themes.json", '{"themes": []}'))["themes"]},
        "token": set(re.findall(r"(?<![\w-])(--[a-z][\w-]*)\s*:", css)),
        "word": set(json.loads(files.get("locales/en.json", "{}"))),
    }


def number(version: str) -> tuple[int, ...]:
    return tuple(int(n) for n in version.split("-")[0].split("."))


def grow(ledger: dict, now: dict[str, set[str]], version: str) -> dict:
    """The ledger with today's names in it. Names from this very version follow the bundle."""
    known = {(kind, n) for v, kinds in ledger.items() if v != version for kind, names in kinds.items() for n in names}
    fresh = {kind: sorted(n for n in names if (kind, n) not in known) for kind, names in sorted(now.items())}
    out = {v: k for v, k in ledger.items() if v != version}
    fresh = {k: v for k, v in fresh.items() if v}
    if fresh:
        out[version] = fresh
    return {v: out[v] for v in sorted(out, key=number)}


def problems(ledger: dict, changes: dict, now: dict[str, set[str]], version: str) -> list[str]:
    said: dict[str, str] = {}
    for v, entry in changes.items():
        said.update({n: v for n in [*entry.get("removed", {}), *entry.get("internal", [])]})
    bad = []
    for since, kinds in ledger.items():
        if since == version:
            continue
        for kind, names in kinds.items():
            for name in names:
                if name in now.get(kind, ()):
                    continue
                if name not in said:
                    bad.append(f"the {kind} {name} (public since {since}) is gone; put it back, or see tools/public_names.py")
                elif name not in changes[said[name]].get("internal", []) and number(said[name])[0] <= number(since)[0]:
                    bad.append(f"the {kind} {name} is removed in {said[name]}: that needs a new major version")
    return bad


def dump(ledger: dict) -> str:
    """One kind to a line, so a diff shows what a release adds."""
    out = []
    for v, kinds in ledger.items():
        out.append(f'  "{v}": {{\n' + ",\n".join(f'    "{k}": {json.dumps(n)}' for k, n in kinds.items()) + "\n  }")
    return "{\n" + ",\n".join(out) + "\n}\n"
