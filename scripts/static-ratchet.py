#!/usr/bin/env python3
"""Ratchet risky static patterns in public Python and TypeScript/JavaScript sources.

Scope: files under apps, packages, scripts and services. In a Git checkout the
scope is Git's tracked and unignored files; elsewhere (such as the public check
workspace) it is a directory walk. Both skip dependency, build output, cache
and dot directories and the ignored native projects, so the two scopes agree.

Python files are parsed with `ast`. TypeScript/JavaScript files pass through a
small lexer that separates code from comments, strings, template text and
regular expressions, so prose and string contents never count as code.

scripts/static-ratchet-baseline.json records the exact count per rule and file
of the violations that already existed. A new violation, or more occurrences in
a baselined file, fails. A lower count fails too until the baseline is
tightened with --update-baseline, so counts can only go down. That flag never
raises a count and is refused under CI. Zero-tolerance rules cannot be
baselined. Raising an allowance needs a deliberate, reviewed edit of the JSON.

Exit status: 0 when the tree matches the baseline, 1 on a ratchet failure,
2 on a usage, scope or baseline error.

Usage: python3 -B scripts/static-ratchet.py [--json] [--update-baseline]
           [--root DIR] [--baseline FILE]
"""

import argparse
import ast
import bisect
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import warnings


BASELINE_SCHEMA = "lift.static-ratchet-baseline/v1"
REPORT_SCHEMA = "lift.static-ratchet-report/v1"
DEFAULT_BASELINE = "scripts/static-ratchet-baseline.json"
SCAN_ROOTS = ("apps", "packages", "scripts", "services")
EXCLUDED_DIRS = frozenset({"node_modules", "dist", "build", "coverage", "__pycache__"})
# Prebuild output and local evidence are ignored by Git; a copied workspace may still contain them.
EXCLUDED_PREFIXES = ("apps/form/ios/", "apps/form/android/", "apps/form/evidence/")
PYTHON_SUFFIXES = (".py",)
SCRIPT_SUFFIXES = (".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs")

RULES = {
    "py-bare-except": "bare `except:` also traps SystemExit and KeyboardInterrupt",
    "py-duplicate-dict-key": "a repeated dict literal key silently drops the earlier value",
    "py-eval-exec": "`eval`/`exec` runs dynamically built code",
    "py-mutable-default": "a mutable default argument is shared across calls",
    "py-shell-true": "`shell=` other than False hands the command line to a shell",
    "py-syntax-error": "the file does not parse, so no other rule can check it",
    "js-empty-catch": "an empty `catch {}` block silently discards the error",
    "js-eval": "`eval(` runs dynamically built code",
    "js-new-function": "`new Function(` / `Function(` compiles dynamically built code",
    "test-only": "a focused `.only` test silently drops the rest of the suite",
    "test-skip": "a skipped test proves nothing while it still looks covered",
    "ts-as-any": "`as any` turns off type checking for the expression",
    "ts-ignore": "`@ts-ignore` hides whatever error is on the next line",
    "ts-nocheck": "`@ts-nocheck` turns off type checking for the whole file",
}
# Always defects: focusing silently drops tests, a duplicate key drops data, an unparsable file is unchecked.
ZERO_TOLERANCE = frozenset({"py-duplicate-dict-key", "py-syntax-error", "test-only"})
# Test harnesses load transpiled TypeScript with `new Function('require', 'module', 'exports', code)`;
# the dynamic-code rule guards shipped and tooling source, where that pattern has no reason to exist.
TEST_PATH = re.compile(r"(?:^|/)(?:__tests__|tests?|e2e)/|\.(?:test|spec)\.[cm]?[jt]sx?$")
TEST_EXEMPT = frozenset({"js-new-function"})

MUTABLE_CALLS = frozenset({"list", "dict", "set", "bytearray", "defaultdict", "OrderedDict", "Counter", "deque"})
MUTABLE_NODES = (ast.List, ast.Dict, ast.Set, ast.ListComp, ast.DictComp, ast.SetComp)

