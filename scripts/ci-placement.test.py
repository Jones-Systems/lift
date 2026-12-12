"""CI-placement contract: opt-in, trust and cancellation without native builds."""

import fnmatch
import json
from pathlib import Path
import re
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[1]
E2E = (ROOT / ".github/workflows/lift-ios-e2e.yml").read_text()
PUBLIC = (ROOT / ".github/workflows/public-checks.yml").read_text()
SIMULATOR = (ROOT / ".github/workflows/form-ios-simulator.yml").read_text()


class PlacementTests(unittest.TestCase):
    def test_trigger_and_source_contract(self):
        events = E2E.split("\non:\n", 1)[1].split("\npermissions:", 1)[0]
        self.assertIn("  workflow_dispatch:\n", events)
        self.assertRegex(events, r"  schedule:\n    - cron: '[^']+'")
        self.assertIn("types: [opened, synchronize, reopened, labeled]", events)
        self.assertNotIn("edited", events)
        self.assertEqual(re.findall(r"      - '([^']+)'", events), [
            "apps/form/**", "services/api/**", "packages/**",
            ".github/workflows/lift-ios-e2e.yml", "scripts/ci-placement.test.py",
        ])
        self.assertIn("  cancel-in-progress: true\n", E2E)
        self.assertIn("SOURCE_SHA: ${{ inputs.source_sha || github.event.pull_request.head.sha || github.sha }}", E2E)
        self.assertEqual(E2E.count("ref: ${{ env.SOURCE_SHA }}"), 2)
        self.assertEqual(E2E.count("persist-credentials: false"), 2)
        self.assertIn("permissions:\n  contents: read\n", E2E)
        self.assertIn("lift-pair/v1 head=${{ github.event.pull_request.head.sha || inputs.source_sha || github.sha }}", E2E)
        self.assertIn("name: Public app, API and portable checks", PUBLIC)
        self.assertIn("run: python3 -B scripts/ci-placement.test.py", PUBLIC)
        # App or simulator-driver changes run the simulator. API-only, website,
        # packages, prose and the independent breadth runner stay outside the
        # simulator's PR path filters (guarded by the runtime-import check below).
        simulator_events = SIMULATOR.split("\non:\n", 1)[1].split("\npermissions:", 1)[0]
        simulator_push = simulator_events.split("\n  push:\n", 1)[1].split("\n  pull_request:\n", 1)[0]
        simulator_pr = simulator_events.split("\n  pull_request:\n", 1)[1]
        patterns = re.findall(r"      - '([^']+)'", simulator_pr)
        self.assertEqual(patterns[0], "apps/form/**")
        # Matcher semantics: last match wins, single-segment `*` and `?` stay inside a segment, `**/` matches 0+ dirs.
        self.assertTrue(self._matches_github_paths("a/b/c.ts", ["a/**", "!a/b/**", "a/b/c.ts"]))
        self.assertTrue(self._matches_github_paths("a/b/c.ts", ["!a/b/**", "a/**"]))
        self.assertFalse(self._matches_github_paths("a/b/c.ts", ["a/**", "!a/b/**"]))
        self.assertFalse(self._matches_github_paths("a/sub/x.test.cjs", ["a/*.test.cjs"]))
        self.assertTrue(self._matches_github_paths("a/x.ts", ["a/?.ts"]))
        self.assertFalse(self._matches_github_paths("a/xy.ts", ["a/?.ts"]))
        self.assertFalse(self._matches_github_paths("a//.ts", ["a/?.ts"]))
        for source in ("apps/form/src/app.tsx", "apps/form/package-lock.json",
                       "apps/form/app.config.ts", "apps/form/scripts/ios_e2e.py",
                       "apps/form/scripts/ship-config.cjs", "apps/form/scripts/ci-ios-simulator.py",
                       ".gitattributes", ".github/workflows/form-ios-simulator.yml",
                       "scripts/native-impact.py", "scripts/native-impact.test.py"):
            with self.subTest(source=source):
                self.assertTrue(self._matches_github_paths(source, patterns), source)
        for source in ("services/api/src/server.ts", "packages/example/index.ts",
                       "apps/form-website/tests/member-ecosystem-connections.test.mjs",
                       "apps/form-website/tests/member-ecosystem-inventory.test.mjs",
                       "apps/form-website/src/member-page.mjs",
                       "apps/example/src/app.tsx", "services/example/src/server.ts",
                       "README.md", "BUILD.md", "AGENTS.md", "TEST-PLACEMENT.md",
                       "scripts/run-public-breadth.py", ".github/workflows/public-breadth.yml",
                       "scripts/ci-placement.test.py",
                       "apps/form/tests/renderer/setup.ts", "apps/form/tests/top-level.test.ts",
                       "apps/form/jest.config.cjs",
                       "apps/form/src/__tests__/top-level.test.cjs",
                       "apps/form/src/native/__tests__/healthKit.test.cjs",
                       "apps/form/src/tests/top-level.test.cjs",
                       "apps/form/src/voice-coaching/standard/tests/wire-codec.test.cjs",
                       "apps/form/scripts/ship-config.test.cjs",
                       "apps/form/scripts/ci-ios-simulator.test.py",
                       "apps/form/scripts/ios_e2e.test.py",
                       "apps/form/e2e/journeys.json",
                       "apps/form/e2e/maestro/helpers/revoke-sessions.js",
                       "apps/form/README.md",
                       "apps/form/modules/form-speech/README.md",
                       "apps/form/src/features/shared/FOUNDATION.md"):
            with self.subTest(excluded=source):
                self.assertFalse(self._matches_github_paths(source, patterns), source)
        self.assertIn("    branches: [build/lift]\n", simulator_push)
        push_patterns = re.findall(r"      - '([^']+)'", simulator_push)
        for source in ("apps/form/package-lock.json", "apps/form/app.json", "apps/form/app.config.ts",
                       "apps/form/modules/FormHealth/index.ts", "apps/form/scripts/ci-ios-simulator.py",
                       ".github/workflows/form-ios-simulator.yml"):
            with self.subTest(push_source=source):
                self.assertTrue(self._matches_github_paths(source, push_patterns), source)
        for source in ("apps/form/src/app.tsx", "apps/form/modules/form-speech/README.md",
                       "apps/form/modules/README.md", "services/api/src/server.ts", "README.md"):
            with self.subTest(push_excluded=source):
                self.assertFalse(self._matches_github_paths(source, push_patterns), source)

    def test_public_and_simulator_pr_metadata_edits_do_not_queue_work(self):
        for workflow in (PUBLIC, SIMULATOR):
            pr = workflow.split("\non:\n", 1)[1].split("\npermissions:", 1)[0]
            types = re.search(r"^  pull_request:\s*\n    types: \[(.+)\]$", pr, re.MULTILINE)
            self.assertIsNotNone(types)
            self.assertEqual(types[1].split(", "), ["opened", "synchronize", "reopened"])
        public_events = PUBLIC.split("\non:\n", 1)[1].split("\npermissions:", 1)[0]
        self.assertIn("  push:\n    branches: [build/lift]\n", public_events)
        self.assertIn("github.event_name == 'push'", PUBLIC)

    def test_public_boundary_runs_immediately_after_source_verification(self):
        steps = PUBLIC.split("\n      - ")
        identity = next(i for i, step in enumerate(steps) if 'test "$(git rev-parse HEAD)" = "$SOURCE_SHA"' in step)
        boundary = steps[identity + 1]
        self.assertEqual(boundary.splitlines()[1:], [
            "        run: |",
            "          python3 -B scripts/public-boundary.py",
            "          python3 -B scripts/public-boundary.test.py",
        ])
        self.assertTrue(any("python3 -B scripts/run-public-checks.py" in step for step in steps[identity + 2:]))

    def test_qualifying_runs_share_group_and_ignored_events_cannot_cancel_them(self):
        guard = re.search(r"^    if: (.+)$", E2E, re.MULTILINE).group(1)
        group = re.search(r"^  group: lift-ios-e2e-\$\{\{ (.+) \}\}$", E2E, re.MULTILINE).group(1)
        cases = []
        for event, action, labels, added, trusted, allowed in [
            ("pull_request", "opened", [], "", True, False),
            ("pull_request", "synchronize", [], "", True, False),
            ("pull_request", "opened", ["native-e2e"], "", True, True),
            ("pull_request", "reopened", ["native-e2e"], "", True, True),
            ("pull_request", "synchronize", ["native-e2e"], "", True, True),
            ("pull_request", "labeled", ["native-e2e"], "native-e2e", True, True),
            ("pull_request", "labeled", ["native-e2e", "docs"], "docs", True, False),
            ("pull_request", "labeled", ["docs"], "docs", True, False),
            ("pull_request", "synchronize", ["native-e2e"], "", False, False),
            ("pull_request", "labeled", ["native-e2e"], "native-e2e", False, False),
            ("schedule", "", [], "", True, True),
            ("workflow_dispatch", "", [], "", True, True),
        ]:
            for run_id in ("9001", "9002"):
                pr = {"number": 42, "head": {"repo": {"full_name": "owner/lift" if trusted else "fork/lift"}},
                      "labels": [{"name": label} for label in labels]}
                github = {"event_name": event, "repository": "owner/lift", "ref": "refs/heads/build/lift",
                          "run_id": run_id, "event": {"action": action, "label": {"name": added},
                                                    "pull_request": pr if event == "pull_request" else {}}}
                expected_group = (42 if event == "pull_request" else github["ref"]) if allowed else f"ignored-{run_id}"
                cases.append({"github": github, "allowed": allowed, "group": expected_group})
        # For these fixture values, JS models the operators; translate the Actions array projection.
        script = r"""
const fs = require('node:fs');
const vm = require('node:vm');
const {guard, group, cases} = JSON.parse(fs.readFileSync(0, 'utf8'));
const project = expression => expression.replaceAll(
  'github.event.pull_request.labels.*.name', 'github.event.pull_request.labels.map(label => label.name)');
const results = cases.map(({github}) => {
  const context = {github, contains: (values, item) => values.includes(item),
    format: (template, value) => template.replace('{0}', String(value))};
  return [vm.runInNewContext(project(guard), context), vm.runInNewContext(project(group), context)];
});
process.stdout.write(JSON.stringify(results));
"""
        result = subprocess.run(["node", "-e", script], input=json.dumps({"guard": guard, "group": group, "cases": cases}),
                                text=True, capture_output=True, check=True, timeout=10)
        for case, actual in zip(cases, json.loads(result.stdout), strict=True):
            with self.subTest(event=case["github"]):
                self.assertEqual(actual, [case["allowed"], case["group"]])

    def test_form_runtime_imports_stay_within_simulator_pr_paths(self):
        import importlib.util
        import posixpath

        spec = importlib.util.spec_from_file_location("native_impact_guard", ROOT / "scripts/native-impact.py")
        impact = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(impact)

        simulator_events = SIMULATOR.split("\non:\n", 1)[1].split("\npermissions:", 1)[0]
        simulator_pr = simulator_events.split("\n  pull_request:\n", 1)[1]
        patterns = re.findall(r"      - '([^']+)'", simulator_pr)

        exts = (".ts", ".tsx", ".js", ".jsx", ".cjs", ".mjs")

        def resolve_import_targets(target):
            candidates = [target]
            if not target.endswith(exts):
                candidates.extend(f"{target}{ext}" for ext in exts)
                candidates.extend(f"{target}/index{ext}" for ext in exts)
            for candidate in candidates:
                if (ROOT / candidate).is_file():
                    return [candidate]
            if target.endswith((".js", ".jsx", ".mjs", ".cjs")):
                stem = target.rsplit(".", 1)[0]
                for ext in (".ts", ".tsx", ".mts", ".cts"):
                    if (ROOT / f"{stem}{ext}").is_file():
                        return [f"{stem}{ext}"]
            return candidates

        def escaped_runtime_imports(rel_path, text):
            hits = []
            for module_spec in impact.runtime_relative_imports(text):
                target = posixpath.normpath(posixpath.join(posixpath.dirname(rel_path), module_spec))
                failing = [candidate for candidate in resolve_import_targets(target)
                           if not self._matches_github_paths(candidate, patterns)]
                if failing:
                    hits.append(f"{rel_path} -> {failing[0]} ({module_spec})")
            return hits

        # Self-check: the guard must reject escaping or excluded runtime imports and allow type-only or covered imports.
        for snippet in (
            "import { x } from '../../../services/api/index';",
            "import x from '../../../packages/shared/index';",
            "export * from '../../form-website/src/page';",
            "export { x } from '../../../services/api/index';",
            "const x = require('../../../services/api/index');",
            "const x = import('../../../services/api/index');",
            "import '../../../services/api/side-effect';",
            "import { type A, B } from '../../../services/api/index';",
            "import { setup } from '../tests/renderer/setup';",
            "import { helper } from './__tests__/helper';",
            "const cfg = require('../scripts/ship-config.test.cjs');",
            "const cfg = require('../scripts/ship-config.test');",
            "const revoke = require('../e2e/maestro/helpers/revoke-sessions.js');",
            "import './tests';",
        ):
            with self.subTest(rejects=snippet):
                self.assertTrue(escaped_runtime_imports("apps/form/src/sample.ts", snippet))
        for rel_path, snippet in (
            ("apps/form/src/sample.ts", "import type { A } from '../../../services/api/index';"),
            ("apps/form/src/sample.ts", "import type {\n  A,\n  B,\n} from '../../../services/api/index';"),
            ("apps/form/src/sample.ts", "export type { A } from '../../../services/api/index';"),
            ("apps/form/src/sample.ts", "import { type A, type B } from '../../../services/api/index';"),
            ("apps/form/src/sample.ts", "import { x } from '../local/module';"),
            ("apps/form/app.config.ts", "const { resolveConfig } = require('./scripts/ship-config.cjs');"),
        ):
            with self.subTest(allows=(rel_path, snippet)):
                self.assertEqual(escaped_runtime_imports(rel_path, snippet), [])

        violations = []
        app_root = ROOT / "apps/form"
        for path in sorted(app_root.rglob("*")):
            if not path.is_file() or path.suffix not in exts:
                continue
            rel_parts = path.relative_to(app_root).parts
            if any(part in ("node_modules", "dist", "Pods") for part in rel_parts):
                continue
            rel = path.relative_to(ROOT).as_posix()
            if not self._matches_github_paths(rel, patterns):
                continue
            violations.extend(escaped_runtime_imports(rel, path.read_text(encoding="utf-8", errors="replace")))
        self.assertEqual(
            violations,
            [],
            "Runtime imports from included apps/form sources must stay covered by form-ios-simulator.yml pull_request.paths:\n"
            + "\n".join(violations),
        )

    @staticmethod
    def _matches_github_paths(path, patterns):
        """Ordered GitHub Actions `paths:` matcher supporting **/, /**, **, *, ?, and ! negation."""
        def glob_to_regex(pattern):
            i, n = 0, len(pattern)
            out = ["^"]
            while i < n:
                if pattern[i:i + 3] == "**/":
                    out.append("(?:.*/)?")
                    i += 3
                elif pattern[i:i + 3] == "/**":
                    if i + 3 < n and pattern[i + 3] == "/":
                        out.append("/(?:.*/)?")
                        i += 4
                    else:
                        out.append("/.*")
                        i += 3
                elif pattern[i:i + 2] == "**":
                    out.append(".*")
                    i += 2
                elif pattern[i] == "*":
                    out.append("[^/]*")
                    i += 1
                elif pattern[i] == "?":
                    out.append("[^/]")
                    i += 1
                else:
                    out.append(re.escape(pattern[i]))
                    i += 1
            out.append("$")
            return re.compile("".join(out))

        matched = False
        for raw in patterns:
            negated = raw.startswith("!")
            pat = raw[1:] if negated else raw
            if glob_to_regex(pat).match(path):
                matched = not negated
        return matched


