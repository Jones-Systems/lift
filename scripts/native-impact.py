"""Observe native inputs without executing product code or authorizing reuse."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import posixpath
import re
import stat
import subprocess


SCHEMA = "lift-native-inputs/v1"
DOMAIN = b"lift-native-inputs/v1\0launch\0"
RECORD_DOMAIN = b"lift-native-record/v1\0launch\0"
WORKFLOW = ".github/workflows/form-ios-simulator.yml"
HELPER = "scripts/native-impact.py"
TEST = "scripts/native-impact.test.py"
SHA = re.compile(r"[0-9a-f]{40}")
SHADOW_SCHEMA = "lift-native-shadow/v1"
AREA = re.compile(r"[A-Za-z0-9_.-]{1,64}")
STATIC_IMPORT = (r"(from|require\(|import\()[[:space:]]*['\"]\.\.?/[^'\"]*['\"]")
DYNAMIC_IMPORT = r"(require|import)\([[:space:]]*[^'\"`[:space:])]"
LOCAL_SPEC = ("file:", "link:", "workspace:", "portal:")
CONFIGS = tuple("apps/form/" + name + "." + ext for name in ("metro.config", "app.config", "babel.config")
                for ext in ("js", "cjs", "mjs", "ts")) + ("apps/form/app.json",)


class Unknown(ValueError):
    """A bounded reason code, never raw Git output or source content."""


def git(repo, *args):
    try:
        return subprocess.run(
            ["git", "--no-replace-objects", "-c", "core.fsmonitor=false",
             "-C", str(repo), *args], check=True, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, timeout=15,
            env={**os.environ, "GIT_OPTIONAL_LOCKS": "0"}).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise Unknown("git-object-unavailable") from exc


def commit(repo, expected):
    if not SHA.fullmatch(expected):
        raise Unknown("invalid-commit")
    actual = git(repo, "rev-parse", "--verify", "HEAD").decode().strip()
    if actual != expected or git(repo, "cat-file", "-t", expected) != b"commit\n":
        raise Unknown("checkout-commit-mismatch")
    if git(repo, "status", "--porcelain", "--untracked-files=all"):
        raise Unknown("checkout-not-clean")


def entry(repo, revision, path, kind, optional=False):
    raw = git(repo, "ls-tree", "-z", revision, "--", path)
    if not raw and optional:
        return {"path": path, "state": "absent"}
    try:
        meta, name = raw.rstrip(b"\0").split(b"\t")
        mode, actual_kind, oid = meta.decode("ascii").split()
        if name.decode("utf-8") != path or actual_kind != kind:
            raise ValueError
        if mode != ("040000" if kind == "tree" else "100644"):
            raise ValueError
        if not SHA.fullmatch(oid):
            raise ValueError
    except (ValueError, UnicodeError) as exc:
        raise Unknown("missing-or-unsupported-input") from exc
    if kind == "tree":
        # Including tree nodes catches symlinks/gitlinks before any filesystem read.
        for item in git(repo, "ls-tree", "-rzt", oid).split(b"\0"):
            if not item:
                continue
            metadata = item.split(b"\t", 1)[0].split()
            if len(metadata) != 3 or metadata[:2] not in (
                    [b"040000", b"tree"], [b"100644", b"blob"],
                    [b"100755", b"blob"]):
                raise Unknown("unsupported-tree-entry")
    return {"path": path, "mode": mode, "type": kind, "oid": oid}


def checked_out_blob(repo, revision, path, executing=None):
    result = entry(repo, revision, path, "blob")
    disk = Path(repo) / path
    try:
        if any(part.is_symlink() for part in (disk, *disk.parents)):
            raise Unknown("tooling-symlink")
        mode = disk.stat().st_mode
        if not stat.S_ISREG(mode) or mode & 0o111:
            raise Unknown("tooling-mode-mismatch")
        data = git(repo, "cat-file", "blob", result["oid"])
        if disk.read_bytes() != data:
            raise Unknown("tooling-bytes-mismatch")
        if executing is not None and Path(executing).resolve() != disk.resolve():
            raise Unknown("helper-location-mismatch")
    except OSError as exc:
        raise Unknown("tooling-file-unavailable") from exc
    return result


def provenance(source, tooling, env, event):
    if not isinstance(event, dict):
        raise Unknown("invalid-provenance")
    source_sha = env.get("SOURCE_SHA", "")
    tooling_sha = env.get("GITHUB_SHA", "")
    commit(source, source_sha)
    commit(tooling, tooling_sha)
    if env.get("GITHUB_REPOSITORY") != "Jones-Systems/lift":
        raise Unknown("repository-mismatch")
    workflow_sha = env.get("GITHUB_WORKFLOW_SHA", "")
    ref = env.get("GITHUB_REF", "")
    if (workflow_sha != tooling_sha or env.get("GITHUB_WORKFLOW_REF") !=
            "Jones-Systems/lift/" + WORKFLOW + "@" + ref):
        raise Unknown("workflow-ref-mismatch")
    event_name = env.get("GITHUB_EVENT_NAME", "")
    base_sha = "none"
    base_ref = "none"
    action = "none"
    if event_name == "pull_request":
        pr = event["pull_request"]
        number = event["number"]
        action = event["action"]
        base_sha, base_ref = pr["base"]["sha"], pr["base"]["ref"]
        if (type(number) is not int or number <= 0 or
                ref != f"refs/pull/{number}/merge" or
                action not in ("opened", "synchronize", "reopened", "edited") or
                pr["head"]["sha"] != source_sha or
                pr["head"]["repo"]["full_name"] != "Jones-Systems/lift" or
                pr["base"]["repo"]["full_name"] != "Jones-Systems/lift" or
                not SHA.fullmatch(base_sha) or not isinstance(base_ref, str) or
                not re.fullmatch(r"[A-Za-z0-9_./-]{1,200}", base_ref)):
            raise Unknown("pull-request-ref-mismatch")
        headers = git(tooling, "cat-file", "commit", tooling_sha).split(b"\n\n", 1)[0]
        parents = [line[7:].decode("ascii") for line in headers.splitlines()
                   if line.startswith(b"parent ")]
        if parents != [base_sha, source_sha]:
            raise Unknown("merge-parent-mismatch")
    elif event_name == "workflow_dispatch":
        inputs = event.get("inputs", {})
        if not isinstance(inputs, dict):
            raise Unknown("invalid-provenance")
        requested = inputs.get("source_sha", "") or tooling_sha
        if requested != source_sha or not re.fullmatch(r"refs/heads/[A-Za-z0-9_./-]{1,200}", ref):
            raise Unknown("dispatch-ref-mismatch")
    else:
        raise Unknown("unsupported-event")
    return {"repository": "Jones-Systems/lift", "source_sha": source_sha,
            "tooling_sha": tooling_sha, "workflow_sha": workflow_sha,
            "workflow_path": WORKFLOW, "ref": ref, "event": event_name,
            "action": action, "base_sha": base_sha, "base_ref": base_ref}


def fingerprint(value, domain=DOMAIN):
    encoded = json.dumps(value, sort_keys=True, separators=(",", ":"),
                         ensure_ascii=True).encode("ascii")
    return hashlib.sha256(domain + encoded).hexdigest()


def observe(source, tooling, env, event, executing=None):
    result = {"schema": SCHEMA, "mode": "full", "identity_status": "unknown",
              "reuse": "unknown", "input_digest": "", "record_digest": ""}
    try:
        origin = provenance(source, tooling, env, event)
        head, merge = origin["source_sha"], origin["tooling_sha"]
        inputs = {
            "head_app": entry(source, head, "apps/form", "tree"),
            "head_attributes": entry(source, head, ".gitattributes", "blob", optional=True),
            "tooling_driver": entry(tooling, merge, "apps/form/scripts", "tree"),
            "tooling_workflow": checked_out_blob(tooling, merge, WORKFLOW),
            "tooling_helper": checked_out_blob(tooling, merge, HELPER, executing),
            "tooling_self_test": checked_out_blob(tooling, merge, TEST),
        }
        for item in git(tooling, "ls-tree", "-rz", merge, "--", "apps/form/scripts").split(b"\0"):
            if item:
                metadata, name = item.split(b"\t", 1)
                mode, kind, oid = metadata.split()
                path = Path(tooling) / name.decode("utf-8")
                if (path.is_symlink() or not path.is_file() or
                        bool(path.stat().st_mode & 0o111) != (mode == b"100755") or
                        path.read_bytes() != git(tooling, "cat-file", "blob", oid.decode("ascii"))):
                    raise Unknown("tooling-driver-mismatch")
        # This is intentionally not a static JS dependency parser. Install hooks,
        # config, computed imports and Metro resolution need a future closure proof.
        # Even a well-formed fingerprint is never a reusable native identity here.
        payload = {"schema": SCHEMA, "launch": "public-disabled-api-unsigned",
                   "inputs": inputs, "dependency_guard": "unverified", "mode": "full"}
        record = {**payload, "provenance": origin}
        result.update(input_digest=fingerprint(payload), record=record,
                      record_digest=fingerprint(record, RECORD_DOMAIN),
                      reason="dependency-closure-unverified")
    except (Unknown, KeyError, TypeError, ValueError, UnicodeError, OSError) as exc:
        result["reason"] = str(exc) if isinstance(exc, Unknown) else "invalid-provenance"
    return result


def blob_text(repo, revision, path):
    raw = git(repo, "ls-tree", "-z", revision, "--", path)
    if not raw:
        return None
    meta = raw.split(b"\t", 1)[0].split()
    if len(meta) != 3 or meta[1] != b"blob":
        raise Unknown("unsupported-closure-input")
    return git(repo, "cat-file", "blob", meta[2].decode("ascii")).decode("utf-8")


def closure_scan(repo, head):
    """Static heuristic closure from apps/form at head; evidence only, never a proof.

    Relative imports that leave a root add that top-level area (for example
    services/api) as another root until a fixed point, so the shadow compares
    every tree the bundle can statically reach.
    """
    findings = set()
    root = blob_text(repo, head, "package.json")
    if root is not None and "workspaces" in json.loads(root):
        findings.add("root-workspaces")
    manifest = json.loads(blob_text(repo, head, "apps/form/package.json") or "{}")
    for group in ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies"):
        for spec in (manifest.get(group) or {}).values():
            if isinstance(spec, str) and (spec.startswith(LOCAL_SPEC) or "../" in spec):
                findings.add("local-dependency")
    lock = json.loads(blob_text(repo, head, "apps/form/package-lock.json") or "{}")
    for key, value in (lock.get("packages") or {}).items():
        if (key and not key.startswith("node_modules/")) or (isinstance(value, dict) and (
                value.get("link") or str(value.get("resolved", "")).startswith("file:"))):
            findings.add("lock-link")
    for path in CONFIGS:
        text = blob_text(repo, head, path)
        if text is not None and ("watchFolders" in text or "../" in text):
            findings.add("config-parent-reference")

    def grep(pattern, roots):
        try:
            raw = git(repo, "grep", "-I", "-z", "-o", "-E", "-e", pattern, head, "--", *roots)
        except Unknown:
            return []  # git grep exits 1 when nothing matches.
        rows = []
        for line in raw.split(b"\n"):
            fields = line.split(b"\0")
            if len(fields) >= 2:
                rows.append((fields[0].decode("utf-8").split(":", 1)[-1], fields[1].decode("utf-8")))
        return rows

    roots, pending = ["apps/form"], ["apps/form"]
    while pending and len(roots) <= 8:
        added = []
        for path, match in grep(STATIC_IMPORT, pending):
            quote = match[-1]
            target = posixpath.normpath(posixpath.join(
                posixpath.dirname(path), match[match.index(quote) + 1:-1]))
            if any((target + "/").startswith(item + "/") for item in roots + added):
                continue
            parts = target.split("/")
            area = "/".join(parts[:2])
            if (target.startswith("../") or len(parts) < 2 or
                    not all(AREA.fullmatch(part) for part in parts[:2])):
                findings.add("import-outside-repository")
                continue
            findings.add("cross-area-import")
            added.append(area)
        pending = sorted(set(added))
        roots.extend(pending)
    if pending:
        findings.add("closure-too-wide")
    dynamic = {path for path, _ in grep(DYNAMIC_IMPORT, roots)}
    blocking = findings - {"cross-area-import"}
    return {"closure": "escapes" if blocking else (
                "extended-static" if len(roots) > 1 else "contained-static"),
            "closure_roots": roots, "closure_findings": sorted(findings),
            "dynamic_import_files": len(dynamic)}


def shadow(tooling, env, event):
    """Predict, without acting, whether this PR's native build could be skipped.

    The simulator job always builds. This record pairs a prediction with that
    build so dependency-closure evidence accumulates before any reuse exists.
    """
    result = {"schema": SHADOW_SCHEMA, "authority": "observation-only", "reuse": "none",
              "would_skip": "unknown", "changed_inputs": [], "changed_areas": [],
              "changed_paths": 0, "closure": "unknown", "closure_roots": [],
              "closure_findings": [], "dynamic_import_files": 0}
    try:
        if env.get("GITHUB_REPOSITORY") != "Jones-Systems/lift":
            raise Unknown("repository-mismatch")
        if env.get("GITHUB_EVENT_NAME") != "pull_request" or not isinstance(event, dict):
            raise Unknown("no-pull-request-base")
        merge, head = env.get("GITHUB_SHA", ""), env.get("SOURCE_SHA", "")
        commit(tooling, merge)
        pr = event["pull_request"]
        base = pr["base"]["sha"]
        if not SHA.fullmatch(head) or pr["head"]["sha"] != head or not SHA.fullmatch(base):
            raise Unknown("pull-request-ref-mismatch")
        headers = git(tooling, "cat-file", "commit", merge).split(b"\n\n", 1)[0]
        parents = [line[7:].decode("ascii") for line in headers.splitlines()
                   if line.startswith(b"parent ")]
        if parents != [base, head]:
            raise Unknown("merge-parent-mismatch")
        pairs = {
            "head_app": (base, head, "apps/form", "tree", False),
            "head_attributes": (base, head, ".gitattributes", "blob", True),
            "tooling_driver": (base, merge, "apps/form/scripts", "tree", False),
            "tooling_workflow": (base, merge, WORKFLOW, "blob", False),
            "tooling_helper": (base, merge, HELPER, "blob", False),
            "tooling_self_test": (base, merge, TEST, "blob", False),
        }
        closure = closure_scan(tooling, head)
        for root in closure["closure_roots"][1:]:
            # Statically reached areas join the comparison the current digest omits.
            pairs["closure:" + root] = (base, head, root, "tree", True)
        changed = []
        for name, (old, new, path, kind, optional) in pairs.items():
            try:
                before = entry(tooling, old, path, kind, optional)
            except Unknown:
                before = None  # An input new in this PR counts as changed.
            if before != entry(tooling, new, path, kind, optional):
                changed.append(name)
        paths = [item.decode("utf-8") for item in
                 git(tooling, "diff", "--no-renames", "--name-only", "-z", base, head).split(b"\0") if item]
        areas = {"/".join(path.split("/")[:2]) if "/" in path else path for path in paths}
        result.update(changed_inputs=changed, changed_paths=len(paths),
                      changed_areas=sorted(a for a in areas if all(AREA.fullmatch(x) for x in a.split("/")))[:20])
        result.update(closure)
        skip = not changed and result["closure"] in ("contained-static", "extended-static")
        result.update(would_skip="true" if skip else "false",
                      reason="shadow-only-dependency-closure-unverified")
    except (Unknown, KeyError, TypeError, ValueError, UnicodeError, OSError) as exc:
        result["reason"] = str(exc) if isinstance(exc, Unknown) else "invalid-provenance"
    return result


def emit_shadow(result, env):
    if env.get("GITHUB_OUTPUT"):
        with open(env["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            output.write(f"would_skip={result['would_skip']}\n")
    encoded = json.dumps(result, sort_keys=True, ensure_ascii=True)
    if env.get("GITHUB_STEP_SUMMARY"):
        with open(env["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write("### Native impact shadow (prediction only; the build still runs)\n\n```json\n")
            summary.write(encoded + "\n```\n")
    print(encoded)


def emit(result, env):
    # Only fixed enums, bounded reason codes and hex enter Actions output syntax.
    if env.get("GITHUB_OUTPUT"):
        with open(env["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            for key in ("input_digest", "record_digest", "mode", "identity_status", "reuse"):
                output.write(f"{key}={result[key]}\n")
    encoded = json.dumps(result, sort_keys=True, ensure_ascii=True)
    if env.get("GITHUB_STEP_SUMMARY"):
        with open(env["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write("### Native input observation (not a reuse receipt)\n\n```json\n")
            summary.write(encoded + "\n```\n")
    print(encoded)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--tooling", type=Path, required=True)
    parser.add_argument("--shadow", action="store_true",
                        help="Compare PR base and head native inputs; never authorizes reuse")
    args = parser.parse_args()
    if not args.shadow and args.source is None:
        parser.error("--source is required unless --shadow is used")
    try:
        with open(os.environ["GITHUB_EVENT_PATH"], encoding="utf-8") as stream:
            event = json.load(stream)
    except (OSError, KeyError, ValueError):
        event = None
    if args.shadow:
        emit_shadow(shadow(args.tooling, os.environ, event), os.environ)
        return
    emit(observe(args.source, args.tooling, os.environ, event, __file__), os.environ)


if __name__ == "__main__":
    main()
