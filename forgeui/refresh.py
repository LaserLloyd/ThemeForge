"""``python -m forgeui refresh``: bring the shared parts in other repositories up to this checkout.

    python -m forgeui refresh ../app-one ../app-two      from what this checkout has committed
    python -m forgeui refresh ../app --source v2.3.0     from a release (or any tag, branch, commit)
    python -m forgeui refresh ../app --check             say what would change; write nothing
    python -m forgeui refresh ../app --json              the same report for a program

Run it from a ThemeForge checkout. For each repository it reads the ``forgeui.json`` on the
branch ``dev`` (``--branch``), and in a temporary worktree writes the copy, ``forgeui.lock.json``,
the directions (``docs/UI.md``, a few lines in ``README.md``, ``<dest>/app.json``) and the project
parts (``scripts/themeforge/``). Then it runs the commands under ``test``, makes one commit and
moves the branch forward. Undo is reverting that commit. It never pushes, tags or publishes.

A repository is left exactly as it was when: its branch has uncommitted changes, a copied file
was edited by hand, it uses a name the new version removed, the copy it has is newer, a test
fails, or ``forgeui.json`` says ``"hold": {"reason": "...", "until": "2027-02-01"}``. The others
go on. Running it twice changes nothing the second time.

``forgeui.json`` keys it reads beside those of ``vendor``:

    "parts": ["windows"]        optional interface parts (what they need comes along)
    "project": ["check"]        project parts for scripts/themeforge/ (check always comes along)
    "test": ["python -m pytest -q"]     commands that must pass; python is the app's .venv if it has one

Git, the standard library and Python 3.9 or newer.
"""

from __future__ import annotations

import argparse
import datetime
import io
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Set

from . import vendor
from .vendor import LOCK_NAME, MANIFEST_NAME, VendorError, digest, write_file

PROJECT_DIR = "scripts/themeforge"
START, END = "<!-- themeforge:start -->", "<!-- themeforge:end -->"
MARKED = re.compile(r"<!-- themeforge:start[^\n]*-->\n.*?<!-- themeforge:end -->", re.S)


class Stop(Exception):
    """This repository is left as it was; the text says why."""


def git(folder: Path, *args: str, ok: bool = True) -> str:
    done = subprocess.run(["git", "-C", str(folder), *args], capture_output=True, text=True, encoding="utf-8",
                          errors="replace")
    if ok and done.returncode:
        raise Stop(f"git {args[0]}: {(done.stderr or done.stdout).strip()}")
    return done.stdout if not done.returncode else ""


# ---------------------------------------------------------------- what is copied


class Origin:
    """One commit of ThemeForge: its bundle, its project parts and what the lock says of it."""

    def __init__(self, checkout: Path, ref: str):
        self.checkout = checkout
        self.commit = git(checkout, "rev-parse", "--verify", ref + "^{commit}").strip()
        self.date = git(checkout, "show", "-s", "--format=%cI", self.commit).strip()
        raw = subprocess.run(["git", "-C", str(checkout), "archive", self.commit, "ui-theme", "project"],
                             capture_output=True)
        if raw.returncode:
            raise Stop(f"{ref} has no ui-theme/ and project/ folder: it is older than the refresh command")
        files: Dict[str, bytes] = {}
        with tarfile.open(fileobj=io.BytesIO(raw.stdout)) as tar:
            for member in tar:
                if member.isfile():
                    files[member.name] = tar.extractfile(member).read()  # type: ignore[union-attr]
        bundle = {k[len("ui-theme/"):]: v for k, v in files.items() if k.startswith("ui-theme/")}
        self.source = vendor.Source(files=bundle, manifest=vendor.verify(bundle), origin=ref)
        self.project = {k[len("project/"):]: v for k, v in files.items() if k.startswith("project/")}
        self.project_parts = json.loads(self.project["parts.json"].decode("utf-8"))
        self.version = self.source.version
        tags = git(checkout, "tag", "--points-at", self.commit).split()
        self.kind = "release" if "v" + self.version in tags else "dev"
        self._history: Optional[Set[str]] = None

    def shipped(self, data: bytes) -> bool:
        """Did any commit of ThemeForge hold exactly this file (whatever its line ends)?"""
        if self._history is None:
            self._history = {line.split(" ", 1)[0] for line in
                             git(self.checkout, "rev-list", "--objects", "--all").splitlines()}
        text = data.replace(b"\r\n", b"\n")
        blob = subprocess.run(["git", "-C", str(self.checkout), "hash-object", "--stdin"], input=text,
                              capture_output=True).stdout.decode().strip()
        return blob in self._history


