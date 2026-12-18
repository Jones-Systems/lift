"""Portable native input and workflow contracts; no product code is executed."""

import contextlib
import copy
import importlib.util
import io
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import textwrap
import unittest

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("native_impact", ROOT / "scripts/native-impact.py")
impact = importlib.util.module_from_spec(spec)
spec.loader.exec_module(impact)
WORKFLOW = (ROOT / impact.WORKFLOW).read_text()
FIXTURES = contextlib.ExitStack()


def git(repo, *args, data=None):
    with subprocess.Popen(["git", "-c", "commit.gpgsign=false", "-c",
                           "core.hooksPath=/dev/null", "-C", str(repo), *args], text=True,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE) as process:
        try:
            stdout, stderr = process.communicate(data, timeout=15)
        except BaseException:
            process.kill()
            process.wait()
            raise
        if process.returncode:
            raise subprocess.CalledProcessError(process.returncode, args, stdout, stderr)
        return stdout.strip()


class Fixture(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Build the same synthetic history once per class. Only the per-test
        # copies are ever passed to the observer or changed by a test.
        temp = tempfile.TemporaryDirectory(prefix="native-impact-seed-", dir=ROOT / "scripts")
        FIXTURES.callback(temp.cleanup)
        cls.addClassCleanup(temp.cleanup)
        cls.seed = Path(temp.name)
        source = cls.seed / "source"
        source.mkdir()
        git(source, "init", "--quiet", "--template=", "--initial-branch=fixture")
        git(source, "config", "user.email", "fixture@example.invalid")
        git(source, "config", "user.name", "Native fixture")
        cls.write(source, "apps/form/index.ts", "export const value = 1;\n")
        cls.write(source, "apps/form/package.json", '{"dependencies":{}}\n')
        cls.write(source, "apps/form/scripts/driver.py", "raise AssertionError('do not execute')\n")
        cls.write(source, "services/api/index.ts", "export {};\n")
        cls.write(source, ".gitattributes", "* text=auto\n")
        cls.write(source, impact.WORKFLOW, WORKFLOW)
        cls.write(source, impact.HELPER, (ROOT / impact.HELPER).read_text())
        cls.write(source, impact.TEST, "# fixture self-test\n")
        cls.base = cls.commit(source)
        cls.write(source, "head-only.txt", "head\n")
        cls.head = cls.commit(source)
        tooling = shutil.copytree(source, cls.seed / "tooling")
        cls.initial_merge = cls.commit_merge(tooling, cls.base, cls.head)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="native-impact-", dir=ROOT / "scripts")
        FIXTURES.callback(self.temp.cleanup)
        self.addCleanup(self.temp.cleanup)
        self.parent = Path(self.temp.name)
        self.source = shutil.copytree(self.seed / "source", self.parent / "source")
        self.tooling = shutil.copytree(self.seed / "tooling", self.parent / "tooling")
        self.env = {"SOURCE_SHA": self.head, "GITHUB_REPOSITORY": "Jones-Systems/lift",
                    "GITHUB_SHA": self.initial_merge, "GITHUB_WORKFLOW_SHA": self.initial_merge,
                    "GITHUB_EVENT_NAME": "pull_request", "GITHUB_REF": "refs/pull/42/merge",
                    "GITHUB_WORKFLOW_REF": "Jones-Systems/lift/" + impact.WORKFLOW + "@refs/pull/42/merge"}
        self.event = {"number": 42, "action": "synchronize", "pull_request": {
            "head": {"sha": self.head, "repo": {"full_name": "Jones-Systems/lift"}},
            "base": {"sha": self.base, "ref": "build/lift", "repo": {"full_name": "Jones-Systems/lift"}}}}

    @staticmethod
    def write(repo, path, text):
        target = repo / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text)

    @staticmethod
    def commit(repo):
        git(repo, "add", "--all")
        git(repo, "commit", "--quiet", "--allow-empty", "-m", "fixture", "--no-gpg-sign")
        return git(repo, "rev-parse", "HEAD")

    @staticmethod
    def commit_merge(tooling, base, head):
        git(tooling, "add", "--all")
        tree = git(tooling, "write-tree")
        sha = git(tooling, "commit-tree", tree, "-p", base, "-p", head, data="fixture merge\n")
        git(tooling, "update-ref", "HEAD", sha)
        return sha

    def merge(self):
        git(self.tooling, "fetch", "--quiet", str(self.source), self.env["SOURCE_SHA"])
        sha = self.commit_merge(self.tooling, self.base, self.env["SOURCE_SHA"])
        self.env.update(GITHUB_SHA=sha, GITHUB_WORKFLOW_SHA=sha)

    def source_changed(self):
        sha = self.commit(self.source)
        self.env["SOURCE_SHA"] = sha
        self.event["pull_request"]["head"]["sha"] = sha
        self.merge()

    def observe(self):
        return impact.observe(self.source, self.tooling, self.env, self.event,
                              self.tooling / impact.HELPER)

    def assert_full(self, result):
        self.assertEqual((result["mode"], result["identity_status"], result["reuse"]),
                         ("full", "unknown", "unknown"))

