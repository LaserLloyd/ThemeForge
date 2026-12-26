#!/usr/bin/env python3
"""Build the drop-in theme bundle, and check that the generated files are current.

    python tools/sync_theme.py build      regenerate ui-theme/, tokens/ and the generated docs
    python tools/sync_theme.py check      exit 1 if any generated file is stale
    python tools/sync_theme.py list       the themes

Apps get a copy of the bundle with `python -m forgeui vendor`, driven by a forgeui.json manifest
that lives in each app's own repository (docs/THEME_SYSTEM.md). The machine-local app registry
and `sync_theme.py install` were removed in 2.0.

Everything an app needs is ONE folder, ui-theme/ at the repository root. It
is generated from src/ and adapters/ and is the same bytes for every app;
each app sets its own options (themes, default, storage key) as data-*
attributes on the <script> tag that loads ui-theme.js. So an update is a new
copy of the folder: `ui-theme/update.py` inside any copy pulls one from
GitHub, and `python -m forgeui vendor` copies it into an app repository from a manifest.

What build writes into ui-theme/:
  ui-theme.js         the runtime with the theme registry; a blocking <script> in <head>
  ui-theme-base.css   element layer (src/css/theme-base.css section C) + text standard (text.css)
  ui-components.css   component classes (src/css/components.css + the right-to-left icon rule)
  ui-layered.css      optional entry: the three stylesheets in cascade layers (tf.base < tf.components < tf.themes)
  ui-layered-nobase.css  the same without the base layer, for an app with base styles of its own
  ui-components.js    dialog, toast and icon helpers (src/ui-components.js + the emoji map)
  ui-theme.d.ts       TypeScript declarations for the two globals (src/ui-theme.d.ts + icon names)
  icons.svg           the icon sprite, one <symbol> per icon (src/icons)
  icons.json          the icon names, labels and the emoji each stands for
  ui-icon-masks.css   optional: every icon as a --ui-mask-<name> data URL, for CSS masks
  icons-LICENSE.txt   the icons' license: MIT-0 like the rest, no conditions (the repository LICENSE)
  ui-theme.css        tokens: Purple's :root, every theme block, locale overrides
  adapters/           framework adapters (adapters/*.css, *.js)
  locales/            words ui-components.js puts on the page, one JSON file per language (src/locales)
  themes.json         the registry, for server-side pickers
  update.py           the installer/updater (tools/update.py)
  README.md           how to use the folder (src/bundle-README.md)
  VERSION             "ThemeForge <version> <hash>"
  files.json          sha256 of every file above (LF line endings), read by update.py

Standard library only.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
CSS = SRC / "css"
ADAPTERS = ROOT / "adapters"
BUNDLE = ROOT / "ui-theme"
TOKENS = ROOT / "tokens"
DOCS = ROOT / "docs"

NAME = "ThemeForge"
REPO = "LaserLloyd/ThemeForge"
BASE_SLUG = "purple"
GROUNDS = {"oled", "dark", "light"}
SETS = {"core", "opt-in"}
SEMVER = re.compile(r"^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$")
REGISTRY_RE = re.compile(r"/\*@registry\*/.*?/\*@end-registry\*/", re.S)
VERSION_RE = re.compile(r"/\*@version\*/'[^']*'")
SECTION_C = "C. THEME-AGNOSTIC LAYER"
LOCALE_START = "/* ---- Locale overrides"
LOCALE_END = "/* ---- highlight.js 11 mapping"
MANIFEST = "files.json"


class SyncError(Exception):
    pass


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def lf(text: str) -> str:
    return text.replace("\r\n", "\n")


# ---------------------------------------------------------------- registry


def load_registry() -> dict:
    data = json.loads(read(SRC / "themes.json"))
    if not SEMVER.match(str(data.get("version", ""))):
        raise SyncError("themes.json: version must be semver, e.g. 1.0.0")
    seen = set()
    for t in data["themes"]:
        for key in ("slug", "name", "family", "ground", "colorScheme", "themeColor", "set", "swatch"):
            if not t.get(key):
                raise SyncError(f"themes.json: {t.get('slug', '?')} is missing {key}")
        if t["slug"] in seen:
            raise SyncError(f"themes.json: duplicate slug {t['slug']}")
        seen.add(t["slug"])
        if t["ground"] not in GROUNDS:
            raise SyncError(f"themes.json: {t['slug']} ground must be one of {sorted(GROUNDS)}")
        if t["set"] not in SETS:
            raise SyncError(f"themes.json: {t['slug']} set must be one of {sorted(SETS)}")
        if t["slug"] == BASE_SLUG:
            if t.get("css"):
                raise SyncError("themes.json: purple is the :root base and has no css file")
        elif not t.get("css") or not (CSS / t["css"]).is_file():
            raise SyncError(f"themes.json: {t['slug']} css file not found in src/css")
        elif f'[data-palette="{t["slug"]}"]' not in read(CSS / t["css"]):
            raise SyncError(f'{t["css"]} has no [data-palette="{t["slug"]}"] block')
    if BASE_SLUG not in seen:
        raise SyncError("themes.json: the purple base theme is required")
    return data


def runtime_registry(data: dict) -> list[dict]:
    keys = ("slug", "name", "family", "ground", "colorScheme", "themeColor", "set", "swatch", "fonts",
            "contrastProfile")
    defaults = {"fonts": [], "contrastProfile": "standard"}
    return [{k: t.get(k, defaults[k]) if k in defaults else t[k] for k in keys} for t in data["themes"]]


def render_runtime(data: dict) -> str:
    source = read(SRC / "ui-theme.js")
    if len(REGISTRY_RE.findall(source)) != 1 or len(VERSION_RE.findall(source)) != 1:
        raise SyncError("src/ui-theme.js needs exactly one /*@registry*/[]/*@end-registry*/ and one /*@version*/''")
    rows = ",\n    ".join(json.dumps(t, separators=(", ", ": ")) for t in runtime_registry(data))
    block = "/*@registry*/[\n    " + rows + "\n  ]/*@end-registry*/"
    source = REGISTRY_RE.sub(lambda _m: block, source)
    return VERSION_RE.sub(lambda _m: f"/*@version*/'{data['version']}'", source)


# ---------------------------------------------------------------- theme-base split


def split_base(text: str) -> tuple[str, str, str]:
    """Return (sections A+B, section C without locale, locale block)."""
    lines = text.splitlines(keepends=True)
    hits = [i for i, line in enumerate(lines) if SECTION_C in line]
    if len(hits) != 1 or hits[0] == 0 or not lines[hits[0] - 1].lstrip().startswith("/* ===="):
        raise SyncError(f"theme-base.css: expected one '{SECTION_C}' banner")
    start = hits[0] - 1
    tokens = "".join(lines[:start])
    layer = "".join(lines[start:])
    a, b = layer.find(LOCALE_START), layer.find(LOCALE_END)
    if a < 0 or b < a:
        raise SyncError("theme-base.css: locale block markers not found in section C")
    return tokens, layer[:a] + layer[b:], layer[a:b]


# ---------------------------------------------------------------- design tokens (DTCG)
#
# tokens/<slug>.json follow the W3C Design Tokens Community Group format
# (Format Module 2025.10). Every theme file holds every token, Purple's values
# overlaid with the theme's own. A value the format has a type for is typed:
# colours as srgb components, px/rem dimensions, ms durations, cubic-bezier
# easings, font families, font weights, numbers and box shadows. A token whose
# whole value is var(--x) becomes an alias, {group.x}. Values the format has
# no type for (em letter spacing, gradients, filters, the comma triple
# --accent-rgb) are not tokens there: they are listed with their CSS text
# under $extensions["com.laserlloyd.themeforge"].css.

EXTENSION = "com.laserlloyd.themeforge"
COMMENT = re.compile(r"/\*.*?\*/", re.S)
DECLARATION = re.compile(r"(--[\w-]+)\s*:\s*([^;{}]*);")
BANNER = re.compile(r"^\s*/\*\s*(?:-{2,}\s*)?([A-Z][^*:.(—]*?)\s*(?:[—(:.].*?)?(?:-{2,}\s*)?(?:\*/)?\s*$")
ALIAS = re.compile(r"^var\(\s*(--[\w-]+)\s*\)$")
DIMENSION = re.compile(r"^(-?\d*\.?\d+)(px|rem)$")
DURATION = re.compile(r"^(\d*\.?\d+)(ms|s)$")
NUMBER = re.compile(r"^-?\d*\.?\d+$")
CUBIC = re.compile(r"^cubic-bezier\(([^()]*)\)$")
SHADOW = re.compile(r"^(inset\s+)?(-?[\d.]+(?:px)?)\s+(-?[\d.]+(?:px)?)\s+([\d.]+(?:px)?)\s+(?:(-?[\d.]+px)\s+)?(\S.*)$")


def contrast_module():
    spec = importlib.util.spec_from_file_location("check_contrast", ROOT / "tools" / "check_contrast.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def names_module():
    spec = importlib.util.spec_from_file_location("public_names", ROOT / "tools" / "public_names.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def name_ledger(data: dict, bundle: dict[str, str]) -> tuple[str, list[str]]:
    """src/names.json as it should be, and the names that went missing without a word."""
    names = names_module()
    path, now = SRC / "names.json", names.collect(bundle)
    ledger = json.loads(read(path)) if path.is_file() else {}
    changes = json.loads(bundle.get("changes.json", "{}"))
    return names.dump(names.grow(ledger, now, data["version"])), names.problems(ledger, changes, now, data["version"])


def root_blocks(css: str) -> list[str]:
    """The bodies of every `:root {` block, comments kept (they name the groups)."""
    out = []
    for m in re.finditer(r":root\s*\{", css):
        depth, i = 1, m.end()
        while depth and i < len(css):
            depth += {"{": 1, "}": -1}.get(css[i], 0)
            i += 1
        out.append(css[m.end():i - 1])
    return out


def token_groups(tokens_css: str) -> dict[str, str]:
    """token -> group, from the banner comments in theme-base.css's :root blocks
    (`/* ---- Surfaces ---- */`, `/* Geometry */`, ...): the banner's first
    words, up to any dash, colon, full stop or bracket."""
    groups: dict[str, str] = {}
    for body in root_blocks(tokens_css):
        group = "misc"
        for line in body.splitlines():
            stripped = line.strip()
            if stripped.startswith("/*") and not DECLARATION.search(stripped):
                m = BANNER.match(line)
                if m and len(m.group(1).split()) <= 4:
                    group = re.sub(r"[^a-z0-9]+", "-", m.group(1).lower()).strip("-")
            for name, _value in DECLARATION.findall(COMMENT.sub("", line)):
                groups.setdefault(name, group)
    return groups


def declarations(body: str) -> dict[str, str]:
    return {n: " ".join(v.split()) for n, v in DECLARATION.findall(COMMENT.sub("", body))}


def dtcg_color(cc, value: str):
    rgba = cc.parse_color(value)
    if rgba is None:
        return None
    r, g, b, a = rgba
    hex_ = "#%02x%02x%02x" % (round(r), round(g), round(b))
    return {"colorSpace": "srgb", "components": [round(r / 255, 4), round(g / 255, 4), round(b / 255, 4)],
            "alpha": round(a, 4), "hex": hex_}


def dtcg_dimension(text: str):
    m = DIMENSION.match(text)
    if not m:
        return {"value": 0, "unit": "px"} if text == "0" else None
    number = float(m.group(1))
    return {"value": int(number) if number.is_integer() else number, "unit": m.group(2)}


def dtcg_shadow(cc, value: str):
    layers = []
    depth, start = 0, 0
    parts = []
    for i, ch in enumerate(value):
        depth += {"(": 1, ")": -1}.get(ch, 0)
        if ch == "," and depth == 0:
            parts.append(value[start:i])
            start = i + 1
    parts.append(value[start:])
    for part in parts:
        m = SHADOW.match(part.strip())
        if not m:
            return None
        colour = dtcg_color(cc, m.group(6).strip())
        dims = [dtcg_dimension(x if x.endswith("px") or x == "0" else x + "px") for x in
                (m.group(2), m.group(3), m.group(4), m.group(5) or "0")]
        if colour is None or None in dims:
            return None
        layers.append({"color": colour, "offsetX": dims[0], "offsetY": dims[1], "blur": dims[2],
                       "spread": dims[3], "inset": bool(m.group(1))})
    return layers[0] if len(layers) == 1 else layers


def dtcg_token(cc, name: str, value: str):
    """(token or None). None means the format has no type for this value."""
    if name.startswith("--font-") and "," in value:
        return {"$type": "fontFamily", "$value": [p.strip().strip("'\"") for p in value.split(",")]}
    if name.startswith("--fw-") and NUMBER.match(value):
        return {"$type": "fontWeight", "$value": int(float(value))}
    duration = DURATION.match(value)
    if duration:
        number = float(duration.group(1))
        return {"$type": "duration", "$value": {"value": int(number) if number.is_integer() else number,
                                                "unit": duration.group(2)}}
    dimension = dtcg_dimension(value)
    if dimension:
        return {"$type": "dimension", "$value": dimension}
    cubic = CUBIC.match(value)
    if cubic:
        return {"$type": "cubicBezier", "$value": [float(x) for x in cubic.group(1).split(",")]}
    if NUMBER.match(value):
        return {"$type": "number", "$value": float(value) if "." in value else int(value)}
    if name.startswith("--shadow-") or name.startswith("--cta-shadow"):
        shadow = dtcg_shadow(cc, value)
        return {"$type": "shadow", "$value": shadow} if shadow else None
    colour = dtcg_color(cc, value) if "," not in value or value.lstrip().startswith(("rgb", "color-mix")) else None
    if colour:
        return {"$type": "color", "$value": colour}
    return None


def token_files(data: dict) -> dict[str, str]:
    cc = contrast_module()
    tokens_css, _layer, _locale = split_base(read(CSS / "theme-base.css"))
    groups = token_groups(tokens_css)
    base_props: dict[str, str] = {}
    for body in root_blocks(tokens_css):
        base_props.update(declarations(body))
    out = {}
    for t in data["themes"]:
        props = dict(base_props)
        if t.get("css"):
            props.update(cc.load_theme_own_props(read(CSS / t["css"]), t["slug"]))
            props = {k: " ".join(v.split()) for k, v in props.items()}
        resolved = {name: cc.resolve(name, props) or "" for name in props}
        typed: dict[str, dict] = {}
        untyped: dict[str, str] = {}
        for name in props:
            token = dtcg_token(cc, name, resolved[name])
            if token:
                typed[name] = token
            else:
                untyped[name] = resolved[name]
        doc: dict = {
            "$description": f"{t['name']}: {NAME} {data['version']} design tokens in the W3C DTCG format "
                            f"(Format Module 2025.10), generated from src/css. The CSS custom property for "
                            f"a token is --<token name>.",
            "$extensions": {EXTENSION: {
                "theme": {k: t[k] for k in ("slug", "name", "family", "ground", "colorScheme",
                                            "themeColor", "set")},
                "css": untyped,
            }},
        }
        for name, token in typed.items():
            alias = ALIAS.match(props[name])
            if alias and alias.group(1) in typed:
                target = alias.group(1)
                token = {"$type": typed[target]["$type"],
                         "$value": "{" + groups.get(target, "theme-specific") + "." + target[2:] + "}"}
            doc.setdefault(groups.get(name, "theme-specific"), {})[name[2:]] = token
        out[f"{t['slug']}.json"] = json.dumps(doc, indent=2, ensure_ascii=False) + "\n"
    return out


# ---------------------------------------------------------------- the drop-in bundle


def header(kind: str, body: str, version: str) -> str:
    return (
        f"/* GENERATED {kind}: {NAME} {version}, drop-in bundle (ui-theme/).\n"
        f"   https://github.com/{REPO} . Do not edit this copy: update the whole\n"
        f"   folder (python ui-theme/update.py) and keep app styles in the app.\n"
        f"   body sha256: {sha(body)[:16]} */\n"
    )


# ---------------------------------------------------------------- icons
#
# src/icons/icons.json lists the icon set; src/icons/svg/<name>.svg is each
# icon's source, drawn for ThemeForge on a 24px grid (MIT-0, like the rest). The
# build writes one sprite (ui-theme/icons.svg, a <symbol id="<name>"> per icon)
# and puts the emoji each icon stands for into ui-components.js.

ICONS = SRC / "icons"
#: A curated set, not a library: each icon is one an app draws. The cap keeps it that way.
ICON_LIMIT = 120
ICON_NAME = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
ICON_GROUPS = ("actions", "navigation", "status", "areas", "people", "system", "media", "reactions")
ICONS_RE = re.compile(r"/\*@icons\*/.*?/\*@end-icons\*/", re.S)
MATERIAL_NAME = re.compile(r"^[a-z0-9]+(?:_[a-z0-9]+)*$")
ICON_NAMES_RE = re.compile(r"/\*@icon-names\*/.*?/\*@end-icon-names\*/", re.S)
SVG_ROOT = re.compile(r"<svg\b([^>]*)>(.*)</svg>", re.S)
XML_COMMENT = re.compile(r"<!--.*?-->", re.S)
#: What every source icon's root element must say: the shape the sprite and .ui-icon assume.
ICON_ROOT = {"viewBox": "0 0 24 24", "fill": "none", "stroke": "currentColor", "stroke-width": "2",
               "stroke-linecap": "round", "stroke-linejoin": "round"}


def emoji_key(text: str) -> str:
    """An emoji as icons.json and UIComponents.iconFor() compare it: no variation
    selectors, no skin tone."""
    return re.sub("[︎️\U0001F3FB-\U0001F3FF]", "", text)


def load_icons() -> dict:
    data = json.loads(read(ICONS / "icons.json"))
    icons = data.get("icons") or {}
    if not icons or len(icons) > ICON_LIMIT:
        raise SyncError(f"src/icons/icons.json: the set holds {len(icons)} icons; keep it between 1 and {ICON_LIMIT}")
    owner: dict[str, str] = {}
    for name, entry in icons.items():
        if not ICON_NAME.match(name):
            raise SyncError(f"src/icons/icons.json: {name!r} is not a lower-case-kebab icon name")
        if not (ICONS / "svg" / f"{name}.svg").is_file():
            raise SyncError(f"src/icons/icons.json: {name} has no source file src/icons/svg/{name}.svg")
        if entry.get("group") not in ICON_GROUPS or not entry.get("label") or not entry.get("use"):
            raise SyncError(f"src/icons/icons.json: {name} needs a group ({', '.join(ICON_GROUPS)}), a label and a use")
        if not isinstance(entry.get("mirror", False), bool):
            raise SyncError(f"src/icons/icons.json: {name}: mirror is true or left out")
        for emoji in entry.get("emoji", []):
            key = emoji_key(emoji)
            if not key or key in owner:
                raise SyncError(f"src/icons/icons.json: {emoji} is listed under {owner.get(key, '?')} and {name}")
            owner[key] = name
        for material in entry.get("material", []):
            if not MATERIAL_NAME.match(material):
                raise SyncError(f"src/icons/icons.json: {name}: {material!r} is not a Material Icons name")
            if material in icons and material != name:
                raise SyncError(f"src/icons/icons.json: Material name {material} under {name} is the name of "
                                f"another icon; leave it out (forgeui.quasar_icon() takes either kind of name)")
            if "material:" + material in owner:
                raise SyncError(f"src/icons/icons.json: Material name {material} is listed under "
                                f"{owner['material:' + material]} and {name}")
            owner["material:" + material] = name
    extra = sorted(p.stem for p in (ICONS / "svg").glob("*.svg") if p.stem not in icons)
    if extra:
        raise SyncError(f"src/icons/svg/ holds {', '.join(extra)}, which icons.json does not list")
    return data


def icon_symbol(name: str) -> str:
    """One icon as a sprite <symbol>: the source's shapes and its root attributes moved
    onto the symbol. No stroke width and no style attribute (a strict style-src CSP blocks
    one when the sprite is inlined): the width comes from `.ui-icon { stroke-width:
    var(--icon-stroke, 2) }` on the outer <svg> and inherits into the <use>."""
    text = XML_COMMENT.sub("", read(ICONS / "svg" / f"{name}.svg"))
    m = SVG_ROOT.search(text)
    attrs = dict(re.findall(r'([\w:-]+)="([^"]*)"', m.group(1))) if m else {}
    wrong = [k for k, v in ICON_ROOT.items() if attrs.get(k) != v]
    if not m or wrong:
        raise SyncError(f"src/icons/svg/{name}.svg: not a 24px outline icon with a 2px round stroke "
                        f"({', '.join(wrong) or 'no <svg>'})")
    body = re.sub(r"\s+/>", "/>", re.sub(r">\s+<", "><", m.group(2).strip()))
    if re.search(r"<(?!/?(?:path|circle|rect|line|polyline|polygon|ellipse)\b)", body) or "style=" in body:
        raise SyncError(f"src/icons/svg/{name}.svg: only plain shapes are allowed in an icon")
    return (f'<symbol id="{name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" '
            f'stroke-linejoin="round">{body}</symbol>')


def icon_sprite(icons: dict, version: str) -> str:
    src = icons["source"]
    lines = ['<svg xmlns="http://www.w3.org/2000/svg">',
             f"<!-- GENERATED: {NAME} {version} icons ({len(icons['icons'])}), drawn for {src['name']}, "
             f"{src['license']}: use them any way you like, no notice needed. "
             f"Use: <svg class=\"ui-icon\"><use href=\"icons.svg#name\"/></svg> -->"]
    lines += [icon_symbol(name) for name in icons["icons"]]
    return "\n".join(lines) + "\n</svg>\n"


def icon_registry(icons: dict, version: str) -> str:
    out = {"name": NAME, "version": version, "sprite": "icons.svg", "source": icons["source"],
           "icons": {n: {k: e[k] for k in ("group", "label", "use", "emoji", "material", "mirror") if k in e} for n, e in icons["icons"].items()}}
    return json.dumps(out, indent=2, ensure_ascii=False) + "\n"


def mirror_css(icons: dict) -> str:
    """The rule that flips the icons marked mirror on a right-to-left page. It matches the
    sprite reference by its #name, so it works wherever the app serves icons.svg. A transform,
    not a scale property: an app rule that already flips its own icons replaces this one
    instead of flipping them back."""
    names = [n for n, e in icons["icons"].items() if e.get("mirror")]
    if not names:
        return ""
    refs = ", ".join(f'use[href$="#{n}"], use[href$="#ui-icon-{n}"]' for n in names)
    return ("\n/* ---- Right-to-left icons (generated from src/icons/icons.json, \"mirror\") -------------------------\n"
            "   Icons that point along the line of text flip on a right-to-left page; add\n"
            "   .ui-icon--no-mirror to keep one as drawn. Zero specificity: any transform the app\n"
            "   sets on the icon (a rotated disclosure chevron, its own flip) replaces this one,\n"
            "   as in 2.0. The #ui-icon- names are the ids of a sprite inlined from another origin. */\n\n"
            f":where(svg.ui-icon:dir(rtl):not(.ui-icon--no-mirror):has(> :is({refs}))) {{ transform: scaleX(-1); }}\n")


def icon_masks(icons: dict, version: str) -> str:
    """ui-icon-masks.css: every icon as a custom property holding a data: URL, for CSS that
    draws an icon as a mask (a pseudo-element, a list marker) where markup cannot hold an <svg>.
    The stroke is fixed at 2px (a mask cannot read --icon-stroke)."""
    out = [f"/* GENERATED by tools/sync_theme.py build ({NAME} {version}). Optional: load it only if you use it.",
           "   Every icon as a mask image, for places where markup cannot hold an <svg>:",
           "     .thing::before { content: \"\"; width: 1.25em; height: 1.25em; background: currentColor;",
           "                      mask: var(--ui-mask-send) center / contain no-repeat; }",
           "   The icon then takes the text colour like the sprite does. It does not mirror by itself on",
           "   a right-to-left page; flip the element with scale: -1 1 under :dir(rtl) where it points. */",
           ":root {"]
    for name in icons["icons"]:
        body = re.search(r'<symbol[^>]*>(.*)</symbol>', icon_symbol(name)).group(1)
        svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
               f'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{body}</svg>')
        data = svg.replace("%", "%25").replace("#", "%23").replace("<", "%3C").replace(">", "%3E").replace('"', "'")
        out.append(f'  --ui-mask-{name}: url("data:image/svg+xml,{data}");')
    return "\n".join(out) + "\n}\n"


LAYERED = """/* ui-layered.css: the ThemeForge stylesheets in cascade layers ({name} {version}).
   Load this one file in place of ui-theme-base.css, ui-components.css and ui-theme.css:

     <script src="ui-theme/ui-theme.js"></script>
     <link rel="stylesheet" href="ui-theme/ui-layered.css">
     <link rel="stylesheet" href="app.css">

   The layers are declared in this order, so a later one wins whatever the specificity:

     tf.base < tf.components < tf.themes

   and every rule the app writes outside a layer beats all three. That is the difference from
   the classic files: with them an app rule wins only when it loads later and is at least as
   specific; here any app rule wins. An app that puts its own CSS in layers declares them
   after these (@layer tf.base, tf.components, tf.themes, app;). Token values still come from
   tf.themes, so a theme's colours apply wherever a component reads them. */