# ---------------------------------------------------------------- refusing


def held(manifest: vendor.Manifest, today: datetime.date) -> Optional[str]:
    hold = manifest.hold
    if not hold:
        return None
    until = str(hold.get("until") or "")
    try:
        over = bool(until) and datetime.date.fromisoformat(until) <= today
    except ValueError:
        raise Stop(f"{MANIFEST_NAME}: hold.until must be a date such as 2027-02-01") from None
    return None if over else f"held: {hold['reason']}" + (f" (until {until})" if until else "")


def edited(tree: Path, manifest: vendor.Manifest, lock: Optional[dict], origin: Origin) -> List[str]:
    """Copied files that are no longer what ThemeForge shipped."""
    if lock:
        return [rel for rel, want in lock["files"].items()
                if (tree / rel).is_file() and digest((tree / rel).read_bytes()) != want]
    if not manifest.has_dest or not manifest.dest.is_dir():
        return []
    # No lock yet. A copy made by hand or by an older tool is taken over when every file in it is
    # one that ThemeForge had at some time.
    owned = set(origin.source.files) | set((vendor.read_installed(manifest.dest) or {}).get("files", {}))
    return [f"{manifest.dest.relative_to(tree).as_posix()}/{rel}" for rel in vendor.listing(manifest.dest)
            if rel in owned and rel != vendor.FILES and not origin.shipped((manifest.dest / rel).read_bytes())]


def removed_names(origin: Origin, old: Optional[str]) -> Dict[str, str]:
    """Names taken out after version ``old``, each with what to use now."""
    changes = json.loads(origin.source.files.get("changes.json", b"{}").decode("utf-8"))
    base = vendor.split_version(old) if old else (0, 0, 0)
    gone: Dict[str, str] = {}
    for version, entry in changes.items():
        if vendor.split_version(version) > base:
            gone.update(entry.get("removed", {}))
    return gone


def uses(tree: Path, names: Dict[str, str], skip: List[str]) -> List[str]:
    found = []
    if not names:
        return found
    pattern = re.compile(r"(?<![\w-])(" + "|".join(map(re.escape, sorted(names, key=len, reverse=True))) + r")(?![\w-])")
    for rel in git(tree, "ls-files").splitlines():
        if any(rel == s or rel.startswith(s + "/") for s in skip):
            continue
        try:
            text = (tree / rel).read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for i, line in enumerate(text.splitlines(), 1):
            for m in pattern.finditer(line):
                found.append(f"{rel}:{i} uses {m.group(1)}, now {names[m.group(1)] or 'gone'}")
    return found


# ---------------------------------------------------------------- the directions


def ui_section(manifest: vendor.Manifest, origin: Origin, parts: List[str], project: List[str]) -> str:
    table = origin.source.manifest.get("parts") or {}
    lines = [START.replace("start", f"start {origin.version}, generated: change ThemeForge, not this"),
             "## Shared parts in this repository", ""]
    if manifest.has_dest:
        dest = manifest.dest.relative_to(manifest.root).as_posix()
        lines += [f"Copied from ThemeForge {origin.version} into `{dest}/`. **Never edit files there.**", "",
                  "| Part | Use it for | Directions |", "|---|---|---|",
                  *(f"| {p} | {table[p]['use']} | `{dest}/parts/{p}.md` |" for p in parts), "",
                  *([f"This app carries only these files of core: {', '.join(f'`{f}`' for f in manifest.files)}.", ""]
                    if manifest.files else []),
                  "- Read the one page above that you need, never the scripts and stylesheets themselves.",
                  f"- Something else needed? `{dest}/parts/index.md` lists every part; add its name to `parts` in `{MANIFEST_NAME}`.",
                  "- Colours, sizes and order on the page: only the `var(--...)` names in `core.md`.",
                  "- Wrong in a shared part? Fix it in ThemeForge, then refresh. Needed only here? This app's own files."]
    lines += [f"- `python {PROJECT_DIR}/{f}`: {origin.project_parts[p]['use']}."
              for p in project for f in origin.project_parts[p]["files"] if f.endswith(".py")]
    lines += [f"- Update: `python -m forgeui refresh <this folder>` from a ThemeForge checkout. Undo: revert that one commit. `{LOCK_NAME}` says what is here.", END]
    return "\n".join(lines)


