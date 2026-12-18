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
        checkouts = [step for step in E2E.split("\n      - ") if step.startswith("uses: actions/checkout@")]
        self.assertEqual(len(checkouts), 1)
        self.assertIn("ref: ${{ env.SOURCE_SHA }}", checkouts[0])
        self.assertIn("path: source", checkouts[0])
        self.assertIn("persist-credentials: false", checkouts[0])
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
        # Lockfile, Babel/Metro config and driver edits re-seed the shared caches; other API paths never do.
        for source in ("apps/form/package-lock.json", "services/api/package-lock.json", "apps/form/app.json",
                       "apps/form/app.config.ts", "apps/form/babel.config.js", "apps/form/babel.config.cjs",
                       "apps/form/metro.config.js", "apps/form/metro.config.cjs",
                       "apps/form/modules/FormHealth/index.ts", "apps/form/scripts/ci-ios-simulator.py",
                       ".github/workflows/form-ios-simulator.yml",
                       # Native shell locator inputs: bundled assets, local config plugins and the fingerprint.
                       "apps/form/assets/fonts/Inter.ttf", "apps/form/plugins/withForm.js",
                       "apps/form/scripts/native-fingerprint.mjs"):
            with self.subTest(push_source=source):
                self.assertTrue(self._matches_github_paths(source, push_patterns), source)
        for source in ("apps/form/src/app.tsx", "apps/form/modules/form-speech/README.md",
                       "apps/form/modules/README.md", "apps/form/assets/README.md",
                       "apps/form/plugins/README.md", "apps/form/scripts/ship-config.test.cjs",
                       "services/api/src/server.ts",
                       "services/api/package.json", "apps/form/package.json", "apps/form/src/babel.config.js",
                       "README.md"):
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

    def test_e2e_shares_v6_simulator_caches_strictly_readonly_with_zero_cache_writes(self):
        import importlib.util

        spec = importlib.util.spec_from_file_location("ios_e2e", ROOT / "apps/form/scripts/ios_e2e.py")
        e2e = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(e2e)

        # E2E accepts arbitrary source_sha and must NEVER write to shared caches.
        self.assertIn("    cache-mode: read\n", E2E)
        self.assertNotIn("uses: actions/cache@", E2E)
        self.assertNotIn("uses: actions/cache/save@", E2E)
        self.assertEqual(E2E.count("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9"), 6)
        keys = [k for k in re.findall(r"^          key: (?:&[a-z0-9_]+ )?(.+)$", E2E, re.M) if not k.startswith("*")]
        expected_maestro_key = f"lift-maestro-v1-{e2e.MAESTRO_VERSION}-{e2e.MAESTRO_SHA256[:16]}"
        self.assertEqual(keys, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-"
            "${{ steps.cache_keys.outputs.driver }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-pods-v1-${{ steps.cache_keys.outputs.prebuilt_pods }}",
            "lift-ios-api-deps-v1-${{ steps.cache_keys.outputs.api_deps }}",
            expected_maestro_key,
            "lift-ios-shell-v1-e2e-${{ steps.cache_keys.outputs.shell_key }}",
        ])
        for key in keys:
            self.assertIn(key, SIMULATOR)
        for path in ("~/.lift-ios-cache/react-native", "~/.lift-ios-cache/expo-modules-jsi",
                     "~/.lift-ios-cache/prebuilt-pods", "~/.lift-ios-cache/api-npm",
                     "~/.lift-maestro-cache", "~/.lift-ios-cache/shell-e2e"):
            self.assertIn(path, E2E)
            self.assertIn(path, SIMULATOR)
        # E2E always bundles with --reset-cache, so it neither restores nor mentions the launch-only Metro cache.
        self.assertIn("~/.lift-ios-cache/metro-cache", SIMULATOR)
        for forbidden in ("metro-cache", "metro_cache", "metro_key", "lift-ios-metro", "lift-ios-xcas-v5"):
            self.assertNotIn(forbidden, E2E, forbidden)
        self.assertNotIn("cocoapods-repos", E2E)
        self.assertNotIn("cocoapods-repos", SIMULATOR)
        # simimg-v2 is disabled in both workflows; the driver keeps its flags for a one-line revert.
        for workflow in (E2E, SIMULATOR):
            self.assertNotIn("lift-ios-simimg", workflow)
            self.assertNotIn("~/.lift-ios-cache/sim-image", workflow)
            self.assertNotIn("--sim-image-cache", workflow)
            self.assertNotIn("--save-sim-image", workflow)
            self.assertNotIn("steps.sim_image.", workflow)
        # The E2E consumer explicitly asks the driver not to export any local cache.
        self.assertIn(" --cache-mode read ", E2E)
        self.assertNotIn("--cache-mode write", E2E)
        # Only downloads, compiler CAS and API npm tarballs use prefix restore-keys; prebuilt-pods and Maestro are exact-key.
        self.assertEqual(
            re.findall(r"^            (lift-ios-[^\n]+)$", E2E, re.M),
            ["lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-",
             "lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-",
             "lift-ios-api-deps-v1-${{ steps.cache_keys.outputs.api_toolchain }}-"],
        )
        self.assertEqual(E2E.count("restore-keys:"), 3)
        # Trusted build/lift seed job in form-ios-simulator.yml owns Maestro cache publication.
        maestro_save = next(
            step for step in SIMULATOR.split("\n      - ")
            if "actions/cache/save@" in step and "key: *maestro_cache_key" in step
        )
        self.assertIn("path: *maestro_cache_path", maestro_save)
        self.assertIn("github.job == 'seed'", maestro_save)

    def test_compiler_cas_is_xcode_cas_only_and_metro_and_api_caches_have_one_trusted_writer(self):
        for workflow in (E2E, SIMULATOR):
            compiler = workflow.split("      - name: Restore content-addressed compiler cache\n", 1)[1].split("\n      - ", 1)[0]
            self.assertRegex(compiler, r"(?m)^          path: (?:&compiler_path )?~/\.lift-ios-cache/xcode-cas$")
            self.assertEqual(re.findall(r"~/\.lift-ios-cache/[a-z0-9-]+", compiler), ["~/.lift-ios-cache/xcode-cas"])
            self.assertNotIn("lift-ios-xcas-v5", workflow)
            self.assertEqual(workflow.count("lift-ios-xcas-v6-"), 2)
        # The launch-only Metro cache lives only in the simulator workflow and is saved only by seed.
        metro = [step for step in SIMULATOR.split("\n      - ") if "~/.lift-ios-cache/metro-cache" in step]
        self.assertEqual(len(metro), 1)
        self.assertIn("uses: actions/cache/restore@", metro[0])
        self.assertIn("key: &metro_cache_key lift-ios-metro-v1-${{ steps.cache_keys.outputs.toolchain }}-"
                      "${{ steps.cache_keys.outputs.metro_key }}\n", metro[0])
        self.assertIn("          restore-keys: |\n            lift-ios-metro-v1-${{ steps.cache_keys.outputs.toolchain }}-\n", metro[0])
        metro_save = [step for step in SIMULATOR.split("\n      - ") if "key: *metro_cache_key" in step]
        self.assertEqual(len(metro_save), 1)
        self.assertIn("uses: actions/cache/save@", metro_save[0])
        self.assertIn("success() && github.job == 'seed' && steps.cache_keys.outputs.enabled == 'true' && "
                      "steps.metro_cache.outputs.cache-hit != 'true'", metro_save[0])
        # The API npm cache is saved only by seed under its exact key; every other job restores it read-only.
        api_save = [step for step in SIMULATOR.split("\n      - ") if "key: *api_deps_key" in step]
        self.assertEqual(len(api_save), 1)
        self.assertIn("uses: actions/cache/save@", api_save[0])
        self.assertIn("success() && github.job == 'seed' && steps.cache_keys.outputs.enabled == 'true' && "
                      "steps.api_deps_lookup.outputs.cache-hit != 'true'", api_save[0])
        self.assertEqual(SIMULATOR.count("lift-ios-api-deps-v1-"), 1)
        self.assertEqual(E2E.count("lift-ios-api-deps-v1-"), 2)
        self.assertEqual(E2E.count("actions/cache/save@"), 0)

    def test_e2e_cache_key_inputs_match_simulator_toolchain_hash(self):
        import os

        self.assertIn("DRIVER: ${{ hashFiles('source/apps/form/scripts/ci-ios-simulator.py') }}", E2E)
        self.assertIn("API_LOCK: ${{ hashFiles('source/services/api/package-lock.json') }}", E2E)
        self.assertIn("API_LOCK: ${{ hashFiles('source/services/api/package-lock.json') }}", SIMULATOR)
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
               "METRO_CFG": "7" * 64, "SIM_DRIVER": str(ROOT / "apps/form/scripts/ci-ios-simulator.py"),
               "PKG_JSON": "8" * 64, "SHELL_MODULES": "9" * 64, "SHELL_PLUGINS": "a" * 64,
               "SHELL_ASSETS": "b" * 64, "FINGERPRINT_SCRIPT": "c" * 64}
        for name in ("PKG_JSON", "SHELL_MODULES", "SHELL_PLUGINS", "SHELL_ASSETS", "FINGERPRINT_SCRIPT"):
            self.assertIn(f"          {name}: ${{{{ hashFiles(", E2E)
            self.assertIn(f"          {name}: ${{{{ hashFiles(", SIMULATOR)

        def outputs(shell, **changes):
            text = subprocess.check_output(["bash", "-eo", "pipefail", "-c", shell],
                                           env={**env, **changes}, text=True)
            return dict(line.split("=", 1) for line in text.splitlines())

        e2e_map, sim_map = outputs(script), outputs(sim_script)
        # $ImageVersion is not a cache input: OS, Xcode, SDK, Node and CocoaPods are.
        self.assertEqual(e2e_map["toolchain"], "1ce57f69d1e45024")
        self.assertEqual(e2e_map["lock"], env["LOCK"])
        self.assertEqual(e2e_map["driver"], env["DRIVER"])
        self.assertEqual(e2e_map["api_lock"], env["API_LOCK"])
        self.assertEqual(e2e_map["api_deps"], f"{e2e_map['api_toolchain']}-{env['API_LOCK']}")
        for field in ("toolchain", "driver", "lock", "api_lock", "api_toolchain", "api_deps", "prebuilt_pods", "sim_image",
                      "shell_key"):
            self.assertRegex(e2e_map[field], r"^[0-9a-f]{16}$|^[0-9a-f]{64}$|^[0-9a-f]{16}-[0-9a-f]{64}$", field)
            self.assertEqual(e2e_map[field], sim_map[field], field)
        # The native shell locator changes with every shell input in both workflows, never with the
        # Metro config, native-module podspec subset, API lockfile or runner image version alone.
        for shell in (script, sim_script):
            base = outputs(shell)
            for field in ("ImageOS", "DRIVER", "LOCK", "APP_JSON", "APP_CONFIG", "PKG_JSON", "SHELL_MODULES",
                          "SHELL_PLUGINS", "SHELL_ASSETS", "FINGERPRINT_SCRIPT"):
                changed = outputs(shell, **{field: "macos28" if field == "ImageOS" else "f" * 64})
                self.assertNotEqual(changed["shell_key"], base["shell_key"], field)
            for field in ("METRO_CFG", "MODULES_NATIVE", "API_LOCK", "ImageVersion"):
                changed = outputs(shell, **{field: "changed" if field == "ImageVersion" else "f" * 64})
                self.assertEqual(changed["shell_key"], base["shell_key"], field)
            # Absent optional plugins/ and assets/ hash to the literal 'none' and still key a shell.
            for field in ("SHELL_PLUGINS", "SHELL_ASSETS"):
                absent = outputs(shell, **{field: "none"})
                self.assertRegex(absent["shell_key"], r"^[0-9a-f]{16}$")
                self.assertEqual(outputs(shell, **{field: ""})["shell_key"], absent["shell_key"])
            # Missing or malformed shell inputs omit only shell_key; every other cache stays enabled.
            for field in ("PKG_JSON", "SHELL_MODULES", "FINGERPRINT_SCRIPT", "SHELL_PLUGINS", "SHELL_ASSETS"):
                for value in ("", "not-a-digest"):
                    if value == "" and field in ("SHELL_PLUGINS", "SHELL_ASSETS"):
                        continue
                    broken = outputs(shell, **{field: value})
                    self.assertNotIn("shell_key", broken, field)
                    self.assertEqual({k: v for k, v in base.items() if k != "shell_key"}, broken, field)
        # Only the launch simulator keys Metro; E2E never computes or restores it.
        self.assertRegex(sim_map["metro_key"], r"^[0-9a-f]{16}$")
        self.assertNotIn("metro_key", e2e_map)
        # Both workflows publish 'enabled', which gates read-only native shell reuse.
        self.assertEqual(sim_map["enabled"], "true")
        self.assertEqual(e2e_map["enabled"], "true")
        # A runner image rollout alone changes none of the shared cache keys in either workflow.
        for shell, base in ((script, e2e_map), (sim_script, sim_map)):
            rolled = outputs(shell, ImageVersion="20261201.0001.1")
            for field in ("toolchain", "prebuilt_pods", "api_toolchain", "api_deps", "api_lock", "driver",
                          *(("metro_key",) if "metro_key" in base else ())):
                self.assertEqual(rolled[field], base[field], field)
            self.assertNotEqual(outputs(shell, ImageOS="macos28")["toolchain"], base["toolchain"])
        # The Metro key tracks the lockfile, app identity and Babel/Metro config, never the toolchain or API lock.
        for field in ("LOCK", "APP_JSON", "APP_CONFIG", "METRO_CFG"):
            self.assertNotEqual(outputs(sim_script, **{field: "f" * 64})["metro_key"], sim_map["metro_key"], field)
        for field in ("MODULES_NATIVE", "API_LOCK", "DRIVER", "ImageOS", "ImageVersion"):
            changed = "macos28" if field == "ImageOS" else "changed" if field == "ImageVersion" else "f" * 64
            self.assertEqual(outputs(sim_script, **{field: changed})["metro_key"], sim_map["metro_key"], field)
        # Absent Babel/Metro config is the literal 'none' and never disables any cache.
        absent = outputs(sim_script, METRO_CFG="none")
        self.assertEqual(absent["enabled"], "true")
        self.assertEqual(absent["toolchain"], sim_map["toolchain"])
        self.assertEqual(outputs(sim_script, METRO_CFG="")["metro_key"], absent["metro_key"])
        for field in ("LOCK", "DRIVER", "API_LOCK", "APP_JSON", "APP_CONFIG", "MODULES_NATIVE", "ImageOS", "ImageVersion"):
            for shell in (script, sim_script):
                empty = subprocess.check_output(["bash", "-eo", "pipefail", "-c", shell],
                                                env={**env, field: ""}, text=True)
                self.assertEqual(empty, "", field)

    def test_e2e_build_step_guards_partial_restores_and_passes_jobs_2(self):
        import tempfile

        script = """python3() { printf '%s\\n' "MAESTRO_DIR=${LIFT_MAESTRO_CACHE_DIR:-}" "$@"; }\n""" + self.step_shell("Build once and run native journeys")
        with tempfile.TemporaryDirectory(prefix="e2e-wf-", dir=Path(__file__).parent) as folder:
            root = Path(folder) / ".lift-ios-cache"
            maestro_root = Path(folder) / ".lift-maestro-cache"
            env = {"HOME": folder, "GITHUB_WORKSPACE": folder, "SOURCE_SHA": "a" * 40,
                   "TOOLCHAIN": "known", "GITHUB_OUTPUT": "/dev/null"}

            def check(cache_enabled, maestro_enabled, prove=False, **changes):
                lines = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                env={**env, **changes}, text=True).splitlines()
                expected_maestro = f"MAESTRO_DIR={maestro_root}" if maestro_enabled else "MAESTRO_DIR="
                expected_cmd = ["source/apps/form/scripts/ci-ios-simulator.py", "--mode", "e2e",
                                "--source", "source", "--output", "evidence", "--scratch-parent", folder,
                                "--sha", env["SOURCE_SHA"], "--jobs", "2", "--cache-mode", "read"]
                if cache_enabled:
                    expected_cmd.extend(["--cache-root", str(root)])
                if prove:
                    expected_cmd.append("--prove-shell-on-miss")
                self.assertEqual(lines, [expected_maestro, *expected_cmd])
                # E2E proves only inside scratch and reuses only read-only: it never publishes a native shell.
                for forbidden in ("--save-shell-dir", "--save-e2e-shell-dir"):
                    self.assertNotIn(forbidden, lines)

            compiler = "lift-ios-xcas-v6-known-prev"
            pods = "lift-ios-pods-v1-0123456789abcdef"
            maestro = "lift-maestro-v1-2.11.0-5384593cb4e7a106"
            # Read-only Maestro consumer only exports LIFT_MAESTRO_CACHE_DIR on a verified hit.
            check(True, False)
            check(False, False, TOOLCHAIN="")
            # The expression is 'true' on a miss, including a skipped lookup on stacked PRs.
            check(True, False, prove=True, PROVE_SHELL="true")
            check(False, False, prove=True, PROVE_SHELL="true", TOOLCHAIN="")
            check(True, False, PROVE_SHELL="false")
            (root / "xcode-cas").mkdir(parents=True)
            check(False, False, COMPILER_MATCHED="")
            # The compiler CAS no longer carries Metro, so xcode-cas alone is the compiler cache.
            check(True, False, COMPILER_MATCHED=compiler)
            (root / "prebuilt-pods").mkdir()
            check(False, False, COMPILER_MATCHED=compiler, PREBUILT_PODS_MATCHED="")
            check(False, False, COMPILER_MATCHED=compiler, PREBUILT_PODS_MATCHED=pods)
            (root / "expo-modules-jsi").mkdir()
            check(True, False, COMPILER_MATCHED=compiler, PREBUILT_PODS_MATCHED=pods)
            # A leftover sim-image directory no longer affects cache usability or driver flags.
            (root / "sim-image").mkdir()
            check(True, False, COMPILER_MATCHED=compiler, PREBUILT_PODS_MATCHED=pods)
            # E2E never reads or requires Metro: a stray metro-cache directory is not part of the cache root.
            (root / "metro-cache").mkdir()
            check(True, False, COMPILER_MATCHED=compiler, PREBUILT_PODS_MATCHED=pods)
            maestro_root.mkdir()
            check(True, False, COMPILER_MATCHED=compiler, PREBUILT_PODS_MATCHED=pods, MAESTRO_MATCHED="")
            check(True, True, COMPILER_MATCHED=compiler, PREBUILT_PODS_MATCHED=pods, MAESTRO_MATCHED=maestro)
            for name in ("npm", "cocoapods", "react-native", "expo-template"):
                (root / name).mkdir()
            check(True, True, COMPILER_MATCHED=compiler, PREBUILT_PODS_MATCHED=pods,
                  DOWNLOAD_MATCHED="lift-ios-deps-v3-known-prev", MAESTRO_MATCHED=maestro)

    def test_e2e_hands_only_an_exact_restored_shell_to_the_driver_and_clears_partial_ones(self):
        import os
        import tempfile

        script = """python3() { printf '%s\\n' "$@"; }\n""" + self.step_shell("Build once and run native journeys")
        step = E2E.split("      - name: Build once and run native journeys\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("PROVE_SHELL: ${{ steps.shell_e2e_cache.outputs.cache-hit != 'true' }}\n", step)
        self.assertIn("SHELL_REUSE: ${{ steps.cache_keys.outputs.enabled == 'true' && "
                      "steps.cache_keys.outputs.shell_key != '' }}\n", step)
        self.assertIn("SHELL_HIT: ${{ steps.shell_e2e_cache.outputs.cache-hit }}\n", step)
        with tempfile.TemporaryDirectory(prefix="e2e-shell-", dir=Path(__file__).parent) as folder:
            root = Path(folder) / ".lift-ios-cache"
            shell_dir = root / "shell-e2e"
            compiler_dir = root / "xcode-cas"
            env = {"HOME": folder, "GITHUB_WORKSPACE": folder, "SOURCE_SHA": "a" * 40,
                   "TOOLCHAIN": "known", "GITHUB_OUTPUT": "/dev/null"}
            use = ["--use-shell", "--shell-cache", str(shell_dir)]

            def run(**changes):
                lines = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                env={**env, **changes}, text=True).splitlines()
                tail = lines[lines.index("read") + 1:]
                return [arg for arg in tail if arg not in ("--cache-root", str(root))]

            # Reuse needs an enabled, keyed run; a hit keeps the restored shell for the driver to verify.
            self.assertEqual(run(), [])
            self.assertEqual(run(SHELL_REUSE="false", SHELL_HIT="true"), [])
            self.assertEqual(run(SHELL_REUSE="true", SHELL_HIT="true"), use)
            self.assertEqual(run(SHELL_REUSE="true", PROVE_SHELL="true"), ["--prove-shell-on-miss", *use])
            shell_dir.mkdir(parents=True)
            (shell_dir / "shell.tar.gz").write_bytes(b"restored")
            compiler_dir.mkdir()
            self.assertEqual(run(SHELL_REUSE="true", SHELL_HIT="true"), use)
            self.assertTrue((shell_dir / "shell.tar.gz").is_file())
            # A miss leaves no partial extraction behind, and never touches the other caches.
            self.assertEqual(run(SHELL_REUSE="true", SHELL_HIT="false", PROVE_SHELL="true"),
                             ["--prove-shell-on-miss", *use])
            self.assertFalse(os.path.lexists(shell_dir))
            self.assertTrue(compiler_dir.is_dir())
            # A symlinked or non-directory shell path is removed without following it, even on a hit.
            real = Path(folder) / "real-shell"
            real.mkdir()
            (real / "keep").write_text("outside")
            shell_dir.symlink_to(real)
            self.assertEqual(run(SHELL_REUSE="true", SHELL_HIT="true"), use)
            self.assertFalse(os.path.lexists(shell_dir))
            self.assertTrue((real / "keep").is_file())
            shell_dir.write_text("not a directory")
            self.assertEqual(run(SHELL_REUSE="true", SHELL_HIT="true"), use)
            self.assertFalse(os.path.lexists(shell_dir))
            # A symlinked cache root disables shell reuse along with the cache root.
            moved = Path(folder) / "real-root"
            root.rename(moved)
            root.symlink_to(moved)
            self.assertEqual(run(SHELL_REUSE="true", SHELL_HIT="true"), [])

    def test_e2e_api_npm_cache_is_optional_and_only_a_verified_directory_survives(self):
        import tempfile

        script = """python3() { printf '%s\\n' "$@"; }\n""" + self.step_shell("Build once and run native journeys")
        with tempfile.TemporaryDirectory(prefix="e2e-api-npm-", dir=Path(__file__).parent) as folder:
            root = Path(folder) / ".lift-ios-cache"
            api_npm = root / "api-npm"
            env = {"HOME": folder, "GITHUB_WORKSPACE": folder, "SOURCE_SHA": "a" * 40,
                   "TOOLCHAIN": "known", "GITHUB_OUTPUT": "/dev/null"}
            matched = "lift-ios-api-deps-v1-0123456789abcdef-" + "a" * 64

            def run(**changes):
                return subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                               env={**env, **changes}, text=True).splitlines()

            # No cache root yet: nothing to restore, nothing to clear, and E2E still runs.
            self.assertIn("--cache-mode", run())
            root.mkdir()
            self.assertIn("--cache-root", run())
            # A verified restore is kept for the API install without ever gating the other caches.
            api_npm.mkdir()
            (api_npm / "_cacache").mkdir()
            (api_npm / "_cacache/entry").write_text("tarball")
            self.assertIn("--cache-root", run(API_DEPS_MATCHED=matched))
            self.assertTrue((api_npm / "_cacache/entry").is_file())
            # A miss that left a partial extraction behind is cleared; the cache root itself stays usable.
            self.assertIn("--cache-root", run(API_DEPS_MATCHED=""))
            self.assertFalse(api_npm.exists())
            self.assertIn("--cache-root", run(API_DEPS_MATCHED=""))
            self.assertFalse(api_npm.exists())
            self.assertTrue(root.is_dir())
            # A restore reported without a directory is harmless; a symlink is removed without following it.
            run(API_DEPS_MATCHED=matched)
            self.assertFalse(api_npm.exists())
            outside = Path(folder) / "outside"
            outside.mkdir()
            (outside / "keep").write_text("untouched")
            api_npm.symlink_to(outside)
            run(API_DEPS_MATCHED=matched)
            self.assertFalse(api_npm.exists() or api_npm.is_symlink())
            self.assertEqual((outside / "keep").read_text(), "untouched")
            # A symlinked cache root is never entered or modified.
            real = Path(folder) / "real-root"
            real.mkdir()
            (real / "api-npm").mkdir()
            root.rmdir()
            root.symlink_to(real)
            self.assertNotIn("--cache-root", run(API_DEPS_MATCHED=""))
            self.assertTrue((real / "api-npm").is_dir())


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