@layer tf.base, tf.components, tf.themes;
@import url("ui-theme-base.css") layer(tf.base);
@import url("ui-components.css") layer(tf.components);
@import url("ui-theme.css") layer(tf.themes);
"""


LAYERED_NOBASE = """/* ui-layered-nobase.css: ui-layered.css without the base layer ({name} {version}).
   For an app that has element styles of its own (body, headings, links, scrollbars) and wants
   only the tokens and the .ui- components, with every unlayered app rule winning. The layers
   have the same names and order, so an app can move to ui-layered.css later. An unlayered
   reset (* { margin: 0; padding: 0 }) beats the components too: put it in a layer declared
   first (@layer reset, tf.base, tf.components, tf.themes;). */
@layer tf.base, tf.components, tf.themes;
@import url("ui-components.css") layer(tf.components);
@import url("ui-theme.css") layer(tf.themes);
"""

CONTROLS_START = "/* ---- Checkbox, radio, switch"
CONTROLS_END = "/* ---- Cards, wells and stats"
NATIVE = {
    ".ui-checkbox": 'input[type="checkbox"]:where(:not([role="switch"], [class*="ui-"]))',
    ".ui-radio": 'input[type="radio"]:where(:not([class*="ui-"]))',
    ".ui-switch": 'input[type="checkbox"][role="switch"]:where(:not([class*="ui-"]))',
}
NATIVE_CSS = """
/* ---- Plain controls (opt in) --------------------------------------------------------------------
   class="ui-native" on <html> or on one panel draws every plain checkbox, radio and
   role="switch" checkbox inside it like .ui-checkbox, .ui-radio and .ui-switch (the rules
   are generated from those), gives scrollbars the theme's colours, and makes [hidden] win over
   the app's own display rules. For markup you cannot give classes to: a form library,
   rendered markdown, an add-on's settings page. A control with a ui- class is left alone. */

