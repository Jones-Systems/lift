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
E2E_WORKFLOW = ".github/workflows/lift-ios-e2e.yml"
IOS_NODE_VERSION = "24.24.0"
HELPER = "scripts/native-impact.py"
TEST = "scripts/native-impact.test.py"
SHA = re.compile(r"[0-9a-f]{40}")
SHADOW_SCHEMA = "lift-native-shadow/v1"
AREA = re.compile(r"[A-Za-z0-9_.-]{1,64}")
STATIC_IMPORT = (r"(from|require\(|import\(|import[[:space:]]+)[[:space:]]*['\"]\.\.?/[^'\"]*['\"]")
DYNAMIC_IMPORT = r"(require|import)\([[:space:]]*[^'\"`[:space:])]"
LOCAL_SPEC = ("file:", "link:", "workspace:", "portal:")
CONFIGS = tuple("apps/form/" + name + "." + ext for name in ("metro.config", "app.config", "babel.config")
                for ext in ("js", "cjs", "mjs", "ts")) + ("apps/form/app.json",)


class Unknown(ValueError):
    """A bounded reason code, never raw Git output or source content."""


def git(repo, *args, data=None):
    try:
        return subprocess.run(
            ["git", "--no-replace-objects", "-c", "core.fsmonitor=false",
             "-C", str(repo), *args], check=True, input=data, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, timeout=15,
            env={**os.environ, "GIT_OPTIONAL_LOCKS": "0"}).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise Unknown("git-object-unavailable") from exc


def cat_blobs(repo, oids):
    """Fetch multiple blob objects in one git cat-file --batch subprocess."""
    unique = list(dict.fromkeys(oids))
    if not unique:
        return {}
    raw = git(repo, "cat-file", "--batch", data=("\n".join(unique) + "\n").encode("ascii"))
    blobs, pos = {}, 0
    for expected in unique:
        nl = raw.find(b"\n", pos)
        if nl < 0:
            raise Unknown("git-object-unavailable")
        header = raw[pos:nl].decode("ascii").split()
        pos = nl + 1
        if len(header) != 3 or header[0] != expected or header[1] != "blob" or not header[2].isdigit():
            raise Unknown("git-object-unavailable")
        size = int(header[2])
        if pos + size + 1 > len(raw) or raw[pos + size:pos + size + 1] != b"\n":
            raise Unknown("git-object-unavailable")
        blobs[expected] = raw[pos:pos + size]
        pos += size + 1
    if pos != len(raw):
        raise Unknown("git-object-unavailable")
    return blobs


def ls_tree_map(repo, revision, paths):
    """Fetch exact ls-tree metadata for multiple paths in one git subprocess."""
    if not paths:
        return {}
    raw = git(repo, "ls-tree", "-zt", revision, "--", *paths)
    found = {}
    for item in raw.split(b"\0"):
        if not item:
            continue
        try:
            meta, name = item.split(b"\t", 1)
            mode, actual_kind, oid = meta.decode("ascii").split()
            path = name.decode("utf-8")
        except (ValueError, UnicodeError) as exc:
            raise Unknown("missing-or-unsupported-input") from exc
        found[path] = (mode, actual_kind, oid)
    return found


def tree_blobs(repo, oid):
    """Validate every tree node (rejecting symlinks/gitlinks) and return blob entries."""
    blobs = []
    for item in git(repo, "ls-tree", "-rzt", oid).split(b"\0"):
        if not item:
            continue
        meta, name = item.split(b"\t", 1)
        metadata = meta.split()
        if len(metadata) != 3 or metadata[:2] not in (
                [b"040000", b"tree"], [b"100644", b"blob"],
                [b"100755", b"blob"]):
            raise Unknown("unsupported-tree-entry")
        if metadata[1] == b"blob":
            blobs.append((name.decode("utf-8"), metadata[0], metadata[2].decode("ascii")))
    return blobs


