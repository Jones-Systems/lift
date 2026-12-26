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
ENV_TEMPLATES = {".env.example", ".env.sample", ".env.template"}
CREDENTIAL_EXTENSIONS = {"p12", "mobileprovision", "keystore", "jks", "p8", "pem", "key", "pfx"}
EXCEPTION_KEY = "NSExceptionDomains"
ARBITRARY_LOAD_KEYS = {
    "NSAllowsArbitraryLoads", "NSAllowsArbitraryLoadsForMedia", "NSAllowsArbitraryLoadsInWebContent",
}
JSON_STRING = re.compile(r'("(?:[^"\\]|\\.)*")(\s*:\s*)?')
OCTET = r"(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)"
PRIVATE_NETWORK = re.compile(
    r"\.ts\.net\b"
    rf"|(?<![\d.])100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.{OCTET}\.{OCTET}(?!\d|\.\d)",
    re.IGNORECASE,
)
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


def binary_plist_findings(value):
    if isinstance(value, dict):
        for key, item in value.items():
            if key == EXCEPTION_KEY:
                yield "app-exception-domains", 1
            if key in ARBITRARY_LOAD_KEYS and item is True:
                yield "app-arbitrary-loads", 1
            yield from binary_plist_findings(item)
    elif isinstance(value, list):
        for item in value:
            yield from binary_plist_findings(item)


def plist_findings(data):
    if data.startswith(b"bplist00"):
        return binary_plist_findings(plistlib.loads(data))

    parser = expat.ParserCreate()
    issues = []
    key = []
    key_line = None
    arbitrary_load_line = None

    def start(name, _attributes):
        nonlocal key_line, arbitrary_load_line
        if arbitrary_load_line is not None and name == "true":
            issues.append(("app-arbitrary-loads", arbitrary_load_line))
        arbitrary_load_line = None
        if name == "key":
            key_line = parser.CurrentLineNumber

    def characters(value):
        if key_line is not None:
            key.append(value)

    def end(name):
        nonlocal key_line, arbitrary_load_line
        if name == "key":
            field = "".join(key)
            if field == EXCEPTION_KEY:
                issues.append(("app-exception-domains", key_line))
            elif field in ARBITRARY_LOAD_KEYS:
                arbitrary_load_line = key_line
            key.clear()
            key_line = None

    parser.StartElementHandler = start
    parser.CharacterDataHandler = characters
    parser.EndElementHandler = end
    parser.Parse(data, True)
    return issues


def app_config_findings(path, data, content):
    if path.suffix.casefold() == ".json":
        if content is None:
            raise ValueError("JSON must use text encoding")
        if path.name.casefold() == "app.json":
            json.loads(content)
        # Inspect every occurrence, including duplicate and escaped keys.
        for token in JSON_STRING.finditer(content):
            if token[2] is None:
                continue
            key = json.loads(token[1])
            if key == EXCEPTION_KEY:
                yield "app-exception-domains", content.count("\n", 0, token.start()) + 1
            elif key in ARBITRARY_LOAD_KEYS and content.startswith("true", token.end()):
                yield "app-arbitrary-loads", content.count("\n", 0, token.start()) + 1
    elif path.suffix.casefold() in {".plist", ".entitlements"}:
        yield from plist_findings(data)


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
    env_file = filename == ".env" or (filename.startswith(".env.") and filename not in ENV_TEMPLATES)
    if env_file or ("." in filename and filename.rsplit(".", 1)[1] in CREDENTIAL_EXTENSIONS):
        yield "credential-file", 1
    if PRIVATE_NETWORK.search(name):
        yield "private-network", 1

    try:
        if stat.S_ISLNK(mode):
            target = os.readlink(path)
            if os.path.isabs(target) or not path.resolve().is_relative_to(root):
                yield "unsafe-symlink", 1
            data = os.fsencode(target)
        elif stat.S_ISREG(mode):
            data = path.read_bytes()
        else:
            return
    except (OSError, RuntimeError):
        yield "scan-error", 1
        return

    content = decode_text(data)
    if content is not None:
        content = content.replace("\r\n", "\n").replace("\r", "\n")
    if stat.S_ISREG(mode):
        try:
            yield from app_config_findings(path, data, content)
        except (ValueError, expat.ExpatError, OverflowError, RecursionError) as error:
            yield "invalid-app-config", getattr(error, "lineno", 1)
    if content is None:
        # Binary bytes can match a short private term by chance. Keep structured pattern checks.
        content, terms = data.decode("latin-1"), ()
    for match in PRIVATE_NETWORK.finditer(content):
        yield "private-network", content.count("\n", 0, match.start()) + 1
    for match in SECRET.finditer(content):
        yield "secret-pattern", content.count("\n", 0, match.start()) + 1
    if terms:
        for line_number, line in enumerate(content.split("\n"), 1):
            folded_line = line.casefold()
            if any(term in folded_line for term in terms):
                yield "private-term", line_number


def report(rule, name, line, terms):
    if SECRET.search(name) or PRIVATE_NETWORK.search(name) or any(term in name.casefold() for term in terms):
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
