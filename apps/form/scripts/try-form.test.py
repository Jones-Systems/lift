"""Checks for try-form.py that need no Mac tools, network or build."""

import contextlib
import datetime
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import plistlib
import subprocess
import tarfile
import tempfile
import types
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('try_form', Path(__file__).with_name('try-form.py'))
form = importlib.util.module_from_spec(spec)
spec.loader.exec_module(form)

NOW = datetime.datetime(2026, 12, 25)
CERTIFICATE = b'made-up certificate'
IDENTITY = hashlib.sha1(CERTIFICATE).hexdigest().upper()
BUNDLE = 'com.example.form'
MOCK_TEAM = 'T' * 10
ALLOWED = {'application-identifier': f'{MOCK_TEAM}.{BUNDLE}', 'get-task-allow': True,
           'com.apple.developer.team-identifier': MOCK_TEAM, 'keychain-access-groups': [f'{MOCK_TEAM}.*'],
           'com.apple.developer.applesignin': ['Default']}


def profile(**changes):
    return {'Entitlements': ALLOWED, 'ProvisionedDevices': ['made-up'], 'DeveloperCertificates': [CERTIFICATE],
            'ExpirationDate': NOW + datetime.timedelta(days=9), **changes}


class BuildTest(unittest.TestCase):
    def test_every_build_starts_with_its_own_empty_temporary_folder(self):
        with tempfile.TemporaryDirectory() as root:
            home = Path(root)
            stale = home / 'sim/tmp/metro-cache'
            stale.mkdir(parents=True)
            folders = []

            def run(command, *, cwd=None, env=None, log=None):
                if command[:2] == ['git', 'archive']:
                    tarfile.open(command[4], 'w').close()
                    (home / 'sim/source/apps/form/ios/Form.xcworkspace').mkdir(parents=True)
                    return
                folders.append(env['TMPDIR'])
                self.assertEqual(list(Path(env['TMPDIR']).iterdir()), [])
                if 'xcodebuild' in command:
                    built = home / 'sim/DerivedData/Build/Products/Release-iphonesimulator/Form.app'
                    built.mkdir(parents=True)
                    (built / 'main.jsbundle').touch()
            with mock.patch.object(form, 'HOME', home), mock.patch.object(form, 'capture', return_value=''), \
                    mock.patch.object(form, 'run', run), mock.patch.object(form.shutil, 'which', return_value='/made-up'), \
                    mock.patch.dict(form.os.environ, {'TMPDIR': '/shared'}):
                form.native_build('sim', sdk='iphonesimulator', destination='made-up', env={}, settings=[])
                self.assertEqual(set(folders), {str(home / 'sim/tmp')})
                form.discard_build('sim')
            self.assertFalse(stale.parent.exists())


class ProfileTest(unittest.TestCase):
    def find(self, *profiles, identities=IDENTITY):
        with tempfile.TemporaryDirectory() as root:
            for index, value in enumerate(profiles):
                Path(root, f'{index}.mobileprovision').write_bytes(plistlib.dumps(value))

            def decode(command, **_):
                return types.SimpleNamespace(stdout=Path(command[-1]).read_bytes())
            with mock.patch.object(form, 'PROFILES', Path(root)), mock.patch.object(form, 'capture', return_value=identities), \
                    mock.patch.object(form.subprocess, 'run', decode):
                path, found, identity = form.find_profile(BUNDLE, now=NOW)
                return path.name, found, identity

    def test_newest_matching_profile_wins(self):
        later = profile(ExpirationDate=NOW + datetime.timedelta(days=30))
        self.assertEqual(self.find(profile(), later), ('1.mobileprovision', later, IDENTITY))

    def test_unusable_profiles_stop_with_the_approval_message(self):
        other = {**ALLOWED, 'application-identifier': f'{MOCK_TEAM}.com.example.form.other'}
        store = {key: value for key, value in ALLOWED.items() if key != 'get-task-allow'}
        for name, value in {'expired': profile(ExpirationDate=NOW), 'other app': profile(Entitlements=other),
                            'store': profile(Entitlements=store), 'no devices': profile(ProvisionedDevices=[])}.items():
            with self.subTest(name), self.assertRaisesRegex(SystemExit, 'approval'):
                self.find(value)
        with self.assertRaisesRegex(SystemExit, 'approval'):
            self.find(profile(), identities='0 valid identities found')


