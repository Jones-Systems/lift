#!/usr/bin/env python3
"""Run the public snapshot contract; see PUBLIC-TESTING.md for its limits."""

import argparse
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import time


API = "services/api"
APP = "apps/form"
WEBSITE = "apps/form-website"
HELPER = "scripts/run-public-checks.py"
HARNESS_TEST = "scripts/run-public-checks.test.py"
RATCHET = "scripts/static-ratchet.py"
RATCHET_TEST = "scripts/static-ratchet.test.py"
RATCHET_BASELINE = "scripts/static-ratchet-baseline.json"
SOURCE_HOOK = "scripts/integration/source-hook.mjs"
SOURCE_RESOLVER = "scripts/integration/source-resolution.mjs"
GROUP_IDS = ("runner-contract", "static-ratchet", "api-compile", "app-static", "form104-139", "form196", "form203", "form208", "simulator-portable", "native-e2e-backend", "native-e2e-app", "app-journey", "lifecycle-runtime", "lifecycle-wire-v2", "plan-revision", "grounding-synthetic", "cohort-report", "web-api", "web-live")
WEB_LIVE_TESTS = (
    "tests/front-door/setup.test.mjs", "tests/front-door/shell.test.mjs",
    "tests/library/library.test.mjs",
    "tests/live-auth.test.mjs",
    "tests/live-build.test.mjs",
    "tests/live-coach.test.mjs",
    "tests/live-studio.test.mjs",
    "tests/live-workouts.test.mjs",
    "tests/voice/pcm-capture.test.mjs",
    "tests/reporting/oracle.test.mjs", "tests/reporting/views.test.mjs",
    "tests/integration/live-journey.test.mjs",
)
BASELINE_HEALTH = (
    "tests/wearables/app.test.mjs", "tests/wearables/ingestion.test.mjs",
    "tests/wearables/providers.test.mjs", "tests/wearables/suggestions.test.mjs",
    "tests/wearables/persistence/persistence.test.mjs", "tests/wearables/persistence/checkpoint.test.mjs",
    "tests/wearables/upload-intents/upload-intents.test.mjs",
    "tests/wearables/purge-intents/purge-intents.test.mjs",
    "tests/wearables/canonical-consumer/canonical-consumer.test.mjs",
    "tests/direct-provider-transport/transport.test.mjs",
    "tests/direct-provider-transport/concrete-auth.test.mjs",
    "tests/direct-provider-transport/auth-state.test.mjs",
)
APP_TESTS = {
    "lifecycle-wire-v2": ("src/account-lifecycle/__tests__/contracts-v2.test.cjs",
                          "src/account-lifecycle/__tests__/lifecycle.test.cjs"),
    "native-e2e-app": ("src/integration/tests/account-switch-session.test.cjs",
                       "src/integration/tests/settings-mode-http.test.cjs",
                       "src/integration/tests/manual-progress-session.test.cjs",
                       "src/integration/tests/runtime-lifecycle-composition.test.cjs",
                       "tests/live-loopback/ui-customization.test.cjs"),
    "form196": ("src/features/feature-board/tests/controller.test.cjs",),
    "form203": ("src/api/tests/community-group-role-controller.test.cjs", "src/community/matching/__tests__/controller.test.cjs"),
    "form208": ("src/voice-coaching/standard/tests/wire-codec.test.cjs",),
}
API_TESTS = {
    "web-api": (
        "tests/ui-customization.test.ts",
        "tests/custom-exercises.test.ts",
        "tests/coach-local.test.ts",
        "tests/credentials/social-web.test.ts",
        "tests/integration/persistent-test-commerce.test.ts",
        "tests/integration/web-host.test.ts",
        "tests/integration/form-web-backend-e2e.test.ts",
        "tests/library/routes.test.ts",
    ),
    "cohort-report": ("tests/cohort-report.test.ts",),
    "grounding-synthetic": ("tests/grounding/ranked-matching.test.ts",),
    "plan-revision": ("tests/planning/plan-revision-port.test.ts", "tests/backend.test.ts"),
    "lifecycle-wire-v2": ("tests/lifecycle-wire-v2.test.ts",),
    "lifecycle-runtime": (
        "tests/bug-intake/lifecycle-chain.test.ts",
        "tests/first-server-guide.test.ts",
        "tests/integration/account-modules/canonical-writer.test.ts",
        "tests/integration/account-modules/composition.test.ts",
        "tests/integration/account-modules/server.test.ts",
        "tests/integration/request-factories.test.ts",
        "tests/lifecycle-account-deletion.test.ts",
        "tests/lifecycle-completion.test.ts",
        "tests/lifecycle-coverage.test.ts",
        "tests/lifecycle-evidence-codec.test.ts",
        "tests/lifecycle-evidence.test.ts",
        "tests/lifecycle-export.test.ts",
        "tests/lifecycle-http.test.ts",
        "tests/lifecycle-provider-revocation-apple.test.ts",
        "tests/lifecycle-provider-revocation.test.ts",
        "tests/lifecycle-purge-executor.test.ts",
        "tests/lifecycle-reauthentication-source.test.ts",
        "tests/lifecycle-reauthentication.test.ts",
        "tests/lifecycle.test.ts",
        "tests/lifecycle/account-closure.test.ts",
        "tests/limits-with-account-deletion.test.ts",
        "tests/purchases/purchases.test.ts",
        "tests/purchases/receipt-recovery.test.ts",
        "tests/purchases/reconciliation.test.ts",
        "tests/purchases/status-codec.test.ts",
        "tests/purchases/status-projection.test.ts",
        "tests/purchases/status-source.test.ts",
        "tests/purchases/status.test.ts",
        "tests/runtime-modules/authority-currentness.test.ts",
        "tests/runtime-modules/capability-and-denial.test.ts",
        "tests/runtime-modules/closed-account-summary.test.ts",
        "tests/runtime-modules/closed-read-admission.test.ts",
        "tests/runtime-modules/closed-read-storage.test.ts",
        "tests/runtime-modules/composition-http.test.ts",
        "tests/runtime-modules/configuration-and-lifetime.test.ts",
        "tests/runtime-modules/export-http.test.ts",
        "tests/runtime-modules/late-boundary-regression.test.ts",
        "tests/runtime-modules/migrations-and-restart.test.ts",
        "tests/runtime-modules/relocated-admission.test.ts",
        "tests/runtime-modules/restore-admission.test.ts",
        "tests/runtime-modules/restore-drill.test.ts",
        "tests/startup-check.test.ts",
        "tests/usage-limits/lifecycle.test.ts",
    ),
    "native-e2e-backend": ("tests/e2e/native-backend.test.ts",),
    "form196": ("tests/community/board/correction.test.ts", "tests/community/board/board.test.ts", "tests/community/board/persistence-races.test.ts"),
    "form208": ("tests/voice-coaching/standard-wire.test.ts", "tests/voice-coaching/turn-controller.test.ts",
                "tests/usage-limits/standard-observation.test.ts", "tests/usage-limits/standard-composition.test.ts",
                "tests/usage-limits/live-composition.test.ts", "tests/usage-limits/ledger.test.ts",
                "tests/usage-limits/policy.test.ts", "tests/usage-limits/settings.test.ts", "tests/integration/standard-coaching-usage.test.ts"),
}
# Observed VPS Node 24 seconds per lifecycle-runtime file under --test-isolation=none (other files weigh 1).
# They only balance the whole-file shards below; every file still runs exactly once, serially inside its shard.
# 7 equal-weight shards (~17-19s each on VPS, 1s weight spread) prevent any single lifecycle-runtime shard
# from being stranded at the tail after typecheck or a cold Jest run.
LIFECYCLE_RUNTIME_SHARDS = 7
LIFECYCLE_RUNTIME_SECONDS = {
    "tests/lifecycle-account-deletion.test.ts": 18,
    "tests/limits-with-account-deletion.test.ts": 8,
    "tests/startup-check.test.ts": 26,
    "tests/first-server-guide.test.ts": 4,
    "tests/purchases/status-source.test.ts": 19, "tests/purchases/status-projection.test.ts": 12,
    "tests/lifecycle-evidence.test.ts": 11, "tests/runtime-modules/closed-read-admission.test.ts": 9,
    "tests/integration/account-modules/server.test.ts": 7, "tests/runtime-modules/late-boundary-regression.test.ts": 7,
    "tests/lifecycle-provider-revocation.test.ts": 6, "tests/runtime-modules/capability-and-denial.test.ts": 5,
    "tests/runtime-modules/composition-http.test.ts": 5, "tests/runtime-modules/configuration-and-lifetime.test.ts": 5,
    "tests/runtime-modules/restore-admission.test.ts": 5, "tests/runtime-modules/restore-drill.test.ts": 5,
    "tests/integration/request-factories.test.ts": 4, "tests/lifecycle-reauthentication.test.ts": 4,
    "tests/runtime-modules/export-http.test.ts": 4, "tests/runtime-modules/relocated-admission.test.ts": 4,
    "tests/runtime-modules/closed-account-summary.test.ts": 4,
    "tests/lifecycle-reauthentication-source.test.ts": 3, "tests/runtime-modules/closed-read-storage.test.ts": 3,
    "tests/purchases/status-codec.test.ts": 2, "tests/runtime-modules/authority-currentness.test.ts": 2,
    "tests/runtime-modules/migrations-and-restart.test.ts": 2,
}
NODE_TEST_COUNT = re.compile(r"^\u2139 (tests|suites|pass|fail|cancelled|skipped|todo) (\d+)$", re.M)
# Final summaries of each test runner. A runner that exits 0 without one, or with zero executed cases, proves nothing.
NODE_SUMMARY = re.compile(r"^(?:\u2139|#) (tests|pass|fail|cancelled|skipped|todo) (\d+)$", re.M)
UNITTEST_RAN = re.compile(r"^Ran (\d+) tests? in \d+(?:\.\d+)?s$", re.M)
UNITTEST_OK = re.compile(r"^OK(?: \((.*)\))?$", re.M)
JEST_TESTS = re.compile(r"^Tests:\s+(.*\d+ total)$", re.M)
# Node reports a selected file that registers no tests as one passing top-level test named by its path.
NODE_TOP_LEVEL_PASS = re.compile(r"^(?:\u2714 (.+) \([\d.]+m?s\)|ok \d+ - (.+))$", re.M)


