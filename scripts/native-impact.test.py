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

    def merge_with_parents(self, *parents):
        """Make the checked-out merge ref a commit with exactly these parents."""
        git(self.tooling, "add", "--all")
        tree = git(self.tooling, "write-tree")
        sha = git(self.tooling, "commit-tree", tree,
                  *(arg for parent in parents for arg in ("-p", parent)), data="fixture merge\n")
        git(self.tooling, "update-ref", "HEAD", sha)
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
                self.assertEqual((result["input_digest"], result["read_cache_eligible"]), ("", "false"))
        for event in ({}, None, {"number": 42}, {**self.event, "action": "closed"}):
            result = impact.observe(self.source, self.tooling, self.env, event)
            self.assertEqual((result["input_digest"], result["read_cache_eligible"]), ("", "false"))
        self.event["pull_request"]["base"]["sha"] = "e" * 40
        self.assertEqual(self.observe()["reason"], "merge-parent-mismatch")

    def test_manual_dispatch_still_full_with_explicit_source(self):
        self.env.update(GITHUB_EVENT_NAME="workflow_dispatch", GITHUB_REF="refs/heads/build/lift",
                        GITHUB_WORKFLOW_REF="Jones-Systems/lift/" + impact.WORKFLOW + "@refs/heads/build/lift")
        self.event = {"inputs": {"source_sha": self.env["SOURCE_SHA"]}}
        self.assert_full(self.observe())
        self.assertTrue(self.observe()["input_digest"])
        self.assertEqual(self.observe()["read_cache_eligible"], "true")
        self.event = {"inputs": {}}
        self.assertEqual((self.observe()["input_digest"], self.observe()["read_cache_eligible"]), ("", "false"))
        self.event = {"inputs": []}
        self.assertEqual((self.observe()["input_digest"], self.observe()["read_cache_eligible"]), ("", "false"))

    def test_push_to_default_branch_computes_provenance_and_rejects_other_refs(self):
        sha = self.env["GITHUB_SHA"]
        env = {**self.env, "SOURCE_SHA": sha, "GITHUB_EVENT_NAME": "push",
               "GITHUB_REF": "refs/heads/build/lift",
               "GITHUB_WORKFLOW_REF": "Jones-Systems/lift/" + impact.WORKFLOW + "@refs/heads/build/lift"}
        event = {"ref": "refs/heads/build/lift", "after": sha}
        result = impact.observe(self.tooling, self.tooling, env, event, self.tooling / impact.HELPER)
        self.assert_full(result)
        self.assertRegex(result["input_digest"], r"^[0-9a-f]{64}$")
        self.assertEqual(result["read_cache_eligible"], "true")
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
            self.assertEqual(failed["read_cache_eligible"], "false")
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
        self.assertRegex(outputs, r"\Ainput_digest=[0-9a-f]{64}\nrecord_digest=[0-9a-f]{64}\nmode=full\nidentity_status=unknown\nreuse=unknown\nread_cache_eligible=true\n\Z")
        summary = Path(self.env["GITHUB_STEP_SUMMARY"]).read_text()
        self.assertNotIn("do not execute", summary)
        self.assertLess(len(summary), 8192)
        self.event["pull_request"]["base"]["ref"] = "bad\n```\nINJECTED=1"
        with contextlib.redirect_stdout(io.StringIO()) as captured:
            impact.emit(self.observe(), {})
        self.assertNotIn("INJECTED", captured.getvalue())

    def test_unavailable_and_stale_base_outputs_are_empty_digests_with_explicit_eligibility(self):
        self.env["GITHUB_OUTPUT"] = str(self.parent / "outputs")
        outputs = Path(self.env["GITHUB_OUTPUT"])
        tail = "mode=full\nidentity_status=unknown\nreuse=unknown\n"
        self.event["pull_request"]["base"]["sha"] = "e" * 40
        with contextlib.redirect_stdout(io.StringIO()):
            impact.emit(self.observe(), self.env)
        self.assertEqual(outputs.read_text(), "input_digest=\nrecord_digest=\n" + tail + "read_cache_eligible=true\n")
        outputs.unlink()
        self.env["GITHUB_REPOSITORY"] = "other/repo"
        with contextlib.redirect_stdout(io.StringIO()):
            impact.emit(self.observe(), self.env)
        self.assertEqual(outputs.read_text(), "input_digest=\nrecord_digest=\n" + tail + "read_cache_eligible=false\n")

    def test_stale_base_merge_ref_may_read_caches_but_gets_no_identity(self):
        full = self.observe()
        self.assertEqual(full["read_cache_eligible"], "true")
        self.assertTrue(full["input_digest"] and full["record_digest"])
        # The event's base moved on after GitHub built the merge ref.
        for base_sha in ("e" * 40, self.initial_merge):
            with self.subTest(base_sha=base_sha):
                self.event["pull_request"]["base"]["sha"] = base_sha
                stale = self.observe()
                self.assert_full(stale)
                self.assertEqual((stale["input_digest"], stale["record_digest"], stale["reason"],
                                  stale["read_cache_eligible"]),
                                 ("", "", "merge-parent-mismatch", "true"))
                self.assertNotIn("record", stale)
        # An older first parent under the same exact head is stale in the same way.
        self.event["pull_request"]["base"]["sha"] = self.base
        self.merge_with_parents(self.initial_merge, self.head)
        stale = self.observe()
        self.assertEqual((stale["input_digest"], stale["reason"], stale["read_cache_eligible"]),
                         ("", "merge-parent-mismatch", "true"))

    def test_only_two_parents_with_the_exact_head_second_can_be_stale(self):
        for name, parents, base_sha in (
                ("wrong second parent", (self.base, self.initial_merge), "e" * 40),
                ("wrong second parent, matching base", (self.base, self.initial_merge), self.base),
                ("swapped parents", (self.head, self.base), "e" * 40),
                ("one parent", (self.base,), "e" * 40),
                ("head as only parent", (self.head,), "e" * 40),
                ("three parents", (self.base, self.head, self.initial_merge), "e" * 40)):
            with self.subTest(name=name):
                self.event["pull_request"]["base"]["sha"] = base_sha
                self.merge_with_parents(*parents)
                result = self.observe()
                self.assertEqual((result["input_digest"], result["record_digest"], result["reason"],
                                  result["read_cache_eligible"]),
                                 ("", "", "merge-parent-mismatch", "false"))

    def test_a_stale_base_never_excuses_another_provenance_failure(self):
        for name, change in (
                ("fork head", lambda: self.event["pull_request"]["head"]["repo"].update(full_name="fork/lift")),
                ("fork base", lambda: self.event["pull_request"]["base"]["repo"].update(full_name="fork/lift")),
                ("other repository", lambda: self.env.update(GITHUB_REPOSITORY="other/repo")),
                ("wrong workflow sha", lambda: self.env.update(GITHUB_WORKFLOW_SHA=self.base)),
                ("wrong workflow ref", lambda: self.env.update(GITHUB_WORKFLOW_REF="other/workflow@ref")),
                ("wrong merge ref", lambda: self.env.update(GITHUB_REF="refs/pull/43/merge")),
                ("wrong event head", lambda: self.event["pull_request"]["head"].update(sha="b" * 40)),
                ("wrong source sha", lambda: self.env.update(SOURCE_SHA="f" * 40)),
                ("wrong tooling sha", lambda: self.env.update(GITHUB_SHA=self.base)),
                ("closed action", lambda: self.event.update(action="closed")),
                ("not a pull request", lambda: self.env.update(GITHUB_EVENT_NAME="push"))):
            with self.subTest(name=name):
                saved_env, saved_event = dict(self.env), copy.deepcopy(self.event)
                self.event["pull_request"]["base"]["sha"] = "e" * 40
                change()
                result = self.observe()
                self.assertEqual((result["input_digest"], result["read_cache_eligible"]), ("", "false"))
                self.assertNotEqual(result["reason"], "merge-parent-mismatch")
                self.env, self.event = saved_env, saved_event

    def test_a_stale_base_still_needs_clean_checkouts_and_the_exact_helper(self):
        self.event["pull_request"]["base"]["sha"] = "e" * 40
        self.assertEqual(self.observe()["read_cache_eligible"], "true")
        for name, repo, path in (("dirty source", self.source, "apps/form/index.ts"),
                                 ("dirty tooling workflow", self.tooling, impact.WORKFLOW),
                                 ("dirty tooling helper", self.tooling, impact.HELPER)):
            with self.subTest(name=name):
                with (repo / path).open("a") as stream:
                    stream.write("\n# dirty\n")
                result = self.observe()
                self.assertEqual((result["reason"], result["read_cache_eligible"]), ("checkout-not-clean", "false"))
                git(repo, "checkout", "--", path)
                self.assertEqual(self.observe()["read_cache_eligible"], "true")
        with self.subTest(name="untracked source file"):
            (self.source / "untracked.txt").write_text("extra\n")
            result = self.observe()
            self.assertEqual((result["reason"], result["read_cache_eligible"]), ("checkout-not-clean", "false"))
            (self.source / "untracked.txt").unlink()
        with self.subTest(name="wrong executing helper"):
            result = impact.observe(self.source, self.tooling, self.env, self.event, __file__)
            self.assertEqual((result["reason"], result["read_cache_eligible"]),
                             ("helper-location-mismatch", "false"))

    def test_a_stale_base_still_needs_exact_tooling_bytes(self):
        # Git can consider CRLF checkout bytes clean while they differ from the committed blob.
        self.write(self.tooling, ".gitattributes", "apps/form/scripts/driver.py text eol=crlf\n")
        self.merge()
        driver = self.tooling / "apps/form/scripts/driver.py"
        driver.write_bytes(driver.read_bytes().replace(b"\n", b"\r\n"))
        git(self.tooling, "add", "apps/form/scripts/driver.py")
        self.assertEqual(git(self.tooling, "status", "--porcelain"), "")
        for base_sha in (self.base, "e" * 40):
            with self.subTest(base_sha=base_sha):
                self.event["pull_request"]["base"]["sha"] = base_sha
                result = self.observe()
                self.assertEqual((result["reason"], result["input_digest"], result["read_cache_eligible"]),
                                 ("tooling-driver-mismatch", "", "false"))

    def test_a_stale_base_still_needs_every_input_object(self):
        self.event["pull_request"]["base"]["sha"] = "e" * 40
        workflow = self.tooling / impact.WORKFLOW
        workflow.unlink()
        self.merge()
        result = self.observe()
        self.assertEqual((result["reason"], result["read_cache_eligible"]), ("missing-or-unsupported-input", "false"))
        workflow.write_text(WORKFLOW)
        self.merge()
        self.assertEqual(self.observe()["read_cache_eligible"], "true")
        link = self.source / "apps/form/escape"
        link.symlink_to("/must-not-read-this")
        self.source_changed()
        result = self.observe()
        self.assertEqual((result["reason"], result["read_cache_eligible"]), ("unsupported-tree-entry", "false"))
        link.unlink()
        self.source_changed()
        self.assertEqual(self.observe()["read_cache_eligible"], "true")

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
        # Negation is limited to `!(`: a bare `!x == y` would bind differently here.
        token = r"!cancelled\(\)|success\(\)|[A-Za-z_][A-Za-z0-9_.-]*|'[^']*'|==|!=|&&|\|\||!(?=\()|[()]"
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
        simulator, seed = WORKFLOW.split("\n  simulator:\n", 1)[1].split("\n  seed:\n", 1)
        # Mac allocation overlaps the Linux prediction; only the cache-writing seed job waits for it.
        self.assertNotIn("needs", re.findall(r"^    ([a-z-]+):", simulator, re.M))
        self.assertNotIn("needs.", simulator)
        self.assertIn("    needs: native-shadow\n", seed)
        guard = re.search(r"^    if: (.+)$", simulator, re.M).group(1)
        self.assertTrue(guard.startswith("${{ !cancelled() && ("), guard)
        self.assertNotIn("would_skip", guard)
        self.assertNotIn("outputs.would_skip", simulator + seed)

    def test_pairing_summary_needs_no_shadow_job_output(self):
        script = self.step_shell("Pair shadow prediction with build outcome")
        self.assertNotIn("would_skip", script)
        self.assertIn("Native impact shadow (prediction only)", script)
        with tempfile.TemporaryDirectory(prefix="native-pair-", dir=ROOT / "scripts") as folder:
            summary = Path(folder) / "summary"
            js = "ab" * 32
            manifest = Path(folder) / "evidence/manifest.json"
            manifest.parent.mkdir()

            def line(outcome, digest):
                return (f"build={outcome} embedded_js_sha256={digest}; shadow prediction runs in parallel job "
                        '"Native impact shadow (prediction only)", prediction only, build always runs')

            for outcome, written, expected_outcome, expected_digest in (
                    ("success", None, "success", "none"),
                    ("failure", json.dumps({"embedded_js_sha256": js}), "failure", js),
                    ("cancelled", json.dumps({"embedded_js_sha256": "not-a-digest"}), "cancelled", "none"),
                    ("", None, "unknown", "none"),
                    ("other", None, "unknown", "none")):
                with self.subTest(outcome=outcome):
                    summary.write_text("")
                    manifest.unlink(missing_ok=True)
                    if written is not None:
                        manifest.write_text(written)
                    subprocess.run(["bash", "-e", "-o", "pipefail", "-c", script], cwd=folder, check=True,
                                   env={"PATH": os.environ["PATH"], "BUILD_OUTCOME": outcome,
                                        "GITHUB_STEP_SUMMARY": str(summary)})
                    self.assertEqual(summary.read_text().splitlines(), [line(expected_outcome, expected_digest)])

    def test_source_is_checked_out_or_cloned_as_a_real_directory_never_linked(self):
        simulator = WORKFLOW.split("\n  simulator:\n", 1)[1].split("\n  seed:\n", 1)[0]
        steps = simulator.split("\n      - ")
        checkout = next(step for step in steps if step.startswith("uses: actions/checkout@") and "path: source" in step)
        clone = next(step for step in steps if step.startswith("name: Clone tooling checkout as exact source"))
        checkout_guard = re.search(r"if: \$\{\{ (.+) \}\}", checkout)[1]
        clone_guard = re.search(r"if: \$\{\{ (.+) \}\}", clone)[1]
        for sha, source_sha in (("a" * 40, "a" * 40), ("a" * 40, "b" * 40)):
            values = {"github.sha": sha, "env.SOURCE_SHA": source_sha}
            self.assertEqual(self.evaluate(clone_guard, values), sha == source_sha)
            self.assertNotEqual(self.evaluate(checkout_guard, values), self.evaluate(clone_guard, values))
        self.assertLess(simulator.index("path: source"), simulator.index("name: Clone tooling checkout as exact source"))
        self.assertLess(simulator.index("name: Clone tooling checkout as exact source"), simulator.index("id: native_identity"))
        self.assertIn("ref: ${{ env.SOURCE_SHA }}", checkout)
        self.assertIn("persist-credentials: false", checkout)
        self.assertIn("\n          cp -cR tooling source\n", clone)
        self.assertNotIn("ln ", clone)
        self.assertIn('test "$(git -C source rev-parse HEAD)" = "$SOURCE_SHA"', clone)
        # `cp -c` needs APFS; run the same script with a portable copy to prove the resulting layout.
        script = 'cp() { shift; command cp -R "$@"; }\n' + self.step_shell("Clone tooling checkout as exact source")
        with tempfile.TemporaryDirectory(prefix="native-clone-", dir=ROOT / "scripts") as folder:
            tooling = Path(folder) / "tooling"
            tooling.mkdir()
            git(tooling, "init", "--quiet", "--template=", "--initial-branch=fixture")
            git(tooling, "config", "user.email", "fixture@example.invalid")
            git(tooling, "config", "user.name", "Native fixture")
            (tooling / "file.txt").write_text("exact\n")
            git(tooling, "add", "--all")
            git(tooling, "commit", "--quiet", "-m", "fixture", "--no-gpg-sign")
            sha = git(tooling, "rev-parse", "HEAD")
            env = {"PATH": os.environ["PATH"], "SOURCE_SHA": sha}
            stale = Path(folder) / "source"
            stale.mkdir()
            (stale / "leftover.txt").write_text("replaced\n")
            subprocess.run(["bash", "-e", "-o", "pipefail", "-c", script], cwd=folder, env=env, check=True)
            source = Path(folder) / "source"
            self.assertTrue(source.is_dir() and not source.is_symlink())
            self.assertFalse((source / "leftover.txt").exists())
            self.assertEqual((source / "file.txt").read_text(), "exact\n")
            self.assertEqual(git(source, "rev-parse", "HEAD"), sha)
            failed = subprocess.run(["bash", "-e", "-o", "pipefail", "-c", script], cwd=folder,
                                    env={**env, "SOURCE_SHA": "b" * 40}, capture_output=True)
            self.assertNotEqual(failed.returncode, 0)

    def test_caches_never_restore_build_products(self):
        paths = re.findall(r"~/\.lift-ios-cache/[a-z-]+", WORKFLOW)
        self.assertEqual(sorted(set(paths)), ["~/.lift-ios-cache/cocoapods", "~/.lift-ios-cache/expo-modules-jsi",
                                             "~/.lift-ios-cache/expo-template", "~/.lift-ios-cache/metro-cache",
                                             "~/.lift-ios-cache/npm", "~/.lift-ios-cache/prebuilt-pods",
                                             "~/.lift-ios-cache/react-native", "~/.lift-ios-cache/sim-image",
                                             "~/.lift-ios-cache/xcode-cas"])
        self.assertNotIn("DerivedData", WORKFLOW)
        self.assertNotIn("Build/Products", WORKFLOW)
        for key in re.findall(r"^          key: (?:&[a-z_]+ )?(.+)$", WORKFLOW, re.M):
            if not key.startswith("*"):
                if key.startswith("lift-ios-simimg-v2-"):
                    self.assertIn("steps.cache_keys.outputs.sim_image", key)
                elif key.startswith("lift-ios-pods-v1-"):
                    self.assertIn("steps.cache_keys.outputs.prebuilt_pods", key)
                elif key.startswith("lift-maestro-v1-"):
                    self.assertRegex(key, r"^lift-maestro-v1-[0-9.]+-[0-9a-f]{16}$")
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
            "apps/form/package.json",
            "apps/form/package-lock.json",
            "apps/form/app.json",
            "apps/form/app.config.ts",
            "apps/form/scripts/ship-config.cjs",
            "apps/form/modules/**",
            "!apps/form/modules/**/*.md",
            "apps/form/scripts/ci-ios-simulator.py",
            ".github/workflows/form-ios-simulator.yml",
        ])
        self.assertNotIn("ios_e2e.py", push_block)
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
        # The simulator no longer waits on native-shadow, so its inlined condition must be the exact
        # complement of that job's seed output: never both builds, and exactly one wherever shadow runs.
        shadow_if = re.search(r"^    if: (.+)$", WORKFLOW.split("\n  native-shadow:\n", 1)[1], re.M)[1]
        simulator_if = re.search(r"^    if: \$\{\{ (.+) \}\}", consumer, re.M)[1]
        seed_if = re.search(r"^    if: \$\{\{ (.+) \}\}", producer, re.M)[1]
        self.assertNotIn("needs", simulator_if)
        seen = set()
        for event in ("push", "workflow_dispatch", "pull_request"):
            for ref in ("refs/heads/build/lift", "refs/heads/work/topic", "refs/pull/1/merge"):
                for repository in (repo, "other/lift"):
                    for default_branch in ("build/lift", "main"):
                        for source_sha in ("", "a" * 40, "b" * 40):
                            for head_repo in (repo, "fork/lift"):
                                values = {**defaults, "github.event_name": event, "github.ref": ref,
                                          "github.repository": repository, "inputs.source_sha": source_sha,
                                          "github.event.repository.default_branch": default_branch,
                                          "github.event.pull_request.head.repo.full_name": head_repo,
                                          "!cancelled()": True}
                                shadow_runs = self.evaluate(shadow_if, values)
                                values["needs.native-shadow.outputs.seed"] = (
                                    str(self.evaluate(self.expression("seed"), values)).lower() if shadow_runs else "")
                                builds = (self.evaluate(simulator_if, values), self.evaluate(seed_if, values))
                                self.assertLessEqual(sum(map(bool, builds)), 1, values)
                                self.assertEqual(any(builds), bool(shadow_runs), values)
                                seen.add(builds)
        self.assertEqual(seen, {(True, False), (False, True), (False, False)})

    def test_exact_cache_keys_and_success_only_publication(self):
        self.assertNotIn("uses: actions/cache@", WORKFLOW)
        self.assertEqual(WORKFLOW.count("uses: actions/cache/restore@"), 5)
        self.assertEqual(WORKFLOW.count("uses: actions/cache/save@"), 5)
        self.assertEqual(WORKFLOW.count("restore-keys:"), 2)
        self.assertIn("hashFiles('source/apps/form/package-lock.json')", WORKFLOW)
        self.assertIn("hashFiles('source/apps/form/app.json')", WORKFLOW)
        self.assertIn("hashFiles('tooling/apps/form/scripts/ci-ios-simulator.py')", WORKFLOW)
        keys = [k for k in re.findall(r"^          key: (?:&[a-z_]+ )?(.+)$", WORKFLOW, re.M) if not k.startswith("*")]
        self.assertEqual(keys, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-xcas-v5-${{ steps.cache_keys.outputs.toolchain }}-"
            "${{ steps.cache_keys.outputs.driver }}-${{ steps.cache_keys.outputs.lock }}",
            "lift-ios-pods-v1-${{ steps.cache_keys.outputs.prebuilt_pods }}",
            "lift-ios-simimg-v2-${{ steps.cache_keys.outputs.sim_image }}",
            "lift-maestro-v1-2.11.0-5384593cb4e7a106"])
        restore_prefixes = re.findall(r"^            (lift-ios-[^\n]+)$", WORKFLOW, re.M)
        self.assertEqual(restore_prefixes, [
            "lift-ios-deps-v3-${{ steps.cache_keys.outputs.toolchain }}-",
            "lift-ios-xcas-v5-${{ steps.cache_keys.outputs.toolchain }}-"])
        for cache, usable_key in (("downloads", "steps.native_build.outputs.cache_usable"),
                                  ("compiler", "steps.native_build.outputs.cache_usable"),
                                  ("prebuilt_pods", "steps.native_build.outputs.cache_usable"),
                                  ("sim_image", "steps.native_build.outputs.sim_image_usable"),
                                  ("maestro_cache", "steps.maestro_prepare.outputs.maestro_ready")):
            self.assertIn(f"path: &{cache}_path", WORKFLOW)
            self.assertIn(f"key: &{cache}_key ", WORKFLOW)
            save = next(step for step in WORKFLOW.split("\n      - ") if f"key: *{cache}_key" in step)
            self.assertIn(f"path: *{cache}_path", save)
            self.assertNotIn("restore-keys:", save)
            self.assertLess(WORKFLOW.index("actions/upload-artifact@"), WORKFLOW.index(save))
            guard = re.search(r"if: \$\{\{ (.+) \}\}", save)[1]
            values = {"success()": True, "github.job": "seed", usable_key: "true",
                      f"steps.{cache}.outputs.cache-hit": ""}
            self.assertTrue(self.evaluate(guard, values))
            for key, value in (("success()", False), ("github.job", "simulator"),
                               (usable_key, ""),
                               (f"steps.{cache}.outputs.cache-hit", "true")):
                self.assertFalse(self.evaluate(guard, {**values, key: value}))

    def test_cache_inputs_require_provenance_and_complete_toolchain(self):
        step = WORKFLOW.split("        id: cache_keys\n", 1)[1]
        guard = re.search(r"if: \$\{\{ (.+) \}\}", step)[1]
        # Seed publishes caches, so it still needs a full input digest. Read-only jobs only need the
        # read gate, which also accepts a stale-base merge ref that has no digest.
        for job, event, base, digest, eligible, expected in (
                ("seed", "workflow_dispatch", "", "a" * 64, "true", True),
                ("seed", "push", "", "a" * 64, "true", True),
                ("seed", "push", "", "", "true", False),
                ("seed", "workflow_dispatch", "", "", "true", False),
                ("seed", "push", "", "", "false", False),
                ("simulator", "workflow_dispatch", "", "a" * 64, "true", True),
                ("simulator", "workflow_dispatch", "", "", "true", True),
                ("simulator", "push", "", "a" * 64, "true", False),
                ("simulator", "pull_request", "build/lift", "a" * 64, "true", True),
                ("simulator", "pull_request", "build/lift", "", "true", True),
                ("simulator", "pull_request", "feature", "a" * 64, "true", False),
                ("simulator", "pull_request", "feature", "", "true", False),
                ("simulator", "pull_request", "build/lift", "", "false", False),
                ("simulator", "pull_request", "build/lift", "", "", False),
                ("simulator", "pull_request", "build/lift", "a" * 64, "false", False),
                ("simulator", "workflow_dispatch", "", "", "false", False)):
            with self.subTest(job=job, event=event, base=base, digest=bool(digest), eligible=eligible):
                self.assertEqual(self.evaluate(guard, {"github.job": job, "github.event_name": event,
                    "github.base_ref": base, "steps.native_identity.outputs.input_digest": digest,
                    "steps.native_identity.outputs.read_cache_eligible": eligible}), expected)
        script = """
          xcodebuild() { printf 'Xcode 27.0\\nBuild version 27A266a\\n'; }
          xcrun() { echo 27.0; }
          node() { echo v24.22.3; }
          pod() { echo 1.17.0; }
        """ + self.step_shell("Cache key inputs")
        env = {"PATH": os.environ["PATH"], "GITHUB_OUTPUT": "/dev/stdout", "ImageOS": "macos27",
               "ImageVersion": "20261123.0387.2", "LOCK": "1" * 64, "DRIVER": "2" * 64,
               "APP_JSON": "3" * 64, "APP_CONFIG": "4" * 64, "MODULES_NATIVE": "5" * 64,
               "SIM_DRIVER": str(ROOT / "apps/form/scripts/ci-ios-simulator.py")}
        def key(**changes):
            return subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                           env={**env, **changes}, text=True)
        # Preserve the toolchain key used by the real cold and warm builds on this image.
        baseline = key()
        lines = baseline.splitlines()
        self.assertEqual(lines[:3], ["toolchain=17eb4e8b71489787", f"lock={env['LOCK']}", f"driver={env['DRIVER']}"])
        self.assertRegex(lines[3], r"^prebuilt_pods=[0-9a-f]{16}$")
        self.assertRegex(lines[4], r"^sim_image=[0-9a-f]{16}$")
        self.assertEqual(len(lines), 5)
        for changed_field in ("ImageVersion", "APP_JSON", "APP_CONFIG", "MODULES_NATIVE", "LOCK", "DRIVER"):
            self.assertNotEqual(key(**{changed_field: "f" * 64 if changed_field != "ImageVersion" else "changed"}), baseline)
        for field in ("LOCK", "DRIVER", "APP_JSON", "APP_CONFIG", "MODULES_NATIVE", "ImageOS", "ImageVersion"):
            self.assertEqual(key(**{field: ""}), "")

    def test_cold_and_partial_restores_still_build_exact_source_once(self):
        script = """python3() { printf '%s\\n' "$@"; }\n""" + self.step_shell("Build and launch exact source")
        with tempfile.TemporaryDirectory(dir=ROOT / "scripts") as folder:
            root = Path(folder) / ".lift-ios-cache"
            env = {"HOME": folder, "GITHUB_WORKSPACE": folder, "SOURCE_SHA": "a" * 40,
                   "TOOLCHAIN": "known", "SIM_IMAGE_KEY": "0123456789abcdef",
                   "JOB_NAME": "simulator", "GITHUB_OUTPUT": "/dev/null"}
            def check(enabled, sim_enabled=True, save_sim=False, **changes):
                command = subprocess.check_output(["bash", "-eo", "pipefail", "-c", script],
                                                  env={**env, **changes}, text=True)
                expected = ["tooling/apps/form/scripts/ci-ios-simulator.py", "--source", "source",
                            "--output", "evidence", "--scratch-parent", folder, "--sha", env["SOURCE_SHA"],
                            "--jobs", "2"]
                if enabled:
                    expected.extend(["--cache-root", str(root)])
                if sim_enabled:
                    expected.extend(["--sim-image-cache", str(root / "sim-image")])
                    if save_sim:
                        expected.append("--save-sim-image")
                self.assertEqual(command.splitlines(), expected)
            check(True, True, False)
            check(True, True, True, JOB_NAME="seed")
            check(False, True, False, TOOLCHAIN="")
            check(True, False, False, SIM_IMAGE_KEY="")
            (root / "xcode-cas").mkdir(parents=True)
            check(False, True, False, COMPILER_MATCHED="")
            check(False, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev")
            (root / "metro-cache").mkdir()
            check(True, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev")
            (root / "prebuilt-pods").mkdir()
            check(False, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev", PREBUILT_PODS_MATCHED="")
            check(False, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef")
            (root / "expo-modules-jsi").mkdir()
            check(True, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef")
            (root / "sim-image").mkdir()
            check(True, False, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef", SIM_IMAGE_MATCHED="")
            check(True, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef")
            check(True, True, True, JOB_NAME="seed", COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef")
            (root / "npm").mkdir()
            check(False, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef")
            for name in ("cocoapods", "react-native", "expo-template"):
                (root / name).mkdir()
            check(True, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  DOWNLOAD_MATCHED="lift-ios-deps-v3-known-prev",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef")
            check(False, True, False, COMPILER_MATCHED="lift-ios-xcas-v5-known-prev",
                  PREBUILT_PODS_MATCHED="lift-ios-pods-v1-0123456789abcdef",
                  DOWNLOAD_MATCHED="lift-ios-deps-v3-known-prev",
                  SIM_IMAGE_MATCHED="lift-ios-simimg-v2-0123456789abcdef", TOOLCHAIN="")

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