class EntitlementsTest(unittest.TestCase):
    def test_identifiers_come_from_the_profile(self):
        wanted = {'com.apple.developer.applesignin': ['Default'], 'keychain-access-groups': ['$(AppIdentifierPrefix)x']}
        self.assertEqual(form.signing_entitlements(wanted, ALLOWED), {
            'com.apple.developer.applesignin': ['Default'], 'application-identifier': f'{MOCK_TEAM}.{BUNDLE}',
            'com.apple.developer.team-identifier': MOCK_TEAM, 'get-task-allow': True,
            'keychain-access-groups': [f'{MOCK_TEAM}.{BUNDLE}']})

    def test_a_right_the_profile_lacks_is_refused(self):
        with self.assertRaisesRegex(SystemExit, 'healthkit'):
            form.signing_entitlements({'com.apple.developer.healthkit': True}, ALLOWED)


class ServerTest(unittest.TestCase):
    def test_the_server_is_opened_as_an_app_with_only_its_own_settings(self):
        commands = []
        with tempfile.TemporaryDirectory(prefix='try form ') as root, mock.patch.object(form, 'HOME', Path(root)):
            home = Path(root, 'sim')
            node = Path(root, 'node')
            node.write_text('#!/bin/sh\necho "pid=$$"\n/usr/bin/env\n')
            node.chmod(0o700)
            with mock.patch.object(form, 'run', lambda command, **_: commands.append(command)), \
                    mock.patch.object(form.shutil, 'copytree'), mock.patch.object(form.shutil, 'copy'), \
                    mock.patch.object(form.shutil, 'which', return_value=str(node)), \
                    mock.patch.object(form, 'capture', return_value='abc'), \
                    mock.patch.object(form, 'health', side_effect=[None, {'release': 'abc'}]), \
                    contextlib.redirect_stdout(io.StringIO()):
                form.start_server('sim')
            # Started by macOS, not by this process: Jones Code kills what an agent's session started.
            self.assertEqual(commands[-1][:-1], ['open', '-g', '-n'])
            app = commands[-1][-1]
            name = plistlib.loads((app / 'Contents/Info.plist').read_bytes())['CFBundleExecutable']
            (home / 'api').mkdir()  # `copytree` is faked above.
            subprocess.run([app / 'Contents/MacOS' / name], check=True,
                           env={'FORM_PHONE': 'real', 'FORM_DATABASE_PATH': '/real', 'T3CODE_CLAUDE_CLI': 'session'})
            env = dict(line.split('=', 1) for line in (home / 'server.log').read_text().splitlines())
            self.assertEqual(env['pid'], (home / 'server.pid').read_text().strip())
            self.assertEqual(env['FORM_DATABASE_PATH'], str(home / 'data/made-up.sqlite'))
        self.assertNotIn('FORM_PHONE', env)
        self.assertNotIn('T3CODE_CLAUDE_CLI', env)
        self.assertEqual(env['FORM_HOST'], '127.0.0.1')
        self.assertEqual(json.loads(env['FORM_REGISTRATION'])['emails'], form.EMAILS)
        self.assertTrue(all(email.endswith('@synthetic.invalid') for email in form.EMAILS))

    def test_another_program_on_the_port_is_left_alone(self):
        with tempfile.TemporaryDirectory() as root, mock.patch.object(form, 'HOME', Path(root)), \
                mock.patch.object(form, 'run') as run, mock.patch.object(form, 'capture', return_value='abc'), \
                mock.patch.object(form, 'health', return_value={'release': 'other'}), \
                self.assertRaisesRegex(SystemExit, 'Another program'):
            form.start_server('sim')
        self.assertNotIn('open', [call.args[0][0] for call in run.call_args_list])


if __name__ == '__main__':
    unittest.main()
