"""Start a new app: a small server with a PIN lock, a page made of parts, tests, and the copy of ThemeForge.

    python -m forgeui new ../my-app --name "My app"         the files
    python -m forgeui new ../my-app --name "My app" --git   ... and a repository with a dev branch, the lock file
                                                            and the directions (needs a ThemeForge checkout)

The folder must be new or empty. Everything but the copy under web/ui-theme/ is the app's own from then on.
docs/NEW_APP.md says what is what.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import List, Optional

from . import bundle_version, refresh, static_dir, vendor

STARTER = Path(__file__).resolve().parent / "starter"


def slug_of(name: str, folder: str = "") -> str:
    """For the cookie and the offline copy, which every app on one computer shares: never the same word for two.
    A name without Latin letters takes the folder's, or a word made from the name."""
    for text in (name, folder):
        slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
        if slug:
            return slug
    return "app-" + hashlib.sha256(name.encode("utf-8")).hexdigest()[:8]


def fill(rel: str, text: str, name: str, slug: str) -> str:
    # The name goes in as each kind of file writes it.
    if rel.endswith((".webmanifest", ".json")):
        shown = json.dumps(name, ensure_ascii=False)[1:-1]
    elif rel.endswith(".html"):
        shown = html.escape(name, quote=False)
    else:
        shown = name
    return text.replace("@@KIT@@", ".".join(bundle_version().split(".")[:2])).replace("@@SLUG@@", slug).replace("@@NAME@@", shown)


def create(folder: Path, name: Optional[str] = None, out=print) -> Path:
    folder = Path(folder).resolve()
    if folder.exists() and (not folder.is_dir() or any(folder.iterdir())):
        raise vendor.VendorError(f"{folder} is not empty")
    name = (name or folder.name.replace("-", " ").replace("_", " ").capitalize()).strip()
    if not name or len(name) > 60 or re.search(r'[\x00-\x1f"\\]', name):
        raise vendor.VendorError("a name has 1 to 60 characters and no quotation marks or backslashes")
    for path in sorted(STARTER.rglob("*")):
        if not path.is_file() or "__pycache__" in path.parts:
            continue
        rel = "/".join(re.sub(r"^dot-", ".", p) for p in path.relative_to(STARTER).parts)
        target = folder / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        with open(target, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(fill(rel, path.read_text(encoding="utf-8"), name, slug_of(name, folder.name)))
    if vendor.run(folder / vendor.MANIFEST_NAME, source=str(static_dir()), out=lambda _line: None):
        raise vendor.VendorError("could not copy the bundle")
    out(f"{folder.name}: written, with ThemeForge {bundle_version()} in web/ui-theme/")
    return folder


def in_git(folder: Path, checkout: Optional[Path] = None, out=print) -> int:
    def git(*args: str) -> None:
        done = subprocess.run(["git", "-C", str(folder), *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if done.returncode:
            raise vendor.VendorError(f"git {args[0]}: {(done.stderr or done.stdout).strip()}")
    git("init", "--quiet")
    git("symbolic-ref", "HEAD", "refs/heads/dev")
    git("add", "--all")
    git("commit", "--quiet", "-m", "Start from the ThemeForge starter")
    return refresh.run([str(folder)], checkout=checkout, out=out)


def build_parser(sub=None) -> argparse.ArgumentParser:
    parser = sub or argparse.ArgumentParser(prog="forgeui new", description=__doc__,
                                            formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", help="where the app goes; new or empty")
    parser.add_argument("--name", help="what people call it (default: from the folder)")
    parser.add_argument("--git", action="store_true", help="make a repository with a dev branch and run refresh on it")
    return parser


def run(folder: str, name: Optional[str] = None, git: bool = False, checkout: Optional[Path] = None, out=print) -> int:
    here = checkout or Path(__file__).resolve().parents[1]
    try:
        if git and not (here / "project" / "parts.json").is_file():
            raise vendor.VendorError("--git needs a ThemeForge checkout (git clone), not an installed package; leave it out for the files alone")
        if git:       # asked first, so that nothing is left half made
            for who in ("GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"):
                if subprocess.run(["git", "var", who], capture_output=True).returncode:
                    raise vendor.VendorError("git does not know who you are: git config --global user.name and user.email, then once more")
        made = create(Path(folder), name, out)
        if git and in_git(made, here, out):
            out("The files are there and committed; refresh stopped as it says above.")
            return 1
    except (vendor.VendorError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    out(f"Next:\n  cd {folder}\n  python app.py --set-pin\n  python app.py")
    if not git:
        out("In a repository of its own, commit it on a dev branch, then: python -m forgeui refresh <the folder>")
    return 0


def main(argv: Optional[List[str]] = None) -> int:
    args = build_parser().parse_args(argv)
    return run(args.folder, args.name, args.git)
