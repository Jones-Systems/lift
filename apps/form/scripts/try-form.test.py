"""Checks for try-form.py using synthetic source and a loopback listener."""

import contextlib
import datetime
import fcntl
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import plistlib
import select
import shlex
import shutil
import socket
import subprocess
import sys
import tarfile
import tempfile
import time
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
                    workspace = tarfile.TarInfo('apps/form/ios/Form.xcworkspace')
                    workspace.type = tarfile.DIRTYPE
                    with tarfile.open(command[4], 'w') as package:
                        package.addfile(workspace)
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


class LegacyArchiveTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='try form archive ')
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.source = self.root / 'source'
        self.source.mkdir()

    def extract(self, *members):
        with io.BytesIO() as buffer:
            with tarfile.open(fileobj=buffer, mode='w') as package:
                for member in members:
                    if member.isfile():
                        contents = b'committed bytes\n'
                        member.size = len(contents)
                        package.addfile(member, io.BytesIO(contents))
                    else:
                        package.addfile(member)
            buffer.seek(0)
            with tarfile.open(fileobj=buffer) as package:
                form.extract_legacy_archive(package, self.source)

    def test_regular_files_keep_their_contents_and_safe_permissions(self):
        directory = tarfile.TarInfo('api')
        directory.type = tarfile.DIRTYPE
        program = tarfile.TarInfo('api/build.sh')
        for member in (directory, program):
            member.mode = 0o7777

        self.extract(directory, program)

        installed = self.source / program.name
        self.assertEqual(installed.read_bytes(), b'committed bytes\n')
        self.assertEqual(installed.stat().st_mode & 0o7777, 0o755)
        self.assertEqual(installed.parent.stat().st_mode & 0o7022, 0)

    def test_absolute_paths_traversal_links_and_special_files_are_refused(self):
        members = [tarfile.TarInfo(name) for name in (str(self.root / 'outside'), '../outside', 'api/../file')]
        for kind in (tarfile.SYMTYPE, tarfile.LNKTYPE, tarfile.CHRTYPE, tarfile.BLKTYPE, tarfile.FIFOTYPE):
            entry = tarfile.TarInfo('api')
            entry.type = kind
            entry.linkname = 'other'
            members.append(entry)
        for member in members:
            with self.subTest(name=member.name, type=member.type), self.assertRaisesRegex(ValueError, 'Unsafe archive member'):
                self.extract(member)

        self.assertFalse((self.root / 'outside').exists())
        self.assertEqual(list(self.source.iterdir()), [])

    def test_paths_resolving_outside_the_destination_are_refused(self):
        (self.source / 'alias').symlink_to(self.root, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'Unsafe archive member'):
            self.extract(tarfile.TarInfo('alias/outside'))
        self.assertFalse((self.root / 'outside').exists())


class RunTest(unittest.TestCase):
    def test_sigterm_during_popen_kills_and_reaps_the_process_group(self):
        signal = form.signal
        handler = signal.signal(signal.SIGTERM, form._handle_sigterm)
        self.addCleanup(signal.signal, signal.SIGTERM, handler)
        self.addCleanup(setattr, form, '_sigterm_pending', False)
        # Server extraction calls run() from an interruptible scope.
        with form.allow_sigterm():
            self.assert_spawn_cancelled(signal.SIGTERM, SystemExit, '^Interrupted by SIGTERM$')

    def test_sigint_during_popen_kills_and_reaps_the_process_group(self):
        signal = form.signal
        handler = mock.Mock(side_effect=signal.default_int_handler)
        previous = signal.signal(signal.SIGINT, handler)
        self.addCleanup(signal.signal, signal.SIGINT, previous)

        self.assert_spawn_cancelled(signal.SIGINT, KeyboardInterrupt, '^$')

        self.assertIs(signal.getsignal(signal.SIGINT), handler)
        handler.assert_called_once_with(signal.SIGINT, mock.ANY)

    def assert_spawn_cancelled(self, signum, error, message):
        popen = subprocess.Popen
        spawned = None

        def interrupt_spawn(*args, **kwargs):
            nonlocal spawned
            spawned = popen(*args, **kwargs)
            form.signal.raise_signal(signum)
            return spawned

        try:
            with contextlib.redirect_stdout(io.StringIO()), mock.patch.object(subprocess, 'Popen', interrupt_spawn), \
                    self.assertRaisesRegex(error, message):
                form.run(['/bin/sleep', '10'], isolate=True)

            self.assertIsNotNone(spawned)
            self.assertEqual(spawned.returncode, -form.signal.SIGTERM)
            with self.assertRaises(ProcessLookupError):
                os.killpg(spawned.pid, 0)
        finally:
            if spawned is not None and spawned.returncode is None:
                spawned.kill()
                spawned.wait(timeout=5)

    def test_default_run_keeps_build_gate_in_the_callers_process_group(self):
        wrapper = '''
import os
import signal
import sys

def stop(_signum, _frame):
    print('build-gate received SIGTERM', flush=True)
    raise SystemExit(0)

group = os.getpgid(os.getpid())
if group != int(sys.argv[1]):
    raise SystemExit("build-gate left the caller's process group")
signal.signal(signal.SIGTERM, stop)
signal.alarm(5)
os.killpg(group, signal.SIGTERM)
signal.pause()
'''
        caller = '''
import os
import runpy
import signal
import sys

signal.signal(signal.SIGTERM, signal.SIG_DFL)
run = runpy.run_path(sys.argv[1])['run']
run([sys.executable, '-B', '-c', sys.argv[2], os.getpgrp()])
'''
        # Keep the signal group confined to the test caller and its wrapper.
        result = subprocess.run([sys.executable, '-B', '-c', caller, form.__file__, wrapper],
                                start_new_session=True, capture_output=True, text=True, timeout=10)
        self.assertEqual(result.returncode, -form.signal.SIGTERM, result.stderr)
        self.assertEqual(result.stdout.splitlines()[-1], 'build-gate received SIGTERM')

    def test_process_group_cancellation_rechecks_macos_permission_errors(self):
        for error in (ProcessLookupError(), PermissionError()):
            process = mock.Mock(pid=123)
            with self.subTest(error=type(error)), mock.patch.object(sys, 'platform', 'darwin'), \
                    mock.patch.object(os, 'killpg', side_effect=[None, PermissionError(), error]) as kill, \
                    mock.patch.object(time, 'monotonic', side_effect=[0, 0, 1, form.CANCEL_GRACE_SECONDS]), \
                    mock.patch.object(time, 'sleep'):
                if isinstance(error, ProcessLookupError):
                    form._cancel_process_group(process)
                    process.wait.assert_called_once_with()
                else:
                    with self.assertRaises(PermissionError) as failure:
                        form._cancel_process_group(process)
                    self.assertIs(failure.exception, error)
                    process.wait.assert_not_called()
                self.assertEqual(kill.call_args_list, [mock.call(123, form.signal.SIGTERM),
                                                       mock.call(123, 0), mock.call(123, 0)])

    def test_cancelling_an_isolated_build_kills_the_child_even_when_the_shell_exits_first(self):
        def interrupt():
            raise KeyboardInterrupt

        self.assert_wait_cancelled(interrupt, KeyboardInterrupt, '^$')

    def test_sigterm_during_isolated_run_kills_the_process_group_and_restores_the_handler(self):
        signal = form.signal
        prior_handler = mock.Mock()
        previous = signal.signal(signal.SIGTERM, prior_handler)
        self.addCleanup(signal.signal, signal.SIGTERM, previous)

        self.assert_wait_cancelled(lambda: os.kill(os.getpid(), signal.SIGTERM),
                                   SystemExit, '^Interrupted by SIGTERM$')

        self.assertIs(signal.getsignal(signal.SIGTERM), prior_handler)
        prior_handler.assert_not_called()

    def assert_wait_cancelled(self, interrupt, error, message):
        with tempfile.TemporaryDirectory() as temporary, contextlib.redirect_stdout(io.StringIO()):
            log = Path(temporary) / 'build.log'
            # The child inherits SIGTERM ignore while the shell resets its own handler.
            command = ['/bin/sh', '-c', 'trap "" TERM; /bin/sleep 30 & child=$!; '
                       'trap - TERM; echo "$child"; wait "$child"']
            wait = subprocess.Popen.wait
            shell = None
            child_pid = None

            def cancel_when_ready(process, *args, **kwargs):
                nonlocal shell, child_pid
                if process.args != command or shell is not None:
                    return wait(process, *args, **kwargs)
                shell = process
                deadline = time.monotonic() + 5
                record = log.read_text()
                while not record.endswith('\n'):
                    self.assertLess(time.monotonic(), deadline, 'The shell did not publish its child PID')
                    time.sleep(0.01)
                    record = log.read_text()
                child_pid = int(record)
                interrupt()
                self.fail('The interruption did not reach run()')

            try:
                with mock.patch.object(subprocess.Popen, 'wait', cancel_when_ready), \
                        mock.patch.object(form, 'CANCEL_GRACE_SECONDS', 0.3), \
                        self.assertRaisesRegex(error, message):
                    form.run(command, log=log, isolate=True)
                self.assertIsNotNone(shell)
                self.assertEqual(shell.returncode, -form.signal.SIGTERM)
                self.assertIsNotNone(child_pid)
            finally:
                if shell is not None and shell.returncode is None:
                    with contextlib.suppress(ProcessLookupError):
                        os.killpg(shell.pid, form.signal.SIGKILL)
                    shell.wait(timeout=5)
                state = ''
                if child_pid is not None:
                    state = subprocess.run(['ps', '-o', 'stat=', '-p', str(child_pid)],
                                           capture_output=True, text=True).stdout.strip()
                    if state and not state.startswith('Z'):
                        with contextlib.suppress(ProcessLookupError):
                            os.kill(child_pid, form.signal.SIGKILL)
            self.assertFalse(state and not state.startswith('Z'), f'Child still running after cancellation: {state}')


