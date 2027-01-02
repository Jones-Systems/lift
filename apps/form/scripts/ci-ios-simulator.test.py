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
V5_BASE_DRIVER_SHA256 = '955028fc9a59659a60bad77556f88b11a06c11582cf934405c7b6492a45e071c'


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
        without_build_gate(self)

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

    def test_cleanup_failure_preserves_original_error_and_fails_success(self):
        manifest = {}
        with patch.object(ci.subprocess, 'run', side_effect=OSError('rm unavailable')), \
             patch.object(ci.shutil, 'rmtree', side_effect=OSError('cleanup denied')):
            with self.assertRaisesRegex(ValueError, 'original'):
                with ci.owned_scratch(self.parent, manifest):
                    raise ValueError('original')
        self.assertEqual(manifest['cleanup_errors'], ['cleanup denied'])
        with patch.object(ci.subprocess, 'run', side_effect=OSError('rm unavailable')), \
             patch.object(ci.shutil, 'rmtree', side_effect=OSError('cleanup denied')):
            with self.assertRaisesRegex(OSError, 'cleanup denied'):
                with ci.owned_scratch(self.parent, {}):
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

    def test_unverified_or_dead_process_fails_despite_screenshot_or_launchctl(self):
        cases = [
            ('dead_launchctl', '-\t-6\tUIKitApplication:com.jonessystems.form.private\n', None, 1),
            ('live_launchctl_malformed_ps', '123 0 UIKitApplication:com.jonessystems.form.private\n',
             'malformed process evidence\n', None),
        ]
        for case, proc_list, ps_output, fallback in cases:
            with self.subTest(case=case):
                calls = []
                def probe(command, *, name, **kwargs):
                    calls.append(name)
                    if name == 'screenshot':
                        Path(command[-1]).write_bytes(b'\x89PNG\r\n\x1a\nimage fixture')
                        return 0
                    if name == 'processes':
                        (self.parent / 'processes.log').write_text(proc_list)
                        return 0
                    if name == 'app-process' and ps_output is not None:
                        (self.parent / 'app-process.log').write_text(ps_output)
                        return 0
                    return fallback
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
            with redirect_stdout(io.StringIO()):
                ci.check_launch(device='own-device', bundle_id='com.jonessystems.form.private', pid='123',
                                launch_epoch=1, built=self.parent / 'Form.app', cwd=self.parent,
                                env={}, output=self.parent, manifest=manifest)
        self.assertEqual(manifest['app_process']['state'], 'alive')
        self.assertIn('screenshot_sha256', manifest)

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
                    args.cache_root = self.parent / (case + '-cache')
                    template = args.cache_root / 'expo-template' / Path(ci.TEMPLATE_URL).name
                    template.parent.mkdir(parents=True)
                    template.write_bytes(b'template fixture')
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
                def install_maestro(*args, **kwargs):
                    calls.append(['install-maestro'])
                    self.assertIs(kwargs['cache_write'], False)
                    return Path('/owned/maestro')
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
                            self.assertNotIn('node-metro-shim', (cwd / 'ios/.xcode.env.local').read_text())
                            metro = Path(env['TMPDIR']) / 'metro-cache'
                            metro.mkdir()
                            (metro / 'synthetic-transform').write_bytes(b'http://127.0.0.1:47621')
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
                    if path.name in ('expo-template.tgz', Path(ci.TEMPLATE_URL).name):
                        return '6b19d4235ab57c66fac699de7a2c57fe0ea277bf8a355ed45b2a37258bd93366'
                    return actual_hash(path)
                with patch.object(ci, 'capture', side_effect=capture), patch.object(ci, 'run', side_effect=run), \
                     patch.object(ci.subprocess, 'run', side_effect=native), patch.object(ci.sys, 'platform', 'darwin'), \
                     patch.object(ci.urllib.request, 'urlretrieve'), patch.object(ci, 'sha256', side_effect=digest), \
                     patch.object(ci.time, 'sleep'), patch.object(ci, 'check_launch') as launch, \
                     patch.object(ci, 'write_simulator_disabled_jobs') as write_disabled, \
                     patch.object(ci, 'react_native_cache_dir', return_value=self.parent / 'rn-cache'), \
                     patch.object(ci, 'verify_simulator_disabled_jobs', return_value=84), \
                     patch.object(ci.e2e, 'install_maestro', side_effect=install_maestro), \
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
                    boot_index = next(i for i, c in enumerate(calls) if c[:3] == ['xcrun', 'simctl', 'boot'])
                    self.assertLess(calls.index(['install-maestro']), boot_index)
                    self.assertEqual(journeys.call_args.kwargs['maestro_binary'], Path('/owned/maestro'))
                    self.assertEqual(manifest['cache']['metro_cache'], 'disabled')
                    self.assertFalse((args.cache_root / 'metro-cache').exists())
                    self.assertNotIn('metro_cache_saved_files', manifest['cache'])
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
        valid = macho_fixture(xml, der)
        (built / 'Form').write_bytes(valid)
        for expected in (None, b'', b'x' * 65537, NATIVE_DER[:-1] + b'x'):
            with self.subTest(expected_size=None if expected is None else len(expected)):
                manifest = {}
                with patch.object(ci, 'run') as run, self.assertRaises(RuntimeError):
                    ci.verify_e2e_simulator(built, expected_der=expected, cwd=self.parent,
                                            env={}, output=self.parent, manifest=manifest)
                run.assert_not_called()
                self.assertFalse(manifest['signing_verified'])
                self.assertEqual((built / 'Form').read_bytes(), valid)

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

    def test_e2e_signature_commands_record_diagnostics_first_and_fail_unverified(self):
        built = self.parent / 'Form.app'
        built.mkdir()
        info = plistlib.dumps(APP_INFO)
        data = macho_fixture(plistlib.dumps(EXPECTED_ENTITLEMENTS), NATIVE_DER)
        (built / 'Form').write_bytes(data)
        (built / 'Info.plist').write_bytes(info)
        for failing in (None, '--verify', '--display'):
            with self.subTest(failing=failing):
                manifest = {}
                def run(command, **kwargs):
                    self.assertEqual(command[0], 'codesign')
                    self.assertFalse(manifest['signing_verified'])
                    for name, original in [('diagnostic-Form-executable.bin', data),
                                           ('diagnostic-Form-Info.plist', info)]:
                        path = self.parent / name
                        self.assertEqual(path.read_bytes(), original)
                        self.assertEqual(manifest['diagnostic_files_sha256'][name], ci.sha256(path))
                    if '--verify' in command:
                        self.assertEqual(command, ['codesign', '--verify', '--strict', '--ignore-resources',
                                                   str(built / 'Form')])
                    if failing and failing in command:
                        raise subprocess.CalledProcessError(1, command)
                    return 0
                with patch.object(ci, 'run', side_effect=run):
                    if failing:
                        with self.assertRaises(subprocess.CalledProcessError):
                            ci.verify_e2e_simulator(built, expected_der=NATIVE_DER, cwd=self.parent,
                                                    env={}, output=self.parent, manifest=manifest)
                    else:
                        ci.verify_e2e_simulator(built, expected_der=NATIVE_DER, cwd=self.parent,
                                                env={}, output=self.parent, manifest=manifest)
                self.assertEqual(manifest['signing_verified'], failing is None)
                if failing:
                    self.assertEqual(manifest['signing'], 'linker-ad-hoc-simulator-unverified')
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
        wrong_xml = plistlib.dumps({'application-identifier': 'other.app'})
        with patch.object(ci.plistlib, 'dumps', return_value=wrong_xml), patch.object(ci, 'run') as run:
            manifest = {}
            with self.assertRaisesRegex(RuntimeError, 'XML encoder input mismatch'):
                with ci.owned_scratch(self.parent, manifest) as scratch:
                    ci.prepare_e2e_entitlements(app=self.parent, scratch=scratch, env={},
                                                output=self.parent, manifest=manifest)
            run.assert_not_called()
            self.assertFalse(Path(manifest['scratch_root']).exists())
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

    def test_cleanup_proves_removal_immediately_or_after_delete_timeout(self):
        with self.subTest('prompt'):
            manifest, calls, _ = self.cleanup({}, [False])
            self.assertEqual([c[0][2] for c in calls], ['shutdown', 'delete', 'list'])
            self.assertEqual([c[1] for c in calls[:2]], [120, 120])
            self.assertTrue(manifest['simulator_removed'])
            self.assertNotIn('cleanup_errors', manifest)
            self.assertNotIn('simulator_cleanup_timeouts', manifest)
        with self.subTest('delete_timeout_disappears'):
            manifest, calls, sleep = self.cleanup({'delete': 'timeout'}, [True, True, False])
            self.assertEqual([c[0][2] for c in calls], ['shutdown', 'delete', 'list', 'list', 'list'])
            self.assertEqual(sleep.call_count, 2)
            self.assertTrue(manifest['simulator_removed'])
            self.assertNotIn('cleanup_errors', manifest)
            self.assertEqual(len(manifest['simulator_cleanup_timeouts']), 1)
            self.assertTrue(manifest['simulator_cleanup_timeouts'][0].startswith('delete: '))

    def test_unconfirmed_or_failed_cleanup_records_errors(self):
        with self.subTest('still_listed'):
            with patch.object(ci, 'SIMULATOR_REMOVAL_CONFIRM_SECONDS', 0):
                manifest, _, _ = self.cleanup({'delete': 'timeout'}, [True])
            self.assertFalse(manifest['simulator_removed'])
            self.assertEqual(len(manifest['cleanup_errors']), 2)
            self.assertTrue(manifest['cleanup_errors'][0].startswith('delete: '))
            self.assertIn('device still listed', manifest['cleanup_errors'][1])
        with self.subTest('unknown_listing'):
            with patch.object(ci, 'SIMULATOR_REMOVAL_CONFIRM_SECONDS', 0):
                manifest, _, _ = self.cleanup({}, [None])
            self.assertFalse(manifest['simulator_removed'])
            self.assertIn('removal could not be confirmed', manifest['cleanup_errors'][0])
        with self.subTest('command_failure'):
            manifest, _, _ = self.cleanup({'shutdown': 1}, [False])
            self.assertTrue(manifest['simulator_removed'])
            self.assertEqual(manifest['cleanup_errors'], ['shutdown: shutdown refused'])

    def test_cancelled_cleanup_is_brief_and_reports_timeouts(self):
        with patch.object(ci, '_cleanup_simulator_state_dirs') as clean_dirs:
            manifest, calls, sleep = self.cleanup({'delete': 'timeout'}, [False], cancelled=True)
        self.assertEqual([(c[0][2], c[1]) for c in calls], [('shutdown', 1), ('delete', 1)])
        sleep.assert_not_called()
        self.assertNotIn('simulator_removed', manifest)
        self.assertFalse(manifest['simulator_state_dirs_cleaned'])
        clean_dirs.assert_not_called()
        self.assertTrue(manifest['cleanup_errors'][0].startswith('delete: '))

    def test_cleanup_removes_state_dirs_only_after_positive_udid_absence(self):
        with patch.object(ci, '_cleanup_simulator_state_dirs') as clean_dirs:
            manifest, _, _ = self.cleanup({}, [False])
            self.assertTrue(manifest['simulator_state_dirs_cleaned'])
            clean_dirs.assert_called_once_with('owned-device')
        with patch.object(ci, '_cleanup_simulator_state_dirs') as clean_dirs:
            calls = []
            def already_down(command, **kwargs):
                calls.append(command[2])
                if command[2] == 'shutdown':
                    return subprocess.CompletedProcess(
                        command, 149, '',
                        'Unable to shutdown device in current state: Shutdown',
                    )
                if command[2] == 'list':
                    return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
                return subprocess.CompletedProcess(command, 0, '', '')
            manifest = {}
            with patch.object(ci.subprocess, 'run', side_effect=already_down):
                ci.cleanup_simulator('owned-device', manifest, cancelled=False)
            self.assertEqual(calls, ['shutdown', 'delete', 'list'])
            self.assertTrue(manifest['simulator_removed'])
            self.assertNotIn('cleanup_errors', manifest)
            clean_dirs.assert_called_once_with('owned-device')
        with patch.object(ci, '_cleanup_simulator_state_dirs') as clean_dirs, \
             patch.object(ci, 'SIMULATOR_REMOVAL_CONFIRM_SECONDS', 0):
            manifest, _, _ = self.cleanup({}, [True])
            self.assertFalse(manifest['simulator_state_dirs_cleaned'])
            clean_dirs.assert_not_called()
        with patch.object(ci, '_cleanup_simulator_state_dirs') as clean_dirs, \
             patch.object(ci, 'SIMULATOR_REMOVAL_CONFIRM_SECONDS', 0):
            manifest, _, _ = self.cleanup({}, [None])
            self.assertFalse(manifest['simulator_state_dirs_cleaned'])
            clean_dirs.assert_not_called()