def commit(repo, expected):
    if not SHA.fullmatch(expected):
        raise Unknown("invalid-commit")
    actual = git(repo, "rev-parse", "--verify", "HEAD^{commit}").decode().strip()
    if actual != expected:
        raise Unknown("checkout-commit-mismatch")
    if git(repo, "status", "--porcelain", "--untracked-files=all"):
        raise Unknown("checkout-not-clean")


def resolve_entry(repo, found, path, kind, optional=False, validated_trees=None):
    item = found.get(path)
    if item is None:
        if optional:
            return {"path": path, "state": "absent"}
        raise Unknown("missing-or-unsupported-input")
    mode, actual_kind, oid = item
    if (actual_kind != kind or
            mode != ("040000" if kind == "tree" else "100644") or
            not SHA.fullmatch(oid)):
        raise Unknown("missing-or-unsupported-input")
    if kind == "tree":
        if validated_trees is None or oid not in validated_trees:
            blobs = tree_blobs(repo, oid)
            if validated_trees is not None:
                validated_trees[oid] = blobs
    return {"path": path, "mode": mode, "type": kind, "oid": oid}


def entry(repo, revision, path, kind, optional=False):
    return resolve_entry(repo, ls_tree_map(repo, revision, [path]), path, kind, optional)


def verify_checked_out_blob(repo, result, data, executing=None):
    disk = Path(repo) / result["path"]
    try:
        if any(part.is_symlink() for part in (disk, *disk.parents)):
            raise Unknown("tooling-symlink")
        mode = disk.stat().st_mode
        if not stat.S_ISREG(mode) or mode & 0o111:
            raise Unknown("tooling-mode-mismatch")
        if disk.read_bytes() != data:
            raise Unknown("tooling-bytes-mismatch")
        if executing is not None and Path(executing).resolve() != disk.resolve():
            raise Unknown("helper-location-mismatch")
    except OSError as exc:
        raise Unknown("tooling-file-unavailable") from exc
    return result


def checked_out_blob(repo, revision, path, executing=None):
    result = entry(repo, revision, path, "blob")
    data = cat_blobs(repo, [result["oid"]])[result["oid"]]
    return verify_checked_out_blob(repo, result, data, executing)


def provenance(source, tooling, env, event, workflow):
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
            "Jones-Systems/lift/" + workflow + "@" + ref):
        raise Unknown("workflow-ref-mismatch")
    event_name = env.get("GITHUB_EVENT_NAME", "")
    base_sha = "none"
    base_ref = "none"
    action = "none"
    stale_base = False
    if event_name == "pull_request":
        pr = event["pull_request"]
        number = event["number"]
        action = event["action"]
        base_sha, base_ref = pr["base"]["sha"], pr["base"]["ref"]
        if (type(number) is not int or number <= 0 or
                ref != f"refs/pull/{number}/merge" or
                (action not in ("opened", "synchronize", "reopened") and
                 not (workflow == E2E_WORKFLOW and action == "labeled")) or
                pr["head"]["sha"] != source_sha or
                pr["head"]["repo"]["full_name"] != "Jones-Systems/lift" or
                pr["base"]["repo"]["full_name"] != "Jones-Systems/lift" or
                not SHA.fullmatch(base_sha) or not isinstance(base_ref, str) or
                not re.fullmatch(r"[A-Za-z0-9_./-]{1,200}", base_ref)):
            raise Unknown("pull-request-ref-mismatch")
        headers = git(tooling, "cat-file", "commit", tooling_sha).split(b"\n\n", 1)[0]
        parents = [line[7:].decode("ascii") for line in headers.splitlines()
                   if line.startswith(b"parent ")]
        if len(parents) != 2 or not SHA.fullmatch(parents[0]) or parents[1] != source_sha:
            raise Unknown("merge-parent-mismatch")
        stale_base = parents[0] != base_sha
    elif event_name == "workflow_dispatch":
        inputs = event.get("inputs", {})
        if not isinstance(inputs, dict):
            raise Unknown("invalid-provenance")
        requested = inputs.get("source_sha", "") or tooling_sha
        if requested != source_sha or not re.fullmatch(r"refs/heads/[A-Za-z0-9_./-]{1,200}", ref):
            raise Unknown("dispatch-ref-mismatch")
    elif event_name == "schedule":
        repository = event.get("repository", {})
        if (source_sha != tooling_sha or ref != "refs/heads/build/lift" or
                not isinstance(repository, dict) or
                repository.get("default_branch", "build/lift") != "build/lift"):
            raise Unknown("schedule-ref-mismatch")
    elif event_name == "push" and workflow == WORKFLOW:
        if (source_sha != tooling_sha or ref != "refs/heads/build/lift" or
                event.get("ref") != ref or event.get("after") != source_sha):
            raise Unknown("push-ref-mismatch")
    else:
        raise Unknown("unsupported-event")
    return {"repository": "Jones-Systems/lift", "source_sha": source_sha,
            "tooling_sha": tooling_sha, "workflow_sha": workflow_sha,
            "workflow_path": workflow, "ref": ref, "event": event_name,
            "action": action, "base_sha": base_sha, "base_ref": base_ref}, stale_base