class ListenerTest(unittest.TestCase):
    def test_lsof_falls_back_to_usr_sbin_when_it_is_missing_from_path(self):
        with tempfile.TemporaryDirectory() as temporary:
            home = Path(temporary)
            runtime = home / 'sim/api-releases/current'
            runtime.mkdir(parents=True)
            pid = str(os.getpid())
            (runtime / 'server.pid').write_text(pid)
            ps = subprocess.CompletedProcess(['ps'], 0, stdout=f'node {runtime}/dist/src/cli.js')
            lsof = subprocess.CompletedProcess(['/usr/sbin/lsof'], 0, stdout=f'{pid}\n')
            with mock.patch.dict(os.environ, PATH=temporary), mock.patch.object(form, 'HOME', home), \
                    mock.patch.object(Path, 'is_file', autospec=True, return_value=True) as is_file, \
                    mock.patch.object(form.subprocess, 'run', side_effect=[ps, lsof]) as run:
                self.assertTrue(form.launch_owns_listener(runtime, 'sim'))

            is_file.assert_called_once_with(Path('/usr/sbin/lsof'))
            self.assertEqual(run.call_args.args[0], ['/usr/sbin/lsof', '-nP', '-a', '-p', pid,
                                                    f'-iTCP:{form.PORTS["sim"]}', '-sTCP:LISTEN', '-t'])

    def test_missing_lsof_reports_a_prerequisite_error(self):
        with tempfile.TemporaryDirectory() as temporary, mock.patch.dict(os.environ, PATH=temporary), \
                mock.patch.object(Path, 'is_file', return_value=False), \
                self.assertRaisesRegex(SystemExit, 'lsof is required'):
            form.launch_owns_listener(Path(temporary), 'sim')

    def test_pid_must_listen_on_the_port_from_this_runtime(self):
        with tempfile.TemporaryDirectory(prefix='try form listener ') as temporary, \
                socket.socket() as listener, socket.socket() as unserved:
            home = Path(temporary).resolve() / 'sim'
            releases = home / 'api-releases'
            releases.mkdir(parents=True)
            other_runtime = releases / 'release'
            runtime = other_runtime.with_name('release-other')
            listener.bind(('127.0.0.1', 0))
            listener.listen()
            port = listener.getsockname()[1]
            unserved.bind(('127.0.0.1', 0))

            # Let only the child hold the listening descriptor until its stdin closes.
            command = [sys.executable, '-c', 'import sys; sys.stdin.read()']
            with subprocess.Popen(command, stdin=subprocess.PIPE, pass_fds=(listener.fileno(),)) as child:
                listener.close()
                for directory in (runtime, other_runtime):
                    directory.mkdir()
                    (directory / 'server.pid').write_text(str(child.pid))

                subprocess_run = subprocess.run
                alias = runtime.with_name('release alias')
                alias.symlink_to(runtime, target_is_directory=True)
                process_command = f'/opt/homebrew/bin/node {alias}/dist/src/cli.js'

                def inspect(command, **kwargs):
                    if command[0] == 'ps' and command[-1] == str(child.pid):
                        return subprocess.CompletedProcess(command, 0, stdout=process_command)
                    return subprocess_run(command, **kwargs)

                with mock.patch.dict(form.PORTS, sim=port), mock.patch.object(form, 'HOME', home.parent), \
                        mock.patch.object(form.subprocess, 'run', inspect):
                    self.assertTrue(form.launch_owns_listener(runtime, 'sim'))
                    self.assertFalse(form.launch_owns_listener(other_runtime, 'sim'))
                    form.PORTS['sim'] = unserved.getsockname()[1]
                    self.assertFalse(form.launch_owns_listener(runtime, 'sim'))
                    form.PORTS['sim'] = port
                    process_command = f'/bin/sh {alias}/Form test server.app/Contents/MacOS/server'
                    self.assertFalse(form.launch_owns_listener(runtime, 'sim'))
                    process_command = f'/usr/bin/env -i FORM_RELEASE_ID=fixture node {alias}/dist/src/cli.js'
                    self.assertFalse(form.launch_owns_listener(runtime, 'sim'))
                    process_command = f'/usr/bin/tail -f {runtime}/dist/src/cli.js'
                    self.assertFalse(form.launch_owns_listener(runtime, 'sim'))
                    (runtime / 'server.pid').write_text(str(os.getpid()))
                    self.assertFalse(form.launch_owns_listener(runtime, 'sim'))