.ui-native [hidden]:not([hidden="until-found"]) { display: none !important; }
:where(.ui-native, .ui-native *) { scrollbar-width: thin; scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track); }
"""


def native_controls(components: str) -> str:
    """The checkbox, radio and switch rules again, for plain inputs inside .ui-native."""
    if CONTROLS_START not in components or CONTROLS_END not in components:
        raise SyncError("components.css: the control section markers are missing")
    section = COMMENT.sub("", components[components.index(CONTROLS_START):components.index(CONTROLS_END)])
    out = [NATIVE_CSS]
    wanted = re.compile(r"\.ui-(checkbox|radio|switch)(?![\w-])")

    def swap(selector: str) -> str:
        return wanted.sub(lambda m: f".ui-native {NATIVE[m.group(0)]}", selector.strip())

    for selectors, body in re.findall(r"([^{}]+)\{([^{}]*)\}", section):
        parts = [s for s in split_selectors(selectors) if wanted.match(s.strip())]
        if parts:
            out.append(",\n".join(swap(s) for s in parts) + " {" + body + "}")
    every = [f".ui-native {NATIVE[c]}" for c in (".ui-checkbox", ".ui-radio", ".ui-switch")]
    marks = ", ".join(f"{s}::{p}" for s in every for p in ("before", "after"))
    out.append("@media (forced-colors: active) {\n  " + ", ".join(every)
               + " { appearance: auto; -webkit-appearance: auto; box-shadow: none; }\n  " + marks + " { content: none; }\n}")
    return "\n".join(out) + "\n"


def split_selectors(text: str) -> list[str]:
    """Split a selector list on its top-level commas (not those inside :not(...) or [...])."""
    parts, depth, current = [], 0, ""
    for ch in text:
        depth += ch in "(["
        depth -= ch in ")]"
        if ch == "," and not depth:
            parts.append(current)
            current = ""
        else:
            current += ch
    return [*parts, current]


KEYFRAMES = re.compile(r"@keyframes ([\w-]+)\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}")


def keyframes_for(components: str, base: str) -> str:
    """The base layer's @keyframes that the components use, repeated in ui-components.css, so
    a spinner turns on a page that does not load the base layer (or failed to)."""
    used = set(re.findall(r"animation(?:-name)?:\s*(ui-[\w-]+)", components))
    found = {m.group(1): m.group(0) for m in KEYFRAMES.finditer(base)}
    if used - set(found):
        raise SyncError(f"components.css animates with {sorted(used - set(found))}, not in theme-base.css")
    return ("\n/* Animations, as in ui-theme-base.css (generated), for pages without it. */\n"
            + "\n".join(re.sub(r"\s+", " ", found[n]) for n in sorted(used)) + "\n")


def file_mark(name: str, version: str) -> str:
    """The release a stylesheet belongs to, readable from a page: ui-components.js compares the
    marks once and says so when files of two releases are mixed (a stale cache, half a copy)."""
    return f'\n:root {{ --ui-file-{name}: "{version}"; }}\n'


def icon_license(icons: dict) -> str:
    src = icons["source"]
    return (f"The icons in icons.svg were drawn for {src['name']} ({src['url']}) and, like everything in\n"
            f"this folder, are released under {src['license']} (MIT No Attribution): use, copy, change and\n"
            "ship them however you like. Nothing has to be kept or credited, including this file.\n\n"
            + read(ROOT / "LICENSE"))


def render_components(icons: dict) -> str:
    source = read(SRC / "ui-components.js")
    if len(ICONS_RE.findall(source)) != 1:
        raise SyncError("src/ui-components.js needs exactly one /*@icons*/{}/*@end-icons*/")
    table = {n: e.get("emoji", []) for n, e in icons["icons"].items()}
    # ASCII only (\u escapes), so the file reads the same whatever charset a server declares.
    block = "/*@icons*/" + json.dumps(table, ensure_ascii=True, separators=(",", ":")) + "/*@end-icons*/"
    return ICONS_RE.sub(lambda _m: block, source)


def render_types(icons: dict) -> str:
    source = read(SRC / "ui-theme.d.ts")
    if len(ICON_NAMES_RE.findall(source)) != 1:
        raise SyncError("src/ui-theme.d.ts needs exactly one /*@icon-names*/string/*@end-icon-names*/")
    names = " | ".join(f"'{n}'" for n in icons["icons"])
    return ICON_NAMES_RE.sub(lambda _m: f"/*@icon-names*/{names}/*@end-icon-names*/", source)


def public_registry(data: dict) -> str:
    keep = ("slug", "name", "family", "ground", "colorScheme", "themeColor", "set", "swatch",
            "fonts", "contrastProfile", "description")
    themes = [{k: t[k] for k in keep if k in t} for t in data["themes"]]
    return json.dumps({"name": NAME, "version": data["version"], "themes": themes}, indent=2,
                      ensure_ascii=False) + "\n"


def base_scope(tokens: str) -> str:
    """CSS that lets a container show any theme inside a page in another (a preview card).
    1. Tokens the base theme derives from others (`--surface-raised: var(--surface-3)`) are
       declared again on every [data-palette] element, so they are computed from that
       container's theme rather than inherited from the page's. A theme that sets one itself
       still wins: its block comes later.
    2. The base theme's colours again under [data-palette="<base>"]: every other theme has
       such a selector, the base theme's values were on :root only."""
    body = root_blocks(tokens)[0]
    derived = [f"  {n}: {v.strip()};" for n, v in DECLARATION.findall(COMMENT.sub("", body)) if "var(" in v]
    return ("\n/* Theme previews in a container (generated from the first :root block above):\n"
            "   derived tokens recomputed on every themed element, and the base theme by name. */\n"
            "[data-palette] {\n" + "\n".join(derived) + "\n}\n"
            f"[data-palette=\"{BASE_SLUG}\"] {{{body}}}\n")