def lifecycle_shards(sources, count=LIFECYCLE_RUNTIME_SHARDS):
    """Longest-first assignment of whole files to the least-loaded shard; each shard keeps manifest order."""
    loads, members = [0] * count, [[] for _ in range(count)]
    for source in sorted(sources, key=lambda source: (-LIFECYCLE_RUNTIME_SECONDS.get(source, 1), sources.index(source))):
        shard = min(range(count), key=lambda index: (loads[index], index))
        loads[shard] += LIFECYCLE_RUNTIME_SECONDS.get(source, 1)
        members[shard].append(source)
    return [[source for source in sources if source in shard] for shard in members if shard]


def runner_for(argv):
    """Name the runner whose final summary must prove executed cases; None for compilers and static checks."""
    if argv[0] == "node" and "--test" in argv:
        return "node"
    if argv[0] == sys.executable and argv[-1].endswith(".test.py"):
        return "unittest"
    if argv[:3] == ["npm", "run", "test:renderer"]:
        return "jest"
    return None


def executed_tests(runner, text, argv=()):
    """Executed (not skipped or todo) cases from the runner's last summary, or None when it printed none."""
    if runner == "node":
        last = {key: int(value) for key, value in NODE_SUMMARY.findall(text)}
        if "tests" not in last or "pass" not in last:
            return None
        selected = set(argv[1:])
        empty = sorted({spec or tap for spec, tap in NODE_TOP_LEVEL_PASS.findall(text)} & selected)
        return {"executed": last["pass"] + last.get("fail", 0) - len(empty), "skipped": last.get("skipped", 0),
                "todo": last.get("todo", 0), "empty_files": empty}
    if runner == "unittest":
        ran, ok = UNITTEST_RAN.findall(text), UNITTEST_OK.findall(text)
        if not ran:
            return None
        skipped = re.search(r"\bskipped=(\d+)", ok[-1]) if ok else None
        skipped = int(skipped[1]) if skipped else 0
        return {"executed": int(ran[-1]) - skipped, "skipped": skipped}
    if runner == "jest":
        lines = JEST_TESTS.findall(text)
        if not lines:
            return None
        parts = {label: int(count) for count, label in re.findall(r"(\d+) (passed|failed|skipped|todo)", lines[-1])}
        return {"executed": parts.get("passed", 0) + parts.get("failed", 0), "skipped": parts.get("skipped", 0),
                "todo": parts.get("todo", 0)}
    raise ValueError(f"Unknown test runner: {runner}")