class E2EWorkflowCacheContractTests(unittest.TestCase):
    def step_shell(self, name):
        step = E2E.split(f"      - name: {name}\n", 1)[1].split("\n      - ", 1)[0]
        return "\n".join(line[10:] for line in step.split("\n        run: |\n", 1)[1].splitlines())

    def test_e2e_shares_v5_simulator_caches_strictly_readonly_with_zero_cache_writes(self):
        import importlib.util

        spec = importlib.util.spec_from_file_location("ios_e2e", ROOT / "apps/form/scripts/ios_e2e.py")
        e2e = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(e2e)

        # E2E accepts arbitrary source_sha and must NEVER write to shared caches.
        self.assertIn("    cache-mode: read\n", E2E)
        self.assertNotIn("uses: actions/cache@", E2E)
        self.assertNotIn("uses: actions/cache/save@", E2E)
        self.assertEqual(E2E.count("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9"), 5)
        keys = [k for k in re.findall(r"^          key: (?:&[a-z_]+ )?(.+)$", E2E, re.M) if not k.startswith("*")]
        expected_maestro_key = f"lift-maestro-v1-{e2e.MAESTRO_VERSION}-{e2e.MAESTRO_SHA256[:16]}"
        self.assertEqual(keys, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-xcas-v5-${{ steps.cache_keys.outputs.toolchain }}-"
            "${{ steps.cache_keys.outputs.driver }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-pods-v1-${{ steps.cache_keys.outputs.prebuilt_pods }}",
            "lift-ios-simimg-v2-${{ steps.cache_keys.outputs.sim_image }}",
            expected_maestro_key,
        ])
        for key in keys:
            self.assertIn(key, SIMULATOR)
        for path in ("~/.lift-ios-cache/react-native", "~/.lift-ios-cache/expo-modules-jsi",
                     "~/.lift-ios-cache/metro-cache", "~/.lift-ios-cache/prebuilt-pods",
                     "~/.lift-ios-cache/sim-image", "~/.lift-maestro-cache"):
            self.assertIn(path, E2E)
            self.assertIn(path, SIMULATOR)
        self.assertNotIn("cocoapods-repos", E2E)
        self.assertNotIn("cocoapods-repos", SIMULATOR)
        self.assertNotIn("--save-sim-image", E2E)
        # Only downloads and compiler CAS use prefix restore-keys; prebuilt-pods, sim-image and Maestro are exact-key.
        self.assertEqual(
            re.findall(r"^            (lift-ios-[^\n]+)$", E2E, re.M),
            ["lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-",
             "lift-ios-xcas-v5-${{ steps.cache_keys.outputs.toolchain }}-"],
        )
        self.assertEqual(E2E.count("restore-keys:"), 2)
        # Trusted build/lift seed job in form-ios-simulator.yml owns Maestro cache publication.
        maestro_save = next(
            step for step in SIMULATOR.split("\n      - ")
            if "actions/cache/save@" in step and "key: *maestro_cache_key" in step
        )
        self.assertIn("path: *maestro_cache_path", maestro_save)
        self.assertIn("github.job == 'seed'", maestro_save)

    def test_e2e_cache_key_inputs_match_simulator_toolchain_hash(self):
        import os

        script = """
          xcodebuild() { printf 'Xcode 27.0\\nBuild version 27A266a\\n'; }
          xcrun() { echo 27.0; }
          node() { echo v24.22.3; }
          pod() { echo 1.17.0; }
        """ + self.step_shell("Cache key inputs")
        sim_step = SIMULATOR.split("      - name: Cache key inputs\n", 1)[1].split("\n      - ", 1)[0]
        sim_script = """
          xcodebuild() { printf 'Xcode 27.0\\nBuild version 27A266a\\n'; }
          xcrun() { echo 27.0; }
          node() { echo v24.22.3; }
          pod() { echo 1.17.0; }
        """ + "\n".join(line[10:] for line in sim_step.split("\n        run: |\n", 1)[1].splitlines())
        env = {"PATH": os.environ["PATH"], "GITHUB_OUTPUT": "/dev/stdout", "ImageOS": "macos27",
               "ImageVersion": "20261123.0387.2", "LOCK": "1" * 64, "DRIVER": "2" * 64, "API_LOCK": "3" * 64,
               "APP_JSON": "4" * 64, "APP_CONFIG": "5" * 64, "MODULES_NATIVE": "6" * 64,
               "SIM_DRIVER": str(ROOT / "apps/form/scripts/ci-ios-simulator.py")}
        output = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script], env=env, text=True)
        sim_output = subprocess.check_output(["bash", "-eo", "pipefail", "-c", sim_script], env=env, text=True)
        e2e_map = dict(line.split("=", 1) for line in output.splitlines())
        sim_map = dict(line.split("=", 1) for line in sim_output.splitlines())
        self.assertEqual(e2e_map["toolchain"], "17eb4e8b71489787")
        self.assertEqual(e2e_map["lock"], env["LOCK"])
        self.assertEqual(e2e_map["driver"], env["DRIVER"])
        self.assertEqual(e2e_map["api_lock"], env["API_LOCK"])
        self.assertRegex(e2e_map["prebuilt_pods"], r"^[0-9a-f]{16}$")
        self.assertEqual(e2e_map["prebuilt_pods"], sim_map["prebuilt_pods"])
        self.assertRegex(e2e_map["sim_image"], r"^[0-9a-f]{16}$")
        self.assertEqual(e2e_map["sim_image"], sim_map["sim_image"])
        for field in ("LOCK", "DRIVER", "API_LOCK", "APP_JSON", "APP_CONFIG", "MODULES_NATIVE", "ImageOS", "ImageVersion"):
            empty = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                            env={**env, field: ""}, text=True)
            self.assertEqual(empty, "", field)

    def test_e2e_build_step_guards_partial_restores_and_passes_jobs_2(self):
        import tempfile

        script = """python3() { printf '%s\\n' "MAESTRO_DIR=${LIFT_MAESTRO_CACHE_DIR:-}" "$@"; }\n""" + self.step_shell("Build once and run native journeys")
        with tempfile.TemporaryDirectory(prefix="e2e-wf-", dir=Path(__file__).parent) as folder:
            root = Path(folder) / ".lift-ios-cache"
            maestro_root = Path(folder) / ".lift-maestro-cache"
            env = {"HOME": folder, "GITHUB_WORKSPACE": folder, "SOURCE_SHA": "a" * 40,
                   "TOOLCHAIN": "known", "SIM_IMAGE_KEY": "0123456789abcdef",
                   "GITHUB_OUTPUT": "/dev/null"}

            def check(cache_enabled, maestro_enabled, sim_enabled=True, **changes):
                lines = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                env={**env, **changes}, text=True).splitlines()
                expected_maestro = f"MAESTRO_DIR={maestro_root}" if maestro_enabled else "MAESTRO_DIR="
                expected_cmd = ["tooling/apps/form/scripts/ci-ios-simulator.py", "--mode", "e2e",
                                "--source", "source", "--output", "evidence", "--scratch-parent", folder,
                                "--sha", env["SOURCE_SHA"], "--jobs", "2"]
                if cache_enabled:
                    expected_cmd.extend(["--cache-root", str(root)])
                if sim_enabled:
                    expected_cmd.extend(["--sim-image-cache", str(root / "sim-image")])
                self.assertEqual(lines, [expected_maestro, *expected_cmd])

            # Read-only Maestro consumer only exports LIFT_MAESTRO_CACHE_DIR on a verified hit.
            check(True, False, True)
            check(False, False, True, TOOLCHAIN="")
            check(True, False, False, SIM_IMAGE_KEY="")
            (root / "xcode-cas").mkdir(parents=True)
            check(False, False, True, COMPILER_MATCHED="")
            check(False, False, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev")
            (root / "metro-cache").mkdir()
            check(True, False, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev")
            (root / "prebuilt-pods").mkdir()
            check(False, False, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev", PREBUILT_PODS_MATCHED="")
            check(False, False, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef")
            (root / "expo-modules-jsi").mkdir()
            check(True, False, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef")
            (root / "sim-image").mkdir()
            check(True, False, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef", SIM_IMAGE_MATCHED="")
            check(True, False, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef")
            maestro_root.mkdir()
            check(True, False, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef", MAESTRO_MATCHED="")
            check(True, True, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef",
                  MAESTRO_MATCHED="lift-maestro-v1-2.11.0-5384593cb4e7a106")
            for name in ("npm", "cocoapods", "react-native", "expo-template"):
                (root / name).mkdir()
            check(True, True, True, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  DOWNLOAD_MATCHED="lift-ios-deps-v3-known-prev",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef",
                  MAESTRO_MATCHED="lift-maestro-v1-2.11.0-5384593cb4e7a106")


class PublicWorkflowCacheAndTmpfsContractTests(unittest.TestCase):
    def test_public_checks_and_breadth_use_distinct_jest_cache_prefixes_and_guarded_tmpfs(self):
        breadth = (ROOT / ".github/workflows/public-breadth.yml").read_text()
        self.assertIn("key: jest-checks-v1-${{ runner.os }}-node24-", PUBLIC)
        self.assertIn("jest-checks-v1-${{ runner.os }}-node24-\n", PUBLIC)
        self.assertNotIn("key: jest-v1-", PUBLIC)
        self.assertIn("key: jest-breadth-v1-${{ runner.os }}-node24-", breadth)
        self.assertIn("jest-breadth-v1-${{ runner.os }}-node24-\n", breadth)
        self.assertNotIn("key: jest-v1-", breadth)
        for name, workflow in (("public-checks", PUBLIC), ("public-breadth", breadth)):
            with self.subTest(workflow=name):
                self.assertIn("trap cleanup EXIT", workflow)
                self.assertIn('avail_kb=$(df -Pk /dev/shm | awk \'NR==2 {print $4}\')', workflow)
                self.assertIn('ci_tmp="/dev/shm/lift-ci-tmp-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"', workflow)
                self.assertIn('export TMPDIR="$ci_tmp"', workflow)
                self.assertIn("sudo -n mount -t tmpfs", workflow)


if __name__ == "__main__":
    unittest.main()