def part_files(version: str) -> dict[str, str]:
    """The optional parts: ui-<name>.js, ui-<name>.css where it has one, and its directions."""
    files = {}
    for path in sorted((SRC / "parts").glob("ui-*")):
        name, body = path.stem[3:], read(path)
        if path.suffix == ".js":
            if len(VERSION_RE.findall(body)) != 1:
                raise SyncError(f"src/parts/{path.name} needs exactly one /*@version*/'...'")
            body = VERSION_RE.sub(lambda _m: f"/*@version*/'{version}'", body)
            for folder in ("rigs", "animals", "scenes"):
                body = body.replace(f"    /*@{folder}*/\n", rigs(folder) if f"/*@{folder}*/" in body else "")
        else:
            body += file_mark(name, version)
        files[f"parts/{path.name}"] = header(f"part {path.name}", body, version) + body
    for path in sorted((ROOT / "docs" / "parts").glob("*.md")):
        files[f"parts/{path.name}"] = read(path)
    parts = part_table()
    for name in parts:
        if f"parts/{name}.md" not in files or (name != "core" and f"parts/ui-{name}.js" not in files):
            raise SyncError(f"src/parts/parts.json names {name}, which has no script or no docs/parts/{name}.md")
    files["parts/index.md"] = "\n".join([
        "# The parts of ThemeForge", "",
        "An app names the ones it uses under `parts` in its `forgeui.json`; what a part needs comes along.", "",
        "| Part | Use it for | Needs |", "|---|---|---|",
        *(f"| {n} | {p['use']} | {', '.join(p['needs']) or 'core' if n != 'core' else ''} |" for n, p in parts.items()), ""])
    return files


def rigs(folder: str) -> str:
    """src/<folder>/*.json as lines of an object literal: characters are data, so a page needs no fetch for them."""
    found = sorted((SRC / folder).glob("*.json"))
    lines = [f"    {json.dumps(p.stem)}: {json.dumps(json.loads(read(p)), ensure_ascii=False, separators=(',', ':'))}{comma}  /* theme-lint: allow */"
             for i, p in enumerate(found) for comma in [',' if i < len(found) - 1 else '']]
    return "\n".join(lines).replace("</", "<\\/") + "\n"


def part_table() -> dict:
    return json.loads(read(SRC / "parts" / "parts.json"))


def bundle_files(data: dict) -> dict[str, str]:
    """Every file of the drop-in bundle, relative to ui-theme/."""
    version = data["version"]
    tokens, layer, locale = split_base(read(CSS / "theme-base.css"))
    themes_css = "".join("\n" + read(CSS / t["css"]) for t in data["themes"] if t.get("css"))
    runtime = render_runtime(data)
    icons = load_icons()
    base_body = layer + "\n" + read(CSS / "text.css")
    css_body = tokens + base_scope(tokens) + themes_css + "\n" + locale
    components = read(CSS / "components.css") + native_controls(read(CSS / "components.css")) \
        + keyframes_for(read(CSS / "components.css"), layer) + mirror_css(icons)
    files = {
        "ui-theme.js": header("theme runtime", runtime, version) + runtime,
        "ui-theme-base.css": header("base layer", base_body, version) + base_body + file_mark("base", version),
        "ui-components.css": header("component layer", components, version) + components + file_mark("components", version),
        "ui-theme.css": header("theme tokens", css_body, version) + css_body + file_mark("theme", version),
        "themes.json": public_registry(data),
        "README.md": read(SRC / "bundle-README.md").replace("{version}", version).replace("{repo}", REPO),
        "update.py": read(ROOT / "tools" / "update.py").replace('REPO = "LaserLloyd/ThemeForge"', f'REPO = "{REPO}"'),
    }
    files["ui-theme.d.ts"] = render_types(icons)
    helpers = VERSION_RE.sub(lambda _m: f"/*@version*/'{version}'", render_components(icons))
    files["ui-components.js"] = header("component helpers", helpers, version) + helpers
    files["icons.svg"] = icon_sprite(icons, version)
    files["icons.json"] = icon_registry(icons, version)
    files["icons-LICENSE.txt"] = icon_license(icons)
    files["ui-icon-masks.css"] = icon_masks(icons, version)
    files["ui-layered.css"] = LAYERED.replace("{name}", NAME).replace("{version}", version)
    files["ui-layered-nobase.css"] = LAYERED_NOBASE.replace("{name}", NAME).replace("{version}", version)
    for path in sorted((SRC / "locales").glob("*.json")):
        files[f"locales/{path.name}"] = read(path)
    for path in sorted(ADAPTERS.iterdir()):
        if path.is_file() and path.suffix in (".css", ".js"):
            body = read(path)
            files[f"adapters/{path.name}"] = header(f"adapter {path.name}", body, version) + body
    files.update(part_files(version))
    if (SRC / "changes.json").is_file():
        files["changes.json"] = read(SRC / "changes.json")
    files = {k: lf(v) for k, v in files.items()}
    digest = sha("".join(f"{k}\0{v}\0" for k, v in sorted(files.items())))[:12]
    files["VERSION"] = f"{NAME} {version} {digest}\n"
    manifest = {"name": NAME, "version": version, "hash": digest, "repo": REPO, "parts": part_table(),
                "files": {k: sha(v) for k, v in sorted(files.items())}}
    files[MANIFEST] = json.dumps(manifest, indent=2) + "\n"
    return files