class IdentityTests(Fixture):
    def test_stable_domain_separated_and_explicit_provenance(self):
        result = self.observe()
        self.assert_full(result)
        self.assertRegex(result["input_digest"], r"^[0-9a-f]{64}$")
        self.assertEqual(result, self.observe())
        content = {key: value for key, value in result["record"].items() if key != "provenance"}
        self.assertEqual(result["input_digest"], impact.fingerprint(content))
        self.assertNotEqual(result["input_digest"], impact.fingerprint(content, b"other\0"))
        self.assertEqual(result["record_digest"], impact.fingerprint(result["record"], impact.RECORD_DOMAIN))
        self.assertEqual(result["record"]["provenance"]["source_sha"], self.env["SOURCE_SHA"])
        self.assertNotEqual(self.env["SOURCE_SHA"], self.env["GITHUB_SHA"])
        for section, key in (("provenance", "source_sha"), ("provenance", "tooling_sha"),
                             ("provenance", "workflow_sha"), ("provenance", "base_sha")):
            changed = copy.deepcopy(result["record"])
            changed[section][key] = "a" * 40
            self.assertNotEqual(result["record_digest"], impact.fingerprint(changed, impact.RECORD_DOMAIN))

    def test_same_content_across_heads_retains_fingerprint_and_changes_provenance(self):
        before = self.observe()
        self.write(self.source, "README.md", "docs only\n")
        self.source_changed()
        after = self.observe()
        self.assertEqual(before["input_digest"], after["input_digest"])
        self.assertNotEqual(before["record_digest"], after["record_digest"])
        self.assert_full(after)

    def test_every_input_changes_digest(self):
        for repo, path, key in (
                (self.source, "apps/form/index.ts", "head_app"),
                (self.source, ".gitattributes", "head_attributes"),
                (self.tooling, "apps/form/scripts/driver.py", "tooling_driver"),
                (self.tooling, impact.WORKFLOW, "tooling_workflow"),
                (self.tooling, impact.HELPER, "tooling_helper"),
                (self.tooling, impact.TEST, "tooling_self_test")):
            with self.subTest(path=path):
                before = self.observe()
                with (repo / path).open("a") as stream:
                    stream.write("\n# changed\n")
                self.source_changed() if repo == self.source else self.merge()
                after = self.observe()
                self.assert_full(after)
                self.assertTrue(after["input_digest"])
                self.assertNotEqual(before["input_digest"], after["input_digest"])
                self.assertNotEqual(before["record"]["inputs"][key], after["record"]["inputs"][key])

    def test_head_app_and_merge_tooling_are_not_conflated(self):
        before = self.observe()
        self.write(self.tooling, "apps/form/index.ts", "merge app is not the built app\n")
        self.write(self.source, "apps/form/scripts/driver.py", "head driver is not executed\n")
        self.source_changed()
        after = self.observe()
        self.assertEqual(before["record"]["inputs"]["tooling_driver"], after["record"]["inputs"]["tooling_driver"])
        self.assertEqual(after["record"]["inputs"]["head_app"]["oid"],
                         git(self.source, "rev-parse", "HEAD:apps/form"))
        self.assertNotEqual(after["record"]["inputs"]["head_app"]["oid"],
                            git(self.tooling, "rev-parse", "HEAD:apps/form"))

    def test_absent_attributes_are_distinct_from_empty(self):
        (self.source / ".gitattributes").unlink()
        self.source_changed()
        absent = self.observe()
        self.assert_full(absent)
        self.assertEqual(absent["record"]["inputs"]["head_attributes"]["state"], "absent")
        self.write(self.source, ".gitattributes", "")
        self.source_changed()
        self.assertNotEqual(absent["input_digest"], self.observe()["input_digest"])

    def test_bad_refs_events_and_provenance_fail_closed(self):
        for key, value in (("SOURCE_SHA", "missing"), ("SOURCE_SHA", "f" * 40),
                           ("GITHUB_SHA", self.base), ("GITHUB_WORKFLOW_SHA", self.base),
                           ("GITHUB_REF", "refs/heads/wrong"),
                           ("GITHUB_WORKFLOW_REF", "other/workflow@ref"),
                           ("GITHUB_REPOSITORY", "other/repo"), ("GITHUB_EVENT_NAME", "push"),
                           ("GITHUB_EVENT_NAME", "schedule")):
            with self.subTest(key=key, value=value):
                env = {**self.env, key: value}
                result = impact.observe(self.source, self.tooling, env, self.event)
                self.assert_full(result)
                self.assertEqual(result["input_digest"], "")
        for event in ({}, None, {"number": 42}, {**self.event, "action": "closed"}):
            self.assertEqual(impact.observe(self.source, self.tooling, self.env, event)["input_digest"], "")
        self.event["pull_request"]["base"]["sha"] = "e" * 40
        self.assertEqual(self.observe()["reason"], "merge-parent-mismatch")

    def test_manual_dispatch_still_full_with_explicit_source(self):
        self.env.update(GITHUB_EVENT_NAME="workflow_dispatch", GITHUB_REF="refs/heads/build/lift",
                        GITHUB_WORKFLOW_REF="Jones-Systems/lift/" + impact.WORKFLOW + "@refs/heads/build/lift")
        self.event = {"inputs": {"source_sha": self.env["SOURCE_SHA"]}}
        self.assert_full(self.observe())
        self.assertTrue(self.observe()["input_digest"])
        self.event = {"inputs": {}}
        self.assertEqual(self.observe()["input_digest"], "")
        self.event = {"inputs": []}
        self.assertEqual(self.observe()["input_digest"], "")

    def test_push_to_default_branch_computes_provenance_and_rejects_other_refs(self):
        sha = self.env["GITHUB_SHA"]
        env = {**self.env, "SOURCE_SHA": sha, "GITHUB_EVENT_NAME": "push",
               "GITHUB_REF": "refs/heads/build/lift",
               "GITHUB_WORKFLOW_REF": "Jones-Systems/lift/" + impact.WORKFLOW + "@refs/heads/build/lift"}
        event = {"ref": "refs/heads/build/lift", "after": sha}
        result = impact.observe(self.tooling, self.tooling, env, event, self.tooling / impact.HELPER)
        self.assert_full(result)
        self.assertRegex(result["input_digest"], r"^[0-9a-f]{64}$")
        self.assertEqual(result["record"]["provenance"]["event"], "push")
        for src_repo, bad_env, bad_event in (
                (self.tooling,
                 {**env, "GITHUB_REF": "refs/heads/work/topic",
                  "GITHUB_WORKFLOW_REF": "Jones-Systems/lift/" + impact.WORKFLOW + "@refs/heads/work/topic"},
                 {"ref": "refs/heads/work/topic", "after": sha}),
                (self.tooling, env, {"ref": "refs/heads/build/lift", "after": self.base}),
                (self.source, {**env, "SOURCE_SHA": self.head}, event)):
            failed = impact.observe(src_repo, self.tooling, bad_env, bad_event, self.tooling / impact.HELPER)
            self.assertEqual(failed["input_digest"], "")
            self.assertEqual(failed["reason"], "push-ref-mismatch")

    def test_missing_path_wrong_type_and_modes(self):
        target = self.tooling / impact.WORKFLOW
        target.unlink()
        self.merge()
        self.assertEqual(self.observe()["input_digest"], "")
        target.mkdir()
        (target / "nested").write_text("not a workflow")
        self.merge()
        self.assertEqual(self.observe()["input_digest"], "")
        (target / "nested").unlink()
        target.rmdir()
        target.write_text(WORKFLOW)
        target.chmod(0o755)
        self.merge()
        self.assertEqual(self.observe()["input_digest"], "")

    def test_symlink_and_submodule_fail_closed_without_reading_target(self):
        link = self.source / "apps/form/escape"
        link.symlink_to("/must-not-read-this")
        self.source_changed()
        self.assertEqual(self.observe()["reason"], "unsupported-tree-entry")
        link.unlink()
        self.source_changed()
        git(self.source, "update-index", "--add", "--cacheinfo", "160000," + self.base + ",apps/form/nested")
        git(self.source, "commit", "--quiet", "-m", "gitlink", "--no-gpg-sign")
        self.env["SOURCE_SHA"] = git(self.source, "rev-parse", "HEAD")
        self.event["pull_request"]["head"]["sha"] = self.env["SOURCE_SHA"]
        self.merge()
        self.assertEqual(self.observe()["input_digest"], "")

    def test_dirty_tooling_and_wrong_executing_helper(self):
        (self.tooling / impact.HELPER).write_text("raise AssertionError('never import')")
        self.assertEqual(self.observe()["reason"], "checkout-not-clean")
        self.merge()
        result = impact.observe(self.source, self.tooling, self.env, self.event, __file__)
        self.assertEqual(result["reason"], "helper-location-mismatch")

    def test_clean_checkout_filters_cannot_hide_different_tooling_bytes(self):
        # Git can consider CRLF checkout bytes clean under text normalization.
        self.write(self.tooling, ".gitattributes", "apps/form/scripts/driver.py text eol=crlf\n")
        self.merge()
        self.assertEqual(git(self.tooling, "status", "--porcelain"), "")
        driver = self.tooling / "apps/form/scripts/driver.py"
        driver.write_bytes(driver.read_bytes().replace(b"\n", b"\r\n"))
        git(self.tooling, "add", "apps/form/scripts/driver.py")
        self.assertEqual(git(self.tooling, "status", "--porcelain"), "")
        self.assertEqual(self.observe()["reason"], "tooling-driver-mismatch")

    def test_missing_app_and_helper_cannot_emit_fingerprint(self):
        helper = self.tooling / impact.HELPER
        helper.unlink()
        self.merge()
        self.assertEqual(self.observe()["input_digest"], "")
        self.write(self.tooling, impact.HELPER, (ROOT / impact.HELPER).read_text())
        for path in (self.source / "apps/form").rglob("*"):
            if path.is_file():
                path.unlink()
        self.source_changed()
        self.assertEqual(self.observe()["input_digest"], "")

    def test_dynamic_guard_escapes_never_authorize_reuse(self):
        # These are deliberately *not* claimed safe by a regex JS/config parser.
        for path, text in (
                ("package.json", '{"workspaces":["apps/*"]}'),
                ("apps/form/package.json", '{"dependencies":{"x":"file:../../outside"}}'),
                ("apps/form/package-lock.json", '{"packages":{"node_modules/x":{"link":true}}}'),
                ("apps/form/app.config.js", 'module.exports = require("../../outside");'),
                ("apps/form/metro.config.js", 'module.exports = {watchFolders:["../../"]};'),
                ("apps/form/index.ts", 'import {x} from "../../services/api";'),
                ("apps/form/escaped.ts", r'import x from "\u002e\u002e/outside";'),
                ("apps/form/computed.ts", 'require(variable); import(variable);'),
                ("apps/form/install.js", 'eval("require")(outside);'),
                ("services/api/package.json", '{"dependencies":{"x":"workspace:*"}}'),
                ("unknown-native-path/build.sh", "touch /must-not-execute")):
            with self.subTest(path=path):
                self.write(self.source, path, text)
                self.source_changed()
                result = self.observe()
                self.assert_full(result)
                self.assertEqual(result["reason"], "dependency-closure-unverified")

    def test_outputs_are_bounded_and_do_not_include_source(self):
        self.env.update(GITHUB_OUTPUT=str(self.parent / "outputs"),
                        GITHUB_STEP_SUMMARY=str(self.parent / "summary"))
        with contextlib.redirect_stdout(io.StringIO()):
            impact.emit(self.observe(), self.env)
        outputs = Path(self.env["GITHUB_OUTPUT"]).read_text()
        self.assertRegex(outputs, r"\Ainput_digest=[0-9a-f]{64}\nrecord_digest=[0-9a-f]{64}\nmode=full\nidentity_status=unknown\nreuse=unknown\n\Z")
        summary = Path(self.env["GITHUB_STEP_SUMMARY"]).read_text()
        self.assertNotIn("do not execute", summary)
        self.assertLess(len(summary), 8192)
        self.event["pull_request"]["base"]["ref"] = "bad\n```\nINJECTED=1"
        with contextlib.redirect_stdout(io.StringIO()) as captured:
            impact.emit(self.observe(), {})
        self.assertNotIn("INJECTED", captured.getvalue())

    def test_workflow_cli_reads_objects_and_emits_provenance(self):
        event = self.parent / "event.json"
        event.write_text(json.dumps(self.event))
        env = {**os.environ, **self.env, "GITHUB_EVENT_PATH": str(event),
               "GITHUB_OUTPUT": str(self.parent / "outputs"),
               "GITHUB_STEP_SUMMARY": str(self.parent / "summary")}
        process = subprocess.run([sys.executable, "-B", str(self.tooling / impact.HELPER),
                                  "--source", str(self.source), "--tooling", str(self.tooling)],
                                 env=env, text=True, capture_output=True, check=True, timeout=30)
        self.assertEqual(json.loads(process.stdout), self.observe())