# (rule, literal every match contains, pattern). Patterns lead with their literal, which keeps scans fast;
# the fixed-width lookbehind after it rejects identifiers and member access such as `.eval(` or `xas any`.
CODE_PATTERNS = (
    ("ts-as-any", "any", re.compile(r"as(?<![\w$.]as)\s+any(?![\w$])")),
    ("js-eval", "eval", re.compile(r"eval(?<![\w$.]eval)\s*\(")),
    ("js-new-function", "Function", re.compile(r"Function(?<![\w$.]Function)\s*\(")),
    ("test-skip", "skip", re.compile(r"(?<![\w$.])(?:describe|it|test|suite)\s*\.\s*skip(?![\w$])")),
    ("test-only", "only", re.compile(r"(?<![\w$.])(?:describe|it|test|suite)\s*\.\s*only(?![\w$])")),
)
EMPTY_CATCH = re.compile(r"catch(?<![\w$.]catch)\s*(?:\([^()]*\))?\s*\{(\s*)\}")
# TypeScript honours a directive only at the start of a comment line, after slashes, stars and spaces.
COMMENT_PATTERNS = (
    ("ts-ignore", re.compile(r"^[\s/*]*(@ts-ignore)(?![\w-])", re.M)),
    ("ts-nocheck", re.compile(r"^[\s/*]*(@ts-nocheck)(?![\w-])", re.M)),
)
SPECIAL = re.compile(r"[/'\"`{}]")
STRING_BODY = {quote: re.compile(r"(?:[^%s\\\n]|\\[\s\S])*" % quote) for quote in "'\""}
TEMPLATE_BODY = re.compile(r"(?:[^`\\$]|\\[\s\S]|\$(?!\{))*")
REGEX_BODY = re.compile(r"(?:[^/\\\[\n]|\\[^\n]|\[(?:[^\]\\\n]|\\[^\n])*\]?)*")
NEWLINE = re.compile(r"\n")
NOT_NEWLINE = re.compile(r"[^\n]")
# A slash after one of these starts a regular expression literal; elsewhere it divides.
REGEX_PRECEDERS = frozenset("(,=:[!&|?{};+-*%<>~^")
REGEX_KEYWORDS = frozenset({"return", "typeof", "case", "do", "else", "in", "of", "new", "delete",
                            "void", "throw", "instanceof", "yield", "await"})


class UsageError(Exception):
    """A usage, scope or baseline problem; reported with exit status 2."""


def excluded(relative):
    parts = relative.split("/")
    if parts[0] not in SCAN_ROOTS or relative.startswith(EXCLUDED_PREFIXES):
        return True
    return any(part in EXCLUDED_DIRS or part.startswith(".") for part in parts[:-1])


def candidate(relative):
    return relative.endswith(PYTHON_SUFFIXES + SCRIPT_SUFFIXES) and not excluded(relative)


def raise_walk_error(error):
    raise error


def scan_paths(root):
    """Sorted relative paths of regular files in scope."""
    if (root / ".git").exists():
        listing = subprocess.check_output(
            ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", *SCAN_ROOTS],
            cwd=root, stderr=subprocess.DEVNULL)
        names = {os.fsdecode(name) for name in listing.split(b"\0") if name}
    else:
        names = set()
        for top in SCAN_ROOTS:
            if not (root / top).is_dir() or (root / top).is_symlink():
                continue  # Git lists a symlinked root as one link, never its contents.
            for parent, directories, files in os.walk(root / top, onerror=raise_walk_error):
                directories[:] = [name for name in directories
                                  if name not in EXCLUDED_DIRS and not name.startswith(".")]
                for name in files:
                    names.add((Path(parent) / name).relative_to(root).as_posix())
    return sorted(name for name in names if candidate(name)
                  and (root / name).is_file() and not (root / name).is_symlink())


UNKNOWN_KEY = object()


def literal_key(node):
    """The runtime value of a literal dict key, or UNKNOWN_KEY when it is computed or unhashable."""
    try:
        value = ast.literal_eval(node)
        hash(value)
    except (ValueError, TypeError, SyntaxError, MemoryError, RecursionError):
        return UNKNOWN_KEY
    return value