def vacuous(result, log):
    """Record executed counts for a passing runner; return why its pass is vacuous, or None."""
    if not result.get("runner"):
        return None
    text = log.read_text(errors="replace") if log.is_file() else ""
    counts = result["executed_tests"] = executed_tests(result["runner"], text, result["argv"])
    if counts is None:
        return f"{result['runner']} printed no final summary, so no executed test is proven"
    if counts["executed"] <= 0:
        return f"{result['runner']} executed 0 tests ({counts['skipped']} skipped)"
    if counts.get("empty_files"):
        return f"{result['runner']} selected files that registered no tests: {', '.join(counts['empty_files'])}"
    return None


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def selection(root, requested):
    chosen = set(requested or GROUP_IDS)
    if chosen - set(GROUP_IDS):
        raise ValueError("Unknown public check group")
    # Compiled API suites and app interop load fresh emitted API JavaScript.
    if chosen.intersection(API_TESTS) or chosen.intersection(API_DIST_APP_GROUPS):
        chosen.add("api-compile")
    groups = [group for group in GROUP_IDS if group in chosen]
    health = sorted(str(path.relative_to(root / API)) for directory in
                    ("tests/wearables", "tests/direct-provider-transport")
                    for path in (root / API / directory).rglob("*.test.mjs"))
    commands = []

    def add(group, cwd, argv, sources=(), *, root_sources=(), **extra):
        inputs = [f"{cwd}/{source}" if cwd != "." else source for source in sources]
        inputs.extend(root_sources)
        for source in inputs:
            if not (root / source).is_file():
                raise FileNotFoundError(f"Required {group} input is missing: {source}")
        commands.append({"group": group, "cwd": cwd, "argv": list(argv), "runner": runner_for(argv),
                         "test_sources": inputs, **extra})

    for group in groups:
        if group == "runner-contract":
            add(group, ".", [sys.executable, "-B", HARNESS_TEST], [HELPER, HARNESS_TEST])
        elif group == "static-ratchet":
            # Prove every rule on planted faults first, then hold the copied tree to the exact baseline.
            add(group, ".", [sys.executable, "-B", RATCHET_TEST], [RATCHET_TEST, RATCHET, RATCHET_BASELINE])
            add(group, ".", [sys.executable, "-B", RATCHET], [RATCHET, RATCHET_BASELINE])
        elif group == "api-compile":
            add(group, API, ["node", "node_modules/typescript/bin/tsc", "-p", "tsconfig.json"], ["tsconfig.json"])
        elif group == "web-live":
            add(group, WEBSITE, ["node", "--experimental-transform-types", "--import", f"../../{API}/{SOURCE_HOOK}",
                                 "--test", "--test-concurrency=1", *WEB_LIVE_TESTS], WEB_LIVE_TESTS,
                root_sources=(f"{API}/{SOURCE_HOOK}", f"{API}/{SOURCE_RESOLVER}"))
        elif group == "app-static":
            test = "src/api/tests/library.test.cjs"
            add(group, APP, ["node", "--test", "--test-concurrency=1", test], [test, "src/api/library.ts"])
            test = "scripts/ship-config.test.cjs"
            add(group, APP, ["node", "--test", "--test-concurrency=1", test],
                [test, "app.json", "app.config.ts", "scripts/ship-config.cjs", "scripts/native-fingerprint.mjs",
                 "scripts/public-leak-guard.mjs", "modules/form-google-sign-in/app.plugin.js",
                 "modules/form-facebook-sign-in/app.plugin.js", "modules/form-facebook-sign-in/package.json",
                 "package-lock.json"])
            test = "scripts/app-config.test.cjs"
            add(group, APP, ["node", "--test", "--test-concurrency=1", test],
                [test, "app.config.js", "scripts/check-release.cjs", "plugins/without-form-health.js"])
            add(group, APP, ["npm", "run", "typecheck"])
            add(group, APP, ["npm", "run", "check:tokens"])
            tokens = "scripts/check-token-styles.test.cjs"
            add(group, APP, ["node", "--test", "--test-concurrency=1", tokens],
                [tokens, "scripts/check-token-styles.cjs", "scripts/token-style-baseline.json"])
        elif group == "form104-139":
            for source in BASELINE_HEALTH:
                if source not in health:
                    raise FileNotFoundError(f"Required {group} baseline is missing: {API}/{source}")
            add(group, API, ["node", "--experimental-transform-types", "--import", f"./{SOURCE_HOOK}",
                            "--test", "--test-isolation=none", "--test-concurrency=1", *health],
                [SOURCE_HOOK, SOURCE_RESOLVER, *health])
        elif group == "simulator-portable":
            test = "scripts/ci-ios-simulator.test.py"
            add(group, APP, [sys.executable, "-B", test], [test, "scripts/ci-ios-simulator.py"])
            test = "scripts/ios_e2e.test.py"
            add(group, APP, [sys.executable, "-B", test], [test, "scripts/ios_e2e.py"])
            test = "scripts/try-form.test.py"
            add(group, APP, [sys.executable, "-B", test], [test, "scripts/try-form.py"])
        elif group == "app-journey":
            journey = "tests/renderer/journey.test.tsx"
            add(group, APP, ["npm", "run", "test:renderer", "--", "--runTestsByPath", journey],
                [journey, "jest.config.cjs", "tests/renderer/setup.ts", "tests/renderer/resolver.cjs"])
        else:
            if group == "lifecycle-runtime":
                # Whole-file shards run beside the serial groups once api-compile has emitted dist/.
                helpers = ("tests/runtime-modules/restore-drill-fixture.ts", "tests/lifecycle-reauthentication-fixture.ts",
                           "tests/purchases/status-source-fixture.ts")
                shards = lifecycle_shards(API_TESTS[group])
                for index, shard in enumerate(shards, 1):
                    emitted = ["dist/" + source.removesuffix(".ts") + ".js" for source in shard]
                    add(group, API, ["node", "--test", "--test-isolation=none", "--test-concurrency=1", *emitted],
                        (*shard, *helpers), background=True, shard=f"{index}/{len(shards)}")
            elif group in API_TESTS:
                sources = API_TESTS[group]
                emitted = ["dist/" + source.removesuffix(".ts") + ".js" for source in sources]
                if group == "native-e2e-backend":
                    sources = (*sources, "tests/e2e/native-backend.ts", SOURCE_HOOK, SOURCE_RESOLVER)
                if group == "grounding-synthetic":
                    sources = (*sources, "tests/grounding/fixture.ts")
                isolation = ["--test-isolation=none"] if group in ("plan-revision", "grounding-synthetic") else []
                add(group, API, ["node", "--test", *isolation, "--test-concurrency=1", *emitted], sources)
            if group in APP_TESTS:
                sources = APP_TESTS[group]
                isolation = ["--test-isolation=none"] if group == "native-e2e-app" else []
                add(group, APP, ["node", "--test", *isolation, "--test-concurrency=1", *sources], sources)
            if group == "native-e2e-app":
                renderer = "tests/renderer/onboarding-save.test.tsx"
                add(group, APP, ["npm", "run", "test:renderer", "--", "--runTestsByPath", renderer],
                    [renderer, "jest.config.cjs", "tests/renderer/setup.ts", "tests/renderer/resolver.cjs"])
    # Start background shards immediately after their api-compile prerequisite; foreground order is unchanged.
    compiled = next((index + 1 for index, command in enumerate(commands) if command["group"] == "api-compile"), 0)
    foreground = [command for command in commands if not command.get("background")]
    background = [command for command in commands if command.get("background")]
    commands = foreground[:compiled] + background + foreground[compiled:]
    payload = {"schema": "lift.public-check-groups/v1", "groups": groups, "commands": commands}
    payload["manifest_sha256"] = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
    return payload