# ---------------------------------------------------------------- generated docs

GROUP_NOTES = {
    "surfaces": ("core", "Grounds, from the page (`--surface-0`) up through nav (1), cards (2), hover (3) and active (4); `--surface-sunken` for inset wells, `--surface-overlay` for menus and popovers, `--glass-*` for translucent panes, `--code-bg` for code."),
    "text": ("core", "Text tiers (primary, secondary, tertiary, disabled), links, and the label colour for each kind of fill (`--on-accent`, `--on-danger`, ...). Quieter text is a lower tier, never opacity. `--text-disabled` (3:1) is for disabled controls only, since WCAG 1.4.3 exempts text in inactive controls; quiet text that is not part of a disabled control uses `--text-tertiary` (4.5:1)."),
    "accent": ("core", "The brand accent: fills for primary actions, with `--on-accent` for labels on them. Accent-coloured text uses `--text-link` instead."),
    "call-to-action": ("core", "A stronger action plate for marketing-style calls to action, and the highlight colour for tips and marks."),
    "lines": ("core", "Borders, dividers, the focus ring, glass strokes. `--border-strong` is the edge of a form control (3:1)."),
    "control-states": ("core", "On, checked, pressed and current (`--selected`, with `--on-selected` on it), and the off outline (`--unselected-border`, `--unselected-fg`). Measured at 3:1 or better on every surface in every theme."),
    "status": ("core: success, warning, danger, info. extension: live, idle, offline, heartbeat", "Each status has a fill, a hover, a `-subtle` tint, a `-text` colour and a `-border`, plus an `--on-<status>` label colour for the solid fill. live, idle, offline and heartbeat (scheduled or ambient activity) are presence states for apps that show them."),
    "notification": ("core", "The unread indicator, solved as a pair: `--notify` is the one colour whose job is to be noticed (4.5:1 on `--surface-0` and `--surface-1`), `--notify-idle` marks the same spot when nothing is waiting (at most 3:1), and the two are at least 3:1 apart. Pair it with a size change; colour alone is not enough."),
    "overlays": ("core", "Scrims behind dialogs and over media, the backdrop blur, and `--media-filter` for images marked `.ui-media`."),
    "chat-and-content": ("extension", "Chat bubbles, the quote bar, `<mark>`, the markdown emphasis colours (`--md-*`), narrative text roles (`--rp-*`: speech, action, thought, whisper, out-of-character, shout, critical) for chat, fiction and transcript views, and diff colours."),
    "syntax": ("extension", "Code colours on `--syn-bg`, which is dark in every theme; the names follow highlight.js, which the base layer maps."),
    "code-block-chrome": ("extension", "The bar above a code block and its strokes, mixed from the syntax pair so they stay dark with the slab."),
    "categorical-data": ("extension", "Twelve series colours for charts and tags, at 3:1 on the page; chart grid and axis; and two ramps mixed from the theme: `--seq-1` ... `--seq-5` (low to high, for heatmaps) and `--div-1` ... `--div-5` (bad, neutral, good)."),
    "canvas": ("extension", "Overlays drawn on images in editors: mask, handles, guides, outlines."),
    "type-families": ("core", "Font stacks. They name Inter, JetBrains Mono and a few display faces, and fall back to system fonts. `--font-emoji` draws typed emoji in the text colour (`.ui-emoji`)."),
    "elevation": ("core", "Shadows from 1 (subtle) to 4 (dialogs), a glow and an inset highlight."),
    "browser": ("core", "Text selection and scrollbars."),
    "control-boundary-fill": ("core", "`--control-track`: the empty part of a slider (3:1 on the surfaces)."),
    "surface-roles": ("core", "Surfaces named for what they do, correct on dark and light grounds: `--surface-raised` (a card or popover above the page), `--surface-hover`, `--surface-input` (a field), `--surface-sidebar`. Dark themes point them at lighter steps, light themes at the white card and tints."),
    "washes-and-state-layers": ("core", "`--wash-1` ... `--wash-3`: neutral tints mixed from the text colour (white on dark, black on light, red in Night Red), for inline code, quiet fills and stripes. `--state-layer` is the colour a hover or press lays over a control."),
    "geometry": ("core, invariant", "The raw radius scale, the 4px spacing scale and strokes. Themes may change radii."),
    "shape-roles": ("core", "Radii by role: `--radius-control` (buttons, fields, menu items), `--radius-container` (cards, menus, tables), `--radius-sheet` (dialogs, drawers, sheets), and the avatar shapes that tell a person (`--avatar-shape-person`) from an assistant (`--avatar-shape-assistant`). Each theme sets the three radii to give itself a shape character. Nesting: an element inside a container with padding p takes `max(var(--radius-container) - p, var(--radius-xs))`."),
    "control-heights": ("core, density", "Control heights for the comfortable density (32/40/48), the touch target and `--target-min`, the smallest hit area a component draws. `data-density=\"compact\"` (the 2.0 sizes, 28/36/44), `\"comfortable\"` or `\"spacious\"` on any element changes them inside it; on a touch screen they are 36/44/52 unless the page is compact."),
    "shell": ("core, invariant", "App shell metrics: sidebar, header, rail and bar sizes, the content width, list-and-detail pane widths, the composer's resting height, and `--scroll-pad-top` / `--scroll-pad-bottom`, the strips sticky chrome covers, which `scroll-padding` keeps the focused element out of (WCAG 2.4.11)."),
    "state-layers": ("core, invariant", "How strongly `--state-layer` covers a control on hover (8%), press (12%) and drag (16%), as `color-mix()` percentages."),
    "icons": ("core", "The stroke weight of `ui-theme/icons.svg` in units of its 24px grid. Themes may change it; the high-contrast pair and `prefers-contrast: more` draw 2.5. See [ICONS.md](ICONS.md)."),
    "component-tokens": ("core, invariant", "Slider, toggle and chip sizes and colours."),
    "type-scale": ("core, invariant", "Font sizes in rem (they follow the reader's text size setting), control and label sizes, the fluid `--step--1` ... `--step-3` scale for content, weights, line heights, letter and word spacing. `html[data-reading=\"comfort\"]` enlarges body text and widens line and word spacing."),
    "motion": ("core, invariant", "Easings, durations and `--motion-shift`. Effects (opacity, colour) use the cubic easings; spatial motion may use `--ease-spring-spatial`, a damped spring written as `linear()`. Exits use `--dur-exit` and `--ease-exit`. Under `prefers-reduced-motion: reduce` or `html[data-motion=\"reduce\"]` every duration is 0 and `--motion-shift` is 0."),
    "layers": ("core, fixed", "z-index layers, low to high: base, sticky, banner, header, nav and tooltip, drawer, window (floating tool windows), modal, lightbox, screen (a full-screen veil such as a lock screen), popover, toast, menu. Fixed: themes and apps never change them."),
}