def readme_section(manifest: vendor.Manifest, origin: Origin) -> str:
    return "\n".join([
        START, "## Interface", "",
        "The look, the controls and some of the scripts come from [ThemeForge](https://github.com/"
        f"{origin.source.manifest.get('repo', 'LaserLloyd/ThemeForge')}) and are committed here, so nothing has to be "
        "downloaded. How the interface works and how to change it: [docs/UI.md](docs/UI.md).", END])


def put_section(path: Path, section: str, fresh: str, before: Optional[str] = None) -> bytes:
    """The page with its marked part replaced; when it has none, added before the heading
    ``before`` or at the end; ``fresh`` is the page when there is no file."""
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n") if path.is_file() else fresh
    if MARKED.search(text):
        text = MARKED.sub(lambda _m: section, text, count=1)
    else:
        spot = re.search(rf"^{before}", text, re.M) if before else None
        if spot:
            text = text[:spot.start()] + section + "\n\n" + text[spot.start():]
        else:
            text = text.rstrip("\n") + "\n\n" + section + "\n"
    return text.encode("utf-8")


def repo_title(repo: Path) -> str:
    """What the repository is called where it is pushed to; a clone's folder can have any name."""
    url = git(repo, "remote", "get-url", "origin", ok=False).strip().rstrip("/")
    name = re.split(r"[/:\\]", url)[-1] if url else ""
    name = name[:-4] if name.endswith(".git") else name
    return name if re.fullmatch(r"[A-Za-z0-9._-]+", name) else repo.name


def fresh_page(name: str) -> str:
    return (f"# {name}: how the interface works\n\n## This app (written by hand)\n\n"
            "Not written yet: where the pages, styles and scripts are, what serves them, what only this app has, "
            "and how to test it.\n")


# ---------------------------------------------------------------- one repository


