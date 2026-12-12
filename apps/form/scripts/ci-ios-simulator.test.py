"""Portable lifecycle checks; native compilation is qualified by the hosted job."""

import importlib.util
from contextlib import redirect_stdout
import io
import json
import os
import plistlib
from pathlib import Path
import signal
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('simulator_ci', Path(__file__).with_name('ci-ios-simulator.py'))
ci = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ci)


EXPECTED_ENTITLEMENTS = {'application-identifier': 'com.jonessystems.form.private',
                         'keychain-access-groups': ['com.jonessystems.form.private']}
APP_INFO = {'CFBundleIdentifier': 'com.jonessystems.form.private',
            'CFBundleExecutable': 'Form', 'CFBundleSupportedPlatforms': ['iPhoneSimulator']}


# Native encoder output from hosted run 39348122865, source ecd1206a66443549f767858f44405b8619cf16f4.
# SHA256: 0c9973f433b0fe892339ce464e83373309d8467e2b8385f620d4b0c5fc787737
NATIVE_DER = bytes.fromhex(
    '7079020101b07430370c166170706c69636174696f6e2d6964656e7469666965720c1d'
    '636f6d2e6a6f6e657373797374656d732e666f726d2e7072697661746530390c166b65'
    '79636861696e2d6163636573732d67726f757073301f0c1d636f6d2e6a6f6e657373'
    '797374656d732e666f726d2e70726976617465')


def fake_derq(command):
    if (len(command) != 9 or command[:5] != ['/usr/bin/derq', 'query', '-f', 'xml', '-i'] or
            command[6] != '-o' or command[8] != '--raw'):
        raise subprocess.CalledProcessError(65, command, stderr='InvalidArguments')
    source = Path(command[5]).read_bytes()
    if plistlib.loads(source) != EXPECTED_ENTITLEMENTS:
        raise ValueError('Unexpected encoder input')
    Path(command[7]).write_bytes(NATIVE_DER)


def macho_fixture(xml=None, der=None, *, slots=(0,), flags=0x20002, segment=b'__TEXT'):
    sections = [(b'__entitlements', xml), (b'__ents_der', der)]
    sections = [(name, data) for name, data in sections if data is not None]
    segment_size = 72 + 80 * len(sections)
    payload_offset = 32 + segment_size + 16
    payload = b''
    section_commands = b''
    for name, data in sections:
        section_commands += struct.pack('<16s16sQQIIIIIIII', name, segment, 0, len(data),
                                        payload_offset + len(payload), 0, 0, 0, 0, 0, 0, 0)
        payload += data
    blob_offset = 12 + 8 * len(slots)
    index, blobs = b'', b''
    for slot in slots:
        blob = struct.pack('>IIII', 0xfade0c02 if slot == 0 else 0xfade7171, 16, 0x20400, flags)
        index += struct.pack('>II', slot, blob_offset + len(blobs))
        blobs += blob
    signature = struct.pack('>III', 0xfade0cc0, blob_offset + len(blobs), len(slots)) + index + blobs
    header = struct.pack('<IIIIIIII', 0xfeedfacf, 0x100000c, 0, 2, 2, segment_size + 16, 0, 0)
    segment_command = struct.pack('<II16sQQQQIIII', 0x19, segment_size, segment, 0, 0, 0, 0,
                                  0, 0, len(sections), 0) + section_commands
    signature_command = struct.pack('<IIII', 0x1d, 16, payload_offset + len(payload), len(signature))
    return header + segment_command + signature_command + payload + signature


class LifecycleTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='form-ci-test-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.parent = Path(self.temp.name)

    def test_success_preserves_evidence_and_separate_invocation(self):
        first, second = {}, {}
        evidence = self.parent / 'retained.log'
        with ci.owned_scratch(self.parent, first) as a:
            with ci.owned_scratch(self.parent, second) as b:
                self.assertNotEqual(a, b)
                (b / 'owned').write_text('second')
                ci.run([sys.executable, '-c', 'print("proof")'], cwd=a,
                       env=os.environ.copy(), log=evidence)
            self.assertFalse(b.exists())
            self.assertTrue(a.exists())
        self.assertFalse(a.exists())
        self.assertIn('proof', evidence.read_text())

    def test_failure_status_and_log_survive_scratch_cleanup(self):
        manifest = {}
        log = self.parent / 'failed.log'
        with self.assertRaises(subprocess.CalledProcessError) as error:
            with ci.owned_scratch(self.parent, manifest) as scratch:
                ci.run([sys.executable, '-c', 'print("failure proof"); raise SystemExit(23)'],
                       cwd=scratch, env=os.environ.copy(), log=log)
        self.assertEqual(error.exception.returncode, 23)
        self.assertFalse(Path(manifest['scratch_root']).exists())
        self.assertIn('failure proof', log.read_text())

    def test_cleanup_failure_preserves_original_error(self):
        manifest = {}
        with patch.object(ci.subprocess, 'run', side_effect=OSError('rm unavailable')), \
             patch.object(ci.shutil, 'rmtree', side_effect=OSError('cleanup denied')):
            with self.assertRaisesRegex(ValueError, 'original'):
                with ci.owned_scratch(self.parent, manifest):
                    raise ValueError('original')
        self.assertEqual(manifest['cleanup_errors'], ['cleanup denied'])

    def test_cleanup_failure_fails_success(self):
        manifest = {}
        with patch.object(ci.subprocess, 'run', side_effect=OSError('rm unavailable')), \
             patch.object(ci.shutil, 'rmtree', side_effect=OSError('cleanup denied')):
            with self.assertRaisesRegex(OSError, 'cleanup denied'):
                with ci.owned_scratch(self.parent, manifest):
                    pass

    def test_diagnostics_retain_early_error_and_bounded_tail(self):
        log = self.parent / 'compiler.log'
        log.write_text('early error: compiler rejected source\n' +
                       ''.join('line-' + str(i) + ' ' + 'x' * 2000 + '\n' for i in range(300)))
        output = io.StringIO()
        with redirect_stdout(output):
            ci.print_failure_log(log)
        text = output.getvalue()
        self.assertIn('early error: compiler rejected source', text)
        self.assertIn('line-299 ', text)
        self.assertNotIn('line-100 ', text)
        self.assertLess(len(text), 82000)

    def test_signal_removes_only_owned_scratch_and_stops_child(self):
        program = '''
import importlib.util, os, pathlib, signal, sys
spec = importlib.util.spec_from_file_location('ci', sys.argv[1])
ci = importlib.util.module_from_spec(spec); spec.loader.exec_module(ci)
signal.signal(signal.SIGTERM, ci.interrupted)
parent = pathlib.Path(sys.argv[2])
with ci.owned_scratch(parent, {}) as scratch:
    (parent / 'root').write_text(str(scratch))
    child = "import os,pathlib,time; pathlib.Path(" + repr(str(parent / 'pid')) + ").write_text(str(os.getpid())); time.sleep(30)"
    ci.run([sys.executable, '-c', child], cwd=scratch, env=os.environ.copy(), log=parent / 'signal.log')
'''
        process = subprocess.Popen([sys.executable, '-c', program, str(Path(ci.__file__).resolve()), str(self.parent)])
        self.addCleanup(lambda: process.kill() if process.poll() is None else None)
        import time
        deadline = time.monotonic() + 5
        while not (self.parent / 'pid').exists() and time.monotonic() < deadline:
            time.sleep(0.02)
        self.assertTrue((self.parent / 'pid').exists())
        pid = int((self.parent / 'pid').read_text())
        process.send_signal(signal.SIGTERM)
        self.assertEqual(process.wait(timeout=15), 143)
        self.assertFalse(Path((self.parent / 'root').read_text()).exists())
        with self.assertRaises(ProcessLookupError):
            os.kill(pid, 0)
        self.assertTrue((self.parent / 'signal.log').exists())

    def test_diagnostic_nonzero_status_does_not_raise(self):
        manifest = {}
        with redirect_stdout(io.StringIO()):
            status = ci.diagnostic([sys.executable, '-c', 'print("probe failed"); raise SystemExit(7)'],
                                   cwd=self.parent, env=os.environ.copy(), output=self.parent,
                                   manifest=manifest, name='probe')
        self.assertEqual(status, 7)
        self.assertEqual(manifest['launch_diagnostics']['probe']['returncode'], 7)
        self.assertIn('probe failed', (self.parent / 'probe.log').read_text())

    def test_timeout_terminates_child_and_records_unknown_probe(self):
        pidfile = self.parent / 'timeout-pid'
        command = [sys.executable, '-c',
                   'import os,pathlib,time; pathlib.Path(' + repr(str(pidfile)) +
                   ').write_text(str(os.getpid())); time.sleep(30)']
        with self.assertRaises(subprocess.TimeoutExpired):
            ci.run(command, cwd=self.parent, env=os.environ.copy(),
                   log=self.parent / 'timeout.log', timeout=0.5)
        with self.assertRaises(ProcessLookupError):
            os.kill(int(pidfile.read_text()), 0)
        manifest = {}
        with patch.object(ci, 'run', side_effect=subprocess.TimeoutExpired(command, 30)):
            self.assertIsNone(ci.diagnostic(command, cwd=self.parent, env={}, output=self.parent,
                                            manifest=manifest, name='unavailable'))
        self.assertIn('error', manifest['launch_diagnostics']['unavailable'])

    def test_crash_identity_freshness_and_bounded_summary(self):
        bundle = 'com.jonessystems.form.private'
        report = {'pid': 123, 'exception': {'type': 'EXC_CRASH'},
                  'termination': {'namespace': 'SIGNAL'}, 'faultingThread': 0,
                  'threads': [{'frames': [{'symbol': 'fatal', 'imageIndex': 0}] * 20}],
                  'usedImages': [{'name': 'Form'}]}
        content = json.dumps({'bundleID': bundle}) + '\n' + json.dumps(report)
        self.assertIsNotNone(ci.matching_crash_report(content, bundle, '123'))
        self.assertIsNone(ci.matching_crash_report(content, bundle, '124'))
        self.assertIsNone(ci.matching_crash_report(content, 'other.app', '123'))
        summary = ci.crash_summary(report)
        self.assertEqual(len(summary['faulting_frames']), 15)
        self.assertEqual(summary['faulting_frames'][0]['image'], 'Form')
        reports = self.parent / 'reports'
        reports.mkdir()
        (reports / 'Form-current.ips').write_text(content)
        (reports / 'Form-other.ips').write_text(content.replace('123', '124'))
        (reports / 'Form-partial.ips').write_text('{')
        stale = reports / 'Form-stale.ips'
        stale.write_text(content)
        os.utime(stale, (1, 1))
        (reports / 'Form-link.ips').symlink_to(reports / 'Form-current.ips')
        manifest = {}
        printed = io.StringIO()
        with redirect_stdout(printed):
            ci.collect_crashes(reports, since=2, bundle_id=bundle, pid='123',
                               output=self.parent, manifest=manifest)
        self.assertEqual(manifest['matching_crash_reports'], ['Form-current.ips'])
        self.assertEqual((self.parent / 'crash-Form-current.ips').read_text(), content)
        self.assertFalse((self.parent / 'crash-Form-other.ips').exists())
        self.assertIn('EXC_CRASH', printed.getvalue())
        self.assertIn('SIGNAL', printed.getvalue())

    def test_screenshot_and_diagnostics_do_not_turn_dead_process_into_pass(self):
        calls = []
        def probe(command, *, name, **kwargs):
            calls.append(name)
            if name == 'screenshot':
                Path(command[-1]).write_bytes(b'\x89PNG\r\n\x1a\nimage fixture')
                return 0
            if name == 'processes':
                (self.parent / 'processes.log').write_text('-\t-6\tUIKitApplication:com.jonessystems.form.private\n')
                return 0
            return 1
        manifest = {}
        with patch.object(ci, 'diagnostic', side_effect=probe), patch.object(ci, 'collect_crashes') as crashes:
            with redirect_stdout(io.StringIO()), self.assertRaisesRegex(RuntimeError, 'process.*unverified'):
                ci.check_launch(device='own-device', bundle_id='com.jonessystems.form.private', pid='123',
                                launch_epoch=1, built=self.parent / 'Form.app', cwd=self.parent,
                                env={}, output=self.parent, manifest=manifest)
        self.assertEqual(calls[0], 'screenshot')
        self.assertIn('screenshot_sha256', manifest)
        self.assertIn('app-startup', calls)
        self.assertIn('app-signature', calls)
        self.assertEqual(crashes.call_count, 1)
        self.assertNotEqual(manifest.get('status'), 'passed')

    def test_live_exact_process_and_png_survive_unavailable_launchctl(self):
        def probe(command, *, name, **kwargs):
            if name == 'screenshot':
                Path(command[-1]).write_bytes(b'\x89PNG\r\n\x1a\nimage fixture')
                return 0
            if name == 'app-process':
                (self.parent / 'app-process.log').write_text(
                    '123 Ss 01:29 /runner/Library/Developer/CoreSimulator/Devices/own-device/'
                    'data/Containers/Bundle/Application/install-id/Form.app/Form\n')
                return 0
            return None
        manifest = {}
        with patch.object(ci, 'diagnostic', side_effect=probe), patch.object(ci, 'collect_crashes'):
            ci.check_launch(device='own-device', bundle_id='com.jonessystems.form.private', pid='123',
                            launch_epoch=1, built=self.parent / 'Form.app', cwd=self.parent,
                            env={}, output=self.parent, manifest=manifest)
        self.assertEqual(manifest['app_process']['state'], 'alive')
        self.assertIn('screenshot_sha256', manifest)

    def test_launchctl_row_cannot_replace_unverified_process_identity(self):
        def probe(command, *, name, **kwargs):
            if name == 'screenshot':
                Path(command[-1]).write_bytes(b'\x89PNG\r\n\x1a\nimage fixture')
                return 0
            if name == 'processes':
                (self.parent / 'processes.log').write_text(
                    '123 0 UIKitApplication:com.jonessystems.form.private\n')
                return 0
            if name == 'app-process':
                (self.parent / 'app-process.log').write_text('malformed process evidence\n')
                return 0
            return None
        with patch.object(ci, 'diagnostic', side_effect=probe), patch.object(ci, 'collect_crashes'):
            with self.assertRaisesRegex(RuntimeError, 'process.*unverified'):
                ci.check_launch(device='own-device', bundle_id='com.jonessystems.form.private', pid='123',
                                launch_epoch=1, built=self.parent / 'Form.app', cwd=self.parent,
                                env={}, output=self.parent, manifest={})

    def test_process_evidence_requires_same_pid_device_executable_and_survival(self):
        command = '/runner/Devices/own-device/data/Containers/Bundle/Application/id/Form.app/Form'
        def state(row, returncode=0):
            return ci.app_process_evidence(row, returncode=returncode, device='own-device',
                                           pid='123', built=self.parent / 'Form.app')['state']
        self.assertEqual(state('123 Ss 00:15 ' + command), 'alive')
        self.assertEqual(state('123 Ss 1-02:03:04 ' + command), 'alive')
        self.assertEqual(state('123 Z 00:15 ' + command), 'dead')
        for row, status in [('', 0), ('malformed', 0),
                            ('123 Ss 00:14 ' + command, 0),
                            ('124 Ss 00:15 ' + command, 0),
                            ('123 Ss 00:15 ' + command.replace('own-device', 'other-device'), 0),
                            ('123 Ss 00:15 ' + command.replace('Form.app/Form', 'Other.app/Other'), 0),
                            ('123 Ss invalid ' + command, 0),
                            ('123 Ss 00:15 ' + command, None)]:
            with self.subTest(row=row, status=status):
                self.assertEqual(state(row, status), 'unknown')

    def test_screenshot_timeout_then_valid_second_capture(self):
        def probe(command, *, name, timeout, **kwargs):
            self.assertEqual(timeout, 60)
            path = Path(command[-1])
            if name == 'screenshot':
                path.write_bytes(b'partial')
                return None
            path.write_bytes(b'\x89PNG\r\n\x1a\nsecond image fixture')
            return 0
        manifest = {}
        with patch.object(ci, 'diagnostic', side_effect=probe) as calls, patch.object(ci.time, 'sleep') as sleep:
            ci.launch_screenshot(device='own-device', cwd=self.parent, env={},
                                 output=self.parent, manifest=manifest)
        self.assertEqual(calls.call_count, 2)
        sleep.assert_called_once_with(5)
        self.assertEqual((self.parent / 'launch-attempt-1.png').read_bytes(), b'partial')
        self.assertEqual(manifest['screenshot_sha256'], ci.sha256(self.parent / 'launch.png'))
        self.assertEqual([x['valid_png'] for x in manifest['screenshot_attempts']], [False, True])

    def test_screenshot_exhaustion_fails_even_when_exact_process_survives(self):
        def probe(command, *, name, **kwargs):
            if name.startswith('screenshot'):
                Path(command[-1]).write_bytes(b'')
                return 0
            if name == 'app-process':
                (self.parent / 'app-process.log').write_text(
                    '123 Ss 01:29 /runner/Devices/own-device/'
                    'data/Containers/Bundle/Application/id/Form.app/Form\n')
                return 0
            return None
        manifest = {}
        with patch.object(ci, 'diagnostic', side_effect=probe), patch.object(ci.time, 'sleep'), \
                patch.object(ci, 'collect_crashes'):
            with self.assertRaisesRegex(RuntimeError, 'screenshot capture failed'):
                ci.check_launch(device='own-device', bundle_id='com.jonessystems.form.private', pid='123',
                                launch_epoch=1, built=self.parent / 'Form.app', cwd=self.parent,
                                env={}, output=self.parent, manifest=manifest)
        self.assertEqual(manifest['app_process']['state'], 'alive')
        self.assertEqual(len(manifest['screenshot_attempts']), 2)
        self.assertNotIn('screenshot_sha256', manifest)


    def test_launch_default_and_e2e_each_build_once_with_distinct_api_and_archive(self):
        from types import SimpleNamespace
        import tarfile
        for mode, verify_failure in [('launch', False), ('e2e', False), ('e2e', True)]:
            with self.subTest(mode=mode, verify_failure=verify_failure):
                case = mode + ('-verify-failure' if verify_failure else '')
                source = self.parent / (case + '-source')
                app = source / 'apps/form'
                (app / 'ios').mkdir(parents=True)
                (app / 'package-lock.json').write_text('{}')
                (app / 'package.json').write_text('{}')
                (app / 'ios/Podfile.lock').write_text('locked')
                (source / 'services/api').mkdir(parents=True)
                (source / 'services/api/package-lock.json').write_text('{}')
                (app / 'e2e').mkdir()
                (app / 'e2e/journeys.json').write_text((Path(__file__).parents[1] / 'e2e/journeys.json').read_text())
                output = self.parent / (case + '-evidence')
                args = SimpleNamespace(source=str(source), output=str(output),
                                       scratch_parent=str(self.parent), sha='a' * 40)
                if mode == 'e2e':
                    args.mode = mode
                calls, inputs = [], {}
                def capture(command, **kwargs):
                    if command[:2] == ['git', 'rev-parse']: return args.sha
                    if command[:2] == ['git', 'status']: return ''
                    if command == ['uname', '-m']: return 'arm64'
                    if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
                    if command[:3] == ['xcrun', 'simctl', 'create']: return 'owned-device'
                    if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
                    if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice'
                    return 'version'
                def native(command, **kwargs):
                    if command[:2] == ['git', 'archive']:
                        with tarfile.open(command[4], 'w') as archive:
                            archive.add(source / 'apps', arcname='apps')
                            archive.add(source / 'services', arcname='services')
                    calls.append(command)
                    if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                        return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {'iOS': []}}), '')
                    return subprocess.CompletedProcess(command, 0, '', '')
                def run(command, *, cwd, env, log, **kwargs):
                    self.assertEqual(env['EXPO_PUBLIC_FORM_API_URL'],
                                     'http://127.0.0.1:47621' if mode == 'e2e' else 'http://127.0.0.1:9')
                    calls.append(command)
                    if command[0] == '/usr/bin/derq':
                        fake_derq(command)
                    if command[:2] == ['node', '-e']:
                        flags = json.loads(command[-1])
                        self.assertEqual(flags[:7], ['-Xlinker', '-sectcreate', '-Xlinker', '__TEXT',
                                                      '-Xlinker', '__entitlements', '-Xlinker'])
                        self.assertEqual(flags[8:15], ['-Xlinker', '-sectcreate', '-Xlinker', '__TEXT',
                                                       '-Xlinker', '__ents_der', '-Xlinker'])
                        inputs['xml'] = Path(flags[7]).read_bytes()
                        inputs['der'] = Path(flags[15]).read_bytes()
                        self.assertEqual(plistlib.loads(inputs['xml']), EXPECTED_ENTITLEMENTS)
                        self.assertEqual(inputs['der'], NATIVE_DER)
                    if command[0] == 'xcodebuild':
                        if mode == 'e2e':
                            self.assertTrue(inputs, 'E2E XML and DER inputs must be configured before linking')
                        else:
                            self.assertFalse(inputs)
                        self.assertIn('CODE_SIGNING_ALLOWED=NO', command)
                        self.assertFalse(any(c.startswith('OTHER_LDFLAGS=') for c in command))
                        built = Path(command[command.index('-derivedDataPath') + 1]) / 'Build/Products/Release-iphonesimulator/Form.app'
                        built.mkdir(parents=True)
                        (built / 'main.jsbundle').write_text('bundle')
                        binary = macho_fixture(inputs.get('xml'), inputs.get('der'))
                        (built / 'Form').write_bytes(binary)
                        inputs['executable'] = binary
                        (built / 'Info.plist').write_bytes(plistlib.dumps(APP_INFO))
                    if command[0] == 'codesign':
                        if '--verify' in command:
                            if '--ignore-resources' not in command and Path(command[-1]).parent.suffix == '.app':
                                raise subprocess.CalledProcessError(1, command, stderr='code has no resources but signature indicates they must be present')
                            for name, expected in [('diagnostic-Form-executable.bin', inputs['executable']),
                                                   ('diagnostic-Form-Info.plist', plistlib.dumps(APP_INFO))]:
                                self.assertEqual((output / name).read_bytes(), expected)
                            if verify_failure:
                                raise subprocess.CalledProcessError(1, command, stderr='invalid executable signature')
                        self.assertNotIn('--force', command, 'Never replace the linker signature')
                        self.assertNotIn('--sign', command)
                        self.assertEqual(Path(command[-1]).read_bytes(), inputs['executable'])
                    if command[0] == 'ditto': Path(command[-1]).write_text('archive fixture')
                    log.write_text('fixture command completed')
                    return 0
                actual_hash = ci.sha256
                def digest(path):
                    if path.name == 'Form': calls.append(['hash-executable', path.read_bytes()])
                    if path.name == 'expo-template.tgz':
                        return '6b19d4235ab57c66fac699de7a2c57fe0ea277bf8a355ed45b2a37258bd93366'
                    return actual_hash(path)
                with patch.object(ci, 'capture', side_effect=capture), patch.object(ci, 'run', side_effect=run), \
                     patch.object(ci.subprocess, 'run', side_effect=native), patch.object(ci.sys, 'platform', 'darwin'), \
                     patch.object(ci.urllib.request, 'urlretrieve'), patch.object(ci, 'sha256', side_effect=digest), \
                     patch.object(ci.time, 'sleep'), patch.object(ci, 'check_launch') as launch, \
                     patch.object(ci, 'write_simulator_disabled_jobs') as write_disabled, \
                     patch.object(ci.e2e, 'execute') as journeys, redirect_stdout(io.StringIO()):
                    if verify_failure:
                        with self.assertRaises(subprocess.CalledProcessError) as error:
                            ci.build(args)
                        self.assertEqual(error.exception.returncode, 1)
                    else:
                        ci.build(args)
                manifest = json.loads((output / 'manifest.json').read_text())
                if verify_failure:
                    self.assertEqual(manifest['status'], 'failed')
                    self.assertFalse(manifest['signing_verified'])
                    self.assertEqual(manifest['signing'], 'linker-ad-hoc-simulator-unverified')
                    self.assertFalse(manifest['authenticated_acceptance'])
                    self.assertTrue(manifest['scratch_removed'])
                    self.assertNotIn('executable_sha256', manifest)
                    self.assertFalse(any(c[0] == 'ditto' or c[:3] == ['xcrun', 'simctl', 'install'] for c in calls))
                    journeys.assert_not_called()
                    for name in ('diagnostic-Form-executable.bin', 'diagnostic-Form-Info.plist'):
                        self.assertEqual(manifest['diagnostic_files_sha256'][name], actual_hash(output / name))
                        self.assertEqual(manifest['evidence_sha256'][name], actual_hash(output / name))
                    continue
                self.assertEqual(manifest['status'], 'passed')
                self.assertEqual(manifest['mode'], mode)
                signing = [c for c in calls if c[0] == 'codesign']
                if mode == 'e2e':
                    self.assertEqual(sum(c[0] == '/usr/bin/derq' for c in calls), 1)
                    self.assertEqual(len(signing), 2)
                    self.assertEqual(signing[0][1:3], ['--verify', '--strict'])
                    self.assertEqual(signing[1][1], '--display')
                    hash_index = next(i for i, c in enumerate(calls) if c[0] == 'hash-executable')
                    zip_index = next(i for i, c in enumerate(calls) if c[0] == 'ditto')
                    install_index = next(i for i, c in enumerate(calls) if c[:3] == ['xcrun', 'simctl', 'install'])
                    self.assertLess(calls.index(signing[-1]), hash_index)
                    self.assertLess(hash_index, zip_index)
                    self.assertLess(zip_index, install_index)
                    self.assertEqual(calls[hash_index][1], inputs['executable'])
                    self.assertEqual(manifest['signing'], 'linker-ad-hoc-simulator')
                    self.assertTrue(manifest['signing_verified'])
                    self.assertEqual(manifest['simulator_entitlements'], EXPECTED_ENTITLEMENTS)
                    self.assertEqual(manifest['host_signature_slots'], [0])
                    self.assertEqual(manifest['host_signature_flags'], '0x20002')
                    for name in ('simulator-entitlements-embedded.plist', 'simulator-entitlements-embedded.der',
                                 'simulator-entitlements-input.der', 'simulator-entitlements-input.plist'):
                        self.assertIn(name, manifest['evidence_sha256'])
                else:
                    self.assertEqual(signing, [])
                    self.assertEqual(manifest['signing'], 'disabled')
                self.assertTrue(manifest['scratch_removed'])
                self.assertEqual(manifest['authenticated_acceptance'], mode == 'e2e')
                archive = 'Form-e2e-simulator-arm64.zip' if mode == 'e2e' else 'Form-simulator-arm64.zip'
                self.assertTrue((output / archive).is_file())
                self.assertEqual(sum(c[0] == 'xcodebuild' for c in calls), 1)
                self.assertEqual(sum(c[:3] == ['xcrun', 'simctl', 'install'] for c in calls), 1)
                self.assertEqual(sum(c[:2] == ['npm', 'ci'] for c in calls), 2 if mode == 'e2e' else 1)
                self.assertEqual(launch.call_count, int(mode == 'launch'))
                self.assertEqual(journeys.call_count, int(mode == 'e2e'))
                write_disabled.assert_called_once_with('owned-device')
                simctl_cleanup = [c for c in calls if c[:2] == ['xcrun', 'simctl']][-3:]
                self.assertEqual(simctl_cleanup, [['xcrun', 'simctl', 'shutdown', 'owned-device'],
                                                  ['xcrun', 'simctl', 'delete', 'owned-device'],
                                                  ['xcrun', 'simctl', 'list', 'devices', '-j']])
                self.assertTrue(any(c[:3] == ['rm', '-rf', '--'] for c in calls))
                self.assertTrue(manifest['simulator_removed'])
                self.assertNotIn('cleanup_errors', manifest)


    def test_e2e_readback_rejects_missing_malformed_mismatched_sections_and_signature(self):
        xml = plistlib.dumps(EXPECTED_ENTITLEMENTS)
        der = NATIVE_DER
        other = plistlib.dumps(dict(EXPECTED_ENTITLEMENTS, **{'application-identifier': 'other.app'}))
        extra = plistlib.dumps(dict(EXPECTED_ENTITLEMENTS, **{'keychain-access-groups': ['other.app']}))
        cases = [
            ('missing-xml', macho_fixture(None, der)),
            ('missing-der', macho_fixture(xml, None)),
            ('empty-xml', macho_fixture(b'', der)),
            ('empty-der', macho_fixture(xml, b'')),
            ('malformed-xml', macho_fixture(b'not XML', der)),
            ('malformed-der', macho_fixture(xml, b'not DER')),
            ('wrong-xml-app', macho_fixture(other, der)),
            ('wrong-xml-group', macho_fixture(extra, der)),
            ('wrong-der-app', macho_fixture(xml, NATIVE_DER.replace(b'private', b'foreign', 1))),
            ('wrong-der-group', macho_fixture(xml, NATIVE_DER[:-1] + b'x')),
            ('extra-entitlement', macho_fixture(plistlib.dumps(dict(EXPECTED_ENTITLEMENTS, extra=True)), der)),
            ('signature-xml-entitlements', macho_fixture(xml, der, slots=(0, 5))),
            ('signature-der-entitlements', macho_fixture(xml, der, slots=(0, 7))),
            ('signature-not-linker', macho_fixture(xml, der, flags=2)),
            ('signature-not-adhoc', macho_fixture(xml, der, flags=0x20000)),
            ('wrong-segment', macho_fixture(xml, der, segment=b'__DATA')),
            ('truncated', macho_fixture(xml, der)[:-1]),
        ]
        built = self.parent / 'Form.app'
        built.mkdir()
        (built / 'Info.plist').write_bytes(plistlib.dumps(APP_INFO))
        for name, data in cases:
            with self.subTest(name=name):
                (built / 'Form').write_bytes(data)
                manifest = {}
                with patch.object(ci, 'run') as run:
                    with self.assertRaises((RuntimeError, ValueError)):
                        ci.verify_e2e_simulator(built, expected_der=NATIVE_DER, cwd=self.parent,
                                                env={}, output=self.parent, manifest=manifest)
                run.assert_not_called()
                self.assertFalse(manifest['signing_verified'])
                self.assertEqual((built / 'Form').read_bytes(), data)

    def test_macho_reader_rejects_invalid_ranges_headers_and_duplicate_evidence(self):
        xml = plistlib.dumps(EXPECTED_ENTITLEMENTS)
        valid = macho_fixture(xml, NATIVE_DER)
        mutations = [(0, 0), (4, 7), (12, 6), (16, 0), (20, 0xffffffff),
                     (36, 7), (96, 0xffff), (152, 0xffffffff)]
        executable = self.parent / 'Form'
        for offset, value in mutations:
            with self.subTest(offset=offset):
                data = bytearray(valid)
                struct.pack_into('<I', data, offset, value)
                executable.write_bytes(data)
                with self.assertRaises(RuntimeError):
                    ci.simulator_macho_evidence(executable)
        duplicate = bytearray(valid)
        duplicate[184:200] = duplicate[104:120]
        for data in [duplicate, macho_fixture(xml, b'der', slots=(0, 0)),
                     macho_fixture(xml, b'der', slots=())]:
            executable.write_bytes(data)
            with self.assertRaises(RuntimeError):
                ci.simulator_macho_evidence(executable)

    def test_e2e_signature_command_failure_remains_unverified(self):
        built = self.parent / 'Form.app'
        built.mkdir()
        xml = plistlib.dumps(EXPECTED_ENTITLEMENTS)
        data = macho_fixture(xml, NATIVE_DER)
        (built / 'Form').write_bytes(data)
        (built / 'Info.plist').write_bytes(plistlib.dumps(APP_INFO))
        for failing in ('--verify', '--display'):
            with self.subTest(failing=failing):
                manifest = {}
                def run(command, **kwargs):
                    self.assertEqual(command[0], 'codesign')
                    if failing in command: raise subprocess.CalledProcessError(1, command)
                    return 0
                with patch.object(ci, 'run', side_effect=run), self.assertRaises(subprocess.CalledProcessError):
                    ci.verify_e2e_simulator(built, expected_der=NATIVE_DER, cwd=self.parent, env={}, output=self.parent, manifest=manifest)
                self.assertFalse(manifest['signing_verified'])
                self.assertEqual(manifest['signing'], 'linker-ad-hoc-simulator-unverified')
                self.assertEqual((built / 'Form').read_bytes(), data)
                self.assertEqual((self.parent / 'diagnostic-Form-executable.bin').read_bytes(), data)
                self.assertEqual((self.parent / 'diagnostic-Form-Info.plist').read_bytes(), (built / 'Info.plist').read_bytes())
                for name in ('diagnostic-Form-executable.bin', 'diagnostic-Form-Info.plist'):
                    self.assertEqual(manifest['diagnostic_files_sha256'][name], ci.sha256(self.parent / name))

    def test_e2e_diagnostic_copies_and_hashes_precede_signature_commands(self):
        built = self.parent / 'Form.app'
        built.mkdir()
        info = plistlib.dumps(APP_INFO)
        data = macho_fixture(plistlib.dumps(EXPECTED_ENTITLEMENTS), NATIVE_DER)
        (built / 'Form').write_bytes(data)
        (built / 'Info.plist').write_bytes(info)
        manifest = {}
        def run(command, **kwargs):
            self.assertFalse(manifest['signing_verified'])
            for name, original in [('diagnostic-Form-executable.bin', data),
                                   ('diagnostic-Form-Info.plist', info)]:
                path = self.parent / name
                self.assertEqual(path.read_bytes(), original)
                self.assertEqual(manifest['diagnostic_files_sha256'][name], ci.sha256(path))
            if '--verify' in command:
                self.assertEqual(command, ['codesign', '--verify', '--strict', '--ignore-resources', str(built / 'Form')])
            return 0
        with patch.object(ci, 'run', side_effect=run):
            ci.verify_e2e_simulator(built, expected_der=NATIVE_DER, cwd=self.parent,
                                    env={}, output=self.parent, manifest=manifest)
        self.assertTrue(manifest['signing_verified'])
        self.assertEqual((built / 'Form').read_bytes(), data)
        self.assertEqual((built / 'Info.plist').read_bytes(), info)

    def test_e2e_verification_rejects_other_app_or_device_before_commands(self):
        built = self.parent / 'Form.app'
        built.mkdir()
        for key, value in [('CFBundleIdentifier', 'other.app'), ('CFBundleExecutable', 'Other'),
                           ('CFBundleSupportedPlatforms', ['iPhoneOS'])]:
            with self.subTest(key=key):
                (built / 'Info.plist').write_bytes(plistlib.dumps(dict(APP_INFO, **{key: value})))
                with patch.object(ci, 'run') as run, self.assertRaisesRegex(RuntimeError, 'requires the Form simulator app'):
                    ci.verify_e2e_simulator(built, expected_der=NATIVE_DER, cwd=self.parent, env={}, output=self.parent, manifest={})
                run.assert_not_called()

    def test_e2e_der_generation_failure_cleans_scratch_before_linking(self):
        for failure in ('encode', 'missing', 'empty', 'oversized', 'changed-xml'):
            with self.subTest(failure=failure):
                manifest = {}
                def run(command, **kwargs):
                    self.assertEqual(command[0], '/usr/bin/derq')
                    if failure == 'encode':
                        raise subprocess.CalledProcessError(65, command)
                    if failure == 'missing':
                        return 0
                    fake_derq(command)
                    if failure in ('empty', 'oversized'):
                        Path(command[7]).write_bytes(b'' if failure == 'empty' else b'x' * 65537)
                    if failure == 'changed-xml':
                        Path(command[5]).write_bytes(plistlib.dumps({}))
                    return 0
                with patch.object(ci, 'run', side_effect=run):
                    with self.assertRaises((RuntimeError, subprocess.CalledProcessError)):
                        with ci.owned_scratch(self.parent, manifest) as scratch:
                            ci.prepare_e2e_entitlements(app=self.parent, scratch=scratch, env={},
                                                        output=self.parent, manifest=manifest)
                self.assertFalse(Path(manifest['scratch_root']).exists())

    def test_e2e_encoder_rejects_wrong_xml_before_native_command(self):
        wrong_xml = plistlib.dumps({'application-identifier': 'other.app'})
        with patch.object(ci.plistlib, 'dumps', return_value=wrong_xml), patch.object(ci, 'run') as run:
            with self.assertRaisesRegex(RuntimeError, 'XML encoder input mismatch'):
                ci.prepare_e2e_entitlements(app=self.parent, scratch=self.parent, env={},
                                            output=self.parent, manifest={})
        run.assert_not_called()

    def test_e2e_readback_rejects_invalid_or_altered_expected_der(self):
        built = self.parent / 'Form.app'
        built.mkdir()
        (built / 'Info.plist').write_bytes(plistlib.dumps(APP_INFO))
        (built / 'Form').write_bytes(macho_fixture(plistlib.dumps(EXPECTED_ENTITLEMENTS), NATIVE_DER))
        for expected in (None, b'', b'x' * 65537, NATIVE_DER[:-1] + b'x'):
            with self.subTest(expected_size=None if expected is None else len(expected)):
                manifest = {}
                with patch.object(ci, 'run') as run, self.assertRaises(RuntimeError):
                    ci.verify_e2e_simulator(built, expected_der=expected, cwd=self.parent,
                                            env={}, output=self.parent, manifest=manifest)
                run.assert_not_called()
                self.assertFalse(manifest['signing_verified'])

    def test_e2e_expected_der_is_retained_from_owned_encoder_invocation(self):
        built = self.parent / 'Form.app'
        built.mkdir()
        (built / 'Info.plist').write_bytes(plistlib.dumps(APP_INFO))
        (built / 'Form').write_bytes(macho_fixture(plistlib.dumps(EXPECTED_ENTITLEMENTS), NATIVE_DER))
        manifest = {}
        def run(command, **kwargs):
            if command[0] == '/usr/bin/derq': fake_derq(command)
            return 0
        with ci.owned_scratch(self.parent, manifest) as scratch, patch.object(ci, 'run', side_effect=run) as commands:
            expected = ci.prepare_e2e_entitlements(app=self.parent, scratch=scratch, env={},
                                                   output=self.parent, manifest=manifest)
            self.assertEqual(expected, NATIVE_DER)
            (scratch / 'e2e-simulator-entitlements.der').write_bytes(b'altered after encoding')
            ci.verify_e2e_simulator(built, expected_der=expected, cwd=self.parent,
                                    env={}, output=self.parent, manifest=manifest)
            self.assertEqual(sum(call.args[0][0] == '/usr/bin/derq' for call in commands.call_args_list), 1)
            self.assertTrue(manifest['simulator_der_matches_input'])
        self.assertFalse(scratch.exists())

    def test_link_settings_change_only_form_release_and_preserve_existing_flags(self):
        module = self.parent / 'node_modules/xcode'
        module.mkdir(parents=True)
        (module / 'index.js').write_text("""
const fs = require('fs');
exports.project = path => {
    let data;
    return {
        parseSync: () => { data = JSON.parse(fs.readFileSync(path)); },
        pbxNativeTargetSection: () => data.targets,
        pbxXCConfigurationList: () => data.lists,
        pbxXCBuildConfigurationSection: () => data.configurations,
        writeSync: () => JSON.stringify(data),
    };
};
""")
        project = self.parent / 'project.pbxproj'
        initial = {
            'targets': {'app': {'name': 'Form', 'productType': '"com.apple.product-type.application"',
                                'buildConfigurationList': 'form-list'},
                        'other': {'name': 'Other', 'productType': '"com.apple.product-type.application"',
                                  'buildConfigurationList': 'other-list'}},
            'lists': {'form-list': {'buildConfigurations': [{'value': 'release'}, {'value': 'debug'}]},
                      'other-list': {'buildConfigurations': [{'value': 'other-release'}]}},
            'configurations': {'release': {'name': 'Release', 'buildSettings': {'OTHER_LDFLAGS': ['"$(inherited)"', '-ObjC']}},
                               'debug': {'name': 'Debug', 'buildSettings': {'OTHER_LDFLAGS': '-ObjC'}},
                               'other-release': {'name': 'Release', 'buildSettings': {'OTHER_LDFLAGS': '-ObjC'}}}}
        flags = ['-Xlinker', '-sectcreate', '-Xlinker', '__TEXT', '-Xlinker', '__entitlements',
                 '-Xlinker', '/fixture/path with spaces/entitlements.plist']
        project.write_text(json.dumps(initial))
        result = subprocess.run(['node', '-e', ci.E2E_LINK_SCRIPT, str(project), json.dumps(flags)],
                                cwd=self.parent, capture_output=True, text=True, timeout=10)
        self.assertEqual(result.returncode, 0, result.stderr)
        actual = json.loads(project.read_text())
        initial['configurations']['release']['buildSettings']['OTHER_LDFLAGS'] += [json.dumps(flag) for flag in flags]
        self.assertEqual(actual, initial)
        initial['targets']['duplicate'] = initial['targets']['app']
        project.write_text(json.dumps(initial))
        result = subprocess.run(['node', '-e', ci.E2E_LINK_SCRIPT, str(project), json.dumps(flags)],
                                cwd=self.parent, capture_output=True, text=True, timeout=10)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(json.loads(project.read_text()), initial)