def tokens_doc(data: dict) -> str:
    cc = contrast_module()
    tokens_css, _layer, _locale = split_base(read(CSS / "theme-base.css"))
    groups = token_groups(tokens_css)
    base: dict[str, str] = {}
    for body in root_blocks(tokens_css):
        base.update(declarations(body))
    order: list[str] = []
    for name in base:
        group = groups.get(name, "misc")
        if group not in order:
            order.append(group)
    lines = [
        "# Tokens",
        "",
        f"Generated from `src/css/theme-base.css` by `tools/sync_theme.py build` ({NAME} {data['version']}).",
        "Every theme resolves every token below: a theme sets the colours, and the rest are",
        "shared or derived. The values shown are Purple's (the `:root` base).",
        "`tokens/<theme>.json` holds each theme's resolved values in the W3C design tokens format.",
        "",
        "Use a token with `var(--name)`. Never redeclare one in app CSS; give app variables an",
        "app prefix (`--myapp-sidebar-w`) or alias a token (`--myapp-brand: var(--accent)`).",
        "Core groups are what most apps use; extension groups exist for apps that need them.",
        "",
        "Contrast floors every theme meets (`tools/check_contrast.py`; the night profile, used",
        "by Night Red, lowers the text floors, and the high profile, used by the High Contrast pair,",
        "raises them to 7:1 for every text colour and 4.5:1 for edges and indicators, as noted in",
        "[THEMES.md](THEMES.md)):",
        "",
        "| Pair | Floor |",
        "|---|---|",
        "| `--text-primary` on `--surface-0` and `--surface-2` | 7:1 |",
        "| `--text-secondary` on `--surface-2` | 6:1 |",
        "| `--text-primary`, `--text-secondary`, `--text-tertiary` on every surface | 4.5:1 |",
        "| `--text-disabled` on every surface | 3:1 |",
        "| `--on-accent` on `--accent` (and hover, pressed); every `--on-<status>` on its fill | 4.5:1 |",
        "| every `--<status>-text` on `--surface-2`, `--surface-3` and its own `-subtle` fill | 4.5:1 |",
        "| `--on-selected` on `--selected` | 4.5:1 |",
        "| `--selected`, `--unselected-border`, `--unselected-fg` on the surfaces | 3:1 |",
        "| `--border-strong`, `--control-track`, `--focus-ring` on the surfaces | 3:1 |",
        "| `--notify` on `--surface-0` and `--surface-1`; `--notify` vs `--notify-idle` | 4.5:1; 3:1 |",
        "| `--notify-idle` on `--surface-0` and `--surface-1` | at most 3:1 |",
        "| syntax colours on `--syn-bg` (comments 3.5:1) | 4.5:1 |",
        "| `--cat-1` ... `--cat-12` on `--surface-0` | 3:1 |",
        "",
    ]
    for group in order:
        kind, note = GROUP_NOTES.get(group, ("", ""))
        title = group.replace("-", " ").capitalize()
        lines += [f"## {title}", ""]
        if note:
            lines += [f"*{kind}.* {note}" if kind else note, ""]
        lines += ["| Token | Purple value |", "|---|---|"]
        for name, value in base.items():
            if groups.get(name, "misc") == group:
                shown = value.replace("|", "\\|")
                lines.append(f"| `{name}` | `{shown}` |")
        lines.append("")
    del cc
    return "\n".join(lines)


def theme_template(data: dict) -> str:
    tokens_css, _layer, _locale = split_base(read(CSS / "theme-base.css"))
    body = root_blocks(tokens_css)[0]
    body = "\n".join(line for line in body.splitlines()).strip("\n")
    return (
        "/* theme-<slug>.css — a new theme. Generated by `tools/sync_theme.py build`\n"
        "   from Purple's values in src/css/theme-base.css; copy it to\n"
        "   src/css/theme-<slug>.css, replace <slug>, and change the values.\n"
        "\n"
        "   Then add the theme to src/themes.json and run\n"
        "     python tools/check_contrast.py --theme <slug> --fail-on any\n"
        "   until it passes. The floors are listed in docs/TOKENS.md. Keep every\n"
        "   token: a theme that leaves one out inherits Purple's value. Tokens that\n"
        "   are var() references (the control states, the code chrome) usually need\n"
        "   no change; override one only if its contrast check fails.\n"
        "\n"
        "   Section B tokens (geometry, type scale, motion) are shared by every\n"
        "   theme; a theme may override radii and fonts, never the --z-* layers. */\n"
        "\n"
        "[data-palette=\"<slug>\"] {\n"
        f"{body}\n"
        "}\n"
    )


def swatch_svg(cc, props: dict[str, str], name: str) -> str:
    def colour(token: str) -> str:
        rgba = cc.parse_color(cc.resolve(token, props))
        if rgba is None:
            return "#000000"
        s0 = cc.parse_color(cc.resolve("--surface-0", props))
        r, g, b, _a = cc.over_surface0(rgba, s0) if rgba[3] < 1 else rgba
        return "#%02x%02x%02x" % (round(r), round(g), round(b))
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="28" viewBox="0 0 96 28" role="img" aria-label="{name}">'
        f'<rect x="0.5" y="0.5" width="95" height="27" rx="6" fill="{colour("--surface-0")}" stroke="{colour("--border-strong")}"/>'
        f'<rect x="6" y="6" width="26" height="16" rx="4" fill="{colour("--surface-2")}"/>'
        f'<text x="19" y="18.5" font-family="sans-serif" font-size="11" font-weight="600" text-anchor="middle" fill="{colour("--text-primary")}">Aa</text>'
        f'<circle cx="46" cy="14" r="6" fill="{colour("--accent")}"/>'
        f'<circle cx="62" cy="14" r="6" fill="{colour("--selected")}"/>'
        f'<circle cx="78" cy="14" r="6" fill="{colour("--text-secondary")}"/>'
        "</svg>\n"
    )