def python_findings(source, relative):
    """(line, rule) pairs for one Python file."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")  # e.g. invalid escapes; the ratchet reports only its own rules
            tree = ast.parse(source, filename=relative)
    except (SyntaxError, ValueError) as error:
        return [(getattr(error, "lineno", None) or 1, "py-syntax-error")]
    found = []
    for node in ast.walk(tree):
        if isinstance(node, ast.ExceptHandler) and node.type is None:
            found.append((node.lineno, "py-bare-except"))
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
            for default in [*node.args.defaults, *(value for value in node.args.kw_defaults if value is not None)]:
                call = default.func if isinstance(default, ast.Call) else None
                name = call.id if isinstance(call, ast.Name) else call.attr if isinstance(call, ast.Attribute) else None
                if isinstance(default, MUTABLE_NODES) or name in MUTABLE_CALLS:
                    found.append((default.lineno, "py-mutable-default"))
        elif isinstance(node, ast.Call):
            function = node.func
            if (isinstance(function, ast.Name) and function.id in {"eval", "exec"}) or (
                    isinstance(function, ast.Attribute) and function.attr in {"eval", "exec"}
                    and isinstance(function.value, ast.Name) and function.value.id == "builtins"):
                found.append((node.lineno, "py-eval-exec"))
            for keyword in node.keywords:
                if keyword.arg == "shell" and not (isinstance(keyword.value, ast.Constant)
                                                   and keyword.value.value in (False, None)):
                    found.append((keyword.value.lineno, "py-shell-true"))
        elif isinstance(node, ast.Dict):
            literal_keys, name_keys = [], set()
            for key in node.keys:
                if key is None:
                    continue
                if isinstance(key, (ast.Name, ast.Attribute)):
                    identity = ast.dump(key)
                    if identity in name_keys:
                        found.append((key.lineno, "py-duplicate-dict-key"))
                    name_keys.add(identity)
                    continue
                value = literal_key(key)
                if value is UNKNOWN_KEY:
                    continue
                # Python equality decides dict identity, so 1, 1.0 and True collide exactly as at runtime.
                if value in literal_keys:
                    found.append((key.lineno, "py-duplicate-dict-key"))
                else:
                    literal_keys.append(value)
    return found


def trailing_word(chunk):
    position = len(chunk)
    while position and (chunk[position - 1].isalnum() or chunk[position - 1] in "_$"):
        position -= 1
    return chunk[position:]


def lex_script(text):
    """Split TS/JS into code with every non-code character blanked, plus comment spans.

    Newlines survive so offsets keep their line numbers. Strings, template text and
    regular expressions keep their delimiters; their contents become spaces.
    """
    length = len(text)
    blanks, comments = [], []
    braces = []  # open-brace depth of each enclosing template substitution
    previous, tail, index = "", "", 0  # last significant code character and the code chunk it ends

    def template(start):
        """Blank template text from `start`; return where code resumes."""
        end = TEMPLATE_BODY.match(text, start).end()
        blanks.append((start, end))
        if text.startswith("${", end):
            braces.append(0)
            return end + 2
        return min(end + 1, length)

    while True:
        match = SPECIAL.search(text, index)
        chunk = text[index:match.start() if match else length].rstrip()
        if chunk:
            previous, tail = chunk[-1], chunk
        if not match:
            break
        index = match.start()
        char = text[index]
        if text.startswith(("//", "/*"), index):
            if text[index + 1] == "/":
                end = text.find("\n", index)
                end = length if end < 0 else end
            else:
                end = text.find("*/", index + 2)
                end = length if end < 0 else end + 2
            comments.append((index, end))
            blanks.append((index, end))
            index = end
        elif char in "'\"":
            end = STRING_BODY[char].match(text, index + 1).end()
            blanks.append((index + 1, end))
            index = end + 1 if text.startswith(char, end) else end
            previous, tail = char, ""
        elif char == "`":
            index = template(index + 1)
            previous, tail = "`", ""
        elif char == "/":
            if previous == "" or previous in REGEX_PRECEDERS or trailing_word(tail) in REGEX_KEYWORDS:
                end = REGEX_BODY.match(text, index + 1).end()
                blanks.append((index + 1, end))
                index = end + 1 if text.startswith("/", end) else end
            else:
                index += 1
            previous, tail = "/", ""
        elif char == "}" and braces and braces[-1] == 0:
            braces.pop()
            index = template(index + 1)
            previous, tail = "`", ""
        else:
            if braces:
                braces[-1] += 1 if char == "{" else -1
            previous, tail = char, ""
            index += 1
    pieces, last = [], 0
    for start, end in blanks:
        pieces += [text[last:start], NOT_NEWLINE.sub(" ", text[start:end])]
        last = end
    pieces.append(text[last:])
    return "".join(pieces), comments


def script_findings(text, relative):
    """(line, rule) pairs for one TypeScript/JavaScript file."""
    code, comments = lex_script(text)
    newlines = [match.start() for match in NEWLINE.finditer(text)]

    def line(offset):
        return bisect.bisect_right(newlines, offset - 1) + 1

    is_test = bool(TEST_PATH.search(relative))
    found = []
    for rule, needle, pattern in CODE_PATTERNS:
        if needle in code and not (is_test and rule in TEST_EXEMPT):
            found.extend((line(match.start()), rule) for match in pattern.finditer(code))
    starts = [start for start, _ in comments]
    for match in EMPTY_CATCH.finditer(code) if "catch" in code else ():
        body_start, body_end = match.span(1)
        # A comment inside the braces documents the swallow, so the block is not silent.
        first = bisect.bisect_left(starts, body_start)
        if first < len(starts) and starts[first] < body_end:
            continue
        found.append((line(match.start()), "js-empty-catch"))
    for start, end in comments:
        for rule, pattern in COMMENT_PATTERNS:
            found.extend((line(start + match.start(1)), rule) for match in pattern.finditer(text[start:end]))
    return found


def collect(root):
    """All findings in scope as sorted {path, line, rule} records, plus the scanned file counts."""
    paths = scan_paths(root)
    findings = []
    languages = {"python": 0, "script": 0}
    for relative in paths:
        data = (root / relative).read_bytes()
        if relative.endswith(PYTHON_SUFFIXES):
            languages["python"] += 1
            pairs = python_findings(data, relative)
        else:
            languages["script"] += 1
            pairs = script_findings(data.decode("utf-8", errors="replace"), relative)
        findings.extend({"path": relative, "line": number, "rule": rule} for number, rule in pairs)
    findings.sort(key=lambda item: (item["path"], item["line"], item["rule"]))
    return findings, languages


def tally(findings):
    counts = {}
    for item in findings:
        files = counts.setdefault(item["rule"], {})
        files[item["path"]] = files.get(item["path"], 0) + 1
    return {rule: dict(sorted(files.items())) for rule, files in sorted(counts.items())}


def serialize_baseline(counts):
    rules = {rule: dict(sorted(files.items())) for rule, files in sorted(counts.items()) if files}
    total = sum(sum(files.values()) for files in rules.values())
    return json.dumps({"schema": BASELINE_SCHEMA, "total": total, "rules": rules}, indent=2) + "\n"


def read_baseline(path):
    try:
        data = json.loads(path.read_text())
    except FileNotFoundError:
        raise UsageError(f"Static ratchet baseline is missing: {path}") from None
    except json.JSONDecodeError as error:
        raise UsageError(f"Static ratchet baseline is not valid JSON: {path}: {error}") from None
    if not isinstance(data, dict) or set(data) != {"schema", "total", "rules"} or data["schema"] != BASELINE_SCHEMA \
            or not isinstance(data["rules"], dict):
        raise UsageError(f"Static ratchet baseline has an unknown shape: {path}")
    total = 0
    for rule, files in data["rules"].items():
        if rule not in RULES:
            raise UsageError(f"Static ratchet baseline names an unknown rule: {rule}")
        if rule in ZERO_TOLERANCE:
            raise UsageError(f"Static ratchet baseline may not allow zero-tolerance rule {rule}")
        if not isinstance(files, dict):
            raise UsageError(f"Static ratchet baseline rule {rule} must map files to counts")
        for relative, count in files.items():
            if not isinstance(relative, str) or relative.startswith("/") or "\\" in relative \
                    or ".." in relative.split("/") or not candidate(relative):
                raise UsageError(f"Static ratchet baseline has an out-of-scope path for {rule}: {relative!r}")
            if type(count) is not int or count < 1:
                raise UsageError(f"Static ratchet baseline has an invalid count for {rule} in {relative}")
            total += count
    if type(data["total"]) is not int or data["total"] != total:
        raise UsageError(f"Static ratchet baseline total {data['total']} does not match its entries ({total})")
    return data["rules"]


def compare(findings, baseline):
    """Regressions (more than allowed) and stale entries (fewer than allowed), each sorted."""
    current = tally(findings)
    lines = {}
    for item in findings:
        lines.setdefault((item["rule"], item["path"]), []).append(item["line"])
    regressions, stale = [], []
    for rule in sorted(set(current) | set(baseline)):
        found, allowed = current.get(rule, {}), baseline.get(rule, {})
        for relative in sorted(set(found) | set(allowed)):
            count, limit = found.get(relative, 0), allowed.get(relative, 0)
            entry = {"rule": rule, "path": relative, "allowed": limit, "found": count}
            if count > limit:
                regressions.append({**entry, "lines": lines[(rule, relative)]})
            elif count < limit:
                stale.append(entry)
    return regressions, stale


def report(root, baseline_path):
    try:
        findings, languages = collect(root)
    except (OSError, subprocess.SubprocessError) as error:
        raise UsageError(f"Static ratchet could not read its scope under {root}: {error}") from None
    scanned = languages["python"] + languages["script"]
    if scanned == 0:
        raise UsageError(f"Static ratchet found no Python or TypeScript/JavaScript files under {root}; refusing an empty scope")
    baseline = read_baseline(baseline_path)
    regressions, stale = compare(findings, baseline)
    totals = {rule: sum(files.values()) for rule, files in tally(findings).items()}
    return {
        "schema": REPORT_SCHEMA,
        "status": "failed" if regressions or stale else "passed",
        "scanned_files": {**languages, "total": scanned},
        "rule_totals": {rule: totals.get(rule, 0) for rule in sorted(RULES)},
        "baseline_total": sum(sum(files.values()) for files in baseline.values()),
        "regressions": regressions,
        "stale_baseline": stale,
        "findings": findings,
    }


def describe(result, baseline_label):
    scanned = result["scanned_files"]
    lines = [f"Static ratchet scanned {scanned['total']} files ({scanned['python']} Python, "
             f"{scanned['script']} TypeScript/JavaScript); {len(result['findings'])} findings, "
             f"{result['baseline_total']} baselined."]
    for item in result["regressions"]:
        where = ", ".join(str(number) for number in item["lines"])
        tolerance = " (zero tolerance)" if item["rule"] in ZERO_TOLERANCE else ""
        lines.append(f"NEW {item['rule']}{tolerance}: {item['path']}:{where} "
                     f"({item['found']} found, {item['allowed']} allowed): {RULES[item['rule']]}")
    for item in result["stale_baseline"]:
        lines.append(f"STALE {item['rule']}: {item['path']} ({item['found']} found, {item['allowed']} allowed)")
    if result["stale_baseline"]:
        lines.append(f"Violations were removed; run `python3 -B scripts/static-ratchet.py --update-baseline` "
                     f"to lower {baseline_label} and keep the ratchet tight.")
    if result["status"] == "passed":
        lines.append("Static ratchet passed: no new violations and the baseline is exact.")
    return "\n".join(lines) + "\n"


def main(argv=None, out=None, err=None):
    out, err = out or sys.stdout, err or sys.stderr
    parser = argparse.ArgumentParser(description="Ratchet risky static patterns against an exact per-file baseline.")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent,
                        help="Repository root to scan (default: this checkout)")
    parser.add_argument("--baseline", type=Path, help=f"Baseline file (default: ROOT/{DEFAULT_BASELINE})")
    parser.add_argument("--json", action="store_true", help="Print the deterministic JSON report")
    parser.add_argument("--update-baseline", action="store_true",
                        help="Lower the baseline to the current counts; never raises a count; refused under CI")
    args = parser.parse_args(argv)
    root = args.root.resolve()
    baseline_path = (args.baseline or root / DEFAULT_BASELINE).resolve()
    label = baseline_path.relative_to(root).as_posix() if baseline_path.is_relative_to(root) else str(baseline_path)
    try:
        if args.update_baseline and os.environ.get("CI"):
            raise UsageError("--update-baseline is refused under CI; lower the baseline intentionally in a commit")
        result = report(root, baseline_path)
    except UsageError as error:
        err.write(f"{error}\n")
        return 2
    if args.update_baseline:
        if result["regressions"]:
            err.write(describe({**result, "stale_baseline": []}, label))
            err.write("--update-baseline never raises an allowance; fix the new violations first.\n")
            return 1
        baseline_path.write_text(serialize_baseline(tally(result["findings"])))
        lowered = sum(item["allowed"] - item["found"] for item in result["stale_baseline"])
        out.write(f"Lowered {label} by {lowered} to {len(result['findings'])} baselined violations.\n")
        return 0
    if args.json:
        out.write(json.dumps(result, indent=2, sort_keys=True) + "\n")
    else:
        (out if result["status"] == "passed" else err).write(describe(result, label))
    return 0 if result["status"] == "passed" else 1


if __name__ == "__main__":
    sys.exit(main())
