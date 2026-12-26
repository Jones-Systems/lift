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
import unittest.mock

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
        cls.write(source, impact.E2E_WORKFLOW, (ROOT / impact.E2E_WORKFLOW).read_text())
        cls.write(source, "apps/form/scripts/ci-ios-simulator.py", "# fixture driver\n")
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
        self.assertEqual(result["read_cache_eligible"], "true")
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
                self.assertEqual(result["read_cache_eligible"], "false")
                self.assertEqual(result["input_digest"], "")
        for event in ({}, None, {"number": 42}, {**self.event, "action": "closed"}):
            self.assertEqual(impact.observe(self.source, self.tooling, self.env, event)["input_digest"], "")
        self.event["pull_request"]["base"]["sha"] = "e" * 40
        self.assertEqual(self.observe()["reason"], "merge-parent-mismatch")

    def test_stacked_and_stale_base_read_only_after_all_other_checks(self):
        pr = self.event["pull_request"]
        pr["base"]["ref"] = "work/parent"
        self.assertEqual(self.observe()["read_cache_eligible"], "true")
        pr["base"]["sha"] = "e" * 40
        stale = self.observe()
        self.assert_full(stale)
        self.assertEqual(stale["read_cache_eligible"], "true")
        self.assertEqual((stale["input_digest"], stale["record_digest"]), ("", ""))
        self.assertNotIn("record", stale)
        self.assertEqual(impact.shadow(self.tooling, self.env, self.event)["reason"], "merge-parent-mismatch")
        for part in ("head", "base"):
            pr[part]["repo"]["full_name"] = "fork/lift"
            self.assertEqual(self.observe()["read_cache_eligible"], "false")
            pr[part]["repo"]["full_name"] = "Jones-Systems/lift"
        self.write(self.tooling, "apps/form/scripts/driver.py", "dirty")
        self.assertEqual(self.observe()["read_cache_eligible"], "false")
        self.merge()
        (self.tooling / impact.TEST).unlink()
        self.merge()
        self.assertEqual(self.observe()["read_cache_eligible"], "false")

    def test_only_exact_second_parent_allows_a_read(self):
        tree = git(self.tooling, "write-tree")
        for parents in ((self.head,), (self.head, self.base), (self.initial_merge, self.base),
                        (self.base, self.head, self.initial_merge)):
            sha = git(self.tooling, "commit-tree", tree, *(arg for p in parents for arg in ("-p", p)),
                      data="bad merge\n")
            git(self.tooling, "update-ref", "HEAD", sha)
            self.env.update(GITHUB_SHA=sha, GITHUB_WORKFLOW_SHA=sha)
            result = self.observe()
            self.assertEqual(result["reason"], "merge-parent-mismatch")
            self.assertEqual(result["read_cache_eligible"], "false")
            self.assertFalse(result["input_digest"])

    def test_e2e_binds_its_own_workflow_and_exact_head_without_launch_receipt(self):
        def read():
            return impact.observe(self.source, self.tooling, self.env, self.event,
                                  self.tooling / impact.HELPER, workflow=impact.E2E_WORKFLOW)
        self.assertEqual(read()["read_cache_eligible"], "false")
        self.env["GITHUB_WORKFLOW_REF"] = self.env["GITHUB_WORKFLOW_REF"].replace(impact.WORKFLOW, impact.E2E_WORKFLOW)
        self.event["action"] = "labeled"
        for base in (self.base, "e" * 40):
            self.event["pull_request"]["base"].update(sha=base, ref="work/parent")
            result = read()
            self.assertEqual(result["read_cache_eligible"], "true")
            self.assertFalse(result["input_digest"])
        self.event["pull_request"]["head"]["sha"] = self.base
        self.assertEqual(read()["read_cache_eligible"], "false")

    def test_scheduled_provenance_requires_own_default_branch_revision(self):
        ref = "refs/heads/build/lift"
        env = {**self.env, "SOURCE_SHA": self.initial_merge, "GITHUB_EVENT_NAME": "schedule",
               "GITHUB_REF": ref, "GITHUB_WORKFLOW_REF": "Jones-Systems/lift/" + impact.WORKFLOW + "@" + ref}
        event = {"repository": {"default_branch": "build/lift"}}
        for payload in (event, {"repository": {}}, {"schedule": "43 4 * * *"}):
            self.assertTrue(impact.observe(self.tooling, self.tooling, env, payload)["input_digest"])
        for bad in ({"repository": None}, {"repository": {"default_branch": "other"}},
                    {"repository": {"default_branch": ""}}):
            self.assertFalse(impact.observe(self.tooling, self.tooling, env, bad)["input_digest"])
        wrong = impact.observe(self.source, self.tooling, {**env, "SOURCE_SHA": self.head}, event)
        self.assertEqual(wrong["reason"], "schedule-ref-mismatch")
        self.assertEqual(wrong["read_cache_eligible"], "false")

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
        self.assertRegex(outputs, r"\Anode_version=24\.24\.0\ninput_digest=[0-9a-f]{64}\nrecord_digest=[0-9a-f]{64}\nmode=full\nidentity_status=unknown\nreuse=unknown\nread_cache_eligible=true\n\Z")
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

    def test_failed_import_search_is_unknown_and_only_exit_one_means_no_matches(self):
        run = subprocess.run
        for failed_pattern in (impact.STATIC_IMPORT, impact.DYNAMIC_IMPORT):
            for code, expected in ((1, ("true", "shadow-only-dependency-closure-unverified")),
                                   (2, ("unknown", "git-object-unavailable")),
                                   (128, ("unknown", "git-object-unavailable"))):
                def search(args, **kwargs):
                    if "grep" in args and failed_pattern in args:
                        raise subprocess.CalledProcessError(code, args)
                    return run(args, **kwargs)
                with self.subTest(code=code, pattern=failed_pattern), \
                        unittest.mock.patch.object(impact.subprocess, "run", search):
                    result = self.shadow()
                    self.assertEqual((result["would_skip"], result["reason"]), expected)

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
        token = r"!cancelled\(\)|success\(\)|[A-Za-z_][A-Za-z0-9_.-]*|'[^']*'|==|!=|!|&&|\|\||[()]"
        tokens = re.findall(token, expression)
        self.assertEqual("".join(tokens), re.sub(r"\s+", "", expression))
        mapped = []
        for item in tokens:
            if item in ("&&", "||"):
                mapped.append({"&&": "and", "||": "or"}[item])
            elif item == "!":
                mapped.append("not")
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
        self.assertEqual(re.findall(r"^        if: (.+)$", build, re.M), ["steps.warm.outcome != 'success'"])
        self.assertIn("if: always() && steps.warm.outcome != 'success'\n        uses: actions/upload-artifact@", WORKFLOW)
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
        simulator = WORKFLOW.split("\n  simulator:\n", 1)[1].split("\n  seed:\n", 1)[0]
        self.assertNotIn("needs:", simulator)
        self.assertNotIn("needs.native-shadow", simulator)
        self.assertNotIn("would_skip", simulator)
        self.assertIn("embedded_js_sha256", simulator)

    def test_caches_never_restore_build_products(self):
        paths = re.findall(r"~/\.lift-ios-cache/[a-z-]+", WORKFLOW)
        self.assertEqual(sorted(set(paths)), ["~/.lift-ios-cache/cocoapods", "~/.lift-ios-cache/expo-modules-jsi",
                                             "~/.lift-ios-cache/expo-template", "~/.lift-ios-cache/metro-cache",
                                             "~/.lift-ios-cache/npm", "~/.lift-ios-cache/prebuilt-pods",
                                             "~/.lift-ios-cache/react-native",
                                             "~/.lift-ios-cache/xcode-cas"])
        self.assertNotIn("DerivedData", WORKFLOW)
        self.assertNotIn("Build/Products", WORKFLOW)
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
        self.assertIn("  schedule:\n    - cron: '43 4 * * *'", WORKFLOW)
        push_block = WORKFLOW.split("\n  push:\n", 1)[1].split("\n  pull_request:\n", 1)[0]
        self.assertIn("    branches: [build/lift]\n", push_block)
        self.assertEqual(re.findall(r"      - '([^']+)'", push_block), [
            "apps/form/package.json",
            "apps/form/package-lock.json",
            "apps/form/app.json",
            "apps/form/app.config.*",
            "apps/form/babel.config.*",
            "apps/form/.babelrc*",
            "apps/form/tsconfig.json",
            "apps/form/metro.config.*",
            "apps/form/scripts/ship-config.cjs",
            "apps/form/modules/**",
            "!apps/form/modules/**/*.md",
            "apps/form/plugins/**",
            "!apps/form/plugins/**/*.md",
            "apps/form/scripts/ci-ios-simulator.py",
            "apps/form/scripts/ios_e2e.py",
            "scripts/native-impact.py",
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
                ({"github.event_name": "schedule"}, "seed"),
                ({"github.event_name": "schedule", "github.event.repository.default_branch": ""}, "seed"),
                ({"github.event_name": "schedule", "github.event.repository.default_branch": "other"}, None),
                ({"github.event_name": "schedule", "github.repository": "other/lift"}, None),
                ({"github.event_name": "push", "github.event.repository.default_branch": ""}, None),
                ({"github.event.repository.default_branch": ""}, "simulator"),
                ({"github.event_name": "schedule", "github.ref": "refs/heads/work/topic"}, None),
                ({"github.event_name": "push", "github.ref": "refs/heads/work/topic"}, None),
                ({"github.event_name": "push", "github.repository": "other/lift"}, None),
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
                values.update({"needs.native-shadow.outputs.seed": str(seed).lower(), "!cancelled()": active,
                               "success()": active})
                jobs = [name for name, job in (("simulator", consumer), ("seed", producer))
                        if self.evaluate(re.search(r"^    if: (?:>-\s+)?\$\{\{ (.*?) \}\}", job, re.M | re.S)[1], values)]
                self.assertEqual(jobs, [expected] if active and expected else [], changes)

    def test_only_a_complete_seed_hit_skips_restore_build_and_upload(self):
        self.assertIn('saves=skipped', WORKFLOW.split("        id: warm\n", 1)[1].split("\n      - ", 1)[0])
        warm = WORKFLOW.split("        id: warm\n", 1)[1].split("        run:", 1)[0]
        guard = warm.split("if: >-", 1)[1]
        hits = {f"steps.{name}.outputs.cache-hit": "true" for name in (
            "downloads_lookup", "compiler_lookup", "prebuilt_pods_lookup", "metro_lookup", "maestro_cache")}
        values = {**hits, "github.job": "seed", "inputs.source_sha": ""}
        self.assertTrue(self.evaluate(guard, values))
        for change in ({"github.job": "simulator"}, {"inputs.source_sha": "a" * 40},
                       *({name: value} for name in hits for value in ("", "false"))):
            self.assertFalse(self.evaluate(guard, {**values, **change}), change)
        for step in WORKFLOW.split("\n      - "):
            if "uses: actions/cache/restore@" in step:
                if "lookup-only: true" in step:
                    self.assertIn("github.job == 'seed'", step)
                    self.assertNotIn("restore-keys:", step)
                else:
                    self.assertIn("steps.warm.outcome != 'success'", step)
                self.assertIn("steps.cache_keys.outputs.toolchain != ''", step)

    def test_exact_cache_keys_and_success_only_publication(self):
        self.assertNotIn("uses: actions/cache@", WORKFLOW)
        self.assertEqual(WORKFLOW.count("uses: actions/cache/restore@"), 9)
        self.assertEqual(WORKFLOW.count("lookup-only: true"), 5)
        self.assertEqual(WORKFLOW.count("uses: actions/cache/save@"), 5)
        self.assertEqual(WORKFLOW.count("restore-keys:"), 2)
        for name in ("package.json", "package-lock.json"):
            self.assertIn(f"hashFiles('source/apps/form/{name}')", WORKFLOW)
        self.assertIn('--pod-input-digest source/apps/form', WORKFLOW)
        keys = re.findall(r"^          key: &[a-z_]+ (.+)$", WORKFLOW, re.M)
        self.assertEqual(keys, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-pods-v1-${{ steps.cache_keys.outputs.prebuilt_pods }}",
            "lift-ios-metro-v1-${{ steps.cache_keys.outputs.node }}-${{ steps.cache_keys.outputs.lock }}-${{ steps.metro_key.outputs.namespace }}",
            "lift-maestro-v1-2.11.0-5384593cb4e7a106"])
        restore_prefixes = re.findall(r"^            (lift-ios-[^\n]+)$", WORKFLOW, re.M)
        self.assertEqual(restore_prefixes, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-",
            "lift-ios-xcas-v6-${{ steps.cache_keys.outputs.toolchain }}-"])
        steps = WORKFLOW.split("\n      - ")
        summary = self.step_shell("Report shared cache saves")
        self.assertIn('>> "$GITHUB_STEP_SUMMARY"', summary)
        for cache in ("downloads", "compiler", "prebuilt_pods", "metro", "maestro_cache"):
            usable_key = "steps.native_build.outputs.cache_usable"
            if cache == "maestro_cache":
                usable_key = "steps.maestro_prepare.outputs.maestro_ready"
            else:
                restore = next(step for step in steps if f"id: {cache}\n" in step)
                self.assertIn(f"path: *{cache}_path", restore)
                self.assertIn(f"key: *{cache}_key", restore)
                self.assertEqual("restore-keys:" in restore, cache in ("downloads", "compiler"))
            self.assertIn(f"path: &{cache}_path", WORKFLOW)
            self.assertIn(f"key: &{cache}_key ", WORKFLOW)
            save = next(step for step in steps if "uses: actions/cache/save@" in step and f"key: *{cache}_key" in step)
            self.assertIn(f"path: *{cache}_path", save)
            self.assertNotIn("restore-keys:", save)
            self.assertLess(WORKFLOW.index("actions/upload-artifact@"), WORKFLOW.index(save))
            self.assertIn(f"id: save_{cache}\n", save)
            self.assertIn(f"steps.save_{cache}.outcome", summary)
            guard = re.search(r"if: \$\{\{ (.+) \}\}", save)[1]
            values = {"success()": True, "github.job": "seed", usable_key: "true",
                      f"steps.{cache}.outputs.cache-hit": ""}
            if cache in ("downloads", "compiler", "prebuilt_pods"):
                values[f"steps.native_build.outputs.{cache}_ready"] = "true"
            if cache == "metro":
                expected = "steps.metro_key.outputs.namespace"
                exported = "steps.native_build.outputs.metro_export"
                values.update({expected: "a" * 16, exported: "a" * 16})
                for change in ({exported: ""}, {exported: "b" * 16}, {expected: "", exported: ""}):
                    self.assertFalse(self.evaluate(guard, {**values, **change}), change)
            self.assertTrue(self.evaluate(guard, values))
            for key, value in (("success()", False), ("github.job", "simulator"),
                               (usable_key, ""),
                               (f"steps.{cache}.outputs.cache-hit", "true")):
                self.assertFalse(self.evaluate(guard, {**values, key: value}))

    def test_seed_rejects_unready_archives_even_after_successful_build(self):
        for cache in ("downloads", "compiler", "prebuilt_pods"):
            save = next(step for step in WORKFLOW.split("\n      - ")
                        if "uses: actions/cache/save@" in step and f"key: *{cache}_key" in step)
            guard = re.search(r"if: \$\{\{ (.+) \}\}", save)[1]
            for ready in ("", "false", "true"):
                with self.subTest(cache=cache, ready=ready):
                    self.assertEqual(self.evaluate(guard, {
                        "success()": True, "github.job": "seed", "steps.native_build.outputs.cache_usable": "true",
                        f"steps.{cache}.outputs.cache-hit": "false",
                        f"steps.native_build.outputs.{cache}_ready": ready,
                    }), ready == "true")

    def test_cache_inputs_require_provenance(self):
        step = WORKFLOW.split("        id: cache_keys\n", 1)[1].split("\n      - ", 1)[0]
        self.assertNotIn("        if:", step)
        guard = self.expression("CACHE_ALLOWED")
        for job, read, digest, expected in (
                ("seed", "true", "a" * 64, True), ("seed", "true", "", False),
                ("simulator", "true", "a" * 64, True), ("simulator", "true", "", True),
                ("simulator", "false", "", False), ("simulator", "", "", False)):
            self.assertEqual(self.evaluate(guard, {"github.job": job,
                "steps.native_identity.outputs.read_cache_eligible": read,
                "steps.native_identity.outputs.input_digest": digest}), expected)

    def cache_keys(self, folder, **changes):
        script = """
          xcodebuild() { printf 'Xcode 27.0\\nBuild version 27A266a\\n'; }
          xcrun() { echo 27.0; }
          node() { echo v24.24.0; }
          pod() { echo 1.17.0; }
        """ + self.step_shell("Cache key inputs")
        env = {"PATH": os.environ["PATH"], "GITHUB_OUTPUT": "/dev/stdout", "ImageOS": "macos27",
               "CACHE_ALLOWED": "true", "NODE_VERSION": impact.IOS_NODE_VERSION,
               "LOCK": "1" * 64, "PACKAGE": "2" * 64,
               "SIM_DRIVER": str(ROOT / "apps/form/scripts/ci-ios-simulator.py")}
        output = subprocess.run(["bash", "-eo", "pipefail", "-c", script], cwd=folder, check=True,
                                env={**env, **changes}, text=True, capture_output=True)
        return dict(line.split("=", 1) for line in output.stdout.splitlines())

    def test_pod_key_covers_preinstall_config_and_local_plugins(self):
        temp = tempfile.TemporaryDirectory(dir=ROOT / "scripts")
        self.addCleanup(temp.cleanup)
        app = Path(temp.name) / "source/apps/form"
        (app / "modules/example").mkdir(parents=True)
        (app / "plugins/example").mkdir(parents=True)
        for name in ("app.json", "app.config.ts", "modules/example/example.podspec"):
            (app / name).write_text("initial")

        # These inputs to the old workflow remain identical across the edits below.
        def pods():
            return self.cache_keys(temp.name, APP_JSON="3" * 64, APP_CONFIG="4" * 64,
                                   MODULES_NATIVE="5" * 64)["prebuilt_pods"]

        baseline = pods()
        (app / "plugins/example/README.md").write_text("unrelated")
        self.assertEqual(pods(), baseline)
        for path in ("app.config.js", "app.config.cjs", "app.config.mjs",
                     "modules/example/package.json", "modules/example/index.ts", "plugins/example/index.cjs",
                     "plugins/plugin.js", "plugins/example/plugin.mjs", "plugins/example/plugin.podspec"):
            with self.subTest(path=path):
                (app / path).write_text("changed")
                changed = pods()
                self.assertNotEqual(changed, baseline, path)
                baseline = changed

    def test_cache_keys_require_complete_source_and_toolchain(self):
        temp = tempfile.TemporaryDirectory(dir=ROOT / "scripts")
        self.addCleanup(temp.cleanup)
        app = Path(temp.name) / "source/apps/form"
        (app / "modules/example").mkdir(parents=True)
        files = ("app.json", "app.config.ts", "modules/example/example.podspec")
        for name in files:
            (app / name).write_text("initial")

        def key(**changes):
            return self.cache_keys(temp.name, **changes)

        baseline = key()
        self.assertEqual(set(baseline), {"toolchain", "lock", "node", "prebuilt_pods"})
        self.assertEqual(baseline["node"], impact.IOS_NODE_VERSION)
        self.assertEqual(baseline["lock"], "1" * 64)
        for field in ("toolchain", "prebuilt_pods"):
            self.assertRegex(baseline[field], r"^[0-9a-f]{16}$")
        self.assertEqual(key(ImageVersion="updated"), baseline)
        for field in ("LOCK", "PACKAGE", "ImageOS"):
            self.assertNotEqual(key(**{field: "f" * 64})["prebuilt_pods"], baseline["prebuilt_pods"])
            self.assertEqual(key(**{field: ""}), {})
        for name in files:
            (app / name).write_text("changed")
            self.assertNotEqual(key()["prebuilt_pods"], baseline["prebuilt_pods"], name)
            (app / name).unlink()
            self.assertEqual(key(), {}, name)
            (app / name).write_text("initial")
        self.assertEqual(key(CACHE_ALLOWED="false"), {})
        self.assertEqual(key(NODE_VERSION="24.24.1"), {})

    def test_metro_key_uses_launch_driver_and_exact_source_config(self):
        self.assertIn("id: metro_key\n        if: steps.cache_keys.outputs.toolchain != ''", WORKFLOW)
        for step in ("metro_lookup", "metro"):
            guard = WORKFLOW.split(f"        id: {step}\n", 1)[1].splitlines()[0]
            self.assertIn("steps.metro_key.outputs.namespace != ''", guard)
        script = self.step_shell("Resolve launch Metro namespace")
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            (Path(folder) / "tooling").symlink_to(ROOT)
            app = Path(folder) / "source/apps/form"
            (app / "scripts").mkdir(parents=True)
            (app / "package-lock.json").write_text("{}")
            (app / "app.json").write_text("{}")

            def namespace():
                output = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                    cwd=folder, text=True, env={"PATH": os.environ["PATH"], "GITHUB_OUTPUT": "/dev/stdout"})
                self.assertRegex(output, r"^namespace=[0-9a-f]{16}\n$")
                return output

            baseline = namespace()
            (app / "unrelated.ts").write_text("export {};")
            self.assertEqual(namespace(), baseline)
            for name in ("babel.config.cjs", "metro.config.js", "app.config.ts", "app.config.js",
                         "package.json", "tsconfig.json", ".babelrc", ".babelrc.js", ".babelrc.json",
                         "scripts/ship-config.cjs", "app.json", "package-lock.json"):
                (app / name).write_text("changed")
                updated = namespace()
                self.assertNotEqual(updated, baseline, name)
                baseline = updated

    def test_cold_and_partial_restores_still_build_exact_source_once(self):
        script = """python3() { printf '%s\\n' "$@"; }\n""" + self.step_shell("Build and launch exact source")
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            root = Path(folder) / ".lift-ios-cache"
            env = {"HOME": folder, "GITHUB_WORKSPACE": folder, "SOURCE_SHA": "a" * 40,
                   "TOOLCHAIN": "known", "JOB_NAME": "simulator", "GITHUB_OUTPUT": "/dev/null"}

            def check(enabled, **changes):
                command = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                  env={**env, **changes}, text=True)
                expected = ["tooling/apps/form/scripts/ci-ios-simulator.py", "--source", "source",
                            "--output", "evidence", "--scratch-parent", folder, "--sha", env["SOURCE_SHA"],
                            "--jobs", "2"]
                if enabled:
                    expected.extend(["--cache-root", str(root)])
                if changes.get("JOB_NAME") != "seed":
                    expected.append("--cache-read-only")
                self.assertEqual(command.splitlines(), expected)
            check(True)
            check(True, JOB_NAME="seed")
            check(False, TOOLCHAIN="")
            missing = subprocess.run(["bash", "-eo", "pipefail", "-c", script],
                                     env={**env, "JOB_NAME": "seed", "TOOLCHAIN": ""},
                                     text=True, capture_output=True)
            self.assertEqual(missing.returncode, 1)
            self.assertEqual(missing.stdout, "")
            self.assertIn("Missing verified seed keys", missing.stderr)
            (root / "xcode-cas").mkdir(parents=True)
            check(False)
            matched = {"COMPILER_MATCHED": "lift-ios-xcas-v6-known-prev"}
            check(True, **matched)
            check(False, **matched, METRO_MATCHED="absent")
            (root / "metro-cache").mkdir()
            check(False, **matched)
            matched["METRO_MATCHED"] = "lift-ios-metro-v1-24.24.0-prev"
            check(True, **matched)
            (root / "prebuilt-pods").mkdir()
            check(False, **matched)
            matched["PREBUILT_PODS_MATCHED"] = "lift-ios-pods-v1-0123456789abcdef"
            check(False, **matched)
            (root / "expo-modules-jsi").mkdir()
            check(True, **matched)
            check(True, **matched, JOB_NAME="seed")
            (root / "npm").mkdir()
            check(False, **matched)
            for name in ("cocoapods", "react-native", "expo-template"):
                (root / name).mkdir()
            matched["DOWNLOAD_MATCHED"] = "lift-ios-deps-v3-known-prev"
            check(True, **matched)
            check(False, **matched, TOOLCHAIN="")

    def test_restore_does_not_imply_compiler_hits_or_double_count_diagnostics(self):
        script = self.step_shell("Report archive restores and compiler reuse")
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            log = Path(folder) / "evidence/xcodebuild.log"
            log.parent.mkdir()
            (Path(folder) / "tooling").symlink_to(ROOT, target_is_directory=True)
            manifest = {"build_telemetry": {"elapsed_seconds": 12.3}, "startup_seconds": {"maestro": 43.2},
                        "stage_seconds": {"build": 32, "journeys": 73}}
            (log.parent / "manifest.json").write_text(json.dumps(manifest))
            def report(text):
                log.write_text(text)
                return subprocess.check_output(["bash", "-eo", "pipefail", "-c", script], cwd=folder,
                    env={"PATH": os.environ["PATH"], "GITHUB_STEP_SUMMARY": "/dev/null",
                         "COMPILER": "hit", "CACHE_USABLE": "true", "DOWNLOADS": "prefix",
                         "PREBUILT_PODS": "miss"}, text=True)
            key = "llvmcas://" + "ab" * 32
            miss = "note: cache miss: llvmcas://" + "1" * 64 + " (in target 'Pods')\nCache miss\n"
            hit = f"note: cache hit: {key}\nCache hit\n"
            replay = f"note: replayed cache hit: {key} (in target 'ReactCodegen' from project 'Pods')\nCache hit\n"
            other = "note: replayed cache hit: llvmcas://" + "2" * 64 + "\nCache hit\n"
            summary, = report(miss).splitlines()
            self.assertIn("downloads=prefix compiler=hit prebuilt_pods=miss", summary)
            self.assertIn("xcodebuild=12.3s maestro_journeys=43.2s", summary)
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