def copy_inputs(root, destination, install):
    excluded = shutil.ignore_patterns("node_modules", "dist", ".scratch", "__pycache__", ".expo", ".git")
    # The whole scripts tree is copied so the static ratchet scans the same files as in the checkout.
    for directory in ("apps", "services", "packages", "scripts"):
        shutil.copytree(root / directory, destination / directory, ignore=excluded)
    if not install:
        for directory in (API, APP):
            dependencies = root / directory / "node_modules"
            if dependencies.is_dir():
                (destination / directory / "node_modules").symlink_to(dependencies, target_is_directory=True)


API_DIST_APP_GROUPS = frozenset({"form208", "native-e2e-app", "app-journey", "lifecycle-wire-v2"})


def command_dependencies(commands):
    """Map each command index to the prerequisite command indices that must pass before it starts."""
    api_install = next((i for i, cmd in enumerate(commands) if cmd["group"] == "install" and cmd["cwd"] == API), None)
    app_install = next((i for i, cmd in enumerate(commands) if cmd["group"] == "install" and cmd["cwd"] == APP), None)
    api_compile = next((i for i, cmd in enumerate(commands) if cmd["group"] == "api-compile"), None)
    known = set(GROUP_IDS) | {"install"}
    deps = {}
    last_static_ratchet = None
    last_unknown_fg = None
    for index, command in enumerate(commands):
        group, cwd = command["group"], command["cwd"]
        required = set()
        if group in ("install", "runner-contract", "simulator-portable"):
            pass
        elif group == "static-ratchet":
            if last_static_ratchet is not None:
                required.add(last_static_ratchet)
            last_static_ratchet = index
        elif group in ("api-compile", "form104-139", "web-live"):
            if api_install is not None:
                required.add(api_install)
        elif group == "app-static":
            if app_install is not None:
                required.add(app_install)
            # apps/form typecheck follows cross-package type imports into services/api/src/ (zod, better-sqlite3).
            if command["argv"] == ["npm", "run", "typecheck"] and api_install is not None:
                required.add(api_install)
        elif group in known:
            if cwd == API:
                if api_compile is not None:
                    required.add(api_compile)
                elif api_install is not None:
                    required.add(api_install)
            elif cwd == APP:
                if app_install is not None:
                    required.add(app_install)
                # App CJS interop suites load fresh emitted services/api/dist/ modules, and the journey starts that server.
                # The onboarding renderer test needs neither.
                if group in API_DIST_APP_GROUPS and (group == "app-journey" or command.get("runner") != "jest") and api_compile is not None:
                    required.add(api_compile)
        else:
            # Synthetic fixture groups keep serial foreground order while allowing background overlap.
            if not command.get("background"):
                if last_unknown_fg is not None:
                    required.add(last_unknown_fg)
                last_unknown_fg = index
        deps[index] = frozenset(required)
    return deps