class SimulatorCleanupTests(unittest.TestCase):
    """Cleanup tolerates a slow CoreSimulator but never passes without proven removal."""

    def fake(self, outcomes, listings):
        calls, listings = [], list(listings)
        def run(command, **kwargs):
            calls.append((command, kwargs.get('timeout')))
            if command[2] == 'list':
                listed = listings.pop(0) if len(listings) > 1 else listings[0]
                if listed is None:
                    return subprocess.CompletedProcess(command, 1, '', 'CoreSimulator unavailable')
                devices = [{'udid': 'owned-device'}] if listed else [{'udid': 'other-device'}]
                return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {'iOS': devices}}), '')
            outcome = outcomes.get(command[2], 0)
            if outcome == 'timeout':
                raise subprocess.TimeoutExpired(command, kwargs['timeout'])
            return subprocess.CompletedProcess(command, outcome, '', command[2] + ' refused' if outcome else '')
        return calls, run

    def cleanup(self, outcomes, listings, *, cancelled=False):
        calls, run = self.fake(outcomes, listings)
        manifest = {}
        with patch.object(ci.subprocess, 'run', side_effect=run), patch.object(ci.time, 'sleep') as sleep:
            ci.cleanup_simulator('owned-device', manifest, cancelled=cancelled)
        return manifest, calls, sleep

    def test_prompt_cleanup_proves_removal(self):
        manifest, calls, _ = self.cleanup({}, [False])
        self.assertEqual([c[0][2] for c in calls], ['shutdown', 'delete', 'list'])
        self.assertEqual([c[1] for c in calls[:2]], [120, 120])
        self.assertTrue(manifest['simulator_removed'])
        self.assertNotIn('cleanup_errors', manifest)
        self.assertNotIn('simulator_cleanup_timeouts', manifest)

    def test_delete_timeout_passes_only_after_device_disappears(self):
        manifest, calls, sleep = self.cleanup({'delete': 'timeout'}, [True, True, False])
        self.assertEqual([c[0][2] for c in calls], ['shutdown', 'delete', 'list', 'list', 'list'])
        self.assertEqual(sleep.call_count, 2)
        self.assertTrue(manifest['simulator_removed'])
        self.assertNotIn('cleanup_errors', manifest)
        self.assertEqual(len(manifest['simulator_cleanup_timeouts']), 1)
        self.assertTrue(manifest['simulator_cleanup_timeouts'][0].startswith('delete: '))

    def test_device_that_remains_listed_fails_cleanup(self):
        with patch.object(ci, 'SIMULATOR_REMOVAL_CONFIRM_SECONDS', 0):
            manifest, _, _ = self.cleanup({'delete': 'timeout'}, [True])
        self.assertFalse(manifest['simulator_removed'])
        self.assertEqual(len(manifest['cleanup_errors']), 2)
        self.assertTrue(manifest['cleanup_errors'][0].startswith('delete: '))
        self.assertIn('device still listed', manifest['cleanup_errors'][1])

    def test_unknown_listing_never_counts_as_removed(self):
        with patch.object(ci, 'SIMULATOR_REMOVAL_CONFIRM_SECONDS', 0):
            manifest, _, _ = self.cleanup({}, [None])
        self.assertFalse(manifest['simulator_removed'])
        self.assertIn('removal could not be confirmed', manifest['cleanup_errors'][0])

    def test_command_failure_stays_an_error_even_when_removed(self):
        manifest, _, _ = self.cleanup({'shutdown': 1}, [False])
        self.assertTrue(manifest['simulator_removed'])
        self.assertEqual(manifest['cleanup_errors'], ['shutdown: shutdown refused'])

    def test_cancelled_cleanup_is_brief_and_reports_timeouts(self):
        manifest, calls, sleep = self.cleanup({'delete': 'timeout'}, [False], cancelled=True)
        self.assertEqual([(c[0][2], c[1]) for c in calls], [('shutdown', 1), ('delete', 1)])
        sleep.assert_not_called()
        self.assertNotIn('simulator_removed', manifest)
        self.assertTrue(manifest['cleanup_errors'][0].startswith('delete: '))