def write_all(tree: Path, name: str, origin: Origin, force: bool) -> dict:
    """Everything a refresh writes, in ``tree``. Returns the new lock."""
    path = tree / MANIFEST_NAME
    manifest = vendor.load_manifest(path)
    name = manifest.name or name
    tree = manifest.root
    lock_path = tree / LOCK_NAME
    lock = json.loads(lock_path.read_text(encoding="utf-8")) if lock_path.is_file() else None
    if lock and not force:
        if lock.get("date", "") > origin.date:
            raise Stop(f"its copy is newer ({lock['version']}, {lock['commit']}); --force takes it back")
        if lock.get("kind") == "release" and lock["version"] == origin.version and lock.get("hash") != origin.source.manifest["hash"]:
            raise Stop(f"it has the release {lock['version']}, and this build has other contents under that number: "
                       "raise ThemeForge's version first")
    changed = edited(tree, manifest, lock, origin)
    if changed and not force:
        raise Stop("edited by hand: " + ", ".join(changed) + ". Move the change to ThemeForge or to the app's own files")
    parts = vendor.with_needs(origin.source, manifest.parts) if manifest.has_dest else []
    if parts is None:  # not named: as before parts existed, everything
        parts = list(origin.source.manifest.get("parts") or {})
    unknown = [p for p in manifest.project if p not in origin.project_parts]
    if unknown:
        raise Stop(f"unknown project part(s) {unknown}; there are {sorted(origin.project_parts)}")
    project = [p for p in origin.project_parts if p == "check" or p in manifest.project]
    old_version = (lock or {}).get("version") or (vendor.version_line(manifest.dest).split() + ["", ""])[1] or None
    skip = [PROJECT_DIR] + ([manifest.dest.relative_to(tree).as_posix()] if manifest.has_dest else [])
    broken = uses(tree, removed_names(origin, old_version), skip)
    if broken:
        raise Stop("uses names that are gone: " + "; ".join(broken))

    files: Dict[str, bytes] = {}
    if manifest.has_dest:
        dest = manifest.dest.relative_to(tree).as_posix()
        chosen = vendor.selected_files(origin.source, manifest.adapters, manifest.files, manifest.parts)
        bad = vendor.settings_problems(manifest, origin.source)
        if bad:
            raise Stop("; ".join(bad))
        vendor.apply(manifest, origin.source, chosen, vendor.inspect(manifest, origin.source, chosen))
        files = {f"{dest}/{rel}": (manifest.dest / rel).read_bytes() for rel in chosen}
        # What head_html_from_manifest needs, for an installed package with no forgeui.json beside it.
        app = {"themeforge": origin.version, "parts": parts if manifest.parts is not None else [],
               "adapters": manifest.adapters or [], "files": sorted(chosen),
               "extra_files": sorted(manifest.extra_files), "settings": manifest.settings}
        files[f"{dest}/app.json"] = (json.dumps(app, indent=2) + "\n").encode("utf-8")
    for part in project:
        for rel in origin.project_parts[part]["files"]:
            files[f"{PROJECT_DIR}/{rel}"] = origin.project[rel]
    for rel in sorted(set((lock or {}).get("files", {})) - set(files)):
        target = vendor._within(tree, rel, f"{LOCK_NAME} entry")
        if target.is_file():
            target.unlink()
    for rel, data in files.items():
        target = vendor._within(tree, rel, "copied file")
        if not target.is_file() or digest(target.read_bytes()) != digest(data):
            write_file(target, data)

    pages = {"docs/UI.md": put_section(tree / "docs" / "UI.md", ui_section(manifest, origin, parts, project), fresh_page(name)),
             "README.md": put_section(tree / "README.md", readme_section(manifest, origin), f"# {name}\n",
                                      r"## (License|Licence|Recent updates)")}
    for rel, data in pages.items():
        if not (tree / rel).is_file() or digest((tree / rel).read_bytes()) != digest(data):
            write_file(tree / rel, data)

    # The app states what it accepts; the refresh is what moves it on.
    text = path.read_text(encoding="utf-8")
    major_minor = ".".join(origin.version.split(".")[:2])
    if manifest.version is not None and not vendor.parse_constraint(manifest.version)(origin.version):
        raised = re.sub(r'("version"\s*:\s*)"[^"]*"', lambda m: f'{m.group(1)}"{major_minor}"', text, count=1)
        write_file(path, raised.encode("utf-8"))

    new = {"note": "Written by python -m forgeui refresh. Do not edit.", "version": origin.version,
           "commit": origin.commit[:12], "kind": origin.kind, "date": origin.date, "hash": origin.source.manifest["hash"],
           "parts": parts, "project": project, "files": {k: digest(v) for k, v in sorted(files.items())},
           "sections": {rel: digest(MARKED.search(data.decode("utf-8")).group(0).encode("utf-8"))  # type: ignore[union-attr]
                        for rel, data in sorted(pages.items())}}
    same = lock and {k: v for k, v in lock.items() if k not in ("commit", "date")} == \
        {k: v for k, v in new.items() if k not in ("commit", "date")}
    if not same:  # another commit of ThemeForge with the same contents is no reason for a commit here
        write_file(lock_path, (json.dumps(new, indent=2) + "\n").encode("utf-8"))
    return new


def borrow(repo: Path, tree: Path) -> List[Path]:
    """Installed packages are not in git: let the worktree use the ones the repository has."""
    links = []
    for name in (".venv", "node_modules"):
        for found in [repo / name, *repo.glob(f"*/{name}")]:
            link = tree / found.relative_to(repo)
            if found.is_dir() and not link.exists() and link.parent.is_dir() and git(repo, "check-ignore", str(found), ok=False):
                try:
                    link.symlink_to(found, target_is_directory=True)
                    links.append(link)
                except OSError:  # Windows without the right to make links
                    pass
    return links


