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
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory(prefix='try form ')))
        self.repo = self.root / 'repo'
        self.api = self.repo / 'services/api'
        self.home = self.root / 'preview/sim'
        (self.api / 'src').mkdir(parents=True)
        (self.api / 'package.json').write_text('{"type":"module"}\n')
        (self.api / 'src/cli.ts').write_text('committed source\n')
        self.git('init', '--quiet', '--template=', '--object-format=sha1')
        self.git('add', 'services/api')
        self.git('-c', 'user.name=Form Test', '-c', 'user.email=test@synthetic.invalid',
                 '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'preview source')
        self.sha = self.git('rev-parse', 'HEAD')
        self.enterContext(mock.patch.multiple(form, ROOT=self.repo, HOME=self.home.parent))
        self.capture = self.enterContext(mock.patch.object(form, 'capture', wraps=form.capture))
        self.run = self.enterContext(mock.patch.object(form, 'run', side_effect=self.fake_command))
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))

    def git(self, *args):
        return subprocess.check_output(['git', *map(str, args)], cwd=self.repo, text=True).strip()

    def fake_command(self, command, *, cwd=None, **_):
        if command[:2] == ['git', 'archive']:
            self.git(*command[1:])
        elif command[:2] == ['npm', 'ci']:
            (cwd / 'node_modules').mkdir()
        elif command == ['npm', 'run', 'build:server']:
            self.build_sources = {path.name: path.read_text() for path in (cwd / 'src').glob('*.ts')}
            built = cwd / 'dist/src/cli.js'
            built.parent.mkdir(parents=True)
            built.write_text(self.build_sources['cli.ts'])
        elif command[:3] != ['open', '-g', '-n']:
            self.fail(f'Unexpected command: {command}')

    def assert_build_cleaned(self):
        archive_call, install_call, build_call = self.run.call_args_list[:3]
        archive_command = archive_call.args[0]
        self.assertEqual(archive_command[:2], ['git', 'archive'])
        self.assertEqual(archive_command[-3:], [self.sha, '--', 'services/api'])
        self.assertEqual(archive_call.kwargs['cwd'], self.repo)
        archive = archive_command[archive_command.index('-o') + 1]
        build_dir = build_call.kwargs['cwd']
        self.assertEqual(install_call.args[0][:2], ['npm', 'ci'])
        self.assertEqual(build_call.args[0], ['npm', 'run', 'build:server'])
        self.assertEqual(install_call.kwargs['cwd'], build_dir)
        self.assertTrue(build_dir.is_relative_to(archive.parent))
        self.assertTrue(archive.parent.is_relative_to(self.home))
        self.assertFalse(archive.parent.exists())

    def test_dirty_checkout_builds_and_stamps_only_the_committed_source(self):
        changed = self.api / 'src/cli.ts'
        changed.write_text('dirty source\n')
        untracked = self.api / 'src/untracked.ts'
        untracked.write_text('untracked source\n')
        status = self.git('status', '--porcelain', '--untracked-files=all')

        with mock.patch.object(form, 'launcher', wraps=form.launcher) as launcher, \
                mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha[:12]}]):
            form.start_server('sim')

        self.assertEqual(self.build_sources, {'cli.ts': 'committed source\n'})
        self.capture.assert_called_once_with(['git', 'rev-parse', '--verify', 'HEAD'], cwd=self.repo)
        self.assert_build_cleaned()
        self.assertEqual(launcher.call_args.args[2]['FORM_RELEASE_ID'], self.sha[:12])
        self.assertEqual((self.home / 'api/dist/src/cli.js').read_text(), 'committed source\n')
        self.assertTrue((self.home / 'api/node_modules').is_dir())
        self.assertEqual((self.home / 'api/package.json').read_text(), '{"type":"module"}\n')
        self.assertEqual(self.git('status', '--porcelain', '--untracked-files=all'), status)
        self.assertEqual(changed.read_text(), 'dirty source\n')
        self.assertEqual(untracked.read_text(), 'untracked source\n')

    def test_build_failure_cleans_the_archive_and_keeps_the_previous_install(self):
        previous = self.home / 'api/dist/src/cli.js'
        previous.parent.mkdir(parents=True)
        previous.write_text('previous install\n')

        def fail_after_build(command, **kwargs):
            self.fake_command(command, **kwargs)
            if command == ['npm', 'run', 'build:server']:
                raise SystemExit('test build failure')

        self.run.side_effect = fail_after_build
        with mock.patch.object(form, 'health') as health, self.assertRaisesRegex(SystemExit, 'test build failure'):
            form.start_server('sim')

        health.assert_not_called()
        self.assert_build_cleaned()
        self.assertEqual(previous.read_text(), 'previous install\n')

    def test_the_server_is_opened_as_an_app_with_only_its_own_settings(self):
        node = self.root / 'node'
        node.write_text('#!/bin/sh\necho "pid=$$"\n/usr/bin/env\n')
        node.chmod(0o700)
        with mock.patch.object(form.shutil, 'which', return_value=str(node)), \
                mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha[:12]}]):
            form.start_server('sim')
        # Started by macOS, not by this process: Jones Code kills what an agent's session started.
        command = self.run.call_args.args[0]
        self.assertEqual(command[:-1], ['open', '-g', '-n'])
        app = command[-1]
        name = plistlib.loads((app / 'Contents/Info.plist').read_bytes())['CFBundleExecutable']
        subprocess.run([app / 'Contents/MacOS' / name], check=True,
                       env={'FORM_PHONE': 'real', 'FORM_DATABASE_PATH': '/real', 'T3CODE_CLAUDE_CLI': 'session'})
        env = dict(line.split('=', 1) for line in (self.home / 'server.log').read_text().splitlines())
        self.assertEqual(env['pid'], (self.home / 'server.pid').read_text().strip())
        self.assertEqual(env['FORM_DATABASE_PATH'], str(self.home / 'data/made-up.sqlite'))
        self.assertNotIn('FORM_PHONE', env)
        self.assertNotIn('T3CODE_CLAUDE_CLI', env)
        self.assertEqual(env['FORM_HOST'], '127.0.0.1')
        self.assertEqual(json.loads(env['FORM_REGISTRATION'])['emails'], form.EMAILS)
        self.assertTrue(all(email.endswith('@synthetic.invalid') for email in form.EMAILS))

    def test_another_program_on_the_port_is_left_alone(self):
        with mock.patch.object(form, 'health', return_value={'release': 'other'}), \
                self.assertRaisesRegex(SystemExit, 'Another program'):
            form.start_server('sim')
        self.assertNotIn('open', [call.args[0][0] for call in self.run.call_args_list])

    def test_native_archive_and_build_stamp_use_the_same_commit(self):
        def stop_before_build(command, **kwargs):
            if command[:2] == ['git', 'archive']:
                self.fake_command(command, **kwargs)
                return
            self.assertEqual(command[:2], ['npm', 'ci'])
            raise SystemExit('stop before native build')

        self.run.side_effect = stop_before_build
        with mock.patch.object(form.shutil, 'which', return_value=None), \
                self.assertRaisesRegex(SystemExit, 'stop before native build'):
            form.native_build('sim', sdk='iphonesimulator', destination='simulator', env={}, settings=[])

        self.assertEqual(self.capture.call_args_list, [
            mock.call(['git', 'status', '--porcelain'], cwd=self.repo),
            mock.call(['git', 'rev-parse', '--verify', 'HEAD'], cwd=self.repo),
        ])
        archive, npm = self.run.call_args_list
        self.assertEqual(archive.args[0][-2:], [self.sha, '--'])
        self.assertEqual(npm.kwargs['env']['FORM_BUILD_SHA'], self.sha)


if __name__ == '__main__':
    unittest.main()
