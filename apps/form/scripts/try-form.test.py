"""Checks for try-form.py that need no Mac tools, network or build."""

import contextlib
import datetime
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import plistlib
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
ALLOWED = {'application-identifier': 'TEAM123456.' + BUNDLE, 'get-task-allow': True,
           'com.apple.developer.team-identifier': 'TEAM123456', 'keychain-access-groups': ['TEAM123456.*'],
           'com.apple.developer.applesignin': ['Default']}


def profile(**changes):
    return {'Entitlements': ALLOWED, 'ProvisionedDevices': ['made-up'], 'DeveloperCertificates': [CERTIFICATE],
            'ExpirationDate': NOW + datetime.timedelta(days=9), **changes}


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
        other = {**ALLOWED, 'application-identifier': 'TEAM123456.com.example.form.other'}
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
            'com.apple.developer.applesignin': ['Default'], 'application-identifier': 'TEAM123456.' + BUNDLE,
            'com.apple.developer.team-identifier': 'TEAM123456', 'get-task-allow': True,
            'keychain-access-groups': ['TEAM123456.' + BUNDLE]})

    def test_a_right_the_profile_lacks_is_refused(self):
        with self.assertRaisesRegex(SystemExit, 'healthkit'):
            form.signing_entitlements({'com.apple.developer.healthkit': True}, ALLOWED)


class ServerTest(unittest.TestCase):
    def test_server_ignores_the_callers_settings_and_only_admits_made_up_addresses(self):
        started = {}

        def popen(command, **options):
            started.update(options, command=command)
            return types.SimpleNamespace(pid=1, poll=lambda: None)
        with tempfile.TemporaryDirectory() as root, mock.patch.object(form, 'HOME', Path(root)), \
                mock.patch.dict(form.os.environ, {'FORM_PHONE': 'real', 'FORM_DATABASE_PATH': '/real'}), \
                mock.patch.object(form, 'run'), mock.patch.object(form.shutil, 'copytree'), \
                mock.patch.object(form.shutil, 'copy'), mock.patch.object(form, 'capture', return_value='abc'), \
                mock.patch.object(form, 'health', side_effect=[None, {'release': 'abc'}]), \
                mock.patch.object(form.subprocess, 'Popen', popen), contextlib.redirect_stdout(io.StringIO()):
            form.start_server('sim')
            env = started['env']
            self.assertTrue(env['FORM_DATABASE_PATH'].startswith(root))
        self.assertNotIn('FORM_PHONE', env)
        self.assertEqual(env['FORM_HOST'], '127.0.0.1')
        self.assertTrue(all(email.endswith('@synthetic.invalid')
                            for email in json.loads(env['FORM_REGISTRATION'])['emails']))

    def test_another_program_on_the_port_is_left_alone(self):
        with tempfile.TemporaryDirectory() as root, mock.patch.object(form, 'HOME', Path(root)), \
                mock.patch.object(form, 'run'), mock.patch.object(form, 'capture', return_value='abc'), \
                mock.patch.object(form, 'health', return_value={'release': 'other'}), \
                mock.patch.object(form.subprocess, 'Popen') as popen, self.assertRaisesRegex(SystemExit, 'Another program'):
            form.start_server('sim')
        popen.assert_not_called()


if __name__ == '__main__':
    unittest.main()