def command_priority(index, command):
    """Critical-path scheduling priority so installs, compile, typecheck and heavy suites start earliest."""
    group, cwd = command["group"], command["cwd"]
    if group == "install":
        return (0 if cwd == API else 1, index)
    if group == "api-compile":
        return (2, index)
    if group == "app-static" and command["argv"] == ["npm", "run", "typecheck"]:
        return (3, index)
    if group == "lifecycle-runtime":
        return (4, index)
    if group == "app-journey" or group == "native-e2e-app" and command.get("runner") == "jest":
        return (5, index)
    if group in ("plan-revision", "grounding-synthetic", "native-e2e-app", "native-e2e-backend"):
        return (6, index)
    if group == "runner-contract":
        return (7, index)
    if group == "static-ratchet":
        return (8, index)
    if group == "simulator-portable" and command["argv"][-1].endswith("ios_e2e.test.py"):
        return (9, index)
    return (10, index)


@contextmanager
def owned_workspace(root, install, stable_name=None):
    parent = Path.home()
    if not parent.is_absolute() or parent.resolve(strict=True) != parent or parent.is_relative_to(root.resolve()):
        raise ValueError("Unsafe public workspace parent: HOME must be canonical and outside the source checkout")
    for ancestor in (parent, *parent.parents):
        metadata = ancestor.lstat()
        if not stat.S_ISDIR(metadata.st_mode) or metadata.st_mode & 0o022:
            raise ValueError("Unsafe public workspace parent: directory ancestors must not be symlinks or group/other writable")
        if ancestor == parent and metadata.st_uid != os.getuid():
            raise ValueError("Unsafe public workspace parent: HOME must belong to the current user")
    if stable_name:
        candidate = parent / stable_name
        try:
            os.mkdir(candidate, 0o700)
        except FileExistsError:
            candidate = None
        if candidate is not None:
            try:
                copy_inputs(root, candidate, install)
                yield candidate
            finally:
                shutil.rmtree(candidate)
            return
    with tempfile.TemporaryDirectory(prefix=".lift-public-", dir=parent) as temporary:
        workspace = Path(temporary)
        copy_inputs(root, workspace, install)
        yield workspace