def run_tests(repo: Path, tree: Path, commands: List[str], timeout: int) -> None:
    env = dict(os.environ)
    # The packages are the repository's own: uv must not point them at this worktree.
    env["UV_NO_SYNC"] = "1"
    env["PYTHONPATH"] = os.pathsep.join([str(tree / "src"), str(tree), *filter(None, [env.get("PYTHONPATH")])])
    for name in ("VIRTUAL_ENV", "GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"):
        env.pop(name, None)
    links = borrow(repo, tree)
    if not any(link.name == ".venv" for link in links):
        env.pop("UV_NO_SYNC")
    try:
        for command in commands:
            words = shlex.split(command)
            if words[0] in ("python", "python3"):
                own = [repo / ".venv" / "bin" / "python", repo / ".venv" / "Scripts" / "python.exe"]
                words[0] = next((str(p) for p in own if p.is_file()), sys.executable)
            else:
                words[0] = shutil.which(words[0]) or words[0]
            try:
                done = subprocess.run(words, cwd=tree, env=env, capture_output=True, text=True, encoding="utf-8",
                                      errors="replace", timeout=timeout)
            except FileNotFoundError:
                raise Stop(f"test command not found: {command}") from None
            except subprocess.TimeoutExpired:
                raise Stop(f"test took longer than {timeout} s: {command}") from None
            if done.returncode:
                output = (done.stdout + "\n" + done.stderr).strip()
                log = repo / git(repo, "rev-parse", "--git-path", "themeforge-refresh.log").strip()
                log.write_text(f"{command}\n\n{output}\n", encoding="utf-8")
                tail = "\n".join(output.splitlines()[-15:])
                raise Stop(f"test failed: {command}\n{tail}\n(everything it said: {log})")
    finally:
        for link in links:
            link.unlink()


def refresh(repo: Path, origin: Origin, *, branch: str = "dev", check: bool = False, force: bool = False,
            timeout: int = 1800, today: Optional[datetime.date] = None) -> dict:
    """One repository. The report: state is updated, current, would-update, held or stopped."""
    repo = Path(repo).resolve()
    report = {"repo": repo.name, "state": "stopped", "from": None, "to": f"{origin.version} {origin.commit[:12]}",
              "changed": [], "why": ""}
    scratch: Optional[Path] = None
    tree: Optional[Path] = None
    try:
        top = git(repo, "rev-parse", "--show-toplevel").strip()
        if not top or Path(top).resolve() != repo:
            raise Stop("not the top folder of a git repository")
        start = git(repo, "rev-parse", "--verify", f"refs/heads/{branch}").strip()
        here = git(repo, "symbolic-ref", "--short", "-q", "HEAD", ok=False).strip()
        if here == branch and git(repo, "status", "--porcelain").strip():
            raise Stop(f"{branch} has uncommitted changes: commit or stash them first")
        elsewhere = [w for w in git(repo, "worktree", "list", "--porcelain").split("\n\n")
                     if f"branch refs/heads/{branch}" in w.splitlines() and here != branch]
        if elsewhere and not check:
            raise Stop(f"{branch} is checked out in another worktree: name the branch to work on with --branch, "
                       "or run it on that worktree")
        scratch = Path(tempfile.mkdtemp(prefix="themeforge-refresh-"))
        tree = scratch / repo.name
        git(repo, "worktree", "add", "--detach", "--quiet", str(tree), start)
        tree = tree.resolve()
        if (tree / LOCK_NAME).is_file():
            old = json.loads((tree / LOCK_NAME).read_text(encoding="utf-8"))
            report["from"] = f"{old['version']} {old['commit']}"
        why = held(vendor.load_manifest(tree / MANIFEST_NAME), today or datetime.date.today())
        if why:
            report.update(state="held", why=why)
            return report
        write_all(tree, repo_title(repo), origin, force)
        git(tree, "add", "--all")
        report["changed"] = git(tree, "diff", "--cached", "--name-only").splitlines()
        if not report["changed"]:
            report["state"] = "current"
            return report
        if check:
            report["state"] = "would-update"
            return report
        tests = vendor.load_manifest(tree / MANIFEST_NAME).test
        run_tests(repo, tree, [f"python {PROJECT_DIR}/check.py", *tests], timeout)
        git(tree, "checkout", "--", ".")  # what a test wrote into tracked files is not part of this
        git(tree, "commit", "--quiet", "-m", f"Refresh the shared parts to ThemeForge {origin.version} ({origin.commit[:12]})",
            "-m", "Made by python -m forgeui refresh. Revert this commit to go back.")
        commit = git(tree, "rev-parse", "HEAD").strip()
        if here == branch:
            git(repo, "merge", "--ff-only", "--quiet", commit)
        else:
            git(repo, "update-ref", f"refs/heads/{branch}", commit, start)
        report.update(state="updated", commit=commit[:12], tests=tests or None,
                      why="" if tests else f"no test command in {MANIFEST_NAME}: only the copy was checked")
        return report
    except (Stop, VendorError, OSError, ValueError, KeyError) as exc:
        report["why"] = str(exc) or type(exc).__name__
        return report
    finally:
        if tree is not None:
            git(repo, "worktree", "remove", "--force", str(tree), ok=False)
        if scratch is not None:
            shutil.rmtree(scratch, ignore_errors=True)
            git(repo, "worktree", "prune", ok=False)


