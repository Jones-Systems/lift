#!/usr/bin/env python3
"""Check the Lift checkout for private paths, app exceptions and credentials."""

import argparse
import json
import os
from pathlib import Path
import plistlib
import re
import stat
import subprocess
import sys
from xml.parsers import expat


ROOT = Path(__file__).resolve().parents[1]
PRIVATE_ROOTS = {"sources", "docs", "configs", ".agents", ".codex"}
EXCLUDED_FILES = {
    "apps/form/scripts/capture-local.cjs",
    "apps/form/scripts/capture-native-matrix.cjs",
    "apps/form/scripts/native-matrix.md",
}
CREDENTIAL_NAMES = {".env", ".env.local", ".env.production", ".env.development"}
CREDENTIAL_SUFFIXES = (".p12", ".mobileprovision", ".keystore", ".jks")
EXCEPTION_KEY = "NSExceptionDomains"
JSON_STRING = re.compile(r'("(?:[^"\\]|\\.)*")(\s*:)?')
SECRET = re.compile(
    r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----"
    r"|gh[po]_[A-Za-z0-9]{36}"
    r"|github_pat_[A-Za-z0-9_]{22,}"
    r"|sk-(?:proj|ant)-[A-Za-z0-9_-]{16,}"
    r"|AKIA[0-9A-Z]{16}"
    r"|xox[baprs]-[A-Za-z0-9-]{16,}"
)


def raise_walk_error(error):
    raise error


def scan_paths(root):
    if (root / ".git").exists():
        listing = subprocess.check_output(
            ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
            cwd=root, stderr=subprocess.DEVNULL,
        )
        return sorted({os.fsdecode(name) for name in listing.split(b"\0") if name})

    names = []
    for parent, directories, files in os.walk(root, onerror=raise_walk_error):
        directories[:] = [name for name in directories if name not in {".git", "node_modules"}]
        for name in files + [name for name in directories if (Path(parent) / name).is_symlink()]:
            if name != ".git":
                names.append((Path(parent) / name).relative_to(root).as_posix())
    return sorted(names)


def decode_text(data):
    if data.startswith((b"\xff\xfe\0\0", b"\0\0\xfe\xff")):
        return data.decode("utf-32", errors="replace")
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16", errors="replace")
    if b"\0" in data:
        return None
    return data.decode("utf-8-sig", errors="replace")


def plist_key_lines(data):
    if data.startswith(b"bplist00"):
        def contains_key(value):
            if isinstance(value, dict):
                return EXCEPTION_KEY in value or any(contains_key(item) for item in value.values())
            return isinstance(value, list) and any(contains_key(item) for item in value)

        return [1] if contains_key(plistlib.loads(data)) else []

    parser = expat.ParserCreate()
    lines = []
    key = []
    key_line = None

    def start(name, _attributes):
        nonlocal key_line
        if name == "key":
            key_line = parser.CurrentLineNumber

    def characters(value):
        if key_line is not None:
            key.append(value)

    def end(name):
        nonlocal key_line
        if name == "key":
            if "".join(key) == EXCEPTION_KEY:
                lines.append(key_line)
            key.clear()
            key_line = None

    parser.StartElementHandler = start
    parser.CharacterDataHandler = characters
    parser.EndElementHandler = end
    parser.Parse(data, True)
    return lines


def app_exception_lines(path, data, content):
    if path.name == "app.json":
        if content is None:
            raise ValueError("app.json must use text encoding")
        json.loads(content)
        return [
            content.count("\n", 0, token.start()) + 1
            for token in JSON_STRING.finditer(content)
            if token[2] is not None and json.loads(token[1]) == EXCEPTION_KEY
        ]
    if path.suffix in {".plist", ".entitlements"}:
        return plist_key_lines(data)
    return []


def findings(root, name, terms):
    path = root / name
    try:
        if not path.parent.resolve().is_relative_to(root):
            yield "scan-error", 1
            return
        mode = path.lstat().st_mode
    except FileNotFoundError:
        return  # A tracked file deleted in the working tree has no content to scan.
    except (OSError, RuntimeError):
        yield "scan-error", 1
        return

    parts = path.relative_to(root).parts
    if parts[0] in PRIVATE_ROOTS and (len(parts) > 1 or path.is_symlink()):
        yield "private-root", 1
    if name in EXCLUDED_FILES:
        yield "excluded-form-file", 1
    filename = path.name.casefold()
    if filename in CREDENTIAL_NAMES or filename.endswith(CREDENTIAL_SUFFIXES):
        yield "credential-file", 1

    try:
        if stat.S_ISLNK(mode):
            data = os.fsencode(os.readlink(path))
        elif stat.S_ISREG(mode):
            data = path.read_bytes()
        else:
            return
    except OSError:
        yield "scan-error", 1
        return

    content = decode_text(data)
    if content is not None:
        content = content.replace("\r\n", "\n").replace("\r", "\n")
    if stat.S_ISREG(mode):
        try:
            for line in app_exception_lines(path, data, content):
                yield "app-exception-domains", line
        except (ValueError, expat.ExpatError, OverflowError, RecursionError) as error:
            yield "invalid-app-config", getattr(error, "lineno", 1)
    if content is None:
        # Binary bytes can match a short private term by chance, so look only for secrets, which are long.
        content, terms = data.decode("latin-1"), ()
    for match in SECRET.finditer(content):
        yield "secret-pattern", content.count("\n", 0, match.start()) + 1
    if terms:
        for line_number, line in enumerate(content.split("\n"), 1):
            folded_line = line.casefold()
            if any(term in folded_line for term in terms):
                yield "private-term", line_number


def report(rule, name, line, terms):
    if SECRET.search(name) or any(term in name.casefold() for term in terms):
        name = "[redacted]"
    safe_path = json.dumps(name, ensure_ascii=True)[1:-1]
    print(f"{rule} {safe_path}:{line}", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT, help="Checkout or standalone directory to scan")
    parser.add_argument("--private-terms-file", type=Path, help="Local-only list kept outside the checkout")
    args = parser.parse_args()
    root = args.root.resolve()
    terms = ()
    if args.private_terms_file is not None:
        try:
            terms_file = args.private_terms_file.resolve(strict=True)
            if terms_file.is_relative_to(root):
                raise ValueError("Private terms file must remain outside the checkout")
            lines = terms_file.read_text(encoding="utf-8-sig").splitlines()
            terms = tuple(line.casefold() for line in map(str.strip, lines) if line and not line.startswith("#"))
        except (OSError, ValueError):
            report("private-terms-file-error", ".", 1, ())
            return 2
    try:
        if not root.is_dir():
            raise NotADirectoryError
        paths = scan_paths(root)
    except (OSError, subprocess.SubprocessError):
        report("scan-error", ".", 1, terms)
        return 2
    failed = False
    for name in paths:
        for rule, line in sorted(set(findings(root, name, terms))):
            report(rule, name, line, terms)
            failed = True
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