class Cancelled(Exception):
    """A stop signal arrived. Not an OSError: Popen drops any OSError raised while it checks a child, and the run would go on."""

    def __init__(self, signum):
        super().__init__("Public checks cancelled")
        self.signum = signum


@contextmanager
def cancellation_handlers():
    def interrupted(signum, _frame):
        raise Cancelled(signum)

    previous = {sig: signal.signal(sig, interrupted) for sig in (signal.SIGINT, signal.SIGTERM)}
    try:
        yield
    finally:
        for sig, handler in previous.items():
            signal.signal(sig, handler)


def stop_group(child):
    try:
        os.killpg(child.pid, signal.SIGTERM)
    except ProcessLookupError:
        pass
    if child.poll() is None:
        try:
            child.wait(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid, signal.SIGKILL)
            child.wait()


def node_test_counts(text):
    counts = {}
    for key, value in NODE_TEST_COUNT.findall(text):
        counts[key] = counts.get(key, 0) + int(value)
    return counts


class CommandPool:
    """Bounded worker pool running dependency-ready commands in isolated process groups."""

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
        self.running.append((index, result, child, handle, log, time.monotonic()))

    def reap(self):
        """Record every finished command; return (finished_indices, first_failed_result)."""
        finished, failed = [], None
        for entry in list(self.running):
            index, result, child, handle, log, started = entry
            code = child.poll()
            if code is None:
                continue
            self.running.remove(entry)
            stop_group(child)
            handle.close()
            text = log.read_text(errors="replace")
            result.update({"returncode": code, "seconds": round(time.monotonic() - started, 3),
                           "status": "passed" if code == 0 else "failed"})
            label = f"{result['group']} {result['shard']}" if result.get("shard") else result["group"]
            print(f"\n[{label}] finished with {code} after {result['seconds']}s", flush=True)
            print(text, end="" if text.endswith("\n") or not text else "\n", flush=True)
            reason = vacuous(result, log) if code == 0 else None
            if reason:
                result.update({"status": "failed", "qualification_error": reason})
                print(f"[{label}] {reason}", flush=True)
            finished.append(index)
            if result["status"] == "failed" and failed is None:
                failed = result
        return finished, failed

    def stop(self, status):
        for _index, result, child, handle, _log, started in self.running:
            stop_group(child)
            handle.close()
            result.update({"returncode": child.returncode, "seconds": round(time.monotonic() - started, 3), "status": status})
        self.running = []