# ---------------------------------------------------------------- the command


def build_parser(sub=None) -> argparse.ArgumentParser:
    parser = sub or argparse.ArgumentParser(prog="forgeui refresh", description=__doc__,
                                            formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("repos", nargs="+", metavar="repository", help="folders of the repositories to refresh")
    parser.add_argument("--source", default="HEAD", help="a tag, branch or commit of this checkout (default: HEAD)")
    parser.add_argument("--branch", default="dev", help="the branch to move forward (default: dev)")
    parser.add_argument("--check", action="store_true", help="write nothing; exit 1 when something would change")
    parser.add_argument("--force", action="store_true", help="overwrite edited copies, and allow an older source")
    parser.add_argument("--json", action="store_true", dest="as_json", help="print the report as JSON")
    parser.add_argument("--timeout", type=int, default=1800, help="seconds one test command may take")
    return parser


def run(repos: List[str], *, source: str = "HEAD", branch: str = "dev", check: bool = False, force: bool = False,
        as_json: bool = False, timeout: int = 1800, checkout: Optional[Path] = None, out=print) -> int:
    """0: every repository is current or was updated. 1: at least one was not. 2: nothing could start."""
    checkout = checkout or Path(__file__).resolve().parents[1]
    try:
        if not (checkout / "project" / "parts.json").is_file():
            raise Stop("run it from a ThemeForge checkout (git clone), not from an installed package")
        origin = Origin(checkout, source)
    except (Stop, VendorError) as exc:
        out(f"error: {exc}")
        return 2
    reports = []
    for repo in repos:
        report = refresh(Path(repo), origin, branch=branch, check=check, force=force, timeout=timeout)
        reports.append(report)
        if not as_json:
            line = f"{report['repo']}: {report['state']}"
            if report["state"] in ("updated", "would-update"):
                line += f" {report['from'] or 'first time'} -> {report['to']}, {len(report['changed'])} file(s)"
            out(line + (f"\n  {report['why']}" if report["why"] else ""))
    if as_json:
        out(json.dumps({"source": {"version": origin.version, "commit": origin.commit, "kind": origin.kind},
                        "repos": reports}, indent=2))
    fine = ("current", "held") if check else ("current", "held", "updated")
    return 0 if all(r["state"] in fine for r in reports) else 1


def main(argv: Optional[List[str]] = None) -> int:
    args = build_parser().parse_args(argv)
    return run(args.repos, source=args.source, branch=args.branch, check=args.check, force=args.force,
               as_json=args.as_json, timeout=args.timeout)
