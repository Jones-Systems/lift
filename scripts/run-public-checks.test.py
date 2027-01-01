"""Public group selection and observable subprocess/scratch lifecycle checks."""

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

SPEC = importlib.util.spec_from_file_location("public_checks", Path(__file__).with_name("run-public-checks.py"))
checks = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(checks)
ROOT = Path(__file__).resolve().parent.parent


class PublicChecksTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix=".form-public-contract-", dir=Path.home())
        self.addCleanup(self.temporary.cleanup)
        self.parent = Path(self.temporary.name)
        self.root = self.parent / "source"
        for directory in ("apps/form", "services/api", "packages", "scripts"):
            (self.root / directory).mkdir(parents=True)
        for name in (checks.HELPER, checks.HARNESS_TEST):
            (self.root / name).write_text((ROOT / name).read_text())

    def contract(self, body, second=False):
        command = {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", body], "test_sources": []}
        return {"groups": ["fixture"], "commands": [command] * (2 if second else 1)}

    def execute(self, body, **kwargs):
        output = self.parent / "evidence"
        with patch.object(checks.subprocess, "check_output", return_value="a" * 40):
            status = checks.execute(self.root, output, self.contract(body, **kwargs))
        return status, json.loads((output / "receipt.json").read_text())

    def test_exact_groups_and_fresh_api_interop_dependency(self):
        contract = checks.selection(ROOT, ["form196", "form208"])
        self.assertEqual(contract["groups"], ["api-compile", "form196", "form208"])
        self.assertEqual(len(contract["manifest_sha256"]), 64)
        self.assertTrue(any("dist/tests/community/board/persistence-races.test.js" in c["argv"] for c in contract["commands"]))
        self.assertEqual(contract, checks.selection(ROOT, ["form208", "form196"]))

    def test_web_groups_require_compiled_api_tests_and_live_sources_with_the_api_hook(self):
        api = ["tests/ui-customization.test.ts", "tests/custom-exercises.test.ts", "tests/coach-local.test.ts",
               "tests/credentials/social-web.test.ts", "tests/integration/persistent-test-commerce.test.ts",
               "tests/integration/web-host.test.ts", "tests/integration/form-web-backend-e2e.test.ts",
               "tests/library/routes.test.ts"]
        live = ["tests/front-door/setup.test.mjs", "tests/front-door/shell.test.mjs", "tests/library/library.test.mjs", "tests/live-auth.test.mjs", "tests/live-build.test.mjs", "tests/live-coach.test.mjs",
                "tests/live-studio.test.mjs", "tests/live-workouts.test.mjs", "tests/voice/pcm-capture.test.mjs",
                "tests/reporting/oracle.test.mjs", "tests/reporting/views.test.mjs",
                "tests/integration/live-journey.test.mjs"]
        hook = "services/api/scripts/integration/source-hook.mjs"
        resolver = "services/api/scripts/integration/source-resolution.mjs"
        compiled = checks.selection(ROOT, ["web-api"])
        self.assertEqual(compiled["groups"], ["api-compile", "web-api"])
        _, backend = compiled["commands"]
        self.assertEqual(backend["cwd"], "services/api")
        self.assertEqual(backend["argv"], ["node", "--test", "--test-concurrency=1",
                                           *["dist/" + path.removesuffix(".ts") + ".js" for path in api]])
        self.assertEqual(backend["test_sources"], ["services/api/" + path for path in api])
        website, = checks.selection(ROOT, ["web-live"])["commands"]
        self.assertEqual(website["cwd"], "apps/form-website")
        self.assertEqual(website["argv"], ["node", "--experimental-transform-types", "--import", "../../" + hook,
                                           "--test", "--test-concurrency=1", *live])
        self.assertEqual(website["test_sources"], ["apps/form-website/" + path for path in live] + [hook, resolver])
        default = checks.selection(ROOT, [])["commands"]
        for command in (backend, website):
            self.assertEqual(default.count(command), 1)
        for source in ["services/api/tsconfig.json", *backend["test_sources"], *website["test_sources"]]:
            path = self.root / source
            path.parent.mkdir(parents=True, exist_ok=True)
            path.touch()
        for command in (backend, website):
            for source in command["test_sources"]:
                path = self.root / source
                path.unlink()
                with self.assertRaisesRegex(FileNotFoundError, source):
                    checks.selection(self.root, [command["group"]])
                path.touch()

    def test_plan_revision_compiles_first_and_requires_both_fresh_modules(self):
        contract = checks.selection(ROOT, ["plan-revision"])
        self.assertEqual(contract["groups"], ["api-compile", "plan-revision"])
        sources = ("tests/planning/plan-revision-port.test.ts", "tests/backend.test.ts")
        self.assertEqual(checks.API_TESTS["plan-revision"], sources)
        self.assertEqual(contract["commands"][0]["argv"],
                         ["node", "node_modules/typescript/bin/tsc", "-p", "tsconfig.json"])
        command = contract["commands"][1]
        self.assertEqual(command["argv"], ["node", "--test", "--test-isolation=none", "--test-concurrency=1",
                                          "dist/tests/planning/plan-revision-port.test.js",
                                          "dist/tests/backend.test.js"])
        self.assertEqual(command["test_sources"], ["services/api/" + source for source in sources])
        default = checks.selection(ROOT, [])
        self.assertEqual(default["commands"].count(command), 1)
        for selected in contract["commands"]:
            for source in selected["test_sources"]:
                path = self.root / source
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes((ROOT / source).read_bytes())
        output = self.parent / "plan-revision-evidence"
        launched = []
        def fake_start(pool_self, index, command, exec_argv, _workspace, _environment, log, result):
            launched.append(command["group"])
            log.write_text("\u2139 tests 2\n\u2139 pass 2\n" if command["runner"] else "")
            result.update({"returncode": 0, "seconds": 0.0, "status": "passed"})
            if command["runner"]:
                self.assertIsNone(checks.vacuous(result, log))
            pool_self._instant = getattr(pool_self, "_instant", []) + [index]
        def fake_reap(pool_self):
            done = getattr(pool_self, "_instant", [])
            pool_self._instant = []
            return done, None
        with patch.object(checks.subprocess, "check_output", return_value="a" * 40), \
             patch.object(checks.CommandPool, "start", fake_start), \
             patch.object(checks.CommandPool, "reap", fake_reap):
            self.assertEqual(checks.execute(self.root, output, contract), 0)
        self.assertEqual(launched, ["api-compile", "plan-revision"])
        receipt = json.loads((output / "receipt.json").read_text())
        for source in sources:
            relative = "services/api/" + source
            self.assertEqual(receipt["input_sha256"][relative], checks.digest(ROOT / relative))
            path = self.root / relative
            path.unlink()
            with self.assertRaises(FileNotFoundError):
                checks.selection(self.root, ["plan-revision"])
            path.write_bytes((ROOT / relative).read_bytes())

    def test_grounding_synthetic_compiles_first_and_requires_its_fixture(self):
        contract = checks.selection(ROOT, ["grounding-synthetic"])
        self.assertEqual(contract["groups"], ["api-compile", "grounding-synthetic"])
        command = contract["commands"][1]
        self.assertEqual(command["argv"], ["node", "--test", "--test-isolation=none", "--test-concurrency=1",
                                          "dist/tests/grounding/ranked-matching.test.js"])
        sources = ["services/api/tests/grounding/ranked-matching.test.ts", "services/api/tests/grounding/fixture.ts"]
        self.assertEqual(command["test_sources"], sources)
        self.assertEqual(checks.selection(ROOT, [])["commands"].count(command), 1)
        for source in ["services/api/tsconfig.json", *sources]:
            path = self.root / source
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes((ROOT / source).read_bytes())
        for source in sources:
            (self.root / source).unlink()
            with self.assertRaises(FileNotFoundError):
                checks.selection(self.root, ["grounding-synthetic"])
            (self.root / source).write_bytes((ROOT / source).read_bytes())

    def test_default_groups_run_exactly_the_registered_hosted_tests(self):
        # Replaces a pinned count: dropping any hosted test from its group fails here by name.
        spec = importlib.util.spec_from_file_location("breadth", ROOT / "scripts/run-public-breadth.py")
        breadth = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(breadth)
        registered = [source for group in breadth.load_placement(ROOT)["groups"]
                      if group["placement"] == "existing-hosted" for source in group["files"]]
        self.assertEqual(sorted(breadth.hosted_selection(ROOT, checks)), sorted(registered))

    def test_lifecycle_runtime_compiles_first_and_requires_candidate_coverage(self):
        contract = checks.selection(ROOT, ["lifecycle-runtime"])
        self.assertEqual(contract["groups"], ["api-compile", "lifecycle-runtime"])
        shards = contract["commands"][1:]
        self.assertEqual([shard["shard"] for shard in shards],
                         [f"{index}/{checks.LIFECYCLE_RUNTIME_SHARDS}" for index in range(1, checks.LIFECYCLE_RUNTIME_SHARDS + 1)])
        self.assertTrue(all(shard["group"] == "lifecycle-runtime" and shard["background"] for shard in shards))
        # One merged view of the whole-file shards: every manifest file exactly once, each shard serial.
        command = {"argv": ["node", "--test", "--test-isolation=none", "--test-concurrency=1"] + [file for shard in shards for file in shard["argv"][4:]],
                   "test_sources": [source for shard in shards for source in shard["test_sources"]
                                    if not source.endswith("-fixture.ts")] + list(shards[0]["test_sources"][-3:])}
        for shard in shards:
            self.assertEqual(shard["argv"][:4], ["node", "--test", "--test-isolation=none", "--test-concurrency=1"])
            files = [file[len("dist/"):].removesuffix(".js") + ".ts" for file in shard["argv"][4:]]
            self.assertEqual(files, [source for source in checks.API_TESTS["lifecycle-runtime"] if source in files])
            self.assertEqual(shard["test_sources"][-3:], ["services/api/tests/runtime-modules/restore-drill-fixture.ts",
                                                          "services/api/tests/lifecycle-reauthentication-fixture.ts",
                                                          "services/api/tests/purchases/status-source-fixture.ts"])
        slowest = max(checks.LIFECYCLE_RUNTIME_SECONDS, key=checks.LIFECYCLE_RUNTIME_SECONDS.get)
        self.assertIn("dist/" + slowest.removesuffix(".ts") + ".js", shards[0]["argv"][4:])
        loads = [sum(checks.LIFECYCLE_RUNTIME_SECONDS.get(file[len("dist/"):].removesuffix(".js") + ".ts", 1)
                     for file in shard["argv"][4:]) for shard in shards]
        self.assertLessEqual(max(loads) - min(loads), 2)
        evidence_sources = ("tests/lifecycle/account-closure.test.ts",
                            "tests/lifecycle-completion.test.ts",
                            "tests/lifecycle-coverage.test.ts",
                            "tests/lifecycle-evidence-codec.test.ts",
                            "tests/lifecycle-evidence.test.ts",
                            "tests/lifecycle-provider-revocation-apple.test.ts",
                            "tests/lifecycle-provider-revocation.test.ts",
                            "tests/lifecycle-reauthentication-source.test.ts",
                            "tests/lifecycle-reauthentication.test.ts",
                            "tests/purchases/status-codec.test.ts",
                            "tests/purchases/purchases.test.ts",
                            "tests/purchases/receipt-recovery.test.ts",
                            "tests/purchases/reconciliation.test.ts",
                            "tests/purchases/status.test.ts",
                            "tests/purchases/status-projection.test.ts",
                            "tests/purchases/status-source.test.ts")
        lifecycle = checks.API_TESTS["lifecycle-runtime"]
        self.assertEqual(len(set(lifecycle)), len(lifecycle))
        discovery = json.loads((ROOT / "services/api/scripts/integration/test-modules.json").read_text())
        for source in evidence_sources:
            with self.subTest(source=source):
                emitted = "dist/" + source.removesuffix(".ts") + ".js"
                self.assertEqual(command["argv"].count(emitted), 1)
                self.assertEqual(command["test_sources"].count("services/api/" + source), 1)
                owners = [group for group, files in discovery["groups"].items() for path in files if path == source]
                self.assertEqual(owners, ["purchases"] if source.startswith("tests/purchases/") else ["core"])
        helpers = ("tests/lifecycle-reauthentication-fixture.ts",
                   "tests/purchases/status-source-fixture.ts")
        for helper in helpers:
            self.assertEqual(command["test_sources"].count("services/api/" + helper), 1)
            self.assertNotIn("dist/" + helper.removesuffix(".ts") + ".js", command["argv"])
            self.assertFalse(any(helper in files for files in discovery["groups"].values()))
        self.assertEqual(contract["commands"][0]["group"], "api-compile")
        self.assertEqual(sorted(command["argv"][4:]),
                         sorted("dist/" + source.removesuffix(".ts") + ".js"
                                for source in checks.API_TESTS["lifecycle-runtime"]))
        for source in ("tests/lifecycle-purge-executor.test.ts",
                       "tests/bug-intake/lifecycle-chain.test.ts",
                       "tests/usage-limits/lifecycle.test.ts",
                       "tests/runtime-modules/relocated-admission.test.ts",
                       "tests/runtime-modules/restore-drill.test.ts",
                       "tests/integration/account-modules/canonical-writer.test.ts"):
            self.assertIn("dist/" + source.removesuffix(".ts") + ".js", command["argv"])
        self.assertIn("--test-concurrency=1", command["argv"])
        for selected in contract["commands"]:
            for source in selected["test_sources"]:
                path = self.root / source
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text("")
        self.assertEqual(checks.selection(self.root, ["lifecycle-runtime"]), contract)
        codec = "services/api/tests/purchases/status-codec.test.ts"
        (self.root / codec).write_bytes((ROOT / codec).read_bytes())
        fixture = "services/api/tests/purchases/status-source-fixture.ts"
        (self.root / fixture).write_bytes((ROOT / fixture).read_bytes())
        default = checks.selection(ROOT, [])
        self.assertEqual(sum(c["argv"].count("dist/tests/purchases/status-codec.test.js")
                             for c in default["commands"]), 1)
        output = self.parent / "selection-evidence"
        launched = []
        def started(pool_self, index, command, _exec_argv, _workspace, _environment, _log, result):
            if command.get("shard"):
                launched.append(command["shard"])
            result.update({"returncode": 0, "seconds": 0.0, "status": "passed"})
            pool_self._instant = getattr(pool_self, "_instant", []) + [index]
        def reaped(pool_self):
            done = getattr(pool_self, "_instant", [])
            pool_self._instant = []
            return done, None
        with patch.object(checks.subprocess, "check_output", return_value="a" * 40), \
             patch.object(checks.CommandPool, "start", started), \
             patch.object(checks.CommandPool, "reap", reaped):
            self.assertEqual(checks.execute(self.root, output, contract), 0)
        self.assertEqual(launched, [shard["shard"] for shard in shards])
        receipt = json.loads((output / "receipt.json").read_text())
        self.assertEqual(receipt["input_sha256"][codec], checks.digest(ROOT / codec))
        for source in evidence_sources:
            emitted = "dist/" + source.removesuffix(".ts") + ".js"
            self.assertEqual(sum(c["argv"].count(emitted) for c in default["commands"]), 1)
        self.assertEqual(receipt["input_sha256"][fixture], checks.digest(ROOT / fixture))
        for source in (*evidence_sources, *helpers):
            with self.subTest(missing=source):
                path = self.root / "services/api" / source
                path.unlink()
                with self.assertRaises(FileNotFoundError):
                    checks.selection(self.root, ["lifecycle-runtime"])
                path.write_text("")
        (self.root / "services/api/tests/runtime-modules/restore-drill.test.ts").unlink()
        with self.assertRaises(FileNotFoundError):
            checks.selection(self.root, ["lifecycle-runtime"])

    def test_lifecycle_wire_v2_selects_real_emission_and_both_app_suites_after_compile(self):
        contract = checks.selection(ROOT, ["lifecycle-wire-v2"])
        self.assertEqual(contract["groups"], ["api-compile", "lifecycle-wire-v2"])
        self.assertEqual([(command["cwd"], command["argv"]) for command in contract["commands"]], [
            ("services/api", ["node", "node_modules/typescript/bin/tsc", "-p", "tsconfig.json"]),
            ("services/api", ["node", "--test", "--test-concurrency=1", "dist/tests/lifecycle-wire-v2.test.js"]),
            ("apps/form", ["node", "--test", "--test-concurrency=1",
                           "src/account-lifecycle/__tests__/contracts-v2.test.cjs",
                           "src/account-lifecycle/__tests__/lifecycle.test.cjs"]),
        ])
        self.assertEqual(contract, checks.selection(ROOT, ["lifecycle-wire-v2", "api-compile"]))
        default = checks.selection(ROOT, [])
        self.assertEqual(default["groups"], list(checks.GROUP_IDS))
        for command in contract["commands"][1:]:
            self.assertEqual(default["commands"].count(command), 1)
        required = [source for command in contract["commands"] for source in command["test_sources"]]
        self.assertEqual(required, ["services/api/tsconfig.json", "services/api/tests/lifecycle-wire-v2.test.ts",
                                    "apps/form/src/account-lifecycle/__tests__/contracts-v2.test.cjs",
                                    "apps/form/src/account-lifecycle/__tests__/lifecycle.test.cjs"])
        for source in required:
            target = self.root / source
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes((ROOT / source).read_bytes())
        for source in required:
            with self.subTest(missing=source):
                target = self.root / source
                contents = target.read_bytes()
                target.unlink()
                try:
                    with self.assertRaisesRegex(FileNotFoundError, source):
                        checks.selection(self.root, ["lifecycle-wire-v2"])
                finally:
                    target.write_bytes(contents)

    def test_lifecycle_wire_v2_copied_selection_retains_sources_and_excludes_prior_emissions(self):
        contract = checks.selection(ROOT, ["lifecycle-wire-v2"])
        sources = {source for command in contract["commands"] for source in command["test_sources"]}
        sources.update(("services/api/src/lifecycle/wire-v2.ts",
                        "apps/form/src/account-lifecycle/contracts-v2.ts"))
        for source in sources:
            target = self.root / source
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes((ROOT / source).read_bytes())
        stale = self.root / "services/api/dist/src/lifecycle/wire-v2.js"
        stale.parent.mkdir(parents=True)
        stale.write_text("stale output must not be copied")
        dependencies = self.root / "apps/form/node_modules"
        dependencies.mkdir()
        (dependencies / "sentinel").write_text("read-only reuse")
        with checks.owned_workspace(self.root, False) as workspace:
            self.assertEqual(checks.selection(workspace, ["lifecycle-wire-v2"]), contract)
            for source in sources:
                self.assertEqual((workspace / source).read_bytes(), (ROOT / source).read_bytes())
            self.assertFalse((workspace / "services/api/dist").exists())
            self.assertTrue((workspace / "apps/form/node_modules").is_symlink())
            self.assertEqual((workspace / "apps/form/node_modules").resolve(), dependencies)
        self.assertFalse(workspace.exists())
        self.assertEqual(stale.read_text(), "stale output must not be copied")
        self.assertEqual((dependencies / "sentinel").read_text(), "read-only reuse")

    def test_health_discovery_includes_new_branch_tests_and_refuses_missing_baseline(self):
        for source in checks.BASELINE_HEALTH:
            target = self.root / checks.API / source
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text("")
        for source in (checks.SOURCE_HOOK, checks.SOURCE_RESOLVER):
            target = self.root / checks.API / source
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text("")
        for relative in ("tests/wearables/direct-connections/direct-connections.test.mjs", "tests/direct-provider-transport/bootstrap.test.mjs"):
            target = self.root / checks.API / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text("")
        contract = checks.selection(self.root, ["form104-139"])
        sources = contract["commands"][0]["test_sources"]
        self.assertEqual(len(sources), len(checks.BASELINE_HEALTH) + 4)
        self.assertIn(f"{checks.API}/tests/direct-provider-transport/bootstrap.test.mjs", sources)
        (self.root / checks.API / checks.BASELINE_HEALTH[0]).unlink()
        with self.assertRaises(FileNotFoundError):
            checks.selection(self.root, ["form104-139"])

    def test_selected_health_hook_loads_api_and_app_source_imports(self):
        command = checks.selection(ROOT, ["form104-139"])["commands"][0]
        prefix = command["argv"][:command["argv"].index("--test")]
        source = lambda relative: (ROOT / relative).as_uri()
        script = f"""
            import assert from 'node:assert/strict';
            import {{ DomainError }} from {json.dumps(source('services/api/src/errors.ts'))};
            import {{ suppressionAuthority }} from {json.dumps(source('services/api/src/lifecycle/guards.ts'))};
            import {{ createHealthImport }} from {json.dumps(source('apps/form/src/wearables/importer.ts'))};
            import {{ createHealthPurgeConsumer }} from {json.dumps(source('apps/form/src/wearables/purge-intent.ts'))};
            assert.equal(typeof createHealthImport, 'function');
            assert.equal(typeof createHealthPurgeConsumer, 'function');
            assert.throws(() => suppressionAuthority({{}}), error =>
                error instanceof DomainError && error.code === 'suppression_authority_required');
        """
        child = subprocess.run([*prefix, "--input-type=module", "--eval", script],
                               cwd=ROOT / command["cwd"], text=True, capture_output=True, timeout=10)
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)

    def test_native_backend_and_app_groups_compile_first_and_require_every_input(self):
        contract = checks.selection(ROOT, ["native-e2e-backend", "native-e2e-app"])
        self.assertEqual(contract["groups"], ["api-compile", "native-e2e-backend", "native-e2e-app"])
        self.assertEqual(contract["commands"][1]["argv"], ["node", "--test", "--test-concurrency=1", "dist/tests/e2e/native-backend.test.js"])
        self.assertEqual(contract["commands"][2]["argv"][:4], ["node", "--test", "--test-isolation=none", "--test-concurrency=1"])
        self.assertEqual(contract["commands"][2]["argv"][4:], list(checks.APP_TESTS["native-e2e-app"]))
        required = contract["commands"][1]["test_sources"]
        self.assertIn("services/api/tests/e2e/native-backend.ts", required)
        self.assertIn(f"services/api/{checks.SOURCE_HOOK}", required)
        for command in contract["commands"]:
            for source in command["test_sources"]:
                path = self.root / source
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text("")
        self.assertEqual(checks.selection(self.root, ["native-e2e-backend", "native-e2e-app"]), contract)
        (self.root / "services/api/tests/e2e/native-backend.test.ts").unlink()
        with self.assertRaises(FileNotFoundError):
            checks.selection(self.root, ["native-e2e-backend"])

    def test_native_app_group_requires_onboarding_renderer_regression(self):
        contract = checks.selection(ROOT, ["native-e2e-app"])
        renderer = "apps/form/tests/renderer/onboarding-save.test.tsx"
        commands = [command for command in contract["commands"] if renderer in command["test_sources"]]
        self.assertEqual(len(commands), 1, "Native app qualification must include the onboarding renderer regression")
        self.assertEqual(commands[0]["cwd"], "apps/form")
        self.assertEqual(commands[0]["argv"], ["npm", "run", "test:renderer", "--", "--runTestsByPath",
                                               "tests/renderer/onboarding-save.test.tsx"])
        self.assertIn("apps/form/jest.config.cjs", commands[0]["test_sources"])
        for command in contract["commands"]:
            for source in command["test_sources"]:
                path = self.root / source
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text("")
        self.assertEqual(checks.selection(self.root, ["native-e2e-app"]), contract)
        (self.root / renderer).unlink()
        with self.assertRaises(FileNotFoundError):
            checks.selection(self.root, ["native-e2e-app"])

    def test_app_journey_runs_against_the_server_compiled_in_the_same_run(self):
        contract = checks.selection(ROOT, ["app-journey"])
        self.assertEqual(contract["groups"], ["api-compile", "app-journey"])
        self.assertEqual(contract["commands"][1]["argv"], ["npm", "run", "test:renderer", "--", "--runTestsByPath",
                                                           "tests/renderer/journey.test.tsx"])
        self.assertEqual(checks.command_dependencies(contract["commands"])[1], frozenset({0}))

    def test_simulator_portable_requires_every_driver_and_helper_test(self):
        contract = checks.selection(ROOT, ["simulator-portable"])
        self.assertEqual([command["argv"][2] for command in contract["commands"]],
                         ["scripts/ci-ios-simulator.test.py", "scripts/ios_e2e.test.py", "scripts/try-form.test.py"])
        for command in contract["commands"]:
            for source in command["test_sources"]:
                path = self.root / source
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text("")
        (self.root / "apps/form/scripts/ios_e2e.test.py").unlink()
        with self.assertRaises(FileNotFoundError):
            checks.selection(self.root, ["simulator-portable"])

    def test_static_ratchet_proves_its_rules_under_unittest_then_checks_the_copied_scripts_tree(self):
        contract = checks.selection(ROOT, ["static-ratchet"])
        self.assertEqual(contract["groups"], ["static-ratchet"])
        self.assertEqual(checks.selection(ROOT, [])["groups"][:2], ["runner-contract", "static-ratchet"])
        sources = [checks.RATCHET_TEST, checks.RATCHET, checks.RATCHET_BASELINE]
        self.assertEqual([(command["cwd"], command["argv"], command["runner"], command["test_sources"])
                          for command in contract["commands"]], [
            (".", [sys.executable, "-B", checks.RATCHET_TEST], "unittest", sources),
            (".", [sys.executable, "-B", checks.RATCHET], None, sources[1:]),
        ])
        for source in sources:
            (self.root / source).write_text("")
        self.assertEqual(checks.selection(self.root, ["static-ratchet"]), contract)
        for source in sources:
            with self.subTest(missing=source):
                (self.root / source).unlink()
                with self.assertRaisesRegex(FileNotFoundError, source):
                    checks.selection(self.root, ["static-ratchet"])
                (self.root / source).write_text("")
        (self.root / "scripts/other-tool.py").write_text("")
        (self.root / "scripts/__pycache__").mkdir()
        (self.root / "scripts/__pycache__/cached.pyc").write_text("")
        destination = self.parent / "copied"
        destination.mkdir()
        checks.copy_inputs(self.root, destination, install=True)
        self.assertEqual(sorted(path.name for path in (destination / "scripts").iterdir()),
                         sorted(path.name for path in (self.root / "scripts").iterdir() if path.name != "__pycache__"))

    def test_success_cleans_child_outputs_and_preserves_log_and_receipt(self):
        status, receipt = self.execute("from pathlib import Path; Path('child-output').mkdir(); print('public proof')")
        self.assertEqual(status, 0)
        self.assertEqual(receipt["status"], "passed")
        self.assertTrue(receipt["scratch_removed"])
        self.assertFalse(Path(receipt["scratch_root"]).exists())
        self.assertIn("public proof", (self.parent / "evidence" / receipt["results"][0]["log"]).read_text())
        self.assertFalse((self.root / "child-output").exists())

    @staticmethod
    def write_pid_whole(path):
        """Child code: write its PID under another name, then rename, because the reader starts as soon as the file exists."""
        return f"p=Path({str(path)!r}); p.with_suffix('.partial').write_text(str(os.getpid())); p.with_suffix('.partial').replace(p)"

    def test_private_home_under_exposed_ambient_home_follows_workspace_lifecycle(self):
        exposed = self.parent / "exposed-source-parent"
        exposed.mkdir(mode=0o775)
        exposed.chmod(0o775)
        self.root.rename(exposed / "source")
        self.root = exposed / "source"
        source_before = {str(p.relative_to(self.root)): p.read_bytes()
                         for p in self.root.rglob("*") if p.is_file()}
        for outcome in (0, 23, signal.SIGINT, signal.SIGTERM):
            with self.subTest(outcome=outcome):
                ambient = self.parent / f"ambient-home-{outcome}"
                ambient.mkdir(mode=0o755)
                ambient.chmod(0o755)
                before = ambient.stat()
                report = self.parent / f"home-{outcome}.json"
                parent_report = self.parent / f"parent-home-{outcome}"
                output = self.parent / f"home-evidence-{outcome}"
                body = f"""
import json, os, time
from pathlib import Path
home = Path.home()
fixture = home / 'source26-fixture' / 'independent'
fixture.mkdir(parents=True, mode=0o700)
fixture.parent.chmod(0o700)
record = fixture / 'continuity.json'
record.write_text('{{}}')
record.chmod(0o600)
report = Path({str(report)!r})
partial = report.with_suffix('.partial')
partial.write_text(json.dumps({{
    'home': str(home), 'workspace': str(Path.cwd()), 'pid': os.getpid(),
    'modes': [p.stat().st_mode & 0o7777 for p in (home, fixture.parent, fixture)],
    'uids': [p.stat().st_uid for p in (home, fixture.parent, fixture)],
    'canonical': all(p.resolve() == p for p in (home, fixture.parent, fixture)),
    'cache': os.environ['npm_config_cache'], 'record_mode': record.stat().st_mode & 0o7777,
    'workspace_uid': Path.cwd().stat().st_uid, 'workspace_mode': Path.cwd().stat().st_mode & 0o7777,
    'workspace_canonical': Path.cwd().resolve() == Path.cwd(),
    'ancestors': [{{'path': str(p), 'mode': p.lstat().st_mode & 0o7777,
                   'symlink': p.is_symlink()}} for p in (Path.cwd(), *Path.cwd().parents)]
}}))
partial.replace(report)
{('time.sleep(60)' if outcome in (signal.SIGINT, signal.SIGTERM) else f'raise SystemExit({outcome})')}
"""
                program = f"""
import importlib.util, os
from pathlib import Path
from unittest.mock import patch
s = importlib.util.spec_from_file_location('checks', {str(ROOT / checks.HELPER)!r})
m = importlib.util.module_from_spec(s)
s.loader.exec_module(m)
with patch.object(m.subprocess, 'check_output', return_value={'a' * 40!r}):
    status = m.execute(Path({str(self.root)!r}), Path({str(output)!r}), {self.contract(body)!r})
Path({str(parent_report)!r}).write_text(os.environ['HOME'])
raise SystemExit(status)
"""
                child = subprocess.Popen([sys.executable, "-B", "-c", program],
                                         env={**os.environ, "HOME": str(ambient)}, umask=0o022,
                                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
                try:
                    deadline = time.monotonic() + 10
                    while not report.exists() and child.poll() is None and time.monotonic() < deadline:
                        time.sleep(0.02)
                    self.assertTrue(report.exists(), "HOME fixture did not start")
                    observed = json.loads(report.read_text())
                    if outcome in (signal.SIGINT, signal.SIGTERM):
                        child.send_signal(outcome)
                    stdout, _ = child.communicate(timeout=15)
                    expected = 128 + outcome if outcome in (signal.SIGINT, signal.SIGTERM) else outcome
                    self.assertEqual(child.returncode, expected, stdout.decode())
                    receipt = json.loads((output / "receipt.json").read_text())
                    self.assertEqual(receipt["status"], "cancelled" if expected > 128 else "failed" if expected else "passed")
                    home = Path(observed["home"])
                    workspace = Path(receipt["scratch_root"])
                    self.assertNotEqual(home, ambient)
                    self.assertEqual(workspace.parent, ambient)
                    self.assertFalse(workspace.is_relative_to(exposed))
                    self.assertEqual(observed["workspace_uid"], os.getuid())
                    self.assertEqual(observed["workspace_mode"], 0o700)
                    self.assertTrue(observed["workspace_canonical"])
                    self.assertTrue(all(not row["mode"] & 0o022 and not row["symlink"]
                                        for row in observed["ancestors"]))
                    self.assertEqual(exposed.stat().st_mode & 0o7777, 0o775)
                    self.assertEqual(source_before, {str(p.relative_to(self.root)): p.read_bytes()
                                                    for p in self.root.rglob("*") if p.is_file()})
                    self.assertTrue(home.is_relative_to(workspace))
                    self.assertNotEqual(home, workspace)
                    self.assertEqual(observed["workspace"], str(workspace))
                    self.assertEqual(observed["modes"], [0o700] * 3)
                    self.assertEqual(observed["uids"], [os.getuid()] * 3)
                    self.assertTrue(observed["canonical"])
                    self.assertEqual(observed["record_mode"], 0o600)
                    self.assertTrue(Path(observed["cache"]).is_relative_to(workspace))
                    self.assertEqual(parent_report.read_text(), str(ambient))
                    after = ambient.stat()
                    self.assertEqual((after.st_dev, after.st_ino, after.st_uid, after.st_mode),
                                     (before.st_dev, before.st_ino, before.st_uid, before.st_mode))
                    self.assertEqual(list(ambient.iterdir()), [])
                    self.assertTrue(receipt["scratch_removed"])
                    self.assertFalse(home.exists())
                    self.assertFalse(workspace.exists())
                    with self.assertRaises(ProcessLookupError):
                        os.killpg(observed["pid"], 0)
                finally:
                    if child.poll() is None:
                        child.kill()
                    child.communicate(timeout=5)

    def test_unsafe_or_symlink_workspace_parent_rejected_before_child_launch(self):
        writable = self.parent / "writable-parent"
        writable.mkdir(mode=0o775)
        writable.chmod(0o775)
        nested = writable / "nested-home"
        nested.mkdir(mode=0o755)
        safe = self.parent / "safe-home"
        safe.mkdir(mode=0o755)
        link = self.parent / "linked-home"
        link.symlink_to(safe, target_is_directory=True)
        safe_child = safe / "child-home"
        safe_child.mkdir(mode=0o755)
        for index, ambient in enumerate((writable, nested, link, link / "child-home", Path("relative-home"))):
            with self.subTest(parent=str(ambient)):
                paths = (writable, nested, safe, safe_child)
                before = [(p.stat().st_ino, p.stat().st_mode, sorted(p.iterdir())) for p in paths]
                marker = self.parent / f"unsafe-child-{index}"
                body = f"from pathlib import Path; Path({str(marker)!r}).touch()"
                output = self.parent / f"unsafe-evidence-{index}"
                with patch.dict(os.environ, {"HOME": str(ambient)}), patch.object(checks.subprocess, "check_output", return_value="a" * 40):
                    status = checks.execute(self.root, output, self.contract(body))
                receipt = json.loads((output / "receipt.json").read_text())
                self.assertEqual(status, 1)
                self.assertIn("Unsafe public workspace parent", receipt["error"])
                self.assertEqual(receipt["results"], [])
                self.assertFalse(marker.exists())
                self.assertEqual(before, [(p.stat().st_ino, p.stat().st_mode, sorted(p.iterdir())) for p in paths])

    def test_failure_keeps_exit_code_and_evidence_and_does_not_run_later_commands(self):
        status, receipt = self.execute("from pathlib import Path; Path('partial').write_text('owned'); print('failure proof'); raise SystemExit(23)", second=True)
        self.assertEqual(status, 23)
        self.assertEqual(receipt["status"], "failed")
        self.assertTrue(receipt["scratch_removed"])
        self.assertEqual(len(receipt["results"]), 1)
        self.assertEqual(len(receipt["not_run"]), 1)
        self.assertIn("failure proof", (self.parent / "evidence" / receipt["results"][0]["log"]).read_text())

    def test_background_shards_overlap_foreground_and_report_node_counts(self):
        marker = self.parent / "background-started"
        shard = ("import time; from pathlib import Path; "
                 f"Path({str(marker)!r}).write_text('1'); time.sleep(0.5); "
                 "print('\u2139 tests 3'); print('\u2139 skipped 1')")
        foreground = (f"import time; from pathlib import Path; deadline=time.monotonic()+10\n"
                      f"while not Path({str(marker)!r}).exists() and time.monotonic()<deadline: time.sleep(0.02)\n"
                      f"assert Path({str(marker)!r}).exists(); print('\u2139 tests 2')")
        contract = {"groups": ["fixture"], "commands": [
            {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", shard], "test_sources": [], "background": True, "shard": "1/2"},
            {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", shard], "test_sources": [], "background": True, "shard": "2/2"},
            {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", foreground], "test_sources": []}]}
        output = self.parent / "background-evidence"
        with patch.object(checks.subprocess, "check_output", return_value="a" * 40):
            self.assertEqual(checks.execute(self.root, output, contract), 0)
        receipt = json.loads((output / "receipt.json").read_text())
        self.assertEqual([result["status"] for result in receipt["results"]], ["passed"] * 3)
        self.assertEqual([result["log"] for result in receipt["results"]], ["00-fixture-1.log", "01-fixture-2.log", "02-fixture.log"])
        self.assertEqual(receipt["node_test_totals"], {"fixture": {"tests": 8, "skipped": 2}})
        self.assertEqual(receipt["not_run"], [])

    def kill_leftover_commands_after_test(self):
        """Kill any command the runner failed to stop, so that a failing test leaves nothing running."""
        children, real_start = [], checks.CommandPool.start
        def start(pool, *arguments):
            real_start(pool, *arguments)
            children.append(pool.running[-1][2])
        patcher = patch.object(checks.CommandPool, "start", start)
        patcher.start()
        def kill_leftovers():
            patcher.stop()
            for child in children:
                if child.poll() is None:
                    os.killpg(child.pid, signal.SIGKILL)
                    child.wait()
        self.addCleanup(kill_leftovers)

    def test_background_failure_stops_later_commands_and_terminates_other_shards(self):
        self.kill_leftover_commands_after_test()
        ready = self.parent / "slow-shard"
        slow = f"import os,time; from pathlib import Path; {self.write_pid_whole(ready)}; time.sleep(60)"
        failing = (f"import time; from pathlib import Path; deadline=time.monotonic()+10\n"
                   f"while not Path({str(ready)!r}).exists() and time.monotonic()<deadline: time.sleep(0.02)\n"
                   "print('shard failure proof'); raise SystemExit(9)")
        # Only the runner ends this one. A short sleep could finish before the shard fails, and the next command would start.
        later = "import time; time.sleep(60)"
        contract = {"groups": ["fixture"], "commands": [
            {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", slow], "test_sources": [], "background": True, "shard": "1/2"},
            {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", failing], "test_sources": [], "background": True, "shard": "2/2"},
            {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", later], "test_sources": []},
            {"group": "fixture", "cwd": ".", "argv": [sys.executable, "-c", "pass"], "test_sources": []}]}
        output = self.parent / "background-failure"
        started = time.monotonic()
        with patch.object(checks.subprocess, "check_output", return_value="a" * 40):
            self.assertEqual(checks.execute(self.root, output, contract), 9)
        self.assertLess(time.monotonic() - started, 30)
        receipt = json.loads((output / "receipt.json").read_text())
        self.assertEqual(receipt["status"], "failed")
        self.assertTrue(receipt["scratch_removed"])
        self.assertEqual(receipt["results"][0]["status"], "terminated")
        self.assertEqual(receipt["results"][1]["status"], "failed")
        self.assertEqual((receipt["results"][2]["status"], receipt["results"][2]["returncode"]), ("terminated", -signal.SIGTERM))
        self.assertEqual(len(receipt["not_run"]), 1)
        self.assertIn("shard failure proof", (output / receipt["results"][1]["log"]).read_text())
        with self.assertRaises(ProcessLookupError):
            os.killpg(int(ready.read_text()), 0)

    def test_cleanup_error_preserves_primary_child_failure_and_fails_success(self):
        original = checks.tempfile.TemporaryDirectory.cleanup
        def remove_then_report(temporary):
            original(temporary)
            raise OSError("fixture cleanup error")
        with patch.object(checks.tempfile.TemporaryDirectory, "cleanup", remove_then_report):
            status, receipt = self.execute("raise SystemExit(7)")
        self.assertEqual(status, 7)
        self.assertEqual(receipt["results"][0]["returncode"], 7)
        self.assertIn("fixture cleanup error", receipt["error"])
        with patch.object(checks.tempfile.TemporaryDirectory, "cleanup", remove_then_report), patch.object(checks.subprocess, "check_output", return_value="a" * 40):
            status = checks.execute(self.root, self.parent / "success-cleanup-error", self.contract("pass"))
        self.assertEqual(status, 1)

    def test_nested_invocations_remove_only_their_own_workspace(self):
        for directory in (checks.API, checks.APP):
            dependencies = self.root / directory / "node_modules"
            dependencies.mkdir()
            (dependencies / "sentinel").write_text("preserve installed dependencies")
            generated = self.root / directory / "dist"
            generated.mkdir()
            (generated / "foreign").write_text("preserve unrelated build")
        with checks.owned_workspace(self.root, False) as first:
            with checks.owned_workspace(self.root, False) as second:
                self.assertNotEqual(first, second)
                self.assertFalse((second / checks.API / "dist").exists())
                (first / "owned").write_text("first")
                self.assertTrue((second / checks.API / "node_modules").is_symlink())
            self.assertFalse(second.exists())
            self.assertEqual((first / "owned").read_text(), "first")
        self.assertFalse(first.exists())
        self.assertEqual((self.root / checks.API / "dist/foreign").read_text(), "preserve unrelated build")
        self.assertEqual((self.root / checks.APP / "node_modules/sentinel").read_text(), "preserve installed dependencies")

    def test_sigint_and_sigterm_stop_owned_process_group_and_clean_workspace(self):
        for sig in (signal.SIGINT, signal.SIGTERM):
            with self.subTest(signal=sig):
                output = self.parent / f"signal-{sig}"
                ready = self.parent / f"ready-{sig}"
                body = ("import os,time; from pathlib import Path; "
                        f"{self.write_pid_whole(ready)}; "
                        "Path('partial-child-output').write_text('owned'); time.sleep(60)")
                program = ("import importlib.util; from pathlib import Path; from unittest.mock import patch; "
                           f"s=importlib.util.spec_from_file_location('checks', {str(ROOT / checks.HELPER)!r}); "
                           "m=importlib.util.module_from_spec(s); s.loader.exec_module(m); "
                           f"p=patch.object(m.subprocess, 'check_output', return_value={'a' * 40!r}); p.start(); "
                           f"raise SystemExit(m.execute(Path({str(self.root)!r}), Path({str(output)!r}), {self.contract(body)!r}))")
                child = subprocess.Popen([sys.executable, "-B", "-c", program], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
                try:
                    deadline = time.monotonic() + 10
                    while not ready.exists() and child.poll() is None and time.monotonic() < deadline:
                        time.sleep(0.02)
                    self.assertTrue(ready.exists(), "fixture did not start")
                    command_pid = int(ready.read_text())
                    child.send_signal(sig)
                    child.communicate(timeout=15)
                    self.assertEqual(child.returncode, 128 + sig)
                    receipt = json.loads((output / "receipt.json").read_text())
                    self.assertEqual(receipt["status"], "cancelled")
                    self.assertEqual(receipt["results"][0]["status"], "interrupted")
                    self.assertTrue(receipt["scratch_removed"])
                    with self.assertRaises(ProcessLookupError):
                        os.killpg(command_pid, 0)
                finally:
                    if child.poll() is None:
                        child.kill()
                        child.communicate(timeout=5)

    def fixture_contract(self, *commands):
        return {"groups": ["fixture"], "commands": [
            {"group": "fixture", "cwd": ".", "argv": argv, "runner": runner, "test_sources": [], **extra}
            for runner, argv, extra in commands]}

    def run_fixture(self, name, contract):
        output = self.parent / name
        with patch.object(checks.subprocess, "check_output", return_value="a" * 40):
            status = checks.execute(self.root, output, contract)
        return status, json.loads((output / "receipt.json").read_text())

    def test_a_stop_signal_during_a_child_status_check_is_not_lost(self):
        original = subprocess.Popen._handle_exitstatus
        for sig in (signal.SIGINT, signal.SIGTERM):
            with self.subTest(signal=sig):
                later, arrived = self.parent / f"after-signal-{sig}", []
                def signalled(child, *arguments):
                    if not arrived:
                        arrived.append(sig)
                        signal.raise_signal(sig)
                    return original(child, *arguments)
                # Popen calls this while it checks a child, where it drops any OSError.
                with patch.object(subprocess.Popen, "_handle_exitstatus", signalled):
                    status, receipt = self.run_fixture(f"signal-during-check-{sig}", self.fixture_contract(
                        (None, [sys.executable, "-c", "pass"], {}),
                        (None, [sys.executable, "-c", f"from pathlib import Path; Path({str(later)!r}).touch()"], {})))
                self.assertEqual(arrived, [sig])
                self.assertEqual((status, receipt["status"]), (128 + sig, "cancelled"))
                self.assertFalse(later.exists())
                self.assertEqual(len(receipt["not_run"]), 1)
                self.assertTrue(receipt["scratch_removed"])

    def test_every_selected_test_module_runs_under_a_count_guarded_runner(self):
        default = checks.selection(ROOT, [])
        conventional = (".test.cjs", ".test.mjs", ".test.ts", ".test.tsx", ".test.py")
        for command in default["commands"]:
            with self.subTest(group=command["group"], argv=command["argv"][:4]):
                self.assertEqual(command["runner"], checks.runner_for(command["argv"]))
                selects_tests = any(source.endswith(conventional) for source in command["test_sources"])
                self.assertEqual(command["runner"] is not None, selects_tests)
        self.assertEqual({command["runner"] for command in default["commands"]}, {None, "node", "unittest", "jest"})
        runners = {command["group"]: command["runner"] for command in default["commands"]}
        self.assertEqual((runners["runner-contract"], runners["api-compile"], runners["simulator-portable"]), ("unittest", None, "unittest"))

    def test_executed_counts_come_from_each_runners_final_summary(self):
        stray = "ℹ tests 9\nℹ pass 9\n"
        spec = "ℹ tests 5\nℹ suites 0\nℹ pass 3\nℹ fail 0\nℹ cancelled 0\nℹ skipped 2\nℹ todo 0\n"
        self.assertEqual(checks.executed_tests("node", stray + spec), {"executed": 3, "skipped": 2, "todo": 0, "empty_files": []})
        tap = "# tests 4\n# suites 0\n# pass 0\n# fail 0\n# cancelled 0\n# skipped 3\n# todo 1\n"
        self.assertEqual(checks.executed_tests("node", tap), {"executed": 0, "skipped": 3, "todo": 1, "empty_files": []})
        argv = ["node", "--test", "a.test.js", "b.test.js"]
        wrapped = "\u2714 a.test.js (12.5ms)\n\u2714 real case (0.2ms)\n  \u2714 b.test.js (0.1ms)\n" + spec
        self.assertEqual(checks.executed_tests("node", wrapped, argv), {"executed": 2, "skipped": 2, "todo": 0, "empty_files": ["a.test.js"]})
        self.assertEqual(checks.executed_tests("node", "ok 1 - b.test.js\n" + tap, argv)["empty_files"], ["b.test.js"])
        self.assertEqual(checks.executed_tests("unittest", "Ran 12 tests in 0.512s\n\nOK (skipped=2, expected failures=1)\n"),
                         {"executed": 10, "skipped": 2})
        self.assertEqual(checks.executed_tests("unittest", "Ran 1 test in 0.000s\n\nOK\n"), {"executed": 1, "skipped": 0})
        jest = "Test Suites: 1 passed, 1 total\nTests:       1 skipped, 4 passed, 5 total\nSnapshots:   0 total\n"
        self.assertEqual(checks.executed_tests("jest", jest), {"executed": 4, "skipped": 1, "todo": 0})
        self.assertEqual(checks.executed_tests("jest", "Tests:       0 total\n"), {"executed": 0, "skipped": 0, "todo": 0})
        for runner in ("node", "unittest", "jest"):
            self.assertIsNone(checks.executed_tests(runner, "exited 0 without a summary\n"))
        with self.assertRaises(ValueError):
            checks.executed_tests("unknown-runner", spec)

    def test_passing_runner_with_zero_executed_or_missing_summary_fails_closed(self):
        cases = {
            "node-all-skipped": ("node", "print('ℹ tests 3'); print('ℹ pass 0'); print('ℹ skipped 3')"),
            "node-no-tests": ("node", "print('ℹ tests 0'); print('ℹ pass 0')"),
            "unittest-all-skipped": ("unittest", "import sys; sys.stderr.write('Ran 2 tests in 0.001s\\n\\nOK (skipped=2)\\n')"),
            "jest-no-tests": ("jest", "print('Tests:       0 total')"),
            "missing-summary": ("node", "print('exited 0 without running anything')"),
        }
        for name, (runner, body) in cases.items():
            with self.subTest(name):
                later = self.parent / f"later-{name}"
                status, receipt = self.run_fixture(f"vacuous-{name}", self.fixture_contract(
                    (runner, [sys.executable, "-c", body], {}),
                    (None, [sys.executable, "-c", f"from pathlib import Path; Path({str(later)!r}).touch()"], {})))
                self.assertEqual(status, 1)
                self.assertEqual(receipt["status"], "failed")
                first = receipt["results"][0]
                self.assertEqual((first["returncode"], first["status"]), (0, "failed"))
                self.assertIn("qualification_error", first)
                self.assertEqual(len(receipt["not_run"]), 1)
                self.assertFalse(later.exists())
                self.assertTrue(receipt["scratch_removed"])

    def test_executed_counts_are_reported_and_partial_skips_still_pass(self):
        status, receipt = self.run_fixture("counted", self.fixture_contract(
            ("node", [sys.executable, "-c", "print('ℹ tests 3'); print('ℹ pass 2'); print('ℹ skipped 1')"], {}),
            ("unittest", [sys.executable, "-c", "import sys; sys.stderr.write('Ran 4 tests in 0.010s\\n\\nOK (skipped=1)\\n')"], {}),
            ("jest", [sys.executable, "-c", "print('Tests:       1 skipped, 2 passed, 3 total')"], {}),
            (None, [sys.executable, "-c", "pass"], {})))
        self.assertEqual(status, 0)
        self.assertEqual(receipt["status"], "passed")
        self.assertEqual([result.get("executed_tests", {}).get("executed") for result in receipt["results"]], [2, 3, 2, None])
        self.assertEqual(receipt["executed_test_totals"], {"fixture": 7})

    def test_real_node_and_unittest_runs_without_executed_cases_fail_closed(self):
        fixtures = self.root / "packages"
        (fixtures / "skipped.test.mjs").write_text("import test from 'node:test';\ntest.skip('never runs', () => {});\ntest.todo('later');\n")
        (fixtures / "empty.test.mjs").write_text("// Registers no tests.\n")
        (fixtures / "ran.test.mjs").write_text("import test from 'node:test';\ntest('runs', () => {});\ntest.skip('skipped', () => {});\n")
        (fixtures / "skipped.test.py").write_text("import unittest\n\n\nclass Skipped(unittest.TestCase):\n"
                                                  "    @unittest.skip('fixture')\n    def test_never(self):\n        pass\n\n\n"
                                                  "if __name__ == '__main__':\n    unittest.main()\n")
        node = ["node", "--test", "--test-concurrency=1"]
        for index, (argv, expected) in enumerate(((node + ["packages/skipped.test.mjs"], 1), (node + ["packages/empty.test.mjs"], 1),
                                                   (node + ["packages/ran.test.mjs", "packages/empty.test.mjs"], 1),
                                                   ([sys.executable, "-B", "packages/skipped.test.py"], 1),
                                                   (node + ["packages/ran.test.mjs"], 0))):
            with self.subTest(argv=argv[-1]):
                status, receipt = self.run_fixture(f"real-{index}", self.fixture_contract((checks.runner_for(argv), argv, {})))
                self.assertEqual(status, expected, (self.parent / f"real-{index}" / receipt["results"][0]["log"]).read_text())
                self.assertEqual(receipt["results"][0]["returncode"], 0)
                counts = receipt["results"][0]["executed_tests"]
                if argv[-1] == "packages/empty.test.mjs":
                    self.assertEqual(counts["empty_files"], ["packages/empty.test.mjs"])
                elif expected:
                    self.assertEqual(counts["executed"], 0)
                else:
                    self.assertEqual(counts, {"executed": 1, "skipped": 1, "todo": 0, "empty_files": []})

    def test_vacuous_background_shard_fails_and_stops_later_commands(self):
        self.kill_leftover_commands_after_test()
        shard = "print('ℹ tests 2'); print('ℹ pass 0'); print('ℹ skipped 2')"
        later = self.parent / "after-vacuous-shard"
        status, receipt = self.run_fixture("vacuous-shard", self.fixture_contract(
            ("node", [sys.executable, "-c", shard], {"background": True, "shard": "1/1"}),
            (None, [sys.executable, "-c", "import time; time.sleep(60)"], {}),
            (None, [sys.executable, "-c", f"from pathlib import Path; Path({str(later)!r}).touch()"], {})))
        self.assertEqual(status, 1)
        self.assertEqual(receipt["results"][0]["status"], "failed")
        self.assertIn("executed 0 tests", receipt["results"][0]["qualification_error"])
        self.assertEqual((receipt["results"][1]["status"], receipt["results"][1]["returncode"]), ("terminated", -signal.SIGTERM))
        self.assertFalse(later.exists())
        self.assertEqual(len(receipt["not_run"]), 1)

    def test_dag_dependencies_gate_api_compile_and_interop_while_zero_dep_starts_immediately(self):
        contract = checks.selection(ROOT, [])
        installs = [{"group": "install", "cwd": d, "argv": ["npm", "ci"], "test_sources": []}
                    for d in (checks.API, checks.APP)]
        commands = installs + contract["commands"]
        deps = checks.command_dependencies(commands)
        api_install, app_install = 0, 1
        api_compile = next(i for i, c in enumerate(commands) if c["group"] == "api-compile")
        self.assertEqual(deps[api_install], frozenset())
        self.assertEqual(deps[app_install], frozenset())
        self.assertEqual(deps[api_compile], frozenset({api_install}))
        for index, cmd in enumerate(commands):
            group, cwd = cmd["group"], cmd["cwd"]
            if group in ("runner-contract", "simulator-portable"):
                self.assertEqual(deps[index], frozenset(), group)
            elif group in ("form104-139", "web-live"):
                self.assertEqual(deps[index], frozenset({api_install}))
            elif group == "app-static":
                expected = {app_install, api_install} if cmd["argv"] == ["npm", "run", "typecheck"] else {app_install}
                self.assertEqual(deps[index], frozenset(expected))
            elif group == "native-e2e-app" and cmd["runner"] == "jest":
                self.assertEqual(deps[index], frozenset({app_install}))
            elif group == "app-journey":
                self.assertEqual(deps[index], frozenset({app_install, api_compile}))
            elif group in ("form208", "native-e2e-app", "lifecycle-wire-v2") and cwd == checks.APP and cmd["runner"] != "jest":
                self.assertEqual(deps[index], frozenset({app_install, api_compile}), (group, cmd["argv"]))
            elif group in ("lifecycle-runtime", "plan-revision", "grounding-synthetic", "cohort-report", "native-e2e-backend", "web-api") or (group in ("form196", "form208", "lifecycle-wire-v2") and cwd == checks.API):
                self.assertEqual(deps[index], frozenset({api_compile}), (group, cwd))

    def test_dag_runs_parallel_installs_and_zero_dep_checks_bounded_by_workers(self):
        gate = self.parent / "parallel-gate"
        # Both installs and zero-dep checks must start concurrently; api-compile waits for api-install only.
        api_wait = (f"import time; from pathlib import Path; "
                    f"Path({str(gate)!r}).with_name('api-install').write_text('1'); "
                    f"deadline=time.monotonic()+10\n"
                    f"while not (Path({str(gate)!r}).with_name('app-install').exists() and "
                    f"Path({str(gate)!r}).with_name('zero-dep').exists()) and time.monotonic()<deadline: time.sleep(0.02)\n"
                    f"assert Path({str(gate)!r}).with_name('app-install').exists()\n"
                    f"assert Path({str(gate)!r}).with_name('zero-dep').exists()\n")
        app_wait = (f"import time; from pathlib import Path; "
                    f"Path({str(gate)!r}).with_name('app-install').write_text('1'); time.sleep(0.4)")
        zero_dep = (f"from pathlib import Path; Path({str(gate)!r}).with_name('zero-dep').write_text('1'); "
                    f"import sys; sys.stderr.write('Ran 1 test in 0.001s\\n\\nOK\\n')")
        after_api = (f"from pathlib import Path; assert Path({str(gate)!r}).with_name('api-install').exists(); "
                     f"Path({str(gate)!r}).with_name('compiled').write_text('1')")
        contract = {"groups": ["runner-contract", "api-compile"], "commands": [
            {"group": "runner-contract", "cwd": ".", "argv": [sys.executable, "-c", zero_dep], "runner": "unittest", "test_sources": []},
            {"group": "api-compile", "cwd": checks.API, "argv": [sys.executable, "-c", after_api], "runner": None, "test_sources": []},
        ]}
        # Patch npm ci installer via CommandPool.start wrapper to run python scripts in place of npm ci.
        real_start = checks.CommandPool.start
        def intercept_start(pool_self, index, command, exec_argv, workspace, env, log, result):
            if command["group"] == "install":
                script = api_wait if command["cwd"] == checks.API else app_wait
                exec_argv = [sys.executable, "-c", script]
            return real_start(pool_self, index, command, exec_argv, workspace, env, log, result)
        output = self.parent / "dag-evidence"
        with patch.object(checks.subprocess, "check_output", return_value="a" * 40), \
             patch.object(checks.CommandPool, "start", intercept_start):
            status = checks.execute(self.root, output, contract, install=True, workers=4)
        self.assertEqual(status, 0)
        receipt = json.loads((output / "receipt.json").read_text())
        self.assertEqual(receipt["status"], "passed")
        self.assertEqual([r["group"] for r in receipt["results"]], ["install", "install", "runner-contract", "api-compile"])
        self.assertEqual(receipt["not_run"], [])

    def test_jest_cache_injected_and_deterministic_workspace_falls_back_when_busy(self):
        jest_cache = self.parent / "jest-cache"
        seen_argv = []
        body = "import sys; print('ARGV:' + '|'.join(sys.argv[1:])); print('Tests:       1 passed, 1 total')"
        contract = {"groups": ["native-e2e-app"], "commands": [
            {"group": "native-e2e-app", "cwd": ".", "argv": [sys.executable, "-c", body], "runner": "jest", "test_sources": []},
        ]}
        real_start = checks.CommandPool.start
        def capture_start(pool_self, index, command, exec_argv, workspace, env, log, result):
            seen_argv.append(list(exec_argv))
            return real_start(pool_self, index, command, exec_argv, workspace, env, log, result)
        output = self.parent / "jest-cache-evidence"
        with patch.object(checks.subprocess, "check_output", return_value="a" * 40), \
             patch.object(checks.CommandPool, "start", capture_start):
            status = checks.execute(self.root, output, contract, jest_cache=jest_cache)
        self.assertEqual(status, 0)
        self.assertEqual(seen_argv[0][-3:], ["--cache", "--cacheDirectory", str(jest_cache)])
        receipt = json.loads((output / "receipt.json").read_text())
        self.assertTrue(receipt["scratch_root"].endswith("/.lift-public-run"))
        self.assertTrue(receipt["scratch_removed"])
        # Concurrent stable_name falls back cleanly to a separate TemporaryDirectory.
        with checks.owned_workspace(self.root, False, stable_name=".lift-public-test-stable") as first:
            with checks.owned_workspace(self.root, False, stable_name=".lift-public-test-stable") as second:
                self.assertEqual(first.name, ".lift-public-test-stable")
                self.assertNotEqual(first, second)
                self.assertTrue(second.name.startswith(".lift-public-"))
            self.assertFalse(second.exists())
            self.assertTrue(first.exists())
        self.assertFalse(first.exists())
        # CLI rejects --jest-cache inside the repository root.
        inside = subprocess.run([sys.executable, "-B", str(ROOT / checks.HELPER), "--jest-cache", str(ROOT / "bad-cache")],
                                text=True, capture_output=True)
        self.assertNotEqual(inside.returncode, 0)
        self.assertIn("--jest-cache must be outside the source checkout", inside.stderr)

    def test_command_priority_schedules_critical_path_and_longest_first(self):
        contract = checks.selection(ROOT, [])
        installs = [{"group": "install", "cwd": d, "argv": ["npm", "ci"], "test_sources": []}
                    for d in (checks.API, checks.APP)]
        commands = installs + contract["commands"]
        deps = checks.command_dependencies(commands)

        def find(predicate):
            return next(i for i, cmd in enumerate(commands) if predicate(cmd))

        api_install = find(lambda c: c["group"] == "install" and c["cwd"] == checks.API)
        app_install = find(lambda c: c["group"] == "install" and c["cwd"] == checks.APP)
        api_compile = find(lambda c: c["group"] == "api-compile")
        typecheck = find(lambda c: c["group"] == "app-static" and c["argv"] == ["npm", "run", "typecheck"])
        lifecycle = find(lambda c: c["group"] == "lifecycle-runtime")
        jest_cmd = find(lambda c: c["group"] == "native-e2e-app" and c.get("runner") == "jest")
        plan_rev = find(lambda c: c["group"] == "plan-revision")
        runner_contract = find(lambda c: c["group"] == "runner-contract")
        ratchet_test = find(lambda c: c["group"] == "static-ratchet" and c["argv"][-1].endswith(".test.py"))
        ratchet_check = find(lambda c: c["group"] == "static-ratchet" and not c["argv"][-1].endswith(".test.py"))
        ios_e2e = find(lambda c: c["group"] == "simulator-portable" and c["argv"][-1].endswith("ios_e2e.test.py"))
        sim_driver = find(lambda c: c["group"] == "simulator-portable" and c["argv"][-1].endswith("ci-ios-simulator.test.py"))

        # Pure-Python groups start immediately without waiting for npm ci.
        for idx in (runner_contract, ratchet_test, ios_e2e, sim_driver):
            self.assertEqual(deps[idx], frozenset())
        self.assertEqual(deps[ratchet_check], frozenset({ratchet_test}))
        # Typecheck and Jest start once installs finish without waiting for api-compile.
        self.assertEqual(deps[typecheck], frozenset({api_install, app_install}))
        self.assertEqual(deps[jest_cmd], frozenset({app_install}))

        ordered = [api_install, app_install, api_compile, typecheck, lifecycle, jest_cmd, plan_rev,
                   runner_contract, ratchet_test, ios_e2e, sim_driver]
        priorities = [checks.command_priority(i, commands[i]) for i in ordered]
        self.assertEqual(priorities, sorted(priorities))


if __name__ == "__main__":
    unittest.main()
