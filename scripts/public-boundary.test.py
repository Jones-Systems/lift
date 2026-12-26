"""Exercise the public boundary CLI with synthetic checkout fixtures."""

from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("public-boundary.py").resolve()


class PublicBoundaryTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.parent = Path(temporary.name)
        self.root = self.parent / "checkout"
        self.root.mkdir()

    def write(self, name, content="public fixture\n"):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(content, bytes):
            path.write_bytes(content)
        else:
            path.write_text(content, encoding="utf-8")

    def scan(self, *flags):
        return subprocess.run(
            [sys.executable, "-B", str(SCRIPT), "--root", str(self.root), *flags],
            capture_output=True, text=True, timeout=10,
        )

    def assert_findings(self, result, *expected):
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")
        self.assertCountEqual(result.stderr.splitlines(), expected)

    def test_clean_tree_includes_validator_code_and_ignores_dependency_and_git_directories(self):
        for suffix in (".ts", ".tsx", ".js", ".cjs", ".mjs", ".py", ".md"):
            self.write("validator" + suffix, 'const key = "NSExceptionDomains"\n')
        self.write("apps/form/app.json", '{"example": "NSExceptionDomains"}')
        self.write("apps/form/Info.plist", plistlib.dumps({"example": "NSExceptionDomains"}))
        self.write("apps/form/docs/readme.md")
        self.write("node_modules/pkg/.env")
        self.write("nested/.git/.env")
        result = self.scan()
        self.assertEqual((result.returncode, result.stdout, result.stderr), (0, "", ""))

    def test_forbidden_private_roots_and_excluded_form_files(self):
        paths = [f"{name}/file.txt" for name in ("sources", "docs", "configs", ".agents", ".codex")]
        excluded = [f"apps/form/scripts/{name}" for name in
                    ("capture-local.cjs", "capture-native-matrix.cjs", "native-matrix.md")]
        for path in paths + excluded:
            self.write(path)
        self.assert_findings(
            self.scan(),
            *(f"private-root {path}:1" for path in paths),
            *(f"excluded-form-file {path}:1" for path in excluded),
        )

    def test_app_config_structure_and_line_numbers(self):
        self.write("apps/form/app.json", r'''{
  "ignored": "NSExceptionDomains",
  "ios": {"NSException\u0044omains": {}},
  "ios": {}
}''')
        self.write("Info.plist", '''<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <!-- <key>NSExceptionDomains</key> -->
  <key>NSException&#68;omains</key><dict/>
</dict></plist>''')
        self.write("release.entitlements", plistlib.dumps({"NSExceptionDomains": {}}, fmt=plistlib.FMT_BINARY))
        self.assert_findings(
            self.scan(), "app-exception-domains apps/form/app.json:3",
            "app-exception-domains Info.plist:4", "app-exception-domains release.entitlements:1",
        )

    def test_invalid_app_config_fails_without_echoing_its_contents(self):
        self.write("app.json", '{\n  broken-value\n}')
        self.assert_findings(self.scan(), "invalid-app-config app.json:2")

    def test_credential_files_exclude_environment_templates(self):
        forbidden = (".env", ".env.local", ".env.production", ".env.development",
                     ".env.staging", ".ENV.preview.local", ".env.example.bak",
                     "signing." + "p8", "cert.PEM", "private.key", "bundle.pfx",
                     "signing.p12", "a.mobileprovision", "app.keystore", "store.jks")
        for name in (*forbidden, ".env.example", ".env.sample", ".env.template"):
            self.write(f"apps/form/{name}")
        self.assert_findings(self.scan(), *(f"credential-file apps/form/{name}:1" for name in forbidden))

    def test_arbitrary_loads_in_json_xml_and_binary_plists(self):
        self.write("config.json", r'''{
  "nested": [{"NSAllowsArbitrary\u004coads": true, "NSAllowsArbitraryLoads": false}],
  "NSAllowsArbitraryLoadsForMedia": false,
  "description": "NSAllowsArbitraryLoads"
}''')
        self.write("Info.plist", '''<plist version="1.0"><dict>
  <key>NSAllowsArbitraryLoadsForMedia</key>
  <true/>
  <key>NSAllowsArbitraryLoads</key><false/>
</dict></plist>''')
        self.write("nested.plist", plistlib.dumps(
            [{"NSAllowsArbitraryLoadsInWebContent": True}], fmt=plistlib.FMT_BINARY))
        self.write("safe.entitlements", plistlib.dumps(
            {"NSAllowsArbitraryLoads": False}, fmt=plistlib.FMT_BINARY))
        self.assert_findings(self.scan(), "app-arbitrary-loads config.json:2",
                             "app-arbitrary-loads Info.plist:2", "app-arbitrary-loads nested.plist:1")

    def test_private_network_values_are_never_printed(self):
        host = ".".join(("example", "TS", "net"))
        first = ".".join(("100", "64", "0", "0"))
        last = ".".join(("100", "127", "255", "255"))
        self.write("notes.txt", f"public\nhttps://{host}/\n{first}:8080\n{last}\n")
        self.write("allowed.txt", "100.63.255.255 100.128.0.0 100.64.999.1 100.64.example.com")
        self.write("capture.bin", b"\x00" + first.encode())
        self.write(f"{host}.txt")
        self.assert_findings(self.scan(), "private-network notes.txt:2", "private-network notes.txt:3",
                             "private-network notes.txt:4", "private-network capture.bin:1",
                             "private-network [redacted]:1")

    def test_links_must_be_relative_and_resolve_inside_the_tree(self):
        self.write("inside.txt")
        (self.root / "safe").symlink_to("inside.txt")
        (self.root / "absolute").symlink_to(self.root / "inside.txt")
        (self.root / "escape").symlink_to("../missing")
        (self.root / "chain").symlink_to("escape")
        self.assert_findings(self.scan(), "unsafe-symlink absolute:1", "unsafe-symlink escape:1",
                             "unsafe-symlink chain:1")

    def test_secret_patterns_report_locations_without_values(self):
        tokens = [
            "-----BEGIN " + "OPENSSH PRIVATE KEY-----",
            "ghp_" + "a" * 36, "gho_" + "b" * 36, "github_pat_" + "c" * 82,
            "sk-proj-" + "d" * 48, "sk-ant-" + "e" * 48, "AKIA" + "F" * 16,
            *("xox" + kind + "-" + "12345-12345-fakepass" for kind in "baprs"),
        ]
        self.write("notes.txt", "\n".join(["Public fixture", *tokens]))
        self.assert_findings(self.scan(), *(f"secret-pattern notes.txt:{n}" for n in range(2, len(tokens) + 2)))

    def test_a_secret_inside_a_binary_file_is_reported(self):
        # One NUL byte makes a file binary: a database, an archive or a log with a torn write.
        secret = ("-----BEGIN " + "PRIVATE KEY-----").encode()
        self.write("local.sqlite", b"SQLite format 3\0\n\xff\xfe" + secret + b"\0")
        self.write("font.ttf", bytes(range(256)) * 4)
        self.assert_findings(self.scan(), "secret-pattern local.sqlite:2")

    def test_local_terms_match_literally_case_insensitively_without_echoing_values(self):
        terms = self.parent / "terms.txt"
        terms.write_text("\n  # ignored comment\n  Local+Name  \n", encoding="utf-8")
        self.write("notes.txt", "ignored comment\nlocalname\nPrefix LOCAL+NAME suffix\n")
        self.write("local+name.txt", "LOCAL+NAME")
        self.assert_findings(
            self.scan("--private-terms-file", str(terms)),
            "private-term notes.txt:3", "private-term [redacted]:1",
        )

    def test_git_scans_tracked_and_unignored_working_files(self):
        if subprocess.run(["git", "init", "-q", str(self.root)], capture_output=True).returncode:
            self.fail("Could not initialize the synthetic Git checkout")
        self.write(".gitignore", "*.env\n.env*\n")
        self.write("ignored/.env")
        self.write("tracked/.env")
        self.write("untracked.txt", "ghp_" + "a" * 36)
        subprocess.run(["git", "add", "-f", "--", "tracked/.env"], cwd=self.root, check=True, capture_output=True)
        self.assert_findings(
            self.scan(), "credential-file tracked/.env:1", "secret-pattern untracked.txt:1",
        )


if __name__ == "__main__":
    unittest.main()