class ShadowTests(Fixture):
    """Prediction-only comparisons; nothing here may authorize reuse or skipping."""

    def shadow(self):
        return impact.shadow(self.tooling, self.env, self.event)

    def rebase(self):
        # Make the current head the PR base, then start a new head on top of it.
        self.base = self.env["SOURCE_SHA"]
        self.event["pull_request"]["base"]["sha"] = self.base

    def test_unchanged_native_inputs_predict_skip_without_authority(self):
        result = self.shadow()
        self.assertEqual(result["would_skip"], "true")
        self.assertEqual((result["authority"], result["reuse"]), ("observation-only", "none"))
        self.assertEqual(result["changed_inputs"], [])
        self.assertEqual(result["changed_areas"], ["head-only.txt"])
        self.assertEqual(result["closure"], "contained-static")
        self.assertEqual(result["reason"], "shadow-only-dependency-closure-unverified")

    def test_app_change_predicts_build(self):
        self.write(self.source, "apps/form/index.ts", "export const value = 2;\n")
        self.source_changed()
        result = self.shadow()
        self.assertEqual(result["would_skip"], "false")
        self.assertEqual(result["changed_inputs"], ["head_app"])
        self.assertIn("apps/form", result["changed_areas"])

    def test_cross_area_import_extends_closure_beyond_current_digest(self):
        self.write(self.source, "apps/form/bridge.ts", 'import {x} from "../../services/api/index";\n')
        self.source_changed()
        before = self.observe()["input_digest"]
        self.rebase()
        self.write(self.source, "services/api/index.ts", "export const x = 2;\n")
        self.source_changed()
        # The existing digest is blind to the services change; the shadow is not.
        self.assertEqual(self.observe()["input_digest"], before)
        result = self.shadow()
        self.assertEqual(result["closure"], "extended-static")
        self.assertEqual(result["closure_roots"], ["apps/form", "services/api"])
        self.assertEqual(result["changed_inputs"], ["closure:services/api"])
        self.assertEqual(result["would_skip"], "false")

    def test_type_only_cross_area_imports_stay_contained_while_runtime_imports_extend(self):
        self.write(
            self.source,
            "apps/form/types.ts",
            "import type { Foo } from '../../services/api/index';\n"
            "import type {\n  Bar,\n} from '../../services/api/index';\n"
            "export type { Baz } from '../../services/api/index';\n"
            "import { type Qux, type Quux as Q } from '../../services/api/index';\n"
            "// import { commentedOut } from '../../services/api/index';\n"
            "/* require('../../services/api/index'); */\n"
            "export const ok = 1;\n",
        )
        self.source_changed()
        self.rebase()
        self.write(self.source, "services/api/index.ts", "export type Foo = number;\n")
        self.source_changed()
        result = self.shadow()
        self.assertEqual(result["closure"], "contained-static")
        self.assertEqual(result["closure_roots"], ["apps/form"])
        self.assertEqual(result["changed_inputs"], [])
        self.assertEqual(result["would_skip"], "true")

        for name, snippet in (
                ("mixed", "import { type Foo, bar } from '../../services/api/index';\n"),
                ("default-named-type", "import type from '../../services/api/index';\n"),
                ("side-effect", "import '../../services/api/index';\n"),
                ("require", "const api = require('../../services/api/index');\n")):
            with self.subTest(kind=name):
                self.write(self.source, "apps/form/runtime.ts", snippet)
                self.source_changed()
                self.rebase()
                self.write(self.source, "services/api/index.ts", f"export const v = '{name}';\n")
                self.source_changed()
                res = self.shadow()
                self.assertEqual(res["closure"], "extended-static")
                self.assertEqual(res["closure_roots"], ["apps/form", "services/api"])
                self.assertEqual(res["would_skip"], "false")

    def test_escaping_dependencies_never_predict_skip(self):
        for path, text, finding in (
                ("apps/form/package.json", '{"dependencies":{"x":"file:../../outside"}}', "local-dependency"),
                ("apps/form/package-lock.json", '{"packages":{"node_modules/x":{"link":true}}}', "lock-link"),
                ("apps/form/metro.config.js", 'module.exports = {watchFolders:["../../"]};', "config-parent-reference"),
                ("package.json", '{"workspaces":["apps/*"]}', "root-workspaces"),
                ("apps/form/up.ts", 'import x from "../../../outside";', "import-outside-repository")):
            with self.subTest(path=path):
                self.write(self.source, path, text)
                self.source_changed()
                self.rebase()
                self.write(self.source, "unrelated.txt", path + "\n")
                self.source_changed()
                result = self.shadow()
                self.assertEqual(result["closure"], "escapes")
                self.assertIn(finding, result["closure_findings"])
                self.assertEqual(result["changed_inputs"], [])
                self.assertEqual(result["would_skip"], "false")

    def test_tooling_change_predicts_build(self):
        self.write(self.tooling, "apps/form/scripts/driver.py", "raise AssertionError('changed')\n")
        self.merge()
        result = self.shadow()
        self.assertEqual(result["changed_inputs"], ["tooling_driver"])
        self.assertEqual(result["would_skip"], "false")

    def test_dispatch_and_bad_provenance_stay_unknown(self):
        for change, reason in (
                (lambda: self.env.update(GITHUB_EVENT_NAME="workflow_dispatch"), "no-pull-request-base"),
                (lambda: self.env.update(GITHUB_REPOSITORY="fork/lift"), "repository-mismatch"),
                (lambda: self.event["pull_request"]["base"].update(sha="a" * 40), "merge-parent-mismatch"),
                (lambda: self.event["pull_request"]["head"].update(sha="b" * 40), "pull-request-ref-mismatch"),
                (lambda: self.env.update(GITHUB_SHA="c" * 40), "checkout-commit-mismatch")):
            with self.subTest(reason=reason):
                saved_env, saved_event = dict(self.env), copy.deepcopy(self.event)
                change()
                result = self.shadow()
                self.assertEqual((result["would_skip"], result["reason"]), ("unknown", reason))
                self.env, self.event = saved_env, saved_event

    def test_shadow_outputs_are_bounded(self):
        self.env.update(GITHUB_OUTPUT=str(self.parent / "outputs"),
                        GITHUB_STEP_SUMMARY=str(self.parent / "summary"))
        with contextlib.redirect_stdout(io.StringIO()):
            impact.emit_shadow(self.shadow(), self.env)
        self.assertEqual(Path(self.env["GITHUB_OUTPUT"]).read_text(), "would_skip=true\n")
        summary = Path(self.env["GITHUB_STEP_SUMMARY"]).read_text()
        self.assertNotIn("do not execute", summary)
        self.assertLess(len(summary), 8192)

    def test_shadow_cli_needs_only_tooling(self):
        event = self.parent / "event.json"
        event.write_text(json.dumps(self.event))
        env = {**os.environ, **self.env, "GITHUB_EVENT_PATH": str(event)}
        env.pop("GITHUB_OUTPUT", None)
        env.pop("GITHUB_STEP_SUMMARY", None)
        process = subprocess.run([sys.executable, "-B", str(self.tooling / impact.HELPER),
                                  "--shadow", "--tooling", str(self.tooling)],
                                 env=env, text=True, capture_output=True, check=True, timeout=30)
        self.assertEqual(json.loads(process.stdout), self.shadow())