def execute(root, output, contract, install=False, npm_cache=None, jest_cache=None, workers=None):
    output.mkdir(parents=True, exist_ok=False)
    max_workers = max(1, workers if workers is not None else min(4, os.cpu_count() or 1))
    receipt = {**contract, "source_sha": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
               "helper_sha256": digest(root / HELPER), "input_sha256": {}, "results": [], "status": "running"}
    for command in contract["commands"]:
        for source in command["test_sources"]:
            receipt["input_sha256"][source] = digest(root / source)
    primary_status = 0
    pool = CommandPool()
    results_by_index = {}
    install_commands = []

    def failure(result):
        receipt["status"] = "failed"
        if result.get("qualification_error"):
            return 1
        return result["returncode"] if result["returncode"] > 0 else 128 - result["returncode"]

    try:
        # jest-expo embeds the absolute workspace path in its babel-jest transformer config;
        # a deterministic owned directory name lets sequential runs hit --jest-cache while
        # concurrent runs atomically fall back to TemporaryDirectory.
        stable_name = ".lift-public-run" if jest_cache else None
        with cancellation_handlers(), owned_workspace(root, install, stable_name=stable_name) as workspace:
            receipt["scratch_root"] = str(workspace)
            home = workspace / "home"
            home.mkdir(mode=0o700)
            environment = {**os.environ, "HOME": str(home), "TMPDIR": str(workspace), "TMP": str(workspace), "TEMP": str(workspace),
                           "PYTHONDONTWRITEBYTECODE": "1", "CI": "1", "EXPO_NO_TELEMETRY": "1",
                           "EXPO_NO_DOTENV": "1", "EXPO_PUBLIC_FORM_API_URL": "http://127.0.0.1:9",
                           "npm_config_cache": str(workspace / "npm-cache")}
            if jest_cache:
                jest_cache.mkdir(parents=True, exist_ok=True)
            # A caller-owned lockfile-keyed cache only feeds locked installs; checks keep the owned workspace cache.
            installer = ["npm", "ci", "--prefer-offline", "--no-audit", "--no-fund"] if npm_cache else ["npm", "ci", "--no-audit", "--no-fund"]
            install_commands = ([{"group": "install", "cwd": directory, "argv": installer, "test_sources": []}
                                 for directory in (API, APP)] if install else [])
            commands = install_commands + contract["commands"]
            deps = command_dependencies(commands)
            pending = set(range(len(commands)))
            completed_indices = set()
            try:
                while pending or pool.running:
                    finished, failed = pool.reap()
                    completed_indices.update(finished)
                    if failed:
                        pool.stop("terminated")
                        primary_status = failure(failed)
                        return primary_status
                    launched = False
                    while len(pool.running) < max_workers:
                        ready = [idx for idx in pending if deps[idx] <= completed_indices]
                        if not ready:
                            break
                        index = min(ready, key=lambda idx: command_priority(idx, commands[idx]))
                        pending.remove(index)
                        command = commands[index]
                        exec_argv = list(command["argv"])
                        if jest_cache and command.get("runner") == "jest":
                            exec_argv.extend(["--cache", "--cacheDirectory", str(jest_cache)])
                        print(f"\n[{command['group']}] {command['cwd']}: {json.dumps(exec_argv)}", flush=True)
                        name = command["group"] + ("-" + command["shard"].split("/")[0] if command.get("shard") else "")
                        result = {**command, "log": f"{index:02d}-{name}.log", "status": "running"}
                        results_by_index[index] = result
                        child_environment = {**environment, "npm_config_cache": str(npm_cache)} if npm_cache and command["group"] == "install" else environment
                        pool.start(index, command, exec_argv, workspace, child_environment, output / result["log"], result)
                        launched = True
                    if pool.running and not launched:
                        time.sleep(0.02)
                receipt["status"] = "passed"
                return 0
            except Cancelled:
                pool.stop("interrupted")
                raise
            finally:
                # Stop any remaining workers before the owned workspace is removed.
                pool.stop("terminated")
    except Cancelled as error:
        receipt["status"] = "cancelled"
        receipt["error"] = str(error)
        return 128 + error.signum
    except Exception as error:
        receipt["status"] = "failed"
        receipt["error"] = str(error)
        return primary_status or 1
    finally:
        receipt["scratch_removed"] = not Path(receipt.get("scratch_root", root)).exists()
        receipt["results"] = [results_by_index[idx] for idx in sorted(results_by_index)]
        for result in receipt["results"]:
            if result["status"] == "running":
                result["status"] = "interrupted" if receipt["status"] == "cancelled" else "failed"
        totals = {}
        for result in receipt["results"]:
            log = output / result["log"]
            counts = node_test_counts(log.read_text(errors="replace")) if log.is_file() else {}
            if counts:
                result["node_test_counts"] = counts
                group = totals.setdefault(result["group"], {})
                for key, value in counts.items():
                    group[key] = group.get(key, 0) + value
        receipt["node_test_totals"] = totals
        executed = {}
        for result in receipt["results"]:
            if result.get("executed_tests"):
                executed[result["group"]] = executed.get(result["group"], 0) + result["executed_tests"]["executed"]
        receipt["executed_test_totals"] = executed
        install_count = len(install_commands)
        started_contract = {idx - install_count for idx in results_by_index if idx >= install_count}
        receipt["not_run"] = [cmd for idx, cmd in enumerate(contract["commands"]) if idx not in started_contract]
        (output / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--group", action="append", choices=GROUP_IDS)
    parser.add_argument("--list", action="store_true")
    parser.add_argument("--install", action="store_true", help="Install locked dependencies inside the owned workspace")
    parser.add_argument("--output", type=Path, default=Path("public-check-evidence"))
    parser.add_argument("--npm-cache", type=Path, help="Caller-owned npm cache for --install (for example a lockfile-keyed CI cache)")
    parser.add_argument("--jest-cache", type=Path, help="Caller-owned Jest transform cache outside the source checkout")
    parser.add_argument("--workers", type=int, default=min(4, os.cpu_count() or 1),
                        help="Maximum concurrent command workers (default: min(4, CPU count))")
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("--workers must be at least 1")
    root = Path(__file__).resolve().parent.parent
    contract = selection(root, args.group)
    if args.list:
        print(json.dumps(contract, indent=2))
        return 0
    output = args.output.resolve()
    if output == root or output.is_relative_to(root / "apps") or output.is_relative_to(root / "services") or output.is_relative_to(root / "packages"):
        parser.error("Evidence must be outside the copied source roots")
    npm_cache = args.npm_cache.resolve() if args.npm_cache else None
    if npm_cache and (not args.install or npm_cache.is_relative_to(root)):
        parser.error("--npm-cache requires --install and a cache outside the source checkout")
    jest_cache = args.jest_cache.resolve() if args.jest_cache else None
    if jest_cache and jest_cache.is_relative_to(root):
        parser.error("--jest-cache must be outside the source checkout")
    return execute(root, output, contract, args.install, npm_cache, jest_cache, args.workers)


if __name__ == "__main__":
    sys.exit(main())