def fingerprint(value, domain=DOMAIN):
    encoded = json.dumps(value, sort_keys=True, separators=(",", ":"),
                         ensure_ascii=True).encode("ascii")
    return hashlib.sha256(domain + encoded).hexdigest()


def observe(source, tooling, env, event, executing=None, *, workflow=WORKFLOW):
    result = {"schema": SCHEMA, "mode": "full", "identity_status": "unknown",
              "reuse": "unknown", "input_digest": "", "record_digest": "",
              "read_cache_eligible": "false"}
    try:
        origin, stale_base = provenance(source, tooling, env, event, workflow)
        head, merge = origin["source_sha"], origin["tooling_sha"]
        source_entries = ls_tree_map(source, head, ["apps/form", ".gitattributes"])
        tooling_entries = ls_tree_map(tooling, merge, ["apps/form/scripts", workflow, HELPER, TEST])
        tooling_trees = {}
        driver_entry = resolve_entry(tooling, tooling_entries, "apps/form/scripts", "tree",
                                     validated_trees=tooling_trees)
        workflow_entry = resolve_entry(tooling, tooling_entries, workflow, "blob")
        helper_entry = resolve_entry(tooling, tooling_entries, HELPER, "blob")
        test_entry = resolve_entry(tooling, tooling_entries, TEST, "blob")
        driver_blobs = tooling_trees[driver_entry["oid"]]
        blobs = cat_blobs(tooling, [
            workflow_entry["oid"], helper_entry["oid"], test_entry["oid"],
            *(oid for _, _, oid in driver_blobs),
        ])
        inputs = {
            "head_app": resolve_entry(source, source_entries, "apps/form", "tree"),
            "head_attributes": resolve_entry(source, source_entries, ".gitattributes", "blob", optional=True),
            "tooling_driver": driver_entry,
            "tooling_workflow": verify_checked_out_blob(tooling, workflow_entry, blobs[workflow_entry["oid"]]),
            "tooling_helper": verify_checked_out_blob(tooling, helper_entry, blobs[helper_entry["oid"]], executing),
            "tooling_self_test": verify_checked_out_blob(tooling, test_entry, blobs[test_entry["oid"]]),
        }
        driver_root = Path(tooling) / "apps/form/scripts"
        for rel, mode, oid in driver_blobs:
            path = driver_root / rel
            if (path.is_symlink() or not path.is_file() or
                    bool(path.stat().st_mode & 0o111) != (mode == b"100755") or
                    path.read_bytes() != blobs[oid]):
                raise Unknown("tooling-driver-mismatch")
        # A different first parent invalidates the launch receipt, but the
        # verified second parent and clean checkouts still bind read-only keys.
        # E2E executes its own head driver and never issues a launch receipt.
        if workflow == E2E_WORKFLOW:
            checked_out_blob(source, head, "apps/form/scripts/ci-ios-simulator.py")
        if stale_base or workflow == E2E_WORKFLOW:
            result.update(read_cache_eligible="true",
                          reason="merge-parent-mismatch" if stale_base else "e2e-read-only")
            return result
        # This is intentionally not a static JS dependency parser. Install hooks,
        # config, computed imports and Metro resolution need a future closure proof.
        # Even a well-formed fingerprint is never a reusable native identity here.
        payload = {"schema": SCHEMA, "launch": "public-disabled-api-unsigned",
                   "inputs": inputs, "dependency_guard": "unverified", "mode": "full"}
        record = {**payload, "provenance": origin}
        result.update(input_digest=fingerprint(payload), record=record,
                      record_digest=fingerprint(record, RECORD_DOMAIN),
                      reason="dependency-closure-unverified", read_cache_eligible="true")
    except (Unknown, KeyError, TypeError, ValueError, UnicodeError, OSError) as exc:
        result["reason"] = str(exc) if isinstance(exc, Unknown) else "invalid-provenance"
    return result