class WorkflowTests(unittest.TestCase):
    def step_shell(self, name):
        step = WORKFLOW.split("      - name: " + name + "\n", 1)[1].split("\n      - ", 1)[0]
        return textwrap.dedent(step.split("        run: |\n", 1)[1])

    def expression(self, key):
        return re.search(r"^\s*" + re.escape(key) + r": \$\{\{ (.+) \}\}$", WORKFLOW, re.M).group(1)

    def evaluate(self, expression, values):
        # The supported subset is deliberately closed; unknown syntax fails tests.
        token = r"!cancelled\(\)|success\(\)|[A-Za-z_][A-Za-z0-9_.-]*|'[^']*'|==|!=|&&|\|\||[()]"
        tokens = re.findall(token, expression)
        self.assertEqual("".join(tokens), re.sub(r"\s+", "", expression))
        mapped = []
        for item in tokens:
            if item in ("&&", "||"):
                mapped.append({"&&": "and", "||": "or"}[item])
            elif item in ("==", "!=", "(", ")") or item.startswith("'"):
                mapped.append(item)
            else:
                mapped.append(repr(values[item]))
        return eval(" ".join(mapped), {"__builtins__": {}}, {})

    def test_cancellation_truth_table(self):
        expression = self.expression("cancel-in-progress")
        for event in ("pull_request", "workflow_dispatch", "push", "schedule"):
            for action in ("synchronize", "opened", "edited", "reopened", "", "closed"):
                actual = self.evaluate(expression, {"github.event_name": event, "github.event.action": action})
                self.assertEqual(actual, event == "pull_request" and action == "synchronize")
        self.assertIn("group: lift-ios-${{ github.event_name }}-${{ inputs.source_sha || github.ref }}", WORKFLOW)

    def test_receipt_requires_successful_native_execution_and_prior_steps(self):
        receipt = WORKFLOW.split("      - name: native executed ", 1)[1]
        self.assertTrue(receipt.startswith("${{ steps.native_identity.outputs.input_digest }}\n"))
        expression = re.search(r"if: \$\{\{ (.+) \}\}", receipt).group(1)
        for success in (True, False):
            for outcome in ("success", "failure", "cancelled", "skipped", ""):
                for digest in ("a" * 64, ""):
                    actual = self.evaluate(expression, {"success()": success,
                        "steps.native_build.outcome": outcome,
                        "steps.native_identity.outputs.input_digest": digest})
                    self.assertEqual(actual, success and outcome == "success" and bool(digest))
        self.assertLess(WORKFLOW.index("id: native_build"), WORKFLOW.index("actions/upload-artifact@"))
        self.assertLess(WORKFLOW.index("actions/upload-artifact@"), WORKFLOW.index("- name: native executed"))
        self.assertNotIn("continue-on-error:", WORKFLOW)
        build = WORKFLOW.split("      - name: Build and launch exact source\n", 1)[1].split("      - name:", 1)[0]
        self.assertNotIn("if:", build)
        self.assertIn('python3 tooling/apps/form/scripts/ci-ios-simulator.py --source source --output evidence --scratch-parent "$GITHUB_WORKSPACE" --sha "$SOURCE_SHA"', build)
        self.assertIn("permissions:\n  contents: read\n", WORKFLOW)
        self.assertNotIn("actions: read", WORKFLOW)

    def test_identity_runs_after_both_checkouts_before_native_work(self):
        shadow = WORKFLOW.split("\n  native-shadow:\n", 1)[1].split("\n  simulator:\n", 1)[0]
        simulator = WORKFLOW.split("\n  simulator:\n", 1)[1].split("\n  seed:\n", 1)[0]
        self.assertIn("python3 tooling/scripts/native-impact.test.py", shadow)
        self.assertIn("python3 tooling/apps/form/scripts/ci-ios-simulator.test.py", shadow)
        self.assertNotIn("native-impact.test.py", simulator)
        self.assertNotIn("ci-ios-simulator.test.py", simulator)
        self.assertLess(shadow.index("scripts/native-impact.test.py"), shadow.index("scripts/native-impact.py --shadow"))
        self.assertLess(simulator.index("path: source"), simulator.index("id: native_identity"))
        self.assertLess(simulator.index("scripts/native-impact.py --source"), simulator.index("actions/setup-node@"))

    def test_receipt_shell_validates_digest_and_records_run_attempt(self):
        receipt = WORKFLOW.split("      - name: native executed ", 1)[1]
        script = receipt.split("        run: |\n", 1)[1].split("\n  seed:\n", 1)[0]
        script = "\n".join(line[10:] for line in script.splitlines())
        subprocess.run(["bash", "-n"], input=script, text=True, check=True)
        with tempfile.TemporaryDirectory(prefix="native-receipt-", dir=ROOT / "scripts") as folder:
            summary = Path(folder) / "summary"
            env = {**os.environ, "GITHUB_STEP_SUMMARY": str(summary),
                   "GITHUB_RUN_ID": "123", "GITHUB_RUN_ATTEMPT": "2"}
            for digest in ("", "digest", "a" * 64 + "\nforged"):
                result = subprocess.run(["bash", "-e", "-o", "pipefail", "-c", script],
                                        env={**env, "NATIVE_INPUT_DIGEST": digest})
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(summary.exists())
            subprocess.run(["bash", "-e", "-o", "pipefail", "-c", script], check=True,
                           env={**env, "NATIVE_INPUT_DIGEST": "a" * 64})
            self.assertIn("native executed " + "a" * 64 + " (run 123, attempt 2)", summary.read_text())

    def test_shadow_job_is_linux_prediction_that_never_gates_or_skips(self):
        shadow = WORKFLOW.split("\n  native-shadow:\n", 1)[1].split("\n  simulator:\n", 1)[0]
        self.assertIn("runs-on: ubuntu-latest", shadow)
        self.assertIn("fetch-depth: 2", shadow)
        self.assertIn("persist-credentials: false", shadow)
        self.assertIn("python3 tooling/scripts/native-impact.py --shadow --tooling tooling", shadow)
        simulator = WORKFLOW.split("\n  simulator:\n", 1)[1]
        self.assertIn("    needs: native-shadow\n", simulator)
        guard = re.search(r"^    if: (.+)$", simulator, re.M).group(1)
        self.assertTrue(guard.startswith("${{ !cancelled() && ("), guard)
        self.assertNotIn("would_skip", guard)
        uses = [line for line in simulator.splitlines() if "outputs.would_skip" in line]
        self.assertEqual(uses, ["          WOULD_SKIP: ${{ needs.native-shadow.outputs.would_skip }}"])

    def test_caches_never_restore_build_products(self):
        paths = re.findall(r"~/\.lift-ios-cache/[a-z0-9-]+", WORKFLOW)
        self.assertEqual(sorted(set(paths)), ["~/.lift-ios-cache/api-npm", "~/.lift-ios-cache/cocoapods",
                                             "~/.lift-ios-cache/expo-modules-jsi",
                                             "~/.lift-ios-cache/expo-template", "~/.lift-ios-cache/metro-cache",
                                             "~/.lift-ios-cache/npm", "~/.lift-ios-cache/prebuilt-pods",
                                             "~/.lift-ios-cache/react-native", "~/.lift-ios-cache/shell-e2e",
                                             "~/.lift-ios-cache/shell-launch", "~/.lift-ios-cache/xcode-cas"])
        self.assertNotIn("DerivedData", WORKFLOW)
        self.assertNotIn("Build/Products", WORKFLOW)
        for key in re.findall(r"^          key: (?:&[a-z0-9_]+ )?(.+)$", WORKFLOW, re.M):
            if not key.startswith("*"):
                if key.startswith("lift-ios-pods-v1-"):
                    self.assertIn("steps.cache_keys.outputs.prebuilt_pods", key)
                elif key.startswith("lift-ios-api-deps-v1-"):
                    self.assertIn("steps.cache_keys.outputs.api_deps", key)
                elif key.startswith("lift-maestro-v1-"):
                    self.assertRegex(key, r"^lift-maestro-v1-[0-9.]+-[0-9a-f]{16}$")
                elif key.startswith("lift-ios-shell-v1-"):
                    # The toolchain is hashed into shell_key itself.
                    self.assertRegex(key, r"^lift-ios-shell-v1-(launch|e2e)-\$\{\{ steps\.cache_keys\.outputs\.shell_key \}\}$")
                else:
                    self.assertIn("steps.cache_keys.outputs.toolchain", key)
        for prefix in re.findall(r"^            (lift-ios-[^\n]+)$", WORKFLOW, re.M):
            self.assertIn("steps.cache_keys.outputs.toolchain", prefix)
        self.assertLess(WORKFLOW.index("id: cache_keys"), WORKFLOW.index("id: native_build"))

    def test_only_a_default_branch_build_of_its_own_source_can_seed(self):
        self.assertIn("  seed:\n", WORKFLOW)
        consumer, producer = WORKFLOW.split("\n  simulator:\n", 1)[1].split("\n  seed:\n")
        self.assertIn("    cache-mode: read\n", consumer)
        self.assertIn("    cache-mode: write\n", producer)
        self.assertIn("    steps: &simulator_steps\n", consumer)
        self.assertIn("    steps: *simulator_steps", producer)
        self.assertIn("    env: &simulator_env\n", consumer)
        self.assertIn("    env: *simulator_env", producer)
        self.assertEqual(WORKFLOW.count("runs-on: xcode-27"), 2)
        self.assertEqual(WORKFLOW.count("id: native_build"), 1)
        self.assertNotIn("pull_request_target", WORKFLOW)
        self.assertNotIn("  schedule:", WORKFLOW)
        push_block = WORKFLOW.split("\n  push:\n", 1)[1].split("\n  pull_request:\n", 1)[0]
        self.assertIn("    branches: [build/lift]\n", push_block)
        self.assertEqual(re.findall(r"      - '([^']+)'", push_block), [
            "apps/form/package-lock.json",
            "services/api/package-lock.json",
            "apps/form/app.json",
            "apps/form/app.config.ts",
            "apps/form/babel.config.*",
            "apps/form/metro.config.*",
            "apps/form/modules/**",
            "!apps/form/modules/**/*.md",
            "apps/form/assets/**",
            "!apps/form/assets/**/*.md",
            "apps/form/plugins/**",
            "!apps/form/plugins/**/*.md",
            "apps/form/scripts/native-fingerprint.mjs",
            "apps/form/scripts/ci-ios-simulator.py",
            ".github/workflows/form-ios-simulator.yml",
        ])
        repo = "Jones-Systems/lift"
        defaults = {"github.event_name": "workflow_dispatch", "github.repository": repo,
                    "github.event.repository.default_branch": "build/lift",
                    "github.ref": "refs/heads/build/lift", "github.sha": "a" * 40,
                    "inputs.source_sha": "", "github.event.pull_request.head.repo.full_name": ""}
        for changes, expected in (
                ({}, "seed"), ({"inputs.source_sha": "a" * 40}, "seed"),
                ({"github.event_name": "push"}, "seed"),
                ({"github.event_name": "push", "github.ref": "refs/heads/work/topic"}, "simulator"),
                ({"github.event_name": "push", "github.repository": "other/lift"}, "simulator"),
                ({"inputs.source_sha": "b" * 40}, "simulator"),
                ({"github.ref": "refs/heads/work/topic"}, "simulator"),
                ({"github.ref": "refs/tags/build/lift"}, "simulator"),
                ({"github.event.repository.default_branch": "other"}, "simulator"),
                ({"github.repository": "other/lift"}, "simulator"),
                ({"github.event_name": "pull_request", "github.ref": "refs/pull/1/merge",
                  "github.event.pull_request.head.repo.full_name": repo}, "simulator"),
                ({"github.event_name": "pull_request",
                  "github.event.pull_request.head.repo.full_name": "fork/lift"}, None)):
            values = {**defaults, **changes}
            seed = self.evaluate(self.expression("seed"), values)
            for active in (True, False):
                values.update({"needs.native-shadow.outputs.seed": str(seed).lower(), "!cancelled()": active})
                jobs = [name for name, job in (("simulator", consumer), ("seed", producer))
                        if self.evaluate(re.search(r"^    if: \$\{\{ (.+) \}\}", job, re.M)[1], values)]
                self.assertEqual(jobs, [expected] if active and expected else [], changes)

    def test_exact_cache_keys_and_success_only_publication(self):
        self.assertNotIn("uses: actions/cache@", WORKFLOW)
        # Eight seed lookups/restores plus the consumers' exact-key launch native shell restore.
        self.assertEqual(WORKFLOW.count("uses: actions/cache/restore@"), 9)
        self.assertEqual(WORKFLOW.count("uses: actions/cache/save@"), 8)
        self.assertEqual(WORKFLOW.count("restore-keys:"), 3)
        self.assertIn("hashFiles('source/apps/form/package-lock.json')", WORKFLOW)
        self.assertIn("hashFiles('source/apps/form/app.json')", WORKFLOW)
        self.assertIn("hashFiles('tooling/apps/form/scripts/ci-ios-simulator.py')", WORKFLOW)
        keys = [k for k in re.findall(r"^          key: (?:&[a-z0-9_]+ )?(.+)$", WORKFLOW, re.M) if not k.startswith("*")]
        self.assertEqual(keys, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-"
            "${{ steps.cache_keys.outputs.driver }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-metro-v1-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.metro_key }}",
            "lift-ios-pods-v1-${{ steps.cache_keys.outputs.prebuilt_pods }}",
            "lift-maestro-v1-2.11.0-5384593cb4e7a106",
            "lift-ios-api-deps-v1-${{ steps.cache_keys.outputs.api_deps }}",
            "lift-ios-shell-v1-launch-${{ steps.cache_keys.outputs.shell_key }}",
            "lift-ios-shell-v1-e2e-${{ steps.cache_keys.outputs.shell_key }}"])
        restore_prefixes = re.findall(r"^            (lift-ios-[^\n]+)$", WORKFLOW, re.M)
        self.assertEqual(restore_prefixes, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-",
            "lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-",
            "lift-ios-metro-v1-${{ steps.cache_keys.outputs.toolchain }}-"])
        enabled = "steps.cache_keys.outputs.enabled"
        cache_usable = "steps.native_build.outputs.cache_usable"
        for cache, step_id, required in (
                ("downloads", "downloads", {cache_usable: "true"}),
                ("compiler", "compiler", {cache_usable: "true"}),
                ("metro_cache", "metro_cache", {enabled: "true", "steps.metro_prepare.outputs.metro_ready": "true"}),
                ("prebuilt_pods", "prebuilt_pods", {cache_usable: "true"}),
                ("maestro_cache", "maestro_cache", {"steps.maestro_prepare.outputs.maestro_ready": "true"}),
                ("api_deps", "api_deps_lookup", {enabled: "true", "steps.api_deps_warm.outputs.api_npm_ready": "true"}),
                ("shell_launch", "shell_launch_lookup", {enabled: "true", "steps.shell_prepare.outputs.launch_ready": "true"}),
                ("shell_e2e", "shell_e2e_lookup", {enabled: "true", "steps.shell_prepare.outputs.e2e_ready": "true"})):
            self.assertIn(f"path: &{cache}_path", WORKFLOW)
            self.assertIn(f"key: &{cache}_key ", WORKFLOW)
            save = next(step for step in WORKFLOW.split("\n      - ")
                        if f"key: *{cache}_key" in step and "uses: actions/cache/save@" in step)
            self.assertIn(f"path: *{cache}_path", save)
            self.assertNotIn("restore-keys:", save)
            self.assertLess(WORKFLOW.index("actions/upload-artifact@"), WORKFLOW.index(save))
            guard = re.search(r"if: \$\{\{ (.+) \}\}", save)[1]
            values = {"success()": True, "github.job": "seed", **required,
                      f"steps.{step_id}.outputs.cache-hit": ""}
            self.assertTrue(self.evaluate(guard, values))
            for key, value in (("success()", False), ("github.job", "simulator"),
                               *((name, "") for name in required),
                               (f"steps.{step_id}.outputs.cache-hit", "true")):
                self.assertFalse(self.evaluate(guard, {**values, key: value}), (cache, key))

    def test_compiler_cas_holds_only_xcode_cas_and_metro_is_a_launch_only_split(self):
        compiler = WORKFLOW.split("      - name: Restore content-addressed compiler cache\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("path: &compiler_path ~/.lift-ios-cache/xcode-cas\n", compiler)
        self.assertNotIn("metro", compiler)
        self.assertNotIn("lift-ios-xcas-v5", WORKFLOW)
        self.assertEqual(WORKFLOW.count("lift-ios-xcas-v6-"), 2)
        metro = WORKFLOW.split("      - name: Restore launch-only Metro cache\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("id: metro_cache\n", metro)
        self.assertIn("if: steps.cache_keys.outputs.metro_key != ''\n", metro)
        self.assertIn("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9", metro)
        self.assertIn("path: &metro_cache_path ~/.lift-ios-cache/metro-cache\n", metro)
        self.assertNotIn("lookup-only", metro)
        # Metro transforms are published only by the trusted seed job, and only when the driver exported some.
        prepare = WORKFLOW.split("      - name: Check launch-only Metro cache contents\n", 1)[1].split("\n      - ", 1)[0]
        seed = WORKFLOW.split("      - name: Seed launch-only Metro cache\n", 1)[1].split("\n      - ", 1)[0]
        self.assertEqual(re.search(r"if: \$\{\{ (.+) \}\}", seed)[1],
                         "success() && github.job == 'seed' && steps.cache_keys.outputs.enabled == 'true' && "
                         "steps.metro_cache.outputs.cache-hit != 'true' && "
                         "steps.metro_prepare.outputs.metro_ready == 'true'")
        prepare_guard = re.search(r"if: \$\{\{ (.+) \}\}", prepare)[1]
        values = {"success()": True, "github.job": "seed", "steps.cache_keys.outputs.enabled": "true",
                  "steps.native_build.outputs.cache_usable": "true", "steps.metro_cache.outputs.cache-hit": ""}
        self.assertTrue(self.evaluate(prepare_guard, values))
        for key, value in (("success()", False), ("github.job", "simulator"),
                           ("steps.cache_keys.outputs.enabled", ""),
                           ("steps.native_build.outputs.cache_usable", ""),
                           ("steps.metro_cache.outputs.cache-hit", "true")):
            self.assertFalse(self.evaluate(prepare_guard, {**values, key: value}), key)
        # Only a real, non-empty directory under an unlinked cache root is ever saved.
        script = self.step_shell("Check launch-only Metro cache contents")
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            home = Path(folder)
            output = home / "output"
            env = {"PATH": os.environ["PATH"], "HOME": folder, "GITHUB_OUTPUT": str(output)}
            def ready():
                output.write_text("")
                subprocess.run(["bash", "-eo", "pipefail", "-c", script], env=env, check=True)
                return output.read_text() == "metro_ready=true\n"
            metro_root = home / ".lift-ios-cache/metro-cache"
            self.assertFalse(ready())
            metro_root.mkdir(parents=True)
            self.assertFalse(ready())
            (metro_root / "namespace").mkdir()
            self.assertFalse(ready())
            (metro_root / "namespace/entry").write_text("transform")
            self.assertTrue(ready())
            real = home / "real-metro"
            metro_root.rename(real)
            metro_root.symlink_to(real)
            self.assertFalse(ready())

    def test_e2e_has_no_metro_cache_and_never_writes_caches(self):
        e2e = (ROOT / ".github/workflows/lift-ios-e2e.yml").read_text()
        for forbidden in ("metro-cache", "metro_cache", "metro_key", "METRO_CFG", "lift-ios-metro",
                          "actions/cache/save@", "lift-ios-xcas-v5", "--save-shell-dir", "--save-e2e-shell-dir"):
            self.assertNotIn(forbidden, e2e, forbidden)
        # E2E never looks a cache up without downloading it: its native shell is an exact-key read-only
        # restore whose hit selects the verified fast path and whose miss decides the live proof.
        self.assertNotIn("lookup-only:", e2e)
        shell = e2e.split("      - name: Restore verified E2E native shell\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("id: shell_e2e_cache\n", shell)
        self.assertIn("          key: lift-ios-shell-v1-e2e-${{ steps.cache_keys.outputs.shell_key }}", shell.splitlines())
        self.assertIn("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9", shell)
        self.assertNotIn("restore-keys:", shell)
        self.assertNotIn("shell_e2e_lookup", e2e)
        self.assertIn("    cache-mode: read\n", e2e)
        self.assertIn(" --cache-mode read ", e2e)
        self.assertIn("lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-", e2e)
        # The driver keeps E2E on --reset-cache by refusing Metro reuse outside default launch mode.
        driver = (ROOT / "apps/form/scripts/ci-ios-simulator.py").read_text()
        self.assertIn("if not cache or mode != 'launch' or manifest.get('api_url') != 'http://127.0.0.1:9':", driver)

    def test_e2e_api_npm_cache_is_seeded_by_seed_only_from_a_clean_copy_of_the_api_lock(self):
        lookup = WORKFLOW.split("      - name: Check verified E2E API npm cache\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9", lookup)
        self.assertIn("path: &api_deps_path ~/.lift-ios-cache/api-npm\n", lookup)
        self.assertIn("key: &api_deps_key lift-ios-api-deps-v1-${{ steps.cache_keys.outputs.api_deps }}\n", lookup)
        self.assertIn("          lookup-only: true", lookup.splitlines())
        self.assertNotIn("restore-keys:", lookup)
        self.assertEqual(re.search(r"if: \$\{\{ (.+) \}\}", lookup)[1],
                         "github.job == 'seed' && steps.cache_keys.outputs.api_deps != ''")
        warm = WORKFLOW.split("      - name: Warm verified E2E API npm cache\n", 1)[1].split("\n      - ", 1)[0]
        seed = WORKFLOW.split("      - name: Seed verified E2E API npm cache\n", 1)[1].split("\n      - ", 1)[0]
        warm_guard = re.search(r"if: \$\{\{ (.+) \}\}", warm)[1]
        self.assertEqual(warm_guard, "success() && github.job == 'seed' && steps.cache_keys.outputs.enabled == 'true' && "
                         "steps.api_deps_lookup.outputs.cache-hit != 'true'")
        values = {"success()": True, "github.job": "seed", "steps.cache_keys.outputs.enabled": "true",
                  "steps.api_deps_lookup.outputs.cache-hit": ""}
        self.assertTrue(self.evaluate(warm_guard, values))
        for key, value in (("success()", False), ("github.job", "simulator"),
                           ("steps.cache_keys.outputs.enabled", ""),
                           ("steps.api_deps_lookup.outputs.cache-hit", "true")):
            self.assertFalse(self.evaluate(warm_guard, {**values, key: value}), key)
        self.assertIn("steps.api_deps_warm.outputs.api_npm_ready == 'true'", seed)
        self.assertIn("path: *api_deps_path\n", seed)
        self.assertIn("key: *api_deps_key", seed)
        script = self.step_shell("Warm verified E2E API npm cache")
        self.assertIn("trap 'rm -rf \"$tmp\"' EXIT\n", script)
        self.assertIn('cp source/services/api/package.json source/services/api/package-lock.json "$tmp/"\n', script)
        self.assertIn('npm ci --prefix "$tmp" --cache "$HOME/.lift-ios-cache/api-npm" '
                      '--no-audit --no-fund --ignore-scripts --prefer-offline\n', script)
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            home = Path(folder)
            work = home / "work"
            api = work / "source/services/api"
            api.mkdir(parents=True)
            (api / "package.json").write_text('{"name":"api"}')
            (api / "package-lock.json").write_text('{"lockfileVersion":3}')
            (home / "tmp").mkdir()
            stub = home / "stub-bin"
            stub.mkdir()
            record = home / "npm-call"
            npm = stub / "npm"
            npm.write_text(textwrap.dedent("""\
                #!/usr/bin/env bash
                set -eo pipefail
                printf '%s\\n' "$@" > "$NPM_RECORD"
                prefix="$3"
                cache="$5"
                ls "$prefix" > "$NPM_RECORD.prefix"
                mkdir -p "$cache/_cacache"
                printf tarball > "$cache/_cacache/entry"
                """))
            npm.chmod(0o755)
            output = home / "output"
            env = {"PATH": f"{stub}:{os.environ['PATH']}", "HOME": folder, "TMPDIR": str(home / "tmp"),
                   "GITHUB_OUTPUT": str(output), "NPM_RECORD": str(record)}
            before = sorted(path.relative_to(work).as_posix() for path in work.rglob("*"))
            subprocess.run(["bash", "-eo", "pipefail", "-c", script], cwd=work, env=env, check=True)
            cache = home / ".lift-ios-cache/api-npm"
            self.assertEqual(output.read_text(), "api_npm_ready=true\n")
            self.assertTrue((cache / "_cacache/entry").is_file())
            # The checked-out source is untouched and npm only saw a clean temporary copy that is removed.
            self.assertEqual(sorted(path.relative_to(work).as_posix() for path in work.rglob("*")), before)
            call = record.read_text().splitlines()
            self.assertEqual(call[:2], ["ci", "--prefix"])
            self.assertEqual(call[3:], ["--cache", str(cache), "--no-audit", "--no-fund",
                                        "--ignore-scripts", "--prefer-offline"])
            self.assertNotEqual(call[2], str(api))
            self.assertFalse(Path(call[2]).exists())
            self.assertEqual(Path(str(record) + ".prefix").read_text().split(), ["package-lock.json", "package.json"])
            # A stale leftover from an earlier run never leaks into the saved archive.
            (cache / "stale").write_text("old")
            subprocess.run(["bash", "-eo", "pipefail", "-c", script], cwd=work, env=env, check=True)
            self.assertFalse((cache / "stale").exists())
            self.assertTrue((cache / "_cacache/entry").is_file())

    def test_cache_inputs_require_provenance_and_complete_toolchain(self):
        step = WORKFLOW.split("        id: cache_keys\n", 1)[1]
        guard = re.search(r"if: \$\{\{ (.+) \}\}", step)[1]
        for job, event, base, digest, expected in (
                ("seed", "workflow_dispatch", "", "a" * 64, True),
                ("seed", "push", "", "a" * 64, True),
                ("simulator", "workflow_dispatch", "", "a" * 64, True),
                ("simulator", "push", "", "a" * 64, False),
                ("simulator", "pull_request", "build/lift", "a" * 64, True),
                ("simulator", "pull_request", "feature", "a" * 64, False),
                ("simulator", "pull_request", "build/lift", "", False)):
            self.assertEqual(self.evaluate(guard, {"github.job": job, "github.event_name": event,
                "github.base_ref": base, "steps.native_identity.outputs.input_digest": digest}), expected)
        script = """
          xcodebuild() { printf 'Xcode 27.0\\nBuild version 27A266a\\n'; }
          xcrun() { echo 27.0; }
          node() { echo v24.22.3; }
          pod() { echo 1.17.0; }
        """ + self.step_shell("Cache key inputs")
        env = {"PATH": os.environ["PATH"], "GITHUB_OUTPUT": "/dev/stdout", "ImageOS": "macos27",
               "ImageVersion": "20261123.0387.2", "LOCK": "1" * 64, "DRIVER": "2" * 64,
               "APP_JSON": "3" * 64, "APP_CONFIG": "4" * 64, "MODULES_NATIVE": "5" * 64,
               "API_LOCK": "6" * 64, "METRO_CFG": "7" * 64,
               "SIM_DRIVER": str(ROOT / "apps/form/scripts/ci-ios-simulator.py"),
               "PKG_JSON": "8" * 64, "SHELL_MODULES": "9" * 64, "SHELL_PLUGINS": "none",
               "SHELL_ASSETS": "a" * 64, "FINGERPRINT_SCRIPT": "b" * 64}
        def key(**changes):
            return subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                           env={**env, **changes}, text=True)
        def outputs(**changes):
            return dict(line.split("=", 1) for line in key(**changes).splitlines())
        # The toolchain key is OS + Xcode + SDK + Node + CocoaPods; the churning runner image version is not an input.
        baseline = outputs()
        self.assertEqual(list(baseline), ["enabled", "toolchain", "lock", "driver", "api_lock", "api_toolchain",
                                          "api_deps", "prebuilt_pods", "metro_key", "sim_image", "shell_key"])
        self.assertEqual(baseline["enabled"], "true")
        self.assertEqual(baseline["toolchain"], "1ce57f69d1e45024")
        self.assertEqual((baseline["lock"], baseline["driver"], baseline["api_lock"]),
                         (env["LOCK"], env["DRIVER"], env["API_LOCK"]))
        self.assertEqual(baseline["api_deps"], f"{baseline['api_toolchain']}-{env['API_LOCK']}")
        for field in ("api_toolchain", "prebuilt_pods", "metro_key", "sim_image", "shell_key"):
            self.assertRegex(baseline[field], r"^[0-9a-f]{16}$", field)
        # A runner image rollout alone must not invalidate any shared cache key.
        rolled = outputs(ImageVersion="20261201.0001.1")
        for field in ("toolchain", "prebuilt_pods", "metro_key", "api_deps", "api_toolchain", "api_lock", "driver",
                      "shell_key"):
            self.assertEqual(rolled[field], baseline[field], field)
        # Real input changes still change exactly the keys that depend on them.
        affected = {"ImageOS": {"toolchain", "prebuilt_pods", "api_deps", "api_toolchain", "sim_image", "shell_key"},
                    "APP_JSON": {"prebuilt_pods", "metro_key", "shell_key"},
                    "APP_CONFIG": {"prebuilt_pods", "metro_key", "shell_key"},
                    "MODULES_NATIVE": {"prebuilt_pods"}, "LOCK": {"lock", "prebuilt_pods", "metro_key", "shell_key"},
                    "DRIVER": {"driver", "prebuilt_pods", "shell_key"}, "METRO_CFG": {"metro_key"},
                    "API_LOCK": {"api_lock", "api_deps"}, "PKG_JSON": {"shell_key"},
                    "SHELL_MODULES": {"shell_key"}, "SHELL_PLUGINS": {"shell_key"},
                    "SHELL_ASSETS": {"shell_key"}, "FINGERPRINT_SCRIPT": {"shell_key"}}
        for field, expected in affected.items():
            changed = outputs(**{field: "macos28" if field == "ImageOS" else "f" * 64})
            self.assertEqual({name for name in baseline if changed[name] != baseline[name]}, expected, field)
        # Absent Babel/Metro config hashes to the literal 'none': caches stay enabled and the key is stable.
        for empty in ({"METRO_CFG": "none"}, {"METRO_CFG": ""}):
            absent = outputs(**empty)
            self.assertEqual(absent["enabled"], "true")
            self.assertRegex(absent["metro_key"], r"^[0-9a-f]{16}$")
            self.assertNotEqual(absent["metro_key"], baseline["metro_key"])
            self.assertEqual(absent["toolchain"], baseline["toolchain"])
        unset = {name: value for name, value in env.items() if name != "METRO_CFG"}
        self.assertEqual(dict(line.split("=", 1) for line in subprocess.check_output(
            ["bash", "-eo", "pipefail", "-c", script], env=unset, text=True).splitlines()), outputs(METRO_CFG="none"))
        self.assertEqual(key(METRO_CFG="not-a-digest"), "")
        # A malformed native shell input drops only shell_key; the other caches keep their keys.
        for field in ("PKG_JSON", "SHELL_MODULES", "SHELL_PLUGINS", "SHELL_ASSETS", "FINGERPRINT_SCRIPT"):
            broken = outputs(**{field: "not-a-digest"})
            self.assertEqual(broken, {name: value for name, value in baseline.items() if name != "shell_key"}, field)
        for field in ("LOCK", "DRIVER", "API_LOCK", "APP_JSON", "APP_CONFIG", "MODULES_NATIVE", "ImageOS", "ImageVersion"):
            self.assertEqual(key(**{field: ""}), "")
        self.assertIn(
            "METRO_CFG: ${{ hashFiles('source/apps/form/babel.config.*', 'source/apps/form/metro.config.*') || 'none' }}",
            WORKFLOW)

    def test_native_shells_publish_only_complete_digest_consistent_seed_staging(self):
        lookup = WORKFLOW.split("      - name: Check verified launch native shell\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("path: &shell_launch_path ~/.lift-ios-cache/shell-launch\n", lookup)
        self.assertNotIn("restore-keys:", lookup)
        # The seed only looks its exact key up (it always builds in full and publishes a miss).
        self.assertIn("          lookup-only: true", lookup.splitlines())
        self.assertIn("if: ${{ github.job == 'seed' && steps.cache_keys.outputs.shell_key != '' }}\n", lookup)
        # Consumers download exactly that key: no lookup-only, no restore-keys prefix, never in seed.
        restore = WORKFLOW.split("      - name: Restore verified launch native shell\n", 1)[1].split("\n      - ", 1)[0]
        self.assertIn("id: shell_launch_restore\n", restore)
        self.assertIn("uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9", restore)
        self.assertIn("path: *shell_launch_path\n", restore)
        self.assertIn("key: *shell_launch_key", restore)
        self.assertNotIn("lookup-only:", restore)
        self.assertNotIn("restore-keys:", restore)
        restore_guard = re.search(r"if: \$\{\{ (.+) \}\}", restore)[1]
        for job, shell_key, expected in (("simulator", "0123456789abcdef", True), ("seed", "0123456789abcdef", False),
                                         ("simulator", "", False)):
            self.assertEqual(self.evaluate(restore_guard, {"github.job": job,
                                                           "steps.cache_keys.outputs.shell_key": shell_key}), expected)
        build = WORKFLOW.split("      - name: Build and launch exact source\n", 1)[1].split("\n      - ", 1)[0]
        prove = re.search(r"PROVE_SHELL: \$\{\{ (.+) \}\}", build)[1]
        seed = re.search(r"SHELL_SEED: \$\{\{ (.+) \}\}", build)[1]
        reuse = re.search(r"SHELL_REUSE: \$\{\{ (.+) \}\}", build)[1]
        self.assertIn("SHELL_RESTORE_HIT: ${{ steps.shell_launch_restore.outputs.cache-hit }}\n", build)
        # A skipped lookup or restore (stacked PRs, unkeyed runs) is a miss, so the proof still runs there.
        for lookup_hit, restore_hit, expected in (("true", "", False), ("", "true", False), ("false", "", True),
                                                  ("", "false", True), ("", "", True)):
            self.assertEqual(self.evaluate(prove, {"steps.shell_launch_lookup.outputs.cache-hit": lookup_hit,
                                                   "steps.shell_launch_restore.outputs.cache-hit": restore_hit}),
                             expected, (lookup_hit, restore_hit))
        values = {"github.job": "seed", "steps.cache_keys.outputs.enabled": "true",
                  "steps.cache_keys.outputs.shell_key": "0123456789abcdef"}
        self.assertTrue(self.evaluate(seed, values))
        self.assertFalse(self.evaluate(reuse, values))
        self.assertTrue(self.evaluate(reuse, {**values, "github.job": "simulator"}))
        for name, value in (("github.job", "simulator"), ("steps.cache_keys.outputs.enabled", ""),
                            ("steps.cache_keys.outputs.shell_key", "")):
            self.assertFalse(self.evaluate(seed, {**values, name: value}), name)
            if name != "github.job":
                self.assertFalse(self.evaluate(reuse, {**values, "github.job": "simulator", name: value}), name)
        prepare = WORKFLOW.split("      - name: Check verified native shell staging\n", 1)[1].split("\n      - ", 1)[0]
        guard = re.search(r"if: \$\{\{ (.+) \}\}", prepare)[1]
        values = {"success()": True, **values}
        self.assertTrue(self.evaluate(guard, values))
        for name, value in (("success()", False), ("github.job", "simulator"),
                            ("steps.cache_keys.outputs.enabled", ""), ("steps.cache_keys.outputs.shell_key", "")):
            self.assertFalse(self.evaluate(guard, {**values, name: value}), name)
        script = self.step_shell("Check verified native shell staging")
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            home = Path(folder)
            output = home / "output"
            env = {"PATH": os.environ["PATH"], "HOME": folder, "GITHUB_OUTPUT": str(output)}
            def ready():
                output.write_text("")
                subprocess.run(["bash", "-eo", "pipefail", "-c", script], env=env, check=True)
                return sorted(output.read_text().split())
            root = home / ".lift-ios-cache"
            self.assertEqual(ready(), [])
            for kind in ("launch", "e2e"):
                shell = root / ("shell-" + kind)
                shell.mkdir(parents=True)
                (shell / "shell.tar.gz").write_bytes(kind.encode())
                (shell / "metadata.json").write_text("{}")
            self.assertEqual(ready(), [])
            import hashlib
            for kind in ("launch", "e2e"):
                (root / ("shell-" + kind) / "shell.sha256").write_text(
                    hashlib.sha256(kind.encode()).hexdigest() + "\n")
            self.assertEqual(ready(), ["e2e_ready=true", "launch_ready=true"])
            # A digest mismatch, an empty file or a symlinked shell directory is never published.
            (root / "shell-e2e/shell.sha256").write_text("0" * 64 + "\n")
            self.assertEqual(ready(), ["launch_ready=true"])
            (root / "shell-launch/metadata.json").write_text("")
            self.assertEqual(ready(), [])
            (root / "shell-launch/metadata.json").write_text("{}")
            real = home / "real-shell"
            (root / "shell-launch").rename(real)
            (root / "shell-launch").symlink_to(real)
            self.assertEqual(ready(), [])

    def test_simimg_v2_is_disabled_in_workflow_but_driver_flags_remain(self):
        # simimg-v2 restore/seed is off by default; the driver keeps the flags for a one-line revert.
        self.assertNotIn("lift-ios-simimg", WORKFLOW)
        self.assertNotIn("~/.lift-ios-cache/sim-image", WORKFLOW)
        self.assertNotIn("--sim-image-cache", WORKFLOW)
        self.assertNotIn("--save-sim-image", WORKFLOW)
        self.assertNotIn("sim_image_usable", WORKFLOW)
        self.assertNotIn("steps.sim_image.", WORKFLOW)
        driver = (ROOT / "apps/form/scripts/ci-ios-simulator.py").read_text()
        for retained in ("'--sim-image-cache'", "'--save-sim-image'", "def save_simulator_image(",
                         "def restore_simulator_image("):
            self.assertIn(retained, driver)

    def test_cold_and_partial_restores_still_build_exact_source_once(self):
        script = """python3() { printf '%s\\n' "$@"; }\n""" + self.step_shell("Build and launch exact source")
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            root = Path(folder) / ".lift-ios-cache"
            env = {"HOME": folder, "GITHUB_WORKSPACE": folder, "SOURCE_SHA": "a" * 40,
                   "TOOLCHAIN": "known", "JOB_NAME": "simulator", "GITHUB_OUTPUT": "/dev/null"}
            def check(enabled, shell=(), **changes):
                values = {**env, **changes}
                command = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                  env=values, text=True)
                # Only the trusted seed job may export local caches; all other jobs only read them.
                cache_mode = "write" if values["JOB_NAME"] == "seed" else "read"
                expected = ["tooling/apps/form/scripts/ci-ios-simulator.py", "--source", "source",
                            "--output", "evidence", "--scratch-parent", folder, "--sha", env["SOURCE_SHA"],
                            "--jobs", "2", "--cache-mode", cache_mode]
                if enabled:
                    expected.extend(["--cache-root", str(root)])
                expected.extend(shell)
                self.assertEqual(command.splitlines(), expected)
                # Only a read-only consumer with a keyed, enabled shell ever hands one to the driver.
                if "--use-shell" in command:
                    self.assertNotEqual(values["JOB_NAME"], "seed")
                    self.assertEqual(values.get("SHELL_REUSE"), "true")
                self.assertNotIn("--sim-image-cache", command)
                self.assertNotIn("--save-sim-image", command)
            check(True)
            check(True, JOB_NAME="seed")
            check(False, TOOLCHAIN="")
            check(False, TOOLCHAIN="", JOB_NAME="seed")
            # A launch-shell miss proves inside scratch on any job; only seed publishes missing shells.
            prove = ["--prove-shell-on-miss"]
            save_launch = ["--save-shell-dir", str(root / "shell-launch")]
            save_e2e = ["--save-e2e-shell-dir", str(root / "shell-e2e")]
            check(True, prove, PROVE_SHELL="true")
            check(True, PROVE_SHELL="false")
            check(False, prove, PROVE_SHELL="true", TOOLCHAIN="")
            check(True, prove, PROVE_SHELL="true", SHELL_SEED="true")
            check(True, prove + save_launch + save_e2e, JOB_NAME="seed", PROVE_SHELL="true", SHELL_SEED="true")
            check(True, save_e2e, JOB_NAME="seed", PROVE_SHELL="false", SHELL_SEED="true", SHELL_LAUNCH_HIT="true")
            check(True, prove + save_launch, JOB_NAME="seed", PROVE_SHELL="true", SHELL_SEED="true",
                  SHELL_E2E_HIT="true")
            check(True, [], JOB_NAME="seed", PROVE_SHELL="false", SHELL_SEED="true", SHELL_LAUNCH_HIT="true",
                  SHELL_E2E_HIT="true")
            check(True, prove, JOB_NAME="seed", PROVE_SHELL="true", SHELL_SEED="false")
            compiler = "lift-ios-xcas-v6-known-prev"
            metro = "lift-ios-metro-v1-known-prev"
            pods = "lift-ios-pods-v1-0123456789abcdef"
            (root / "xcode-cas").mkdir(parents=True)
            check(False, COMPILER_MATCHED="")
            # The compiler CAS no longer carries Metro: its match alone makes the root usable.
            check(True, COMPILER_MATCHED=compiler)
            # The launch-only Metro cache is verified on its own restore match.
            check(False, COMPILER_MATCHED=compiler, METRO_MATCHED=metro)
            (root / "metro-cache").mkdir()
            check(False, COMPILER_MATCHED=compiler)
            check(True, COMPILER_MATCHED=compiler, METRO_MATCHED=metro)
            check(True, JOB_NAME="seed", COMPILER_MATCHED=compiler, METRO_MATCHED=metro)
            (root / "prebuilt-pods").mkdir()
            check(False, COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED="")
            check(False, COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods)
            (root / "expo-modules-jsi").mkdir()
            check(True, COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods)
            # A leftover sim-image directory no longer affects cache usability or driver flags.
            (root / "sim-image").mkdir()
            check(True, COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods)
            check(True, JOB_NAME="seed", COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods)
            # An API npm directory is not part of the launch simulator's cache root contract.
            (root / "api-npm").mkdir()
            check(True, COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods)
            (root / "npm").mkdir()
            check(False, COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods)
            for name in ("cocoapods", "react-native", "expo-template"):
                (root / name).mkdir()
            check(True, COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods,
                  DOWNLOAD_MATCHED="lift-ios-deps-v3-known-prev")
            check(False, COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods,
                  DOWNLOAD_MATCHED="lift-ios-deps-v3-known-prev", TOOLCHAIN="")
            # Consumers hand the exact-key shell to the driver (which verifies it and falls back on any
            # mismatch). The seed never reuses one, and the shell directory never affects other caches.
            usable = dict(COMPILER_MATCHED=compiler, METRO_MATCHED=metro, PREBUILT_PODS_MATCHED=pods,
                          DOWNLOAD_MATCHED="lift-ios-deps-v3-known-prev")
            shell_dir = root / "shell-launch"
            use = ["--use-shell", "--shell-cache", str(shell_dir)]
            check(True, use, SHELL_REUSE="true", SHELL_RESTORE_HIT="true", **usable)
            check(True, prove + use, SHELL_REUSE="true", PROVE_SHELL="true", **usable)
            check(False, prove + use, SHELL_REUSE="true", PROVE_SHELL="true", TOOLCHAIN="")
            check(True, SHELL_REUSE="false", SHELL_RESTORE_HIT="true", **usable)
            check(True, JOB_NAME="seed", SHELL_REUSE="true", SHELL_RESTORE_HIT="true", **usable)
            # A restored shell survives; a miss's partial extraction is cleared before the driver runs.
            shell_dir.mkdir()
            (shell_dir / "shell.tar.gz").write_bytes(b"restored")
            check(True, use, SHELL_REUSE="true", SHELL_RESTORE_HIT="true", **usable)
            self.assertTrue((shell_dir / "shell.tar.gz").is_file())
            check(True, SHELL_REUSE="false", **usable)
            self.assertTrue((shell_dir / "shell.tar.gz").is_file())
            check(True, prove + use, SHELL_REUSE="true", PROVE_SHELL="true", SHELL_RESTORE_HIT="false", **usable)
            self.assertFalse(os.path.lexists(shell_dir))
            # A symlinked or non-directory shell path is removed without following it, even on a hit.
            real = Path(folder) / "real-shell"
            real.mkdir()
            (real / "keep").write_text("outside")
            shell_dir.symlink_to(real)
            check(True, use, SHELL_REUSE="true", SHELL_RESTORE_HIT="true", **usable)
            self.assertFalse(os.path.lexists(shell_dir))
            self.assertTrue((real / "keep").is_file())
            shell_dir.write_text("not a directory")
            check(True, use, SHELL_REUSE="true", SHELL_RESTORE_HIT="true", **usable)
            self.assertFalse(os.path.lexists(shell_dir))
            # Seed jobs never delete or reuse the shell directory they may stage into.
            shell_dir.mkdir()
            check(True, JOB_NAME="seed", SHELL_REUSE="true", **usable)
            self.assertTrue(shell_dir.is_dir())
            # A symlinked cache root disables both the cache root and shell reuse.
            shutil.rmtree(shell_dir)
            moved = Path(folder) / "real-root"
            root.rename(moved)
            root.symlink_to(moved)
            check(False, SHELL_REUSE="true", SHELL_RESTORE_HIT="true", **usable)
            root.unlink()
            moved.rename(root)

    def test_restore_does_not_imply_compiler_hits_or_double_count_diagnostics(self):
        script = self.step_shell("Report archive restores and compiler reuse")
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            log = Path(folder) / "evidence/xcodebuild.log"
            log.parent.mkdir()
            def report(text):
                log.write_text(text)
                return subprocess.check_output(["bash", "-eo", "pipefail", "-c", script], cwd=folder,
                    env={"PATH": os.environ["PATH"], "GITHUB_STEP_SUMMARY": "/dev/null",
                         "COMPILER_HIT": "true", "CACHE_USABLE": "true"}, text=True)
            key = "llvmcas://" + "ab" * 32
            miss = "note: cache miss: llvmcas://" + "1" * 64 + " (in target 'Pods')\nCache miss\n"
            hit = f"note: cache hit: {key}\nCache hit\n"
            replay = f"note: replayed cache hit: {key} (in target 'ReactCodegen' from project 'Pods')\nCache hit\n"
            other = "note: replayed cache hit: llvmcas://" + "2" * 64 + "\nCache hit\n"
            self.assertIn("hits=0 misses=1", report(miss))
            self.assertIn("hits=1 misses=1", report(hit + hit + miss))
            self.assertIn("hits=1 misses=0", report(replay))
            self.assertIn("hits=2 misses=1", report(replay + replay + hit + other + miss + miss))
            self.assertIn("hits=1 misses=1", report(f"note: cache miss: {key}\n" + replay))
            self.assertIn("unavailable", report("Cache hit\n"))
            invalid = (
                "Cache miss\nnote: replayed cache hit:\n"
                f"warning: note: replayed cache hit: {key}\n"
                f"note: replayed cache hit: {key[:-1]}\n"
                f"note: cache hit: {key}0\n"
                f"note: replayed cache hit: {key[:-1]}z\n"
                f"note: replayed cache miss: {key}\n"
                f"note: cache hit: {key}/extra\n"
            )
            self.assertIn("unavailable", report(invalid))


def cancel(signum, frame):
    raise KeyboardInterrupt


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, cancel)
    with FIXTURES:
        unittest.main()