class CacheTests(unittest.TestCase):
    """Caches change where verified downloads and compiler results live, never products."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='form-ci-cache-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.parent = Path(self.temp.name)
        without_build_gate(self)

    def launch(self, case, *, cache=None, jobs=None, read_only=False, metro_transform=None,
               gate=None, refused=None):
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
                               scratch_parent=str(self.parent), sha='b' * 40, cache_read_only=read_only)
        if cache is not None:
            args.cache_root = str(cache)
        if jobs is not None:
            args.jobs = jobs
        seen = {'downloads': 0, 'gated': []}
        def unwrap(command):
            if gate is None or command[0] != gate:
                return command
            seen['gated'].append(command)
            label = command[command.index('--label') + 1]
            if label == refused:
                raise ci.BuildGateWaiting(command)
            if command[1] == 'sim-boot':
                return ['xcrun', 'simctl', 'bootstatus', command[-1], '-b']
            return command[command.index('--') + 1:]
        def capture(command, **kwargs):
            command = unwrap(command)
            if command[:2] == ['git', 'rev-parse']: return args.sha
            if command[:2] == ['git', 'status']: return ''
            if command == ['uname', '-m']: return 'arm64'
            if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
            if command[:2] == ['xcrun', 'lipo']: return 'arm64'
            if command[:3] == ['xcrun', 'simctl', 'create']: return 'owned-device'
            if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
            if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice'
            return 'version'
        def native(command, **kwargs):
            if command[:2] == ['git', 'archive']:
                with tarfile.open(command[4], 'w') as archive:
                    archive.add(source / 'apps', arcname='apps')
            if command[:3] == ['/bin/cp', '-cR', '-P']:
                ci.copy_regular_tree(Path(command[3]), Path(command[4]))
            if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
            return subprocess.CompletedProcess(command, 0, '', '')
        def run(command, *, cwd, env, log, **kwargs):
            command = unwrap(command)
            if command[:2] == ['npm', 'ci']:
                seen['npm_ci'] = command
                seen['npm_cache'] = env['npm_config_cache']
                seen['pods_home'] = env['CP_HOME_DIR']
                seen['pods_cache'] = env['CP_CACHE_DIR']
                seen['has_cp_repos_dir'] = 'CP_REPOS_DIR' in env
            if command[:2] == ['pod', 'install']:
                seen['expo_precompiled_flavor'] = env.get('EXPO_PRECOMPILED_FLAVOR')
                log.touch()
                (cwd.parent / 'package.json').write_text('{"scripts":{"ios":"expo run:ios"}}')
            if command[:3] == ['xcrun', 'simctl', 'boot']:
                seen['simctl_boot'] = command
            if command[0] == 'xcodebuild':
                seen['xcodebuild'] = command
                seen['xcode_env_local'] = (cwd / 'ios/.xcode.env.local').read_text()
                if metro_transform is not None:
                    entry = Path(seen['scratch']) / 'metro-cache/ab/entry'
                    entry.parent.mkdir(parents=True, exist_ok=True)
                    entry.write_bytes(metro_transform)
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
        rn_home = self.parent / (case + '-rn-cache')
        action_output = self.parent / (case + '-outputs')
        action_output.touch()
        with patch.object(ci, 'capture', side_effect=capture), patch.object(ci, 'run', side_effect=run), \
             patch.object(ci.subprocess, 'run', side_effect=native), patch.object(ci.sys, 'platform', 'darwin'), \
             patch.object(ci.urllib.request, 'urlretrieve', side_effect=retrieve), \
             patch.object(ci, 'sha256', side_effect=digest), patch.object(ci, 'owned_scratch', side_effect=scratch), \
             patch.object(ci, 'write_simulator_disabled_jobs'), \
             patch.object(ci, 'find_build_gate', return_value=gate), \
             patch.object(ci, 'verify_simulator_disabled_jobs', return_value=84), \
             patch.object(ci, 'react_native_cache_dir', return_value=rn_home), \
             patch.object(ci.time, 'sleep'), patch.object(ci, 'check_launch'), \
             patch.dict(os.environ, {'GITHUB_STEP_SUMMARY': str(self.parent / (case + '-summary.md')),
                                     'GITHUB_OUTPUT': str(action_output)}), \
             redirect_stdout(io.StringIO()):
            ci.build(args)
        seen['action_output'] = action_output.read_text()
        return json.loads((output / 'manifest.json').read_text()), seen

    def test_metro_export_requires_new_nonempty_files_in_only_the_current_namespace(self):
        cache = self.parent / 'cache'
        root = cache / 'metro-cache'
        (root / 'old').mkdir(parents=True)
        (root / 'old/entry').write_bytes(b'stale')
        manifest, seen = self.launch('missing', cache=cache)
        self.assertEqual(seen['action_output'], '')
        self.assertEqual(manifest['cache']['metro_cache_restored_files'], 0)
        _, seen = self.launch('empty', cache=cache, metro_transform=b'')
        self.assertEqual(seen['action_output'], '')
        manifest, seen = self.launch('populated', cache=cache, metro_transform=b'transform')
        namespace = manifest['cache']['metro_cache_namespace']
        self.assertEqual(namespace, ci.compute_metro_cache_namespace(self.parent / 'populated-source/apps/form'))
        self.assertEqual(seen['action_output'], f'metro_export={namespace}\n')
        _, seen = self.launch('read-only', cache=cache, read_only=True, metro_transform=b'another')
        self.assertEqual(seen['action_output'], '')
        directory = root / namespace
        self.assertFalse(ci.metro_export_ready(directory, 0))
        self.assertFalse(ci.metro_export_ready(directory, 2))
        (directory / 'link').symlink_to(directory / 'ab/entry')
        self.assertFalse(ci.metro_export_ready(directory, 1))
        (directory / 'link').unlink()
        (root / 'stale').mkdir()
        self.assertFalse(ci.metro_export_ready(directory, 1))

    def test_download_and_compiler_outputs_require_populated_archives(self):
        cache = self.parent / 'cache'
        manifest, seen = self.launch('empty', cache=cache)
        self.assertEqual(seen['action_output'], '')
        for key in ('downloads_ready', 'compiler_ready', 'prebuilt_pods_ready'):
            self.assertIs(manifest['cache'][key], False)
        compiler = cache / 'xcode-cas/data'
        compiler.touch()
        (cache / 'xcode-cas/link').symlink_to(cache / 'expo-template' / Path(ci.TEMPLATE_URL).name)
        (cache / 'npm/_logs').mkdir()
        (cache / 'npm/_logs/install.log').write_text('not a package')
        (cache / 'cocoapods/Pods').mkdir()
        (cache / 'cocoapods/Pods/VERSION').write_text('1.17')
        (cache / 'react-native/core.tar.gz.sha1').write_text('checksum')
        _, seen = self.launch('metadata-only', cache=cache)
        self.assertEqual(seen['action_output'], '')
        compiler.write_bytes(b'object')
        (cache / 'xcode-cas/link').unlink()
        parts = ('npm/_cacache/content-v2/sha512/package', 'cocoapods/Pods/Release/archive',
                 'react-native/core.tar.gz')
        for rel in parts:
            path = cache / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b'payload')
        _, seen = self.launch('full', cache=cache)
        self.assertEqual(set(seen['action_output'].splitlines()), {'downloads_ready=true', 'compiler_ready=true'})
        _, seen = self.launch('consumer', cache=cache, read_only=True)
        self.assertEqual(seen['action_output'], '')
        for rel in parts:
            path = cache / rel
            path.write_bytes(b'')
            self.assertFalse(ci.downloads_export_ready(cache), rel)
            path.write_bytes(b'payload')
        template = cache / 'expo-template' / Path(ci.TEMPLATE_URL).name
        with patch.object(ci, 'TEMPLATE_SHA256', ci.sha256(template)):
            self.assertTrue(ci.downloads_export_ready(cache))
            template.write_bytes(b'tampered')
            self.assertFalse(ci.downloads_export_ready(cache))

    def test_pod_output_revalidates_all_generations_and_expected_jsi_slice(self):
        cache = self.parent / 'cache'
        hashes = {pod: 'a' * 64 for pod in ci.PREBUILT_PODS}
        derived = self.parent / 'derived'
        for pod in hashes:
            archive = derived / 'Build/Products/Release-iphonesimulator' / pod / f'lib{pod}.a'
            archive.parent.mkdir(parents=True)
            archive.write_bytes(ci.BSD_ARCHIVE_MAGIC + pod.encode())
        with patch.object(ci, 'run'):
            self.assertEqual(ci.save_prebuilt_pods_cache(
                cache=cache, derived=derived, pod_hashes=hashes, hit_pods=set(), cwd=self.parent,
                env={}, output=self.parent, manifest={}), len(ci.PREBUILT_PODS))
        jsi_hash = 'b' * 64
        built = (self.parent / 'node_modules/expo-modules-jsi/apple/Products/ExpoModulesJSI.xcframework'
                 / ci.EXPO_MODULES_JSI_SLICE_ID)
        (built / 'ExpoModulesJSI.framework').mkdir(parents=True)
        (built / '.build-hash').write_text(jsi_hash)
        (built / 'ExpoModulesJSI.framework/ExpoModulesJSI').write_bytes(self._arm64_sim_macho())
        with patch.object(ci, 'capture', return_value='arm64'):
            self.assertTrue(ci.save_expo_modules_jsi_cache(app=self.parent, cache=cache))
        # Counts alone would accept a stale or damaged generation after restore.
        with patch.object(ci, 'restore_prebuilt_pods_cache', return_value=(hashes, set(hashes))), \
             patch.object(ci, 'compute_expo_modules_jsi_hash', return_value=jsi_hash) as expected:
            _, seen = self.launch('complete', cache=cache)
            self.assertEqual(seen['action_output'], 'prebuilt_pods_ready=true\n')
            expected.return_value = 'c' * 64
            _, seen = self.launch('stale-jsi', cache=cache)
            self.assertEqual(seen['action_output'], '')
            expected.return_value = jsi_hash
            archive = cache / 'prebuilt-pods/RNSVG' / hashes['RNSVG'] / 'libRNSVG.a'
            original = archive.read_bytes()
            archive.unlink()
            _, seen = self.launch('missing-pod', cache=cache)
            self.assertEqual(seen['action_output'], '')
            archive.write_bytes(original + b'tampered')
            _, seen = self.launch('corrupt-pod', cache=cache)
            self.assertEqual(seen['action_output'], '')
            archive.write_bytes(original)
            (cache / 'expo-modules-jsi' / ci.EXPO_MODULES_JSI_SLICE_ID / 'slice/.build-hash').write_text('bad')
            _, seen = self.launch('corrupt-jsi', cache=cache)
            self.assertEqual(seen['action_output'], '')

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
        # Without build-gate (CI, Linux) nothing is queued and no setting is added.
        self.assertEqual(seen['gated'], [])
        self.assertNotIn('build_gate', manifest)
        self.assertNotIn('SWIFT_USE_PARALLEL_WHOLE_MODULE_OPTIMIZATION=NO', command)

    def test_heavy_steps_queue_through_build_gate(self):
        gate = '/installed/build-gate'
        manifest, seen = self.launch('gated', jobs=2, gate=gate)
        self.assertEqual(manifest['status'], 'passed')
        self.assertTrue(manifest['build_gate'])
        pods, build, create, boot = seen['gated']
        self.assertEqual(pods, [gate, 'run', '--label', 'Lift iOS pod install', '--', 'pod', 'install'])
        self.assertEqual(build[:8], [gate, 'run', '--label', 'Lift iOS xcodebuild', '--max-jobs', '2',
                                     '--', 'xcodebuild'])
        self.assertEqual(build[build.index('-jobs') + 1], '{jobs}')
        self.assertEqual(build[-2:], ['SWIFT_USE_PARALLEL_WHOLE_MODULE_OPTIMIZATION=NO', 'build'])
        self.assertEqual(create[:7], [gate, 'run', '--label', 'Lift simulator create', '--', 'xcrun', 'simctl'])
        self.assertEqual(boot, [gate, 'sim-boot', '--label', 'Lift simulator boot',
                                '--run-timeout', '600', 'owned-device'])
        self.assertNotIn('simctl_boot', seen)

    def test_no_room_is_reported_as_waiting_not_as_a_failed_build(self):
        with self.assertRaisesRegex(ci.BuildGateWaiting, 'waiting for room, build did not start'):
            self.launch('refused', gate='/installed/build-gate', refused='Lift iOS xcodebuild')
        manifest = json.loads((self.parent / 'refused-evidence/manifest.json').read_text())
        self.assertEqual(manifest['status'], 'waiting-for-room')
        self.assertIn('waiting for room, build did not start', manifest['error'])
        self.assertTrue(manifest['scratch_removed'])

    def test_cache_root_shares_only_verified_inputs_and_compiler_results(self):
        cache = self.parent / 'cache'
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
        self.assertEqual(manifest['cache']['metro_cache'], 'cold')
        self.assertIn('node-metro-shim', seen['xcode_env_local'])
        self.assertEqual(manifest['xcodebuild_jobs'], 2)
        self.assertEqual(manifest['build_telemetry']['cache_hit_remarks'], 1)
        self.assertTrue(manifest['scratch_removed'])
        cached_template = cache / 'expo-template' / Path(ci.TEMPLATE_URL).name
        self.assertEqual(cached_template.read_bytes(), b'pinned template')
        summary = (self.parent / 'cold-summary.md').read_text()
        self.assertIn('"xcodebuild_jobs": 2', summary)
        # A second run reuses the byte-verified template without downloading and restores warm namespaced Metro cache.
        metro_ns = manifest['cache']['metro_cache_namespace']
        self.assertRegex(metro_ns, r'^[0-9a-f]{16}$')
        (cache / 'metro-cache' / metro_ns / 'ab').mkdir(parents=True)
        (cache / 'metro-cache' / metro_ns / 'ab/entry1').write_bytes(b'cached-transform')
        (cache / 'metro-cache' / 'stale-ns').mkdir(parents=True)
        (cache / 'metro-cache' / 'stale-ns/old').write_bytes(b'stale')
        with patch.object(ci, 'save_prebuilt_pods_cache') as pods, patch.object(ci, 'save_expo_modules_jsi_cache') as jsi:
            read, _ = self.launch('read', cache=cache, jobs=2, read_only=True)
            self.assertEqual(read['cache']['metro_cache'], 'warm')
            self.assertNotIn('metro_cache_saved_files', read['cache'])
            self.assertTrue((cache / 'metro-cache' / 'stale-ns/old').exists())
            pods.assert_not_called()
            jsi.assert_not_called()
        manifest, seen = self.launch('warm', cache=cache, jobs=2)
        self.assertEqual(manifest['cache']['expo_template'], 'hit')
        self.assertEqual(seen['downloads'], 0)
        self.assertEqual(manifest['cache']['metro_cache'], 'warm')
        self.assertEqual(manifest['cache']['metro_cache_namespace'], metro_ns)
        self.assertEqual(manifest['cache']['metro_cache_restored_files'], 1)
        self.assertFalse((cache / 'metro-cache' / 'stale-ns').exists())
        self.assertIn('node-metro-shim', seen['xcode_env_local'])
        # A tampered cached template is rejected and replaced by a verified download.
        cached_template.write_bytes(b'tampered')
        downloads, template_manifest = [], {}
        scratch = self.parent / 'tampered-scratch'
        scratch.mkdir()
        actual_hash = ci.sha256
        def retrieve(url, path):
            self.assertEqual(url, ci.TEMPLATE_URL)
            downloads.append(url)
            Path(path).write_bytes(b'pinned template')
        def digest(path):
            data = path.read_bytes() if path.is_file() else b''
            return ci.TEMPLATE_SHA256 if data == b'pinned template' else actual_hash(path)
        with patch.object(ci.urllib.request, 'urlretrieve', side_effect=retrieve), \
             patch.object(ci, 'sha256', side_effect=digest):
            returned = ci.cached_template(cache, scratch, template_manifest)
        self.assertEqual(len(downloads), 1)
        self.assertEqual(template_manifest['cache']['expo_template'], 'miss')
        self.assertEqual(returned.read_bytes(), b'pinned template')
        self.assertEqual(cached_template.read_bytes(), b'pinned template')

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
                    if command[:2] == ['pod', 'install']:
                        log.touch()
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
                     patch.object(ci, 'verify_simulator_disabled_jobs', side_effect=lambda d, **kw: (order.append('verify-disabled'), 84)[1]), \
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
                    self.assertEqual(order[0], 'xcodebuild')
                    self.assertEqual(order[-1], 'simctl-boot')
                    self.assertEqual(set(order[1:4]), {'ditto', 'simctl-create', 'write-disabled-plist'})
                    self.assertLess(order.index('simctl-create'), order.index('write-disabled-plist'))
                    self.assertEqual(manifest['simulator_udid'], 'seq-device')
                    self.assertTrue(manifest['simulator_removed'])
                    self.assertEqual(cleanup_calls, [
                        ['xcrun', 'simctl', 'shutdown', 'seq-device'],
                        ['xcrun', 'simctl', 'delete', 'seq-device'],
                        ['xcrun', 'simctl', 'list', 'devices', '-j'],
                    ])
                else:
                    self.assertEqual(order[0], 'xcodebuild')
                    self.assertEqual(set(order[1:4]), {'ditto', 'simctl-create', 'write-disabled-plist'})
                    self.assertLess(order.index('simctl-create'), order.index('write-disabled-plist'))
                    self.assertEqual(order[4:], ['simctl-boot', 'simctl-bootstatus', 'verify-disabled',
                                                 'simctl-install', 'simctl-launch'])
                    self.assertEqual(manifest['simulator_disabled_jobs_count'], len(ci.SLIM_SIMULATOR_DISABLED_JOBS))

    def test_slim_simulator_disabled_jobs_keep_core_daemons_enabled(self):
        jobs = ci.SLIM_SIMULATOR_DISABLED_JOBS
        self.assertEqual(len(jobs), 84)
        self.assertEqual(len(set(jobs)), len(jobs))
        self.assertNotIn('com.apple.sleepd', jobs)
        self.assertNotIn('com.apple.nanoregistryd', jobs)
        self.assertNotIn('com.apple.assistantd', jobs)
        self.assertNotIn('com.apple.gamed', jobs)
        for label in jobs:
            self.assertTrue(label.startswith('com.apple.'), label)
        lower_jobs = {label.lower() for label in jobs}
        for core in ('springboard', 'backboardd', 'runningboardd', 'containermanagerd',
                     'mobile.installd', 'lsd', 'securityd', 'trustd', 'tccd',
                     'nsurlsessiond', 'akd', 'storekitd', 'healthd', 'usernotificationsd',
                     'inputui', 'accessibilityuiserver', 'splashboard', 'purplebuddy.budd',
                     'assistantd', 'gamed'):
            self.assertFalse(any(item == 'com.apple.' + core or item.endswith('.' + core) for item in lower_jobs), core)
        cmd = ci.simulator_boot_command('dev-123')
        self.assertEqual(cmd[:4], ['xcrun', 'simctl', 'boot', 'dev-123'])
        self.assertEqual(cmd[4:], ['--disabledJob=' + label for label in jobs])

    def install_pods_with(self, *installs):
        """Run install_pods over a stub pod that prints one line of `installs` per attempt."""
        ios = self.parent / 'ios'
        tools = self.parent / 'pod-tools'
        ios.mkdir()
        tools.mkdir()
        (tools / 'lines').write_text(''.join(line + '\n' for line in installs))
        pod = tools / 'pod'
        # Like CocoaPods, it leaves Pods and Podfile.lock behind, and reports what it found there.
        pod.write_text('#!/bin/sh\n'
                       f'echo "$(ls | tr "\\n" " ")" >> "{tools}/found"\n'
                       f'sed -n "$(wc -l < "{tools}/found" | tr -d " ")p" "{tools}/lines"\n'
                       'mkdir -p Pods && touch Pods/generated Podfile.lock\n')
        pod.chmod(0o755)
        try:
            with patch.dict(os.environ, {'PATH': f'{tools}:{os.environ["PATH"]}'}), \
                 patch.object(ci.time, 'sleep') as sleep, redirect_stdout(io.StringIO()):
                ci.install_pods(ios, gate=None, env=dict(os.environ), log=self.parent / 'pods.log')
        finally:
            self.pod_found = [line.split() for line in (tools / 'found').read_text().splitlines()]
            self.pod_waits = [call.args[0] for call in sleep.call_args_list]
        return ios

    PODS_READY = '[ReactNativeDependencies] Building from source: false'
    PODS_MISSED = '[ReactNativeDependencies] No prebuilt artifacts found, reverting to building from source.'

    def test_pod_install_runs_once_when_the_ready_made_libraries_are_found(self):
        self.install_pods_with(self.PODS_READY)
        self.assertEqual(self.pod_found, [[]])
        self.assertEqual(self.pod_waits, [])

    def test_pod_install_starts_clean_again_after_a_missed_library(self):
        ios = self.install_pods_with(self.PODS_MISSED, self.PODS_READY)
        self.assertEqual(self.pod_found, [[], []])
        self.assertEqual(self.pod_waits, [10])
        self.assertTrue((ios / 'Podfile.lock').is_file())

    def test_pod_install_stops_before_building_when_a_library_stays_missed(self):
        with self.assertRaisesRegex(RuntimeError, 'could not reach its ready-made libraries on Maven after 3 tries'):
            self.install_pods_with(*[self.PODS_MISSED] * 3)
        self.assertEqual(self.pod_found, [[], [], []])
        self.assertEqual(self.pod_waits, [10, 30])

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

    def _arm64_sim_macho(self, *, cputype=0x0100000c, platform=7):
        # Minimal thin 64-bit Mach-O with one LC_BUILD_VERSION load command (24 bytes).
        lc_build = struct.pack('<6I', 0x32, 24, platform, 0x001b0000, 0x001b0000, 0)
        header = struct.pack('<8I', 0xfeedfacf, cputype, 0, 6, 1, len(lc_build), 0, 0)
        return header + lc_build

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
            '  RN_ROOT="$(node -p "..." 2>/dev/null \\\n'
            '    || echo "${PODS_ROOT}/../../node_modules/react-native")"\n'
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
        self.assertIn('(cd "${PODS_ROOT}/../../node_modules/react-native" && pwd)', patched)
        self.assertNotIn('dwarf-with-dsym', patched)
        # Second call gracefully returns False (already patched / no matching line).
        self.assertFalse(ci.patch_expo_modules_jsi_script(app, jobs=2))

        cache = self.parent / 'jsi-cache'
        (cache / 'expo-modules-jsi').mkdir(parents=True)
        output = self.parent / 'jsi-out'
        output.mkdir()
        arm64_sim = self._arm64_sim_macho()
        device_ios = self._arm64_sim_macho(platform=2)
        x86_64_sim = self._arm64_sim_macho(cputype=0x01000007, platform=7)

        def fake_capture(cmd, **kwargs):
            if cmd[:2] == ['xcrun', 'lipo']:
                return 'arm64'
            return 'Apple Swift version 6.3'

        with patch.object(ci, 'capture', side_effect=fake_capture):
            expected = ci.compute_expo_modules_jsi_hash(app=app, env={}, output=output)
            self.assertRegex(expected, r'^[0-9a-f]{64}$')
            manifest = {}
            self.assertFalse(ci.restore_expo_modules_jsi_cache(
                app=app, cache=cache, env={}, output=output, manifest=manifest))
            self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'miss')

            built_slice = pkg / 'Products/ExpoModulesJSI.xcframework' / ci.EXPO_MODULES_JSI_SLICE_ID
            (built_slice / 'ExpoModulesJSI.framework').mkdir(parents=True)
            (built_slice / '.build-hash').write_text(expected + '\n')

            # Reject non-arm64 or device-platform slices before saving.
            for bad_bin in (b'not-macho', device_ios, x86_64_sim):
                (built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').write_bytes(bad_bin)
                self.assertFalse(ci.save_expo_modules_jsi_cache(app=app, cache=cache, env={}))

            # Save valid arm64 simulator slice with full regular-file manifest.
            (built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').write_bytes(arm64_sim)
            (built_slice / 'ExpoModulesJSI.framework/Info.plist').write_text('<plist/>')
            self.assertTrue(ci.save_expo_modules_jsi_cache(app=app, cache=cache, env={}))
            cached_entry = cache / 'expo-modules-jsi' / ci.EXPO_MODULES_JSI_SLICE_ID
            cached_meta = json.loads((cached_entry / 'manifest.json').read_text())
            self.assertEqual(cached_meta['schema'], ci.EXPO_MODULES_JSI_MANIFEST_SCHEMA)
            self.assertEqual(cached_meta['build_hash'], expected)
            self.assertEqual({f['path'] for f in cached_meta['files']}, {
                '.build-hash', 'ExpoModulesJSI.framework/ExpoModulesJSI', 'ExpoModulesJSI.framework/Info.plist'
            })

            # Second save with identical hash and valid manifest skips cleanly.
            self.assertFalse(ci.save_expo_modules_jsi_cache(app=app, cache=cache, env={}))

            # Replace built slice with a stub and verify exact-hash + manifest restore hits.
            (built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').write_bytes(b'stub')
            (built_slice / '.build-hash').write_text('')
            manifest = {}
            self.assertTrue(ci.restore_expo_modules_jsi_cache(
                app=app, cache=cache, env={}, output=output, manifest=manifest))
            self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'hit')
            self.assertEqual((built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI').read_bytes(), arm64_sim)

            # Explicit replace_regular_tree failure (False or OSError) falls back to cold compile ('miss').
            for failure in (False, OSError('disk full')):
                manifest = {}
                with patch.object(ci, 'replace_regular_tree',
                                  side_effect=failure if isinstance(failure, Exception) else None,
                                  return_value=failure if not isinstance(failure, Exception) else None), \
                     redirect_stdout(io.StringIO()):
                    self.assertFalse(ci.restore_expo_modules_jsi_cache(
                        app=app, cache=cache, env={}, output=output, manifest=manifest))
                self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'miss')

            # Tampering a cached file or adding an unexpected file invalidates the manifest and misses.
            (cached_entry / 'slice/ExpoModulesJSI.framework/Info.plist').write_text('<tampered/>')
            manifest = {}
            self.assertFalse(ci.restore_expo_modules_jsi_cache(
                app=app, cache=cache, env={}, output=output, manifest=manifest))
            self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'miss')
            (cached_entry / 'slice/ExpoModulesJSI.framework/Info.plist').write_text('<plist/>')
            (cached_entry / 'slice/extra.txt').write_text('injected')
            manifest = {}
            self.assertFalse(ci.restore_expo_modules_jsi_cache(
                app=app, cache=cache, env={}, output=output, manifest=manifest))
            self.assertEqual(manifest['cache']['expo_modules_jsi_cache'], 'miss')
            (cached_entry / 'slice/extra.txt').unlink()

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

        # In launch mode with an unexpected EXPO_PUBLIC_* env var, Metro cache stays disabled.
        with patch.dict(os.environ, {'EXPO_PUBLIC_EXTRA_FLAG': '1'}):
            manifest_guard, seen_guard = self.launch('metro-guard', cache=cache, jobs=2)
        self.assertEqual(manifest_guard['cache']['metro_cache'], 'disabled')
        self.assertNotIn('node-metro-shim', seen_guard['xcode_env_local'])

        # Metro namespace changes on lockfile, app.json, app.config.*, babel.config.*, and metro.config.* edits.
        ns_app = self.parent / 'metro-ns-app'
        ns_app.mkdir()
        (ns_app / 'package-lock.json').write_text('{"lock":1}')
        (ns_app / 'app.json').write_text('{"expo":{}}')
        ns0 = ci.compute_metro_cache_namespace(ns_app)
        self.assertRegex(ns0, r'^[0-9a-f]{16}$')
        for rel, body in (
            ('babel.config.js', 'module.exports = { plugins: ["a"] };\n'),
            ('metro.config.js', 'module.exports = { resolver: {} };\n'),
            ('app.config.ts', 'export default {};\n'),
            ('app.json', '{"expo":{"name":"Changed"}}'),
            ('package-lock.json', '{"lock":2}'),
        ):
            (ns_app / rel).write_text(body)
            ns_next = ci.compute_metro_cache_namespace(ns_app)
            self.assertNotEqual(ns_next, ns0, rel)
            ns0 = ns_next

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
        self.assertEqual(plist_path.stat().st_mode & 0o777, 0o600)
        self.assertEqual(plist_path.parent.stat().st_mode & 0o777, 0o700)
        parsed = plistlib.loads(plist_path.read_bytes())
        self.assertEqual(len(parsed), 84)
        self.assertTrue(all(value is True for value in parsed.values()))
        self.assertNotIn('com.apple.sleepd', parsed)
        self.assertNotIn('com.apple.nanoregistryd', parsed)
        self.assertNotIn('com.apple.assistantd', parsed)
        self.assertNotIn('com.apple.gamed', parsed)

        # Pre-existing entries in disabled.plist are merged instead of clobbered.
        plist_path.write_bytes(plistlib.dumps({'com.apple.existing.custom': False, 'com.apple.other': True}))
        ci.write_simulator_disabled_jobs(udid, base_dir=var_tmp)
        merged = plistlib.loads(plist_path.read_bytes())
        self.assertEqual(merged['com.apple.existing.custom'], False)
        self.assertEqual(merged['com.apple.other'], True)
        self.assertEqual(len(merged), 86)

        # verify_simulator_disabled_jobs confirms launchctl print-disabled system output.
        out_dir = self.parent / 'disabled-verify-out'
        out_dir.mkdir()
        verify_manifest = {}
        fake_out = 'disabled services = {\n\t"com.apple.searchd" => disabled\n\t"com.apple.triald" => true\n\t"com.apple.other" => enabled\n}\n'
        with patch.object(ci.subprocess, 'run',
                          return_value=subprocess.CompletedProcess(['xcrun'], 0, fake_out, '')):
            verified = ci.verify_simulator_disabled_jobs(
                udid, cwd=self.parent, env={}, output=out_dir, manifest=verify_manifest)
        self.assertEqual(verified, 2)
        self.assertEqual(verify_manifest['simulator_disabled_jobs_verified'], 2)
        with patch.object(ci.subprocess, 'run',
                          return_value=subprocess.CompletedProcess(['xcrun'], 0, 'disabled services = {}\n', '')):
            with self.assertRaisesRegex(RuntimeError, 'did not confirm'):
                ci.verify_simulator_disabled_jobs(
                    udid, cwd=self.parent, env={}, output=out_dir, manifest={})
        with patch.object(ci.subprocess, 'run',
                          return_value=subprocess.CompletedProcess(['xcrun'], 1, '', 'spawn error')):
            with self.assertRaisesRegex(RuntimeError, 'print-disabled system failed'):
                ci.verify_simulator_disabled_jobs(
                    udid, cwd=self.parent, env={}, output=out_dir, manifest={})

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

    def test_disabled_jobs_check_retries_only_a_timeout_and_stops_after_three(self):
        def verify(outcomes):
            manifest = {}
            with patch.object(ci.subprocess, 'run', side_effect=outcomes) as run, redirect_stdout(io.StringIO()):
                try:
                    result = ci.verify_simulator_disabled_jobs(
                        'dev-1', cwd=self.parent, env={}, output=self.parent, manifest=manifest)
                except Exception as error:
                    result = error
            return result, [call.kwargs['timeout'] for call in run.call_args_list], manifest

        hang = subprocess.TimeoutExpired(['xcrun'], 30)
        good = subprocess.CompletedProcess(['xcrun'], 0, '\t"com.apple.searchd" => disabled\n', '')
        empty = subprocess.CompletedProcess(['xcrun'], 0, 'disabled services = {}\n', '')
        failed = subprocess.CompletedProcess(['xcrun'], 1, '', 'spawn error')

        result, timeouts, manifest = verify([hang, good])
        self.assertEqual((result, timeouts), (1, [30, 60]))
        self.assertEqual(manifest, {'simulator_disabled_jobs_attempts': 2, 'simulator_disabled_jobs_verified': 1})

        result, timeouts, manifest = verify([hang, hang, hang, good])
        self.assertIsInstance(result, subprocess.TimeoutExpired)
        self.assertEqual(timeouts, [30, 60, 60])
        self.assertNotIn('simulator_disabled_jobs_verified', manifest)

        # A real answer that proves nothing still fails at once, also after a retry.
        for outcomes, message in (([empty, good], 'did not confirm'), ([failed, good], 'print-disabled system failed'),
                                  ([hang, empty, good], 'did not confirm')):
            result, timeouts, _ = verify(outcomes)
            self.assertIsInstance(result, RuntimeError)
            self.assertIn(message, str(result))
            self.assertEqual(len(timeouts), len(outcomes) - 1)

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

    def test_workflow_and_post_install_share_the_pod_cache_epoch(self):
        epoch = subprocess.check_output([sys.executable, '-B', ci.__file__, '--cache-epoch'], text=True)
        self.assertEqual(epoch.strip(), ci.PREBUILT_PODS_CACHE_EPOCH)

    def test_prebuilt_pods_hash_restore_patch_tamper_fallback_and_strip_save(self):
        app = self.parent / 'prebuilt-app'
        pods = app / 'ios/Pods'
        (pods / 'Pods.xcodeproj').mkdir(parents=True)
        (app / 'ios/Podfile.lock').write_text('PODS:\n  - RNReanimated (4.5.1)\n')
        (app / 'ios/Podfile').write_text('platform :ios, "15.1"\n')
        (app / 'ios/Podfile.properties.json').write_text('{"expo.jsEngine":"hermes"}\n')
        (app / 'app.json').write_text('{"expo":{"name":"Form"}}\n')
        (app / 'app.config.ts').write_text('export default {};\n')
        (app / 'modules/form-speech').mkdir(parents=True)
        (app / 'modules/form-speech/app.plugin.js').write_text('module.exports = c => c;\n')
        (pods / 'React-Core-prebuilt').mkdir(parents=True)
        (pods / 'React-Core-prebuilt/React-VFS.yaml').write_text('version: 0\n')
        (pods / 'Headers/Public/React-Core').mkdir(parents=True)
        real_hdr = app / 'node_modules/react-native/ReactCommon/Shared.h'
        real_hdr.parent.mkdir(parents=True)
        real_hdr.write_text('#define SHARED 1\n')
        (pods / 'Headers/Public/React-Core/Shared.h').symlink_to(
            os.path.relpath(real_hdr, pods / 'Headers/Public/React-Core')
        )
        for pod in ci.PREBUILT_PODS:
            (pods / 'Target Support Files' / pod).mkdir(parents=True)
            (pods / 'Target Support Files' / pod / f'{pod}.release.xcconfig').write_text(f'POD={pod}\n')
            (pods / 'Target Support Files' / pod / f'{pod}.modulemap').write_text(f'module {pod.replace("-", "_")} {{}}\n')
            src_dir = app / ci.PREBUILT_POD_SOURCE_DIRS[pod]
            src_dir.mkdir(parents=True, exist_ok=True)
            (src_dir / 'native.cpp').write_text(f'int f_{pod.replace("-", "_")}() {{ return 1; }}\n')
        (app / ci.PREBUILT_POD_SOURCE_DIRS['ReactCodegen'] / 'Props.h').write_text('struct Props { int a; };\n')
        (app / ci.PREBUILT_POD_SOURCE_DIRS['RNWorklets'] / 'StableApi.h').write_text('struct StableApi { int v; };\n')
        (pods / 'Target Support Files/JitsiWebRTC').mkdir(parents=True)
        (pods / 'Target Support Files/JitsiWebRTC/JitsiWebRTC.release.xcconfig').write_text('POD=JitsiWebRTC\n')
        jitsi_hdr = pods / 'JitsiWebRTC/WebRTC.xcframework/ios-arm64_x86_64-simulator/WebRTC.framework/Headers/RTCVideoFrame.h'
        jitsi_hdr.parent.mkdir(parents=True)
        jitsi_hdr.write_text('#define WEBRTC_HDR 1\n')
        jitsi_bin = jitsi_hdr.parents[1] / 'WebRTC'
        jitsi_bin.write_bytes(b'binary-slice-v1')

        def render_pbxproj(*, proj_setting='ENABLE_BITCODE = NO;', compiler_flags='-DFOO=1',
                           extra_source=False, swift_target=None):
            lines = ['// !$*UTF8*$!\n{\nobjects = {\n']
            build_files = ['/* Begin PBXBuildFile section */\n']
            file_refs = ['/* Begin PBXFileReference section */\n']
            targets = ['/* Begin PBXNativeTarget section */\n']
            proj = [
                '/* Begin PBXProject section */\n'
                '\t\tPP0000000000000000000000 /* Project object */ = {\n'
                '\t\t\tisa = PBXProject;\n'
                '\t\t\tbuildConfigurationList = PL0000000000000000000000 /* Project cfg list */;\n'
                '\t\t};\n'
                '/* End PBXProject section */\n'
            ]
            sources = ['/* Begin PBXSourcesBuildPhase section */\n']
            cfg_lists = [
                '/* Begin XCConfigurationList section */\n'
                '\t\tPL0000000000000000000000 = {\n'
                '\t\t\tisa = XCConfigurationList;\n'
                '\t\t\tbuildConfigurations = (\n\t\t\t\tPC0000000000000000000000 /* Release */,\n\t\t\t);\n'
                '\t\t};\n'
            ]
            cfgs = [
                '/* Begin XCBuildConfiguration section */\n'
                '\t\tPC0000000000000000000000 = {\n'
                '\t\t\tisa = XCBuildConfiguration;\n'
                f'\t\t\tbuildSettings = {{ {proj_setting} }};\n'
                '\t\t\tname = Release;\n'
                '\t\t};\n'
            ]
            for idx, pod in enumerate(ci.PREBUILT_PODS):
                tid = f'AA00000000000000000000{idx:02d}'
                cid = f'BB00000000000000000000{idx:02d}'
                rid = f'CC00000000000000000000{idx:02d}'
                sid = f'DD00000000000000000000{idx:02d}'
                bfid = f'EE00000000000000000000{idx:02d}'
                frid = f'FF00000000000000000000{idx:02d}'
                xcid = f'AB00000000000000000000{idx:02d}'
                is_swift = (pod == swift_target)
                fname = 'File.swift' if is_swift else 'native.cpp'
                ftype = 'sourcecode.swift' if is_swift else 'sourcecode.cpp.cpp'
                file_refs.append(
                    f'\t\t{frid} /* {fname} */ = {{isa = PBXFileReference; lastKnownFileType = {ftype}; '
                    f'name = {fname}; path = {fname}; sourceTree = "<group>"; }};\n'
                )
                file_refs.append(
                    f'\t\t{xcid} /* {pod}.release.xcconfig */ = {{isa = PBXFileReference; '
                    f'path = "Target Support Files/{pod}/{pod}.release.xcconfig"; sourceTree = "<group>"; }};\n'
                )
                build_files.append(
                    f'\t\t{bfid} /* {fname} in Sources */ = {{isa = PBXBuildFile; fileRef = {frid} /* {fname} */; '
                    f'settings = {{COMPILER_FLAGS = "{compiler_flags}"; }}; }};\n'
                )
                src_files = [f'\t\t\t\t{bfid} /* {fname} in Sources */,']
                if extra_source and pod == 'RNReanimated':
                    bf2, fr2 = 'EE9999999999999999999999', 'FF9999999999999999999999'
                    file_refs.append(
                        f'\t\t{fr2} /* extra.cpp */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.cpp.cpp; '
                        f'path = extra.cpp; sourceTree = "<group>"; }};\n'
                    )
                    build_files.append(
                        f'\t\t{bf2} /* extra.cpp in Sources */ = {{isa = PBXBuildFile; fileRef = {fr2} /* extra.cpp */; }};\n'
                    )
                    src_files.append(f'\t\t\t\t{bf2} /* extra.cpp in Sources */,')
                sources.append(
                    f'\t\t{sid} /* Sources */ = {{\n'
                    f'\t\t\tisa = PBXSourcesBuildPhase;\n'
                    f'\t\t\tfiles = (\n' + '\n'.join(src_files) + '\n\t\t\t);\n'
                    f'\t\t}};\n'
                )
                targets.append(
                    f'\t\t{tid} /* {pod} */ = {{\n'
                    f'\t\t\tisa = PBXNativeTarget;\n'
                    f'\t\t\tbuildConfigurationList = {cid} /* Build configuration list */;\n'
                    f'\t\t\tbuildPhases = (\n\t\t\t\t{sid} /* Sources */,\n\t\t\t);\n'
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
                    f'\t\t\tbaseConfigurationReference = {xcid} /* {pod}.release.xcconfig */;\n'
                    f'\t\t\tbuildSettings = {{ ARCHS = arm64; }};\n'
                    f'\t\t\tname = Release;\n'
                    f'\t\t}};\n'
                )
            build_files.append('/* End PBXBuildFile section */\n')
            file_refs.append('/* End PBXFileReference section */\n')
            targets.append('/* End PBXNativeTarget section */\n')
            sources.append('/* End PBXSourcesBuildPhase section */\n')
            cfg_lists.append('/* End XCConfigurationList section */\n')
            cfgs.append('/* End XCBuildConfiguration section */\n};\n}\n')
            return ''.join(lines + build_files + file_refs + targets + proj + sources + cfg_lists + cfgs)

        pbx_path = pods / 'Pods.xcodeproj/project.pbxproj'
        pbx_path.write_text(render_pbxproj())

        cache = self.parent / 'prebuilt-cache'
        (cache / 'prebuilt-pods').mkdir(parents=True)
        output = self.parent / 'prebuilt-out'
        output.mkdir()

        def fake_capture(cmd, **kwargs):
            if cmd[:2] == ['xcrun', 'clang']:
                return 'Apple clang version 17.0.0'
            if cmd[:2] == ['xcrun', 'swiftc']:
                return 'Apple Swift version 6.3'
            return 'Xcode 27.0\nBuild version 27A266a'

        with patch.object(ci, 'capture', side_effect=fake_capture):
            h_svg_0 = ci.compute_prebuilt_pod_hash('RNSVG', app=app, env={}, sdk_version='27.0')
            h_rea_0 = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            self.assertRegex(h_svg_0, r'^[0-9a-f]{64}$')
            self.assertEqual(h_rea_0, ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0'))

            # Verify deterministic hashes across parallel directory hashing, single-pass pbxproj parsing,
            # and all 8 prebuilt pods (including react-native-webrtc and ReactAppDependencyProvider).
            self.assertEqual(len(ci.PREBUILT_PODS), 8)
            self.assertIn('react-native-webrtc', ci.PREBUILT_PODS)
            self.assertIn('ReactAppDependencyProvider', ci.PREBUILT_PODS)
            with patch.object(ci, 'PREBUILT_PODS_CACHE_EPOCH', V5_BASE_DRIVER_SHA256):
                uncached = {pod: ci.compute_prebuilt_pod_hash(pod, app=app, env={}, sdk_version='27.0')
                            for pod in ci.PREBUILT_PODS}
                with patch.object(ci, '_extract_pbxproj_section_blocks', wraps=ci._extract_pbxproj_section_blocks) as sections, \
                     patch.object(ci, '_extract_pbxproj_project_fingerprint', wraps=ci._extract_pbxproj_project_fingerprint) as project, \
                     patch.object(ci, 'capture', side_effect=fake_capture) as tools:
                    cached, _ = ci.restore_prebuilt_pods_cache(
                        app=app, cache=cache, env={}, sdk='27.0', output=output, manifest={})
                # Pre-captured clang/swiftc versions eliminate extra xcrun spawns while producing identical hashes.
                with patch.object(ci, 'capture', side_effect=fake_capture) as pre_tools:
                    pre_cached, _ = ci.restore_prebuilt_pods_cache(
                        app=app, cache=cache, env={}, xcode_version='Xcode 27.0\nBuild version 27A266a',
                        clang_version='Apple clang version 17.0.0',
                        swiftc_version='Apple Swift version 6.3',
                        sdk='27.0', output=output, manifest={})
            self.assertEqual(cached, uncached)
            self.assertEqual(pre_cached, cached)
            self.assertEqual(pre_tools.call_count, 0)
            self.assertEqual(set(cached), set(ci.PREBUILT_PODS))
            for pod, digest in cached.items():
                self.assertRegex(digest, r'^[0-9a-f]{64}$', pod)
            self.assertEqual(len(set(cached.values())), len(ci.PREBUILT_PODS))
            parsed_sections = [call.args[1] for call in sections.call_args_list]
            self.assertEqual(len(parsed_sections), 10)
            self.assertEqual(len(parsed_sections), len(set(parsed_sections)))
            project.assert_called_once()
            for compiler in ('clang', 'swiftc'):
                self.assertEqual(sum(call.args[0] == ['xcrun', compiler, '--version']
                                     for call in tools.call_args_list), 1)

            # JitsiWebRTC headers & Target Support Files invalidate react-native-webrtc; non-native binary is skipped.
            h_rtc_0 = ci.compute_prebuilt_pod_hash('react-native-webrtc', app=app, env={}, sdk_version='27.0')
            jitsi_bin.write_bytes(b'binary-slice-v2-ignored')
            self.assertEqual(ci.compute_prebuilt_pod_hash('react-native-webrtc', app=app, env={}, sdk_version='27.0'), h_rtc_0)
            jitsi_hdr.write_text('#define WEBRTC_HDR 2\n')
            h_rtc_1 = ci.compute_prebuilt_pod_hash('react-native-webrtc', app=app, env={}, sdk_version='27.0')
            self.assertNotEqual(h_rtc_1, h_rtc_0)
            (pods / 'Target Support Files/JitsiWebRTC/JitsiWebRTC.release.xcconfig').write_text('POD=JitsiWebRTC_v2\n')
            self.assertNotEqual(ci.compute_prebuilt_pod_hash('react-native-webrtc', app=app, env={}, sdk_version='27.0'), h_rtc_1)

            # Cross-pod headers: ReactCodegen Props.h invalidates RNSVG & ReactAppDependencyProvider;
            # RCTAppDependencyProvider.mm invalidates ReactAppDependencyProvider;
            # RNWorklets StableApi.h invalidates RNReanimated.
            h_dep_0 = ci.compute_prebuilt_pod_hash('ReactAppDependencyProvider', app=app, env={}, sdk_version='27.0')
            (app / ci.PREBUILT_POD_SOURCE_DIRS['ReactAppDependencyProvider'] / 'RCTAppDependencyProvider.mm').write_text(
                '// regenerated autolinking v2\n')
            h_dep_mm = ci.compute_prebuilt_pod_hash('ReactAppDependencyProvider', app=app, env={}, sdk_version='27.0')
            self.assertNotEqual(h_dep_mm, h_dep_0)
            (app / ci.PREBUILT_POD_SOURCE_DIRS['ReactCodegen'] / 'Props.h').write_text('struct Props { int a; int b; };\n')
            self.assertNotEqual(ci.compute_prebuilt_pod_hash('RNSVG', app=app, env={}, sdk_version='27.0'), h_svg_0)
            self.assertNotEqual(ci.compute_prebuilt_pod_hash('ReactAppDependencyProvider', app=app, env={}, sdk_version='27.0'), h_dep_mm)
            (app / ci.PREBUILT_POD_SOURCE_DIRS['RNWorklets'] / 'StableApi.h').write_text('struct StableApi { int v2; };\n')
            h_rea_1 = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            self.assertNotEqual(h_rea_1, h_rea_0)

            # Symlinked CocoaPods header content change invalidates hash.
            real_hdr.write_text('#define SHARED 2\n')
            h_rea_2 = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            self.assertNotEqual(h_rea_2, h_rea_1)

            # Per-file COMPILER_FLAGS, project-level build settings, and source-phase membership invalidate hash.
            pbx_path.write_text(render_pbxproj(compiler_flags='-DFOO=2'))
            h_rea_flags = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            self.assertNotEqual(h_rea_flags, h_rea_2)
            pbx_path.write_text(render_pbxproj(proj_setting='ENABLE_BITCODE = YES;'))
            h_rea_proj = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            self.assertNotEqual(h_rea_proj, h_rea_2)
            pbx_path.write_text(render_pbxproj(extra_source=True))
            h_rea_src = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            self.assertNotEqual(h_rea_src, h_rea_2)

            # A pod target containing a .swift source fails closed (returns None).
            pbx_path.write_text(render_pbxproj(swift_target='RNReanimated'))
            self.assertIsNone(ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0'))
            pbx_path.write_text(render_pbxproj())

            # App config, Podfile, and the cache epoch all participate in the shared digest.
            base_h = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            (app / 'ios/Podfile').write_text('platform :ios, "16.0"\n')
            self.assertNotEqual(ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0'), base_h)
            (app / 'app.json').write_text('{"expo":{"name":"Form2"}}\n')
            base_h2 = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            with patch.object(ci, 'PREBUILT_PODS_CACHE_EPOCH', 'a' * 64):
                self.assertNotEqual(
                    ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0'),
                    base_h2,
                )

            # Cold restore reports 0 hits, all misses.
            manifest = {}
            pod_hashes, hits = ci.restore_prebuilt_pods_cache(
                app=app, cache=cache, env={}, sdk='27.0', output=output, manifest=manifest)
            self.assertEqual(hits, set())
            self.assertEqual(manifest['cache']['prebuilt_pods_hits'], 0)
            self.assertEqual(manifest['cache']['prebuilt_pods_misses'], len(ci.PREBUILT_PODS))

            # Seed an older generation dir to prove atomic publication prunes stale generations.
            old_gen = cache / 'prebuilt-pods/RNReanimated' / ('0' * 64)
            old_gen.mkdir(parents=True)
            (old_gen / 'libRNReanimated.a').write_bytes(ci.BSD_ARCHIVE_MAGIC + b'stale')

            # Save freshly compiled archives into immutable prebuilt-pods/<Pod>/<build-hash>/ generations.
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
                staged.write_bytes(ci.BSD_ARCHIVE_MAGIC + b'stripped-' + staged.name.encode())
                return 0

            with patch.object(ci, 'run', side_effect=fake_strip):
                saved = ci.save_prebuilt_pods_cache(
                    derived=derived, cache=cache, pod_hashes=pod_hashes, hit_pods=hits,
                    cwd=app, env={}, output=output, manifest=manifest)
            self.assertEqual(saved, len(ci.PREBUILT_PODS))
            self.assertEqual(len(stripped_calls), len(ci.PREBUILT_PODS))
            self.assertEqual(manifest['cache']['prebuilt_pods_saved'], len(ci.PREBUILT_PODS))
            self.assertFalse(old_gen.exists(), 'older generation dir must be pruned after atomic commit')
            for pod in ci.PREBUILT_PODS:
                gen_dir = cache / 'prebuilt-pods' / pod / pod_hashes[pod]
                self.assertTrue((gen_dir / f'lib{pod}.a').is_file())
                gen_meta = json.loads((gen_dir / 'manifest.json').read_text())
                self.assertEqual(gen_meta['schema'], ci.PREBUILT_POD_MANIFEST_SCHEMA)
                self.assertEqual(gen_meta['pod'], pod)
                self.assertEqual(gen_meta['build_hash'], pod_hashes[pod])
                self.assertTrue(gen_meta['stripped'])
                self.assertEqual(gen_meta['size_bytes'], (gen_dir / f'lib{pod}.a').stat().st_size)

            # Re-saving identical valid generation skips cleanly without re-stripping.
            stripped_calls.clear()
            with patch.object(ci, 'run', side_effect=fake_strip):
                saved_again = ci.save_prebuilt_pods_cache(
                    derived=derived, cache=cache, pod_hashes=pod_hashes, hit_pods=set(),
                    cwd=app, env={}, output=output, manifest=manifest)
            self.assertEqual(saved_again, 0)
            self.assertEqual(stripped_calls, [])

            # Tamper one pod archive and verify the remaining pods still hit independently!
            (cache / 'prebuilt-pods/RNSVG' / pod_hashes['RNSVG'] / 'libRNSVG.a').write_bytes(b'not-an-archive')
            patched = {}
            def fake_patch(*, app, hit_archives, env, output):
                patched.update(hit_archives)

            warm_manifest = {}
            with patch.object(ci, 'patch_pods_xcodeproj_for_prebuilt', side_effect=fake_patch):
                _, warm_hits = ci.restore_prebuilt_pods_cache(
                    app=app, cache=cache, env={}, sdk='27.0', output=output, manifest=warm_manifest)
            self.assertEqual(warm_manifest['cache']['prebuilt_pods_hits'], len(ci.PREBUILT_PODS) - 1)
            self.assertEqual(warm_manifest['cache']['prebuilt_pods_misses'], 1)
            self.assertNotIn('RNSVG', warm_hits)
            self.assertEqual(set(patched), set(ci.PREBUILT_PODS) - {'RNSVG'})

            # Graceful fallback when react-native-webrtc or ReactAppDependencyProvider is absent in a build.
            for absent_pod in ('react-native-webrtc', 'ReactAppDependencyProvider'):
                support_dir = pods / 'Target Support Files' / absent_pod
                backup_dir = pods / 'Target Support Files' / (absent_pod + '.bak')
                support_dir.rename(backup_dir)
                try:
                    absent_manifest = {}
                    absent_hashes, absent_hits = ci.restore_prebuilt_pods_cache(
                        app=app, cache=cache, env={}, sdk='27.0', output=output, manifest=absent_manifest)
                    self.assertIsNone(absent_hashes[absent_pod])
                    self.assertNotIn(absent_pod, absent_hits)
                    for other_pod in ci.PREBUILT_PODS:
                        if other_pod != absent_pod:
                            self.assertRegex(absent_hashes[other_pod], r'^[0-9a-f]{64}$', other_pod)
                finally:
                    backup_dir.rename(support_dir)

        # Verify PREBUILT_PODS_PATCH_SCRIPT writes temp, reparses, validates semantic graph, and atomically replaces.
        fake_xcode_app = self.parent / 'fake-xcode-app'
        module = fake_xcode_app / 'node_modules/xcode'
        module.mkdir(parents=True)
        (module / 'index.js').write_text("""