class ServerTest(unittest.TestCase):
    def setUp(self):
        stack = contextlib.ExitStack()
        self.addCleanup(stack.close)
        self.root = Path(stack.enter_context(tempfile.TemporaryDirectory(prefix='try form '))).resolve()
        self.repo = self.root / 'repo'
        self.api = self.repo / 'services/api'
        self.home = self.root / 'preview/sim'
        self.home.parent.mkdir()
        home_alias = self.root / 'preview-link'
        home_alias.symlink_to(self.home.parent, target_is_directory=True)
        (self.api / 'src').mkdir(parents=True)
        (self.api / 'package.json').write_text('{"type":"module"}\n')
        (self.api / 'src/cli.ts').write_text('committed source\n')
        self.git('init', '--quiet', '--template=', '--object-format=sha1')
        self.git('add', 'services/api')
        self.git('-c', 'user.name=Form Test', '-c', 'user.email=test@synthetic.invalid',
                 '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'preview source')
        self.sha = self.git('rev-parse', 'HEAD')
        stack.enter_context(mock.patch.multiple(form, ROOT=self.repo, HOME=home_alias))
        self.capture = stack.enter_context(mock.patch.object(form, 'capture', wraps=form.capture))
        self.run = stack.enter_context(mock.patch.object(form, 'run', side_effect=self.fake_command))
        self.owns_listener = stack.enter_context(mock.patch.object(form, 'launch_owns_listener', return_value=True))
        stack.enter_context(contextlib.redirect_stdout(io.StringIO()))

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
        for call in (archive_call, install_call, build_call):
            self.assertIs(call.kwargs.get('isolate'), True, call.args[0][:3])
        self.assertEqual(install_call.kwargs['cwd'], build_dir)
        self.assertTrue(build_dir.is_relative_to(archive.parent))
        self.assertTrue(archive.parent.is_relative_to(self.home))
        self.assertFalse(archive.parent.exists())

    def previous_install(self):
        previous = self.home / 'api/dist/src/cli.js'
        previous.parent.mkdir(parents=True)
        previous.write_text('previous install\n')
        return previous

    def test_dirty_checkout_builds_and_stamps_only_the_committed_source(self):
        self.previous_install()
        changed = self.api / 'src/cli.ts'
        changed.write_text('dirty source\n')
        untracked = self.api / 'src/untracked.ts'
        untracked.write_text('untracked source\n')
        status = self.git('status', '--porcelain', '--untracked-files=all')

        self.assertEqual(len(self.sha), 40)
        responses = [None, {'release': self.sha[:12]}, {'release': self.sha}]
        with mock.patch.object(form, 'launcher', wraps=form.launcher) as launcher, \
                mock.patch.object(form, 'health', side_effect=responses) as health, \
                mock.patch.object(form.time, 'sleep') as sleep:
            form.start_server('sim')

        self.assertEqual(health.call_count, len(responses))
        sleep.assert_called_once_with(0.5)
        self.assertEqual(self.build_sources, {'cli.ts': 'committed source\n'})
        self.capture.assert_called_once_with(['git', 'rev-parse', '--verify', 'HEAD'], cwd=self.repo)
        self.assert_build_cleaned()
        self.assertEqual(self.run.call_args.args[0][:3], ['open', '-g', '-n'])
        self.assertFalse(self.run.call_args.kwargs.get('isolate', False))
        self.assertEqual(launcher.call_args.args[2]['FORM_RELEASE_ID'], self.sha)
        runtime = (self.home / 'server.pid').resolve().parent
        launched_runtime = launcher.call_args.args[3]
        self.assertEqual(runtime, launched_runtime.resolve())
        self.assertEqual(runtime.parent, self.home / 'api-releases')
        self.owns_listener.assert_called_once_with(launched_runtime, 'sim')
        self.assertFalse(os.path.lexists(self.home / 'api'))
        self.assertEqual((self.home / 'server.pid').readlink(), runtime / 'server.pid')
        self.assertTrue((runtime / '.launch-ready').is_file())
        self.assertEqual((runtime / 'dist/src/cli.js').read_text(), 'committed source\n')
        self.assertTrue((runtime / 'node_modules').is_dir())
        self.assertEqual((runtime / 'package.json').read_text(), '{"type":"module"}\n')
        self.assertEqual(self.git('status', '--porcelain', '--untracked-files=all'), status)
        self.assertEqual(changed.read_text(), 'dirty source\n')
        self.assertEqual(untracked.read_text(), 'untracked source\n')

    def test_build_failure_cleans_the_archive_and_keeps_the_previous_install(self):
        previous = self.previous_install()

        def fail_after_build(command, **kwargs):
            self.fake_command(command, **kwargs)
            if command == ['npm', 'run', 'build:server']:
                raise SystemExit('test build failure')

        self.run.side_effect = fail_after_build
        with mock.patch.object(form, '_stop_server') as stop, mock.patch.object(form, 'health') as health, \
                self.assertRaisesRegex(SystemExit, 'test build failure'):
            form.start_server('sim')

        stop.assert_not_called()
        health.assert_not_called()
        self.assert_build_cleaned()
        self.assertEqual(previous.read_text(), 'previous install\n')

    def test_runtime_rename_collision_preserves_the_existing_release(self):
        releases = self.home / 'api-releases'
        files = {'keep.txt': 'existing data\n', form.LAUNCH_MARKER: 'existing marker\n',
                 'server.pid': '123\n'}
        rename = Path.rename

        def collide(source, destination):
            if destination.parent == releases:
                destination.mkdir()
                for name, contents in files.items():
                    (destination / name).write_text(contents)
            return rename(source, destination)

        with mock.patch.object(Path, 'rename', autospec=True, side_effect=collide), \
                mock.patch.object(form, 'health', return_value=None), \
                mock.patch.object(form, 'launch_server') as launch, \
                mock.patch.object(form, '_stop_server_process') as stop, \
                self.assertRaises(OSError):
            form.start_server('sim')

        self.assert_build_cleaned()
        logs = self.run.call_args.kwargs['log'].parent
        runtime = releases / logs.name
        self.assertEqual(list(releases.iterdir()), [runtime])
        self.assertCountEqual(runtime.iterdir(), [runtime / name for name in files])
        for name, contents in files.items():
            self.assertEqual((runtime / name).read_text(), contents)
        launch.assert_not_called()
        stop.assert_not_called()

    def test_sigint_after_runtime_rename_cleans_the_unpublished_release(self):
        signal = form.signal
        previous = signal.signal(signal.SIGINT, signal.default_int_handler)
        self.addCleanup(signal.signal, signal.SIGINT, previous)
        releases = self.home / 'api-releases'
        rename = Path.rename

        def interrupt_rename(source, destination):
            renamed = rename(source, destination)
            if destination.parent == releases:
                signal.raise_signal(signal.SIGINT)
            return renamed

        with mock.patch.object(Path, 'rename', autospec=True, side_effect=interrupt_rename), \
                mock.patch.object(form, 'health', return_value=None), \
                mock.patch.object(form, 'launch_server') as launch, \
                self.assertRaises(KeyboardInterrupt):
            form.start_server('sim')

        self.assert_build_cleaned()
        self.assertEqual(list(releases.iterdir()), [])
        launch.assert_not_called()

    def test_sigterm_during_build_cleans_staging_and_restores_the_handler(self):
        previous = self.previous_install()
        prior_handler = mock.Mock(side_effect=AssertionError('build did not handle SIGTERM'))
        handler = form.signal.signal(form.signal.SIGTERM, prior_handler)
        self.addCleanup(form.signal.signal, form.signal.SIGTERM, handler)

        def interrupt_build(command, **kwargs):
            self.fake_command(command, **kwargs)
            if command == ['npm', 'run', 'build:server']:
                form.signal.raise_signal(form.signal.SIGTERM)

        self.run.side_effect = interrupt_build
        with mock.patch.object(form, '_stop_server') as stop, \
                self.assertRaisesRegex(SystemExit, 'Interrupted by SIGTERM'):
            form.start_server('sim')

        stop.assert_not_called()
        self.assert_build_cleaned()
        self.assertEqual(list(self.home.glob('api-build-*')), [])
        self.assertEqual(previous.read_text(), 'previous install\n')
        self.assertIs(form.signal.getsignal(form.signal.SIGTERM), prior_handler)

    def test_sigterm_while_waiting_for_server_lock_cleans_staging(self):
        self.home.mkdir()
        worker = """
import fcntl
from pathlib import Path
import runpy
import sys
from unittest import mock

tests = runpy.run_path(sys.argv[1])
form = tests['form']
fixture = tests['ServerTest']()
fixture.repo = form.ROOT = Path.cwd()
form.HOME = Path(sys.argv[2])
form.run = fixture.fake_command
form._stop_server = mock.Mock(side_effect=AssertionError('startup passed the held lock'))
flock = fcntl.flock

def wait_for_lock(fd, operation):
    print('waiting for server.lock', flush=True)
    flock(fd, operation)

fcntl.flock = wait_for_lock
form.start_server('sim')
"""
        command = [sys.executable, '-B', '-c', worker, str(Path(__file__).resolve()), str(form.HOME)]
        with (self.home / 'server.lock').open('wb') as holder:
            fcntl.flock(holder, fcntl.LOCK_EX)
            with subprocess.Popen(command, cwd=self.repo, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                  text=True) as child:
                try:
                    ready, _, _ = select.select([child.stdout], [], [], 5)
                    self.assertTrue(ready, 'startup did not reach server.lock')
                    self.assertEqual(child.stdout.readline(), 'waiting for server.lock\n')
                    self.assertEqual(len(list(self.home.glob('api-build-*'))), 1)
                    with self.assertRaises(subprocess.TimeoutExpired):
                        child.wait(timeout=0.1)
                    child.terminate()
                    try:
                        _, stderr = child.communicate(timeout=5)
                    except subprocess.TimeoutExpired:
                        self.fail('startup stayed blocked with server.lock held after SIGTERM')
                    self.assertEqual((child.returncode, stderr), (1, 'Interrupted by SIGTERM\n'))
                    self.assertEqual(list(self.home.glob('api-build-*')), [])
                finally:
                    if child.poll() is None:
                        child.kill()

    def test_sigterm_while_handling_a_missing_pid_interrupts_startup(self):
        signal = form.signal
        prior_handler = mock.Mock(side_effect=AssertionError('startup did not handle SIGTERM'))
        handler = signal.signal(signal.SIGTERM, prior_handler)
        self.addCleanup(signal.signal, signal.SIGTERM, handler)

        # Deliver the signal inside the real except block, after read_text has raised.
        def interrupt_missing_pid(frame, event, _arg):
            if frame.f_code is not form._stop_pid_file.__code__:
                return None
            if event == 'line' and sys.exc_info()[0] is FileNotFoundError:
                signal.raise_signal(signal.SIGTERM)
            return interrupt_missing_pid

        trace = sys.gettrace()
        with mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]) as health, \
                self.assertRaisesRegex(SystemExit, '^Interrupted by SIGTERM$'):
            try:
                sys.settrace(interrupt_missing_pid)
                form.start_server('sim')
            finally:
                sys.settrace(trace)

        health.assert_not_called()
        self.assert_build_cleaned()
        self.assertFalse(os.path.lexists(self.home / 'server.pid'))
        self.assertIs(signal.getsignal(signal.SIGTERM), prior_handler)

    def test_sigterm_during_failure_unwind_preserves_the_error_and_cleans_staging(self):
        previous = self.previous_install()
        active_pid = self.home / 'server.pid'
        active_pid.write_text('previous PID state\n')
        set_handler = form.signal.signal
        rmtree = shutil.rmtree
        prior_handler = mock.Mock(side_effect=AssertionError('SIGTERM handler restored before cleanup'))
        original = set_handler(form.signal.SIGTERM, prior_handler)
        self.addCleanup(set_handler, form.signal.SIGTERM, original)

        for failing_command, failure in ((['npm', 'run', 'build:server'], SystemExit('test build failure')),
                                         (['open', '-g', '-n'], OSError('test launch failure'))):
            with self.subTest(command=failing_command):
                runtime = None
                interrupted = False

                def fail_command(command, **kwargs):
                    nonlocal runtime
                    self.fake_command(command, **kwargs)
                    if command[:len(failing_command)] == failing_command:
                        if command[0] == 'open':
                            runtime = command[-1].parent.resolve()
                            (runtime / 'server.pid').write_text('123\n')
                        raise failure

                def interrupt_staging_removal(path):
                    nonlocal interrupted
                    if path.parent == self.home and path.name.startswith('api-build-'):
                        self.assertIs(sys.exc_info()[1], failure)
                        self.assertIs(form.signal.getsignal(form.signal.SIGTERM), form._handle_sigterm)
                        self.assertFalse(form._sigterm_allowed)
                        interrupted = True
                        form.signal.raise_signal(form.signal.SIGTERM)
                    rmtree(path)

                def stop_replacement(_pid, _home, *, runtime):
                    self.assertTrue(runtime.is_dir())
                    self.assertFalse((runtime / form.LAUNCH_MARKER).exists())

                self.run.reset_mock()
                self.run.side_effect = fail_command
                with mock.patch.object(form, 'health', return_value=None), mock.patch.object(form, '_stop_server'), \
                        mock.patch.object(form, '_stop_server_process', side_effect=stop_replacement) as stop, \
                        mock.patch.object(shutil, 'rmtree', interrupt_staging_removal), \
                        self.assertRaises(type(failure)) as raised:
                    form.start_server('sim')

                self.assertTrue(interrupted)
                self.assertIs(raised.exception, failure)
                self.assertIs(form.signal.getsignal(form.signal.SIGTERM), prior_handler)
                self.assert_build_cleaned()
                self.assertEqual(list(self.home.glob('api-build-*')), [])
                self.assertEqual(previous.read_text(), 'previous install\n')
                self.assertEqual(active_pid.read_text(), 'previous PID state\n')
                if runtime is None:
                    stop.assert_not_called()
                else:
                    stop.assert_called_once_with(123, self.home, runtime=runtime)
                    self.assertFalse(runtime.exists())

    def test_sigterm_at_launch_failure_cleanup_preserves_the_original_error(self):
        signal = form.signal
        previous_handler = signal.getsignal(signal.SIGTERM)
        failure = SystemExit('The test server did not start')
        runtime = None
        interrupted = False

        def fail_launch(_target, _listen, _origin, _sha, release):
            nonlocal runtime
            runtime = release.resolve()
            self.assertTrue((runtime / form.LAUNCH_MARKER).is_file())
            (runtime / 'server.pid').write_text('123\n')
            raise failure

        def interrupt_cleanup(frame, event, _arg):
            nonlocal interrupted
            # Reach the first cleanup call directly from start_server, before its body runs.
            caller = frame.f_back
            if (event == 'call' and not interrupted and caller is not None
                    and caller.f_code is form.start_server.__code__
                    and frame.f_code.co_filename == caller.f_code.co_filename
                    and sys.exc_info()[1] is failure):
                interrupted = True
                signal.raise_signal(signal.SIGTERM)
                self.assertFalse(form._sigterm_allowed)
                self.assertTrue(form._sigterm_pending)

        def stop_replacement(_pid, _home, *, runtime):
            self.assertTrue(runtime.is_dir())
            self.assertFalse((runtime / form.LAUNCH_MARKER).exists())

        trace = sys.gettrace()
        with mock.patch.object(form, 'launch_server', side_effect=fail_launch), \
                mock.patch.object(form, 'health', return_value=None), \
                mock.patch.object(form, '_stop_server_process', side_effect=stop_replacement) as stop, \
                self.assertRaises(SystemExit) as raised:
            try:
                sys.settrace(interrupt_cleanup)
                form.start_server('sim')
            finally:
                sys.settrace(trace)

        self.assertTrue(interrupted)
        self.assertIs(raised.exception, failure)
        stop.assert_called_once_with(123, self.home, runtime=runtime)
        self.assertFalse(runtime.exists())
        self.assert_build_cleaned()
        self.assertIs(signal.getsignal(signal.SIGTERM), previous_handler)
        self.assertFalse(form._sigterm_pending)
        self.assertFalse(form._sigterm_allowed)

    def test_sigterm_during_staging_allocation_cleans_the_new_directory(self):
        prior_handler = mock.Mock(side_effect=AssertionError('allocation did not handle SIGTERM'))
        handler = form.signal.signal(form.signal.SIGTERM, prior_handler)
        self.addCleanup(form.signal.signal, form.signal.SIGTERM, handler)
        mask = form.signal.pthread_sigmask(form.signal.SIG_BLOCK, set())
        mkdtemp = tempfile.mkdtemp

        def interrupt_allocation(**kwargs):
            staging = mkdtemp(**kwargs)
            form.signal.raise_signal(form.signal.SIGTERM)
            return staging

        with mock.patch.object(tempfile, 'mkdtemp', side_effect=interrupt_allocation), \
                self.assertRaisesRegex(SystemExit, 'Interrupted by SIGTERM'):
            form.start_server('sim')

        self.run.assert_not_called()
        self.assertEqual(list(self.home.glob('api-build-*')), [])
        self.assertIs(form.signal.getsignal(form.signal.SIGTERM), prior_handler)
        self.assertEqual(form.signal.pthread_sigmask(form.signal.SIG_BLOCK, set()), mask)

    def test_sigterm_during_staging_removal_is_raised_after_cleanup(self):
        signal = form.signal
        prior_handler = mock.Mock(side_effect=AssertionError('SIGTERM handler restored before staging removal'))
        handler = signal.signal(signal.SIGTERM, prior_handler)
        self.addCleanup(signal.signal, signal.SIGTERM, handler)
        rmtree = shutil.rmtree

        def interrupt_removal(path):
            self.assertEqual(path.parent, self.home)
            self.assertTrue(path.name.startswith('api-build-'))
            signal.raise_signal(signal.SIGTERM)
            rmtree(path)

        with mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]), \
                mock.patch.object(shutil, 'rmtree', interrupt_removal), \
                self.assertRaisesRegex(SystemExit, '^Interrupted by SIGTERM$'):
            form.start_server('sim')

        self.assert_build_cleaned()
        runtime = (self.home / 'server.pid').resolve().parent
        self.assertTrue((runtime / form.LAUNCH_MARKER).is_file())
        self.assertIs(signal.getsignal(signal.SIGTERM), prior_handler)

    def test_failed_pid_swap_leaves_the_legacy_install_in_place(self):
        previous = self.previous_install()

        def fail_promotion(source, destination):
            self.assertTrue(source.is_symlink())
            self.assertEqual(destination, self.home / 'server.pid')
            self.assertEqual(previous.read_text(), 'previous install\n')
            raise OSError('test promotion failure')

        with mock.patch.object(form.os, 'replace', fail_promotion), \
                mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]), \
                self.assertRaisesRegex(OSError, 'test promotion failure'):
            form.start_server('sim')

        self.assertEqual(previous.read_text(), 'previous install\n')
        self.assertFalse(os.path.lexists(self.home / 'server.pid'))
        self.assertEqual(self.run.call_args.args[0][0], 'open')
        self.assertEqual(list((self.home / 'api-releases').iterdir()), [])
        self.assert_build_cleaned()

    def test_promoted_release_leaves_the_legacy_api_path_available(self):
        previous = self.previous_install()
        installed = self.home / 'api'
        self.assertTrue(previous.is_file())

        with mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]):
            form.start_server('sim')

        runtime = (self.home / 'server.pid').resolve().parent
        self.assertFalse(os.path.lexists(installed))
        shutil.rmtree(installed, ignore_errors=True)
        shutil.copytree(runtime / 'dist', installed / 'dist', symlinks=True)
        self.assertEqual((installed / 'dist/src/cli.js').read_text(), 'committed source\n')

    def test_promotion_prunes_only_owned_releases(self):
        releases = self.home / 'api-releases'
        older = releases / 'older'
        older.mkdir(parents=True)
        (older / '.try-form-release').touch()
        unrelated = releases / 'unrelated'
        unrelated.mkdir()
        contents = unrelated / 'keep.txt'
        unrelated_files = {
            contents: 'unrelated data\n',
            unrelated / form.LAUNCH_MARKER: 'unrelated launch data\n',
            unrelated / 'server.pid': 'not-a-pid\n',
        }
        for path, data in unrelated_files.items():
            path.write_text(data)
        linked = releases / 'linked-marker'
        linked.mkdir()
        linked_marker = linked / '.try-form-release'
        linked_marker.symlink_to(contents)

        def assert_unrelated_releases_are_untouched():
            self.assertCountEqual(unrelated.iterdir(), unrelated_files)
            for path, data in unrelated_files.items():
                self.assertEqual(path.read_text(), data)
            self.assertEqual(list(linked.iterdir()), [linked_marker])
            self.assertEqual(linked_marker.readlink(), contents)

        with mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]):
            form.start_server('sim')

        runtime = (self.home / 'server.pid').resolve().parent
        self.assertCountEqual(releases.iterdir(), [runtime, unrelated, linked])
        assert_unrelated_releases_are_untouched()
        marker = runtime / '.try-form-release'
        self.assertTrue(marker.is_file())
        self.assertFalse(marker.is_symlink())
        self.assertEqual(marker.stat().st_mode & 0o777, 0o600)

        form.stop_server('sim')
        self.assertCountEqual(releases.iterdir(), [runtime, unrelated, linked])
        assert_unrelated_releases_are_untouched()

    def test_active_pid_link_does_not_claim_an_unowned_release(self):
        active_pid = self.home / 'server.pid'
        for link_kind in ('direct', 'indirect'):
            unrelated = self.home / 'api-releases' / link_kind
            unrelated.mkdir(parents=True)
            marker = unrelated / form.LAUNCH_MARKER
            marker.write_text('unrelated launch data\n')
            pid = unrelated / 'server.pid'
            data = unrelated / 'other.txt' if link_kind == 'indirect' else pid
            data.write_text('not-a-pid\n')
            if data != pid:
                pid.symlink_to(data.name)
            for operation in (form.stop_server, form.start_server):
                with self.subTest(link=link_kind, operation=operation.__name__), \
                        mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]):
                    active_pid.symlink_to(pid)
                    try:
                        operation('sim')
                        self.assertCountEqual(unrelated.iterdir(), {marker, pid, data})
                        self.assertEqual(marker.read_text(), 'unrelated launch data\n')
                        self.assertEqual(data.read_text(), 'not-a-pid\n')
                        if data != pid:
                            self.assertEqual(pid.readlink(), Path(data.name))
                        if operation is form.stop_server:
                            self.assertFalse(os.path.lexists(active_pid))
                        else:
                            self.assertNotEqual(active_pid.readlink(), pid)
                    finally:
                        active_pid.unlink(missing_ok=True)

    def test_release_operations_refuse_a_symlinked_release_directory(self):
        legacy = self.previous_install()
        outside = self.root / 'outside-releases'
        older = outside / 'older'
        older.mkdir(parents=True)
        marker = older / '.try-form-release'
        marker.touch()
        launch_marker = older / form.LAUNCH_MARKER
        launch_marker.write_text('outside data\n')
        releases = self.home / 'api-releases'
        releases.symlink_to(outside, target_is_directory=True)
        operations = (
            (form.start_server, ('sim',)),
            (form.stop_server, ('sim',)),
            (form.prune_previous_runtimes, (self.home, releases / 'current', None)),
        )

        with mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]) as health:
            for operation, args in operations:
                with self.subTest(operation=operation.__name__):
                    with self.assertRaises(SystemExit) as refused:
                        operation(*args)
                    self.assertEqual(str(refused.exception), f'Refusing symlinked release directory: {releases}')
                    self.assertEqual(releases.readlink(), outside)
                    self.assertEqual(list(outside.iterdir()), [older])
                    self.assertCountEqual(older.iterdir(), [marker, launch_marker])
                    self.assertEqual(launch_marker.read_text(), 'outside data\n')
                    self.assertEqual(legacy.read_text(), 'previous install\n')
            health.assert_not_called()
        self.run.assert_not_called()

    def test_failed_pid_swap_keeps_the_previous_release_and_pid_for_stop(self):
        installed = self.home / 'api'
        previous = Path('api-releases/previous')
        previous_cli = self.home / previous / 'dist/src/cli.js'
        previous_cli.parent.mkdir(parents=True)
        previous_cli.write_text('previous release\n')
        (self.home / previous / form.RELEASE_MARKER).touch()
        installed.symlink_to(previous, target_is_directory=True)
        active_pid = self.home / 'server.pid'
        previous_pid = previous / 'server.pid'
        (self.home / previous_pid).write_text('123\n')
        active_pid.symlink_to(previous_pid)
        replacement = None
        replace = form.os.replace
        subprocess_run = subprocess.run

        def launch(command, **kwargs):
            nonlocal replacement
            if command[0] == 'open':
                replacement = command[-1].parent.resolve()
                (replacement / 'server.pid').write_text('456\n')
            self.fake_command(command, **kwargs)

        def fail_pid_swap(source, destination):
            if destination == active_pid:
                self.assertEqual(source.readlink(), replacement / 'server.pid')
                raise OSError('test PID promotion failure')
            return replace(source, destination)

        def inspect(command, **kwargs):
            if command[0] != 'ps':
                return subprocess_run(command, **kwargs)
            runtime = {'123': self.home / previous, '456': replacement}[command[-1]]
            self.assertFalse((runtime / form.LAUNCH_MARKER).exists())
            self.assertTrue((runtime / 'dist/src/cli.js').is_file())
            return subprocess.CompletedProcess(command, 0, stdout=f'node {runtime}/dist/src/cli.js')

        self.run.side_effect = launch
        with mock.patch.object(form.os, 'replace', side_effect=fail_pid_swap) as swap, \
                mock.patch.object(form.subprocess, 'run', side_effect=inspect), \
                mock.patch.object(form.os, 'kill', side_effect=[None, ProcessLookupError] * 2) as kill, \
                mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]), \
                self.assertRaisesRegex(OSError, 'test PID promotion failure'):
            form.start_server('sim')

        self.assertEqual(installed.readlink(), previous)
        self.assertTrue(active_pid.is_symlink())
        self.assertEqual(active_pid.readlink(), previous_pid)
        self.assertEqual(active_pid.read_text(), '123\n')
        self.assertEqual(previous_cli.read_text(), 'previous release\n')
        self.assertFalse(replacement.exists())
        self.assertEqual(kill.call_args_list, [mock.call(pid, sig) for pid in (123, 456)
                                               for sig in (form.signal.SIGTERM, 0)])
        self.assertEqual(swap.call_count, 1)
        self.assertEqual(list((self.home / 'api-releases').iterdir()), [self.home / previous])
        self.assert_build_cleaned()

        stopped = subprocess.CompletedProcess(['ps'], 1, stdout='')
        with mock.patch.object(form.subprocess, 'run', return_value=stopped), \
                mock.patch.object(form.os, 'kill', side_effect=ProcessLookupError) as probe:
            form.stop_server('sim')

        probe.assert_called_once_with(123, 0)
        self.assertFalse(os.path.lexists(active_pid))
        self.assertFalse(os.path.lexists(self.home / previous_pid))
        self.assertEqual(previous_cli.read_text(), 'previous release\n')
        self.assertEqual(installed.resolve(strict=True), self.home / previous)

    def test_launch_or_readiness_failure_stops_the_replacement_before_removing_it(self):
        previous = self.previous_install()
        active_pid = self.home / 'server.pid'
        active_pid.write_text('previous PID state\n')
        stop_pid_file = form._stop_pid_file

        for fail_open in (True, False):
            with self.subTest(fail_open=fail_open):
                runtime = None

                def stop(pid_file, home, **kwargs):
                    self.assertEqual(home, self.home)
                    self.assertEqual(previous.read_text(), 'previous install\n')
                    if runtime is not None:
                        self.assertFalse((runtime / '.launch-ready').exists())
                        self.assertEqual((runtime / 'dist/src/cli.js').read_text(), 'committed source\n')
                    stop_pid_file(pid_file, home, **kwargs)

                def run(command, **kwargs):
                    nonlocal runtime
                    if command[0] == 'open':
                        runtime = command[-1].parent.resolve()
                        self.assertTrue((runtime / '.launch-ready').is_file())
                        self.assertFalse(active_pid.is_symlink())
                        self.assertEqual(active_pid.read_text(), 'previous PID state\n')
                        if fail_open:
                            raise OSError('test launch failure')
                    self.fake_command(command, **kwargs)

                self.run.reset_mock()
                self.run.side_effect = run
                error, message = (OSError, 'test launch failure') if fail_open else (SystemExit, 'did not start')
                with mock.patch.object(form, '_stop_server') as stop_previous, \
                        mock.patch.object(form, '_stop_pid_file', side_effect=stop) as stop_replacement, \
                        mock.patch.object(form, 'health', return_value=None), mock.patch.object(form.time, 'sleep'), \
                        self.assertRaisesRegex(error, message):
                    form.start_server('sim')

                stop_previous.assert_called_once_with('sim', keep_active_pid=True)
                stop_replacement.assert_called_once_with(runtime / 'server.pid', self.home, runtime=runtime)
                self.assertFalse(runtime.exists())
                self.assertEqual(previous.read_text(), 'previous install\n')
                self.assertEqual(active_pid.read_text(), 'previous PID state\n')
                self.assertFalse(active_pid.is_symlink())
                self.assert_build_cleaned()

    def test_interruption_after_pid_swap_keeps_the_promoted_release(self):
        self.previous_install()
        replace = form.os.replace

        def interrupt_after_swap(source, destination):
            self.assertEqual(destination, self.home / 'server.pid')
            replace(source, destination)
            raise KeyboardInterrupt

        with mock.patch.object(form.os, 'replace', side_effect=interrupt_after_swap), \
                mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]), \
                self.assertRaises(KeyboardInterrupt):
            form.start_server('sim')

        runtime = (self.home / 'server.pid').resolve().parent
        self.assertEqual((runtime / 'dist/src/cli.js').read_text(), 'committed source\n')
        self.assertTrue((runtime / form.LAUNCH_MARKER).is_file())
        self.assertFalse(os.path.lexists(self.home / 'api'))
        self.assert_build_cleaned()

    def test_interrupted_launch_disarms_the_delayed_launcher(self):
        previous = self.previous_install()
        delayed = self.root / 'delayed launcher'
        node = self.root / 'node'
        node.write_text('#!/bin/sh\necho "$FORM_RELEASE_ID"\n/bin/cat "$1"\n')
        node.chmod(0o700)
        pid = self.home / 'server.pid'
        stop_pid_file = form._stop_pid_file

        def interrupt_open(command, **kwargs):
            if command[0] == 'open':
                self.assertFalse(pid.exists())
                self.assertFalse(pid.is_symlink())
                delayed.write_bytes((command[-1] / 'Contents/MacOS/server').read_bytes())
                raise KeyboardInterrupt
            self.fake_command(command, **kwargs)

        def check_disarmed(pid_file, home, **kwargs):
            if delayed.exists():
                runtime = pid_file.parent
                self.assertTrue((runtime / 'dist/src/cli.js').is_file())
                self.assertFalse((runtime / '.launch-ready').exists())
                self.assertNotEqual(subprocess.run(['/bin/sh', delayed], timeout=5).returncode, 0)
                self.assertFalse((runtime / 'server.pid').exists())
            stop_pid_file(pid_file, home, **kwargs)

        self.run.side_effect = interrupt_open
        with mock.patch.object(form.shutil, 'which', return_value=str(node)), \
                mock.patch.object(form, '_stop_pid_file', side_effect=check_disarmed), \
                mock.patch.object(form, 'health', return_value=None), self.assertRaises(KeyboardInterrupt):
            form.start_server('sim')

        attempt = subprocess.run(['/bin/sh', delayed], capture_output=True, timeout=5)
        log = (self.home / 'server.log').read_text()
        self.assertNotEqual(attempt.returncode, 0, log)
        self.assertFalse(pid.exists())
        self.assertFalse(pid.is_symlink())
        self.assertEqual(log, '')
        self.assertEqual(previous.read_text(), 'previous install\n')

    def test_sigterm_rolls_back_during_launch(self):
        previous = self.previous_install()
        prior_handler = mock.Mock(side_effect=AssertionError('launch did not handle SIGTERM'))
        handler = form.signal.signal(form.signal.SIGTERM, prior_handler)
        self.addCleanup(form.signal.signal, form.signal.SIGTERM, handler)
        active_pid = self.home / 'server.pid'
        stop_pid_file = form._stop_pid_file
        runtime = None

        def run(command, **kwargs):
            nonlocal runtime
            if command[0] == 'open':
                runtime = command[-1].parent.resolve()
                self.assertTrue((runtime / form.LAUNCH_MARKER).is_file())
                form.signal.raise_signal(form.signal.SIGTERM)
            self.fake_command(command, **kwargs)

        def check_disarmed(pid_file, home, **kwargs):
            if runtime is not None:
                self.assertEqual(pid_file, runtime / 'server.pid')
                self.assertTrue(runtime.is_dir())
                self.assertFalse((runtime / form.LAUNCH_MARKER).exists())
            stop_pid_file(pid_file, home, **kwargs)

        self.run.side_effect = run
        with mock.patch.object(form, 'health', return_value=None), \
                mock.patch.object(form, '_stop_pid_file', side_effect=check_disarmed) as stop, \
                self.assertRaisesRegex(SystemExit, 'Interrupted by SIGTERM'):
            form.start_server('sim')

        raw_home = form.HOME / 'sim'
        self.assertEqual(stop.call_args_list, [mock.call(raw_home / 'server.pid', raw_home, keep_pid=True),
                                               mock.call(runtime / 'server.pid', self.home, runtime=runtime)])
        self.assertIs(form.signal.getsignal(form.signal.SIGTERM), prior_handler)
        self.assertFalse(runtime.exists())
        self.assertFalse(active_pid.is_symlink())
        self.assertEqual(previous.read_text(), 'previous install\n')
        self.assert_build_cleaned()

    def test_sigterm_during_promotion_allows_the_single_pid_swap(self):
        previous = self.home / 'api-releases/previous'
        previous.mkdir(parents=True)
        (previous / '.try-form-release').touch()
        previous_pid = previous / 'server.pid'
        previous_pid.write_text('123\n')
        prior_handler = mock.Mock(side_effect=AssertionError('SIGTERM handler restored before promotion'))
        handler = form.signal.signal(form.signal.SIGTERM, prior_handler)
        self.addCleanup(form.signal.signal, form.signal.SIGTERM, handler)
        installed = self.home / 'api'
        installed.symlink_to(previous, target_is_directory=True)
        active_pid = self.home / 'server.pid'
        active_pid.symlink_to(previous_pid)
        replace = form.os.replace

        def swap(source, destination):
            self.assertEqual(destination, active_pid)
            self.assertEqual(installed.readlink(), previous)
            self.assertEqual(active_pid.readlink(), previous_pid)
            self.assertEqual(active_pid.read_text(), '123\n')
            self.assertEqual(source.readlink().name, 'server.pid')
            form.signal.raise_signal(form.signal.SIGTERM)
            return replace(source, destination)

        with mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]), \
                mock.patch.object(form, '_stop_server_process') as stop, \
                mock.patch.object(form.os, 'replace', side_effect=swap) as promotion, \
                self.assertRaisesRegex(SystemExit, '^Interrupted by SIGTERM$'):
            form.start_server('sim')

        stop.assert_called_once_with(123, form.HOME / 'sim', runtime=previous)
        self.assertEqual(promotion.call_count, 1)
        self.assertFalse(os.path.lexists(installed))
        self.assertFalse(previous.exists())
        runtime = active_pid.resolve().parent
        self.assertTrue((runtime / form.LAUNCH_MARKER).is_file())
        self.assertEqual(active_pid.readlink(), runtime / 'server.pid')
        self.assertEqual((runtime / 'dist/src/cli.js').read_text(), 'committed source\n')
        self.assertIs(form.signal.getsignal(form.signal.SIGTERM), prior_handler)
        self.assert_build_cleaned()

    def test_sigterm_during_promotion_rollback_preserves_the_previous_release(self):
        previous = self.home / 'api-releases/previous'
        previous.mkdir(parents=True)
        installed = self.home / 'api'
        installed.symlink_to(previous, target_is_directory=True)
        active_pid = self.home / 'server.pid'
        prior_handler = mock.Mock(side_effect=AssertionError('rollback restored SIGTERM too early'))
        handler = form.signal.signal(form.signal.SIGTERM, prior_handler)
        self.addCleanup(form.signal.signal, form.signal.SIGTERM, handler)
        stop_pid_file = form._stop_pid_file

        def fail_pid_swap(source, destination):
            self.assertEqual(destination, active_pid)
            self.assertEqual(installed.readlink(), previous)
            self.assertEqual(source.readlink().name, 'server.pid')
            form.signal.raise_signal(form.signal.SIGTERM)
            raise OSError('test PID promotion failure')

        def interrupt_cleanup(pid_file, home, **kwargs):
            if pid_file.parent.parent == previous.parent:
                self.assertEqual(installed.readlink(), previous)
                self.assertFalse((pid_file.parent / form.LAUNCH_MARKER).exists())
                form.signal.raise_signal(form.signal.SIGTERM)
            stop_pid_file(pid_file, home, **kwargs)

        with mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]), \
                mock.patch.object(form.os, 'replace', fail_pid_swap), \
                mock.patch.object(form, '_stop_pid_file', side_effect=interrupt_cleanup), \
                self.assertRaisesRegex(OSError, 'test PID promotion failure'):
            form.start_server('sim')

        self.assertEqual(installed.readlink(), previous)
        self.assertFalse(os.path.lexists(active_pid))
        self.assertEqual(list(previous.parent.iterdir()), [previous])
        self.assertIs(form.signal.getsignal(form.signal.SIGTERM), prior_handler)
        self.assert_build_cleaned()

        form.stop_server('sim')
        self.assertEqual(installed.resolve(strict=True), previous)

    def test_sigterm_during_rollback_does_not_interrupt_launcher_shutdown(self):
        previous = self.previous_install()
        prior_handler = mock.Mock(side_effect=AssertionError('rollback restored SIGTERM too early'))
        handler = form.signal.signal(form.signal.SIGTERM, prior_handler)
        self.addCleanup(form.signal.signal, form.signal.SIGTERM, handler)
        runtime = None
        unlink = Path.unlink
        subprocess_run = subprocess.run

        def fail_launch(_target, _listen, _origin, _sha, release):
            nonlocal runtime
            runtime = release.resolve()
            (runtime / 'server.pid').write_text('123\n')
            raise OSError('test launch failure')

        def interrupt_before_disarming(path, *args, **kwargs):
            if runtime is not None and path == runtime / form.LAUNCH_MARKER:
                self.assertTrue(path.is_file())
                form.signal.raise_signal(form.signal.SIGTERM)
            return unlink(path, *args, **kwargs)

        def inspect(command, **kwargs):
            if command[0] != 'ps':
                return subprocess_run(command, **kwargs)
            self.assertFalse((runtime / form.LAUNCH_MARKER).exists())
            aliased_runtime = form.HOME / 'sim/api-releases' / runtime.name
            launcher = aliased_runtime / 'Form test server.app/Contents/MacOS/server'
            return subprocess.CompletedProcess(command, 0, stdout=f'/bin/sh {launcher}')

        def check_wait(seconds):
            self.assertGreater(seconds, 0)
            self.assertEqual((runtime / 'server.pid').read_text(), '123\n')
            self.assertTrue((runtime / 'dist/src/cli.js').is_file())

        with mock.patch.object(form, 'launch_server', side_effect=fail_launch), \
                mock.patch.object(form, 'health', return_value=None), \
                mock.patch.object(Path, 'unlink', interrupt_before_disarming), \
                mock.patch.object(form.subprocess, 'run', side_effect=inspect), \
                mock.patch.object(form.os, 'kill', side_effect=[None, None, ProcessLookupError]) as kill, \
                mock.patch.object(form.time, 'sleep', side_effect=check_wait) as wait, \
                self.assertRaisesRegex(OSError, 'test launch failure'):
            form.start_server('sim')

        self.assertEqual(kill.call_args_list, [mock.call(123, form.signal.SIGTERM), mock.call(123, 0),
                                               mock.call(123, 0)])
        wait.assert_called_once_with(0.1)
        self.assertFalse(runtime.exists())
        self.assertIs(form.signal.getsignal(form.signal.SIGTERM), prior_handler)
        self.assertEqual(previous.read_text(), 'previous install\n')
        self.assert_build_cleaned()

    def test_a_launcher_that_does_not_stop_keeps_its_runtime(self):
        previous = self.previous_install()
        launch_error = OSError('test launch failure')
        runtime = None
        interrupted = False
        subprocess_run = subprocess.run

        def fail_open(command, **kwargs):
            nonlocal runtime
            if command[0] == 'open':
                runtime = command[-1].parent
                (runtime / 'server.pid').write_text('123\n')
                raise launch_error
            self.fake_command(command, **kwargs)

        def inspect(command, **kwargs):
            nonlocal interrupted
            if command[0] != 'ps':
                return subprocess_run(command, **kwargs)
            self.assertEqual(command[-1], '123')
            self.assertFalse((runtime / form.LAUNCH_MARKER).exists())
            if not interrupted:
                interrupted = True
                form.signal.raise_signal(form.signal.SIGTERM)
            launcher = runtime / 'Form test server.app/Contents/MacOS/server'
            return subprocess.CompletedProcess(command, 0, stdout=f'/bin/sh {launcher}')

        self.run.side_effect = fail_open
        with mock.patch.object(form.subprocess, 'run', side_effect=inspect), \
                mock.patch.object(form.os, 'kill', return_value=None) as kill, \
                mock.patch.object(form.time, 'monotonic', side_effect=[0, 10, 20, 30]):
            with mock.patch.object(form, 'health', return_value=None), \
                    self.assertRaisesRegex(SystemExit, 'Test server 123 did not stop') as failure:
                form.start_server('sim')

            self.assertIs(failure.exception.__context__, launch_error)
            cli = runtime / 'dist/src/cli.js'
            self.assertEqual(cli.read_text(), 'committed source\n')
            self.assertTrue((runtime / 'node_modules').is_dir())
            self.assertFalse((runtime / form.LAUNCH_MARKER).exists())
            self.assertEqual((runtime / 'server.pid').read_text(), '123\n')
            self.assertFalse(os.path.lexists(self.home / 'server.pid'))
            self.assertEqual(previous.read_text(), 'previous install\n')
            self.assert_build_cleaned()

            self.run.reset_mock()
            self.run.side_effect = self.fake_command
            with mock.patch.object(form, 'health') as health, \
                    self.assertRaisesRegex(SystemExit, 'Test server 123 did not stop'):
                form.start_server('sim')

        self.assertEqual(kill.call_args_list, [mock.call(123, form.signal.SIGTERM), mock.call(123, 0)] * 2)
        health.assert_not_called()
        self.assertEqual(previous.read_text(), 'previous install\n')
        self.assertEqual((runtime / 'server.pid').read_text(), '123\n')
        self.assertEqual(cli.read_text(), 'committed source\n')
        self.assert_build_cleaned()

    def test_rollback_waits_for_the_env_handoff_to_exit(self):
        previous = self.previous_install()
        subprocess_run = subprocess.run

        for exited in (True, False):
            with self.subTest(exited=exited):
                runtime = None
                handoff = None
                node = self.root / 'node tools/bin/node' if exited else 'node'

                def fail_launch(command, **kwargs):
                    nonlocal runtime, handoff
                    if command[0] == 'open':
                        app = command[-1]
                        runtime = app.parent.resolve()
                        program = (app / 'Contents/MacOS/server').read_text()
                        exec_line = next(line for line in program.splitlines() if line.startswith('exec '))
                        argv = shlex.split(exec_line.partition(' </dev/null ')[0])[1:]
                        handoff = ' '.join(argv)
                        (runtime / 'server.pid').write_text('123\n')
                        raise OSError('test launch failure')
                    self.fake_command(command, **kwargs)

                def inspect(command, **kwargs):
                    if command[0] != 'ps':
                        return subprocess_run(command, **kwargs)
                    self.assertEqual(command[-1], '123')
                    self.assertFalse((runtime / form.LAUNCH_MARKER).exists())
                    return subprocess.CompletedProcess(command, 0, stdout=handoff)

                def check_wait(seconds):
                    self.assertEqual(seconds, 0.1)
                    self.assertEqual((runtime / 'server.pid').read_text(), '123\n')
                    self.assertTrue((runtime / 'dist/src/cli.js').is_file())

                self.run.reset_mock()
                self.run.side_effect = fail_launch
                error, message = (OSError, 'test launch failure') if exited else (SystemExit, 'did not stop')
                probes = [None, None, ProcessLookupError if exited else None]
                with mock.patch.object(form.subprocess, 'run', side_effect=inspect), \
                        mock.patch.object(form.shutil, 'which', return_value=str(node)), \
                        mock.patch.object(form, 'health', return_value=None), \
                        mock.patch.object(form.os, 'kill', side_effect=probes) as kill, \
                        mock.patch.object(form.time, 'monotonic', side_effect=[0, 1, 10]), \
                        mock.patch.object(form.time, 'sleep', side_effect=check_wait) as wait, \
                        self.assertRaisesRegex(error, message):
                    form.start_server('sim')

                self.assertEqual(kill.call_args_list, [mock.call(123, form.signal.SIGTERM), mock.call(123, 0),
                                                       mock.call(123, 0)])
                wait.assert_called_once_with(0.1)
                self.assertFalse(os.path.lexists(self.home / 'server.pid'))
                self.assertEqual(runtime.exists(), not exited)
                if not exited:
                    self.assertEqual((runtime / 'server.pid').read_text(), '123\n')
                    self.assertEqual((runtime / 'dist/src/cli.js').read_text(), 'committed source\n')
                self.assertEqual(previous.read_text(), 'previous install\n')
                self.assert_build_cleaned()

    def test_overlapping_api_builds_keep_separate_logs(self):
        logs = []
        finished_first = None

        def overlap_builds(command, *, cwd=None, log=None, **kwargs):
            nonlocal finished_first
            self.fake_command(command, cwd=cwd, **kwargs)
            if log is not None:
                contents = f'{cwd}: {command}\n'
                log.write_text(contents)
                logs.append((log, contents))
                if len(logs) == 1:
                    form.start_server('sim')
                    finished_first = (self.home / 'server.pid').resolve().parent

        self.run.side_effect = overlap_builds
        with mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}] * 2):
            form.start_server('sim')

        self.assertEqual(len(logs), 4)
        self.assertEqual(len({log for log, _ in logs}), 4)
        for log, contents in logs:
            self.assertEqual(log.read_text(), contents)
        self.assertFalse(finished_first.exists())
        runtime = (self.home / 'server.pid').resolve().parent
        self.assertFalse(os.path.lexists(self.home / 'api'))
        self.assertEqual((runtime / 'dist/src/cli.js').read_text(), 'committed source\n')

    def test_start_and_stop_share_the_target_lock_through_readiness(self):
        self.previous_install()
        events = []
        lock_path = self.home / 'server.lock'
        flock = fcntl.flock
        replace = form.os.replace

        def try_lock(fd, operation):
            # Fail promptly if start tries to acquire its own lock again.
            return flock(fd, operation | fcntl.LOCK_NB)

        def check_lock(event):
            with lock_path.open('r+b') as other, self.assertRaises(BlockingIOError):
                try_lock(other, fcntl.LOCK_EX)
            events.append(event)

        def check_stop(target, *, keep_active_pid=False):
            self.assertEqual(target, 'sim')
            check_lock('stop before launch' if keep_active_pid else 'stop')

        def check_replace(source, destination):
            self.assertEqual(destination, self.home / 'server.pid')
            check_lock('promote')
            return replace(source, destination)

        def check_open(command, **kwargs):
            if command[0] == 'open':
                check_lock('open')
            self.fake_command(command, **kwargs)

        responses = iter([None, {'release': self.sha}])

        def check_health(_origin):
            check_lock('health')
            return next(responses)

        self.run.side_effect = check_open
        with mock.patch.object(fcntl, 'flock', side_effect=try_lock), \
                mock.patch.object(form, '_stop_server', side_effect=check_stop), \
                mock.patch.object(form, 'health', side_effect=check_health), \
                mock.patch.object(form.os, 'replace', check_replace):
            form.start_server('sim')
            form.stop_server('sim')

        self.assertEqual(events, ['stop before launch', 'health', 'open', 'health', 'promote', 'stop'])
        self.assertEqual(lock_path.stat().st_mode & 0o777, 0o600)

    def test_stop_recognizes_both_legacy_and_release_commands(self):
        pid = self.home / 'server.pid'
        for runtime in (self.home / 'api', self.home / 'api-releases/current'):
            with self.subTest(runtime=runtime.name):
                runtime.mkdir(parents=True)
                marker = runtime / '.launch-ready'
                if runtime.name == 'current':
                    (runtime / form.RELEASE_MARKER).touch()
                    marker.touch()
                    pid.symlink_to(runtime / 'server.pid')
                pid.write_text('123\n')
                node = self.root / 'node tools/bin/node'
                running = subprocess.CompletedProcess(['ps'], 0, stdout=f'{node} {runtime}/dist/src/cli.js')
                with mock.patch.object(form.subprocess, 'run', return_value=running) as ps, \
                        mock.patch.object(form.os, 'kill', side_effect=[None, None, ProcessLookupError]) as kill, \
                        mock.patch.object(form.time, 'sleep') as sleep:
                    form.stop_server('sim')

                ps.assert_called_once_with(['ps', '-o', 'command=', '-p', '123'], capture_output=True,
                                           encoding='utf-8', env={**os.environ, 'LC_ALL': 'C.UTF-8'})
                self.assertEqual(kill.call_args_list, [mock.call(123, form.signal.SIGTERM), mock.call(123, 0),
                                                       mock.call(123, 0)])
                sleep.assert_called_once_with(0.1)
                self.assertFalse(pid.exists())
                self.assertFalse(pid.is_symlink())
                self.assertFalse((runtime / 'server.pid').exists())
                self.assertFalse(marker.exists())
                self.assertTrue(runtime.is_dir())

    def test_stop_discards_a_pid_recycled_by_another_release(self):
        stale = self.home / 'api-releases/stale'
        stale.mkdir(parents=True)
        (stale / form.RELEASE_MARKER).touch()
        stale_pid = stale / 'server.pid'
        unrelated = stale.with_name('unrelated')
        script = unrelated / 'dist/src/cli.js'
        script.parent.mkdir(parents=True)
        script.touch()
        unrelated_pid = unrelated / 'server.pid'
        unrelated_pid.write_text('123\n')
        active_pid = self.home / 'server.pid'
        process = subprocess.CompletedProcess(['ps'], 0, stdout=f'node {script}')

        for active in (False, True):
            with self.subTest(active=active):
                stale_pid.write_text('123\n')
                if active:
                    active_pid.symlink_to(stale_pid)
                with mock.patch.object(form, '_inspect_process_command', return_value=process) as inspect, \
                        mock.patch.object(form.os, 'kill', side_effect=ProcessLookupError) as kill:
                    form.stop_server('sim')

                inspect.assert_called_once_with(123)
                kill.assert_not_called()
                self.assertFalse(os.path.lexists(stale_pid))
                self.assertFalse(os.path.lexists(active_pid))
                self.assertEqual(unrelated_pid.read_text(), '123\n')

    def test_stop_discards_a_legacy_pid_recycled_by_a_release(self):
        script = self.home / 'api-releases/unrelated/dist/src/cli.js'
        script.parent.mkdir(parents=True)
        script.touch()
        pid = self.home / 'server.pid'
        pid.write_text('123\n')
        process = subprocess.CompletedProcess(['ps'], 0, stdout=f'node {script}')

        with mock.patch.object(form, '_inspect_process_command', return_value=process) as inspect, \
                mock.patch.object(form.os, 'kill', side_effect=ProcessLookupError) as kill:
            form.stop_server('sim')

        inspect.assert_called_once_with(123)
        kill.assert_not_called()
        self.assertFalse(os.path.lexists(pid))

    def test_stop_matches_legacy_commands_across_home_symlinks(self):
        with tempfile.TemporaryDirectory(prefix='try-form-legacy-') as temporary:
            root = Path(temporary).resolve()
            actual = root / 'actual home'
            alias = root / 'alias home'
            (actual / 'sim/api').mkdir(parents=True)
            alias.symlink_to(actual, target_is_directory=True)
            pid = actual / 'sim/server.pid'
            for configured, launched in ((actual, alias), (alias, actual)):
                with self.subTest(configured=configured.name, launched=launched.name):
                    pid.write_text('123\n')
                    command = f'/opt/homebrew/bin/node {launched}/sim/api/dist/src/cli.js\n'
                    running = subprocess.CompletedProcess(['ps'], 0, stdout=command)
                    with mock.patch.object(form, 'HOME', configured), \
                            mock.patch.object(form.subprocess, 'run', return_value=running), \
                            mock.patch.object(form.os, 'kill', side_effect=[None, ProcessLookupError]) as kill:
                        form.stop_server('sim')

                    self.assertEqual(kill.call_args_list, [mock.call(123, form.signal.SIGTERM), mock.call(123, 0)])
                    self.assertFalse(pid.exists())

    def test_stop_matches_a_non_ascii_home_under_the_c_locale(self):
        with tempfile.TemporaryDirectory(prefix='try form café ') as temporary:
            home = Path(temporary).resolve()
            script = home / 'sim/api/dist/src/cli.js'
            script.parent.mkdir(parents=True)
            script.write_text('read done\n')
            with subprocess.Popen(['node', str(script)], executable='/bin/sh', stdin=subprocess.PIPE) as child:
                pid_file = home / 'sim/server.pid'
                pid_file.write_text(str(child.pid))
                kill = os.kill

                def kill_and_reap(pid, signum):
                    kill(pid, signum)
                    if signum == form.signal.SIGTERM:
                        child.wait(timeout=5)

                with mock.patch.dict(os.environ, LC_ALL='C', FORM_TRY_HOME=str(home)), \
                        mock.patch.object(form, 'HOME', home), mock.patch.object(os, 'kill', kill_and_reap):
                    form.stop_server('sim')

                self.assertEqual(child.poll(), -form.signal.SIGTERM)
                self.assertFalse(pid_file.exists())

    def test_start_preserves_the_home_alias_and_stop_accepts_either_path(self):
        alias = form.HOME
        node = self.root / 'node tools/bin/node'
        with mock.patch.object(form, 'launcher', wraps=form.launcher) as launcher, \
                mock.patch.object(form.shutil, 'which', return_value=str(node)), \
                mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]):
            form.start_server('sim')

        pid = self.home / 'server.pid'
        runtime = pid.readlink().parent
        runtime_alias = alias / 'sim/api-releases' / runtime.name
        launched = launcher.call_args.args[1]
        self.assertEqual(launched, [str(node), runtime_alias / 'dist/src/cli.js'])
        self.assertEqual(launcher.call_args.args[3], runtime_alias)
        command = ' '.join(map(str, launched))
        self.assertIn(str(alias / 'sim/api'), command)
        running = subprocess.CompletedProcess(['ps'], 0, stdout=command)

        for configured in (alias, alias.resolve()):
            with self.subTest(configured=configured):
                (runtime / 'server.pid').write_text('123\n')
                if not pid.is_symlink():
                    pid.symlink_to(runtime / 'server.pid')
                with mock.patch.object(form, 'HOME', configured), \
                        mock.patch.object(form.subprocess, 'run', return_value=running), \
                        mock.patch.object(form.os, 'kill', side_effect=[None, ProcessLookupError]) as kill:
                    form.stop_server('sim')

                self.assertEqual(kill.call_args_list, [mock.call(123, form.signal.SIGTERM), mock.call(123, 0)])
                self.assertFalse(os.path.lexists(pid))
                self.assertFalse((runtime / 'server.pid').exists())

    def test_launcher_command_matches_its_exact_release_for_stop_only(self):
        runtime = self.home / 'api-releases/current'
        runtime.mkdir(parents=True)
        alias = self.root / 'release alias'
        alias.symlink_to(runtime, target_is_directory=True)
        launcher_entry = 'Form test server.app/Contents/MacOS/server'
        script = alias / launcher_entry
        for command in (str(script), f'sh {script}', f'/bin/sh {script}'):
            with self.subTest(command=command):
                self.assertTrue(form.command_matches_server(command, self.home, allow_launcher=True))
                self.assertTrue(form.command_matches_server(command, self.home, runtime=runtime, allow_launcher=True))
                self.assertFalse(form.command_matches_server(command, self.home, runtime=runtime))
                self.assertFalse(form.command_matches_server(command, self.home, runtime=runtime.with_name('other'),
                                                             allow_launcher=True))

        outside = runtime.with_name('outside alias')
        outside.symlink_to(self.root, target_is_directory=True)
        for directory in (self.home / 'api', runtime / 'nested', outside):
            with self.subTest(directory=directory):
                self.assertFalse(form.command_matches_server(f'/bin/sh {directory / launcher_entry}', self.home,
                                                             allow_launcher=True))

    def test_stop_retries_failed_releases_with_or_without_an_active_pid(self):
        releases = self.home / 'api-releases'
        installed = releases / 'installed'
        installed.mkdir(parents=True)
        (installed / form.RELEASE_MARKER).touch()
        active_pid = self.home / 'server.pid'
        outside = self.root / 'outside-release'
        outside.mkdir()
        (outside / form.LAUNCH_MARKER).touch()
        outside_pid_data = outside / 'other.txt'
        outside_pid_data.write_text('not-a-pid\n')
        (releases / 'linked').symlink_to(outside, target_is_directory=True)

        def inspect(command, **_):
            runtime = {'123': installed, '456': failed}[command[-1]]
            self.assertFalse((runtime / form.LAUNCH_MARKER).exists())
            return subprocess.CompletedProcess(command, 0, stdout=f'node {runtime}/dist/src/cli.js')

        for active in (False, True):
            with self.subTest(active=active):
                failed = releases / f'failed-{active}'
                failed.mkdir()
                (failed / form.RELEASE_MARKER).touch()
                (failed / 'server.pid').write_text('456\n')
                (failed / form.LAUNCH_MARKER).touch()
                (installed / form.LAUNCH_MARKER).touch()
                if active:
                    (installed / 'server.pid').write_text('123\n')
                    active_pid.symlink_to(installed / 'server.pid')
                dangling = releases / f'dangling-{active}'
                dangling.mkdir()
                (dangling / form.RELEASE_MARKER).touch()
                (dangling / 'server.pid').symlink_to('missing.pid')
                redirected = releases / f'redirected-{active}'
                redirected.mkdir()
                (redirected / form.RELEASE_MARKER).touch()
                redirected_pid = redirected / 'server.pid'
                redirected_pid.symlink_to(outside_pid_data)

                pids = (123, 456) if active else (456,)
                with mock.patch.object(form.subprocess, 'run', side_effect=inspect), \
                        mock.patch.object(form.os, 'kill', side_effect=[None, ProcessLookupError] * len(pids)) as kill:
                    form.stop_server('sim')

                expected_calls = [mock.call(pid, sig) for pid in pids for sig in (form.signal.SIGTERM, 0)]
                self.assertEqual(kill.call_args_list, expected_calls)
                self.assertFalse(os.path.lexists(active_pid))
                self.assertTrue(failed.is_dir())
                self.assertFalse(os.path.lexists(failed / 'server.pid'))
                self.assertFalse((failed / form.LAUNCH_MARKER).exists())
                self.assertTrue(dangling.is_dir())
                self.assertFalse(os.path.lexists(dangling / 'server.pid'))
                self.assertFalse(os.path.lexists(redirected_pid))
                self.assertEqual(outside_pid_data.read_text(), 'not-a-pid\n')
                self.assertTrue(installed.is_dir())
                self.assertFalse((installed / 'server.pid').exists())
                self.assertFalse((installed / form.LAUNCH_MARKER).exists())
                self.assertTrue((outside / form.LAUNCH_MARKER).exists())
                self.assertTrue((releases / 'linked').is_symlink())

    def test_the_server_is_opened_as_an_app_with_only_its_own_settings(self):
        node = self.root / 'node'
        node.write_text('#!/bin/sh\necho "pid=$$"\necho "cli=$1"\n/usr/bin/env\n')
        node.chmod(0o700)
        with mock.patch.object(form.shutil, 'which', return_value=str(node)), \
                mock.patch.object(form, 'health', side_effect=[None, {'release': self.sha}]):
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
        self.assertEqual(env['cli'], str(app.parent / 'dist/src/cli.js'))
        self.assertEqual(env['FORM_DATABASE_PATH'], str(self.home / 'data/made-up.sqlite'))
        self.assertNotIn('FORM_PHONE', env)
        self.assertNotIn('T3CODE_CLAUDE_CLI', env)
        self.assertEqual(env['FORM_HOST'], '127.0.0.1')
        self.assertEqual(json.loads(env['FORM_REGISTRATION'])['emails'], form.EMAILS)
        self.assertTrue(all(email.endswith('@synthetic.invalid') for email in form.EMAILS))

    def test_another_program_on_the_port_is_left_alone(self):
        previous = self.previous_install()
        retained = self.home / 'api-releases/previous'
        retained.mkdir(parents=True)
        with mock.patch.object(form, 'health', return_value={'release': 'other'}), \
                self.assertRaisesRegex(SystemExit, 'Another program'):
            form.start_server('sim')
        self.assertNotIn('open', [call.args[0][0] for call in self.run.call_args_list])
        self.assertEqual(previous.read_text(), 'previous install\n')
        self.assertTrue(retained.is_dir())
        self.assert_build_cleaned()

    def test_matching_health_without_listener_ownership_is_not_ready(self):
        previous = self.previous_install()
        self.owns_listener.return_value = False
        with mock.patch.object(form, 'health', side_effect=[None] + [{'release': self.sha}] * 60), \
                mock.patch.object(form.time, 'sleep'), self.assertRaisesRegex(SystemExit, 'did not start'):
            form.start_server('sim')

        runtime = self.run.call_args.args[0][-1].parent
        self.assertEqual(self.owns_listener.call_args_list, [mock.call(runtime, 'sim')] * 60)
        self.assertFalse((self.home / 'api').is_symlink())
        self.assertEqual(previous.read_text(), 'previous install\n')
        self.assertEqual(list((self.home / 'api-releases').iterdir()), [])
        self.assertFalse((self.home / 'server.pid').is_symlink())
        self.assert_build_cleaned()

    def test_failed_ps_does_not_clear_a_live_pid(self):
        self.home.mkdir()
        pid = self.home / 'server.pid'
        pid.write_text('123\n')
        for returncode, stdout in ((1, ''), (0, ' \n')):
            with self.subTest(returncode=returncode):
                failed = subprocess.CompletedProcess(['ps'], returncode, stdout=stdout)
                with mock.patch.object(form.subprocess, 'run', return_value=failed), \
                        mock.patch.object(form.os, 'kill') as kill, \
                        self.assertRaisesRegex(SystemExit, 'Could not inspect test server 123'):
                    form.stop_server('sim')

                kill.assert_called_once_with(123, 0)
                self.assertEqual(pid.read_text(), '123\n')

    def test_successful_ps_discards_a_recycled_pid_without_signaling_it(self):
        pid = self.home / 'server.pid'
        release = self.home / 'api-releases/current'
        release.mkdir(parents=True)
        (release / form.RELEASE_MARKER).touch()
        release_pid = release / 'server.pid'
        script = release / 'dist/src/cli.js'
        launcher = release / 'Form test server.app/Contents/MacOS/server'
        commands = ('/bin/sleep 60', f'tail -f {release}/server.log', f'/usr/bin/tail -f {script}',
                    f'cat {self.home}/api/dist/src/cli.js', f'/bin/cat /opt/homebrew/bin/node {script}',
                    f'/bin/cat relative/bin/node {script}',
                    f'/opt/homebrew/bin/node --inspect {script}',
                    f'/opt/homebrew/bin/node {script} extra',
                    f'/opt/homebrew/bin/node {release}/nested/dist/src/cli.js',
                    f'/usr/bin/tail -f {launcher}', f'cat {launcher}', f'/bin/cat {launcher}',
                    f'/bin/sh -c {launcher}', f'/bin/sh {launcher} extra',
                    f'/usr/bin/env -i HOME={self.root} node {script}',
                    f'/usr/bin/env -i OTHER_FORM_RELEASE_ID={self.sha} node {script}',
                    f'/usr/bin/env -ix FORM_RELEASE_ID={self.sha} node {script}',
                    f'/usr/bin/env -i FORM_RELEASE_ID={self.sha} /usr/bin/tail -f {script}',
                    f'/usr/bin/env -i FORM_RELEASE_ID={self.sha} tail -f /opt/homebrew/bin/node {script}',
                    f'/usr/bin/env -i PATH=/usr/bin tail -f FORM_RELEASE_ID={self.sha} node {script}',
                    f'/usr/bin/env -i FORM_RELEASE_ID={self.sha} node {self.home}/api/dist/src/cli.js')
        for command in commands:
            with self.subTest(command=command):
                release_pid.write_text('123\n')
                pid.symlink_to(release_pid)
                unrelated = subprocess.CompletedProcess(['ps'], 0, stdout=command)
                with mock.patch.object(form.subprocess, 'run', return_value=unrelated), \
                        mock.patch.object(form.os, 'kill', side_effect=ProcessLookupError) as kill:
                    form.stop_server('sim')

                kill.assert_not_called()
                self.assertFalse(os.path.lexists(pid))
                self.assertFalse(release_pid.exists())

    def test_failed_ps_clears_the_pid_only_after_confirming_exit(self):
        self.home.mkdir()
        pid = self.home / 'server.pid'
        pid.write_text('123\n')
        failed = subprocess.CompletedProcess(['ps'], 1, stdout='')
        with mock.patch.object(form.subprocess, 'run', return_value=failed), \
                mock.patch.object(form.os, 'kill', side_effect=ProcessLookupError) as kill:
            form.stop_server('sim')

        kill.assert_called_once_with(123, 0)
        self.assertFalse(pid.exists())

    def test_unconfirmed_exit_keeps_the_pid(self):
        self.previous_install()
        pid = self.home / 'server.pid'
        pid.write_text('123\n')
        running = subprocess.CompletedProcess(['ps'], 0, stdout=f'node {self.home}/api/dist/src/cli.js')
        for probe in (None, PermissionError):
            with self.subTest(probe=probe), mock.patch.object(form.subprocess, 'run', return_value=running), \
                    mock.patch.object(form.os, 'kill', side_effect=[None, probe]) as kill, \
                    mock.patch.object(form.time, 'monotonic', side_effect=[0, 10]), \
                    self.assertRaisesRegex(SystemExit, 'Test server 123 did not stop'):
                form.stop_server('sim')

            self.assertEqual(kill.call_args_list, [mock.call(123, form.signal.SIGTERM), mock.call(123, 0)])
            self.assertEqual(pid.read_text(), '123\n')

    def test_native_archive_and_build_stamp_use_the_same_commit(self):
        gate = ['build-gate', 'run', '--label', 'Form sim', '--']

        def stop_before_compile(command, *, cwd, **kwargs):
            if command[:2] == ['git', 'archive']:
                self.fake_command(command, cwd=cwd, **kwargs)
            elif command[:2] == ['node', 'node_modules/expo/bin/cli']:
                (cwd / 'ios/Form.xcworkspace').mkdir(parents=True)
            elif command[:6] == [*gate, 'xcodebuild']:
                raise SystemExit('stop before compilation')

        self.run.side_effect = stop_before_compile
        with mock.patch.object(form.shutil, 'which', side_effect=lambda name: name), \
                self.assertRaisesRegex(SystemExit, 'stop before compilation'):
            form.native_build('sim', sdk='iphonesimulator', destination='simulator', env={}, settings=[])

        self.assertEqual(self.capture.call_args_list, [
            mock.call(['git', 'status', '--porcelain'], cwd=self.repo),
            mock.call(['git', 'rev-parse', '--verify', 'HEAD'], cwd=self.repo),
        ])
        archive, npm, prebuild, pods, xcodebuild = self.run.call_args_list
        self.assertEqual(archive.args[0][-2:], [self.sha, '--'])
        self.assertEqual(npm.args[0][:2], ['npm', 'ci'])
        self.assertEqual(npm.kwargs['env']['FORM_BUILD_SHA'], self.sha)
        self.assertEqual(prebuild.args[0][:2], ['node', 'node_modules/expo/bin/cli'])
        self.assertEqual(pods.args[0][:6], [*gate, 'pod'])
        for call in (archive, npm, prebuild, pods, xcodebuild):
            self.assertFalse(call.kwargs.get('isolate', False), call.args[0][:6])


if __name__ == '__main__':
    unittest.main()