def icons_preview(icons: dict) -> str:
    """docs/images/icons.svg: every icon with its name, for choosing one on GitHub."""
    names = list(icons["icons"])
    cols, w, h = 8, 140, 64
    rows = -(-len(names) // cols)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols * w}" height="{rows * h}" '
           f'viewBox="0 0 {cols * w} {rows * h}" role="img" aria-label="{NAME} icons">',
           f'<rect width="{cols * w}" height="{rows * h}" rx="8" fill="#ffffff"/>']
    out += [icon_symbol(n) for n in names]
    for i, n in enumerate(names):
        x, y = (i % cols) * w, (i // cols) * h
        out.append(f'<use href="#{n}" x="{x + w / 2 - 12:g}" y="{y + 10}" width="24" height="24" color="#1f2328" stroke-width="2"/>'
                   f'<text x="{x + w / 2:g}" y="{y + 52}" font-family="ui-monospace,monospace" font-size="11" '
                   f'text-anchor="middle" fill="#57606a">{n}</text>')
    return "\n".join(out) + "\n</svg>\n"


def icons_doc(data: dict, icons: dict) -> str:
    src = icons["source"]
    v = data["version"]
    lines = [
        "# Icons",
        "",
        f"Generated from `src/icons/icons.json` by `tools/sync_theme.py build` ({NAME} {v}).",
        "",
        f"{len(icons['icons'])} outline icons for app chrome, one sprite (`ui-theme/icons.svg`). They draw in",
        "`currentColor` with the theme's `--icon-stroke`, so every theme colours them and the",
        "high-contrast pair draws them heavier. They are not decoration: use them where an app",
        "would otherwise put an emoji in a button, tab, menu or status line. The set is what the",
        "LaserLloyd apps draw, not a library; each icon lists the emoji and the Material Icons names",
        "it replaces, so moving an app over is a lookup.",
        "",
        "![The icon set](images/icons.svg)",
        "",
        "## Use",
        "",
        "Markup (any page; the path is wherever the app serves `ui-theme/`):",
        "",
        "```html",
        '<svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#settings"/></svg>',
        '<button class="ui-btn"><svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#trash"/></svg>Delete</button>',
        '<button class="ui-btn ui-btn--icon" aria-label="Close"><svg class="ui-icon" aria-hidden="true"><use href="/static/ui-theme/icons.svg#x"/></svg></button>',
        "```",
        "",
        "Script (with `ui-components.js` loaded, which finds `icons.svg` next to itself, and inlines it",
        "when it is on another origin such as the CDN, where `<use>` cannot reach):",
        "",
        "```js",
        "button.append(UIComponents.icon('trash'));                 // decorative",
        "UIComponents.icon('bell', { label: 'Notifications', size: 'sm' });  // an image with a name",
        "UIComponents.iconFor('🗑️');                               // 'trash'; null when no icon means it",
        "UIComponents.icons();                                      // every name",
        "```",
        "",
        "NiceGUI and Quasar: Quasar draws a sprite icon from `svguse:<url>#<name>`, so any `icon=` takes",
        "one. `forgeui.quasar_icon()` writes that string, from an icon name or the Material name the app",
        "uses today:",
        "",
        "```python",
        "import forgeui",
        "forgeui.mount(app)                                          # the bundle at /theme",
        "ui.button(icon=forgeui.quasar_icon('trash'))                # 'svguse:/theme/icons.svg#trash'",
        "ui.icon(forgeui.quasar_icon('delete_forever'))              # a Material name maps to trash too",
        "```",
        "",
        "Size: `1.25em` (it follows the text), or `.ui-icon--sm` (16px), `--md` (20px), `--lg` (24px), or",
        "`--ui-icon-size` on the element. Colour: the text colour, or `.ui-icon--muted`, `--accent`,",
        "`--success`, `--warning`, `--danger`, `--info`. Weight: `--icon-stroke` (2; 2.5 in the",
        "high-contrast themes and when the system asks for more contrast).",
        "",
        "## Emoji, three ways",
        "",
        "| Style | Class | For |",
        "|---|---|---|",
        "| icon | `.ui-icon` | An emoji in app chrome (⚙ 🗑 📁 ✕). It becomes the outline icon the table below names. |",
        "| text | `.ui-emoji` | An emoji someone typed (chat, notes), drawn in the text colour. |",
        "| colour | `.ui-emoji--color` | An emoji whose colours are the point (reactions), toned by the theme's `--media-filter` (Night Red keeps it red). |",
        "",
        "`UIComponents.emojify(element, 'icon' | 'text' | 'color')` applies one to an element's text, and",
        "`data-ui-emoji=\"icon\"` (or `text`, `color`) on an element does it on load. In `icon` style an",
        "emoji with no icon falls back to `text`; a text node that is nothing but one mapped symbol",
        "(a button reading `⚙` or `✕`) becomes its icon; arrows and symbols inside sentences are left",
        "alone. The emoji stays in the page, visually hidden, so copy, find and screen readers keep it.",
        "",
        "System fonts draw faces (😀) only in colour. For monochrome faces in `text` style, load the",
        "Noto Emoji web font, which `--font-emoji` names first, e.g.",
        "`data-fonts-href=\"https://fonts.googleapis.com/css2?family=Noto+Emoji&display=swap\"` on the",
        "`ui-theme.js` tag.",
        "",
        "## Moving an app over",
        "",
        "`python -m forgeui icons` lists every emoji and Material Icons name in an app that one of these",
        "icons replaces, so moving an app over is a lookup. It needs the `themeforge` package (import name",
        "`forgeui`) and nothing else. Its output is a list of candidates, not a verdict: replace the ones in",
        "the app's UI (buttons, tabs, menus, status lines) and leave the rest.",
        "",
        "```",
        "python -m forgeui icons src/            # list the candidates, exit 0",
        "python -m forgeui icons src/ --check    # optional CI gate: exit 1 while any is left (for an app already clean)",
        "```",
        "",
        "Each candidate is a line of file, line and icon: `src/app.js:12: 🗑 -> trash`, or in NiceGUI code",
        "`src/ui.py:40: delete_forever -> trash (forgeui.quasar_icon('delete_forever'))`. A Material name",
        "with no icon is listed as `(no ThemeForge icon)`, and neither it nor an emoji with no icon fails",
        "`--check`; `--all` also lists those emoji, which can stay as content. `--json` prints the report",
        "for other tools, and `--folder static/ui-theme` reads `icons.json` from the app's vendored copy",
        "instead of the installed package. It reads `.html`, `.js`, `.ts`, `.vue`, `.py`, `.css` and the like",
        "(and `.json` inside a `locales`, `i18n` or `lang` folder), and skips `node_modules`, `vendor`, `dist`,",
        "`build`, copies of this bundle, and `test` and `tests` folders (a folder named on the command line is",
        "still scanned). It skips comment lines and Python docstrings. It counts `…` and `×` only as the whole",
        "text of an element (`>…<`), never inside a quoted string. An arrow or symbol (→ ✓ ✕ ▸) counts when it",
        "is the whole text of a string or an element, never inside a sentence.",
        "",
        "An emoji that should stay (a reaction, say) carries the marker in a comment, and its line is skipped:",
        "",
        "```python",
        "ui.label('Done ✅')  # forgeui: allow-icons",
        "```",
        "",
        "## The set",
        "",
        "| Icon | Label | Use for | Emoji and symbols it replaces | Material Icons names |",
        "|---|---|---|---|---|",
    ]
    for group in ICON_GROUPS:
        for name, e in icons["icons"].items():
            if e["group"] == group:
                material = ", ".join(f"`{m}`" for m in e.get("material", []))
                lines.append(f"| `{name}` | {e['label']} | {e['use']} | {' '.join(e.get('emoji', []))} | {material} |")
    lines += [
        "",
        "## Adding an icon",
        "",
        f"The set holds what the apps draw, and the build refuses more than {ICON_LIMIT}: add an icon when an app",
        "needs one and nothing here means the same thing (a Material name or an emoji can usually join an",
        "existing icon instead). To add one, draw it as `src/icons/svg/<name>.svg` on the same grid as the",
        "others: `viewBox=\"0 0 24 24\"`, `fill=\"none\"`, `stroke=\"currentColor\"`, `stroke-width=\"2\"`, round",
        "caps and joins, plain shapes only (`path`, `circle`, `rect`, `line`, `polyline`, `polygon`, `ellipse`),",
        "kept inside 2 to 22 on both axes. Draw it yourself; never copy an icon from another set, so the set",
        "stays free of anyone else's license. Then add an entry to `src/icons/icons.json` and run",
        "`python tools/sync_theme.py build`. Icon names are public API, like token names: never rename or",
        "remove one in a minor release.",
        "",
        "## License",
        "",
        f"The icons were drawn for {src['name']} and are {src['license']} (MIT No Attribution), like everything",
        "else in the repository: use, copy, change and ship them however you like, with nothing to credit or",
        "keep.",
        "",
    ]
    return "\n".join(lines)


def doc_files(data: dict) -> dict[str, str]:
    """Generated files under docs/, keyed by their path inside docs/."""
    cc = contrast_module()
    base_props = cc.load_base_props(read(CSS / "theme-base.css"))
    icons = load_icons()
    out = {"TOKENS.md": tokens_doc(data), "theme-template.css": theme_template(data),
           "contrast-report.md": cc.build_report(None)[0],
           "ICONS.md": icons_doc(data, icons), "images/icons.svg": icons_preview(icons)}
    for t in data["themes"]:
        out[f"images/swatch-{t['slug']}.svg"] = swatch_svg(cc, cc.merged_props(t, base_props), t["name"])
    return out


INSTALL_BLOCK = re.compile(r"<!-- install:start -->.*?<!-- install:end -->", re.S)
THEME_SYSTEM = "THEME_SYSTEM.md"
THEMES_BLOCK = re.compile(r"<!-- themes:start -->.*?<!-- themes:end -->", re.S)
GROUND_LABEL = {"oled": "OLED", "dark": "dark", "light": "light"}
MD_LINK = re.compile(r"\]\(([^)\s]+)\)")
PINNED = re.compile(r"ThemeForge@v(\d+\.\d+\.\d+)|/ThemeForge/v(\d+\.\d+\.\d+)/|ui-theme#v(\d+\.\d+\.\d+)")
#: A raw GitHub URL into this repository; its ref must be a release tag (code run from it is pinned).
RAW_REF = re.compile(r"raw\.githubusercontent\.com/LaserLloyd/ThemeForge/([^/\s'\"]+)/")
#: The installer one-liner's URL, which build stamps with the current version.
BOOTSTRAP = re.compile(r"(raw\.githubusercontent\.com/LaserLloyd/ThemeForge/)v\d+\.\d+\.\d+(/ui-theme/update\.py)")
#: "107 icons", "107 outline icons": must equal the number in src/icons/icons.json.
ICON_COUNT = re.compile(r"\b(\d+) (?:outline )?icons\b")
USED_BY = re.compile(r"^#{2,3}\s+Used by\s*$.*?(?=^#{1,3}\s|\Z)", re.S | re.M)
#: Repositories that are never a valid link target, even in a "Used by" list.
DEAD_SLUGS = {"laserlloyd/unifyingtheme"}
REPO_SLUG = re.compile(r"github(?:usercontent)?\.com/([A-Za-z0-9-]+/[A-Za-z0-9._-]+?)(?=[/@#)\s'\"]|\.git|$)")


def theme_system_block(data: dict) -> str:
    """The generated theme list inside docs/THEME_SYSTEM.md: one row per theme in
    src/themes.json, so the index can never name a theme the registry lacks."""
    themes = data["themes"]
    cc = contrast_module()
    base = cc.load_base_props(read(CSS / "theme-base.css"))
    lines = ["<!-- themes:start -->",
             f"Release **{data['version']}**: {len(themes)} themes sharing {len(base)} tokens "
             "(the contract, counting the shared geometry, type and motion tokens).",
             "",
             "| Slug | Name | Ground | Set | Family | Contrast profile |",
             "|---|---|---|---|---|---|"]
    for t in themes:
        lines.append(f"| `{t['slug']}` | {t['name']} | {GROUND_LABEL[t['ground']]} | {t['set']} | `{t['family']}` | "
                     f"{t.get('contrastProfile', 'standard')} |")
    lines.append("<!-- themes:end -->")
    return "\n".join(lines)


def refresh_theme_system(data: dict) -> bool:
    """Rewrite the generated block of docs/THEME_SYSTEM.md. True when the file changed."""
    path = DOCS / THEME_SYSTEM
    if not path.is_file():
        return False
    text = read(path)
    if len(THEMES_BLOCK.findall(text)) != 1:
        return False
    new = THEMES_BLOCK.sub(lambda _m: theme_system_block(data), text)
    if lf(new) == lf(text):
        return False
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(lf(new))
    return True


def theme_system_problems(data: dict) -> list[str]:
    """docs/THEME_SYSTEM.md must exist and its theme list must equal src/themes.json."""
    path = DOCS / THEME_SYSTEM
    rel = f"docs/{THEME_SYSTEM}"
    if not path.is_file():
        return [f"{rel} is missing (the index of the token contract, the themes and the vendoring procedure)"]
    text = lf(read(path))
    blocks = THEMES_BLOCK.findall(text)
    if len(blocks) != 1:
        return [f"{rel} must hold one <!-- themes:start/end --> block"]
    listed = re.findall(r"^\| `([a-z0-9-]+)` \|", blocks[0], re.M)
    wanted = [t["slug"] for t in data["themes"]]
    problems = []
    if listed != wanted:
        missing = [x for x in wanted if x not in listed]
        extra = [x for x in listed if x not in wanted]
        problems.append(f"{rel}: theme list differs from src/themes.json"
                        + (f" (missing {', '.join(missing)})" if missing else "")
                        + (f" (not in the registry: {', '.join(extra)})" if extra else "")
                        + (" (order differs)" if not missing and not extra else "")
                        + "; run `python tools/sync_theme.py build`")
    elif blocks[0] != theme_system_block(data):
        problems.append(f"{rel}: the generated theme block is stale; run `python tools/sync_theme.py build`")
    return problems


def repo_link_problems(text: str, rel: str) -> list[str]:
    """Every GitHub link to a LaserLloyd repository must name this one. A
    "Used by" section is the exception: it names sibling products on purpose,
    so links there are allowed, except to a repository that no longer exists."""
    problems = []
    for slug in REPO_SLUG.findall(USED_BY.sub("", text)):
        slug = slug.rstrip(".")
        if slug.lower().startswith("laserlloyd/") and slug != REPO:
            problems.append(f"{rel}: links {slug}, the repository is {REPO}")
    for slug in REPO_SLUG.findall("".join(USED_BY.findall(text))):
        if slug.rstrip(".").lower() in DEAD_SLUGS:
            problems.append(f"{rel}: 'Used by' links {slug.rstrip('.')}, which is archived")
    return problems


def stamp_bootstrap(data: dict) -> list[str]:
    """Put the current version into the installer one-liner's URL in README.md,
    AGENTS.md and docs/install.md. Returns the files it changed."""
    changed = []
    for rel in ("README.md", "AGENTS.md", "docs/install.md"):
        path = ROOT / rel
        if not path.is_file():
            continue
        text = read(path)
        new = BOOTSTRAP.sub(lambda m: f"{m.group(1)}v{data['version']}{m.group(2)}", text)
        if new != text:
            with open(path, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(lf(new))
            changed.append(rel)
    return changed


def doc_consistency(data: dict) -> list[str]:
    """README and AGENTS.md carry the same install block; pinned versions in
    the docs are the current one; every GitHub link names this repository;
    the changelog has an entry for the current version."""
    problems = []
    blocks = {name: INSTALL_BLOCK.findall(read(ROOT / name)) for name in ("README.md", "AGENTS.md")}
    if any(len(b) != 1 for b in blocks.values()) or blocks["README.md"] != blocks["AGENTS.md"]:
        problems.append("README.md and AGENTS.md must hold one identical <!-- install:start/end --> block")
    docs = [ROOT / "README.md", ROOT / "AGENTS.md", ROOT / "CONTRIBUTING.md", SRC / "bundle-README.md",
            *sorted((ROOT / "docs").rglob("*.md")), *sorted((ROOT / "examples").rglob("*.md"))]
    icon_count = len(load_icons()["icons"])
    for path in docs:
        if not path.is_file():
            continue
        text = read(path)
        rel = path.relative_to(ROOT).as_posix()
        for m in PINNED.finditer(text):
            pinned = m.group(1) or m.group(2) or m.group(3)
            if pinned != data["version"]:
                problems.append(f"{rel}: pins v{pinned}, the version is {data['version']}")
        for ref in RAW_REF.findall(text):
            if not re.fullmatch(r"v\d+\.\d+\.\d+", ref):
                problems.append(f"{rel}: fetches from the {ref!r} ref of the repository; "
                                f"use the release tag v{data['version']}")
        for count in ICON_COUNT.findall(text):
            if int(count) != icon_count:
                problems.append(f"{rel}: says {count} icons, src/icons/icons.json has {icon_count}")
        problems += repo_link_problems(text, rel)
    for path in docs + [ROOT / "CHANGELOG.md", ROOT / "CLAUDE.md"]:
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT).as_posix()
        for target in MD_LINK.findall(read(path)):
            target = target.split("#")[0]
            if not target or "://" in target or target.startswith("mailto:"):
                continue
            if not (path.parent / target).exists():
                problems.append(f"{rel}: broken link {target}")
    if f"## {data['version']}" not in read(ROOT / "CHANGELOG.md"):
        problems.append(f"CHANGELOG.md has no '## {data['version']}' entry")
    problems += theme_system_problems(data)
    return problems


# ---------------------------------------------------------------- io


def write_all(root: Path, files: dict[str, str], quiet: bool = False) -> None:
    """Write every file, VERSION last: a copy's VERSION line is what `check`
    and update.py trust, so a copy that failed partway must never carry the
    new version over old files."""
    for rel in sorted(files, key=lambda r: (r == "VERSION", r)):
        text = files[rel]
        path = root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
        if not quiet:
            print(f"  wrote {rel}  ({len(text.encode('utf-8'))} bytes)")


def text_of(path: Path) -> str | None:
    """The file as LF-normalised text, or None for a binary file."""
    try:
        return lf(path.read_bytes().decode("utf-8"))
    except UnicodeDecodeError:
        return None


def listing(folder: Path) -> dict[str, str | None]:
    """Every file under folder keyed by its posix path: its LF-normalised text,
    or None for a binary file (an image under docs/)."""
    if not folder.is_dir():
        return {}
    return {p.relative_to(folder).as_posix(): text_of(p)
            for p in sorted(folder.rglob("*")) if p.is_file() and "__pycache__" not in p.parts}


def folder_drift(folder: Path, expected: dict[str, str]) -> list[str]:
    """A generated folder must hold exactly the expected files. Line endings are
    ignored, so a checkout with autocrlf still compares clean."""
    have = listing(folder)
    bad = [f"missing {rel}" for rel in expected if rel not in have]
    bad += [f"stale   {rel}" for rel in expected if rel in have and have[rel] != expected[rel]]
    bad += [f"extra   {rel}" for rel in have if rel not in expected]
    return bad


def mirror(folder: Path, files: dict[str, str], quiet: bool = False) -> None:
    for rel in listing(folder):
        if rel not in files:
            (folder / rel).unlink()
            if not quiet:
                print(f"  removed {rel}")
    write_all(folder, files, quiet)


# ---------------------------------------------------------------- commands


def forgeui_files(data: dict) -> dict[str, str]:
    """The one generated file of the forgeui/ package: its version, which hatchling reads."""
    lines = ['"""Generated by tools/sync_theme.py build from src/themes.json. Do not edit."""',
             "", f'__version__ = "{data["version"]}"', ""]
    return {"_version.py": "\n".join(lines)}


def generated(data: dict) -> list[tuple[str, Path, dict[str, str], bool]]:
    """(label, folder, files, owned). An owned folder holds nothing but
    generated files and is mirrored; docs/ and forgeui/ also hold hand-written files."""
    return [("ui-theme/", BUNDLE, bundle_files(data), True),
            ("tokens/", TOKENS, token_files(data), True),
            ("docs/", DOCS, doc_files(data), False),
            ("forgeui/", ROOT / "forgeui", forgeui_files(data), False)]


def cmd_build(args) -> int:
    data = load_registry()
    for label, folder, files, owned in generated(data):
        print(f"{label} ({len(files)} generated files)")
        if owned:
            mirror(folder, files, args.quiet)
        else:
            for rel in listing(folder / "images"):
                if rel.startswith("swatch-") and f"images/{rel}" not in files:
                    (folder / "images" / rel).unlink()
            write_all(folder, files, args.quiet)
    if refresh_theme_system(data):
        print(f"docs/{THEME_SYSTEM} (theme list refreshed)")
    for rel in stamp_bootstrap(data):
        print(f"{rel} (installer URL stamped with v{data['version']})")
    ledger, gone = name_ledger(data, bundle_files(data))
    write_all(SRC, {"names.json": ledger}, args.quiet)
    for problem in gone + doc_consistency(data):
        print("WARN", problem)
    print(open(BUNDLE / "VERSION", encoding="utf-8").read().strip())
    return 0


def cmd_check(args) -> int:
    data = load_registry()
    failures = []
    for label, folder, files, owned in generated(data):
        if owned:
            failures += [f"{label}: {p}" for p in folder_drift(folder, files)]
            continue
        have = listing(folder)
        failures += [f"{label}: {'missing' if rel not in have else 'stale  '} {rel} (run build)"
                     for rel in files if have.get(rel) != files[rel]]
        failures += [f"{label}: extra   {rel}" for rel in have
                     if rel.startswith("images/swatch-") and rel not in files]
    ledger, gone = name_ledger(data, bundle_files(data))
    if text_of(SRC / "names.json") != ledger:
        failures.append("src/names.json: stale (run build)")
    failures += [f"names: {p}" for p in gone]
    failures += [f"docs: {p}" for p in doc_consistency(data)]
    for f in failures:
        print("DRIFT", f)
    print("ok" if not failures else f"{len(failures)} problem(s)")
    return 1 if failures else 0


def cmd_list(args) -> int:
    data = load_registry()
    print(f"{NAME} {data['version']}")
    print("themes:")
    for t in data["themes"]:
        print(f"  {t['slug']:<17} {t['name']:<17} {t['set']:<7} ground={t['ground']:<5} family={t['family']}")
    return 0


def main(argv: list[str] | None = None) -> int:
    try:  # a default-codepage Windows console can otherwise choke on em dashes
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("build", help="regenerate ui-theme/, tokens/ and docs/contrast-report.md")
    p.add_argument("--quiet", action="store_true")
    p.set_defaults(func=cmd_build)
    p = sub.add_parser("check", help="exit 1 if generated files are stale or the docs are inconsistent")
    p.set_defaults(func=cmd_check)
    p = sub.add_parser("list", help="list the themes")
    p.set_defaults(func=cmd_list)
    args = parser.parse_args(argv)
    try:
        return args.func(args)
    except SyncError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
