"""Placement drift, result truth, and owned subprocess lifecycle regressions."""

import copy
import importlib.util
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location("breadth", Path(__file__).with_name("run-public-breadth.py"))
breadth = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(breadth)
ROOT = Path(__file__).resolve().parent.parent


class BreadthTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix=".breadth-contract-", dir=Path(__file__).parent)
        self.addCleanup(self.temporary.cleanup)
        self.parent = Path(self.temporary.name)

    def fixture(self):
        root = self.parent / "source"
        for directory in ("apps/form", "services/api", "packages", "scripts", ".github/workflows"):
            (root / directory).mkdir(parents=True)
        for name in (breadth.HELPER, breadth.CONTRACT_TEST, breadth.MANIFEST, "scripts/run-public-checks.py",
                     "scripts/run-public-checks.test.py", *breadth.WORKFLOW_TESTS,
                     ".github/workflows/public-breadth.yml"):
            (root / name).write_bytes((ROOT / name).read_bytes())
        return root

    def contract(self, body):
        command = {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", body],
                   "test_sources": ["synthetic.test.py"], "reporter": None}
        return {"commands": [command], "all_coverage_available": False}

    def test_partition_is_exhaustive_and_refuses_unknown_stale_or_overlapping_entries(self):
        contract = breadth.selection(ROOT)
        manifest = json.loads((ROOT / breadth.MANIFEST).read_text())
        discovered, hosted = contract["discovered_test_files"], contract["existing_hosted_test_files"]
        listed = [source for group in manifest["groups"] for source in group["files"]]
        # Counts come from the manifest, so adding a file to one group is the only edit a new test needs.
        self.assertEqual(len(listed), len(set(listed)))
        self.assertEqual(sorted(listed), discovered)
        self.assertEqual(sorted(self.group_files(manifest, "existing-hosted")), hosted)
        self.assertEqual(sum(len(g["files"]) for g in contract["blocked_groups"]),
                         sum(len(g["files"]) for g in manifest["groups"] if g["placement"] == "blocked"))
        self.assertFalse(contract["all_coverage_available"])
        for files in (discovered + ["scripts/new.test.py"], discovered[1:]):
            with self.assertRaisesRegex(ValueError, "Placement drift"):
                breadth.partition(ROOT, manifest, files, hosted)
        duplicate = copy.deepcopy(manifest)
        duplicate["groups"][-1]["files"].append(discovered[0])
        with self.assertRaisesRegex(ValueError, "Overlapping"):
            breadth.partition(ROOT, duplicate, discovered, hosted)
        with self.assertRaisesRegex(ValueError, "hosted selection changed"):
            breadth.partition(ROOT, manifest, discovered, hosted[1:])

    def test_manifest_edit_alone_adds_a_file_and_listed_file_that_is_missing_still_fails(self):
        manifest = json.loads((ROOT / breadth.MANIFEST).read_text())
        discovered = breadth.discover(ROOT)
        hosted = self.group_files(manifest, "existing-hosted")
        added = "services/api/tests/synthetic-added.test.ts"
        grown = copy.deepcopy(manifest)
        next(g for g in grown["groups"] if g["id"] == "api-breadth")["files"].append(added)
        selected = {g["id"]: g for g in breadth.partition(ROOT, grown, discovered + [added], hosted)}
        self.assertEqual(len(selected["api-breadth"]["files"]),
                         len(self.group_files(manifest, "api-breadth")) + 1)
        # The same manifest entry without the file on disk is a stale listing and fails.
        with self.assertRaisesRegex(ValueError, "Placement drift.*stale"):
            breadth.partition(ROOT, grown, discovered, hosted)
        # The same file on disk without its manifest entry is unknown and fails.
        with self.assertRaisesRegex(ValueError, "Placement drift.*unknown"):
            breadth.partition(ROOT, manifest, discovered + [added], hosted)
        # Growing the hosted group needs the hosted selection to follow; a manifest-only edit fails.
        grown_hosted = copy.deepcopy(manifest)
        grown_hosted["groups"][0]["files"].append(added)
        with self.assertRaisesRegex(ValueError, "hosted selection changed"):
            breadth.partition(ROOT, grown_hosted, discovered + [added], hosted)
        breadth.partition(ROOT, grown_hosted, discovered + [added], hosted + [added])

    def test_boundary_contract_is_hosted_by_the_public_workflow(self):
        contract = breadth.selection(ROOT)
        boundary = "scripts/public-boundary.test.py"
        self.assertIn(boundary, contract["existing_hosted_test_files"])
        for command in contract["commands"]:
            self.assertNotIn(boundary, command["test_sources"])

    @staticmethod
    def group_files(manifest, group_id):
        return next(g["files"] for g in manifest["groups"] if g["id"] == group_id)

    def test_commands_preserve_nested_voice_transport_and_adapter_selection(self):
        commands = breadth.selection(ROOT)["commands"]
        by_group = {}
        for command in commands:
            by_group.setdefault(command["group"], []).append(command)
        selected = {group: entries[0] for group, entries in by_group.items() if len(entries) == 1}
        manifest = json.loads((ROOT / breadth.MANIFEST).read_text())
        app_shards = by_group["app-breadth"]
        self.assertEqual([s["shard"] for s in app_shards], [f"{i}/{breadth.APP_BREADTH_SHARDS}" for i in range(1, breadth.APP_BREADTH_SHARDS + 1)])
        app_sources = [src for shard in app_shards for src in shard["test_sources"]]
        app_argv = [arg for shard in app_shards for arg in shard["argv"]]
        self.assertEqual(sorted(app_sources), sorted(self.group_files(manifest, "app-breadth")))
        self.assertEqual(len(app_sources), len(set(app_sources)))
        for shard in app_shards:
            self.assertEqual(shard["argv"][:5], ["node", "--test", "--test-reporter=tap",
                                                 "--test-isolation=none", "--test-concurrency=1"])
            self.assertEqual(shard["test_sources"], [s for s in self.group_files(manifest, "app-breadth") if s in shard["test_sources"]])
        app_loads = [sum(breadth.APP_BREADTH_WEIGHTS.get(src, breadth.APP_BREADTH_DEFAULT_WEIGHT)
                         for src in shard["test_sources"]) for shard in app_shards]
        self.assertLessEqual(max(app_loads) - min(app_loads), 5)
        # The long pole owns shard 1; only default-weight files may top it up once the other shards outgrow it.
        long_pole = "apps/form/src/integration/tests/manual-progress-http.test.cjs"
        self.assertEqual(app_shards[0]["test_sources"][0], long_pole)
        self.assertTrue(all(breadth.APP_BREADTH_WEIGHTS.get(src, breadth.APP_BREADTH_DEFAULT_WEIGHT) == breadth.APP_BREADTH_DEFAULT_WEIGHT
                            for src in app_shards[0]["test_sources"][1:]), app_shards[0]["test_sources"])
        self.assertEqual(app_argv.count("src/api/tests/phone-signin.test.cjs"), 1)
        self.assertNotIn("scripts/test-api-transport.cjs", app_argv)
        self.assertIn("tests/renderer/phone-recovery.test.tsx", selected["app-renderer"]["argv"])
        self.assertIn("--runInBand=false", selected["app-renderer"]["argv"])
        self.assertIn("--maxWorkers=2", selected["app-renderer"]["argv"])
        self.assertIn("tests/voice/portable-session.test.mjs", selected["website"]["argv"])
        self.assertEqual(selected["adapter-unit"]["argv"], ["node", "--test", "--test-reporter=tap",
                         "--test-concurrency=1", "tests/adapter.test.mjs", "tests/domain-ports.test.mjs",
                         "tests/mcp-handler.test.mjs", "tests/oauth-resource.test.mjs"])
        api_shards = by_group["api-breadth"]
        self.assertEqual([s["shard"] for s in api_shards], [f"{i}/{breadth.API_BREADTH_SHARDS}" for i in range(1, breadth.API_BREADTH_SHARDS + 1)])
        api_sources = [src for shard in api_shards for src in shard["test_sources"]]
        api_argv = [arg for shard in api_shards for arg in shard["argv"]]
        self.assertEqual(sorted(api_sources), sorted(self.group_files(manifest, "api-breadth")))
        self.assertEqual(len(api_sources), len(set(api_sources)))
        for shard in api_shards:
            self.assertIn("--import", shard["argv"])
            self.assertIn("--test-isolation=none", shard["argv"])
            self.assertIn("--test-concurrency=1", shard["argv"])
            self.assertEqual(shard["test_sources"], [s for s in self.group_files(manifest, "api-breadth") if s in shard["test_sources"]])
        api_loads = [sum(breadth.API_BREADTH_WEIGHTS.get(src, breadth.API_BREADTH_DEFAULT_WEIGHT)
                         for src in shard["test_sources"]) for shard in api_shards]
        self.assertLessEqual(max(api_loads) - min(api_loads), 5)
        purchase = "services/api/tests/purchases/purchases.test.ts"
        self.assertIn(purchase, breadth.selection(ROOT)["existing_hosted_test_files"])
        hosted = breadth.load_public(ROOT).selection(ROOT, None)["commands"]
        self.assertEqual(sum(c["test_sources"].count(purchase) for c in hosted), 1)
        self.assertEqual(sum(c["argv"].count("dist/tests/purchases/purchases.test.js") for c in hosted), 1)
        for command in commands:
            self.assertNotIn("dist/tests/purchases/purchases.test.js", command["argv"])
        inbox = "services/api/tests/purchases/notification-inbox.test.ts"
        self.assertEqual(api_sources.count(inbox), 1)
        self.assertEqual(api_argv.count("dist/tests/purchases/notification-inbox.test.js"), 1)
        self.assertNotIn("npm run build", json.dumps(commands))
        workflow = (ROOT / ".github/workflows/public-breadth.yml").read_text()
        self.assertIn("schedule:", workflow)
        self.assertIn("workflow_dispatch:", workflow)
        self.assertNotIn("pull_request:", workflow)
        self.assertIn("python3 -B scripts/run-public-breadth.py --install", workflow)
        self.assertIn("breadth-contract", selected)
        self.assertIn("persist-credentials: false", workflow)

    def test_counts_report_only_the_exact_apple_skip_as_documented_unavailable(self):
        log = self.parent / "tap.log"
        summary = "# pass 4\n# fail 0\n# skipped 1\n# todo 0\n"
        log.write_text(f"ok 5 - {breadth.APPLE_SKIP} # SKIP {breadth.APPLE_REASON}\n" + summary)
        command = {"group": "api-breadth", "reporter": "tap"}
        self.assertEqual(breadth.counts(command, log, self.parent)["documented_unavailable"], 1)
        log.write_text("ok 5 - another case # SKIP input missing\n" + summary)
        self.assertEqual(breadth.counts(command, log, self.parent)["documented_unavailable"], 0)
        log.write_text("no result\n")
        with self.assertRaisesRegex(ValueError, "Missing TAP"):
            breadth.counts(command, log, self.parent)

    def test_success_failure_and_unexpected_skip_preserve_receipts_and_remove_scratch(self):
        root = self.fixture()
        scenarios = [("print('done')", 0, None), ("raise SystemExit(7)", 7, None),
                     ("print('# pass 2\\n# fail 0\\n# skipped 1\\n# todo 0')", 1, "tap")]
        for index, (body, expected, reporter) in enumerate(scenarios):
            contract = self.contract(body)
            contract["commands"][0]["reporter"] = reporter
            output = self.parent / f"evidence-{index}"
            with patch.object(breadth.subprocess, "check_output", return_value="a" * 40), patch.object(breadth, "admit_storage", return_value={}):
                self.assertEqual(breadth.execute(root, output, contract), expected)
            receipt = json.loads((output / "receipt.json").read_text())
            self.assertTrue(receipt["scratch_removed"])
            self.assertFalse(Path(receipt["scratch_root"]).exists())
            self.assertTrue((output / receipt["results"][0]["log"]).is_file())
            self.assertFalse(receipt["all_coverage_available"])

    def test_concurrent_workspace_ownership_and_storage_refusal(self):
        root = self.fixture()
        with breadth.owned_workspace(root, False) as outer:
            with breadth.owned_workspace(root, False) as inner:
                self.assertNotEqual(outer, inner)
            self.assertFalse(inner.exists())
            self.assertTrue(outer.exists())
        self.assertFalse(outer.exists())
        with patch.object(breadth.shutil, "disk_usage") as usage:
            usage.return_value.free = breadth.RESERVE_BYTES + breadth.ADDITIONAL_PEAK_BYTES - 1
            with self.assertRaisesRegex(OSError, "Storage admission refused"):
                breadth.admit_storage(root)

    def test_cleanup_failure_preserves_original_exit_status(self):
        root = self.fixture()
        original = breadth.tempfile.TemporaryDirectory.cleanup

        def cleanup_then_fail(temporary):
            original(temporary)
            raise OSError("synthetic cleanup failure")

        output = self.parent / "cleanup-evidence"
        with patch.object(breadth.subprocess, "check_output", return_value="a" * 40), patch.object(breadth, "admit_storage", return_value={}), patch.object(breadth.tempfile.TemporaryDirectory, "cleanup", cleanup_then_fail):
            self.assertEqual(breadth.execute(root, output, self.contract("raise SystemExit(7)")), 7)
        receipt = json.loads((output / "receipt.json").read_text())
        self.assertEqual(receipt["exit_status"], 7)
        self.assertIn("synthetic cleanup failure", receipt["error"])

    def test_handled_signals_terminate_child_and_preserve_evidence(self):
        root = self.fixture()
        for sig in (signal.SIGINT, signal.SIGTERM):
            ready = self.parent / f"ready-{sig}"
            output = self.parent / f"signal-evidence-{sig}"
            body = f"import os,time; from pathlib import Path; Path({str(ready)!r}).write_text(str(os.getpid())); time.sleep(30)"
            code = f"""
import importlib.util
from pathlib import Path
from unittest.mock import patch
spec = importlib.util.spec_from_file_location('breadth', {str(ROOT / breadth.HELPER)!r})
breadth = importlib.util.module_from_spec(spec); spec.loader.exec_module(breadth)
with patch.object(breadth.subprocess, 'check_output', return_value='a' * 40), patch.object(breadth, 'admit_storage', return_value={{}}):
    raise SystemExit(breadth.execute(Path({str(root)!r}), Path({str(output)!r}), {self.contract(body)!r}))
"""
            with (self.parent / f"signal-{sig}.log").open("w") as log:
                child = subprocess.Popen([sys.executable, "-B", "-c", code], stdout=log, stderr=log)
                try:
                    deadline = time.monotonic() + 10
                    while not ready.exists() and child.poll() is None and time.monotonic() < deadline:
                        time.sleep(0.02)
                    self.assertTrue(ready.exists(), "fixture must start before cancellation")
                    child.send_signal(sig)
                    self.assertEqual(child.wait(timeout=15), 128 + sig)
                finally:
                    if child.poll() is None:
                        child.kill()
                        child.wait()
            receipt = json.loads((output / "receipt.json").read_text())
            self.assertEqual(receipt["status"], "cancelled")
            self.assertTrue(receipt["scratch_removed"])
            with self.assertRaises(ProcessLookupError):
                os.kill(int(ready.read_text()), 0)

    def test_dag_dependencies_and_parallel_sharded_tap_aggregation(self):
        contract = breadth.selection(ROOT)
        installs = [{"group": "install", "cwd": d, "argv": ["npm", "ci"], "test_sources": [], "reporter": None}
                    for d in (breadth.API, breadth.APP, breadth.ADAPTER)]
        commands = installs + contract["commands"]
        deps = breadth.command_dependencies(commands)
        api_i, app_i, adapter_i = 0, 1, 2
        api_c = next(i for i, c in enumerate(commands) if c["group"] == "api-compile")
        app_tc = next(i for i, c in enumerate(commands) if c["group"] == "app-transport-compile")
        renderer = next(i for i, c in enumerate(commands) if c["group"] == "app-renderer")
        priority = [breadth.command_priority(idx, cmd) for idx, cmd in enumerate(commands)]
        self.assertEqual(deps[api_i], frozenset())
        self.assertEqual(deps[app_i], frozenset())
        self.assertEqual(deps[adapter_i], frozenset())
        for idx, cmd in enumerate(commands):
            if cmd["group"] in ("breadth-contract", "website"):
                self.assertEqual(deps[idx], frozenset(), cmd["group"])
            elif cmd["group"] == "api-compile":
                self.assertEqual(deps[idx], frozenset({api_i}))
            elif cmd["group"] == "api-breadth":
                self.assertEqual(deps[idx], frozenset({api_c}))
                self.assertLess(priority[renderer], priority[idx])
            elif cmd["group"] in ("app-transport-compile", "app-renderer"):
                self.assertEqual(deps[idx], frozenset({app_i}))
            elif cmd["group"] == "adapter-unit":
                self.assertEqual(deps[idx], frozenset({adapter_i}))
            elif cmd["group"] == "app-breadth":
                expected = {app_i}
                if any(s.endswith("/manual-progress-http.test.cjs") for s in cmd["test_sources"]):
                    expected.add(api_c)
                self.assertEqual(deps[idx], frozenset(expected))
                self.assertLess(priority[idx], priority[app_tc])
        # Shards execute concurrently and aggregate TAP counts + executed_test_files in deterministic order.
        root = self.fixture()
        gate = self.parent / "shard-gate"
        s1 = (f"import time; from pathlib import Path; Path({str(gate)!r}).with_name('s1').write_text('1'); "
              f"deadline=time.monotonic()+10\nwhile not Path({str(gate)!r}).with_name('s2').exists() and time.monotonic()<deadline: time.sleep(0.02)\n"
              f"assert Path({str(gate)!r}).with_name('s2').exists(); print('# pass 3\\n# fail 0\\n# skipped 0\\n# todo 0')")
        s2 = (f"from pathlib import Path; Path({str(gate)!r}).with_name('s2').write_text('1'); "
              f"print('# pass 4\\n# fail 0\\n# skipped 0\\n# todo 0')")
        synthetic = {"commands": [
            {"group": "api-breadth", "cwd": ".", "argv": [sys.executable, "-c", s1], "test_sources": ["a.test.ts"], "reporter": "tap", "shard": "1/2"},
            {"group": "api-breadth", "cwd": ".", "argv": [sys.executable, "-c", s2], "test_sources": ["b.test.ts"], "reporter": "tap", "shard": "2/2"},
        ], "all_coverage_available": False}
        output = self.parent / "sharded-evidence"
        with patch.object(breadth.subprocess, "check_output", return_value="a" * 40), patch.object(breadth, "admit_storage", return_value={}):
            self.assertEqual(breadth.execute(root, output, synthetic, workers=4), 0)
        receipt = json.loads((output / "receipt.json").read_text())
        self.assertEqual(receipt["status"], "passed-public-eligible")
        self.assertEqual(receipt["case_counts"], {"passed": 7, "failed": 0, "skipped": 0, "todo": 0})
        self.assertEqual(receipt["executed_test_files"], ["a.test.ts", "b.test.ts"])
        self.assertEqual([r["log"] for r in receipt["results"]], ["00-api-breadth-1.log", "01-api-breadth-2.log"])

    def test_jest_cache_and_npm_cache_cli_validation(self):
        inside_npm = subprocess.run([sys.executable, "-B", str(ROOT / breadth.HELPER), "--install", "--npm-cache", str(ROOT / "bad-npm")],
                                    text=True, capture_output=True)
        self.assertNotEqual(inside_npm.returncode, 0)
        self.assertIn("--npm-cache requires --install and a cache outside the source checkout", inside_npm.stderr)
        inside_jest = subprocess.run([sys.executable, "-B", str(ROOT / breadth.HELPER), "--jest-cache", str(ROOT / "bad-jest")],
                                     text=True, capture_output=True)
        self.assertNotEqual(inside_jest.returncode, 0)
        self.assertIn("--jest-cache must be outside the source checkout", inside_jest.stderr)
        inside_scratch = subprocess.run([sys.executable, "-B", str(ROOT / breadth.HELPER), "--scratch-parent", str(ROOT / "scripts")],
                                        text=True, capture_output=True)
        self.assertNotEqual(inside_scratch.returncode, 0)
        self.assertIn("--scratch-parent must be an existing directory outside the source checkout", inside_scratch.stderr)

    def test_scratch_parent_isolates_workspace_outside_root(self):
        root = self.fixture()
        external = self.parent / "external-scratch"
        external.mkdir(mode=0o700)
        jest_cache = self.parent / "jest-cache"
        output = self.parent / "scratch-parent-evidence"
        with patch.object(breadth.subprocess, "check_output", return_value="a" * 40), \
             patch.object(breadth, "admit_storage", return_value={}):
            status = breadth.execute(root, output, self.contract("print('ok')"),
                                     jest_cache=jest_cache, scratch_parent=external)
        self.assertEqual(status, 0)
        receipt = json.loads((output / "receipt.json").read_text())
        self.assertEqual(Path(receipt["scratch_root"]), external / ".lift-breadth-run")
        self.assertTrue(receipt["scratch_removed"])
        self.assertFalse((external / ".lift-breadth-run").exists())
        self.assertFalse((root / ".lift-breadth-run").exists())

    def test_subprocesses_receive_private_workspace_home_and_preserve_caches(self):
        root = self.fixture()
        ambient = self.parent / "ambient-home"
        ambient.mkdir(mode=0o755)
        ambient.chmod(0o755)
        external = self.parent / "external-scratch-home"
        external.mkdir(mode=0o700)
        jest_cache = self.parent / "jest-cache-home"
        report = self.parent / "home-report.json"
        output = self.parent / "home-evidence"
        body = (
            "import json, os; from pathlib import Path; "
            "home = Path.home(); meta = home.lstat(); "
            f"Path({str(report)!r}).write_text(json.dumps({{"
            "'env_home': os.environ['HOME'], 'path_home': str(home), 'cwd': str(Path.cwd()), "
            "'mode': meta.st_mode & 0o7777, 'uid': meta.st_uid, 'is_dir': home.is_dir(), "
            "'is_symlink': home.is_symlink(), 'tmpdir': os.environ['TMPDIR'], "
            "'npm_cache': os.environ['npm_config_cache']}))"
        )
        with patch.dict(os.environ, {"HOME": str(ambient)}), \
             patch.object(breadth.subprocess, "check_output", return_value="a" * 40), \
             patch.object(breadth, "admit_storage", return_value={}):
            status = breadth.execute(root, output, self.contract(body),
                                     jest_cache=jest_cache, scratch_parent=external)
        self.assertEqual(status, 0)
        receipt = json.loads((output / "receipt.json").read_text())
        observed = json.loads(report.read_text())
        expected_workspace = external / ".lift-breadth-run"
        expected_home = expected_workspace / "home"
        self.assertEqual(Path(observed["env_home"]), expected_home)
        self.assertEqual(Path(observed["path_home"]), expected_home)
        self.assertNotEqual(Path(observed["env_home"]), ambient)
        self.assertEqual(Path(observed["cwd"]), expected_workspace)
        self.assertEqual(observed["mode"], 0o700)
        self.assertEqual(observed["uid"], os.getuid())
        self.assertTrue(observed["is_dir"])
        self.assertFalse(observed["is_symlink"])
        self.assertEqual(Path(observed["tmpdir"]), expected_workspace)
        self.assertEqual(Path(observed["npm_cache"]), expected_workspace / "npm-cache")
        self.assertTrue(jest_cache.is_dir())
        self.assertTrue(receipt["scratch_removed"])
        self.assertFalse(expected_home.exists())
        self.assertEqual(list(ambient.iterdir()), [])


if __name__ == "__main__":
    unittest.main()