def strip_js_comments(text):
    """Remove // and /* */ comments while preserving quoted string literals."""
    out = []
    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        if ch in ("'", '"', "`"):
            quote = ch
            out.append(ch)
            i += 1
            while i < n:
                c = text[i]
                out.append(c)
                i += 1
                if c == "\\" and i < n:
                    out.append(text[i])
                    i += 1
                elif c == quote:
                    break
        elif ch == "/" and i + 1 < n and text[i + 1] == "/":
            i += 2
            while i < n and text[i] != "\n":
                i += 1
        elif ch == "/" and i + 1 < n and text[i + 1] == "*":
            i += 2
            while i + 1 < n and not (text[i] == "*" and text[i + 1] == "/"):
                i += 1
            i = min(n, i + 2)
            out.append(" ")
        else:
            out.append(ch)
            i += 1
    return "".join(out)


def is_type_only_clause(prefix):
    """Return True only when the text immediately before `from` is a pure TS type clause."""
    tail = re.split(r"[;'\"]", prefix)[-1]
    if re.search(r"(?:^|[\s{}])(?:import|export)\s+type(?:\s+[A-Za-z_$*]|\s*\{)[A-Za-z0-9_$*,\s{}]*$", tail):
        return True
    brace = re.search(r"(?:^|[\s{}])(?:import|export)\s*\{([^}]*)\}\s*$", tail)
    if brace:
        items = [item.strip() for item in brace.group(1).split(",") if item.strip()]
        if items and all(re.match(r"^type\s+[A-Za-z_$]", item) for item in items):
            return True
    return False


def runtime_relative_imports(text):
    """Extract relative module specifiers from non-type JS/TS import/export/require calls."""
    cleaned = strip_js_comments(text)
    specs = []
    pattern = re.compile(
        r"(?P<kind>\bfrom\b|\brequire\s*\(|\bimport\s*\(|\bimport(?=\s*['\"]))\s*(?P<q>['\"])(?P<spec>\.\.?/[^'\"\n]*)(?P=q)"
    )
    for match in pattern.finditer(cleaned):
        if match.group("kind") == "from" and is_type_only_clause(cleaned[:match.start()]):
            continue
        specs.append(match.group("spec"))
    return specs


def blob_texts(repo, revision, paths):
    """Batch-read optional UTF-8 blob files for a revision in two git calls."""
    found = ls_tree_map(repo, revision, paths)
    oids = {}
    for path in paths:
        item = found.get(path)
        if item is None:
            continue
        if item[1] != "blob":
            raise Unknown("unsupported-closure-input")
        oids[path] = item[2]
    blobs = cat_blobs(repo, list(oids.values()))
    return {path: blobs[oid].decode("utf-8") for path, oid in oids.items()}