class CacheTests(unittest.TestCase):
    """Caches change where verified downloads and compiler results live, never products."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='form-ci-cache-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.parent = Path(self.temp.name)

    def launch(self, case, *, cache=None, jobs=None, template=None):
        from types import SimpleNamespace
        import tarfile
        source = self.parent / (case + '-source')
        app = source / 'apps/form'
        (app / 'ios').mkdir(parents=True)
        (app / 'package-lock.json').write_text('{}')
        (app / 'package.json').write_text('{}')
        (app / 'ios/Podfile.lock').write_text('locked')
        output = self.parent / (case + '-evidence')
        args = SimpleNamespace(source=str(source), output=str(output),
                               scratch_parent=str(self.parent), sha='b' * 40)
        if cache is not None:
            args.cache_root = str(cache)
        if jobs is not None:
            args.jobs = jobs
        if template is not None:
            stored = cache / 'expo-template' / Path(ci.TEMPLATE_URL).name
            stored.parent.mkdir(parents=True)
            stored.write_bytes(template)
        seen = {'downloads': 0}
        def capture(command, **kwargs):
            if command[:2] == ['git', 'rev-parse']: return args.sha
            if command[:2] == ['git', 'status']: return ''
            if command == ['uname', '-m']: return 'arm64'
            if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
            if command[:3] == ['xcrun', 'simctl', 'create']: return 'owned-device'
            if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
            if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice'
            return 'version'
        def native(command, **kwargs):
            if command[:2] == ['git', 'archive']:
                with tarfile.open(command[4], 'w') as archive:
                    archive.add(source / 'apps', arcname='apps')
            if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
            return subprocess.CompletedProcess(command, 0, '', '')
        def run(command, *, cwd, env, log, **kwargs):
            if command[:2] == ['npm', 'ci']:
                seen['npm_ci'] = command
                seen['npm_cache'] = env['npm_config_cache']
                seen['pods_home'] = env['CP_HOME_DIR']
                seen['pods_cache'] = env['CP_CACHE_DIR']
                seen['has_cp_repos_dir'] = 'CP_REPOS_DIR' in env
            if command[:2] == ['pod', 'install']:
                seen['expo_precompiled_flavor'] = env.get('EXPO_PRECOMPILED_FLAVOR')
            if command[:3] == ['xcrun', 'simctl', 'boot']:
                seen['simctl_boot'] = command
            if command[0] == 'xcodebuild':
                seen['xcodebuild'] = command
                seen['xcode_env_local'] = (cwd / 'ios/.xcode.env.local').read_text()
                built = Path(command[command.index('-derivedDataPath') + 1]) / 'Build/Products/Release-iphonesimulator/Form.app'
                seen['products_in_scratch'] = Path(seen['scratch']) in built.parents
                built.mkdir(parents=True)
                (built / 'main.jsbundle').write_text('bundle')
                (built / 'Form').write_bytes(b'executable')
                log.write_text('remark: compile job cache hit\nremark: compile job cache miss\n')
            if command[0] == 'ditto': Path(command[-1]).write_text('archive fixture')
            return 0
        def retrieve(url, path):
            self.assertEqual(url, ci.TEMPLATE_URL)
            seen['downloads'] += 1
            Path(path).write_bytes(b'pinned template')
        real_scratch = ci.owned_scratch
        def scratch(parent, manifest, name=None, **kwargs):
            seen['scratch_name'] = name
            context = real_scratch(parent, manifest, name, **kwargs)
            seen['scratch'] = None
            class Wrapper:
                def __enter__(self_inner):
                    path = context.__enter__()
                    seen['scratch'] = str(path)
                    return path
                def __exit__(self_inner, *exc):
                    return context.__exit__(*exc)
            return Wrapper()
        actual_hash = ci.sha256
        def digest(path):
            data = path.read_bytes() if path.is_file() else b''
            return ci.TEMPLATE_SHA256 if data == b'pinned template' else actual_hash(path)
        with patch.object(ci, 'capture', side_effect=capture), patch.object(ci, 'run', side_effect=run), \
             patch.object(ci.subprocess, 'run', side_effect=native), patch.object(ci.sys, 'platform', 'darwin'), \
             patch.object(ci.urllib.request, 'urlretrieve', side_effect=retrieve), \
             patch.object(ci, 'sha256', side_effect=digest), patch.object(ci, 'owned_scratch', side_effect=scratch), \
             patch.object(ci, 'write_simulator_disabled_jobs'), \
             patch.object(ci.time, 'sleep'), patch.object(ci, 'check_launch'), \
             patch.dict(os.environ, {'GITHUB_STEP_SUMMARY': str(self.parent / (case + '-summary.md'))}), \
             redirect_stdout(io.StringIO()):
            ci.build(args)
        return json.loads((output / 'manifest.json').read_text()), seen

    def test_default_build_keeps_cold_single_job_behavior(self):
        manifest, seen = self.launch('default')
        command = seen['xcodebuild']
        self.assertEqual(command[command.index('-jobs') + 1], '1')
        self.assertFalse(any(arg.startswith('COMPILATION_CACHE') for arg in command))
        self.assertFalse(any(arg.startswith('SWIFT_ENABLE_COMPILE_CACHE') for arg in command))
        self.assertIn('DEBUG_INFORMATION_FORMAT=dwarf', command)
        self.assertIn('DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT=NO', command)
        self.assertIn('COMPILER_INDEX_STORE_ENABLE=NO', command)
        self.assertIn('-showBuildTimingSummary', command)
        self.assertNotIn('--prefer-offline', seen['npm_ci'])
        self.assertIsNone(seen['scratch_name'])
        self.assertTrue(seen['npm_cache'].startswith(seen['scratch']))
        self.assertTrue(seen['pods_home'].startswith(seen['scratch']))
        self.assertTrue(seen['pods_cache'].startswith(seen['scratch']))
        self.assertFalse(seen['has_cp_repos_dir'])
        self.assertEqual(seen['expo_precompiled_flavor'], 'release')
        self.assertEqual(seen['downloads'], 1)
        self.assertFalse(manifest['compilation_cache'])
        self.assertNotIn('cache', manifest)
        self.assertEqual(manifest['status'], 'passed')
        self.assertTrue(manifest['scratch_removed'])
        self.assertEqual(manifest['build_telemetry']['returncode'], 0)
        self.assertIn('build', manifest['stage_seconds'])
        self.assertIn('simulator_boot_seconds', manifest)
        self.assertEqual(manifest['simulator_disabled_jobs_count'], len(ci.SLIM_SIMULATOR_DISABLED_JOBS))
        self.assertNotIn('simulator_boot_overlap_seconds', manifest)
        self.assertEqual(seen['simctl_boot'], ci.simulator_boot_command('owned-device'))
        self.assertNotIn('_stage_started', manifest)

    def test_cache_root_shares_only_verified_inputs_and_compiler_results(self):
        cache = self.parent / 'cache'
        rn_home = self.parent / 'fake-rn-cache'
        with patch.object(ci, 'react_native_cache_dir', return_value=rn_home):
            manifest, seen = self.launch('cold', cache=cache, jobs=2)
        command = seen['xcodebuild']
        self.assertEqual(command[command.index('-jobs') + 1], '2')
        for setting in (
            'COMPILATION_CACHE_ENABLE_CACHING=YES',
            'COMPILATION_CACHE_CAS_PATH=' + str(cache.resolve() / 'xcode-cas'),
            'COMPILATION_CACHE_ENABLE_DIAGNOSTIC_REMARKS=YES',
            'SWIFT_ENABLE_COMPILE_CACHE=YES',
            'CLANG_ENABLE_COMPILE_CACHE=YES',
            'SWIFT_ENABLE_EXPLICIT_MODULES=YES',
            'SWIFT_COMPILATION_MODE=wholemodule',
            'DEBUG_INFORMATION_FORMAT=dwarf',
            'DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT=NO',
            'COMPILER_INDEX_STORE_ENABLE=NO',
            '-showBuildTimingSummary',
        ):
            self.assertIn(setting, command)
        self.assertNotIn('SWIFT_COMPILATION_MODE=singlefile', command)
        self.assertIn('--prefer-offline', seen['npm_ci'])
        self.assertEqual(command[-1], 'build')
        self.assertIn('-configuration', command)
        self.assertEqual(command[command.index('-configuration') + 1], 'Release')
        self.assertTrue(seen['products_in_scratch'], 'products must never come from the cache')
        self.assertEqual(seen['scratch_name'], 'form-ios-build')
        self.assertEqual(seen['npm_cache'], str(cache.resolve() / 'npm'))
        self.assertTrue(seen['pods_home'].startswith(seen['scratch']))
        self.assertEqual(seen['pods_cache'], str(cache.resolve() / 'cocoapods'))
        self.assertFalse(seen['has_cp_repos_dir'])
        self.assertEqual(manifest['cache']['expo_template'], 'miss')
        for metric in ('react_native', 'expo_modules_jsi', 'metro_cache', 'prebuilt_pods'):
            self.assertIn(metric + '_restored_mb', manifest['cache'])
            self.assertIn(metric + '_final_mb', manifest['cache'])
        self.assertNotIn('cocoapods_repos_restored_mb', manifest['cache'])
        self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'miss')
        self.assertEqual(manifest['cache']['prebuilt_pods_hits'], 0)
        self.assertEqual(manifest['cache']['prebuilt_pods_misses'], len(ci.PREBUILT_PODS))
        self.assertEqual(manifest['cache']['prebuilt_pods_saved'], 0)
        self.assertEqual(manifest['cache']['sim_image_cache'], 'disabled')
        self.assertEqual(manifest['cache']['metro_cache'], 'cold')
        self.assertIn('node-metro-shim', seen['xcode_env_local'])
        self.assertEqual(manifest['xcodebuild_jobs'], 2)
        self.assertEqual(manifest['build_telemetry']['cache_hit_remarks'], 1)
        self.assertTrue(manifest['scratch_removed'])
        self.assertEqual((cache / 'expo-template' / Path(ci.TEMPLATE_URL).name).read_bytes(), b'pinned template')
        summary = (self.parent / 'cold-summary.md').read_text()
        self.assertIn('"xcodebuild_jobs": 2', summary)
        # A second run reuses the byte-verified template without downloading.
        with patch.object(ci, 'react_native_cache_dir', return_value=rn_home):
            manifest, seen = self.launch('warm', cache=cache, jobs=2)
        self.assertEqual(manifest['cache']['expo_template'], 'hit')
        self.assertEqual(seen['downloads'], 0)

    def test_simulator_boots_strictly_after_xcodebuild_and_skips_create_on_build_failure(self):
        from types import SimpleNamespace
        import tarfile
        for fail_at in ('xcodebuild', 'boot', None):
            with self.subTest(fail_at=fail_at):
                case = 'seq-' + (fail_at or 'ok')
                source = self.parent / (case + '-source')
                app = source / 'apps/form'
                (app / 'ios').mkdir(parents=True)
                (app / 'package-lock.json').write_text('{}')
                (app / 'package.json').write_text('{}')
                (app / 'ios/Podfile.lock').write_text('locked')
                output = self.parent / (case + '-evidence')
                args = SimpleNamespace(source=str(source), output=str(output),
                                       scratch_parent=str(self.parent), sha='d' * 40, jobs=2)
                order = []
                cleanup_calls = []

                def capture(command, **kwargs):
                    if command[:2] == ['git', 'rev-parse']: return args.sha
                    if command[:2] == ['git', 'status']: return ''
                    if command == ['uname', '-m']: return 'arm64'
                    if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
                    if command[:3] == ['xcrun', 'simctl', 'create']:
                        order.append('simctl-create')
                        return 'seq-device'
                    if command[:3] == ['xcrun', 'simctl', 'launch']:
                        order.append('simctl-launch')
                        return 'com.jonessystems.form.private: 123'
                    if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice'
                    return 'version'

                def native(command, **kwargs):
                    if command[:2] == ['git', 'archive']:
                        with tarfile.open(command[4], 'w') as archive:
                            archive.add(source / 'apps', arcname='apps')
                    if command[:2] == ['xcrun', 'simctl']:
                        cleanup_calls.append(command)
                    if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                        return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {'iOS': []}}), '')
                    return subprocess.CompletedProcess(command, 0, '', '')

                def run(command, *, cwd, env, log, **kwargs):
                    if command[0] == 'xcodebuild':
                        order.append('xcodebuild')
                        self.assertNotIn('simctl-create', order, 'simulator must never overlap xcodebuild')
                        if fail_at == 'xcodebuild':
                            raise subprocess.CalledProcessError(65, command)
                        built = Path(command[command.index('-derivedDataPath') + 1]) / 'Build/Products/Release-iphonesimulator/Form.app'
                        built.mkdir(parents=True)
                        (built / 'main.jsbundle').write_text('bundle')
                        (built / 'Form').write_bytes(b'executable')
                    elif command[0] == 'ditto':
                        order.append('ditto')
                        Path(command[-1]).write_text('archive fixture')
                    elif command[:3] == ['xcrun', 'simctl', 'boot']:
                        order.append('simctl-boot')
                        if fail_at == 'boot':
                            raise subprocess.CalledProcessError(1, command)
                    elif command[:3] == ['xcrun', 'simctl', 'bootstatus']:
                        order.append('simctl-bootstatus')
                    elif command[:3] == ['xcrun', 'simctl', 'install']:
                        order.append('simctl-install')
                    return 0

                def retrieve(url, path):
                    Path(path).write_bytes(b'pinned template')

                actual_hash = ci.sha256

                def digest(path):
                    data = path.read_bytes() if path.is_file() else b''
                    return ci.TEMPLATE_SHA256 if data == b'pinned template' else actual_hash(path)

                with patch.object(ci, 'capture', side_effect=capture), patch.object(ci, 'run', side_effect=run), \
                     patch.object(ci.subprocess, 'run', side_effect=native), patch.object(ci.sys, 'platform', 'darwin'), \
                     patch.object(ci.urllib.request, 'urlretrieve', side_effect=retrieve), \
                     patch.object(ci, 'sha256', side_effect=digest), patch.object(ci.time, 'sleep'), \
                     patch.object(ci, 'write_simulator_disabled_jobs', side_effect=lambda d: order.append('write-disabled-plist')), \
                     patch.object(ci, 'check_launch'), redirect_stdout(io.StringIO()):
                    if fail_at:
                        with self.assertRaises(subprocess.CalledProcessError):
                            ci.build(args)
                    else:
                        ci.build(args)

                manifest = json.loads((output / 'manifest.json').read_text())
                if fail_at == 'xcodebuild':
                    self.assertEqual(order, ['xcodebuild'])
                    self.assertNotIn('simulator_udid', manifest)
                    self.assertEqual(cleanup_calls, [])
                elif fail_at == 'boot':
                    self.assertEqual(order, ['xcodebuild', 'ditto', 'simctl-create', 'write-disabled-plist', 'simctl-boot'])
                    self.assertEqual(manifest['simulator_udid'], 'seq-device')
                    self.assertTrue(manifest['simulator_removed'])
                    self.assertEqual(cleanup_calls, [
                        ['xcrun', 'simctl', 'shutdown', 'seq-device'],
                        ['xcrun', 'simctl', 'delete', 'seq-device'],
                        ['xcrun', 'simctl', 'list', 'devices', '-j'],
                    ])
                else:
                    self.assertEqual(order, ['xcodebuild', 'ditto', 'simctl-create', 'write-disabled-plist',
                                             'simctl-boot', 'simctl-bootstatus', 'simctl-install', 'simctl-launch'])
                    self.assertEqual(manifest['simulator_disabled_jobs_count'], len(ci.SLIM_SIMULATOR_DISABLED_JOBS))

    def test_slim_simulator_disabled_jobs_keep_core_daemons_enabled(self):
        jobs = ci.SLIM_SIMULATOR_DISABLED_JOBS
        self.assertEqual(len(jobs), 86)
        self.assertEqual(len(set(jobs)), len(jobs))
        self.assertNotIn('com.apple.sleepd', jobs)
        self.assertNotIn('com.apple.nanoregistryd', jobs)
        for label in jobs:
            self.assertTrue(label.startswith('com.apple.'), label)
        lower_jobs = {label.lower() for label in jobs}
        for core in ('springboard', 'backboardd', 'runningboardd', 'containermanagerd',
                     'mobile.installd', 'lsd', 'securityd', 'trustd', 'tccd',
                     'nsurlsessiond', 'akd', 'storekitd', 'healthd', 'usernotificationsd',
                     'inputui', 'accessibilityuiserver', 'splashboard', 'purplebuddy.budd'):
            self.assertFalse(any(item == 'com.apple.' + core or item.endswith('.' + core) for item in lower_jobs), core)
        cmd = ci.simulator_boot_command('dev-123')
        self.assertEqual(cmd[:4], ['xcrun', 'simctl', 'boot', 'dev-123'])
        self.assertEqual(cmd[4:], ['--disabledJob=' + label for label in jobs])

    def test_react_native_tarball_cache_sync_copies_regular_tarballs_and_skips_symlinks(self):
        cache_rn = self.parent / 'cache-rn'
        host_rn = self.parent / 'host-rn'
        cache_rn.mkdir()
        host_rn.mkdir()
        (cache_rn / 'reactnative-core-0.86.3.tar.gz').write_bytes(b'core-tarball')
        (cache_rn / 'reactnative-core-0.86.3.tar.gz.sha1').write_text('abc123')
        (cache_rn / 'ignored.txt').write_text('ignore me')
        secret = self.parent / 'secret.tar.gz'
        secret.write_bytes(b'outside')
        (cache_rn / 'symlink.tar.gz').symlink_to(secret)
        (host_rn / 'protected.tar.gz').symlink_to(secret)
        (cache_rn / 'protected.tar.gz').write_bytes(b'overwrite-attempt')

        restored = ci.sync_react_native_tarballs(cache_rn, host_rn)
        self.assertEqual(restored, 2)
        self.assertEqual((host_rn / 'reactnative-core-0.86.3.tar.gz').read_bytes(), b'core-tarball')
        self.assertEqual((host_rn / 'reactnative-core-0.86.3.tar.gz.sha1').read_text(), 'abc123')
        self.assertFalse((host_rn / 'ignored.txt').exists())
        self.assertFalse((host_rn / 'symlink.tar.gz').exists())
        self.assertTrue((host_rn / 'protected.tar.gz').is_symlink())
        self.assertEqual(secret.read_bytes(), b'outside')

        # Simulate pod install downloading a new tarball and syncing back.
        (host_rn / 'hermes-ios-0.86.3-release.tar.gz').write_bytes(b'hermes-tarball')
        saved = ci.sync_react_native_tarballs(host_rn, cache_rn)
        self.assertEqual(saved, 1)
        self.assertEqual((cache_rn / 'hermes-ios-0.86.3-release.tar.gz').read_bytes(), b'hermes-tarball')
        self.assertEqual(ci.sync_react_native_tarballs(host_rn, cache_rn), 0)

    def test_expo_modules_jsi_patch_and_hash_verified_cache(self):
        app = self.parent / 'jsi-app'
        pkg = app / 'node_modules/expo-modules-jsi/apple'
        (pkg / 'scripts').mkdir(parents=True)
        (pkg / 'Sources/ExpoModulesJSI').mkdir(parents=True)
        (pkg / 'Sources/ExpoModulesJSI/A.swift').write_text('public struct A {}\n')
        (pkg / 'Package.swift').write_text('// swift-tools-version:6.0\n')
        (app / 'ios/Pods/Headers/Public/React-jsi/jsi').mkdir(parents=True)
        (app / 'ios/Pods/Headers/Public/React-jsi/jsi/jsi.h').write_text('// jsi\n')
        (app / 'node_modules/react-native').mkdir(parents=True)
        script = pkg / 'scripts/build-xcframework.sh'
        script.write_text(
            '#!/bin/bash\n'
            '  xcodebuild \\\n'
            '    SKIP_INSTALL=NO \\\n'
            '    DEBUG_INFORMATION_FORMAT=dwarf-with-dsym \\\n'
            '    COMPILER_INDEX_STORE_ENABLE=NO \\\n'
        )
        os.chmod(script, 0o755)
        self.assertTrue(ci.patch_expo_modules_jsi_script(app, jobs=2))
        patched = script.read_text()
        self.assertIn('    -jobs 2 \\\n', patched)
        self.assertIn('    ARCHS=arm64 \\\n', patched)
        self.assertIn('    ONLY_ACTIVE_ARCH=YES \\\n', patched)
        self.assertIn('    DEBUG_INFORMATION_FORMAT=dwarf \\\n', patched)
        self.assertNotIn('dwarf-with-dsym', patched)
        # Second call gracefully returns False (already patched / no matching line).
        self.assertFalse(ci.patch_expo_modules_jsi_script(app, jobs=2))

        cache = self.parent / 'jsi-cache'
        (cache / 'expo-modules-jsi').mkdir(parents=True)
        output = self.parent / 'jsi-out'
        output.mkdir()
        with patch.object(ci, 'capture', return_value='Apple Swift version 6.3'):
            expected = ci.compute_expo_modules_jsi_hash(app=app, env={}, output=output)
            self.assertRegex(expected, r'^[0-9a-f]{64}$')
            manifest = {}
            self.assertFalse(ci.restore_expo_modules_jsi_cache(
                app=app, cache=cache, env={}, output=output, manifest=manifest))
            self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'miss')

            # Simulate a completed ExpoModulesJSI build and save to cache.
            built_slice = pkg / 'Products/ExpoModulesJSI.xcframework' / ci.EXPO_MODULES_JSI_SLICE_ID
            (built_slice / 'ExpoModulesJSI.framework').mkdir(parents=True)
            (built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').write_bytes(b'macho-arm64')
            (built_slice / '.build-hash').write_text(expected + '\n')
            self.assertTrue(ci.save_expo_modules_jsi_cache(app=app, cache=cache))

            # Replace built slice with a stub and verify exact-hash restore hits.
            (built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').write_bytes(b'stub')
            (built_slice / '.build-hash').write_text('')
            manifest = {}
            self.assertTrue(ci.restore_expo_modules_jsi_cache(
                app=app, cache=cache, env={}, output=output, manifest=manifest))
            self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'hit')
            self.assertEqual((built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').read_bytes(), b'macho-arm64')

            # Mutating a source file changes the hash and forces a clean miss without restoring.
            (pkg / 'Sources/ExpoModulesJSI/A.swift').write_text('public struct A { let x = 1 }\n')
            (built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').write_bytes(b'stub')
            (built_slice / '.build-hash').write_text('')
            manifest = {}
            self.assertFalse(ci.restore_expo_modules_jsi_cache(
                app=app, cache=cache, env={}, output=output, manifest=manifest))
            self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'miss')
            self.assertEqual((built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').read_bytes(), b'stub')

    def test_metro_cache_and_node_shim_launch_only_with_expo_public_guard(self):
        cache = self.parent / 'metro-cache-root'
        base_manifest = {'api_url': 'http://127.0.0.1:9'}
        base_env = {'PATH': '/usr/bin', 'EXPO_PUBLIC_FORM_API_URL': 'http://127.0.0.1:9'}
        self.assertTrue(ci.metro_cache_allowed(cache=cache, mode='launch', manifest=base_manifest, env=base_env))
        self.assertFalse(ci.metro_cache_allowed(cache=None, mode='launch', manifest=base_manifest, env=base_env))
        self.assertFalse(ci.metro_cache_allowed(cache=cache, mode='e2e', manifest=base_manifest, env=base_env))
        self.assertFalse(ci.metro_cache_allowed(
            cache=cache, mode='launch', manifest={'api_url': 'http://127.0.0.1:47621'}, env=base_env))
        self.assertFalse(ci.metro_cache_allowed(
            cache=cache, mode='launch', manifest=base_manifest,
            env={**base_env, 'EXPO_PUBLIC_EXTRA': '1'}))
        self.assertFalse(ci.metro_cache_allowed(
            cache=cache, mode='launch', manifest=base_manifest,
            env={'PATH': '/usr/bin', 'EXPO_PUBLIC_FORM_API_URL': 'https://example.invalid'}))

        # Execute the real bash shim against a fake node binary to verify argument/TMPDIR behavior.
        scratch = self.parent / 'shim-scratch'
        scratch.mkdir()
        fake_node = self.parent / 'fake-node'
        fake_node.write_text('#!/usr/bin/env bash\nprintf "TMPDIR=%s\\n" "$TMPDIR"\nprintf "%s\\n" "$@"\n')
        os.chmod(fake_node, 0o700)
        shim = ci.write_node_metro_shim(scratch=scratch, real_node=fake_node)

        embed_out = subprocess.check_output(
            [str(shim), 'cli.js', 'export:embed', '--platform', 'ios', '--reset-cache', '--dev', 'false'],
            env={'PATH': os.environ['PATH'], 'TMPDIR': '/other/tmp'}, text=True).splitlines()
        self.assertEqual(embed_out, [
            'TMPDIR=' + str(scratch),
            'cli.js', 'export:embed', '--platform', 'ios', '--dev', 'false',
        ])

        other_out = subprocess.check_output(
            [str(shim), 'cli.js', 'config', '--reset-cache'],
            env={'PATH': os.environ['PATH'], 'TMPDIR': '/other/tmp'}, text=True).splitlines()
        self.assertEqual(other_out, [
            'TMPDIR=/other/tmp',
            'cli.js', 'config', '--reset-cache',
        ])

        # Verify warm launch build restores and saves metro-cache, while e2e mode keeps it disabled.
        (cache / 'metro-cache/ab').mkdir(parents=True)
        (cache / 'metro-cache/ab/entry1').write_bytes(b'cached-transform')
        rn_home = self.parent / 'metro-rn-home'
        with patch.object(ci, 'react_native_cache_dir', return_value=rn_home):
            manifest, seen = self.launch('metro-warm', cache=cache, jobs=2)
        self.assertEqual(manifest['cache']['metro_cache'], 'warm')
        self.assertEqual(manifest['cache']['metro_cache_restored_files'], 1)
        self.assertIn('node-metro-shim', seen['xcode_env_local'])

        # And in launch mode with an unexpected EXPO_PUBLIC_* env var, Metro cache stays disabled.
        with patch.object(ci, 'react_native_cache_dir', return_value=rn_home), \
             patch.dict(os.environ, {'EXPO_PUBLIC_EXTRA_FLAG': '1'}):
            manifest_guard, seen_guard = self.launch('metro-guard', cache=cache, jobs=2)
        self.assertEqual(manifest_guard['cache']['metro_cache'], 'disabled')
        self.assertNotIn('node-metro-shim', seen_guard['xcode_env_local'])

    def test_tampered_template_cache_is_replaced_by_verified_download(self):
        cache = self.parent / 'cache'
        manifest, seen = self.launch('tampered', cache=cache, template=b'tampered')
        self.assertEqual(seen['downloads'], 1)
        self.assertEqual(manifest['cache']['expo_template'], 'miss')
        self.assertEqual((cache / 'expo-template' / Path(ci.TEMPLATE_URL).name).read_bytes(), b'pinned template')

    def test_invalid_jobs_fail_before_native_work(self):
        from types import SimpleNamespace
        output = self.parent / 'jobs-evidence'
        args = SimpleNamespace(source=str(self.parent), output=str(output), scratch_parent=str(self.parent),
                               sha='c' * 40, jobs=9)
        with redirect_stdout(io.StringIO()), self.assertRaises(ValueError):
            ci.build(args)
        self.assertEqual(json.loads((output / 'manifest.json').read_text())['stage'], 'identity')

    def test_fixed_scratch_name_refuses_existing_path(self):
        (self.parent / 'taken').mkdir()
        with self.assertRaises(FileExistsError):
            with ci.owned_scratch(self.parent, {}, 'taken'):
                pass
        self.assertTrue((self.parent / 'taken').is_dir())

    def test_memory_monitor_summarises_without_affecting_outcome(self):
        samples = iter([{'swap_used_mb': 1.0, 'free_mb': 900.0, 'swapins': 10},
                        {'swap_used_mb': 3.5, 'free_mb': 200.0, 'swapins': 25}])
        with patch.object(ci, 'memory_sample', side_effect=lambda: next(samples, {})):
            monitor = ci.MemoryMonitor(interval=0.01)
            with monitor:
                time_limit = 200
                while len(monitor.samples) < 2 and time_limit:
                    time_limit -= 1
                    ci.time.sleep(0.01)
        summary = monitor.summary()
        self.assertEqual(summary['peak_swap_used_mb'], 3.5)
        self.assertEqual(summary['min_free_mb'], 200.0)
        self.assertEqual(summary['swapins_delta'], 15)
        with patch.object(ci, 'probe', return_value='total = 2048.00M  used = 1.50G  free = 512.00M  (encrypted)'):
            self.assertEqual(ci.memory_sample()['swap_used_mb'], 1536.0)

    def test_write_simulator_disabled_jobs_writes_plist_refuses_symlinks_and_cleans_up(self):
        udid = 'A1B2C3D4-E5F6-4789-ABCD-EF0123456789'
        var_tmp = self.parent / 'var-tmp'
        priv_tmp = self.parent / 'priv-tmp'
        var_tmp.mkdir()
        priv_tmp.mkdir()

        plist_path = ci.write_simulator_disabled_jobs(udid, base_dir=var_tmp)
        self.assertEqual(plist_path, var_tmp / ('com.apple.CoreSimulator.SimDevice.' + udid) / 'disabled.plist')
        self.assertEqual(plist_path.stat().st_mode & 0o777, 0o644)
        self.assertEqual(plist_path.parent.stat().st_mode & 0o777, 0o755)
        parsed = plistlib.loads(plist_path.read_bytes())
        self.assertEqual(len(parsed), 86)
        self.assertTrue(all(value is True for value in parsed.values()))
        self.assertNotIn('com.apple.sleepd', parsed)
        self.assertNotIn('com.apple.nanoregistryd', parsed)

        # Reject invalid UDIDs and symlinks.
        for bad_udid in ('owned-device', '../escape', udid + '/extra', ''):
            with self.assertRaises(ValueError):
                ci.write_simulator_disabled_jobs(bad_udid, base_dir=var_tmp)
        symlink_base = self.parent / 'symlink-base'
        symlink_base.symlink_to(var_tmp)
        with self.assertRaises(RuntimeError):
            ci.write_simulator_disabled_jobs(udid, base_dir=symlink_base)
        other_udid = 'B1B2C3D4-E5F6-4789-ABCD-EF0123456789'
        (var_tmp / ('com.apple.CoreSimulator.SimDevice.' + other_udid)).symlink_to(priv_tmp)
        with self.assertRaises(RuntimeError):
            ci.write_simulator_disabled_jobs(other_udid, base_dir=var_tmp)

        # State cleanup removes both /private/var/tmp and /private/tmp device dirs, never symlinks.
        coresim_dir = priv_tmp / ('com.apple.CoreSimulator.SimDevice.' + udid)
        coresim_dir.mkdir()
        (coresim_dir / 'disabled.plist').write_text('x')
        ci._cleanup_simulator_state_dirs(udid, base_dirs=(var_tmp, priv_tmp))
        self.assertFalse(plist_path.parent.exists())
        self.assertFalse(coresim_dir.exists())
        ci._cleanup_simulator_state_dirs(other_udid, base_dirs=(var_tmp, priv_tmp))
        self.assertTrue((var_tmp / ('com.apple.CoreSimulator.SimDevice.' + other_udid)).is_symlink())
        self.assertTrue(priv_tmp.is_dir())

    def test_simulator_image_save_restore_tamper_fallback_and_app_rejection(self):
        import tarfile
        src_udid = '11111111-2222-3333-4444-555555555555'
        dst_udid = '66666666-7777-8888-9999-AAAAAAAAAAAA'
        devices_dir = self.parent / 'Devices'
        src_data = devices_dir / src_udid / 'data'
        (src_data / 'Library/Preferences').mkdir(parents=True)
        (src_data / 'Library/Preferences/com.apple.springboard.plist').write_bytes(b'migrated-state')
        (src_data / 'Library/Caches/locationd').mkdir(parents=True)
        (src_data / 'Library/Caches/locationd/stale.db').write_bytes(b'exclude-me')
        (src_data / 'var/run').mkdir(parents=True)
        (src_data / 'var/run/daemon.pid').write_text('123')
        (src_data / 'tmp').mkdir(parents=True)
        (src_data / 'tmp/ephemeral').write_text('tmp')
        (src_data / 'Containers/Bundle/Application').mkdir(parents=True)
        # Absolute internal symlink should be normalized to relative; external Logs symlink excluded.
        (src_data / 'Library/Shortcuts').mkdir(parents=True)
        (src_data / 'Library/Shortcuts/target.db').write_bytes(b'db')
        (src_data / 'Library/Shortcuts/active').symlink_to(str(src_data / 'Library/Shortcuts/target.db'))
        ext_logs = self.parent / 'external-sim-logs'
        ext_logs.mkdir()
        (src_data / 'Library/Logs').symlink_to(str(ext_logs))

        sim_cache = self.parent / 'sim-image-cache'
        meta = ci.save_simulator_image(device=src_udid, cache_dir=sim_cache, devices_dir=devices_dir)
        self.assertEqual(meta['schema'], ci.SIM_IMAGE_SCHEMA)
        self.assertEqual(meta['disabled_jobs_sha256'], ci.disabled_jobs_sha256())
        self.assertEqual((sim_cache / ci.SIM_IMAGE_SHA).read_text().strip(), meta['tar_sha256'])

        # Prepare a fresh destination simulator and verify warm restore succeeds.
        dst_data = devices_dir / dst_udid / 'data'
        (dst_data / 'Library').mkdir(parents=True)
        (dst_data / 'var/run').mkdir(parents=True)
        (dst_data / 'var/run/memory_warning_simulation').write_bytes(b'')
        os.chmod(dst_data, 0o755)
        dst_logs = self.parent / 'dst-sim-logs'
        dst_logs.mkdir()
        (dst_data / 'Library/Logs').symlink_to(str(dst_logs))
        with redirect_stdout(io.StringIO()):
            self.assertTrue(ci.restore_simulator_image(device=dst_udid, cache_dir=sim_cache, devices_dir=devices_dir))
        self.assertEqual(dst_data.stat().st_mode & 0o777, 0o755)
        self.assertTrue((dst_data / 'var/run/memory_warning_simulation').is_file())
        self.assertEqual((dst_data / 'Library/Preferences/com.apple.springboard.plist').read_bytes(), b'migrated-state')
        self.assertFalse((dst_data / 'var/run/daemon.pid').exists())
        self.assertFalse((dst_data / 'tmp/ephemeral').exists())
        self.assertFalse((dst_data / 'Library/Caches/locationd/stale.db').exists())
        self.assertTrue((dst_data / 'Library/Shortcuts/active').is_symlink())
        self.assertEqual(os.readlink(dst_data / 'Library/Shortcuts/active'), 'target.db')
        self.assertTrue((dst_data / 'Library/Logs').is_symlink())
        self.assertEqual(os.readlink(dst_data / 'Library/Logs'), str(dst_logs))

        # Refuses to snapshot a simulator that has an installed app bundle.
        (src_data / 'Containers/Bundle/Application/UUID-APP').mkdir(parents=True)
        with self.assertRaisesRegex(RuntimeError, 'installed apps'):
            ci.save_simulator_image(device=src_udid, cache_dir=sim_cache, devices_dir=devices_dir)

        # Tampered archive or metadata falls back cleanly without replacing dst_data.
        with redirect_stdout(io.StringIO()):
            self.assertFalse(ci.restore_simulator_image(
                device=dst_udid, cache_dir=sim_cache,
                runtime='com.apple.CoreSimulator.SimRuntime.iOS-99-0', devices_dir=devices_dir))
            self.assertFalse(ci.restore_simulator_image(
                device=dst_udid, cache_dir=sim_cache, jobs=('com.apple.other',), devices_dir=devices_dir))
        (sim_cache / ci.SIM_IMAGE_TAR).write_bytes(b'corrupted')
        with redirect_stdout(io.StringIO()):
            self.assertFalse(ci.restore_simulator_image(device=dst_udid, cache_dir=sim_cache, devices_dir=devices_dir))

        # Archive containing Containers/Bundle/Application/<app> is rejected even with valid hash!
        bad_tar = sim_cache / ci.SIM_IMAGE_TAR
        with tarfile.open(bad_tar, 'w:gz') as archive:
            payload = self.parent / 'evil.txt'
            payload.write_text('app')
            archive.add(payload, arcname='Containers/Bundle/Application/APP-1/Form.app')
        bad_hash = ci.sha256(bad_tar)
        (sim_cache / ci.SIM_IMAGE_SHA).write_text(bad_hash + '\n')
        meta['tar_sha256'] = bad_hash
        (sim_cache / ci.SIM_IMAGE_META).write_text(json.dumps(meta))
        with redirect_stdout(io.StringIO()):
            self.assertFalse(ci.restore_simulator_image(device=dst_udid, cache_dir=sim_cache, devices_dir=devices_dir))

    def test_simctl_bootstatus_retries_once_only_on_devicepair_sigabrt(self):
        log = self.parent / 'bootstatus.log'
        calls = []

        def flaky_run(command, *, cwd, env, log, **kwargs):
            calls.append(command)
            if len(calls) == 1:
                with log.open('a') as stream:
                    stream.write('*** Assertion failure: Invalid parameter not satisfying: devicePair\n')
                raise subprocess.CalledProcessError(-signal.SIGABRT, command)
            return 0

        with patch.object(ci, 'run', side_effect=flaky_run), patch.object(ci.time, 'sleep') as sleep, \
             redirect_stdout(io.StringIO()):
            ci.run_simctl_bootstatus('dev-1', cwd=self.parent, env={}, log=log)
        self.assertEqual(len(calls), 2)
        sleep.assert_called_once_with(2)

        # Does not retry a second time if retry also fails.
        calls.clear()
        def always_sigabrt(command, *, cwd, env, log, **kwargs):
            calls.append(command)
            with log.open('a') as stream:
                stream.write('Invalid parameter not satisfying: devicePair\n')
            raise subprocess.CalledProcessError(-signal.SIGABRT, command)

        with patch.object(ci, 'run', side_effect=always_sigabrt), patch.object(ci.time, 'sleep') as sleep, \
             redirect_stdout(io.StringIO()):
            with self.assertRaises(subprocess.CalledProcessError):
                ci.run_simctl_bootstatus('dev-1', cwd=self.parent, env={}, log=log)
        self.assertEqual(len(calls), 2)
        sleep.assert_called_once_with(2)

        # Does not retry on non-SIGABRT or SIGABRT without devicePair message.
        for rc, msg in [(1, 'Invalid parameter not satisfying: devicePair\n'), (-signal.SIGABRT, 'other abort\n')]:
            calls.clear()
            def non_retryable(command, *, cwd, env, log, _rc=rc, _msg=msg, **kwargs):
                calls.append(command)
                with log.open('a') as stream:
                    stream.write(_msg)
                raise subprocess.CalledProcessError(_rc, command)
            with patch.object(ci, 'run', side_effect=non_retryable), patch.object(ci.time, 'sleep') as sleep:
                with self.assertRaises(subprocess.CalledProcessError):
                    ci.run_simctl_bootstatus('dev-1', cwd=self.parent, env={}, log=log)
            self.assertEqual(len(calls), 1)
            sleep.assert_not_called()

    def test_owned_scratch_overlaps_parallel_cleanup_and_rejects_unsafe_paths(self):
        import threading
        outside = self.parent / 'outside'
        outside.mkdir()
        link = self.parent / 'link'
        link.symlink_to(outside)
        with self.assertRaises(OSError):
            ci.remove_owned_tree(link, self.parent)
        with self.assertRaises(OSError):
            ci.remove_owned_tree(self.parent, self.parent)

        barrier = threading.Barrier(2, timeout=2.0)
        real_remove = ci.remove_owned_tree
        events = []

        def overlapped_remove(path, parent):
            barrier.wait()
            events.append('scratch')
            real_remove(path, parent)

        def overlapped_sim():
            barrier.wait()
            events.append('simulator')

        manifest = {}
        with patch.object(ci, 'remove_owned_tree', side_effect=overlapped_remove):
            with ci.owned_scratch(self.parent, manifest, parallel_cleanup=overlapped_sim) as scratch:
                (scratch / 'file.txt').write_text('x')
        self.assertFalse(Path(manifest['scratch_root']).exists())
        self.assertEqual(sorted(events), ['scratch', 'simulator'])

    def test_prebuilt_pods_hash_restore_patch_tamper_fallback_and_strip_save(self):
        app = self.parent / 'prebuilt-app'
        pods = app / 'ios/Pods'
        (pods / 'Pods.xcodeproj').mkdir(parents=True)
        (app / 'ios/Podfile.lock').write_text('PODS:\n  - RNReanimated (4.5.1)\n')
        (pods / 'React-Core-prebuilt').mkdir(parents=True)
        (pods / 'React-Core-prebuilt/React-VFS.yaml').write_text('version: 0\n')
        for pod in ci.PREBUILT_PODS:
            (pods / 'Target Support Files' / pod).mkdir(parents=True)
            (pods / 'Target Support Files' / pod / f'{pod}.release.xcconfig').write_text(f'POD={pod}\n')
            src_dir = app / ci.PREBUILT_POD_SOURCE_DIRS[pod]
            src_dir.mkdir(parents=True)
            (src_dir / 'native.cpp').write_text(f'int f_{pod.replace("-", "_")}() {{ return 1; }}\n')

        pbxproj_lines = ['// !$*UTF8*$!\n{\nobjects = {\n', '/* Begin PBXNativeTarget section */\n']
        cfg_lists = ['/* Begin XCConfigurationList section */\n']
        cfgs = ['/* Begin XCBuildConfiguration section */\n']
        for idx, pod in enumerate(ci.PREBUILT_PODS):
            tid = f'AA00000000000000000000{idx:02d}'
            cid = f'BB00000000000000000000{idx:02d}'
            rid = f'CC00000000000000000000{idx:02d}'
            pbxproj_lines.append(
                f'\t\t{tid} /* {pod} */ = {{\n'
                f'\t\t\tisa = PBXNativeTarget;\n'
                f'\t\t\tbuildConfigurationList = {cid} /* Build configuration list */;\n'
                f'\t\t\tname = "{pod}";\n'
                f'\t\t\tproductType = "com.apple.product-type.library.static";\n'
                f'\t\t}};\n'
            )
            cfg_lists.append(
                f'\t\t{cid} = {{\n'
                f'\t\t\tisa = XCConfigurationList;\n'
                f'\t\t\tbuildConfigurations = (\n\t\t\t\t{rid} /* Release */,\n\t\t\t);\n'
                f'\t\t}};\n'
            )
            cfgs.append(
                f'\t\t{rid} = {{\n'
                f'\t\t\tisa = XCBuildConfiguration;\n'
                f'\t\t\tbuildSettings = {{ ARCHS = arm64; }};\n'
                f'\t\t\tname = Release;\n'
                f'\t\t}};\n'
            )
        pbxproj_lines.append('/* End PBXNativeTarget section */\n')
        cfg_lists.append('/* End XCConfigurationList section */\n')
        cfgs.append('/* End XCBuildConfiguration section */\n};\n}\n')
        (pods / 'Pods.xcodeproj/project.pbxproj').write_text(''.join(pbxproj_lines + cfg_lists + cfgs))

        cache = self.parent / 'prebuilt-cache'
        (cache / 'prebuilt-pods').mkdir(parents=True)
        output = self.parent / 'prebuilt-out'
        output.mkdir()

        with patch.object(ci, 'capture', return_value='Apple clang version 17.0.0'):
            h1 = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            self.assertRegex(h1, r'^[0-9a-f]{64}$')
            self.assertEqual(h1, ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0'))
            # Source change invalidates hash.
            (app / ci.PREBUILT_POD_SOURCE_DIRS['RNReanimated'] / 'native.cpp').write_text('int changed() { return 2; }\n')
            h2 = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            self.assertNotEqual(h1, h2)

            # Cold restore reports 0 hits, 6 misses.
            manifest = {}
            pod_hashes, hits = ci.restore_prebuilt_pods_cache(
                app=app, cache=cache, env={}, sdk='27.0', output=output, manifest=manifest)
            self.assertEqual(hits, set())
            self.assertEqual(manifest['cache']['prebuilt_pods_hits'], 0)
            self.assertEqual(manifest['cache']['prebuilt_pods_misses'], 6)

            # Save freshly compiled archives with strip -S.
            derived = self.parent / 'DerivedData'
            for pod in ci.PREBUILT_PODS:
                built = derived / 'Build/Products/Release-iphonesimulator' / pod / f'lib{pod}.a'
                built.parent.mkdir(parents=True)
                built.write_bytes(ci.BSD_ARCHIVE_MAGIC + b'debug-symbols-' + pod.encode())

            stripped_calls = []
            def fake_strip(command, **kwargs):
                self.assertEqual(command[:3], ['xcrun', 'strip', '-S'])
                staged = Path(command[3])
                stripped_calls.append(staged.name)
                staged.write_bytes(ci.BSD_ARCHIVE_MAGIC + b'stripped')
                return 0

            with patch.object(ci, 'run', side_effect=fake_strip):
                saved = ci.save_prebuilt_pods_cache(
                    derived=derived, cache=cache, pod_hashes=pod_hashes, hit_pods=hits,
                    cwd=app, env={}, output=output, manifest=manifest)
            self.assertEqual(saved, 6)
            self.assertEqual(len(stripped_calls), 6)
            self.assertEqual(manifest['cache']['prebuilt_pods_saved'], 6)

            # Tamper one pod archive and verify the other 5 still hit independently!
            (cache / 'prebuilt-pods/RNSVG/libRNSVG.a').write_bytes(b'not-an-archive')
            patched = {}
            def fake_patch(*, app, hit_archives, env, output):
                patched.update(hit_archives)

            warm_manifest = {}
            with patch.object(ci, 'patch_pods_xcodeproj_for_prebuilt', side_effect=fake_patch):
                _, warm_hits = ci.restore_prebuilt_pods_cache(
                    app=app, cache=cache, env={}, sdk='27.0', output=output, manifest=warm_manifest)
            self.assertEqual(warm_manifest['cache']['prebuilt_pods_hits'], 5)
            self.assertEqual(warm_manifest['cache']['prebuilt_pods_misses'], 1)
            self.assertNotIn('RNSVG', warm_hits)
            self.assertEqual(set(patched), set(ci.PREBUILT_PODS) - {'RNSVG'})

        # Verify PREBUILT_PODS_PATCH_SCRIPT clears PBXSourcesBuildPhase and preserves other phases.
        fake_xcode_app = self.parent / 'fake-xcode-app'
        module = fake_xcode_app / 'node_modules/xcode'
        module.mkdir(parents=True)
        (module / 'index.js').write_text("""
