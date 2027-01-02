"""CI-placement contract: opt-in, trust and cancellation without native builds."""

import fnmatch
import importlib.util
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
        checkouts = [step for step in E2E.split("\n      - ") if step.startswith("uses: actions/checkout@")]
        self.assertEqual(len(checkouts), 2)
        self.assertIn("path: tooling", checkouts[1])
        self.assertIn("persist-credentials: false", checkouts[1])
        self.assertIn("tooling/scripts/native-impact.py --source source --tooling tooling --e2e", E2E)
        self.assertIn("ref: ${{ env.SOURCE_SHA }}", checkouts[0])
        self.assertIn("path: source", checkouts[0])
        self.assertIn("persist-credentials: false", checkouts[0])
        self.assertIn("permissions:\n  contents: read\n", E2E)
        self.assertIn("lift-pair/v1 head=${{ github.event.pull_request.head.sha || inputs.source_sha || github.sha }}", E2E)
        self.assertIn("name: Public app, API and portable checks", PUBLIC)
        self.assertIn("run: python3 -B scripts/ci-placement.test.py", PUBLIC)
        # The exact step, so it cannot gain a condition or be allowed to fail.
        self.assertIn("\n      - name: Check test placement contract\n"
                      "        run: python3 -B scripts/run-public-breadth.test.py\n      - ", PUBLIC)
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
        for source in ("apps/form/package.json", "apps/form/package-lock.json", "apps/form/app.json",
                       "apps/form/app.config.ts", "apps/form/scripts/ship-config.cjs", "scripts/native-impact.py",
                       "apps/form/app.config.js", "apps/form/babel.config.cjs", "apps/form/metro.config.js",
                       "apps/form/.babelrc", "apps/form/.babelrc.cjs", "apps/form/tsconfig.json",
                       "apps/form/app.config.cjs", "apps/form/app.config.mjs", "apps/form/plugins/config.js",
                       "apps/form/plugins/nested/plugin.ts", "apps/form/plugins/nested/descriptor.json",
                       "apps/form/scripts/ios_e2e.py",
                       "apps/form/modules/FormHealth/index.ts", "apps/form/scripts/ci-ios-simulator.py",
                       ".github/workflows/form-ios-simulator.yml"):
            with self.subTest(push_source=source):
                self.assertTrue(self._matches_github_paths(source, push_patterns), source)
        for source in ("apps/form/src/app.tsx", "apps/form/modules/form-speech/README.md",
                       "apps/form/modules/README.md", "apps/form/plugins/README.md", "services/api/src/server.ts", "README.md",
                       "services/api/package-lock.json"):
            with self.subTest(push_excluded=source):
                self.assertFalse(self._matches_github_paths(source, push_patterns), source)

    def test_retired_shared_test_list_is_refused_with_its_replacement(self):
        # Runs here, in the required job, so a pull request that still edits the old list is told where its entry goes.
        spec = importlib.util.spec_from_file_location("breadth", ROOT / "scripts/run-public-breadth.py")
        breadth = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(breadth)
        try:
            breadth.refuse_retired_manifest(ROOT)
        except ValueError as error:
            self.fail(str(error))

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
        allowed_dynamic_imports = {
            ("apps/form/scripts/ship-config.cjs", "require(storeConfigPath)"),
            (
                "apps/form/scripts/capture-native-frames.cjs",
                "require(require.resolve('ws', { paths: [path.resolve(__dirname, '..')] }))",
            ),
        }
        path_bearing_keys = {
            "icon", "splash", "image", "backgroundImage", "foregroundImage", "monochromeImage",
            "favicon", "googleServicesFile", "entitlements", "fonts", "assets",
            "sounds", "sound", "assetBundlePatterns",
        }
        static_str_re = re.compile(r"^(?:'(?:\\.|[^'\\\n])*'|\"(?:\\.|[^\"\\\n])*\")$")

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

        def is_covered_path(raw_path, base_dir, *, is_dir=False, allow_glob=False, resolve_code=False):
            if not isinstance(raw_path, str) or not raw_path:
                return False, str(raw_path)
            if raw_path.startswith("/") or raw_path.startswith("~"):
                return False, raw_path
            concrete = raw_path.replace("*", "__probe__") if allow_glob else raw_path
            target = posixpath.normpath(posixpath.join(base_dir, concrete))
            if target == ".." or target.startswith("../") or target.startswith("/"):
                return False, target
            if resolve_code:
                failing = [c for c in resolve_import_targets(target)
                           if not self._matches_github_paths(c, patterns)]
                return (not failing), (failing[0] if failing else target)
            if is_dir:
                probe = "__probe__.ts" if target == "." else posixpath.join(target, "__probe__.ts")
                return self._matches_github_paths(probe, patterns), target
            if target == base_dir and allow_glob:
                probe = posixpath.join(target, "__probe__")
                return self._matches_github_paths(probe, patterns), target
            return self._matches_github_paths(target, patterns), target

        def escaped_runtime_imports(rel_path, text):
            hits = []
            for module_spec in impact.runtime_relative_imports(text):
                target = posixpath.normpath(posixpath.join(posixpath.dirname(rel_path), module_spec))
                failing = [candidate for candidate in resolve_import_targets(target)
                           if not self._matches_github_paths(candidate, patterns)]
                if failing:
                    hits.append(f"{rel_path} -> {failing[0]} ({module_spec})")
            return hits

        def dynamic_runtime_imports(rel_path, text):
            hits = []
            n = len(text)
            i = 0
            prev_non_ws = ""
            prev_word = ""

            def skip_quoted(pos, quote):
                pos += 1
                while pos < n:
                    ch = text[pos]
                    if ch == "\\" and pos + 1 < n:
                        pos += 2
                        continue
                    if ch == quote:
                        return pos + 1
                    pos += 1
                return n

            def read_balanced_call(open_paren):
                pos = open_paren + 1
                depth = 1
                while pos < n and depth > 0:
                    ch = text[pos]
                    if ch in ("'", '"'):
                        pos = skip_quoted(pos, ch)
                    elif ch == "`":
                        pos += 1
                        while pos < n:
                            c = text[pos]
                            if c == "\\" and pos + 1 < n:
                                pos += 2
                            elif c == "`":
                                pos += 1
                                break
                            else:
                                pos += 1
                    elif ch == "/" and pos + 1 < n and text[pos + 1] == "/":
                        pos += 2
                        while pos < n and text[pos] != "\n":
                            pos += 1
                    elif ch == "/" and pos + 1 < n and text[pos + 1] == "*":
                        pos += 2
                        while pos + 1 < n and not (text[pos] == "*" and text[pos + 1] == "/"):
                            pos += 1
                        pos = min(n, pos + 2)
                    elif ch == "(":
                        depth += 1
                        pos += 1
                    elif ch == ")":
                        depth -= 1
                        pos += 1
                    else:
                        pos += 1
                return text[open_paren + 1:pos - 1], pos

            def scan_range(start, end):
                nonlocal prev_non_ws, prev_word
                pos = start
                while pos < end:
                    ch = text[pos]
                    if ch in (" ", "\t", "\r", "\n"):
                        pos += 1
                    elif ch == "/" and pos + 1 < end and text[pos + 1] == "/":
                        pos += 2
                        while pos < end and text[pos] != "\n":
                            pos += 1
                    elif ch == "/" and pos + 1 < end and text[pos + 1] == "*":
                        pos += 2
                        while pos + 1 < end and not (text[pos] == "*" and text[pos + 1] == "/"):
                            pos += 1
                        pos = min(end, pos + 2)
                    elif ch in ("'", '"'):
                        pos = skip_quoted(pos, ch)
                        prev_non_ws = ch
                        prev_word = ""
                    elif ch == "`":
                        pos += 1
                        while pos < end:
                            c = text[pos]
                            if c == "\\" and pos + 1 < end:
                                pos += 2
                            elif c == "$" and pos + 1 < end and text[pos + 1] == "{":
                                expr_start = pos + 2
                                brace = 1
                                scan_pos = expr_start
                                while scan_pos < end and brace > 0:
                                    ec = text[scan_pos]
                                    if ec in ("'", '"'):
                                        scan_pos = skip_quoted(scan_pos, ec)
                                    elif ec == "{":
                                        brace += 1
                                        scan_pos += 1
                                    elif ec == "}":
                                        brace -= 1
                                        scan_pos += 1
                                    else:
                                        scan_pos += 1
                                saved_prev, saved_word = prev_non_ws, prev_word
                                prev_non_ws, prev_word = "", ""
                                scan_range(expr_start, max(expr_start, scan_pos - 1))
                                prev_non_ws, prev_word = saved_prev, saved_word
                                pos = scan_pos
                            elif c == "`":
                                pos += 1
                                break
                            else:
                                pos += 1
                        prev_non_ws = "`"
                        prev_word = ""
                    elif ch.isalpha() or ch in ("_", "$"):
                        word_start = pos
                        pos += 1
                        while pos < end and (text[pos].isalnum() or text[pos] in ("_", "$")):
                            pos += 1
                        word = text[word_start:pos]
                        if word in ("require", "import") and prev_non_ws != "." and prev_word != "function":
                            look = pos
                            while look < end and text[look] in (" ", "\t", "\r", "\n"):
                                look += 1
                            if look < end and text[look] == "(":
                                inner, after_call = read_balanced_call(look)
                                arg = impact.strip_js_comments(inner).strip()
                                if not static_str_re.fullmatch(arg):
                                    normalized = re.sub(r"\s+", " ", f"{word}({arg})")
                                    if (rel_path, normalized) not in allowed_dynamic_imports:
                                        hits.append(f"{rel_path} -> dynamic {normalized}")
                                pos = after_call
                                prev_non_ws = ")"
                                prev_word = ""
                                continue
                        prev_non_ws = word[-1]
                        prev_word = word
                    else:
                        prev_non_ws = ch
                        prev_word = ""
                        pos += 1

            scan_range(i, n)
            return hits

        def escaped_package_dependencies(pkg_rel_path, text):
            hits = []
            try:
                manifest = json.loads(text)
            except json.JSONDecodeError as exc:
                return [f"{pkg_rel_path} -> invalid JSON ({exc.msg})"]
            if not isinstance(manifest, dict):
                return [f"{pkg_rel_path} -> manifest must be a JSON object"]
            if "workspaces" in manifest:
                hits.append(f"{pkg_rel_path} -> workspaces field is not allowed")
            base_dir = posixpath.dirname(pkg_rel_path)

            def inspect_specs(group_name, mapping):
                if not isinstance(mapping, dict):
                    return
                for dep, spec_val in mapping.items():
                    if isinstance(spec_val, dict):
                        inspect_specs(f"{group_name}.{dep}", spec_val)
                        continue
                    if not isinstance(spec_val, str):
                        continue
                    spec_str = spec_val.strip()
                    if spec_str.startswith(("workspace:", "portal:")):
                        hits.append(f"{pkg_rel_path} -> {group_name}.{dep} ({spec_str})")
                        continue
                    raw_path = None
                    if spec_str.startswith("file:"):
                        raw_path = spec_str[len("file:"):]
                    elif spec_str.startswith("link:"):
                        raw_path = spec_str[len("link:"):]
                    elif spec_str.startswith(("./", "../", "/")) or spec_str in (".", ".."):
                        raw_path = spec_str
                    if raw_path is not None:
                        ok_dir, target = is_covered_path(raw_path, base_dir, is_dir=True)
                        ok_file, _ = is_covered_path(raw_path, base_dir, is_dir=False)
                        if not (ok_dir or (raw_path.endswith((".tgz", ".tar.gz")) and ok_file)):
                            hits.append(f"{pkg_rel_path} -> {group_name}.{dep} -> {target} ({spec_str})")

            for group in ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies", "overrides"):
                inspect_specs(group, manifest.get(group))
            return hits

        def escaped_tsconfig_aliases(tsconfig_rel_path, text):
            hits = []
            cleaned = re.sub(r",(\s*[}\]])", r"\1", impact.strip_js_comments(text))
            try:
                data = json.loads(cleaned)
            except json.JSONDecodeError as exc:
                return [f"{tsconfig_rel_path} -> invalid JSONC ({exc.msg})"]
            if not isinstance(data, dict):
                return [f"{tsconfig_rel_path} -> tsconfig must be a JSON object"]
            cfg_dir = posixpath.dirname(tsconfig_rel_path)
            extends = data.get("extends")
            ext_entries = [extends] if isinstance(extends, str) else (extends if isinstance(extends, list) else [])
            for ext_entry in ext_entries:
                if isinstance(ext_entry, str) and (ext_entry.startswith(("./", "../", "/")) or ext_entry in (".", "..")):
                    ok, target = is_covered_path(ext_entry, cfg_dir, is_dir=False)
                    if not ok:
                        hits.append(f"{tsconfig_rel_path} -> extends {target} ({ext_entry})")
            compiler_options = data.get("compilerOptions") or {}
            if not isinstance(compiler_options, dict):
                return [f"{tsconfig_rel_path} -> compilerOptions must be an object"]
            anchor = cfg_dir
            base_url = compiler_options.get("baseUrl")
            if base_url is not None:
                ok, anchor_target = is_covered_path(base_url, cfg_dir, is_dir=True)
                if not ok:
                    hits.append(f"{tsconfig_rel_path} -> baseUrl {anchor_target} ({base_url})")
                else:
                    anchor = anchor_target
            ts_paths = compiler_options.get("paths")
            if ts_paths is not None:
                if not isinstance(ts_paths, dict):
                    hits.append(f"{tsconfig_rel_path} -> compilerOptions.paths must be an object")
                else:
                    for alias, targets in ts_paths.items():
                        if not isinstance(targets, list) or not all(isinstance(t, str) for t in targets):
                            hits.append(f"{tsconfig_rel_path} -> paths[{alias!r}] must be a string array")
                            continue
                        for raw_target in targets:
                            ok, resolved = is_covered_path(raw_target, anchor, allow_glob=True, resolve_code=True)
                            if not ok:
                                hits.append(f"{tsconfig_rel_path} -> paths[{alias!r}] -> {resolved} ({raw_target})")
            return hits

        def escaped_babel_aliases(babel_rel_path, text):
            hits = []
            cfg_dir = posixpath.dirname(babel_rel_path)

            def check_alias_target(label, raw_target, roots):
                if not isinstance(raw_target, str):
                    hits.append(f"{babel_rel_path} -> {label} non-string target")
                    return
                if raw_target.startswith(("./", "../", "/")) or raw_target in (".", ".."):
                    ok, resolved = is_covered_path(raw_target, cfg_dir, allow_glob=True, resolve_code=True)
                    if not ok:
                        hits.append(f"{babel_rel_path} -> {label} -> {resolved} ({raw_target})")
                    return
                for root_dir in roots:
                    candidate = posixpath.normpath(posixpath.join(root_dir, raw_target))
                    if (ROOT / candidate).exists() or (ROOT / f"{candidate}.ts").exists() or (ROOT / f"{candidate}.js").exists():
                        ok, resolved = is_covered_path(raw_target, root_dir, allow_glob=True, resolve_code=True)
                        if not ok:
                            hits.append(f"{babel_rel_path} -> {label} -> {resolved} ({raw_target})")

            if babel_rel_path.endswith(".json") or posixpath.basename(babel_rel_path) == ".babelrc":
                try:
                    data = json.loads(impact.strip_js_comments(text))
                except json.JSONDecodeError as exc:
                    return [f"{babel_rel_path} -> invalid JSON ({exc.msg})"]
                plugin_lists = []
                if isinstance(data, dict):
                    if isinstance(data.get("plugins"), list):
                        plugin_lists.append(data["plugins"])
                    for env_cfg in (data.get("env") or {}).values():
                        if isinstance(env_cfg, dict) and isinstance(env_cfg.get("plugins"), list):
                            plugin_lists.append(env_cfg["plugins"])
                for plugins in plugin_lists:
                    for item in plugins:
                        if (isinstance(item, list) and len(item) >= 2 and isinstance(item[0], str)
                                and "module-resolver" in item[0]):
                            opts = item[1]
                            if not isinstance(opts, dict):
                                hits.append(f"{babel_rel_path} -> module-resolver options must be an object")
                                continue
                            roots = [cfg_dir]
                            if "root" in opts:
                                raw_roots = opts["root"]
                                if isinstance(raw_roots, str):
                                    raw_roots = [raw_roots]
                                if not isinstance(raw_roots, list) or not all(isinstance(r, str) for r in raw_roots):
                                    hits.append(f"{babel_rel_path} -> module-resolver root must be string(s)")
                                else:
                                    roots = []
                                    for r in raw_roots:
                                        ok, resolved = is_covered_path(r, cfg_dir, is_dir=True)
                                        if not ok:
                                            hits.append(f"{babel_rel_path} -> module-resolver root -> {resolved} ({r})")
                                        else:
                                            roots.append(resolved)
                            if "alias" in opts:
                                alias_map = opts["alias"]
                                if not isinstance(alias_map, dict):
                                    hits.append(f"{babel_rel_path} -> module-resolver alias must be an object")
                                else:
                                    for k, v in alias_map.items():
                                        check_alias_target(f"alias[{k!r}]", v, roots or [cfg_dir])
                return hits

            cleaned = impact.strip_js_comments(text)
            if "module-resolver" not in cleaned:
                return hits
            roots = [cfg_dir]
            for root_match in re.finditer(r"\broot\s*:\s*([^,}\n]+|\[[^\]]*\])", cleaned):
                rhs = root_match.group(1).strip()
                if rhs.startswith("[") and rhs.endswith("]"):
                    inner = rhs[1:-1].strip()
                    entries = [e.strip() for e in inner.split(",") if e.strip()] if inner else []
                    for entry in entries:
                        if not static_str_re.fullmatch(entry):
                            hits.append(f"{babel_rel_path} -> non-literal module-resolver root ({entry})")
                            continue
                        raw_root = entry[1:-1]
                        ok, resolved = is_covered_path(raw_root, cfg_dir, is_dir=True)
                        if not ok:
                            hits.append(f"{babel_rel_path} -> module-resolver root -> {resolved} ({raw_root})")
                        else:
                            roots.append(resolved)
                elif static_str_re.fullmatch(rhs):
                    raw_root = rhs[1:-1]
                    ok, resolved = is_covered_path(raw_root, cfg_dir, is_dir=True)
                    if not ok:
                        hits.append(f"{babel_rel_path} -> module-resolver root -> {resolved} ({raw_root})")
                    else:
                        roots.append(resolved)
                else:
                    hits.append(f"{babel_rel_path} -> non-literal module-resolver root ({rhs})")
            for alias_match in re.finditer(r"\balias\s*:\s*", cleaned):
                pos = alias_match.end()
                if pos >= len(cleaned) or cleaned[pos] != "{":
                    hits.append(f"{babel_rel_path} -> non-literal module-resolver alias")
                    continue
                end_brace = cleaned.find("}", pos + 1)
                if end_brace < 0:
                    hits.append(f"{babel_rel_path} -> unterminated module-resolver alias object")
                    continue
                body = cleaned[pos + 1:end_brace]
                for entry in [part.strip() for part in body.split(",") if part.strip()]:
                    kv = re.match(r"^(?:['\"]([^'\"]+)['\"]|([A-Za-z_$][\w$]*))\s*:\s*(.+)$", entry)
                    if not kv:
                        hits.append(f"{babel_rel_path} -> non-static module-resolver alias entry ({entry})")
                        continue
                    key = kv.group(1) or kv.group(2)
                    val = kv.group(3).strip()
                    if not static_str_re.fullmatch(val):
                        hits.append(f"{babel_rel_path} -> non-literal alias[{key!r}] ({val})")
                        continue
                    check_alias_target(f"alias[{key!r}]", val[1:-1], roots)
            return hits

        def escaped_native_config_paths(rel_path, text):
            hits = []
            base_dir = posixpath.dirname(rel_path)

            def check_resource_str(label, value, *, allow_glob=False, resolve_code=False):
                if not isinstance(value, str) or not value:
                    return
                if value.startswith(("http://", "https://", "data:")):
                    return
                ok, resolved = is_covered_path(value, base_dir, allow_glob=allow_glob, resolve_code=resolve_code)
                if not ok:
                    hits.append(f"{rel_path} -> {label} -> {resolved} ({value})")

            if rel_path.endswith(".json"):
                try:
                    data = json.loads(text)
                except json.JSONDecodeError as exc:
                    return [f"{rel_path} -> invalid JSON ({exc.msg})"]

                def walk(node, key_path):
                    if isinstance(node, dict):
                        for k, v in node.items():
                            next_path = (*key_path, k)
                            if k == "plugins" and isinstance(v, list):
                                for idx, plugin in enumerate(v):
                                    plugin_ref = plugin[0] if isinstance(plugin, list) and plugin else plugin
                                    if isinstance(plugin_ref, str) and (
                                        plugin_ref.startswith(("./", "../", "/")) or ".." in plugin_ref.split("/")
                                    ):
                                        check_resource_str(f"plugins[{idx}]", plugin_ref, resolve_code=True)
                                    if isinstance(plugin, list) and len(plugin) > 1:
                                        walk(plugin[1], (*next_path, str(idx)))
                                continue
                            if k == "assetBundlePatterns" and isinstance(v, list):
                                for idx, pat in enumerate(v):
                                    check_resource_str(f"{'.'.join(next_path)}[{idx}]", pat, allow_glob=True)
                                continue
                            if k in path_bearing_keys:
                                if isinstance(v, str):
                                    check_resource_str(".".join(next_path), v)
                                elif isinstance(v, list):
                                    for idx, item in enumerate(v):
                                        if isinstance(item, str):
                                            check_resource_str(f"{'.'.join(next_path)}[{idx}]", item)
                                        else:
                                            walk(item, (*next_path, str(idx)))
                                else:
                                    walk(v, next_path)
                                continue
                            walk(v, next_path)
                    elif isinstance(node, list):
                        for idx, item in enumerate(node):
                            walk(item, (*key_path, str(idx)))
                    elif isinstance(node, str):
                        if key_path in (("expo", "experiments", "baseUrl"), ("experiments", "baseUrl")):
                            return
                        if node.startswith(("./", "../", "/")):
                            check_resource_str(".".join(key_path), node)

                walk(data, ())
                return hits

            cleaned = impact.strip_js_comments(text)
            for match in re.finditer(r"(['\"])((?:\.\.?/|/)[^'\"\n]*)\1", cleaned):
                literal = match.group(2)
                if literal.startswith("//"):
                    continue
                check_resource_str("config-path", literal, allow_glob="*" in literal, resolve_code=True)
            for key in path_bearing_keys:
                for match in re.finditer(rf"\b{key}\s*:\s*(['\"])([^'\"\n]+)\1", cleaned):
                    val = match.group(2)
                    if val.startswith(("#", "http://", "https://", "data:")) or val in ("contain", "cover", "light", "dark"):
                        continue
                    check_resource_str(key, val, allow_glob=(key == "assetBundlePatterns" or "*" in val))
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

        # Self-check: local/workspace package dependencies pointing outside covered simulator PR paths.
        for pkg_json in (
            '{"dependencies": {"shared": "file:../../packages/shared"}}',
            '{"dependencies": {"shared": "workspace:*"}}',
            '{"devDependencies": {"shared": "link:../../services/api"}}',
            '{"dependencies": {"shared": "../../packages/shared"}}',
            '{"dependencies": {"test-helper": "file:./tests/helper"}}',
            '{"overrides": {"shared": "file:../../packages/shared"}}',
            '{"workspaces": ["../../packages/*"]}',
        ):
            with self.subTest(rejects_pkg=pkg_json):
                self.assertTrue(escaped_package_dependencies("apps/form/package.json", pkg_json))
        for pkg_json in (
            '{"dependencies": {"expo": "57.0.26", "form-health": "file:./modules/form-health"}}',
            '{"devDependencies": {"form-typecheck-typescript": "npm:typescript@7.0.2"}}',
        ):
            with self.subTest(allows_pkg=pkg_json):
                self.assertEqual(escaped_package_dependencies("apps/form/package.json", pkg_json), [])

        # Self-check: TypeScript and Babel path aliases resolving outside covered simulator PR paths.
        for ts_json in (
            '{"compilerOptions": {"paths": {"@api/*": ["../../services/api/*"]}}}',
            '{"compilerOptions": {"baseUrl": "../..", "paths": {"@pkg/*": ["packages/*"]}}}',
            '{"compilerOptions": {"baseUrl": ".."}}',
            '{"compilerOptions": {"paths": {"@tests/*": ["./tests/*"]}}}',
            '{"extends": "../../tsconfig.base.json"}',
        ):
            with self.subTest(rejects_tsconfig=ts_json):
                self.assertTrue(escaped_tsconfig_aliases("apps/form/tsconfig.json", ts_json))
        for ts_json in (
            '{"extends": "expo/tsconfig.base", "compilerOptions": {"strict": true}}',
            '{"compilerOptions": {"baseUrl": ".", "paths": {"@src/*": ["src/*"]}}}',
        ):
            with self.subTest(allows_tsconfig=ts_json):
                self.assertEqual(escaped_tsconfig_aliases("apps/form/tsconfig.json", ts_json), [])

        for babel_cfg in (
            "module.exports = { plugins: [['module-resolver', { alias: { '@api': '../../services/api' } }]] };",
            "module.exports = { plugins: [['module-resolver', { root: ['../..'] }]] };",
            "module.exports = { plugins: [['module-resolver', { alias: { '@tests': './tests' } }]] };",
            "module.exports = { plugins: [['module-resolver', { alias: buildAliases() }]] };",
        ):
            with self.subTest(rejects_babel=babel_cfg):
                self.assertTrue(escaped_babel_aliases("apps/form/babel.config.js", babel_cfg))
        self.assertEqual(
            escaped_babel_aliases(
                "apps/form/babel.config.js",
                "module.exports = { plugins: [['module-resolver', { root: ['./src'], alias: { '@ui': './src/ui' } }]] };",
            ),
            [],
        )

        # Self-check: dynamic/computed require(...) and import(...) expressions in live runtime files.
        for dyn_snippet in (
            "const mod = require(targetPath);",
            "const mod = require('./' + name);",
            "const mod = require(`./modules/${name}`);",
            "const mod = await import(specifier);",
            "const mod = await import(`./features/${feature}`);",
            "const mod = await import(flag ? './a' : './b');",
            "const s = `${require(dynamicName)}`;",
        ):
            with self.subTest(rejects_dynamic=dyn_snippet):
                self.assertTrue(dynamic_runtime_imports("apps/form/src/sample.ts", dyn_snippet))
        for static_snippet in (
            "const font = require('../assets/fonts/Bricolage700.ttf');",
            "const mod = await import('./schedule');",
            "type Cfg = import('expo/config').ConfigContext;",
            "const msg = 'require(dynamicName) and import(foo)';",
            "// require(commentedOut)\n/* import(alsoCommented) */\nexport const ok = 1;",
            "const res = loader.require(dynamicName);",
        ):
            with self.subTest(allows_static=static_snippet):
                self.assertEqual(dynamic_runtime_imports("apps/form/src/sample.ts", static_snippet), [])

        # Self-check: uncovered native resource roots in app.json / app.config.*.
        for rel_cfg, cfg_text in (
            ("apps/form/app.json", '{"expo": {"icon": "../../packages/assets/icon.png"}}'),
            ("apps/form/app.json", '{"expo": {"splash": {"image": "../shared/splash.png"}}}'),
            ("apps/form/app.json", '{"expo": {"plugins": ["../../tools/native-plugin"]}}'),
            ("apps/form/app.json", '{"expo": {"ios": {"googleServicesFile": "../secrets/GoogleService-Info.plist"}}}'),
            ("apps/form/app.json", '{"expo": {"icon": "./tests/fixture-icon.png"}}'),
            ("apps/form/app.json", '{"expo": {"assetBundlePatterns": ["../shared-assets/**"]}}'),
            ("apps/form/app.config.ts", "export default { icon: '../../packages/assets/icon.png' };"),
            ("apps/form/app.config.ts", "export default { ios: { googleServicesFile: '../shared/plist' } };"),
            ("apps/form/app.config.ts", "export default { plugins: ['./tests/fake-plugin'] };"),
        ):
            with self.subTest(rejects_native_cfg=(rel_cfg, cfg_text)):
                self.assertTrue(escaped_native_config_paths(rel_cfg, cfg_text))
        for rel_cfg, cfg_text in (
            ("apps/form/app.json", '{"expo": {"icon": "./assets/icon.png", "splash": {"image": "./assets/splash.png"}, "plugins": ["expo-font", ["expo-build-properties", {"ios": {"enableSceneSupport": true}}]], "experiments": {"baseUrl": "."}}}'),
            ("apps/form/app.config.ts", "const { formShipConfig } = require('./scripts/ship-config.cjs');\nmodule.exports = ({ config }: import('expo/config').ConfigContext) => formShipConfig(config);"),
        ):
            with self.subTest(allows_native_cfg=(rel_cfg, cfg_text)):
                self.assertEqual(escaped_native_config_paths(rel_cfg, cfg_text), [])

        violations = []
        root_pkg = ROOT / "package.json"
        if root_pkg.is_file():
            violations.extend(escaped_package_dependencies("package.json", root_pkg.read_text(encoding="utf-8", errors="replace")))

        app_root = ROOT / "apps/form"
        for path in sorted(app_root.rglob("*")):
            if not path.is_file():
                continue
            rel_parts = path.relative_to(app_root).parts
            if any(part in ("node_modules", "dist", "Pods") for part in rel_parts):
                continue
            rel = path.relative_to(ROOT).as_posix()
            if not self._matches_github_paths(rel, patterns):
                continue
            name = path.name
            if name == "package.json":
                violations.extend(escaped_package_dependencies(rel, path.read_text(encoding="utf-8", errors="replace")))
            elif name == "tsconfig.json" or (name.startswith("tsconfig.") and name.endswith(".json")):
                violations.extend(escaped_tsconfig_aliases(rel, path.read_text(encoding="utf-8", errors="replace")))
            elif name.startswith("babel.config.") or name in (".babelrc", ".babelrc.json"):
                violations.extend(escaped_babel_aliases(rel, path.read_text(encoding="utf-8", errors="replace")))
            elif name == "app.json":
                violations.extend(escaped_native_config_paths(rel, path.read_text(encoding="utf-8", errors="replace")))
            if path.suffix in exts:
                text = path.read_text(encoding="utf-8", errors="replace")
                violations.extend(escaped_runtime_imports(rel, text))
                violations.extend(dynamic_runtime_imports(rel, text))
                if name.startswith("app.config."):
                    violations.extend(escaped_native_config_paths(rel, text))
        self.assertEqual(
            violations,
            [],
            "Runtime imports, dependencies, aliases, dynamic imports, and native config paths from included apps/form "
            "sources must stay covered by form-ios-simulator.yml pull_request.paths:\n"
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

    def test_e2e_shares_selected_simulator_caches_strictly_readonly_with_zero_cache_writes(self):
        import importlib.util

        spec = importlib.util.spec_from_file_location("ios_e2e", ROOT / "apps/form/scripts/ios_e2e.py")
        e2e = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(e2e)

        # E2E accepts arbitrary source_sha and must NEVER write to shared caches.
        self.assertIn("    cache-mode: read\n", E2E)
        self.assertNotIn("uses: actions/cache@", E2E)
        self.assertNotIn("uses: actions/cache/save@", E2E)
        self.assertEqual(E2E.count("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9"), 4)
        keys = [k for k in re.findall(r"^          key: (?:&[a-z_]+ )?(.+)$", E2E, re.M) if not k.startswith("*")]
        expected_maestro_key = f"lift-maestro-v1-{e2e.MAESTRO_VERSION}-{e2e.MAESTRO_SHA256[:16]}"
        self.assertEqual(keys, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-pods-v1-${{ steps.cache_keys.outputs.prebuilt_pods }}",
            expected_maestro_key,
        ])
        for key in keys:
            self.assertIn(key, SIMULATOR)
        for path in ("~/.lift-ios-cache/react-native", "~/.lift-ios-cache/expo-modules-jsi",
                     "~/.lift-ios-cache/prebuilt-pods",
                     "~/.lift-maestro-cache"):
            self.assertIn(path, E2E)
            self.assertIn(path, SIMULATOR)
        self.assertNotIn("cocoapods-repos", E2E)
        self.assertNotIn("cocoapods-repos", SIMULATOR)
        self.assertNotIn("metro-cache", E2E)
        self.assertNotIn("lift-ios-metro", E2E)
        self.assertNotIn("lookup-only:", E2E)
        self.assertNotIn("services/api/package-lock.json", E2E)
        self.assertNotIn("steps.warm", E2E)
        self.assertIn("--cache-summary", E2E)
        for workflow in (SIMULATOR, E2E):
            self.assertNotIn("api-deps-v1", workflow)
            self.assertNotIn("simimg", workflow)
            self.assertNotIn("sim-image", workflow)
            self.assertIn("node-version: ${{ steps.native_identity.outputs.node_version }}", workflow)
        # Only downloads and compiler CAS use prefix restore-keys; prebuilt-pods and Maestro are exact-key.
        self.assertEqual(
            re.findall(r"^            (lift-ios-[^\n]+)$", E2E, re.M),
            ["lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-",
             "lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-"],
        )
        self.assertEqual(E2E.count("restore-keys:"), 2)
        # Trusted build/lift seed job in form-ios-simulator.yml owns Maestro cache publication.
        maestro_save = next(
            step for step in SIMULATOR.split("\n      - ")
            if "actions/cache/save@" in step and "key: *maestro_cache_key" in step
        )
        self.assertIn("path: *maestro_cache_path", maestro_save)
        self.assertIn("github.job == 'seed'", maestro_save)

    def test_e2e_cache_inputs_match_simulator_and_ignore_unrelated_driver_edits(self):
        import os
        import tempfile

        sim = SIMULATOR.split("        id: cache_keys\n", 1)[1].split("\n      - ", 1)[0]
        e2e = E2E.split("        id: cache_keys\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("CACHE_ALLOWED: ${{ steps.native_identity.outputs.read_cache_eligible == 'true' }}", e2e)
        self.assertNotIn("        if:", e2e)
        self.assertIn("SIM_DRIVER:-source/apps/form/scripts/ci-ios-simulator.py", e2e)
        self.assertEqual(sim.split("          NODE_VERSION:", 1)[1].split("\n      #", 1)[0],
                         e2e.split("          NODE_VERSION:", 1)[1].replace("SIM_DRIVER:-source/", "SIM_DRIVER:-tooling/"))
        script = """
          xcodebuild() { printf 'Xcode 27.0\\nBuild version 27A266a\\n'; }
          xcrun() { echo 27.0; }
          node() { echo v24.24.0; }
          pod() { echo 1.17.0; }
        """ + self.step_shell("Cache key inputs")
        driver = ROOT / "apps/form/scripts/ci-ios-simulator.py"
        env = {"PATH": os.environ["PATH"], "GITHUB_OUTPUT": "/dev/stdout", "ImageOS": "macos27",
               "LOCK": "1" * 64, "PACKAGE": "2" * 64,
               "CACHE_ALLOWED": "true", "NODE_VERSION": "24.24.0", "SIM_DRIVER": str(driver)}

        def keys(**changes):
            result = subprocess.run(["bash", "-eo", "pipefail", "-c", script], check=True,
                                    cwd=folder, env={**env, **changes}, text=True, capture_output=True)
            return dict(line.split("=", 1) for line in result.stdout.splitlines())

        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            (Path(folder) / "source").symlink_to(ROOT, target_is_directory=True)
            baseline = keys()
            self.assertRegex(baseline["prebuilt_pods"], r"^[0-9a-f]{16}$")
            self.assertEqual(keys(CACHE_ALLOWED="false"), {})
            edited = Path(folder) / driver.name
            (edited.parent / "ios_e2e.py").write_bytes(driver.with_name("ios_e2e.py").read_bytes())
            edited.write_text(driver.read_text() + "\n# unrelated driver change\n")
            self.assertEqual(keys(SIM_DRIVER=str(edited)), baseline)
            edited.write_text(re.sub(r"(?m)^PREBUILT_PODS_CACHE_EPOCH = '.*'$",
                                     f"PREBUILT_PODS_CACHE_EPOCH = '{'a' * 64}'", edited.read_text()))
            bumped = keys(SIM_DRIVER=str(edited))
            self.assertNotEqual(bumped["prebuilt_pods"], baseline["prebuilt_pods"])
            self.assertEqual(bumped["toolchain"], baseline["toolchain"])

    def test_e2e_build_step_guards_partial_restores_and_passes_jobs_2(self):
        import tempfile

        script = """python3() { printf '%s\\n' "MAESTRO_DIR=${LIFT_MAESTRO_CACHE_DIR:-}" "$@"; }\n""" + self.step_shell("Build once and run native journeys")
        with tempfile.TemporaryDirectory(prefix="e2e-wf-", dir=Path(__file__).parent) as folder:
            root = Path(folder) / ".lift-ios-cache"
            maestro_root = Path(folder) / ".lift-maestro-cache"
            env = {"HOME": folder, "GITHUB_WORKSPACE": folder, "SOURCE_SHA": "a" * 40,
                   "TOOLCHAIN": "known",
                   "GITHUB_OUTPUT": "/dev/null"}

            def check(cache_enabled, maestro_enabled, **changes):
                lines = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                env={**env, **changes}, text=True).splitlines()
                expected_maestro = f"MAESTRO_DIR={maestro_root}" if maestro_enabled else "MAESTRO_DIR="
                expected_cmd = ["source/apps/form/scripts/ci-ios-simulator.py", "--mode", "e2e",
                                "--source", "source", "--output", "evidence", "--scratch-parent", folder,
                                "--sha", env["SOURCE_SHA"], "--jobs", "2"]
                if cache_enabled:
                    expected_cmd.extend(["--cache-root", str(root)])
                self.assertEqual(lines, [expected_maestro, *expected_cmd])

            # Read-only Maestro consumer only exports LIFT_MAESTRO_CACHE_DIR on a verified hit.
            check(True, False)
            check(False, False, TOOLCHAIN="")
            (root / "xcode-cas").mkdir(parents=True)
            check(False, False)
            matched = {"COMPILER_MATCHED": "lift-ios-xcas-v6-known-prev"}
            check(True, False, **matched)
            (root / "prebuilt-pods").mkdir()
            check(False, False, **matched)
            matched["PREBUILT_PODS_MATCHED"] = "lift-ios-pods-v1-0123456789abcdef"
            check(False, False, **matched)
            (root / "expo-modules-jsi").mkdir()
            check(True, False, **matched)
            maestro_root.mkdir()
            check(True, False, **matched)
            matched["MAESTRO_MATCHED"] = "lift-maestro-v1-2.11.0-5384593cb4e7a106"
            check(True, True, **matched)
            for name in ("npm", "cocoapods", "react-native", "expo-template"):
                (root / name).mkdir()
            check(True, True, **matched, DOWNLOAD_MATCHED="lift-ios-deps-v3-known-prev")