def closure_scan(repo, head):
    """Static heuristic closure from apps/form at head; evidence only, never a proof.

    Relative runtime imports that leave a root add that top-level area (for
    example services/api) as another root until a fixed point, so the shadow
    compares every tree the bundle can statically reach. TypeScript type-only
    imports/exports (`import type`, `export type`) are erased at compile time
    and do not extend the runtime closure.
    """
    findings = set()
    meta_paths = ("package.json", "apps/form/package.json", "apps/form/package-lock.json", *CONFIGS)
    texts = blob_texts(repo, head, meta_paths)
    root = texts.get("package.json")
    if root is not None and "workspaces" in json.loads(root):
        findings.add("root-workspaces")
    manifest = json.loads(texts.get("apps/form/package.json") or "{}")
    for group in ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies"):
        for spec in (manifest.get(group) or {}).values():
            if isinstance(spec, str) and (spec.startswith(LOCAL_SPEC) or "../" in spec):
                findings.add("local-dependency")
    lock = json.loads(texts.get("apps/form/package-lock.json") or "{}")
    for key, value in (lock.get("packages") or {}).items():
        if (key and not key.startswith("node_modules/")) or (isinstance(value, dict) and (
                value.get("link") or str(value.get("resolved", "")).startswith("file:"))):
            findings.add("lock-link")
    for path in CONFIGS:
        text = texts.get(path)
        if text is not None and ("watchFolders" in text or "../" in text):
            findings.add("config-parent-reference")

    def grep(pattern, roots):
        try:
            raw = git(repo, "grep", "-I", "-z", "-o", "-E", "-e", pattern, head, "--", *roots)
        except Unknown as exc:
            # Only exit 1 means nothing matched; any other failure leaves the closure unknown.
            if getattr(exc.__cause__, "returncode", None) != 1:
                raise
            return []
        rows = []
        for line in raw.split(b"\n"):
            fields = line.split(b"\0")
            if len(fields) >= 2:
                rows.append((fields[0].decode("utf-8").split(":", 1)[-1], fields[1].decode("utf-8")))
        return rows

    roots, pending = ["apps/form"], ["apps/form"]
    while pending and len(roots) <= 8:
        candidate_files = set()
        for path, match in grep(STATIC_IMPORT, pending):
            quote = match[-1]
            target = posixpath.normpath(posixpath.join(
                posixpath.dirname(path), match[match.index(quote) + 1:-1]))
            if not any((target + "/").startswith(item + "/") for item in roots):
                candidate_files.add(path)
        added = []
        if candidate_files:
            file_texts = blob_texts(repo, head, sorted(candidate_files))
            for path in sorted(candidate_files):
                text = file_texts.get(path)
                if text is None:
                    continue
                for spec in runtime_relative_imports(text):
                    target = posixpath.normpath(posixpath.join(posixpath.dirname(path), spec))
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
        rev_paths = {}
        for old, new, path, _, _ in pairs.values():
            rev_paths.setdefault(old, set()).add(path)
            rev_paths.setdefault(new, set()).add(path)
        rev_entries = {rev: ls_tree_map(tooling, rev, sorted(paths)) for rev, paths in rev_paths.items()}
        validated_trees = {}
        changed = []
        for name, (old, new, path, kind, optional) in pairs.items():
            try:
                before = resolve_entry(tooling, rev_entries[old], path, kind, optional, validated_trees)
            except Unknown:
                before = None  # An input new in this PR counts as changed.
            if before != resolve_entry(tooling, rev_entries[new], path, kind, optional, validated_trees):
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
            output.write(f"node_version={IOS_NODE_VERSION}\n")
            for key in ("input_digest", "record_digest", "mode", "identity_status", "reuse",
                        "read_cache_eligible"):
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
    parser.add_argument("--e2e", action="store_true", help="Verify the read-only E2E workflow")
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
    emit(observe(args.source, args.tooling, os.environ, event, __file__,
                 workflow=E2E_WORKFLOW if args.e2e else WORKFLOW), os.environ)


if __name__ == "__main__":
    main()
