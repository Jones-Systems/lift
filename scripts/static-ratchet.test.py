"""Planted-fault, precision, baseline and scope checks for the static ratchet."""

import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("static-ratchet.py")
SPEC = importlib.util.spec_from_file_location("static_ratchet", SCRIPT)
ratchet = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ratchet)
ROOT = Path(__file__).resolve().parent.parent

# One planted violation per rule: (path, source, line of the finding).
PLANTED = {
    "py-bare-except": ("scripts/tool.py", "try:\n    run()\nexcept:\n    pass\n", 3),
    "py-duplicate-dict-key": ("scripts/tool.py", "LIMITS = {\n    'a': 1,\n    'b': 2,\n    'a': 3,\n}\n", 4),
    "py-eval-exec": ("scripts/tool.py", "import sys\n\nvalue = eval(sys.argv[1])\n", 3),
    "py-mutable-default": ("scripts/tool.py", "def collect(item, seen=[]):\n    seen.append(item)\n    return seen\n", 1),
    "py-shell-true": ("scripts/tool.py", "import subprocess\n\nsubprocess.run(\n    'ls', shell=True)\n", 4),
    "py-syntax-error": ("scripts/tool.py", "def broken(:\n    pass\n", 1),
    "js-empty-catch": ("apps/form/src/load.ts", "export function load() {\n  try { run(); } catch {}\n}\n", 2),
    "js-eval": ("services/api/src/run.ts", "export const run = (text: string) =>\n  eval(text);\n", 2),
    "js-new-function": ("packages/adapter/src/load.mjs", "export const load = code =>\n  new Function('exports', code);\n", 2),
    "test-only": ("services/api/tests/focus.test.ts", "import { test } from 'node:test';\n\ntest.only('focused', () => {});\n", 3),
    "test-skip": ("apps/form/src/api/tests/skip.test.cjs", "const { test } = require('node:test');\ntest.skip('later', () => {});\n", 2),
    "ts-as-any": ("apps/form/src/cast.ts", "const value: unknown = 1;\nexport const cast = value as any;\n", 2),
    "ts-ignore": ("apps/form/src/ignore.ts", "// @ts-ignore\nexport const count: number = 'one';\n", 1),
    "ts-nocheck": ("services/api/src/legacy.ts", "/* @ts-nocheck */\nexport const legacy = 1;\n", 1),
}

# Prose, strings, templates, regular expressions and lookalike names that no rule may count.
NEAR_MISSES = {
    "scripts/clean.py": (
        "import ast\nimport subprocess\n\n"
        "def run(command, extra=None, pair=(), *, label='except:'):\n"
        "    try:\n        subprocess.run(command, shell=False, check=True)\n"
        "    except (OSError, subprocess.SubprocessError):\n        raise\n"
        "    return ast.literal_eval('{\"a\": 1}'), {'a': 1, 'b': 2, **(extra or {})}, 'eval(x) exec(y)'\n"),
    "apps/form/src/clean.ts": (
        "// Do not cast values as any; never use @ts-ignore or @ts-nocheck in prose.\n"
        "// @ts-expect-error documented and checked by the compiler\n"
        "const text = 'value as any';\nconst quoted = \"test.only( eval( new Function(\";\n"
        "const template = `as any ${'eval('} test.skip( catch {}`;\n"
        "const pattern = /as any|test\\.only\\(|catch \\{\\}/g;\n"
        "const ratio = total / count / 2; const anyValue = ratio as unknown as number;\n"
        "export function guarded(promise: Promise<void>) {\n"
        "  promise.catch(() => {});\n  try { evaluate(); isFunction(text); } catch { /* best effort: cleanup only */ }\n"
        "  try { run(); } catch (error) {\n    // Observer failures cannot change the recorded outcome.\n  }\n"
        "  return options.only || describe.skipIf || t.skip() || runner.eval(text);\n}\n"),
    "apps/form/src/api/tests/loader.test.cjs": (
        "// Test harnesses load transpiled modules with new Function.\n"
        "new Function('require', 'module', 'exports', code)(require, module, module.exports);\n"),
}