class TierOneSimulatorCacheContractTests(unittest.TestCase):
    def test_only_seed_lookup_checks_precede_publication_and_e2e_never_looks_up(self):
        seed = SIMULATOR.split("      - name: Check verified Maestro CLI cache\n", 1)[1].split("\n      - ", 1)[0]
        api_seed = SIMULATOR.split("      - name: Check verified E2E API npm cache\n", 1)[1].split("\n      - ", 1)[0]
        consumer = E2E.split("      - name: Restore verified Maestro CLI cache\n", 1)[1].split("\n      - ", 1)[0]
        api_consumer = E2E.split("      - name: Restore verified E2E API npm cache\n", 1)[1].split("\n      - ", 1)[0]
        for lookup in (seed, api_seed):
            self.assertIn("          lookup-only: true", lookup.splitlines())
            self.assertIn("github.job == 'seed'", lookup)
        # Two seed-only publication lookups plus the seed's two exact native shell locators; E2E never
        # looks up without downloading (its native shell is an exact-key read-only restore).
        self.assertEqual(SIMULATOR.count("lookup-only: true"), 4)
        self.assertEqual(E2E.count("lookup-only:"), 0)
        self.assertNotIn("lookup-only:", consumer)
        self.assertNotIn("lookup-only:", api_consumer)
        # The API lookup is exact-key so a prefix hit can never suppress publishing a new lockfile's tarballs.
        self.assertNotIn("restore-keys:", api_seed)
        self.assertIn("restore-keys:", api_consumer)

    def test_native_shells_are_exact_key_seed_published_and_reused_only_by_read_only_consumers(self):
        def step(workflow, name):
            return workflow.split(f"      - name: {name}\n", 1)[1].split("\n      - ", 1)[0]

        sim_launch = step(SIMULATOR, "Check verified launch native shell")
        sim_e2e = step(SIMULATOR, "Check verified E2E native shell")
        sim_restore = step(SIMULATOR, "Restore verified launch native shell")
        e2e_restore = step(E2E, "Restore verified E2E native shell")
        # The seed only looks its exact keys up; it always builds in full and publishes misses.
        for lookup, key in ((sim_launch, "lift-ios-shell-v1-launch-"), (sim_e2e, "lift-ios-shell-v1-e2e-")):
            self.assertIn("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9", lookup)
            self.assertIn("          lookup-only: true", lookup.splitlines())
            self.assertIn(key + "${{ steps.cache_keys.outputs.shell_key }}\n", lookup)
            self.assertNotIn("restore-keys:", lookup)
            self.assertIn("if: ${{ github.job == 'seed' && steps.cache_keys.outputs.shell_key != '' }}\n", lookup)
        # Consumers download exactly one key: no lookup-only, no restore-keys prefix, never in seed.
        for restore in (sim_restore, e2e_restore):
            self.assertIn("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9", restore)
            self.assertNotIn("lookup-only:", restore)
            self.assertNotIn("restore-keys:", restore)
        self.assertIn("id: shell_launch_restore\n", sim_restore)
        self.assertIn("if: ${{ github.job != 'seed' && steps.cache_keys.outputs.shell_key != '' }}\n", sim_restore)
        self.assertIn("path: *shell_launch_path\n", sim_restore)
        self.assertIn("key: *shell_launch_key", sim_restore)
        self.assertIn("id: shell_e2e_cache\n", e2e_restore)
        self.assertIn("if: steps.cache_keys.outputs.shell_key != ''\n", e2e_restore)
        self.assertIn("path: ~/.lift-ios-cache/shell-e2e\n", e2e_restore)
        self.assertIn("          key: lift-ios-shell-v1-e2e-${{ steps.cache_keys.outputs.shell_key }}", e2e_restore.splitlines())
        for workflow in (SIMULATOR, E2E):
            # Exact key only: no shell key ever appears as a restore-keys prefix.
            self.assertEqual(re.findall(r"^            (lift-ios-shell-[^\n]+)$", workflow, re.M), [])
            self.assertEqual(workflow.count("restore-keys:"), 3)
            # The shell directory is never part of the cache root's readiness contract.
            self.assertNotIn("cache_dir_ready shell", workflow)
            # Reuse is read-only, keyed and enabled; the driver verifies and falls back on any mismatch.
            self.assertEqual(workflow.count("--use-shell --shell-cache"), 1)
            self.assertIn('rm -rf -- "$shell_dir"\n', workflow)
        self.assertIn("SHELL_REUSE: ${{ github.job != 'seed' && steps.cache_keys.outputs.enabled == 'true' && "
                      "steps.cache_keys.outputs.shell_key != '' }}\n", SIMULATOR)
        self.assertIn('if [[ "$JOB_NAME" != "seed" && "$SHELL_REUSE" == "true" ', SIMULATOR)
        self.assertIn("PROVE_SHELL: ${{ steps.shell_launch_lookup.outputs.cache-hit != 'true' && "
                      "steps.shell_launch_restore.outputs.cache-hit != 'true' }}\n", SIMULATOR)
        self.assertEqual(E2E.count("lift-ios-shell-v1-"), 1)
        self.assertNotIn("~/.lift-ios-cache/shell-launch", E2E)
        # Only seed's exact-key misses with complete staged shells are saved, after the build succeeded.
        saves = [s for s in SIMULATOR.split("\n      - ") if "uses: actions/cache/save@" in s and "shell_" in s]
        self.assertEqual(len(saves), 2)
        for save, kind in zip(saves, ("launch", "e2e")):
            self.assertIn(f"path: *shell_{kind}_path\n", save)
            self.assertIn(f"key: *shell_{kind}_key", save)
            self.assertIn(f"if: ${{{{ success() && github.job == 'seed' && steps.cache_keys.outputs.enabled == 'true' && "
                          f"steps.shell_{kind}_lookup.outputs.cache-hit != 'true' && "
                          f"steps.shell_prepare.outputs.{kind}_ready == 'true' }}}}", save)
            self.assertLess(SIMULATOR.index("id: native_build"), SIMULATOR.index(save))
        driver = (ROOT / "apps/form/scripts/ci-ios-simulator.py").read_text()
        for flag in ("'--prove-shell-on-miss'", "'--save-shell-dir'", "'--save-e2e-shell-dir'",
                     "'--use-shell'", "'--shell-cache'"):
            self.assertIn(flag, driver)
        # The driver refuses reuse outside the read-only cache mode.
        self.assertIn("if use_shell and cache_mode != 'read':", driver)

    def test_pinned_driver_keeps_existing_compiler_and_pod_cache_keys(self):
        import hashlib
        import os

        driver = ROOT / "apps/form/scripts/ci-ios-simulator.py"

        def hash_files(raw_digest):
            return hashlib.sha256(raw_digest).hexdigest()

        base = hash_files(bytes.fromhex("955028fc9a59659a60bad77556f88b11a06c11582cf934405c7b6492a45e071c"))
        data = driver.read_bytes()
        changed = hash_files(hashlib.sha256(data).digest())
        pin = re.search(rb"(?m)^PREBUILT_COMPATIBILITY_REVISION_SHA256 = '([0-9a-f]{64})'$", data)
        normalized = data[:pin.start(1)] + b"0" * 64 + data[pin.end(1):]
        # Any subsequent driver revision must resume using its own digest.
        expected = base if hashlib.sha256(normalized).hexdigest().encode() == pin[1] else changed
        self.assertNotEqual(base, changed)
        tools = """
          xcodebuild() { printf 'Xcode 27.0\nBuild version 27A266a\n'; }
          xcrun() { echo 27.0; }
          node() { echo v24.22.3; }
          pod() { echo 1.17.0; }
        """
        env = {"PATH": os.environ["PATH"], "GITHUB_OUTPUT": "/dev/stdout", "ImageOS": "macos27",
               "ImageVersion": "20261123.0387.2", "LOCK": "1" * 64, "API_LOCK": "3" * 64,
               "APP_JSON": "4" * 64, "APP_CONFIG": "5" * 64, "MODULES_NATIVE": "6" * 64,
               "METRO_CFG": "7" * 64, "SIM_DRIVER": str(driver), "PKG_JSON": "8" * 64,
               "SHELL_MODULES": "9" * 64, "SHELL_PLUGINS": "none", "SHELL_ASSETS": "b" * 64,
               "FINGERPRINT_SCRIPT": "c" * 64}

        def without_shell_key(output):
            lines = output.splitlines(keepends=True)
            shell = [line for line in lines if line.startswith(b"shell_key=")]
            self.assertEqual(len(shell), 1)
            return b"".join(line for line in lines if not line.startswith(b"shell_key=")), shell[0]

        for workflow in (SIMULATOR, E2E):
            step = workflow.split("      - name: Cache key inputs\n", 1)[1].split("\n      - ", 1)[0]
            script = tools + "\n".join(line[10:] for line in step.split("\n        run: |\n", 1)[1].splitlines())
            expected_output = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                      env={**env, "DRIVER": expected})
            new_output = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                 env={**env, "DRIVER": changed})
            # The pinned compiler and pod keys stay identical; the shell locator tracks the exact driver bytes.
            new_keys, new_shell = without_shell_key(new_output)
            expected_keys, expected_shell = without_shell_key(expected_output)
            self.assertEqual(new_keys, expected_keys)
            self.assertIn(f"driver={expected}\n".encode(), new_output)
            if expected != changed:
                self.assertNotEqual(new_shell, expected_shell)


if __name__ == "__main__":
    unittest.main()
