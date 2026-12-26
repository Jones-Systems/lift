#!/usr/bin/env python3
"""Run the public-eligible breadth groups; limits and ownership: TEST-PLACEMENT.md."""

import argparse
from contextlib import contextmanager
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time


ROOT = Path(__file__).resolve().parent.parent
PLACEMENT = "scripts/public-test-placement"
PLACEMENT_GROUPS = f"{PLACEMENT}/groups.json"
RETIRED_MANIFEST = "scripts/public-test-placement.json"
HELPER = "scripts/run-public-breadth.py"
CONTRACT_TEST = "scripts/run-public-breadth.test.py"
WORKFLOW_TESTS = ("scripts/native-impact.test.py", "scripts/ci-placement.test.py", "scripts/public-boundary.test.py")
API, APP, WEBSITE, ADAPTER = "services/api", "apps/form", "apps/form-website", "packages/chatgpt-adapter"
GROUP_IDS = ("breadth-contract", "api-breadth", "app-breadth", "app-renderer", "website", "website-api", "adapter-unit")
EXCLUDED_DIRS = {"node_modules", "dist", ".scratch", ".expo", ".git", "__pycache__"}
ADDITIONAL_PEAK_BYTES = 6 * 1024 ** 3
RESERVE_BYTES = 2 * 1024 ** 3
APPLE_SKIP = "real Apple-signed Sandbox positive-proof gate"
APPLE_REASON = "No licensed, provisioned Form Sandbox signed JWS is supplied. Synthetic claims do not prove successful cryptographic verification or native activation."
# Post-Wave-2 Node 24 test timings in tenths of a second. While Jest runs,
# the four-slot DAG has room to start three API shards together.
API_BREADTH_SHARDS = 3
API_BREADTH_DEFAULT_WEIGHT = 1
API_BREADTH_WEIGHTS = {
    "services/api/tests/credentials/credentials.test.ts": 131,
    "services/api/tests/kill-and-restart.test.ts": 130,
    "services/api/tests/integration/commerce-host.test.ts": 83,
    "services/api/tests/integration/commerce-admission.test.ts": 64,
    "services/api/tests/integration/training-feedback/account-modules.test.ts": 62,
    "services/api/tests/integration/body-numbered-composition.test.ts": 57,
    "services/api/tests/native-settings-smoke.test.mjs": 49,
    "services/api/tests/integration/credential-server.test.ts": 46,
    "services/api/tests/integration/commerce-http.test.ts": 44,
    "services/api/tests/purchases/notification-inbox.test.ts": 41,
    "services/api/tests/integration/community-migrations.test.ts": 38,
    "services/api/tests/body/manual-retention.test.ts": 37,
    "services/api/tests/checkout/stripe.test.ts": 33,
    "services/api/tests/training-feedback/http.test.mjs": 33,
    "services/api/tests/integration/body-server.test.ts": 31,
    "services/api/tests/integration/commerce-site.test.ts": 30,
    "services/api/tests/integration/first-plan/server.test.ts": 26,
    "services/api/tests/source-prescription-migration.test.ts": 25,
    "services/api/tests/integration/commerce-hosted-site.test.ts": 23,
    "services/api/tests/community/community.test.ts": 21,
    "services/api/tests/integration/closure-http.test.ts": 21,
    "services/api/tests/integration/manual-retention-source.test.ts": 20,
    "services/api/tests/integration/adaptive-host.test.ts": 19,
    "services/api/tests/integration/training-feedback/context-association.test.ts": 19,
    "services/api/tests/integration/closure-host.test.ts": 18,
    "services/api/tests/integration/apple-sandbox.test.ts": 17,
    "services/api/tests/community/completion.test.ts": 16,
    "services/api/tests/phone/phone.test.ts": 15,
    "services/api/tests/activity/domain.test.ts": 14,
    "services/api/tests/community/b4-matching.test.ts": 14,
    "services/api/tests/integration/adaptive-context.test.ts": 14,
    "services/api/tests/training-feedback/comparison.test.mjs": 14,
    "services/api/tests/integration/coaching-http.test.ts": 13,
    "services/api/tests/community/b4-privacy.test.ts": 12,
    "services/api/tests/integration/first-plan/confirmed-capture.test.ts": 12,
    "services/api/tests/source-reported-load-migration.test.ts": 12,
    "services/api/tests/schedule/http.test.ts": 11,
    "services/api/tests/usage-limits/ledger.test.ts": 10,
    "services/api/tests/activity/integration/legacy-reader.test.ts": 9,
    "services/api/tests/training-feedback/ledger.test.mjs": 9,
    "services/api/tests/source-prescription-domain.test.ts": 8,
    "services/api/tests/community/b4-governance.test.ts": 7,
    "services/api/tests/community/persistence.test.ts": 7,
    "services/api/tests/community/integration.test.ts": 6,
    "services/api/tests/community/request-scope.test.ts": 6,
    "services/api/tests/integration/adaptive-changes.test.ts": 6,
    "services/api/tests/progress-comparison/comparison.test.mjs": 6,
    "services/api/tests/schedule/changes.test.ts": 6,
    "services/api/tests/usage-limits/scratch.test.ts": 6,
    "services/api/tests/integration/source-resolution.test.mjs": 5,
    "services/api/tests/progress-comparison/persistence.test.mjs": 5,
    "services/api/tests/activity/integration/composition.test.ts": 4,
    "services/api/tests/community/b4-posts.test.ts": 4,
    "services/api/tests/integration/starter.test.ts": 4,
    "services/api/tests/source-reported-load.test.ts": 4,
    "services/api/tests/activity/lifecycle-community.test.ts": 3,
    "services/api/tests/activity/storage.test.ts": 3,
    "services/api/tests/bug-intake/triage.test.ts": 3,
    "services/api/tests/activity/integration/request-channel.test.ts": 2,
    "services/api/tests/bug-intake/dispatch/reviewed.test.ts": 2,
    "services/api/tests/community/today-activity.test.ts": 2,
    "services/api/tests/domain-features/cardio/informative.test.ts": 2,
    "services/api/tests/domain-features/nutrition/citation-followthrough.test.ts": 2,
    "services/api/tests/family-membership/family.test.ts": 2,
    "services/api/tests/integration/first-plan/host.test.ts": 2,
    "services/api/tests/integration/first-plan/r1-intake-content.test.ts": 2,
    "services/api/tests/integration/nutrition-conversation/controller.test.ts": 2,
    "services/api/tests/integration/nutrition-conversation/host.test.ts": 2,
    "services/api/tests/planning/constraints/constraints.test.mjs": 2,
}
APP_BREADTH_SHARDS = 4
APP_BREADTH_DEFAULT_WEIGHT = 1
APP_BREADTH_WEIGHTS = {
    # Include the emitted API module loading cost, outside the timed test bodies.
    "apps/form/src/integration/tests/manual-progress-http.test.cjs": 77,
    # Whole reps of every lift, audited on many bodies.
    "apps/form/src/features/shared/figure3d/tests/fit-bodies.test.cjs": 330,
    "apps/form/src/features/shared/figure3d/tests/engine.test.cjs": 250,
    "apps/form/src/features/shared/figure3d/tests/female.test.cjs": 190,
    "apps/form/src/features/shared/figure3d/tests/fit-uneven.test.cjs": 270,
    "apps/form/src/features/shared/figure3d/tests/fit.test.cjs": 80,
    "apps/form/src/api/tests/session-lifetime.test.cjs": 23,
    "apps/form/src/api/tests/source-reported-load.test.cjs": 18,
    "apps/form/src/features/training/__tests__/source-model.test.cjs": 18,
    "apps/form/scripts/run-app-tests.test.cjs": 16,
    "apps/form/src/integration/tests/authenticated-401-runtime.test.cjs": 16,
    "apps/form/src/api/tests/community.test.cjs": 12,
    "apps/form/src/features/training/__tests__/source-training-mount.test.cjs": 9,
    "apps/form/src/features/onboarding/__tests__/lifecycle.test.cjs": 7,
    "apps/form/src/features/training/__tests__/start-write.test.cjs": 7,
    "apps/form/src/integration/tests/account-security-session.test.cjs": 7,
    "apps/form/src/activity/drafts/tests/activity.test.cjs": 5,
    "apps/form/src/integration/tests/source-plan-host.test.cjs": 4,
    "apps/form/src/features/training/__tests__/useWorkout.test.cjs": 3,
    "apps/form/src/account-lifecycle/__tests__/native-custody.test.cjs": 2,
    "apps/form/src/api/tests/credentials.test.cjs": 2,
    "apps/form/src/api/tests/training-codec.test.cjs": 2,
    "apps/form/src/features/plans/__tests__/plan-write.test.cjs": 2,
    "apps/form/src/integration/tests/account-email-session.test.cjs": 2,
    "apps/form/src/integration/tests/context-confirmation-mount.test.cjs": 2,
    "apps/form/src/integration/tests/standard-coaching-session.test.cjs": 2,
}