const fs = require('fs');
exports.project = path => {
    let data, nextId = 1;
    return {
        parseSync: () => { data = JSON.parse(fs.readFileSync(path, 'utf8')); },
        get hash() { return { project: { objects: data } }; },
        pbxNativeTargetSection: () => data.PBXNativeTarget,
        generateUuid: () => 'NEWUUID' + String(nextId++),
        writeSync: () => JSON.stringify(data),
    };
};
""")
        fake_pbx = fake_xcode_app / 'ios/Pods/Pods.xcodeproj/project.pbxproj'
        fake_pbx.parent.mkdir(parents=True)
        initial = {
            'PBXNativeTarget': {
                't1': {
                    'isa': 'PBXNativeTarget',
                    'name': 'ReactCodegen',
                    'productType': '"com.apple.product-type.library.static"',
                    'buildPhases': [
                        {'value': 'hdr1', 'comment': 'Headers'},
                        {'value': 'sh1', 'comment': 'Codegen'},
                        {'value': 'src1', 'comment': 'Sources'},
                        {'value': 'fw1', 'comment': 'Frameworks'},
                    ],
                },
            },
            'PBXSourcesBuildPhase': {'src1': {'isa': 'PBXSourcesBuildPhase', 'files': [{'value': 'f1'}]}},
            'PBXHeadersBuildPhase': {'hdr1': {'isa': 'PBXHeadersBuildPhase', 'files': [{'value': 'h1'}]}},
            'PBXFrameworksBuildPhase': {'fw1': {'isa': 'PBXFrameworksBuildPhase', 'files': [{'value': 'l1'}]}},
            'PBXShellScriptBuildPhase': {'sh1': {'isa': 'PBXShellScriptBuildPhase', 'shellScript': '"echo codegen"'}},
        }
        fake_pbx.write_text(json.dumps(initial))
        ci.patch_pods_xcodeproj_for_prebuilt(
            app=fake_xcode_app,
            hit_archives={'ReactCodegen': Path('/cache/prebuilt-pods/ReactCodegen/libReactCodegen.a')},
            env=os.environ.copy(),
            output=output,
        )
        updated = json.loads(fake_pbx.read_text())
        self.assertEqual(updated['PBXSourcesBuildPhase']['src1']['files'], [])
        self.assertEqual(updated['PBXHeadersBuildPhase']['hdr1']['files'], [{'value': 'h1'}])
        self.assertEqual(updated['PBXFrameworksBuildPhase']['fw1']['files'], [{'value': 'l1'}])
        self.assertIn('sh1', updated['PBXShellScriptBuildPhase'])
        self.assertIn('NEWUUID1', updated['PBXShellScriptBuildPhase'])
        new_phase = updated['PBXShellScriptBuildPhase']['NEWUUID1']
        self.assertEqual(new_phase['outputPaths'], ['"$(BUILT_PRODUCTS_DIR)/$(EXECUTABLE_PATH)"'])
        self.assertIn('cp -c', json.loads(new_phase['shellScript']))
        self.assertEqual(updated['PBXNativeTarget']['t1']['buildPhases'][-1]['value'], 'NEWUUID1')

    def test_build_sim_image_cold_seed_pr_miss_and_warm_hit_order(self):
        from types import SimpleNamespace
        import tarfile
        for scenario in ('pr-miss', 'seed-miss', 'warm-hit'):
            with self.subTest(scenario=scenario):
                source = self.parent / (scenario + '-source')
                app = source / 'apps/form'
                (app / 'ios').mkdir(parents=True)
                (app / 'package-lock.json').write_text('{}')
                (app / 'package.json').write_text('{}')
                (app / 'ios/Podfile.lock').write_text('locked')
                output = self.parent / (scenario + '-evidence')
                sim_cache = self.parent / (scenario + '-sim-cache')
                args = SimpleNamespace(
                    source=str(source), output=str(output), scratch_parent=str(self.parent),
                    sha='e' * 40, jobs=2, sim_image_cache=str(sim_cache),
                    save_sim_image=(scenario == 'seed-miss'),
                )
                events = []

                def capture(command, **kwargs):
                    if command[:2] == ['git', 'rev-parse']: return args.sha
                    if command[:2] == ['git', 'status']: return ''
                    if command == ['uname', '-m']: return 'arm64'
                    if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
                    if command[:3] == ['xcrun', 'simctl', 'create']:
                        events.append('create')
                        return 'A1B2C3D4-E5F6-4789-ABCD-EF0123456789'
                    if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
                    if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice'
                    return 'version'

                def native(command, **kwargs):
                    if command[:2] == ['git', 'archive']:
                        with tarfile.open(command[4], 'w') as archive:
                            archive.add(source / 'apps', arcname='apps')
                    if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                        return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
                    return subprocess.CompletedProcess(command, 0, '', '')

                def run(command, *, cwd, env, log, **kwargs):
                    if command[0] == 'xcodebuild':
                        built = Path(command[command.index('-derivedDataPath') + 1]) / 'Build/Products/Release-iphonesimulator/Form.app'
                        built.mkdir(parents=True)
                        (built / 'main.jsbundle').write_text('bundle')
                        (built / 'Form').write_bytes(b'executable')
                    elif command[0] == 'ditto':
                        Path(command[-1]).write_text('archive fixture')
                    elif command[:3] == ['xcrun', 'simctl', 'boot']:
                        events.append('boot')
                    elif command[:3] == ['xcrun', 'simctl', 'bootstatus']:
                        events.append('bootstatus')
                    elif command[:3] == ['xcrun', 'simctl', 'shutdown']:
                        events.append('shutdown')
                    elif command[:3] == ['xcrun', 'simctl', 'install']:
                        events.append('install')
                    return 0

                actual_hash = ci.sha256
                def digest(path):
                    data = path.read_bytes() if path.is_file() else b''
                    return ci.TEMPLATE_SHA256 if data == b'pinned template' else actual_hash(path)

                with patch.object(ci, 'capture', side_effect=capture), patch.object(ci, 'run', side_effect=run), \
                     patch.object(ci.subprocess, 'run', side_effect=native), patch.object(ci.sys, 'platform', 'darwin'), \
                     patch.object(ci.urllib.request, 'urlretrieve', side_effect=lambda u, p: Path(p).write_bytes(b'pinned template')), \
                     patch.object(ci, 'sha256', side_effect=digest), patch.object(ci.time, 'sleep'), \
                     patch.object(ci, 'write_simulator_disabled_jobs', side_effect=lambda d: events.append('disabled')), \
                     patch.object(ci, 'restore_simulator_image', side_effect=lambda **kw: (events.append('restore'), scenario == 'warm-hit')[1]), \
                     patch.object(ci, 'save_simulator_image', side_effect=lambda **kw: events.append('save')), \
                     patch.object(ci, 'check_launch'), redirect_stdout(io.StringIO()):
                    ci.build(args)

                manifest = json.loads((output / 'manifest.json').read_text())
                self.assertIn('sim_image_restore_seconds', manifest['cache'])
                if scenario == 'seed-miss':
                    self.assertEqual(manifest['cache']['sim_image_cache'], 'saved')
                    self.assertEqual(events, ['create', 'restore', 'disabled', 'boot', 'bootstatus',
                                              'shutdown', 'save', 'disabled', 'boot', 'bootstatus', 'install'])
                elif scenario == 'pr-miss':
                    self.assertEqual(manifest['cache']['sim_image_cache'], 'miss')
                    self.assertEqual(events, ['create', 'restore', 'disabled', 'boot', 'bootstatus', 'install'])
                else:
                    self.assertEqual(manifest['cache']['sim_image_cache'], 'hit')
                    self.assertEqual(events, ['create', 'restore', 'disabled', 'boot', 'bootstatus', 'install'])


if __name__ == '__main__':
    unittest.main()