def write_tree(root, files):
    for relative, content in files.items():
        path = root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content)


def baseline_text(rules):
    return ratchet.serialize_baseline(rules)


class StaticRatchetTests(unittest.TestCase):
    def tree(self, files, rules=None):
        temporary = tempfile.TemporaryDirectory(prefix="static-ratchet-")
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        write_tree(root, files)
        baseline = root / ratchet.DEFAULT_BASELINE
        baseline.parent.mkdir(parents=True, exist_ok=True)
        baseline.write_text(baseline_text(rules or {}))
        return root, baseline

    def run_main(self, root, *arguments, environment=None):
        out, err = io.StringIO(), io.StringIO()
        previous = dict(os.environ)
        try:
            os.environ.pop("CI", None)
            os.environ.update(environment or {})
            status = ratchet.main(["--root", str(root), *arguments], out, err)
        finally:
            os.environ.clear()
            os.environ.update(previous)
        return status, out.getvalue(), err.getvalue()

    def run_cli(self, root, *arguments):
        return subprocess.run([sys.executable, "-B", str(SCRIPT), "--root", str(root), *arguments],
                              capture_output=True, text=True, timeout=60)

    def test_every_rule_has_a_planted_case(self):
        self.assertEqual(set(PLANTED), set(ratchet.RULES))
        self.assertLessEqual(ratchet.ZERO_TOLERANCE, set(ratchet.RULES))
        self.assertLessEqual(ratchet.TEST_EXEMPT, set(ratchet.RULES))

    def test_each_planted_violation_fails_the_real_command_with_its_rule_and_line(self):
        for rule, (relative, source, line) in sorted(PLANTED.items()):
            with self.subTest(rule=rule):
                root, _ = self.tree({relative: source})
                completed = self.run_cli(root, "--json")
                self.assertEqual(completed.returncode, 1, completed.stderr)
                result = json.loads(completed.stdout)
                self.assertEqual(result["status"], "failed")
                self.assertEqual(result["findings"], [{"path": relative, "line": line, "rule": rule}])
                self.assertEqual(result["regressions"], [{"rule": rule, "path": relative, "allowed": 0,
                                                          "found": 1, "lines": [line]}])
                self.assertEqual(result["rule_totals"][rule], 1)
                human = self.run_cli(root)
                self.assertEqual(human.returncode, 1)
                self.assertIn(f"NEW {rule}", human.stderr)
                self.assertIn(f"{relative}:{line}", human.stderr)

    def test_baselined_count_passes_and_one_more_fails(self):
        for rule, (relative, source, line) in sorted(PLANTED.items()):
            if rule in ratchet.ZERO_TOLERANCE:
                continue
            with self.subTest(rule=rule):
                root, baseline = self.tree({relative: source}, {rule: {relative: 1}})
                self.assertEqual(self.run_main(root)[0], 0)
                write_tree(root, {relative: source + "\n" + source})
                status, _, err = self.run_main(root)
                self.assertEqual(status, 1)
                self.assertIn("(2 found, 1 allowed)", err)

    def test_zero_tolerance_rules_cannot_be_baselined(self):
        for rule in sorted(ratchet.ZERO_TOLERANCE):
            with self.subTest(rule=rule):
                relative, source, _ = PLANTED[rule]
                root, _ = self.tree({relative: source}, {rule: {relative: 1}})
                status, _, err = self.run_main(root)
                self.assertEqual(status, 2)
                self.assertIn(f"may not allow zero-tolerance rule {rule}", err)

    def test_near_misses_in_prose_strings_templates_and_lookalikes_are_not_counted(self):
        root, _ = self.tree(NEAR_MISSES)
        status, out, err = self.run_main(root, "--json")
        self.assertEqual(status, 0, err)
        result = json.loads(out)
        self.assertEqual(result["findings"], [])
        self.assertEqual(result["scanned_files"], {"python": 1, "script": 2, "total": 3})

    def test_code_inside_template_substitutions_is_still_checked(self):
        source = ("export const a = `plain ${value as any} text`;\n"
                  "export const b = `outer ${`inner ${eval(code)}`} ${{ key: 1 }.key}`;\n"
                  "export const c = `${'}'}` + (x as any);\n"
                  "export const d = `${ { a: 1 }.a + (x as any) } text`;\n")
        found = ratchet.script_findings(source, "apps/form/src/template.ts")
        self.assertEqual(sorted(found), [(1, "ts-as-any"), (2, "js-eval"), (3, "ts-as-any"), (4, "ts-as-any")])

    def test_lexer_keeps_line_numbers_and_tells_regex_from_division(self):
        source = ("/* block\n   comment */ const r = /\\/as any[/]/;\n"
                  "const d = width / 2 / scale;\n"
                  "const s = `multi\nline as any\n`;\n"
                  "function f() { return /test.only(/.test(s) }\n"
                  "const late = value as any;\n")
        code, comments = ratchet.lex_script(source)
        self.assertEqual(len(code), len(source))
        self.assertEqual(code.count("\n"), source.count("\n"))
        self.assertEqual(comments, [(0, source.index("*/") + 2)])
        self.assertIn("width / 2 / scale", code)
        self.assertNotIn("as any[", code)
        self.assertEqual(ratchet.script_findings(source, "apps/form/src/lexer.ts"), [(8, "ts-as-any")])

    def test_empty_catch_variants(self):
        source = ("try { a(); } catch {}\n"
                  "try { a(); } catch (error: unknown) {\n\n}\n"
                  "try { a(); } catch ({ message }) {}\n"
                  "try { a(); } catch (error) { // documented\n}\n"
                  "try { a(); } catch { report(); }\n")
        self.assertEqual(ratchet.script_findings(source, "services/api/src/catch.ts"),
                         [(1, "js-empty-catch"), (2, "js-empty-catch"), (5, "js-empty-catch")])

    def test_python_rule_variants(self):
        source = ("import builtins, collections, subprocess\n"
                  "def a(x={}): pass\n"
                  "def b(*, x=set()): pass\n"
                  "f = lambda x=collections.defaultdict(list): x\n"
                  "async def c(x=[i for i in range(2)]): pass\n"
                  "builtins.exec('pass')\n"
                  "subprocess.Popen(['ls'], shell=flag)\n"
                  "KEYS = {1: 'one', True: 'true', NAME: 1, NAME: 2, (1, 2): 3, (1, 2): 4}\n"
                  "try:\n    pass\nexcept:\n    pass\n")
        self.assertEqual(sorted(ratchet.python_findings(source.encode(), "scripts/variants.py")), [
            (2, "py-mutable-default"), (3, "py-mutable-default"), (4, "py-mutable-default"),
            (5, "py-mutable-default"), (6, "py-eval-exec"), (7, "py-shell-true"),
            (8, "py-duplicate-dict-key"), (8, "py-duplicate-dict-key"), (8, "py-duplicate-dict-key"),
            (11, "py-bare-except")])

    def test_dynamic_code_loader_is_allowed_only_in_test_paths(self):
        loader = "new Function('require', 'module', 'exports', code)(require, module, module.exports);\n"
        for relative, expected in (("apps/form/src/api/tests/x.test.cjs", []),
                                   ("apps/form/src/body/__tests__/fixture.cjs", []),
                                   ("services/api/tests/helpers/load.ts", []),
                                   ("apps/form/src/api/load.cjs", [(1, "js-new-function")]),
                                   ("apps/form/scripts/load.mjs", [(1, "js-new-function")])):
            with self.subTest(path=relative):
                self.assertEqual(ratchet.script_findings(loader, relative), expected)

    def test_moving_a_violation_to_another_file_fails_both_ways(self):
        relative, source, _ = PLANTED["ts-as-any"]
        root, _ = self.tree({"apps/form/src/other.ts": source, relative: "export {};\n"}, {"ts-as-any": {relative: 1}})
        status, out, _ = self.run_main(root, "--json")
        self.assertEqual(status, 1)
        result = json.loads(out)
        self.assertEqual([(item["path"], item["found"], item["allowed"]) for item in result["regressions"]],
                         [("apps/form/src/other.ts", 1, 0)])
        self.assertEqual(result["stale_baseline"], [{"rule": "ts-as-any", "path": relative, "allowed": 1, "found": 0}])

    def test_removed_violation_fails_until_update_lowers_the_exact_baseline(self):
        relative, source, _ = PLANTED["js-empty-catch"]
        root, baseline = self.tree({relative: source, "apps/form/src/kept.ts": source},
                                   {"js-empty-catch": {relative: 2, "apps/form/src/kept.ts": 1}, "ts-as-any": {relative: 1}})
        status, _, err = self.run_main(root)
        self.assertEqual(status, 1)
        self.assertIn(f"STALE js-empty-catch: {relative} (1 found, 2 allowed)", err)
        self.assertIn("--update-baseline", err)
        status, out, _ = self.run_main(root, "--update-baseline")
        self.assertEqual(status, 0)
        self.assertIn("Lowered scripts/static-ratchet-baseline.json by 2 to 2 baselined violations", out)
        self.assertEqual(baseline.read_text(), baseline_text(
            {"js-empty-catch": {"apps/form/src/kept.ts": 1, relative: 1}}))
        self.assertEqual(self.run_main(root)[0], 0)

    def test_update_never_raises_an_allowance_and_is_refused_under_ci(self):
        relative, source, _ = PLANTED["ts-as-any"]
        root, baseline = self.tree({relative: source + source}, {"ts-as-any": {relative: 1}})
        before = baseline.read_bytes()
        status, _, err = self.run_main(root, "--update-baseline")
        self.assertEqual(status, 1)
        self.assertIn("never raises an allowance", err)
        self.assertEqual(baseline.read_bytes(), before)
        write_tree(root, {relative: "export {};\n"})
        status, _, err = self.run_main(root, "--update-baseline", environment={"CI": "1"})
        self.assertEqual(status, 2)
        self.assertIn("refused under CI", err)
        self.assertEqual(baseline.read_bytes(), before)

    def test_invalid_baselines_fail_closed(self):
        relative = "apps/form/src/cast.ts"
        valid = json.loads(baseline_text({"ts-as-any": {relative: 1}}))
        cases = {
            "missing": None,
            "not json": "{",
            "wrong schema": {**valid, "schema": "other/v1"},
            "extra key": {**valid, "note": "x"},
            "unknown rule": {**valid, "rules": {"no-such-rule": {relative: 1}}},
            "zero count": {**valid, "total": 0, "rules": {"ts-as-any": {relative: 0}}},
            "boolean count": {**valid, "rules": {"ts-as-any": {relative: True}}},
            "string count": {**valid, "rules": {"ts-as-any": {relative: "1"}}},
            "total mismatch": {**valid, "total": 5},
            "boolean total": {**valid, "total": True},
            "absolute path": {**valid, "rules": {"ts-as-any": {"/etc/x.ts": 1}}},
            "parent path": {**valid, "rules": {"ts-as-any": {"apps/../x.ts": 1}}},
            "out of scope": {**valid, "rules": {"ts-as-any": {"README.md": 1}}},
            "dependency tree": {**valid, "rules": {"ts-as-any": {"apps/form/node_modules/x/index.js": 1}}},
        }
        for name, content in cases.items():
            with self.subTest(case=name):
                root, baseline = self.tree({relative: "export const cast = value as any;\n"})
                if content is None:
                    baseline.unlink()
                else:
                    baseline.write_text(content if isinstance(content, str) else json.dumps(content))
                status, out, err = self.run_main(root, "--json")
                self.assertEqual(status, 2, err)
                self.assertEqual(out, "")
                self.assertIn("Static ratchet baseline", err)

    def test_empty_scope_is_refused(self):
        root, _ = self.tree({"README.md": "eval(x)\n", "apps/form/assets/data.json": "{}\n"})
        status, _, err = self.run_main(root)
        self.assertEqual(status, 2)
        self.assertIn("refusing an empty scope", err)

    def test_dependency_build_dot_and_native_trees_are_outside_scope(self):
        violation = "export const v = value as any;\n"
        root, _ = self.tree({
            "apps/form/src/clean.ts": "export const v = 1;\n",
            "apps/form/node_modules/pkg/index.js": violation,
            "services/api/dist/server.js": violation,
            "apps/form-website/build/app.js": violation,
            "packages/adapter/coverage/report.js": violation,
            "services/api/.scratch/run.ts": violation,
            "scripts/__pycache__/tool.py": "try:\n    pass\nexcept:\n    pass\n",
            "apps/form/ios/Pods/x.js": violation,
            "apps/form/android/app/x.js": violation,
            "apps/form/evidence/x.js": violation,
            "design/tokens.ts": violation,
            "apps/form/src/notes.md": violation,
        })
        outside = root.parent / (root.name + "-outside.ts")
        outside.write_text(violation)
        self.addCleanup(outside.unlink)
        (root / "apps/form/src/linked.ts").symlink_to(outside)
        status, out, err = self.run_main(root, "--json")
        self.assertEqual(status, 0, err)
        self.assertEqual(json.loads(out)["scanned_files"]["total"], 1)

    @unittest.skipUnless(shutil.which("git"), "git is unavailable")
    def test_git_checkout_scope_is_tracked_and_unignored_files(self):
        violation = "export const v = value as any;\n"
        root, _ = self.tree({"apps/form/src/kept.ts": violation, "apps/form/src/ignored.ts": violation,
                             "apps/form/.gitignore": "src/ignored.ts\n"})
        subprocess.run(["git", "init", "-q", str(root)], check=True, capture_output=True, timeout=60)
        self.assertEqual(ratchet.scan_paths(root), ["apps/form/src/kept.ts"])
        status, out, _ = self.run_main(root, "--json")
        self.assertEqual(status, 1)
        self.assertEqual([item["path"] for item in json.loads(out)["findings"]], ["apps/form/src/kept.ts"])

    def test_json_report_is_deterministic_and_location_free(self):
        files = {relative: source for relative, source, _ in PLANTED.values() if not relative.endswith(".py")}
        files.update({"scripts/a.py": PLANTED["py-bare-except"][1], "scripts/b.py": PLANTED["py-eval-exec"][1]})
        root, _ = self.tree(files)
        first, second = self.run_cli(root, "--json"), self.run_cli(root, "--json")
        self.assertEqual(first.returncode, 1)
        self.assertEqual(first.stdout, second.stdout)
        self.assertNotIn(str(root), first.stdout)
        result = json.loads(first.stdout)
        self.assertEqual(first.stdout, json.dumps(result, indent=2, sort_keys=True) + "\n")
        self.assertEqual(result["schema"], ratchet.REPORT_SCHEMA)
        self.assertEqual(sorted(result["rule_totals"]), sorted(ratchet.RULES))
        keys = [(item["path"], item["line"], item["rule"]) for item in result["findings"]]
        self.assertEqual(keys, sorted(keys))
        self.assertEqual(len(keys), len(files))

    def test_committed_baseline_is_valid_exact_shape_and_names_existing_files(self):
        path = ROOT / ratchet.DEFAULT_BASELINE
        rules = ratchet.read_baseline(path)
        self.assertEqual(path.read_text(), baseline_text(rules))
        self.assertFalse(set(rules) & ratchet.ZERO_TOLERANCE)
        for rule, files in rules.items():
            for relative in files:
                with self.subTest(rule=rule, path=relative):
                    self.assertTrue((ROOT / relative).is_file())

    @unittest.skipUnless((ROOT / ".git").exists() and shutil.which("git"), "needs the Git checkout")
    def test_no_tracked_source_is_hidden_by_scope_exclusions(self):
        listing = subprocess.check_output(["git", "ls-files", "-z", "--", *ratchet.SCAN_ROOTS], cwd=ROOT, timeout=60)
        tracked = [os.fsdecode(name) for name in listing.split(b"\0") if name]
        sources = [name for name in tracked if name.endswith(ratchet.PYTHON_SUFFIXES + ratchet.SCRIPT_SUFFIXES)]
        self.assertTrue(sources)
        self.assertEqual([name for name in sources if ratchet.excluded(name)], [])


if __name__ == "__main__":
    unittest.main()