def balanced_shards(sources, weights, count, default_weight=2):
    """Longest-first whole-file sharding; each shard preserves manifest order and every file runs once."""
    if count <= 1 or len(sources) <= 1:
        return [list(sources)] if sources else []
    buckets = min(count, len(sources))
    loads, members = [0] * buckets, [[] for _ in range(buckets)]
    for source in sorted(sources, key=lambda item: (-weights.get(item, default_weight), sources.index(item))):
        shard = min(range(buckets), key=lambda idx: (loads[idx], idx))
        loads[shard] += weights.get(source, default_weight)
        members[shard].append(source)
    return [[source for source in sources if source in shard] for shard in members if shard]


def load_public(root):
    spec = importlib.util.spec_from_file_location("public_checks", root / "scripts/run-public-checks.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def conventional(path):
    return bool(re.search(r"\.test\.(?:cjs|mjs|ts|tsx|py)$", path) or
                (Path(path).name.startswith("test_") and path.endswith(".py")))


def discover(root):
    found = []
    for directory in ("apps", "services", "packages", "scripts"):
        for parent, directories, files in os.walk(root / directory):
            directories[:] = sorted(d for d in directories if d not in EXCLUDED_DIRS and not d.startswith("."))
            for name in files:
                path = Path(parent) / name
                if conventional(name):
                    if path.is_symlink():
                        raise ValueError(f"Test discovery refuses symlinks: {path}")
                    found.append(path.relative_to(root).as_posix())
    return sorted(found)


def placement_file(group_id, source):
    """The only list that may register this test in this group: one file per group and test folder."""
    return f"{PLACEMENT}/{group_id}/{Path(source).parent.as_posix()}.txt"


def placement_paths(root):
    """Every file under the placement directory, sorted; a stray file or symlink is refused, not ignored."""
    found = []
    for path in sorted((root / PLACEMENT).rglob("*")):
        relative = path.relative_to(root).as_posix()
        if path.is_symlink():
            raise ValueError(f"Test placement refuses symlinks: {relative}")
        if path.is_dir():
            continue
        if relative != PLACEMENT_GROUPS and path.suffix != ".txt":
            raise ValueError(f"Unexpected file in test placement: {relative}")
        found.append(relative)
    return found


def refuse_retired_manifest(root):
    """The single shared list is gone. Name the new home of every entry it still carries."""
    retired = root / RETIRED_MANIFEST
    if not (retired.exists() or retired.is_symlink()):
        return
    lines = [f"{RETIRED_MANIFEST} was replaced by one small list per group and test folder. Delete it and register "
             f"each test, one path per line in sorted order, in {PLACEMENT}/<group>/<folder of the test>.txt "
             "(see TEST-PLACEMENT.md)."]
    try:
        entries = [(source, placement_file(group["id"], source))
                   for group in json.loads(retired.read_text())["groups"] for source in group["files"]]
    except (OSError, ValueError, KeyError, TypeError):
        entries = []  # Conflict markers or a partial edit: the general instruction above still applies.
    registered = {source for name in placement_paths(root) if name != PLACEMENT_GROUPS
                  for source in (root / name).read_text().splitlines()}
    lines += [f"  add {source} to {target}" for source, target in entries
              if source not in registered and (root / source).is_file()]
    raise ValueError("\n".join(lines))


def load_placement(root):
    """Assemble the groups with their files; every list must be well formed and hold only its own folder's tests."""
    refuse_retired_manifest(root)
    manifest = json.loads((root / PLACEMENT_GROUPS).read_text())
    if manifest.get("schema") != "lift.public-test-placement/v2":
        raise ValueError("Unknown placement schema")
    files = {}
    for group in manifest["groups"]:
        if "files" in group:
            raise ValueError(f"List the tests of {group['id']} under {PLACEMENT}/{group['id']}/, not in {PLACEMENT_GROUPS}")
        if group["id"] in files:
            raise ValueError(f"Duplicate placement group: {group['id']}")
        files[group["id"]] = []
    for name in placement_paths(root):
        if name == PLACEMENT_GROUPS:
            continue
        group_id = name.removeprefix(PLACEMENT + "/").split("/")[0]
        if group_id not in files:
            raise ValueError(f"Unknown placement group: {name}")
        sources = (root / name).read_text().splitlines()
        if not sources:
            raise ValueError(f"Empty test list, delete it: {name}")
        for source in sources:
            if placement_file(group_id, source) != name:
                raise ValueError(f"Misplaced entry in {name}: {source!r} belongs in {placement_file(group_id, source)}")
        if sources != sorted(set(sources)):
            raise ValueError(f"Keep one sorted path per line, without repeats: {name}")
        files[group_id].extend(sources)
    for group in manifest["groups"]:
        if not files[group["id"]]:
            raise ValueError(f"Placement group lists no tests: {group['id']}")
        group["files"] = sorted(files[group["id"]])
    return manifest


def placement_digest(root):
    combined = hashlib.sha256()
    for name in placement_paths(root):
        combined.update(f"{name}\0{hashlib.sha256((root / name).read_bytes()).hexdigest()}\n".encode())
    return combined.hexdigest()


def partition(root, manifest, discovered, hosted):
    seen = set()
    for group in manifest["groups"]:
        if group["placement"] not in {"existing-hosted", "breadth", "blocked"} or not group.get("reason"):
            raise ValueError("Every group needs a placement and reason")
        if group["placement"] == "blocked" and (not group.get("missing_inputs") or not group.get("route")):
            raise ValueError("Blocked groups need exact missing inputs and a qualification route")
        for source in group["files"]:
            if source.startswith("/") or ".." in source.split("/") or "\\" in source or not conventional(source):
                raise ValueError(f"Invalid source: {source}")
            if source in seen:
                raise ValueError(f"Overlapping placement: {source}")
            seen.add(source)
    actual = set(discovered)
    if seen != actual:
        raise ValueError(f"Placement drift: unknown={sorted(actual - seen)}, stale={sorted(seen - actual)}. "
                         f"Register each unknown test in {PLACEMENT}/<group>/<folder of the test>.txt and remove "
                         "each stale entry; see TEST-PLACEMENT.md")
    expected_hosted = {source for group in manifest["groups"] if group["placement"] == "existing-hosted" for source in group["files"]}
    if expected_hosted != set(hosted):
        raise ValueError("Existing hosted selection changed; reconcile placement manifest")
    breadth = [group for group in manifest["groups"] if group["placement"] == "breadth"]
    if sorted(group["id"] for group in breadth) != sorted(GROUP_IDS):
        raise ValueError("Breadth group contract drift")
    return breadth


def hosted_selection(root, public):
    """Tests the required public job runs: its default groups plus the direct workflow contracts."""
    hosted = {source for command in public.selection(root, None)["commands"]
              for source in command["test_sources"] if conventional(source)}
    return hosted.union(WORKFLOW_TESTS)


def selection(root):
    public = load_public(root)
    hosted = hosted_selection(root, public)
    manifest = load_placement(root)
    discovered = discover(root)
    breadth = partition(root, manifest, discovered, hosted)
    groups = {group["id"]: group for group in breadth}
    commands = []

    def add(group, cwd, argv, sources=(), reporter=None, **extra):
        commands.append({"group": group, "cwd": cwd, "argv": argv,
                         "test_sources": list(sources), "reporter": reporter, **extra})

    add("breadth-contract", ".", [sys.executable, "-B", CONTRACT_TEST], [CONTRACT_TEST], "unittest")
    add("api-compile", API, ["node", "node_modules/typescript/bin/tsc", "-p", "tsconfig.json"])
    api = groups["api-breadth"]["files"]
    api_shards = balanced_shards(api, API_BREADTH_WEIGHTS, API_BREADTH_SHARDS, API_BREADTH_DEFAULT_WEIGHT)
    for index, shard in enumerate(api_shards, 1):
        modules = [p.removeprefix(API + "/") for p in shard]
        emitted = ["dist/" + p[:-3] + ".js" if p.endswith(".ts") else p for p in modules]
        add("api-breadth", API, ["node", "--experimental-transform-types", "--import",
                                "./scripts/integration/source-hook.mjs", "--test", "--test-reporter=tap",
                                "--test-isolation=none", "--test-concurrency=1", *emitted], shard, "tap",
            shard=f"{index}/{len(api_shards)}")
    add("app-transport-compile", APP, ["node", "node_modules/typescript/bin/tsc", "src/api/transport.ts",
                                     "--target", "ES2022", "--module", "commonjs", "--strict", "--skipLibCheck",
                                     "--lib", "ES2022,DOM", "--outDir", ".scratch/api-tests"])
    app = groups["app-breadth"]["files"]
    if f"{APP}/src/api/tests/phone-signin.test.cjs" not in app:
        raise ValueError("App breadth must retain the embedded standalone transport suite")
    app_shards = balanced_shards(app, APP_BREADTH_WEIGHTS, APP_BREADTH_SHARDS, APP_BREADTH_DEFAULT_WEIGHT)
    for index, shard in enumerate(app_shards, 1):
        add("app-breadth", APP, ["node", "--test", "--test-reporter=tap", "--test-isolation=none",
                                "--test-concurrency=1", *[p.removeprefix(APP + "/") for p in shard]], shard, "tap",
            shard=f"{index}/{len(app_shards)}")
    renderer = groups["app-renderer"]["files"]
    renderer_workers = ["--runInBand=false", "--maxWorkers=2"] if len(renderer) > 1 else []
    add("app-renderer", APP, ["npm", "run", "test:renderer", "--", *renderer_workers,
                             "--json", "--outputFile=renderer-results.json",
                             "--runTestsByPath", *[p.removeprefix(APP + "/") for p in renderer]], renderer, "jest")
    voice = root / APP / "src/voice-coaching/session-controller.ts"
    if not voice.is_file():
        raise FileNotFoundError("Website voice qualification requires apps/form/src/voice-coaching/session-controller.ts")
    website = groups["website"]["files"]
    add("website", WEBSITE, ["node", "--experimental-transform-types", "--test", "--test-reporter=tap",
                             "--test-concurrency=1", *[p.removeprefix(WEBSITE + "/") for p in website]], website, "tap")
    website_api = groups["website-api"]["files"]
    add("website-api", WEBSITE, ["node", "--experimental-transform-types", "--import",
                                 "../../services/api/scripts/integration/source-hook.mjs", "--test",
                                 "--test-reporter=tap", "--test-concurrency=1",
                                 *[p.removeprefix(WEBSITE + "/") for p in website_api]], website_api, "tap")
    adapter = groups["adapter-unit"]["files"]
    package = json.loads((root / ADAPTER / "package.json").read_text())
    expected = "node --test --test-concurrency=1 " + " ".join(p.removeprefix(ADAPTER + "/") for p in adapter)
    if package["scripts"]["test"] != expected:
        raise ValueError("Adapter npm test selection drift")
    add("adapter-unit", ADAPTER, ["node", "--test", "--test-reporter=tap", "--test-concurrency=1",
                                 *[p.removeprefix(ADAPTER + "/") for p in adapter]], adapter, "tap")
    payload = {"schema": "lift.public-breadth/v1", "groups": list(GROUP_IDS), "commands": commands,
               "discovered_test_files": discovered, "existing_hosted_test_files": sorted(hosted),
               "blocked_groups": [g for g in manifest["groups"] if g["placement"] == "blocked"],
               "all_coverage_available": False, "placement_sha256": placement_digest(root)}
    payload["manifest_sha256"] = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
    return payload


def counts(command, log, workspace):
    text = log.read_text()
    if command["reporter"] == "jest":
        data = json.loads((workspace / command["cwd"] / "renderer-results.json").read_text())
        return {"passed": data["numPassedTests"], "failed": data["numFailedTests"],
                "skipped": data["numPendingTests"], "todo": data["numTodoTests"]}
    if command["reporter"] == "unittest":
        result = re.search(r"^Ran (\d+) tests? in .+\n\nOK\s*$", text, re.M)
        if not result:
            raise ValueError("Missing successful unittest summary")
        return {"passed": int(result[1]), "failed": 0, "skipped": 0, "todo": 0}
    result = {}
    for key, label in (("passed", "pass"), ("failed", "fail"), ("skipped", "skipped"), ("todo", "todo")):
        matches = re.findall(rf"^# {label} (\d+)$", text, re.M)
        if not matches:
            raise ValueError(f"Missing TAP {label} summary")
        result[key] = int(matches[-1])
    # Node counts a file that registers no tests as one passing test named after the file.
    empty = sorted(set(re.findall(r"^ok \d+ - (.+)$", text, re.M)) & set(command.get("argv", ())))
    if empty:
        raise ValueError(f"Selected files registered no tests: {', '.join(empty)}")
    if result["skipped"]:
        skip_lines = re.findall(r"^ok .+ # SKIP(?: .*)?$", text, re.M)
        expected = f"{APPLE_SKIP} # SKIP {APPLE_REASON}"
        allowed = command["group"] == "api-breadth" and result["skipped"] == 1 and len(skip_lines) == 1 and skip_lines[0].endswith(expected)
        result["documented_unavailable"] = 1 if allowed else 0
    return result


def command_dependencies(commands):
    """Map each command index to prerequisite command indices."""
    api_install = next((i for i, cmd in enumerate(commands) if cmd["group"] == "install" and cmd["cwd"] == API), None)
    app_install = next((i for i, cmd in enumerate(commands) if cmd["group"] == "install" and cmd["cwd"] == APP), None)
    adapter_install = next((i for i, cmd in enumerate(commands) if cmd["group"] == "install" and cmd["cwd"] == ADAPTER), None)
    api_compile = next((i for i, cmd in enumerate(commands) if cmd["group"] == "api-compile"), None)
    known = set(GROUP_IDS) | {"install", "api-compile", "app-transport-compile"}
    deps = {}
    last_unknown = None
    for index, command in enumerate(commands):
        group = command["group"]
        required = set()
        if group in ("install", "breadth-contract", "website"):
            pass
        elif group in ("api-compile", "website-api"):
            # The website API suite loads API sources through the source hook, so it needs no emitted JavaScript.
            if api_install is not None:
                required.add(api_install)
        elif group == "api-breadth":
            if api_compile is not None:
                required.add(api_compile)
            elif api_install is not None:
                required.add(api_install)
        elif group in ("app-transport-compile", "app-renderer"):
            if app_install is not None:
                required.add(app_install)
        elif group == "app-breadth":
            # The embedded transport suite in phone-signin transpiles its own JS in memory.
            if app_install is not None:
                required.add(app_install)
            # manual-progress-http.test.cjs loads fresh emitted services/api/dist/ modules.
            if any(src.endswith("/manual-progress-http.test.cjs") for src in command["test_sources"]) and api_compile is not None:
                required.add(api_compile)
        elif group == "adapter-unit":
            if adapter_install is not None:
                required.add(adapter_install)
        elif group not in known:
            if last_unknown is not None:
                required.add(last_unknown)
            last_unknown = index
        deps[index] = frozenset(required)
    return deps


def command_priority(index, command):
    """Critical-path scheduling priority so longest installs and sharded suites start earliest."""
    group, cwd = command["group"], command["cwd"]
    if group == "install":
        order = {APP: 0, API: 1, ADAPTER: 2}
        return (order.get(cwd, 3), index)
    if group == "api-compile":
        return (3, index)
    if group == "app-renderer":
        return (4, index)
    if group == "api-breadth":
        return (5, index)
    if group == "app-breadth":
        return (6, index)
    if group == "app-transport-compile":
        return (7, index)
    return (8, index)


def _populate_workspace(root, workspace, install):
    public = load_public(root)
    public.copy_inputs(root, workspace, install)
    for name in (HELPER, CONTRACT_TEST, *placement_paths(root), *WORKFLOW_TESTS):
        shutil.copy2(root / name, workspace / name)
    workflow = ".github/workflows/public-breadth.yml"
    (workspace / ".github/workflows").mkdir(parents=True)
    shutil.copy2(root / workflow, workspace / workflow)
    if not install and (root / ADAPTER / "node_modules").is_dir():
        (workspace / ADAPTER / "node_modules").symlink_to(root / ADAPTER / "node_modules", target_is_directory=True)


@contextmanager
def owned_workspace(root, install, stable_name=None, scratch_parent=None):
    parent = scratch_parent or root
    if stable_name:
        candidate = parent / stable_name
        try:
            os.mkdir(candidate, 0o700)
        except FileExistsError:
            candidate = None
        if candidate is not None:
            try:
                _populate_workspace(root, candidate, install)
                yield candidate
            finally:
                shutil.rmtree(candidate)
            return
    with tempfile.TemporaryDirectory(prefix=".lift-breadth-", dir=parent) as temporary:
        workspace = Path(temporary)
        _populate_workspace(root, workspace, install)
        yield workspace


def stop_group(child):
    try:
        os.killpg(child.pid, signal.SIGTERM)
    except ProcessLookupError:
        pass
    if child.poll() is None:
        try:
            child.wait(timeout=10)
        except subprocess.TimeoutExpired:
            try:
                os.killpg(child.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            child.wait()


class CommandPool:
    """Bounded worker pool running dependency-ready breadth commands in isolated process groups."""

    def __init__(self):
        self.running = []

    def start(self, index, command, exec_argv, workspace, environment, log, result):
        handle = log.open("w")
        try:
            child = subprocess.Popen(exec_argv, cwd=workspace / command["cwd"], env=environment,
                                     stdout=handle, stderr=subprocess.STDOUT, start_new_session=True)
        except BaseException:
            handle.close()
            raise
        self.running.append((index, command, result, child, handle, log, time.monotonic()))

    def reap(self, workspace, output):
        """Record every finished command; return (finished_indices, first_failure_status)."""
        finished, failure_status = [], 0
        for entry in list(self.running):
            index, command, result, child, handle, log, started = entry
            code = child.poll()
            if code is None:
                continue
            self.running.remove(entry)
            stop_group(child)
            handle.close()
            text = log.read_text(errors="replace")
            elapsed = round(time.monotonic() - started, 3)
            result.update({"returncode": code, "seconds": elapsed})
            label = f"{command['group']} {command['shard']}" if command.get("shard") else command["group"]
            print(f"\n[{label}] finished with {code} after {elapsed}s", flush=True)
            print(text, end="" if text.endswith("\n") or not text else "\n", flush=True)
            cmd_status = code if code >= 0 else 128 - code
            if command["reporter"]:
                try:
                    result["case_counts"] = counts(command, log, workspace)
                    observed = result["case_counts"]
                    if observed["failed"] or observed["todo"] or observed["skipped"] > observed.get("documented_unavailable", 0) or not observed["passed"]:
                        result["qualification_error"] = "Failures, unexpected skips/todos, or zero passing cases"
                        cmd_status = cmd_status or 1
                except (ValueError, KeyError, OSError) as error:
                    result["qualification_error"] = str(error)
                    result["case_counts"] = None
                    cmd_status = cmd_status or 1
            if command["reporter"] == "jest":
                report = workspace / command["cwd"] / "renderer-results.json"
                if report.is_file():
                    shutil.copy2(report, output / "renderer-results.json")
            result["status"] = "failed" if cmd_status else "passed"
            finished.append(index)
            if cmd_status and not failure_status:
                failure_status = cmd_status
        return finished, failure_status

    def stop(self, status):
        for _index, _command, result, child, handle, _log, started in self.running:
            stop_group(child)
            handle.close()
            result.update({"returncode": child.returncode, "seconds": round(time.monotonic() - started, 3), "status": status})
        self.running = []


def admit_storage(root):
    free = shutil.disk_usage(root).free
    if free < RESERVE_BYTES + ADDITIONAL_PEAK_BYTES:
        raise OSError(f"Storage admission refused: {root}: free={free}, reserve={RESERVE_BYTES}, additional_peak={ADDITIONAL_PEAK_BYTES}")
    return {"destination": str(root), "available_bytes": free, "reserve_bytes": RESERVE_BYTES,
            "estimated_additional_peak_bytes": ADDITIONAL_PEAK_BYTES}


def execute(root, output, contract, install=False, npm_cache=None, jest_cache=None, workers=None, scratch_parent=None):
    public = load_public(root)
    output.mkdir(parents=True, exist_ok=False)
    max_workers = max(1, workers if workers is not None else min(4, os.cpu_count() or 1))
    receipt = {**contract, "source_sha": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
               "helper_sha256": public.digest(root / HELPER), "results": [], "status": "running",
               "executed_test_files": [], "case_counts_complete": True,
               "case_counts": {"passed": 0, "failed": 0, "skipped": 0, "todo": 0},
               "input_sha256": {source: public.digest(root / source) for source in contract.get("discovered_test_files", [])}}
    status = 0
    pool = CommandPool()
    results_by_index = {}
    storage_root = scratch_parent or root
    try:
        receipt["storage_admission"] = admit_storage(storage_root)
        if scratch_parent is not None:
            admit_storage(root)
        # jest-expo embeds the absolute workspace path in its babel-jest transformer config;
        # a deterministic owned directory name lets sequential runs hit --jest-cache while
        # concurrent runs atomically fall back to TemporaryDirectory.
        stable_name = ".lift-breadth-run" if jest_cache else None
        with public.cancellation_handlers(), owned_workspace(root, install, stable_name=stable_name, scratch_parent=scratch_parent) as workspace:
            receipt["scratch_root"] = str(workspace)
            home = workspace / "home"
            home.mkdir(mode=0o700)
            environment = {**os.environ, "HOME": str(home), "TMPDIR": str(workspace), "TMP": str(workspace), "TEMP": str(workspace),
                           "PYTHONDONTWRITEBYTECODE": "1", "CI": "1", "EXPO_NO_TELEMETRY": "1", "EXPO_NO_DOTENV": "1",
                           "EXPO_PUBLIC_FORM_API_URL": "http://127.0.0.1:9", "npm_config_cache": str(workspace / "npm-cache"),
                           "FORM_BROWSER_VOICE_SESSION_MODULE": str(workspace / APP / "src/voice-coaching/session-controller.ts")}
            environment.pop("NODE_TEST_CONTEXT", None)
            if jest_cache:
                jest_cache.mkdir(parents=True, exist_ok=True)
            installer = ["npm", "ci", "--prefer-offline", "--no-audit", "--no-fund"] if npm_cache else ["npm", "ci", "--no-audit", "--no-fund"]
            commands = ([{"group": "install", "cwd": directory, "argv": installer, "test_sources": [], "reporter": None}
                         for directory in (API, APP, ADAPTER)] if install else []) + contract["commands"]
            deps = command_dependencies(commands)
            pending = set(range(len(commands)))
            completed_indices = set()
            try:
                while pending or pool.running:
                    finished, failed_status = pool.reap(workspace, output)
                    completed_indices.update(finished)
                    if failed_status:
                        status = failed_status
                        pool.stop("terminated")
                        break
                    launched = False
                    while len(pool.running) < max_workers:
                        ready = [idx for idx in pending if deps[idx] <= completed_indices]
                        if not ready:
                            break
                        admit_storage(storage_root)
                        index = min(ready, key=lambda idx: command_priority(idx, commands[idx]))
                        pending.remove(index)
                        command = commands[index]
                        exec_argv = list(command["argv"])
                        if jest_cache and command["reporter"] == "jest":
                            exec_argv.extend(["--cache", "--cacheDirectory", str(jest_cache)])
                        name = command["group"] + ("-" + command["shard"].split("/")[0] if command.get("shard") else "")
                        result = {**command, "log": f"{index:02d}-{name}.log", "status": "running"}
                        results_by_index[index] = result
                        child_environment = {**environment, "npm_config_cache": str(npm_cache)} if npm_cache and command["group"] == "install" else environment
                        pool.start(index, command, exec_argv, workspace, child_environment, output / result["log"], result)
                        launched = True
                    if pool.running and not launched:
                        time.sleep(0.02)
            except public.Cancelled:
                pool.stop("interrupted")
                raise
            finally:
                pool.stop("terminated")
            documented_unavailable = sum((res.get("case_counts") or {}).get("documented_unavailable", 0)
                                         for res in results_by_index.values() if res["group"] == "api-breadth")
            if documented_unavailable > 1:
                status = status or 1
                receipt["error"] = f"Expected at most 1 documented unavailable skip across api-breadth shards, saw {documented_unavailable}"
            receipt["status"] = "failed" if status else "passed-public-eligible"
    except public.Cancelled as error:
        status = 128 + error.signum
        receipt.update(status="cancelled", error=str(error))
    except Exception as error:
        status = status or 1
        receipt.update(status="failed", error=str(error))
    finally:
        receipt["scratch_removed"] = "scratch_root" not in receipt or not Path(receipt["scratch_root"]).exists()
        receipt["results"] = [results_by_index[idx] for idx in sorted(results_by_index)]
        for result in receipt["results"]:
            if result.get("reporter"):
                observed = result.get("case_counts")
                if observed is None:
                    receipt["case_counts_complete"] = False
                else:
                    for key in receipt["case_counts"]:
                        receipt["case_counts"][key] += observed[key]
                    if result.get("returncode") == 0:
                        receipt["executed_test_files"].extend(result["test_sources"])
        completed = {source for result in receipt["results"] for source in result["test_sources"]}
        receipt["not_run_test_files"] = [source for command in contract["commands"] for source in command["test_sources"] if source not in completed]
        receipt["unconfirmed_test_files"] = sorted(completed - set(receipt["executed_test_files"]))
        if receipt["not_run_test_files"] or receipt["unconfirmed_test_files"]:
            receipt["case_counts_complete"] = False
        for result in receipt["results"]:
            if result["status"] == "running":
                result["status"] = "interrupted" if receipt["status"] == "cancelled" else "failed"
        receipt["exit_status"] = status
        (output / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
    return status


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true")
    parser.add_argument("--install", action="store_true")
    parser.add_argument("--require-all-coverage", action="store_true", help="Fail while any private or real-provider qualification remains unavailable")
    parser.add_argument("--output", type=Path, default=Path("public-breadth-evidence"))
    parser.add_argument("--npm-cache", type=Path, help="Caller-owned npm cache for --install (for example a lockfile-keyed CI cache)")
    parser.add_argument("--jest-cache", type=Path, help="Caller-owned Jest transform cache outside the source checkout")
    parser.add_argument("--scratch-parent", type=Path, help="Caller-owned scratch parent directory outside the source checkout")
    parser.add_argument("--workers", type=int, default=min(4, os.cpu_count() or 1),
                        help="Maximum concurrent command workers (default: min(4, CPU count))")
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("--workers must be at least 1")
    contract = selection(ROOT)
    if args.list:
        print(json.dumps(contract, indent=2))
        return 1 if args.require_all_coverage and not contract["all_coverage_available"] else 0
    if args.require_all_coverage and not contract["all_coverage_available"]:
        parser.error("All coverage is unavailable; see blocked groups and the real Apple proof gate in TEST-PLACEMENT.md")
    output = args.output.resolve()
    if output.parent != ROOT:
        parser.error("Evidence must be a new direct child of the repository, outside disposable scratch")
    npm_cache = args.npm_cache.resolve() if args.npm_cache else None
    if npm_cache and (not args.install or npm_cache.is_relative_to(ROOT)):
        parser.error("--npm-cache requires --install and a cache outside the source checkout")
    jest_cache = args.jest_cache.resolve() if args.jest_cache else None
    if jest_cache and jest_cache.is_relative_to(ROOT):
        parser.error("--jest-cache must be outside the source checkout")
    scratch_parent = args.scratch_parent.resolve() if args.scratch_parent else None
    if scratch_parent and (not scratch_parent.is_dir() or scratch_parent.is_relative_to(ROOT)):
        parser.error("--scratch-parent must be an existing directory outside the source checkout")
    return execute(ROOT, output, contract, args.install, npm_cache, jest_cache, args.workers, scratch_parent)


if __name__ == "__main__":
    sys.exit(main())