const fs = require('fs');
exports.project = path => {
    let data, nextId = 1;
    return {
        parseSync: () => {
            const raw = fs.readFileSync(path, 'utf8');
            if (raw.includes('CORRUPT_REPARSE')) throw new Error('corrupt pbxproj');
            data = JSON.parse(raw);
        },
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
                    'productReference': 'prod1',
                    'buildPhases': [
                        {'value': 'hdr1', 'comment': 'Headers'},
                        {'value': 'sh1', 'comment': 'Codegen'},
                        {'value': 'src1', 'comment': 'Sources'},
                        {'value': 'fw1', 'comment': 'Frameworks'},
                    ],
                },
            },
            'PBXBuildFile': {'f1': {'isa': 'PBXBuildFile', 'fileRef': 'fr1'}},
            'PBXFileReference': {
                'fr1': {'isa': 'PBXFileReference', 'path': 'Gen.mm', 'lastKnownFileType': 'sourcecode.cpp.objcpp'},
                'prod1': {'isa': 'PBXFileReference', 'path': 'libReactCodegen.a'},
            },
            'PBXSourcesBuildPhase': {'src1': {'isa': 'PBXSourcesBuildPhase', 'files': [{'value': 'f1'}]}},
            'PBXHeadersBuildPhase': {'hdr1': {'isa': 'PBXHeadersBuildPhase', 'files': [{'value': 'h1'}]}},
            'PBXFrameworksBuildPhase': {'fw1': {'isa': 'PBXFrameworksBuildPhase', 'files': [{'value': 'l1'}]}},
            'PBXShellScriptBuildPhase': {'sh1': {'isa': 'PBXShellScriptBuildPhase', 'shellScript': '"echo codegen"'}},
        }
        initial['PBXShellScriptBuildPhase']['sh1']['name'] = '"[CP-User] Generate Specs"'
        initial['PBXAggregateTarget'] = {}
        expo_pods = (
            ('PBXNativeTarget', 'ExpoModulesCore', '[CP-User] [Expo] Resolve ExpoModulesCore dSYM source maps', '/bin/sh'),
            ('PBXAggregateTarget', 'ExpoFont', '[CP-User] [Expo] Resolve ExpoFont dSYM source maps', '/bin/bash'),
            ('PBXAggregateTarget', 'EXConstants', '[CP-User] [Expo] Resolve ExpoConstants dSYM source maps', None),
            ('PBXNativeTarget', 'ExpoFileSystem', '[Expo] Resolve ExpoFileSystem dSYM source maps', '/bin/sh'),
            ('PBXAggregateTarget', 'ExpoCrypto', '[CP-User] [Expo] Resolve ExpoCrypto dSYM source maps', '/bin/sh'),
        )
        for section, pod, phase_name, shell_path in expo_pods:
            phase = pod + 'DSYM'
            initial[section][pod] = {'name': pod, 'buildPhases': [{'value': phase}]}
            phase_obj = {
                'name': json.dumps(phase_name),
                'shellScript': json.dumps('echo "resolve dSYM"\n'),
            }
            if shell_path is not None:
                phase_obj['shellPath'] = shell_path
            initial['PBXShellScriptBuildPhase'][phase] = phase_obj
        # Non-POSIX script phase must stay untouched.
        initial['PBXAggregateTarget']['RubyExpo'] = {'name': 'RubyExpo', 'buildPhases': [{'value': 'RubyDSYM'}]}
        initial['PBXShellScriptBuildPhase']['RubyDSYM'] = {
            'name': json.dumps('[CP-User] [Expo] Resolve RubyExpo dSYM source maps'),
            'shellPath': '/usr/bin/ruby',
            'shellScript': json.dumps('puts "ruby"\n'),
        }
        fake_pbx.write_text(json.dumps(initial))
        ci.patch_pods_xcodeproj_for_prebuilt(
            app=fake_xcode_app,
            hit_archives={'ReactCodegen': Path('/cache/prebuilt-pods/ReactCodegen/hash/libReactCodegen.a')},
            env=os.environ.copy(),
            output=output,
        )
        updated = json.loads(fake_pbx.read_text())
        self.assertEqual(updated['PBXSourcesBuildPhase']['src1']['files'], [])
        self.assertEqual(updated['PBXHeadersBuildPhase']['hdr1']['files'], [{'value': 'h1'}])
        self.assertEqual(updated['PBXFrameworksBuildPhase']['fw1']['files'], [{'value': 'l1'}])
        self.assertEqual(updated['PBXShellScriptBuildPhase']['sh1']['shellScript'], '"echo codegen"')
        self.assertEqual(updated['PBXShellScriptBuildPhase']['RubyDSYM']['shellScript'], json.dumps('puts "ruby"\n'))
        self.assertIn('NEWUUID1', updated['PBXShellScriptBuildPhase'])
        new_phase = updated['PBXShellScriptBuildPhase']['NEWUUID1']
        self.assertEqual(new_phase['outputPaths'], ['"$(BUILT_PRODUCTS_DIR)/$(EXECUTABLE_PATH)"'])
        self.assertIn('cp -c', json.loads(new_phase['shellScript']))
        self.assertEqual(updated['PBXNativeTarget']['t1']['buildPhases'][-1]['value'], 'NEWUUID1')
        stamp_dir = self.parent / 'dsym-stamps'
        for _, pod, _, _ in expo_pods:
            script = json.loads(updated['PBXShellScriptBuildPhase'][pod + 'DSYM']['shellScript'])
            stamp = stamp_dir / (pod + '.stamp')
            for formats, expected in ((('dwarf', 'NO'), ''), (('dwarf-with-dsym', 'YES'), 'resolve dSYM\n'),
                                      (('dwarf', 'YES'), 'resolve dSYM\n')):
                result = subprocess.check_output(['/bin/sh', '-c', script], text=True, env={
                    'DEBUG_INFORMATION_FORMAT': formats[0],
                    'DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT': formats[1],
                    'SCRIPT_OUTPUT_FILE_0': str(stamp),
                })
                self.assertEqual(result, expected)
            self.assertTrue(stamp.is_file())
            # Also works when SCRIPT_OUTPUT_FILE_0 is unset.
            result_no_stamp = subprocess.check_output(['/bin/sh', '-c', script], text=True, env={
                'DEBUG_INFORMATION_FORMAT': 'dwarf', 'DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT': 'NO',
            })
            self.assertEqual(result_no_stamp, '')
        self.assertIn('Generate Specs skipped: 0, Expo dSYM phases guarded: 5',
                      (output / 'prebuilt-pods-patch.log').read_text())

        # Uncached / cold builds (empty hit_archives) still guard [CP-User] [Expo] dSYM phases, and patching is idempotent.
        fake_pbx.write_text(json.dumps(initial))
        uncached_out = self.parent / 'uncached-patch-out'
        uncached_out.mkdir()
        ci.patch_pods_xcodeproj_for_prebuilt(
            app=fake_xcode_app, hit_archives={}, env=os.environ.copy(), output=uncached_out)
        cold_updated = json.loads(fake_pbx.read_text())
        self.assertEqual(cold_updated['PBXSourcesBuildPhase']['src1']['files'], [{'value': 'f1'}])
        self.assertIn('Generate Specs skipped: 0, Expo dSYM phases guarded: 5',
                      (uncached_out / 'prebuilt-pods-patch.log').read_text())
        for _, pod, _, _ in expo_pods:
            self.assertIn('# lift-no-dsym-guard',
                          cold_updated['PBXShellScriptBuildPhase'][pod + 'DSYM']['shellScript'])
        # Second invocation is a clean idempotent no-op.
        idempotent_out = self.parent / 'idempotent-patch-out'
        idempotent_out.mkdir()
        ci.patch_pods_xcodeproj_for_prebuilt(
            app=fake_xcode_app, hit_archives={}, env=os.environ.copy(), output=idempotent_out)
        self.assertEqual(json.loads(fake_pbx.read_text()), cold_updated)
        self.assertIn('Generate Specs skipped: 0, Expo dSYM phases guarded: 0',
                      (idempotent_out / 'prebuilt-pods-patch.log').read_text())

        generated = fake_xcode_app / 'ios/build/generated/ios/ReactCodegen'
        generated.mkdir(parents=True)
        (generated / 'Specs.h').write_text('// pod install generated specs\n')
        fake_pbx.write_text(json.dumps(initial))
        ci.patch_pods_xcodeproj_for_prebuilt(
            app=fake_xcode_app, output=output, env=os.environ.copy(),
            hit_archives={'ReactCodegen': Path('/cache/prebuilt-pods/ReactCodegen/hash/libReactCodegen.a')})
        with_specs = json.loads(fake_pbx.read_text())
        self.assertEqual(json.loads(with_specs['PBXShellScriptBuildPhase']['sh1']['shellScript']), ':\n')
        self.assertIn({'value': 'sh1', 'comment': 'Codegen'}, with_specs['PBXNativeTarget']['t1']['buildPhases'])
        self.assertIn('Generate Specs skipped: 1, Expo dSYM phases guarded: 5',
                      (output / 'prebuilt-pods-patch.log').read_text())
        # Zero leftover temp files in Pods.xcodeproj.
        self.assertEqual([p.name for p in fake_pbx.parent.iterdir()], ['project.pbxproj'])

        # Reject target with Swift source or mismatched productReference without altering project.pbxproj.
        swift_pbx = json.loads(json.dumps(initial))
        swift_pbx['PBXFileReference']['fr1'] = {'isa': 'PBXFileReference', 'path': 'Foo.swift', 'lastKnownFileType': 'sourcecode.swift'}
        raw_swift = json.dumps(swift_pbx)
        fake_pbx.write_text(raw_swift)
        with redirect_stdout(io.StringIO()), self.assertRaises(subprocess.CalledProcessError):
            ci.patch_pods_xcodeproj_for_prebuilt(
                app=fake_xcode_app,
                hit_archives={'ReactCodegen': Path('/cache/prebuilt-pods/ReactCodegen/hash/libReactCodegen.a')},
                env=os.environ.copy(),
                output=output,
            )
        self.assertEqual(fake_pbx.read_text(), raw_swift)

        bad_prod = json.loads(json.dumps(initial))
        bad_prod['PBXFileReference']['prod1'] = {'isa': 'PBXFileReference', 'path': 'libOther.a'}
        raw_bad_prod = json.dumps(bad_prod)
        fake_pbx.write_text(raw_bad_prod)
        with redirect_stdout(io.StringIO()), self.assertRaises(subprocess.CalledProcessError):
            ci.patch_pods_xcodeproj_for_prebuilt(
                app=fake_xcode_app,
                hit_archives={'ReactCodegen': Path('/cache/prebuilt-pods/ReactCodegen/hash/libReactCodegen.a')},
                env=os.environ.copy(),
                output=output,
            )
        self.assertEqual(fake_pbx.read_text(), raw_bad_prod)

    def test_e2e_ignores_warm_seed_and_preserves_reset_cache(self):
        api_url = 'http://127.0.0.1:47621'
        cache = self.parent / 'cache'
        seed = cache / 'metro-cache' / ci.compute_metro_cache_namespace(self.parent) / 'client'
        seed.parent.mkdir(parents=True)
        marker = b'http://127.0.0.1:9 form.private.session.v1'
        seed.write_bytes(marker)
        scratch = self.parent / 'scratch'
        scratch.mkdir()
        fake_node = self.parent / 'node'
        fake_node.write_text('#!/bin/sh\nprintf "%s\\n" "$@"\n')
        fake_node.chmod(0o700)
        manifest = {'api_url': api_url}
        with patch.object(ci, 'copy_metro_tree') as restore:
            node, source = ci.prepare_metro_cache(
                app=self.parent, scratch=scratch, cache=cache, mode='e2e', cache_mode='read',
                manifest=manifest, env={'EXPO_PUBLIC_FORM_API_URL': api_url}, real_node=str(fake_node))
        restore.assert_not_called()
        self.assertEqual(manifest['cache']['metro_cache'], 'disabled')
        self.assertIsNone(source)
        self.assertFalse((scratch / 'metro-cache').exists())
        self.assertEqual(seed.read_bytes(), marker)
        args = ['cli.js', 'export:embed', '--reset-cache']
        self.assertEqual(subprocess.check_output([node, *args], text=True).splitlines(), args)

    def test_failed_metro_copy_with_cleanup_denied_leaves_active_path_clean(self):
        cache = self.parent / 'cache'
        src = cache / 'metro-cache' / ci.compute_metro_cache_namespace(self.parent)
        src.mkdir(parents=True)
        (src / 'safe').write_text('real transform')
        scratch = self.parent / 'scratch'
        scratch.mkdir()
        active = scratch / 'metro-cache'
        api_url = 'http://127.0.0.1:9'
        manifest = {'api_url': api_url}

        def fail_copy(command, **kwargs):
            target = Path(command[-1])
            target.mkdir()
            (target / 'partial').touch()
            raise subprocess.CalledProcessError(1, command)

        with patch.object(ci.sys, 'platform', 'darwin'), \
             patch.object(ci.subprocess, 'run', side_effect=fail_copy), \
             patch.object(ci.shutil, 'rmtree', side_effect=PermissionError) as cleanup:
            node, source = ci.prepare_metro_cache(
                app=self.parent, scratch=scratch, cache=cache, mode='launch', cache_mode='write',
                manifest=manifest, env={'EXPO_PUBLIC_FORM_API_URL': api_url}, real_node='/usr/bin/node')
        cleanup.assert_called_once()
        self.assertTrue((cleanup.call_args.args[0] / 'partial').is_file())
        self.assertFalse(os.path.lexists(active))
        self.assertEqual((node, source), ('/usr/bin/node', None))
        self.assertEqual(manifest['cache']['metro_cache'], 'cold')
        self.assertEqual(manifest['cache']['metro_cache_restored_files'], 0)

    def test_launch_skips_invalid_metro_cache_root_in_write_mode(self):
        for case in ('file', 'dangling-link'):
            with self.subTest(case=case):
                cache = self.parent / case
                cache.mkdir()
                root = cache / 'metro-cache'
                if case == 'file':
                    root.write_text('preserve')
                else:
                    root.symlink_to('missing')
                manifest, seen = self.launch(case, cache=cache)
                self.assertEqual(manifest['status'], 'passed')
                self.assertEqual(manifest['cache']['metro_cache'], 'cold')
                self.assertEqual(manifest['cache']['metro_cache_restored_files'], 0)
                self.assertNotIn('metro_cache_saved_files', manifest['cache'])
                self.assertNotIn('node-metro-shim', seen['xcode_env_local'])
                if case == 'file':
                    self.assertEqual(root.read_text(), 'preserve')
                else:
                    self.assertEqual(os.readlink(root), 'missing')
                    self.assertFalse(root.exists())

    def test_darwin_metro_rejects_unsafe_source_failed_clone_and_unsafe_copy(self):
        cache = self.parent / 'cache'
        src = cache / 'metro-cache' / ci.compute_metro_cache_namespace(self.parent)
        src.mkdir(parents=True)
        (src / 'safe').write_text('real transform')
        api_url = 'http://127.0.0.1:9'
        for case in ('failed-clone', 'copied-link', 'symlink', 'directory-link', 'fifo'):
            with self.subTest(case=case):
                scratch = self.parent / case
                scratch.mkdir()
                dst = scratch / 'metro-cache'
                staging = scratch / 'metro-cache-staging'
                if case == 'fifo':
                    os.mkfifo(src / case)
                elif case in ('symlink', 'directory-link'):
                    (src / case).symlink_to(src if case == 'directory-link' else src / 'safe')

                def clone(command, **kwargs):
                    self.assertEqual(command, ['/bin/cp', '-cR', '-P', str(src), str(staging)])
                    staging.mkdir()
                    if case == 'failed-clone':
                        (staging / 'partial').touch()
                        raise subprocess.CalledProcessError(1, command)
                    (staging / 'safe').symlink_to(src / 'safe')

                manifest = {'api_url': api_url}
                with patch.object(ci.sys, 'platform', 'darwin'), patch.object(ci.subprocess, 'run', side_effect=clone) as cp:
                    node, _ = ci.prepare_metro_cache(
                        app=self.parent, scratch=scratch, cache=cache, mode='launch', cache_mode='write',
                        manifest=manifest, env={'EXPO_PUBLIC_FORM_API_URL': api_url}, real_node='/usr/bin/node')
                if case in ('failed-clone', 'copied-link'):
                    cp.assert_called_once()
                else:
                    cp.assert_not_called()
                    (src / case).unlink()
                self.assertEqual(manifest['cache']['metro_cache'], 'cold')
                self.assertEqual(manifest['cache']['metro_cache_restored_files'], 0)
                self.assertEqual(node, '/usr/bin/node')
                self.assertFalse(os.path.lexists(dst))
                self.assertFalse(os.path.lexists(staging))

    def test_directory_mb_uses_du_and_falls_back_to_file_sizes(self):
        (self.parent / 'entry').write_bytes(b'x' * 1024 * 1024)
        with patch.object(ci.subprocess, 'check_output', return_value=f'1536\t{self.parent}\n') as du:
            self.assertEqual(ci.directory_mb(self.parent), 1.5)
        self.assertEqual(du.call_args.args[0], ['du', '-sk', str(self.parent)])
        with patch.object(ci.subprocess, 'check_output', side_effect=OSError):
            self.assertEqual(ci.directory_mb(self.parent), 1.0)

    def test_measure_cache_dirs_mb_runs_in_parallel_and_preserves_order(self):
        import threading
        cache = self.parent / 'parallel-du-cache'
        for name in ci.CACHE_METRIC_DIRS:
            (cache / name).mkdir(parents=True)
        barrier = threading.Barrier(len(ci.CACHE_METRIC_DIRS), timeout=2.0)

        def fake_dir_mb(path):
            barrier.wait()
            return float(ci.CACHE_METRIC_DIRS.index(path.name) + 1)

        with patch.object(ci, 'directory_mb', side_effect=fake_dir_mb):
            result = ci.measure_cache_dirs_mb(cache, suffix='_restored_mb')
        self.assertEqual(
            list(result.keys()),
            [name.replace('-', '_') + '_restored_mb' for name in ci.CACHE_METRIC_DIRS],
        )
        self.assertEqual(list(result.values()), [float(i + 1) for i in range(len(ci.CACHE_METRIC_DIRS))])
        # only_existing skips missing cache directories.
        (cache / 'metro-cache').rmdir()
        with patch.object(ci, 'directory_mb', return_value=2.0):
            final = ci.measure_cache_dirs_mb(cache, suffix='_final_mb', only_existing=True)
        self.assertNotIn('metro_cache_final_mb', final)
        self.assertEqual(len(final), len(ci.CACHE_METRIC_DIRS) - 1)

    def test_compiler_reuse_matches_xcode27_swift_and_clang_cas_remarks(self):
        log = self.parent / 'xcode27-cas.log'
        k1 = '1' * 64
        k2 = '2' * 64
        k3 = '3' * 64
        k4 = '4' * 64
        k5 = '5' * 64
        k6 = '6' * 64
        log.write_text(
            f'note: local cache found for key: llvmcas://{k1}\n'
            f'note: Local cache found for key: llvmcas://{k2} (in target Form)\n'
            f'note: Replay cache hit: llvmcas://{k1}\n'
            f'note: Replay cache hit for key: llvmcas://{k2}\n'
            f'note: local cache miss for key: llvmcas://{k3}\n'
            f'note: Local cache miss for key: llvmcas://{k4} (in target Form)\n'
            f'note: replayed cache hit: llvmcas://{k5}\n'
            f'note: cache hit: llvmcas://{k5}\n'
            f'note: cache miss: llvmcas://{k6}\n'
            f'note: replayed cache miss: llvmcas://{"a" * 64}\n'
            f'warning: note: local cache found for key: llvmcas://{"b" * 64}\n'
            f'note: local cache found for key: llvmcas://{k1[:-1]}\n'
            f'note: local cache found for key: llvmcas://{k1}0\n'
        )
        # Distinct hits: k1, k2, k5 (3 — Replay lines do not double-count); distinct misses: k3, k4, k6 (3).
        self.assertEqual(ci.compiler_reuse(log), 'hits=3 misses=3')

    def test_identity_probes_run_in_parallel_and_reuse_compiler_versions(self):
        import threading
        from types import SimpleNamespace
        import tarfile

        source = self.parent / 'par-id-source'
        app = source / 'apps/form'
        (app / 'ios').mkdir(parents=True)
        (app / 'package-lock.json').write_text('{}')
        (app / 'package.json').write_text('{}')
        (app / 'ios/Podfile.lock').write_text('locked')
        cache = self.parent / 'par-id-cache'
        output = self.parent / 'par-id-evidence'
        args = SimpleNamespace(source=str(source), output=str(output),
                               scratch_parent=str(self.parent), sha='e' * 40,
                               cache_root=str(cache), jobs=2)
        barrier = threading.Barrier(7, timeout=2.0)
        version_calls = []

        def fake_capture(command, **kwargs):
            if command[:2] == ['git', 'rev-parse']: return args.sha
            if command[:2] == ['git', 'status']: return ''
            if command == ['uname', '-m']:
                barrier.wait()
                return 'arm64'
            if command == ['xcodebuild', '-version']:
                barrier.wait()
                return 'Xcode 27.0\nBuild version 27A266a'
            if command[:3] == ['xcrun', '--sdk', 'iphonesimulator']:
                barrier.wait()
                return '27.0'
            if command == ['node', '--version']:
                barrier.wait()
                return 'v24.24.0'
            if command == ['pod', '--version']:
                barrier.wait()
                return '1.17.0'
            if command[:2] == ['xcrun', 'clang']:
                version_calls.append('clang')
                barrier.wait()
                return 'Apple clang version 17.0.0'
            if command[:2] == ['xcrun', 'swiftc']:
                version_calls.append('swiftc')
                barrier.wait()
                return 'Apple Swift version 6.3'
            if command[:3] == ['xcrun', 'simctl', 'create']: return 'par-device'
            if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
            if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice'
            return 'version'

        def fake_native(command, **kwargs):
            if command[:2] == ['git', 'archive']:
                with tarfile.open(command[4], 'w') as archive:
                    archive.add(source / 'apps', arcname='apps')
            if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
            return subprocess.CompletedProcess(command, 0, '', '')

        def fake_run(command, *, cwd, env, log, **kwargs):
            if command[:2] == ['pod', 'install']:
                log.touch()
            if command[0] == 'xcodebuild':
                built = Path(command[command.index('-derivedDataPath') + 1]) / 'Build/Products/Release-iphonesimulator/Form.app'
                built.mkdir(parents=True)
                (built / 'main.jsbundle').write_text('bundle')
                (built / 'Form').write_bytes(b'executable')
                log.write_text('note: local cache found for key: llvmcas://' + '1' * 64 + '\n')
            if command[0] == 'ditto':
                Path(command[-1]).write_text('archive fixture')
            return 0

        actual_hash = ci.sha256
        def digest(path):
            data = path.read_bytes() if path.is_file() else b''
            return ci.TEMPLATE_SHA256 if data == b'pinned template' else actual_hash(path)

        passed_versions = {}
        def spy_jsi(*, swiftc_version=None, **kwargs):
            passed_versions['jsi_swiftc'] = swiftc_version
            kwargs['manifest'].setdefault('cache', {})['expo_modules_jsi_expected_hash'] = None
            return False

        def spy_pods(*, clang_version=None, swiftc_version=None, **kwargs):
            passed_versions['pods_clang'] = clang_version
            passed_versions['pods_swiftc'] = swiftc_version
            return {}, set()

        with patch.object(ci, 'capture', side_effect=fake_capture), patch.object(ci, 'run', side_effect=fake_run), \
             patch.object(ci.subprocess, 'run', side_effect=fake_native), patch.object(ci.sys, 'platform', 'darwin'), \
             patch.object(ci.urllib.request, 'urlretrieve', side_effect=lambda u, p: Path(p).write_bytes(b'pinned template')), \
             patch.object(ci, 'sha256', side_effect=digest), patch.object(ci.time, 'sleep'), \
             patch.object(ci, 'write_simulator_disabled_jobs'), patch.object(ci, 'verify_simulator_disabled_jobs', return_value=84), \
             patch.object(ci, 'react_native_cache_dir', return_value=self.parent / 'par-rn'), \
             patch.object(ci, 'restore_expo_modules_jsi_cache', side_effect=spy_jsi), \
             patch.object(ci, 'restore_prebuilt_pods_cache', side_effect=spy_pods), \
             patch.object(ci, 'check_launch'), redirect_stdout(io.StringIO()):
            ci.build(args)

        manifest = json.loads((output / 'manifest.json').read_text())
        self.assertEqual(manifest['status'], 'passed')
        self.assertEqual(version_calls.count('clang'), 1)
        self.assertEqual(version_calls.count('swiftc'), 1)
        self.assertEqual(passed_versions, {
            'jsi_swiftc': 'Apple Swift version 6.3',
            'pods_clang': 'Apple clang version 17.0.0',
            'pods_swiftc': 'Apple Swift version 6.3',
        })
        self.assertEqual(manifest['build_telemetry']['cache_hit_remarks'], 1)

    def test_package_overlaps_simulator_create_and_propagates_errors(self):
        import threading
        from types import SimpleNamespace
        import tarfile

        for scenario in ('overlap-ok', 'ditto-fails', 'create-fails', 'interrupt-during-join'):
            with self.subTest(scenario=scenario):
                source = self.parent / (scenario + '-source')
                app = source / 'apps/form'
                (app / 'ios').mkdir(parents=True)
                (app / 'package-lock.json').write_text('{}')
                (app / 'package.json').write_text('{}')
                (app / 'ios/Podfile.lock').write_text('locked')
                output = self.parent / (scenario + '-evidence')
                args = SimpleNamespace(source=str(source), output=str(output),
                                       scratch_parent=str(self.parent), sha='f' * 40, jobs=2)
                barrier = threading.Barrier(2, timeout=2.0)
                ditto_finished = threading.Event()
                terminated = []
                events = []

                def fake_capture(command, **kwargs):
                    if command[:2] == ['git', 'rev-parse']: return args.sha
                    if command[:2] == ['git', 'status']: return ''
                    if command == ['uname', '-m']: return 'arm64'
                    if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
                    if command[:3] == ['xcrun', 'simctl', 'create']:
                        barrier.wait()
                        if scenario == 'create-fails':
                            raise subprocess.CalledProcessError(1, command)
                        return 'ov-device'
                    if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
                    if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice'
                    return 'version'

                def fake_native(command, **kwargs):
                    if command[:2] == ['git', 'archive']:
                        with tarfile.open(command[4], 'w') as archive:
                            archive.add(source / 'apps', arcname='apps')
                    if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                        return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
                    return subprocess.CompletedProcess(command, 0, '', '')

                def fake_run(command, *, cwd, env, log, cancel_event=None, **kwargs):
                    if command[:2] == ['pod', 'install']:
                        log.touch()
                    if command[0] == 'xcodebuild':
                        built = Path(command[command.index('-derivedDataPath') + 1]) / 'Build/Products/Release-iphonesimulator/Form.app'
                        built.mkdir(parents=True)
                        (built / 'main.jsbundle').write_text('bundle')
                        (built / 'Form').write_bytes(b'executable')
                    if command[0] == 'ditto':
                        try:
                            Path(command[-1]).write_text('partial archive fixture')
                            barrier.wait()
                            if scenario == 'ditto-fails':
                                raise subprocess.CalledProcessError(2, command)
                            if scenario in ('create-fails', 'interrupt-during-join'):
                                self.assertIsNotNone(cancel_event)
                                self.assertTrue(cancel_event.wait(timeout=2.0), 'ditto was not cancelled')
                                return 0
                            Path(command[-1]).write_text('archive fixture')
                        finally:
                            events.append('ditto-exited')
                            ditto_finished.set()
                    return 0

                actual_hash = ci.sha256
                def digest(path):
                    data = path.read_bytes() if path.is_file() else b''
                    return ci.TEMPLATE_SHA256 if data == b'pinned template' else actual_hash(path)

                real_remove = ci.remove_owned_tree
                def tracked_remove(*r_args, **r_kwargs):
                    events.append('scratch-removed')
                    self.assertTrue(ditto_finished.is_set(), 'scratch removed while ditto still running')
                    return real_remove(*r_args, **r_kwargs)

                real_thread = ci.threading.Thread
                class InterruptJoinThread(real_thread):
                    def __init__(self, *t_args, **t_kwargs):
                        super().__init__(*t_args, **t_kwargs)
                        self._interrupted_once = False
                    def join(self, timeout=None):
                        if scenario == 'interrupt-during-join' and self.name == 'package-app' and not self._interrupted_once:
                            self._interrupted_once = True
                            raise SystemExit(143)
                        return super().join(timeout=timeout)

                with patch.object(ci, 'capture', side_effect=fake_capture), patch.object(ci, 'run', side_effect=fake_run), \
                     patch.object(ci.subprocess, 'run', side_effect=fake_native), patch.object(ci.sys, 'platform', 'darwin'), \
                     patch.object(ci.urllib.request, 'urlretrieve', side_effect=lambda u, p: Path(p).write_bytes(b'pinned template')), \
                     patch.object(ci, 'sha256', side_effect=digest), patch.object(ci.time, 'sleep'), \
                     patch.object(ci, 'write_simulator_disabled_jobs'), patch.object(ci, 'verify_simulator_disabled_jobs', return_value=84), \
                     patch.object(ci, 'terminate_thread_process', side_effect=lambda tid: terminated.append(tid)), \
                     patch.object(ci, 'remove_owned_tree', side_effect=tracked_remove), \
                     patch.object(ci.threading, 'Thread', InterruptJoinThread), \
                     patch.object(ci, 'check_launch'), redirect_stdout(io.StringIO()):
                    if scenario == 'overlap-ok':
                        ci.build(args)
                    elif scenario == 'interrupt-during-join':
                        with self.assertRaises(SystemExit) as exc:
                            ci.build(args)
                        self.assertEqual(exc.exception.code, 143)
                    else:
                        with self.assertRaises(subprocess.CalledProcessError) as exc:
                            ci.build(args)
                        self.assertEqual(exc.exception.returncode, 2 if scenario == 'ditto-fails' else 1)

                manifest = json.loads((output / 'manifest.json').read_text())
                zipped = output / 'Form-simulator-arm64.zip'
                if scenario == 'overlap-ok':
                    self.assertEqual(manifest['status'], 'passed')
                    self.assertIn('archive_sha256', manifest)
                    self.assertIn('package', manifest['stage_seconds'])
                    self.assertTrue(zipped.is_file())
                else:
                    self.assertEqual(manifest['status'], 'failed')
                    self.assertTrue(manifest['scratch_removed'])
                    self.assertFalse(zipped.exists(), 'partial zip should be removed on failure/cancel')
                    self.assertLess(events.index('ditto-exited'), events.index('scratch-removed'))
                    if scenario == 'ditto-fails':
                        self.assertTrue(manifest['simulator_removed'])
                        self.assertEqual(manifest['stage'], 'package')
                    elif scenario in ('create-fails', 'interrupt-during-join'):
                        self.assertTrue(terminated, 'terminate_thread_process should be called while ditto is active')
                        if scenario == 'interrupt-during-join':
                            self.assertTrue(manifest['simulator_removed'])

    def test_run_cancel_event_stops_before_and_after_popen(self):
        import threading
        log = self.parent / 'cancel-run.log'
        # Already set before Popen: command never runs.
        pre_cancelled = threading.Event()
        pre_cancelled.set()
        marker = self.parent / 'should-not-exist'
        status = ci.run([sys.executable, '-c', f'from pathlib import Path; Path({str(marker)!r}).write_text("ran")'],
                        cwd=self.parent, env=os.environ.copy(), log=log, cancel_event=pre_cancelled)
        self.assertEqual(status, 0)
        self.assertFalse(marker.exists())

        # Set during Popen startup race (before _ACTIVE_PROCESSES registration): child is reaped cleanly.
        race_cancel = threading.Event()
        real_popen = ci.subprocess.Popen
        def popen_then_cancel(*p_args, **p_kwargs):
            proc = real_popen(*p_args, **p_kwargs)
            race_cancel.set()
            return proc
        with patch.object(ci.subprocess, 'Popen', side_effect=popen_then_cancel), redirect_stdout(io.StringIO()):
            status = ci.run([sys.executable, '-c', 'import time; time.sleep(30)'],
                            cwd=self.parent, env=os.environ.copy(), log=log, cancel_event=race_cancel)
        self.assertEqual(status, 0)
        self.assertNotIn(threading.get_ident(), ci._ACTIVE_PROCESSES)

    def test_check_launch_overlaps_read_only_probes_and_keeps_screenshot_first_and_ps_last(self):
        import threading
        calls = []
        barrier = threading.Barrier(2, timeout=2.0)

        def fake_diag(command, *, name, **kwargs):
            calls.append(name)
            if name == 'screenshot':
                Path(command[-1]).write_bytes(b'\x89PNG\r\n\x1a\nimage fixture')
                return 0
            if name in ('installed-container', 'processes'):
                barrier.wait()
                if name == 'processes':
                    (self.parent / 'processes.log').write_text('123 0 com.jonessystems.form.private\n')
                return 0
            if name == 'app-process':
                (self.parent / 'app-process.log').write_text(
                    '123 Ss 00:16 /runner/Devices/own-device/data/Containers/Bundle/Application/id/Form.app/Form\n')
                return 0
            return 0

        manifest = {}
        with patch.object(ci, 'diagnostic', side_effect=fake_diag), redirect_stdout(io.StringIO()):
            ci.check_launch(device='own-device', bundle_id='com.jonessystems.form.private', pid='123',
                            launch_epoch=1, built=self.parent / 'Form.app', cwd=self.parent,
                            env={}, output=self.parent, manifest=manifest)
        self.assertEqual(calls[0], 'screenshot')
        self.assertEqual(set(calls[1:3]), {'installed-container', 'processes'})
        self.assertEqual(calls[-1], 'app-process')
        self.assertEqual(manifest['app_process']['state'], 'alive')
        self.assertTrue(manifest['launchctl_query_available'])