class PublicWorkflowCacheAndTmpfsContractTests(unittest.TestCase):
    CACHE_PIN = "55cc8345863c7cc4c66a329aec7e433d2d1c52a9"
    NPM_KEY = ("npm-public-v1-${{ runner.os }}-node24-"
               "${{ hashFiles('services/api/package-lock.json', 'apps/form/package-lock.json') }}")
    NPM_PREFIX = "npm-public-v1-${{ runner.os }}-node24-"
    TRUSTED_TRUNK = ("github.repository == 'Jones-Systems/lift' && github.event.repository.default_branch == 'build/lift' "
                     "&& github.ref == 'refs/heads/build/lift'")

    def test_public_checks_keeps_single_required_job_and_tier_zero_order(self):
        jobs_block = PUBLIC.split("\njobs:\n", 1)[1]
        job_ids = re.findall(r"^  ([a-z0-9][a-z0-9_-]*):\s*$", jobs_block, re.M)
        self.assertEqual(job_ids, ["public-checks"])
        self.assertEqual(PUBLIC.count("name: Public app, API and portable checks"), 1)
        self.assertNotIn("cache-mode:", PUBLIC)
        job, body = jobs_block.split("\n    steps:\n", 1)
        self.assertNotRegex(job, r"(?m)^    (?:if|continue-on-error):")
        self.assertIn("    runs-on: ubuntu-latest\n", job)
        steps = body.removeprefix("      - ").split("\n      - ")
        header, gate = steps[0].split("        run: |\n", 1)
        self.assertEqual(header.splitlines(), [
            "name: Require a trusted source",
            "        id: source_policy",
            "        shell: bash",
            "        env:",
            "          HEAD_REPOSITORY: ${{ github.event.pull_request.head.repo.full_name }}",
        ])
        home = "Jones-Systems/lift"
        for event, head, expected in [
            ("pull_request", home, 0),
            ("pull_request", "fork/lift", 1),
            ("pull_request", "", 1),
            ("push", "", 0),
            ("workflow_dispatch", "", 0),
        ]:
            with self.subTest(event=event, head=head):
                result = subprocess.run(["bash", "-e", "-c", gate], env={
                    "GITHUB_EVENT_NAME": event, "GITHUB_REPOSITORY": home, "HEAD_REPOSITORY": head,
                }, text=True, capture_output=True, timeout=5)
                self.assertEqual(result.returncode, expected)
                if expected:
                    self.assertIn("::error::", result.stdout)

        def step_index(marker):
            matches = [i for i, step in enumerate(steps) if marker in step]
            self.assertEqual(len(matches), 1, marker)
            return matches[0]

        checkout = step_index("uses: actions/checkout@")
        identity = step_index('test "$(git rev-parse HEAD)" = "$SOURCE_SHA"')
        boundary = step_index("python3 -B scripts/public-boundary.py\n")
        setup_node = step_index("uses: actions/setup-node@")
        placement = step_index("run: python3 -B scripts/ci-placement.test.py")
        npm_restore = step_index("id: npm_cache\n        uses: actions/cache/restore@")
        jest_restore = step_index("id: jest_cache\n        uses: actions/cache/restore@")
        run_step = step_index("python3 -B scripts/run-public-checks.py")
        upload = step_index("uses: actions/upload-artifact@")
        saves = [i for i, step in enumerate(steps) if "uses: actions/cache/save@" in step]
        # Only the source gate may run before checkout. A failure must skip all actions.
        self.assertEqual(checkout, 1)
        for step in steps[1:upload]:
            self.assertNotRegex(step, r"(?m)^(?:        )?if:")
        self.assertEqual(boundary, identity + 1)
        self.assertIn("python3 -B scripts/public-boundary.test.py", steps[boundary])
        self.assertEqual(len(saves), 2)
        self.assertEqual([checkout, identity, boundary, setup_node, placement, npm_restore, jest_restore, run_step, upload, *saves],
                         sorted([checkout, identity, boundary, setup_node, placement, npm_restore, jest_restore, run_step, upload, *saves]))
        self.assertIn("if: always() && steps.source_policy.outcome == 'success'\n", steps[upload])
        self.assertIn("permissions:\n  contents: read\n", PUBLIC)
        self.assertNotIn("secrets.", PUBLIC)
        self.assertNotIn("pull_request_target", PUBLIC)

    def test_public_checks_and_breadth_align_npm_cache_and_save_only_on_trusted_trunk(self):
        breadth = (ROOT / ".github/workflows/public-breadth.yml").read_text()
        workflows = [
            ("public-checks", PUBLIC, 'npm_cache="$orig_home/.npm"\n', 'jest_cache="$orig_home/.lift-jest-cache"\n', False),
            ("public-breadth", breadth, 'npm_cache="$HOME/.npm"\n', 'jest_cache="$HOME/.lift-jest-cache"\n', True),
        ]
        home, trunk, other, sha = "Jones-Systems/lift", "refs/heads/build/lift", "refs/heads/work/example", "a" * 40
        eval_script = (
            "const fs = require('node:fs'), vm = require('node:vm');"
            "const {expr, cases} = JSON.parse(fs.readFileSync(0, 'utf8'));"
            "const js = expr.replaceAll('.cache-hit', \"['cache-hit']\");"
            "process.stdout.write(JSON.stringify(cases.map(c => Boolean(vm.runInNewContext(js, "
            "{github: c.github, inputs: c.inputs, steps: c.steps, success: () => c.ok})))));"
        )
        for name, workflow, npm_var, jest_var, has_source_sha_input in workflows:
            with self.subTest(workflow=name):
                self.assertNotIn("actions/cache@", workflow)
                self.assertNotIn("cache: npm", workflow)
                self.assertNotIn("cache-dependency-path", workflow)
                self.assertNotIn("npm config get cache", workflow)
                self.assertEqual(workflow.count(f"uses: actions/cache/restore@{self.CACHE_PIN}\n"), 2)
                self.assertEqual(workflow.count(f"uses: actions/cache/save@{self.CACHE_PIN}\n"), 2)
                self.assertIn("path: &npm_cache_path ~/.npm\n", workflow)
                self.assertIn(f"key: &npm_cache_key {self.NPM_KEY}\n", workflow)
                self.assertIn(f"          restore-keys: |\n            {self.NPM_PREFIX}\n", workflow)
                self.assertIn("path: &jest_cache_path ~/.lift-jest-cache\n", workflow)
                self.assertIn(npm_var, workflow)
                self.assertIn(jest_var, workflow)
                steps = workflow.split("\n    steps:\n", 1)[1].split("\n      - ")
                restores = [i for i, step in enumerate(steps) if "uses: actions/cache/restore@" in step]
                saves_idx = [i for i, step in enumerate(steps) if "uses: actions/cache/save@" in step]
                run_idx = next(i for i, step in enumerate(steps) if "python3 -B scripts/run-public-" in step)
                self.assertEqual(len(restores), 2)
                self.assertEqual(len(saves_idx), 2)
                self.assertLess(max(restores), run_idx)
                self.assertGreater(min(saves_idx), run_idx)
                saves = [steps[i] for i in saves_idx]
                for step, step_id, key_alias, path_alias in zip(
                    saves, ("npm_cache", "jest_cache"), ("*npm_cache_key", "*jest_cache_key"),
                    ("*npm_cache_path", "*jest_cache_path"), strict=True
                ):
                    lines = step.splitlines()
                    self.assertIn(f"          key: {key_alias}", lines)
                    self.assertIn(f"          path: {path_alias}", lines)
                    expr = re.search(r"^        if: \$\{\{ (.+) \}\}$", step, re.M).group(1)
                    if name == "public-breadth":
                        self.assertIn("github.repository == 'Jones-Systems/lift' && "
                                      "(github.event.repository.default_branch == 'build/lift' || "
                                      "(github.event_name == 'schedule' && !github.event.repository.default_branch)) "
                                      "&& github.ref == 'refs/heads/build/lift'", expr)
                    else:
                        self.assertIn(self.TRUSTED_TRUNK, expr)
                    cases = [
                        ("PR miss", "pull_request", "refs/pull/7/merge", home, "build/lift", "", True, "false", False),
                        ("PR with trunk ref", "pull_request", trunk, home, "build/lift", "", True, "false", False),
                        ("push build/lift miss", "push", trunk, home, "build/lift", "", True, "false", True),
                        ("push build/lift hit", "push", trunk, home, "build/lift", "", True, "true", False),
                        ("push build/lift failure", "push", trunk, home, "build/lift", "", False, "false", False),
                        ("push other branch", "push", other, home, "build/lift", "", True, "false", False),
                        ("dispatch build/lift tip", "workflow_dispatch", trunk, home, "build/lift", "", True, "false", True),
                        ("dispatch build/lift matching sha", "workflow_dispatch", trunk, home, "build/lift", sha, True, "false", True),
                        ("dispatch other branch", "workflow_dispatch", other, home, "build/lift", "", True, "false", False),
                        ("schedule build/lift miss", "schedule", trunk, home, "build/lift", "", True, "false", name == "public-breadth"),
                        ("schedule missing default", "schedule", trunk, home, None, "", True, "false", name == "public-breadth"),
                        ("push missing default", "push", trunk, home, None, "", True, "false", False),
                        ("dispatch missing default", "workflow_dispatch", trunk, home, None, "", True, "false", False),
                        ("dispatch other default", "workflow_dispatch", trunk, home, "other", "", True, "false", False),
                        ("schedule build/lift hit", "schedule", trunk, home, "build/lift", "", True, "true", False),
                        ("schedule failure", "schedule", trunk, home, "build/lift", "", False, "false", False),
                        ("schedule other branch", "schedule", other, home, "build/lift", "", True, "false", False),
                        ("schedule fork", "schedule", trunk, "fork/lift", "build/lift", "", True, "false", False),
                        ("schedule other default", "schedule", trunk, home, "main", "", True, "false", False),
                        ("fork push", "push", trunk, "fork/lift", "build/lift", "", True, "false", False),
                        ("non-build/lift default", "push", trunk, home, "main", "", True, "false", False),
                    ]
                    if has_source_sha_input:
                        cases.append(("dispatch foreign source_sha", "workflow_dispatch", trunk, home, "build/lift", "b" * 40, True, "false", False))
                    payload = {"expr": expr, "cases": [
                        {"github": {"event_name": ev, "ref": ref, "repository": repo, "sha": sha,
                                    "event": {"repository": {} if default_br is None else {"default_branch": default_br}}},
                         "inputs": {"source_sha": src_sha},
                         "steps": {step_id: {"outputs": {"cache-hit": hit}}},
                         "ok": ok}
                        for _, ev, ref, repo, default_br, src_sha, ok, hit, _ in cases
                    ]}
                    out = subprocess.check_output(["node", "-e", eval_script], input=json.dumps(payload), text=True, timeout=10)
                    for (label, *_, expected), actual in zip(cases, json.loads(out), strict=True):
                        with self.subTest(save=step_id, case=label):
                            self.assertEqual(actual, expected)

    def test_public_checks_and_breadth_use_distinct_jest_cache_prefixes_and_guarded_tmpfs(self):
        breadth = (ROOT / ".github/workflows/public-breadth.yml").read_text()
        self.assertIn("key: &jest_cache_key jest-checks-v1-${{ runner.os }}-node24-", PUBLIC)
        self.assertIn("jest-checks-v1-${{ runner.os }}-node24-\n", PUBLIC)
        self.assertNotIn("key: jest-v1-", PUBLIC)
        self.assertIn("key: &jest_cache_key jest-breadth-v1-${{ runner.os }}-node24-", breadth)
        self.assertIn("jest-breadth-v1-${{ runner.os }}-node24-\n", breadth)
        self.assertNotIn("key: jest-v1-", breadth)
        for name, workflow in (("public-checks", PUBLIC), ("public-breadth", breadth)):
            with self.subTest(workflow=name):
                self.assertIn("trap cleanup EXIT", workflow)
                self.assertIn('avail_kb=$(df -Pk /dev/shm | awk \'NR==2 {print $4}\')', workflow)
                self.assertIn('ci_tmp="/dev/shm/lift-ci-tmp-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"', workflow)
                self.assertIn('export TMPDIR="$ci_tmp"', workflow)
                self.assertIn("sudo -n mount -t tmpfs", workflow)

    def test_public_checks_cancels_only_first_attempt_pull_requests(self):
        block = PUBLIC.split("\nconcurrency:\n", 1)[1].split("\n\n", 1)[0]
        group_match = re.search(r"^  group: lift-public-\$\{\{ (.+) \}\}$", block, re.M)
        cancel_match = re.search(r"^  cancel-in-progress: \$\{\{ (.+) \}\}$", block, re.M)
        self.assertIsNotNone(group_match, block)
        self.assertIsNotNone(cancel_match, block)
        group_expr, cancel_expr = group_match.group(1), cancel_match.group(1)
        eval_script = (
            "const fs = require('node:fs'), vm = require('node:vm');"
            "const {groupExpr, cancelExpr, cases} = JSON.parse(fs.readFileSync(0, 'utf8'));"
            "process.stdout.write(JSON.stringify(cases.map(c => ({"
            "group: 'lift-public-' + vm.runInNewContext(groupExpr, {github: c.github}),"
            "cancel: Boolean(vm.runInNewContext(cancelExpr, {github: c.github})),"
            "}))));"
        )
        cases = [
            ("PR attempt 1", "pull_request", "refs/pull/42/merge", 42, "1", "lift-public-42", True),
            ("PR attempt 2", "pull_request", "refs/pull/42/merge", 42, "2", "lift-public-42", False),
            ("push build/lift attempt 1", "push", "refs/heads/build/lift", None, "1", "lift-public-refs/heads/build/lift", False),
            ("workflow_dispatch attempt 1", "workflow_dispatch", "refs/heads/build/lift", None, "1", "lift-public-refs/heads/build/lift", False),
        ]
        payload = {
            "groupExpr": group_expr,
            "cancelExpr": cancel_expr,
            "cases": [
                {
                    "github": {
                        "event_name": ev,
                        "ref": ref,
                        "run_attempt": attempt,
                        "event": {"pull_request": {} if pr_number is None else {"number": pr_number}},
                    }
                }
                for _, ev, ref, pr_number, attempt, _, _ in cases
            ],
        }
        out = subprocess.check_output(["node", "-e", eval_script], input=json.dumps(payload), text=True, timeout=10)
        for (label, *_, expected_group, expected_cancel), actual in zip(cases, json.loads(out), strict=True):
            with self.subTest(case=label):
                self.assertEqual(actual["group"], expected_group)
                self.assertEqual(actual["cancel"], expected_cancel)


class TierOneSimulatorCacheContractTests(unittest.TestCase):
    def test_maestro_lookup_only_on_seed(self):
        seed = SIMULATOR.split("      - name: Check verified Maestro CLI cache\n", 1)[1].split("\n      - ", 1)[0]
        consumer = E2E.split("      - name: Restore verified Maestro CLI cache\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("          lookup-only: true", seed.splitlines())
        self.assertIn("github.job == 'seed'", seed)
        self.assertNotIn("lookup-only:", consumer)

    def test_daily_seed_precedes_e2e_and_e2e_always_builds(self):
        def minute(workflow):
            cron = re.search(r"cron: '(\d+) (\d+) \* \* \*'", workflow)
            return 60 * int(cron[2]) + int(cron[1])

        self.assertLess(minute(SIMULATOR), minute(E2E))
        build = E2E.split("        id: native_build\n", 1)[1].split("\n      - ", 1)[0]
        self.assertNotIn("        if:", build)
        self.assertEqual(build.count("python3 source/apps/form/scripts/ci-ios-simulator.py --mode e2e"), 1)


if __name__ == "__main__":
    unittest.main()