def without_build_gate(case):
    patcher = patch.object(ci, 'find_build_gate', return_value=None)
    patcher.start()
    case.addCleanup(patcher.stop)


class BuildGateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='form-ci-gate-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.parent = Path(self.temp.name)

    def fake_gate(self, status):
        gate = self.parent / '.local/bin/build-gate'
        gate.parent.mkdir(parents=True, exist_ok=True)
        gate.write_text(f'#!/bin/sh\nexit {status}\n')
        gate.chmod(0o755)
        return str(gate)

    def test_command_is_wrapped_only_when_build_gate_is_present(self):
        command = ['xcodebuild', '-jobs', '{jobs}', 'build']
        self.assertIs(ci.gate_command(None, 'label', command, max_jobs=2), command)
        self.assertEqual(ci.gate_command('/bin/build-gate', 'label', command, max_jobs=2),
                         ['/bin/build-gate', 'run', '--label', 'label', '--max-jobs', '2', '--', *command])

    def test_build_gate_is_found_only_on_a_mac_that_has_it(self):
        with patch.object(ci.shutil, 'which', return_value=None), \
             patch.object(ci.Path, 'home', return_value=self.parent):
            with patch.object(ci.sys, 'platform', 'darwin'):
                self.assertIsNone(ci.find_build_gate())
                gate = self.fake_gate(0)
                self.assertEqual(ci.find_build_gate(), gate)
            with patch.object(ci.sys, 'platform', 'linux'):
                self.assertIsNone(ci.find_build_gate())

    def test_exit_75_is_waiting_and_other_statuses_stay_failures(self):
        options = {'cwd': self.parent, 'env': os.environ.copy()}
        command = ci.gate_command(self.fake_gate(75), 'Lift iOS xcodebuild', ['xcodebuild', 'build'])
        printed = io.StringIO()
        with redirect_stdout(printed):
            with self.assertRaisesRegex(ci.BuildGateWaiting, 'waiting for room, build did not start'):
                ci.run(command, log=self.parent / 'build.log', **options)
        self.assertNotIn('Failure diagnostics', printed.getvalue())
        with self.assertRaises(ci.BuildGateWaiting):
            ci.capture(command, **options)
        self.fake_gate(1)
        with redirect_stdout(io.StringIO()), self.assertRaises(subprocess.CalledProcessError):
            ci.run(command, log=self.parent / 'build.log', **options)
        # Exit 75 from a command that was not queued is that command's own failure.
        with self.assertRaises(subprocess.CalledProcessError):
            ci.capture(['/bin/sh', '-c', 'exit 75'], **options)

    def test_the_driver_exits_75_when_there_was_no_room(self):
        waiting = ci.BuildGateWaiting(['build-gate', 'sim-boot', '--label', 'Lift simulator boot', 'udid'])
        printed = io.StringIO()
        with patch.object(ci, 'build', side_effect=waiting) as build, patch.object(ci.sys, 'stderr', printed):
            self.assertEqual(ci.build_or_wait(None), 75)
        build.assert_called_once_with(None)
        self.assertIn('waiting for room, simulator did not start', printed.getvalue())

    def test_gated_simulator_boot_keeps_its_one_devicepair_retry(self):
        calls, log = [], self.parent / 'simulator.log'
        def run(command, *, cwd, env, log, timeout=None):
            calls.append(command)
            self.assertIsNone(timeout)
            if len(calls) == 1:
                log.write_text('Invalid parameter not satisfying: devicePair\n')
                raise subprocess.CalledProcessError(128 + signal.SIGABRT, command)
        with patch.object(ci, 'run', side_effect=run), patch.object(ci.time, 'sleep'), \
             redirect_stdout(io.StringIO()):
            ci.run_simctl_bootstatus('dev-1', cwd=self.parent, env={}, log=log, gate='/bin/build-gate')
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[0][:2], ['/bin/build-gate', 'sim-boot'])

    def test_gated_nested_build_also_compiles_whole_modules_on_one_thread(self):
        script = self.parent / 'node_modules/expo-modules-jsi/apple/scripts/build-xcframework.sh'
        script.parent.mkdir(parents=True)
        original = '  xcodebuild \\\n    DEBUG_INFORMATION_FORMAT=dwarf-with-dsym \\\n    SKIP_INSTALL=NO\n'
        for gated in (False, True):
            script.write_text(original)
            self.assertTrue(ci.patch_expo_modules_jsi_script(self.parent, jobs=4, gated=gated))
            patched = script.read_text()
            self.assertIn('    -jobs 2 \\\n', patched)
            self.assertEqual('    SWIFT_USE_PARALLEL_WHOLE_MODULE_OPTIMIZATION=NO \\\n' in patched, gated)


if __name__ == '__main__':
    unittest.main()
