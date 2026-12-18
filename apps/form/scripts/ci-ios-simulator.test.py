"""Portable lifecycle checks; native compilation is qualified by the hosted job."""

import importlib.util
from contextlib import redirect_stdout
import hashlib
import io
import json
import os
import plistlib
from pathlib import Path
import signal
import shutil
import stat
import struct
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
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
        for mode, verify_failure, boot_failure in [('launch', False, False), ('e2e', False, False),
                                                   ('e2e', True, False), ('e2e', False, True)]:
            with self.subTest(mode=mode, verify_failure=verify_failure, boot_failure=boot_failure):
                case = mode + ('-verify-failure' if verify_failure else '') + ('-boot-failure' if boot_failure else '')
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
                    if not (verify_failure or boot_failure):
                        # A restored read-only API npm cache backs the API install only.
                        (args.cache_root / 'api-npm').mkdir()
                calls, inputs, npm_installs = [], {}, {}
                def capture(command, **kwargs):
                    if command[:2] == ['git', 'rev-parse']: return args.sha
                    if command[:2] == ['git', 'status']: return ''
                    if command == ['uname', '-m']: return 'arm64'
                    if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
                    if command[:3] == ['xcrun', 'simctl', 'create']: return 'owned-device'
                    if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
                    if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice FormMovementVision FormGoogleSignIn'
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
                    if boot_failure:
                        version_probes['started'].set()
                        version_probes['release'].wait(10)
                    return Path('/owned/maestro')
                version_probes = {}
                version_probes['started'] = threading.Event()
                version_probes['release'] = threading.Event()
                def run(command, *, cwd, env, log, **kwargs):
                    self.assertEqual(env['EXPO_PUBLIC_FORM_API_URL'],
                                     'http://127.0.0.1:47621' if mode == 'e2e' else 'http://127.0.0.1:9')
                    calls.append(command)
                    if command[:2] == ['npm', 'ci']:
                        npm_installs[cwd.name] = (command, env['npm_config_cache'])
                    if boot_failure and command[:3] == ['xcrun', 'simctl', 'boot']:
                        self.assertTrue(version_probes['started'].wait(10))
                        raise subprocess.CalledProcessError(1, command)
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
                     patch.object(ci, 'verify_simulator_disabled_jobs', return_value=85), \
                     patch.object(ci.e2e, 'install_maestro', side_effect=install_maestro), \
                     patch.object(ci, 'terminate_thread_process',
                                  side_effect=lambda _id: version_probes['release'].set()), \
                     patch.object(ci.e2e, 'execute') as journeys, redirect_stdout(io.StringIO()):
                    if verify_failure or boot_failure:
                        with self.assertRaises(subprocess.CalledProcessError) as error:
                            ci.build(args)
                        self.assertEqual(error.exception.returncode, 1)
                    else:
                        ci.build(args)
                manifest = json.loads((output / 'manifest.json').read_text())
                if mode == 'e2e':
                    # The API install uses a restored api-npm cache when present, otherwise the shared
                    # npm cache; the app install always keeps the shared one and both stay offline-first.
                    shared_npm = str(args.cache_root.resolve() / 'npm')
                    dedicated = not (verify_failure or boot_failure)
                    expected_api = str(args.cache_root.resolve() / 'api-npm') if dedicated else shared_npm
                    self.assertEqual(sorted(npm_installs), ['api', 'form'])
                    self.assertEqual(npm_installs['api'][1], expected_api)
                    self.assertEqual(npm_installs['form'][1], shared_npm)
                    for command, _ in npm_installs.values():
                        self.assertIn('--prefer-offline', command)
                    self.assertEqual(manifest['cache']['api_npm_cache'], 'api-npm' if dedicated else 'npm')
                    self.assertEqual('api_npm_restored_mb' in manifest['cache'], dedicated)
                else:
                    self.assertEqual(sorted(npm_installs), ['form'])
                    self.assertNotIn('api_npm_cache', manifest.get('cache', {}))
                if boot_failure:
                    # The overlapped Maestro probe is cancelled and its owned process group reaped.
                    self.assertEqual(manifest['status'], 'failed')
                    self.assertEqual(manifest['stage'], 'simulator')
                    self.assertEqual(manifest['maestro_precheck']['state'], 'cancelled')
                    version_probes['release'].set()
                    journeys.assert_not_called()
                    self.assertTrue(manifest['simulator_removed'])
                    self.assertTrue(manifest['scratch_removed'])
                    breakdown = manifest['simulator_boot_breakdown_seconds']
                    self.assertIsInstance(breakdown['boot'], float)
                    self.assertIsNone(breakdown['bootstatus'])
                    self.assertIsNone(breakdown['total'])
                    self.assertIsNotNone(manifest['simulator_boot_load_average']['end'])
                    continue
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
                    # Maestro install and version probes start only after compilation and packaging,
                    # overlap simulator boot, and are handed to the journeys instead of re-probed.
                    self.assertLess(zip_index, calls.index(['install-maestro']))
                    self.assertNotIn(['maestro-versions'], calls)
                    self.assertEqual(journeys.call_args.kwargs['maestro_binary'], Path('/owned/maestro'))
                    self.assertIsNone(journeys.call_args.kwargs['maestro_versions'])
                    self.assertEqual(manifest['maestro_precheck']['state'], 'complete')
                    self.assertEqual(manifest['maestro_precheck']['overlapped_with'], 'simulator')
                    self.assertIn('maestro-precheck', manifest['stage_seconds'])
                    self.assertNotIn('maestro-install', manifest['stage_seconds'])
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
        with patch.object(ci, '_cleanup_simulator_state_dirs') as clean_dirs:
            calls = []
            def delete_only(command, **kwargs):
                calls.append(command[2])
                if command[2] == 'list':
                    return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
                return subprocess.CompletedProcess(command, 0, '', '')
            manifest = {}
            with patch.object(ci.subprocess, 'run', side_effect=delete_only):
                ci.cleanup_simulator('owned-device', manifest, cancelled=False, already_shutdown=True)
            self.assertEqual(calls, ['delete', 'list'])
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

    def launch(self, case, *, cache=None, jobs=None, cache_mode=None, capture_override=None, extra=None):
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
        if cache_mode is not None:
            args.cache_mode = cache_mode
        for name, value in (extra or {}).items():
            setattr(args, name, value)
        seen = {'downloads': 0}
        def capture(command, **kwargs):
            if capture_override is not None:
                overridden = capture_override(command)
                if overridden is not None:
                    return overridden
            if command[:2] == ['git', 'rev-parse']: return args.sha
            if command[:2] == ['git', 'status']: return ''
            if command == ['uname', '-m']: return 'arm64'
            if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
            if command[:3] == ['xcrun', 'simctl', 'create']: return 'owned-device'
            if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
            if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice FormMovementVision FormGoogleSignIn'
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
        rn_home = self.parent / (case + '-rn-cache')
        with patch.object(ci, 'capture', side_effect=capture), patch.object(ci, 'run', side_effect=run), \
             patch.object(ci.subprocess, 'run', side_effect=native), patch.object(ci.sys, 'platform', 'darwin'), \
             patch.object(ci.urllib.request, 'urlretrieve', side_effect=retrieve), \
             patch.object(ci, 'sha256', side_effect=digest), patch.object(ci, 'owned_scratch', side_effect=scratch), \
             patch.object(ci, 'write_simulator_disabled_jobs'), \
             patch.object(ci, 'verify_simulator_disabled_jobs', return_value=85), \
             patch.object(ci, 'react_native_cache_dir', return_value=rn_home), \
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
        self.assertEqual(manifest['cache_mode'], 'write')
        # Split monotonic boot telemetry; restore never ran on this cold path.
        breakdown = manifest['simulator_boot_breakdown_seconds']
        self.assertEqual(list(breakdown), list(ci.SIMULATOR_BOOT_PHASES))
        self.assertIsNone(breakdown['restore'])
        for phase in ('create', 'disabled_jobs_write', 'boot', 'bootstatus', 'verify_disabled_jobs',
                      'install', 'total'):
            self.assertIsInstance(breakdown[phase], float, phase)
            self.assertGreaterEqual(breakdown[phase], 0)
        # Each phase is rounded to milliseconds, so allow that rounding when comparing sums.
        self.assertGreaterEqual(breakdown['total'] + 0.003, breakdown['boot'] + breakdown['install'])
        load = manifest['simulator_boot_load_average']
        self.assertEqual(set(load), {'start', 'end'})
        for sample in load.values():
            self.assertTrue(sample is None or (len(sample) == 3 and all(isinstance(v, float) for v in sample)))

    def test_read_cache_mode_exports_prunes_and_scans_nothing(self):
        cache = self.parent / 'read-cache'
        stale = cache / 'metro-cache' / 'stale-ns'
        stale.mkdir(parents=True)
        (stale / 'old').write_bytes(b'stale')
        scanned = []
        real_directory_mb = ci.directory_mb
        def directory_mb(path):
            scanned.append(Path(path).name)
            return real_directory_mb(path)
        with patch.object(ci, 'directory_mb', side_effect=directory_mb), \
             patch.object(ci, 'save_expo_modules_jsi_cache') as save_jsi, \
             patch.object(ci, 'save_prebuilt_pods_cache') as save_pods, \
             patch.object(ci, 'sync_react_native_tarballs', return_value=0) as sync_rn, \
             patch.object(ci, '_prune_stale_metro_namespaces') as prune:
            manifest, seen = self.launch('read-mode', cache=cache, jobs=2, cache_mode='read')
        self.assertEqual(manifest['status'], 'passed')
        self.assertEqual(manifest['cache_mode'], 'read')
        save_jsi.assert_not_called()
        save_pods.assert_not_called()
        prune.assert_not_called()
        # Tarballs may be restored from the cache, never synced back into it.
        self.assertEqual(len(sync_rn.call_args_list), 1)
        self.assertEqual(Path(sync_rn.call_args.args[0]), cache.resolve() / 'react-native')
        self.assertNotIn('react_native_tarballs_saved', manifest['cache'])
        self.assertNotIn('metro_cache_saved_files', manifest['cache'])
        self.assertFalse(any(key.endswith('_final_mb') for key in manifest['cache']))
        # Only the restore-time measurement runs; there is no post-build du -sk walk.
        self.assertEqual(sorted(scanned), sorted(ci.CACHE_METRIC_DIRS))
        self.assertFalse(any((cache / 'expo-template').iterdir()))
        self.assertTrue((stale / 'old').is_file())
        self.assertEqual(list((cache / 'metro-cache').iterdir()), [stale])

    def test_write_cache_mode_still_exports_and_scans(self):
        cache = self.parent / 'write-cache'
        with patch.object(ci, 'save_expo_modules_jsi_cache') as save_jsi, \
             patch.object(ci, 'save_prebuilt_pods_cache') as save_pods:
            manifest, _ = self.launch('write-mode', cache=cache, jobs=2, cache_mode='write')
        self.assertEqual(manifest['cache_mode'], 'write')
        save_jsi.assert_called_once()
        save_pods.assert_called_once()
        self.assertIn('react_native_tarballs_saved', manifest['cache'])
        for name in ci.CACHE_METRIC_DIRS:
            self.assertIn(name.replace('-', '_') + '_final_mb', manifest['cache'])
        self.assertTrue((cache / 'expo-template' / Path(ci.TEMPLATE_URL).name).is_file())

    def shell_patches(self, calls, *, produce=None, e2e_seed=None):
        def base(**kwargs):
            calls.setdefault('base', []).append(kwargs)
            return {'base_sha256': 'c' * 64, 'hermesc_sha256': 'd' * 64}

        def default_produce(**kwargs):
            calls.setdefault('produce', []).append(kwargs)
            return {'status': 'passed', 'mode': kwargs['mode'], 'saved': kwargs['save_dir'] is not None}

        def default_e2e_seed(**kwargs):
            calls.setdefault('e2e_seed', []).append(kwargs)
            calls.setdefault('order', []).append('e2e-shell')
            return {'status': 'passed', 'mode': 'e2e', 'reference': 'relink'}

        def cleanup(device, manifest, **kwargs):
            calls.setdefault('order', []).append('cleanup')
            manifest['simulator_removed'] = True

        from contextlib import ExitStack
        stack = ExitStack()
        stack.enter_context(patch.object(ci, 'native_shell_layer2_base', side_effect=base))
        stack.enter_context(patch.object(ci, 'produce_native_shell', side_effect=produce or default_produce))
        stack.enter_context(patch.object(ci, 'seed_incremental_e2e_native_shell',
                                         side_effect=e2e_seed or default_e2e_seed))
        stack.enter_context(patch.object(ci, 'cleanup_simulator', side_effect=cleanup))
        stack.enter_context(patch.object(ci, 'save_expo_modules_jsi_cache'))
        stack.enter_context(patch.object(ci, 'save_prebuilt_pods_cache'))
        return stack

    def test_prove_shell_on_miss_proves_inside_scratch_and_publishes_nothing(self):
        calls = {}
        with self.shell_patches(calls):
            manifest, seen = self.launch('shell-prove', extra={'prove_shell_on_miss': True})
        self.assertEqual(manifest['status'], 'passed')
        self.assertEqual(manifest['native_shell'], {'schema': ci.NATIVE_SHELL_SCHEMA, 'prove_on_miss': True,
                                                    'save_launch': False, 'save_e2e': False, 'reuse': False})
        self.assertEqual(manifest['native_shell_proof'], {'status': 'passed', 'mode': 'launch', 'saved': False})
        self.assertIn('native-shell', manifest['stage_seconds'])
        self.assertNotIn('native_shell_e2e_proof', manifest)
        [base] = calls['base']
        self.assertEqual(set(base['toolchain']), {'xcode', 'sdk', 'node', 'pods'})
        self.assertTrue(base['autolinking'].startswith('FormSpeech'))
        [produce] = calls['produce']
        self.assertIsNone(produce['save_dir'])
        self.assertIsNone(produce['expected_der'])
        self.assertEqual(produce['mode'], 'launch')
        self.assertEqual(produce['api_url'], 'http://127.0.0.1:9')
        self.assertEqual(produce['layer2_sha256'], ci.compute_native_shell_layer2_digest(
            {'base_sha256': 'c' * 64}, mode='launch', api_url='http://127.0.0.1:9'))
        self.assertEqual(produce['hermesc_sha256'], 'd' * 64)
        # Packing and the proof happen under owned scratch with the exact build's settings.
        self.assertIn(Path(seen['scratch']), Path(produce['work_dir']).parents)
        self.assertEqual(produce['built'].name, 'Form.app')
        command = produce['settings_command']
        self.assertEqual(command[-2:], ['-showBuildSettings', '-json'])
        self.assertNotIn('build', command)
        self.assertEqual(command[1:-2], [arg for arg in seen['xcodebuild'][1:-1]
                                         if arg not in ('-jobs', '1', '-showBuildTimingSummary')])
        self.assertNotIn('e2e_seed', calls)
        self.assertTrue(manifest['scratch_removed'])

    def test_default_build_never_fingerprints_or_packs_a_native_shell(self):
        calls = {}
        with self.shell_patches(calls):
            manifest, _ = self.launch('shell-default')
        self.assertEqual(calls, {'order': ['cleanup']})
        for key in ('native_shell', 'native_shell_proof', 'native_shell_layer2_inputs', 'native_shell_e2e_proof'):
            self.assertNotIn(key, manifest)

    def test_seed_publishes_both_shells_after_launch_acceptance(self):
        calls = {}
        cache = self.parent.absolute() / 'seed-cache'
        save_launch, save_e2e = cache / 'shell-launch', cache / 'shell-e2e'
        with self.shell_patches(calls):
            manifest, _ = self.launch('shell-seed', cache=cache, jobs=2, cache_mode='write', extra={
                'prove_shell_on_miss': True, 'save_shell_dir': str(save_launch),
                'save_e2e_shell_dir': str(save_e2e)})
        self.assertEqual(manifest['status'], 'passed')
        self.assertEqual(calls['produce'][0]['save_dir'], save_launch)
        [seed] = calls['e2e_seed']
        self.assertEqual(seed['save_dir'], save_e2e)
        self.assertEqual(seed['base'], {'base_sha256': 'c' * 64, 'hermesc_sha256': 'd' * 64})
        self.assertEqual(seed['jobs'], 2)
        self.assertIn('COMPILATION_CACHE_ENABLE_CACHING=YES', seed['xcode_overrides'])
        # The simulator is released once, before the E2E relink, and never cleaned twice.
        self.assertEqual(calls['order'], ['cleanup', 'e2e-shell'])
        self.assertEqual(manifest['native_shell_e2e_proof']['reference'], 'relink')
        self.assertIn('native-shell-e2e', manifest['stage_seconds'])

    def test_seed_failure_clears_every_staged_shell_before_exit(self):
        calls = {}
        cache = self.parent.absolute() / 'abort-cache'
        save_launch, save_e2e = cache / 'shell-launch', cache / 'shell-e2e'

        def produce(**kwargs):
            kwargs['save_dir'].mkdir(parents=True)
            (kwargs['save_dir'] / 'shell.tar.gz').write_bytes(b'proven')
            return {'status': 'passed', 'mode': 'launch', 'saved': True}

        def e2e_seed(**kwargs):
            kwargs['save_dir'].mkdir(parents=True)
            (kwargs['save_dir'] / 'shell.tar.gz').write_bytes(b'partial')
            raise RuntimeError('E2E relink failed')

        with self.shell_patches(calls, produce=produce, e2e_seed=e2e_seed), \
                self.assertRaisesRegex(RuntimeError, 'E2E relink failed'):
            self.launch('shell-abort', cache=cache, cache_mode='write', extra={
                'save_shell_dir': str(save_launch), 'save_e2e_shell_dir': str(save_e2e)})
        self.assertFalse(os.path.lexists(save_launch))
        self.assertFalse(os.path.lexists(save_e2e))
        manifest = json.loads((self.parent / 'shell-abort-evidence/manifest.json').read_text())
        self.assertEqual(manifest['status'], 'failed')
        self.assertEqual(manifest['stage'], 'native-shell-e2e')
        self.assertEqual(manifest['error'], 'E2E relink failed')

    def test_shell_seeding_requires_write_mode_and_a_launch_build(self):
        for case, cache_mode, extra, message in (
                ('shell-read', 'read', {}, 'trusted write cache mode'),
                ('shell-e2e-mode', 'write', {'mode': 'e2e'}, 'only from a launch build')):
            stale = self.parent / (case + '-shells')
            stale.mkdir()
            (stale / 'metadata.json').write_text('stale')
            calls = {}
            key = 'save_shell_dir' if cache_mode == 'read' else 'save_e2e_shell_dir'
            with self.subTest(case=case), self.shell_patches(calls), self.assertRaisesRegex(ValueError, message):
                self.launch(case, cache_mode=cache_mode, extra={**extra, key: str(stale)})
            self.assertFalse(os.path.lexists(stale))
            self.assertNotIn('base', calls)

    def test_toolchain_probe_failure_propagates_from_parallel_identity_checks(self):
        def failing_pod(command):
            if command == ['pod', '--version']:
                raise subprocess.CalledProcessError(7, command)
            return None
        with self.assertRaises(subprocess.CalledProcessError) as error:
            self.launch('probe-failure', capture_override=failing_pod)
        self.assertEqual(error.exception.returncode, 7)
        manifest = json.loads((self.parent / 'probe-failure-evidence/manifest.json').read_text())
        self.assertEqual(manifest['status'], 'failed')
        self.assertEqual(manifest['stage'], 'identity')
        self.assertNotIn('simulator_udid', manifest)

    def test_missing_local_native_module_in_autolinking_fails_before_prebuild(self):
        def without_google(command):
            if 'resolve' in command:
                return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice FormMovementVision'
            return None
        with self.assertRaisesRegex(RuntimeError, 'missing local native module in autolinking: FormGoogleSignIn'):
            self.launch('autolinking-gap', capture_override=without_google)
        self.assertIn('FormMovementVision', ci.LOCAL_NATIVE_MODULES)
        self.assertIn('FormGoogleSignIn', ci.LOCAL_NATIVE_MODULES)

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
        self.assertEqual(manifest['cache']['sim_image_cache'], 'disabled')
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
                    if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice FormMovementVision FormGoogleSignIn'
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
                     patch.object(ci, 'verify_simulator_disabled_jobs', side_effect=lambda d, **kw: (order.append('verify-disabled'), 85)[1]), \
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
                                             'simctl-boot', 'simctl-bootstatus', 'verify-disabled',
                                             'simctl-install', 'simctl-launch'])
                    self.assertEqual(manifest['simulator_disabled_jobs_count'], len(ci.SLIM_SIMULATOR_DISABLED_JOBS))

    def test_slim_simulator_disabled_jobs_keep_core_daemons_enabled(self):
        jobs = ci.SLIM_SIMULATOR_DISABLED_JOBS
        self.assertEqual(len(jobs), 85)
        self.assertEqual(len(set(jobs)), len(jobs))
        # The Apple Push Service courier retry storm is disabled; nsurlsessiond stays enabled below.
        self.assertIn('com.apple.apsd', jobs)
        self.assertEqual(jobs[-1], 'com.apple.apsd')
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
        self.assertEqual(len(parsed), 85)
        self.assertIs(parsed['com.apple.apsd'], True)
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
        self.assertEqual(len(merged), 87)

        # verify_simulator_disabled_jobs confirms launchctl print-disabled system output.
        out_dir = self.parent / 'disabled-verify-out'
        out_dir.mkdir()
        verify_manifest = {}
        fake_out = 'disabled services = {\n\t"com.apple.searchd" => disabled\n\t"com.apple.triald" => true\n\t"com.apple.other" => enabled\n}\n'
        with patch.object(ci, 'run_owned_probe',
                          return_value=subprocess.CompletedProcess(['xcrun'], 0, fake_out, '')) as probe:
            verified = ci.verify_simulator_disabled_jobs(
                udid, cwd=self.parent, env={}, output=out_dir, manifest=verify_manifest)
        self.assertEqual(verified, 2)
        self.assertEqual(verify_manifest['simulator_disabled_jobs_verified'], 2)
        self.assertEqual(probe.call_args.args[0],
                         ['xcrun', 'simctl', 'spawn', udid, 'launchctl', 'print-disabled', 'system'])
        self.assertEqual(probe.call_args.kwargs['timeout'], 30)
        with patch.object(ci, 'run_owned_probe',
                          return_value=subprocess.CompletedProcess(['xcrun'], 0, 'disabled services = {}\n', '')):
            with self.assertRaisesRegex(RuntimeError, 'did not confirm'):
                ci.verify_simulator_disabled_jobs(
                    udid, cwd=self.parent, env={}, output=out_dir, manifest={})
        with patch.object(ci, 'run_owned_probe',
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

    def test_simulator_image_save_restore_tamper_fallback_and_app_rejection(self):
        import tarfile
        src_udid = '11111111-2222-3333-4444-555555555555'
        dst_udid = '66666666-7777-8888-9999-AAAAAAAAAAAA'
        devices_dir = self.parent / 'Devices'
        src_data = devices_dir / src_udid / 'data'
        (src_data / 'Library/Preferences').mkdir(parents=True)
        (src_data / 'Library/Preferences/com.apple.springboard.plist').write_bytes(b'migrated-state')
        (src_data / 'Library/Keychains').mkdir(parents=True)
        (src_data / 'Library/Keychains/keychain-2.db').write_bytes(b'secret-keychain')
        (src_data / 'Library/TCC').mkdir(parents=True)
        (src_data / 'Library/TCC/TCC.db').write_bytes(b'secret-tcc')
        (src_data / 'Library/Caches/locationd').mkdir(parents=True)
        (src_data / 'Library/Caches/locationd/stale.db').write_bytes(b'exclude-me')
        (src_data / 'Library/ephemeral.pid').write_text('999')
        (src_data / 'Library/ephemeral.lock').write_text('locked')
        (src_data / 'var/run').mkdir(parents=True)
        (src_data / 'var/run/daemon.pid').write_text('123')
        (src_data / 'tmp').mkdir(parents=True)
        (src_data / 'tmp/ephemeral').write_text('tmp')
        (src_data / 'Containers/Bundle/Application').mkdir(parents=True)
        # Legitimate Apple system app data container with an ephemeral Safari leak that gets stripped cleanly.
        apple_container = src_data / 'Containers/Data/Application/APPLE-UUID-1'
        (apple_container / 'Library/Preferences').mkdir(parents=True)
        (apple_container / '.com.apple.mobile_container_manager.metadata.plist').write_bytes(
            plistlib.dumps({'MCMMetadataIdentifier': 'com.apple.mobilesafari'})
        )
        (apple_container / 'Library/Preferences/com.apple.mobilesafari.plist').write_bytes(
            plistlib.dumps({'HomePath': '/Users/runner/Devices/' + src_udid})
        )
        # Hardlinked files in source data must be serialized as REGTYPE (zero LNKTYPE members).
        (src_data / 'Library/Hardlinks').mkdir(parents=True)
        (src_data / 'Library/Hardlinks/a.dat').write_bytes(b'shared-inode-bytes')
        os.link(src_data / 'Library/Hardlinks/a.dat', src_data / 'Library/Hardlinks/b.dat')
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
        self.assertGreaterEqual(meta['excluded_ephemeral_leaks'], 1)

        # Verify zero hardlinks (LNKTYPE), zero Keychains/TCC/pid/lock, and stripped ephemeral leak in tar.
        with tarfile.open(sim_cache / ci.SIM_IMAGE_TAR, 'r:gz') as archive:
            members = archive.getmembers()
            self.assertFalse(any(m.islnk() for m in members), 'tar must never emit LNKTYPE hardlinks')
            names = {m.name for m in members}
            for forbidden in ('Library/Keychains', 'Library/Keychains/keychain-2.db',
                              'Library/TCC', 'Library/TCC/TCC.db',
                              'Library/ephemeral.pid', 'Library/ephemeral.lock',
                              'Containers/Data/Application/APPLE-UUID-1/Library/Preferences/com.apple.mobilesafari.plist'):
                self.assertNotIn(forbidden, names)
            self.assertIn('Library/Hardlinks/a.dat', names)
            self.assertIn('Library/Hardlinks/b.dat', names)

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
        self.assertEqual((dst_data / 'Library/Hardlinks/a.dat').read_bytes(), b'shared-inode-bytes')
        self.assertEqual((dst_data / 'Library/Hardlinks/b.dat').read_bytes(), b'shared-inode-bytes')
        self.assertFalse((dst_data / 'Library/Keychains').exists())
        self.assertFalse((dst_data / 'Library/TCC').exists())
        self.assertFalse((dst_data / 'Library/ephemeral.pid').exists())
        self.assertFalse((dst_data / 'Library/ephemeral.lock').exists())
        self.assertFalse((dst_data / 'var/run/daemon.pid').exists())
        self.assertFalse((dst_data / 'tmp/ephemeral').exists())
        self.assertFalse((dst_data / 'Library/Caches/locationd/stale.db').exists())
        self.assertTrue((dst_data / 'Library/Shortcuts/active').is_symlink())
        self.assertEqual(os.readlink(dst_data / 'Library/Shortcuts/active'), 'target.db')
        self.assertTrue((dst_data / 'Library/Logs').is_symlink())
        self.assertEqual(os.readlink(dst_data / 'Library/Logs'), str(dst_logs))

        # Essential plist or SQLite leaking source UDID or /Users/runner/ refuses publish!
        (src_data / 'Library/Preferences/com.apple.springboard.plist').write_bytes(
            plistlib.dumps({'Leaked': '/Users/runner/work/' + src_udid})
        )
        with self.assertRaisesRegex(RuntimeError, 'forbidden host/UDID reference'):
            ci.save_simulator_image(device=src_udid, cache_dir=sim_cache, devices_dir=devices_dir)
        (src_data / 'Library/Preferences/com.apple.springboard.plist').write_bytes(b'migrated-state')

        # Refuses to snapshot a simulator containing a third-party app data container.
        third_party = src_data / 'Containers/Data/Application/THIRD-PARTY-UUID'
        third_party.mkdir(parents=True)
        (third_party / '.com.apple.mobile_container_manager.metadata.plist').write_bytes(
            plistlib.dumps({'MCMMetadataIdentifier': 'com.jonessystems.form.private'})
        )
        with self.assertRaisesRegex(RuntimeError, 'third-party app data container'):
            ci.save_simulator_image(device=src_udid, cache_dir=sim_cache, devices_dir=devices_dir)
        import shutil
        shutil.rmtree(third_party)

        # Refuses to snapshot a simulator that has an installed app bundle.
        (src_data / 'Containers/Bundle/Application/UUID-APP').mkdir(parents=True)
        with self.assertRaisesRegex(RuntimeError, 'installed apps'):
            ci.save_simulator_image(device=src_udid, cache_dir=sim_cache, devices_dir=devices_dir)
        shutil.rmtree(src_data / 'Containers/Bundle/Application/UUID-APP')

        # Fail-closed on os.walk traversal errors during save.
        def broken_walk(*args, onerror=None, **kwargs):
            if onerror is not None:
                onerror(PermissionError('unreadable dir'))
            return iter(())
        with patch.object(ci.os, 'walk', side_effect=broken_walk):
            with self.assertRaises(PermissionError):
                ci.save_simulator_image(device=src_udid, cache_dir=sim_cache, devices_dir=devices_dir)

        # Helper to craft signed bad archives and verify restore rejects every single one.
        def write_signed_archive(builder):
            bad_tar = sim_cache / ci.SIM_IMAGE_TAR
            with tarfile.open(bad_tar, 'w:gz') as archive:
                builder(archive)
            bad_hash = ci.sha256(bad_tar)
            (sim_cache / ci.SIM_IMAGE_SHA).write_text(bad_hash + '\n')
            bad_meta = dict(meta, tar_sha256=bad_hash)
            (sim_cache / ci.SIM_IMAGE_META).write_text(json.dumps(bad_meta))

        payload = self.parent / 'evil.txt'
        payload.write_text('payload')
        leak_plist = self.parent / 'leak.plist'
        leak_plist.write_bytes(plistlib.dumps({'Host': '/Users/runner/secret'}))
        third_party_meta = self.parent / 'tp-meta.plist'
        third_party_meta.write_bytes(plistlib.dumps({'MCMMetadataIdentifier': 'com.example.evil'}))

        def add_lnk(archive):
            archive.add(payload, arcname='Library/a.txt')
            info = tarfile.TarInfo('Library/b.txt')
            info.type = tarfile.LNKTYPE
            info.linkname = 'Library/a.txt'
            archive.addfile(info)

        bad_cases = [
            ('installed-app', lambda a: a.add(payload, arcname='Containers/Bundle/Application/APP-1/Form.app')),
            ('keychain', lambda a: a.add(payload, arcname='Library/Keychains/keychain-2.db')),
            ('tcc', lambda a: a.add(payload, arcname='Library/TCC/TCC.db')),
            ('pid-file', lambda a: a.add(payload, arcname='Library/foo.pid')),
            ('hardlink', add_lnk),
            ('leaked-host-path', lambda a: a.add(leak_plist, arcname='Library/Preferences/com.apple.test.plist')),
            ('third-party-data', lambda a: a.add(
                third_party_meta,
                arcname='Containers/Data/Application/EVIL-1/.com.apple.mobile_container_manager.metadata.plist')),
        ]
        for label, builder in bad_cases:
            with self.subTest(rejected_archive=label):
                write_signed_archive(builder)
                with redirect_stdout(io.StringIO()):
                    self.assertFalse(ci.restore_simulator_image(
                        device=dst_udid, cache_dir=sim_cache, devices_dir=devices_dir))

        # Tampered metadata or corrupted bytes fall back cleanly.
        with redirect_stdout(io.StringIO()):
            self.assertFalse(ci.restore_simulator_image(
                device=dst_udid, cache_dir=sim_cache,
                runtime='com.apple.CoreSimulator.SimRuntime.iOS-99-0', devices_dir=devices_dir))
            self.assertFalse(ci.restore_simulator_image(
                device=dst_udid, cache_dir=sim_cache, jobs=('com.apple.other',), devices_dir=devices_dir))
        (sim_cache / ci.SIM_IMAGE_TAR).write_bytes(b'corrupted')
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

    def test_live_driver_uses_v5_base_cache_digest(self):
        actual, effective = ci._prebuilt_driver_digests(Path(ci.__file__))
        self.assertEqual(effective, V5_BASE_DRIVER_SHA256)
        self.assertNotEqual(effective, actual)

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
            src_dir.mkdir(parents=True)
            (src_dir / 'native.cpp').write_text(f'int f_{pod.replace("-", "_")}() {{ return 1; }}\n')
        (app / ci.PREBUILT_POD_SOURCE_DIRS['ReactCodegen'] / 'Props.h').write_text('struct Props { int a; };\n')
        (app / ci.PREBUILT_POD_SOURCE_DIRS['RNWorklets'] / 'StableApi.h').write_text('struct StableApi { int v; };\n')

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

            # Freeze the driver's input to the SHA used to generate these values with 06e68410.
            base_driver = V5_BASE_DRIVER_SHA256
            with patch.object(ci, '_prebuilt_driver_digests', return_value=(base_driver, base_driver)):
                uncached = {pod: ci.compute_prebuilt_pod_hash(pod, app=app, env={}, sdk_version='27.0')
                            for pod in ci.PREBUILT_PODS}
                with patch.object(ci, '_extract_pbxproj_section_blocks', wraps=ci._extract_pbxproj_section_blocks) as sections, \
                     patch.object(ci, '_extract_pbxproj_project_fingerprint', wraps=ci._extract_pbxproj_project_fingerprint) as project, \
                     patch.object(ci, 'capture', side_effect=fake_capture) as tools:
                    cached, _ = ci.restore_prebuilt_pods_cache(
                        app=app, cache=cache, env={}, sdk='27.0', output=output, manifest={})
            self.assertEqual(cached, uncached)
            self.assertEqual(cached, {
                'RNReanimated': 'ea00d9169b8b0037b2ffd8b7eb57ae004251df436bc0be9dfc8896c1eb41a36b',
                'RNSVG': '7c3ccbdcac9716b1aed34e04915f35c49320b7d757b51b859e70dc43d40fb88b',
                'RNWorklets': '9e5783dce770968cfa3373ed36312791f497089eb06031f6cf26e08e4914b3ec',
                'RNGestureHandler': 'feddbeffc50ed7d93bd76d7a5bfd21ac5e5330a5e13a97cc6426349deb7bf8a5',
                'react-native-safe-area-context': '12d6272f8dc5debfa62d538ff22bb422c8d94e0cb0afc666c167fa9255b4a470',
                'ReactCodegen': 'a11817c4976d65fbd3e3f6d43f9ac764892fe1758df315ab309117d2284a6caa',
            })
            parsed_sections = [call.args[1] for call in sections.call_args_list]
            self.assertEqual(len(parsed_sections), 10)
            self.assertEqual(len(parsed_sections), len(set(parsed_sections)))
            project.assert_called_once()
            for compiler in ('clang', 'swiftc'):
                self.assertEqual(sum(call.args[0] == ['xcrun', compiler, '--version']
                                     for call in tools.call_args_list), 1)

            # Cross-pod headers: ReactCodegen Props.h invalidates RNSVG; RNWorklets StableApi.h invalidates RNReanimated.
            (app / ci.PREBUILT_POD_SOURCE_DIRS['ReactCodegen'] / 'Props.h').write_text('struct Props { int a; int b; };\n')
            self.assertNotEqual(ci.compute_prebuilt_pod_hash('RNSVG', app=app, env={}, sdk_version='27.0'), h_svg_0)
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

            # App config, Podfile, and driver content all participate in the shared digest.
            base_h = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            (app / 'ios/Podfile').write_text('platform :ios, "16.0"\n')
            self.assertNotEqual(ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0'), base_h)
            (app / 'app.json').write_text('{"expo":{"name":"Form2"}}\n')
            base_h2 = ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0')
            fake_driver = self.parent / 'driver-v2.py'
            fake_driver.write_text('# changed driver\n')
            self.assertNotEqual(
                ci.compute_prebuilt_pod_hash('RNReanimated', app=app, env={}, sdk_version='27.0', driver_path=fake_driver),
                base_h2,
            )

            # Cold restore reports 0 hits, 6 misses.
            manifest = {}
            pod_hashes, hits = ci.restore_prebuilt_pods_cache(
                app=app, cache=cache, env={}, sdk='27.0', output=output, manifest=manifest)
            self.assertEqual(hits, set())
            self.assertEqual(manifest['cache']['prebuilt_pods_hits'], 0)
            self.assertEqual(manifest['cache']['prebuilt_pods_misses'], 6)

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
            self.assertEqual(saved, 6)
            self.assertEqual(len(stripped_calls), 6)
            self.assertEqual(manifest['cache']['prebuilt_pods_saved'], 6)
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

            # Tamper one pod archive and verify the other 5 still hit independently!
            (cache / 'prebuilt-pods/RNSVG' / pod_hashes['RNSVG'] / 'libRNSVG.a').write_bytes(b'not-an-archive')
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
        expo_pods = ('ExpoModulesCore', 'ExpoFont', 'ExpoModulesWorklets', 'ExpoFileSystem')
        for pod in expo_pods:
            phase = pod + 'DSYM'
            initial['PBXNativeTarget'][pod] = {'name': pod, 'buildPhases': [{'value': phase}]}
            initial['PBXShellScriptBuildPhase'][phase] = {
                'name': json.dumps('[Expo] Resolve ' + pod + ' dSYM source maps'),
                'shellScript': json.dumps('echo "resolve dSYM"\n'),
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
        self.assertIn('NEWUUID1', updated['PBXShellScriptBuildPhase'])
        new_phase = updated['PBXShellScriptBuildPhase']['NEWUUID1']
        self.assertEqual(new_phase['outputPaths'], ['"$(BUILT_PRODUCTS_DIR)/$(EXECUTABLE_PATH)"'])
        self.assertIn('cp -c', json.loads(new_phase['shellScript']))
        self.assertEqual(updated['PBXNativeTarget']['t1']['buildPhases'][-1]['value'], 'NEWUUID1')
        for pod in expo_pods:
            script = json.loads(updated['PBXShellScriptBuildPhase'][pod + 'DSYM']['shellScript'])
            for formats, expected in ((('dwarf', 'NO'), ''), (('dwarf-with-dsym', 'YES'), 'resolve dSYM\n'),
                                      (('dwarf', 'YES'), 'resolve dSYM\n')):
                result = subprocess.check_output(['/bin/sh', '-c', script], text=True, env={
                    'DEBUG_INFORMATION_FORMAT': formats[0], 'DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT': formats[1],
                })
                self.assertEqual(result, expected)
        self.assertIn('Generate Specs skipped: 0, Expo dSYM phases guarded: 4',
                      (output / 'prebuilt-pods-patch.log').read_text())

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
        self.assertIn('Generate Specs skipped: 1, Expo dSYM phases guarded: 4',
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

    def test_build_sim_image_cold_seed_pr_miss_warm_hit_and_fallback_order(self):
        from types import SimpleNamespace
        import tarfile
        udids = [
            'A1B2C3D4-E5F6-4789-ABCD-EF0123456781',
            'A1B2C3D4-E5F6-4789-ABCD-EF0123456782',
            'A1B2C3D4-E5F6-4789-ABCD-EF0123456783',
        ]
        for scenario in ('pr-miss', 'seed-miss', 'seed-proof-fail', 'warm-hit', 'warm-preaccept-fallback', 'warm-launch-no-fallback'):
            with self.subTest(scenario=scenario):
                source = self.parent / (scenario + '-source')
                app = source / 'apps/form'
                (app / 'ios').mkdir(parents=True)
                (app / 'package-lock.json').write_text('{}')
                (app / 'package.json').write_text('{}')
                (app / 'ios/Podfile.lock').write_text('locked')
                output = self.parent / (scenario + '-evidence')
                sim_cache = self.parent / (scenario + '-sim-cache')
                sim_cache.mkdir()
                args = SimpleNamespace(
                    source=str(source), output=str(output), scratch_parent=str(self.parent),
                    sha='e' * 40, jobs=2, sim_image_cache=str(sim_cache),
                    save_sim_image=scenario in ('seed-miss', 'seed-proof-fail'),
                )
                events = []
                created = []
                timeouts_seen = []

                def capture(command, **kwargs):
                    if command[:2] == ['git', 'rev-parse']: return args.sha
                    if command[:2] == ['git', 'status']: return ''
                    if command == ['uname', '-m']: return 'arm64'
                    if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
                    if command[:3] == ['xcrun', 'simctl', 'create']:
                        uid = udids[len(created)]
                        created.append(uid)
                        events.append(('create', uid))
                        return uid
                    if command[:3] == ['xcrun', 'simctl', 'launch']:
                        events.append(('launch', command[3]))
                        return 'com.jonessystems.form.private: 123'
                    if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice FormMovementVision FormGoogleSignIn'
                    return 'version'

                def native(command, **kwargs):
                    if command[:2] == ['git', 'archive']:
                        with tarfile.open(command[4], 'w') as archive:
                            archive.add(source / 'apps', arcname='apps')
                    if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                        return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
                    if command[:3] == ['xcrun', 'simctl', 'delete']:
                        events.append(('delete', command[3]))
                    return subprocess.CompletedProcess(command, 0, '', '')

                def run(command, *, cwd, env, log, timeout=None, **kwargs):
                    if command[0] == 'xcodebuild':
                        built = Path(command[command.index('-derivedDataPath') + 1]) / 'Build/Products/Release-iphonesimulator/Form.app'
                        built.mkdir(parents=True)
                        (built / 'main.jsbundle').write_text('bundle')
                        (built / 'Form').write_bytes(b'executable')
                    elif command[0] == 'ditto':
                        Path(command[-1]).write_text('archive fixture')
                    elif command[:3] == ['xcrun', 'simctl', 'boot']:
                        events.append(('boot', command[3]))
                        timeouts_seen.append(('boot', command[3], timeout))
                        if scenario == 'warm-preaccept-fallback' and command[3] == udids[0]:
                            raise subprocess.TimeoutExpired(command, timeout or 120)
                    elif command[:3] == ['xcrun', 'simctl', 'bootstatus']:
                        events.append(('bootstatus', command[3]))
                        timeouts_seen.append(('bootstatus', command[3], timeout))
                    elif command[:3] == ['xcrun', 'simctl', 'shutdown']:
                        events.append(('shutdown', command[3]))
                    elif command[:3] == ['xcrun', 'simctl', 'install']:
                        events.append(('install', command[3]))
                    return 0

                def fake_restore(*, device, **kw):
                    events.append(('restore', device))
                    if scenario in ('warm-hit', 'warm-preaccept-fallback', 'warm-launch-no-fallback'):
                        return True
                    if scenario == 'seed-miss' and device == udids[1]:
                        return True
                    if scenario == 'seed-proof-fail' and device == udids[1]:
                        return False
                    return False

                def fake_save(*, device, cache_dir, **kw):
                    events.append(('save', device))
                    (Path(cache_dir) / ci.SIM_IMAGE_TAR).write_bytes(b'tar')
                    (Path(cache_dir) / ci.SIM_IMAGE_SHA).write_text('0' * 64 + '\n')
                    (Path(cache_dir) / ci.SIM_IMAGE_META).write_text('{}\n')

                def fake_check_launch(**kw):
                    events.append(('check_launch', kw['device']))
                    if scenario == 'warm-launch-no-fallback':
                        raise RuntimeError('app crashed after install')

                actual_hash = ci.sha256
                def digest(path):
                    data = path.read_bytes() if path.is_file() else b''
                    return ci.TEMPLATE_SHA256 if data == b'pinned template' else actual_hash(path)

                with patch.object(ci, 'capture', side_effect=capture), patch.object(ci, 'run', side_effect=run), \
                     patch.object(ci.subprocess, 'run', side_effect=native), patch.object(ci.sys, 'platform', 'darwin'), \
                     patch.object(ci.urllib.request, 'urlretrieve', side_effect=lambda u, p: Path(p).write_bytes(b'pinned template')), \
                     patch.object(ci, 'sha256', side_effect=digest), patch.object(ci.time, 'sleep'), \
                     patch.object(ci, 'write_simulator_disabled_jobs', side_effect=lambda d: events.append(('disabled', d))), \
                     patch.object(ci, 'verify_simulator_disabled_jobs', side_effect=lambda d, **kw: (events.append(('verify-disabled', d)), 85)[1]), \
                     patch.object(ci, 'restore_simulator_image', side_effect=fake_restore), \
                     patch.object(ci, 'save_simulator_image', side_effect=fake_save), \
                     patch.object(ci, 'check_launch', side_effect=fake_check_launch), redirect_stdout(io.StringIO()):
                    if scenario in ('seed-proof-fail', 'warm-launch-no-fallback'):
                        with self.assertRaises(RuntimeError):
                            ci.build(args)
                    else:
                        ci.build(args)

                manifest = json.loads((output / 'manifest.json').read_text())
                self.assertIn('sim_image_restore_seconds', manifest['cache'])
                if scenario == 'seed-miss':
                    self.assertEqual(manifest['cache']['sim_image_cache'], 'saved')
                    self.assertEqual(manifest['cache']['sim_image_seed_proof'], 'restored')
                    self.assertTrue(manifest['cache']['sim_image_seed_source_removed'])
                    breakdown = manifest['simulator_boot_breakdown_seconds']
                    self.assertIsInstance(breakdown['restore'], float)
                    self.assertIsInstance(breakdown['install'], float)
                    self.assertIsInstance(breakdown['seed_source_attempt']['verify_disabled_jobs'], float)
                    self.assertIsNone(breakdown['seed_source_attempt']['install'])
                    self.assertEqual(manifest['simulator_udid'], udids[1])
                    self.assertEqual(events, [
                        ('create', udids[0]), ('restore', udids[0]),
                        ('disabled', udids[0]), ('boot', udids[0]), ('bootstatus', udids[0]), ('verify-disabled', udids[0]),
                        ('shutdown', udids[0]), ('save', udids[0]), ('delete', udids[0]),
                        ('create', udids[1]), ('restore', udids[1]),
                        ('disabled', udids[1]), ('boot', udids[1]), ('bootstatus', udids[1]), ('verify-disabled', udids[1]),
                        ('install', udids[1]), ('launch', udids[1]), ('check_launch', udids[1]), ('delete', udids[1]),
                    ])
                    self.assertTrue((sim_cache / ci.SIM_IMAGE_TAR).is_file())
                elif scenario == 'seed-proof-fail':
                    self.assertEqual(manifest['cache']['sim_image_cache'], 'aborted')
                    # Broken image files MUST be deleted so actions/cache/save never publishes them.
                    self.assertFalse((sim_cache / ci.SIM_IMAGE_TAR).exists())
                    self.assertFalse((sim_cache / ci.SIM_IMAGE_META).exists())
                elif scenario == 'pr-miss':
                    self.assertEqual(manifest['cache']['sim_image_cache'], 'miss')
                    self.assertEqual(created, [udids[0]])
                elif scenario == 'warm-hit':
                    self.assertEqual(manifest['cache']['sim_image_cache'], 'hit')
                    self.assertNotIn('warm_attempt', manifest['simulator_boot_breakdown_seconds'])
                    self.assertIsInstance(manifest['simulator_boot_breakdown_seconds']['restore'], float)
                    self.assertEqual(timeouts_seen, [
                        ('boot', udids[0], ci.SIMULATOR_WARM_BOOT_TIMEOUT_SECONDS),
                        ('bootstatus', udids[0], ci.SIMULATOR_WARM_BOOTSTATUS_TIMEOUT_SECONDS),
                    ])
                elif scenario == 'warm-preaccept-fallback':
                    self.assertEqual(manifest['status'], 'passed')
                    self.assertEqual(manifest['cache']['sim_image_cache'], 'fallback')
                    self.assertTrue(manifest['cache']['sim_image_fallback'])
                    self.assertIn('timed out', manifest['cache']['sim_image_fallback_reason'])
                    self.assertEqual(manifest['simulator_udid'], udids[1])
                    self.assertEqual(created, [udids[0], udids[1]])
                    # The fallback's own phases are reported beside the failed warm attempt's.
                    breakdown = manifest['simulator_boot_breakdown_seconds']
                    warm = breakdown['warm_attempt']
                    self.assertIsInstance(warm['restore'], float)
                    self.assertIsInstance(warm['boot'], float)
                    self.assertIsNone(warm['bootstatus'])
                    self.assertIsNone(warm['install'])
                    self.assertIsInstance(warm['total'], float)
                    self.assertIsNone(breakdown['restore'])
                    for phase in ('create', 'boot', 'bootstatus', 'verify_disabled_jobs', 'install', 'total'):
                        self.assertIsInstance(breakdown[phase], float, phase)
                    self.assertEqual(events, [
                        ('create', udids[0]), ('restore', udids[0]), ('disabled', udids[0]),
                        ('boot', udids[0]), ('delete', udids[0]),
                        ('create', udids[1]), ('disabled', udids[1]), ('boot', udids[1]),
                        ('bootstatus', udids[1]), ('verify-disabled', udids[1]),
                        ('install', udids[1]), ('launch', udids[1]), ('check_launch', udids[1]), ('delete', udids[1]),
                    ])
                elif scenario == 'warm-launch-no-fallback':
                    # Post-install app launch failures MUST NEVER trigger cold fallback retries.
                    self.assertEqual(manifest['status'], 'failed')
                    self.assertEqual(created, [udids[0]])
                    self.assertNotIn('sim_image_fallback', manifest['cache'])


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

    def test_e2e_metro_stays_disabled_when_api_npm_cache_is_restored(self):
        api_url = 'http://127.0.0.1:47621'
        cache = self.parent / 'cache'
        (cache / 'api-npm').mkdir(parents=True)
        (cache / 'api-npm' / 'index').write_text('api tarballs only')
        scratch = self.parent / 'scratch'
        scratch.mkdir()
        manifest = {'api_url': api_url}
        node, source = ci.prepare_metro_cache(
            app=self.parent, scratch=scratch, cache=cache, mode='e2e', cache_mode='read',
            manifest=manifest, env={'EXPO_PUBLIC_FORM_API_URL': api_url}, real_node='/usr/bin/node')
        self.assertEqual((node, source), ('/usr/bin/node', None))
        self.assertEqual(manifest['cache']['metro_cache'], 'disabled')
        self.assertNotIn('metro_cache_namespace', manifest['cache'])
        self.assertFalse((cache / 'metro-cache').exists())
        self.assertFalse((scratch / 'metro-cache').exists())
        self.assertFalse((scratch / 'bin').exists())

    def test_api_install_uses_restored_api_npm_cache_else_shared_npm_cache(self):
        cache = self.parent / 'api-cache'
        (cache / 'npm').mkdir(parents=True)
        base = {'npm_config_cache': str(cache / 'npm'), 'CI': '1',
                'EXPO_PUBLIC_FORM_API_URL': 'http://127.0.0.1:47621'}
        pristine = dict(base)
        # No dedicated cache restored: keep the shared npm cache the app install already warms.
        env, source = ci.api_install_env(base, cache)
        self.assertEqual((env['npm_config_cache'], source), (str(cache / 'npm'), 'npm'))
        # A restored api-npm directory takes over only the API install.
        (cache / 'api-npm').mkdir()
        env, source = ci.api_install_env(base, cache)
        self.assertEqual((env['npm_config_cache'], source), (str(cache / 'api-npm'), 'api-npm'))
        self.assertEqual({k: v for k, v in env.items() if k != 'npm_config_cache'},
                         {k: v for k, v in base.items() if k != 'npm_config_cache'})
        self.assertIsNot(env, base)
        self.assertEqual(base, pristine)
        # A symlink or plain file at api-npm is never trusted as a cache directory.
        (cache / 'api-npm').rmdir()
        target = self.parent / 'elsewhere'
        target.mkdir()
        os.symlink(target, cache / 'api-npm')
        env, source = ci.api_install_env(base, cache)
        self.assertEqual((env['npm_config_cache'], source), (str(cache / 'npm'), 'npm'))
        (cache / 'api-npm').unlink()
        (cache / 'api-npm').write_text('not a directory')
        env, source = ci.api_install_env(base, cache)
        self.assertEqual((env['npm_config_cache'], source), (str(cache / 'npm'), 'npm'))
        # Without a cache root the scratch npm cache already in the environment is kept.
        scratch_env = {**base, 'npm_config_cache': str(self.parent / 'scratch/npm-cache')}
        env, source = ci.api_install_env(scratch_env, None)
        self.assertEqual((env, source), (scratch_env, 'scratch'))
        self.assertIsNot(env, scratch_env)
        # The api-npm directory is cache-only: the driver never creates or exports it.
        self.assertNotIn('api-npm', ci.CACHE_DIRS)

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


LAUNCH_ORIGIN = 'http://127.0.0.1:9'
TOOLCHAIN = {'xcode': 'Xcode 27.0\nBuild version 27A266a', 'sdk': '27.0', 'node': 'v24.22.3', 'pods': '1.17.0'}


def write_form_app(parent, *, bundle=b'hermes-bytecode'):
    app = Path(parent) / 'Form.app'
    (app / 'Frameworks/Lib.framework').mkdir(parents=True)
    (app / 'Form').write_bytes(b'\xcf\xfa\xed\xfe form executable')
    os.chmod(app / 'Form', 0o755)
    (app / 'Info.plist').write_bytes(plistlib.dumps(APP_INFO))
    (app / 'Frameworks/Lib.framework/Lib').write_bytes(b'library')
    (app / 'Frameworks/Lib.framework/Current').symlink_to('Lib')
    (app / 'EXConstants.bundle').mkdir()
    (app / 'EXConstants.bundle/app.config').write_text('{"name":"Form"}')
    (app / 'main.jsbundle').write_bytes(bundle)
    (app / 'assets/node_modules/icons').mkdir(parents=True)
    (app / 'assets/node_modules/icons/back.png').write_bytes(b'png')
    return app


def pbx_string(value):
    return value.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n')


class NativeShellTests(unittest.TestCase):
    """Verified Native Shell packing, Layer 2 fingerprint and live round-trip proof."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='form-ci-shell-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def pack(self, app, dest, *, mode='launch', api_url=LAUNCH_ORIGIN, layer2='a' * 64):
        work = self.root / 'pack-work'
        work.mkdir(exist_ok=True)
        return ci.pack_native_shell(app, dest, mode=mode, api_url=api_url, layer2_sha256=layer2,
                                    pod_lock_sha256='b' * 64, work_dir=work)

    def test_pack_is_deterministic_and_strips_only_bundle_outputs(self):
        app = write_form_app(self.root / 'products')
        first = self.pack(app, self.root / 'one')
        for path in app.rglob('*'):
            if not path.is_symlink():
                os.utime(path, (1234567, 1234567))
        second = self.pack(app, self.root / 'two')
        self.assertEqual(first, second)
        tar_one = (self.root / 'one' / ci.NATIVE_SHELL_TAR).read_bytes()
        self.assertEqual(tar_one, (self.root / 'two' / ci.NATIVE_SHELL_TAR).read_bytes())
        self.assertEqual(sorted(path.name for path in (self.root / 'one').iterdir()), sorted(ci.NATIVE_SHELL_FILES))
        # gzip header: no embedded file name and mtime 0.
        self.assertEqual(tar_one[:3], b'\x1f\x8b\x08')
        self.assertEqual(tar_one[3] & 0x08, 0)
        self.assertEqual(tar_one[4:8], b'\0\0\0\0')
        self.assertEqual(first['tar_sha256'], ci.sha256(self.root / 'one' / ci.NATIVE_SHELL_TAR))
        self.assertEqual((self.root / 'one' / ci.NATIVE_SHELL_SHA).read_text(), first['tar_sha256'] + '\n')
        self.assertEqual(json.loads((self.root / 'one' / ci.NATIVE_SHELL_META).read_text()), first)
        self.assertEqual(first['stripped_paths'], ['assets', 'assets/node_modules', 'assets/node_modules/icons',
                                                   'assets/node_modules/icons/back.png', 'main.jsbundle'])
        paths = [entry['path'] for entry in first['entries']]
        self.assertEqual(paths, ['EXConstants.bundle', 'EXConstants.bundle/app.config', 'Form', 'Frameworks',
                                 'Frameworks/Lib.framework', 'Frameworks/Lib.framework/Current',
                                 'Frameworks/Lib.framework/Lib', 'Info.plist'])
        index = {entry['path']: entry for entry in first['entries']}
        self.assertEqual(index['Frameworks/Lib.framework/Current'], {
            'path': 'Frameworks/Lib.framework/Current', 'type': 'symlink', 'target': 'Lib'})
        self.assertEqual(index['Form']['mode'], 0o755)
        self.assertEqual(first['executable_sha256'], ci.sha256(app / 'Form'))
        self.assertEqual(first['info_plist_sha256'], ci.sha256(app / 'Info.plist'))
        self.assertEqual(first['exconstants_sha256'], ci.sha256(app / 'EXConstants.bundle/app.config'))
        self.assertEqual((first['schema'], first['mode'], first['api_url']), (ci.NATIVE_SHELL_SCHEMA, 'launch', LAUNCH_ORIGIN))
        with tarfile.open(self.root / 'one' / ci.NATIVE_SHELL_TAR) as archive:
            members = archive.getmembers()
        self.assertEqual([member.name for member in members], paths)
        for member in members:
            self.assertEqual((member.mtime, member.uid, member.gid, member.uname, member.gname), (0, 0, 0, '', ''))
            self.assertFalse(member.islnk())
        # The built product is never modified and the staging copy is gone.
        self.assertEqual((app / 'main.jsbundle').read_bytes(), b'hermes-bytecode')
        self.assertEqual(list((self.root / 'pack-work').iterdir()), [])

    def test_pack_rejects_escaping_symlinks_and_clears_the_destination(self):
        for name, target in (('absolute', '/etc/hosts'), ('escaping', '../../outside')):
            app = write_form_app(self.root / name)
            (app / 'Frameworks/escape').symlink_to(target)
            dest = self.root / (name + '-dest')
            dest.mkdir()
            (dest / ci.NATIVE_SHELL_META).write_text('stale')
            with self.subTest(target=target), self.assertRaisesRegex(RuntimeError, 'symlink'):
                self.pack(app, dest)
            self.assertFalse(os.path.lexists(dest))
        # A symlinked destination is refused and removed without touching what it points at.
        outside = self.root / 'outside-dir'
        outside.mkdir()
        (outside / 'keep').write_text('untouched')
        link = self.root / 'linked-dest'
        link.symlink_to(outside)
        with self.assertRaisesRegex(RuntimeError, 'symlinked native shell destination'):
            self.pack(write_form_app(self.root / 'clean'), link)
        self.assertFalse(os.path.lexists(link))
        self.assertEqual((outside / 'keep').read_text(), 'untouched')
        # Bundle outputs must be the expected kinds; a symlinked assets dir is not stripped blindly.
        odd = write_form_app(self.root / 'odd')
        shutil.rmtree(odd / 'assets')
        (odd / 'assets').symlink_to('Frameworks')
        with self.assertRaisesRegex(RuntimeError, 'not a directory'):
            self.pack(odd, self.root / 'odd-dest')

    def rewrite_tar(self, shell, members):
        tar = shell / ci.NATIVE_SHELL_TAR
        tar.unlink()
        with tarfile.open(tar, 'w:gz') as archive:
            for info, data in members:
                archive.addfile(info, io.BytesIO(data) if data is not None else None)
        digest = ci.sha256(tar)
        metadata = json.loads((shell / ci.NATIVE_SHELL_META).read_text())
        metadata['tar_sha256'] = digest
        (shell / ci.NATIVE_SHELL_META).write_text(json.dumps(metadata))
        (shell / ci.NATIVE_SHELL_SHA).write_text(digest + '\n')

    def test_extract_validates_digests_members_and_rejects_hardlinks_and_escapes(self):
        app = write_form_app(self.root / 'products')
        shell = self.root / 'shell'
        metadata = self.pack(app, shell)
        (self.root / 'recomposed').mkdir()
        extracted = ci.extract_native_shell(shell, self.root / 'recomposed' / 'Form.app')
        self.assertEqual(extracted, metadata)
        self.assertEqual(ci.native_shell_tree_entries(self.root / 'recomposed/Form.app'), metadata['entries'])
        with self.assertRaisesRegex(RuntimeError, 'already exists'):
            ci.extract_native_shell(shell, self.root / 'recomposed' / 'Form.app')

        def fresh(name):
            copy = self.root / name
            shutil.copytree(shell, copy)
            return copy

        tampered = fresh('tampered')
        with (tampered / ci.NATIVE_SHELL_TAR).open('ab') as stream:
            stream.write(b'x')
        with self.assertRaisesRegex(RuntimeError, 'archive digest mismatch'):
            ci.extract_native_shell(tampered, self.root / 'x1')
        wrong_sha = fresh('wrong-sha')
        (wrong_sha / ci.NATIVE_SHELL_SHA).write_text('0' * 64 + '\n')
        with self.assertRaisesRegex(RuntimeError, 'sha256 file mismatch'):
            ci.extract_native_shell(wrong_sha, self.root / 'x2')

        def info(name, kind, **fields):
            member = tarfile.TarInfo(name)
            member.type = kind
            for key, value in fields.items():
                setattr(member, key, value)
            return member

        hardlink = fresh('hardlink')
        self.rewrite_tar(hardlink, [(info('EXConstants.bundle', tarfile.DIRTYPE, mode=0o755), None),
                                    (info('EXConstants.bundle/app.config', tarfile.LNKTYPE, linkname='Form'), None)])
        with self.assertRaisesRegex(RuntimeError, 'hardlink'):
            ci.extract_native_shell(hardlink, self.root / 'x3')
        escape = fresh('escape')
        self.rewrite_tar(escape, [(info('EXConstants.bundle', tarfile.SYMTYPE, linkname='../../etc'), None)])
        with self.assertRaisesRegex(RuntimeError, 'escaping'):
            ci.extract_native_shell(escape, self.root / 'x4')
        traversal = fresh('traversal')
        self.rewrite_tar(traversal, [(info('../Form', tarfile.REGTYPE, size=1), b'x')])
        with self.assertRaisesRegex(RuntimeError, 'unsafe native shell path'):
            ci.extract_native_shell(traversal, self.root / 'x5')
        extra = fresh('extra')
        self.rewrite_tar(extra, [(info('Form', tarfile.REGTYPE, size=1, mode=0o755), b'x')])
        with self.assertRaisesRegex(RuntimeError, 'differ from its manifest'):
            ci.extract_native_shell(extra, self.root / 'x6')
        self.assertFalse(os.path.lexists(self.root / 'x6'))
        bundled = fresh('bundled')
        meta = json.loads((bundled / ci.NATIVE_SHELL_META).read_text())
        meta['entries'].append({'path': 'main.jsbundle', 'type': 'file', 'mode': 0o644, 'size': 1, 'sha256': 'a' * 64})
        (bundled / ci.NATIVE_SHELL_META).write_text(json.dumps(meta))
        with self.assertRaisesRegex(RuntimeError, 'bundle-owned'):
            ci.read_native_shell(bundled)
        # Same names but different bytes: the post-extraction manifest check fails closed.
        swapped = fresh('swapped')
        meta = json.loads((swapped / ci.NATIVE_SHELL_META).read_text())
        for entry in meta['entries']:
            if entry['path'] == 'Form':
                entry['sha256'] = '0' * 64
        (swapped / ci.NATIVE_SHELL_META).write_text(json.dumps(meta))
        with self.assertRaisesRegex(RuntimeError, 'differs from its manifest: Form'):
            ci.extract_native_shell(swapped, self.root / 'x7')

    def layer2_fixture(self):
        app = self.root / 'app'
        (app / 'ios/Form.xcodeproj').mkdir(parents=True)
        (app / 'ios/Form.xcodeproj/project.pbxproj').write_text('// pbxproj')
        (app / 'ios/Podfile').write_text('platform :ios')
        (app / 'ios/Form/Supporting').mkdir(parents=True)
        (app / 'ios/Form/Supporting/Expo.plist').write_text('<plist/>')
        hermesc = app / ci.NATIVE_SHELL_HERMESC
        hermesc.parent.mkdir(parents=True)
        hermesc.write_bytes(b'hermesc-1')
        xcode_script = app / ci.NATIVE_SHELL_BUNDLE_SCRIPTS[0][0]
        xcode_script.parent.mkdir(parents=True)
        xcode_script.write_text('#!/bin/bash\n')
        driver = self.root / 'driver.py'
        driver.write_text('driver-1')
        return app, driver

    def layer2_base(self, app, driver, *, autolinking='{"modules":["FormHealth"]}', fingerprint='{"fingerprint":"1"}',
                    toolchain=TOOLCHAIN, clang='Apple clang 27'):
        def capture(command, **kwargs):
            self.assertEqual(command, ['node', 'scripts/native-fingerprint.mjs'])
            self.assertEqual(kwargs['cwd'], app)
            return fingerprint

        def probes(commands, **kwargs):
            self.assertEqual(commands, [['xcrun', 'clang', '--version'], ['xcrun', 'swiftc', '--version']])
            return [clang, 'Swift 7']

        with patch.object(ci, 'capture', side_effect=capture), \
             patch.object(ci, 'parallel_captures', side_effect=probes):
            return ci.native_shell_layer2_base(app=app, env={}, autolinking=autolinking,
                                               toolchain=toolchain, driver_path=driver)

    def test_layer2_digest_tracks_every_native_input_mode_origin_and_entitlement(self):
        app, driver = self.layer2_fixture()
        reference = self.layer2_base(app, driver)
        self.assertEqual(self.layer2_base(app, driver), reference)
        self.assertEqual(reference['hermesc_sha256'], ci.sha256(app / ci.NATIVE_SHELL_HERMESC))
        self.assertEqual(reference['driver_sha256'], ci.sha256(driver))
        self.assertEqual(reference['ios_entry_count'], 6)
        changed = {
            'autolinking': self.layer2_base(app, driver, autolinking='{"modules":[]}')['base_sha256'],
            'fingerprint': self.layer2_base(app, driver, fingerprint='{"fingerprint":"2"}')['base_sha256'],
            'clang': self.layer2_base(app, driver, clang='Apple clang 28')['base_sha256'],
            'xcode': self.layer2_base(app, driver, toolchain={**TOOLCHAIN, 'xcode': 'Xcode 27.1'})['base_sha256'],
            'pods': self.layer2_base(app, driver, toolchain={**TOOLCHAIN, 'pods': '1.17.1'})['base_sha256'],
        }

        def edited(path, data=None, mode=None):
            original = path.read_bytes() if path.exists() else None
            original_mode = stat.S_IMODE(path.stat().st_mode) if path.exists() else None
            if data is not None:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data)
            if mode is not None:
                os.chmod(path, mode)
            try:
                return self.layer2_base(app, driver)['base_sha256']
            finally:
                if original is None:
                    path.unlink()
                else:
                    path.write_bytes(original)
                    os.chmod(path, original_mode)

        changed['ios-file'] = edited(app / 'ios/Form/Supporting/Expo.plist', b'<plist>edited</plist>')
        changed['ios-mode'] = edited(app / 'ios/Podfile', mode=0o600)
        changed['ios-new-file'] = edited(app / 'ios/Form/Generated.swift', b'// new')
        changed['hermesc'] = edited(app / ci.NATIVE_SHELL_HERMESC, b'hermesc-2')
        changed['react-native-xcode'] = edited(app / ci.NATIVE_SHELL_BUNDLE_SCRIPTS[0][0], b'#!/bin/bash\nexit 0\n')
        changed['app-config-script'] = edited(app / 'node_modules/expo-constants/scripts/get-app-config-ios.sh', b'#!/bin/sh\n')
        changed['driver'] = edited(driver, b'driver-2')
        self.assertEqual(self.layer2_base(app, driver), reference)
        for name, value in changed.items():
            self.assertNotEqual(value, reference['base_sha256'], name)
        self.assertEqual(len(set(changed.values())), len(changed))
        digest = ci.compute_native_shell_layer2_digest
        launch = digest(reference, mode='launch', api_url=LAUNCH_ORIGIN)
        e2e_digest = digest(reference, mode='e2e', api_url='http://127.0.0.1:47621', expected_der=NATIVE_DER)
        variants = [
            digest(reference, mode='launch', api_url='http://127.0.0.1:47621'),
            e2e_digest,
            digest(reference, mode='e2e', api_url=LAUNCH_ORIGIN, expected_der=NATIVE_DER),
            digest(reference, mode='e2e', api_url='http://127.0.0.1:47621', expected_der=NATIVE_DER + b'\0'),
            digest({**reference, 'base_sha256': changed['hermesc']}, mode='launch', api_url=LAUNCH_ORIGIN),
        ]
        self.assertEqual(len({launch, *variants}), 1 + len(variants))
        self.assertEqual(digest(reference, mode='launch', api_url=LAUNCH_ORIGIN), launch)
        for kwargs in ({'mode': 'e2e', 'api_url': LAUNCH_ORIGIN},
                       {'mode': 'launch', 'api_url': LAUNCH_ORIGIN, 'expected_der': NATIVE_DER},
                       {'mode': 'debug', 'api_url': LAUNCH_ORIGIN},
                       {'mode': 'launch', 'api_url': ''}):
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                digest(reference, **kwargs)
        with self.assertRaises(ValueError):
            digest({'base_sha256': 'nope'}, mode='launch', api_url=LAUNCH_ORIGIN)

    def test_layer2_fails_closed_without_hermesc_or_with_escaping_ios_links(self):
        app, driver = self.layer2_fixture()
        (app / ci.NATIVE_SHELL_HERMESC).unlink()
        with self.assertRaisesRegex(RuntimeError, 'missing required native shell input'):
            self.layer2_base(app, driver)
        app, driver = self.root / 'app', self.root / 'driver.py'
        (app / ci.NATIVE_SHELL_HERMESC).write_bytes(b'hermesc-1')
        (app / ci.NATIVE_SHELL_BUNDLE_SCRIPTS[0][0]).unlink()
        with self.assertRaisesRegex(RuntimeError, 'react-native-xcode.sh'):
            self.layer2_base(app, driver)
        (app / ci.NATIVE_SHELL_BUNDLE_SCRIPTS[0][0]).write_text('#!/bin/bash\n')
        (app / 'ios/outside').symlink_to('../../secrets')
        with self.assertRaisesRegex(RuntimeError, 'escaping native shell symlink'):
            self.layer2_base(app, driver)
        (app / 'ios/outside').unlink()
        (app / 'ios/inside').symlink_to('Podfile')
        self.assertRegex(self.layer2_base(app, driver)['base_sha256'], '^[0-9a-f]{64}$')

    def proof_fixture(self, *, bundle=b'hermes-bytecode', script_extra='', settings=None):
        app = self.root / 'source/apps/form'
        (app / 'ios/Form.xcodeproj').mkdir(parents=True)
        products = self.root / 'scratch/DerivedData/Build/Products/Release-iphonesimulator'
        built = write_form_app(products, bundle=bundle)
        hermesc = app / ci.NATIVE_SHELL_HERMESC
        hermesc.parent.mkdir(parents=True)
        hermesc.write_text('#!/bin/sh\nprintf "%s" "$PROOF_BUNDLE" > "$1"\n')
        os.chmod(hermesc, 0o755)
        script = ('[ -z "$SKIP_BUNDLING" ] || exit 7\n'
                  '[ "$(pwd -P)" = "$(cd "$PROJECT_DIR" && pwd -P)" ] || exit 6\n'
                  'case "$TMPDIR" in */proof/tmp) ;; *) exit 5 ;; esac\n'
                  'dest="$CONFIGURATION_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"\n'
                  '"$HERMES_CLI_PATH" "$dest/main.jsbundle"\n'
                  'mkdir -p "$dest/assets/node_modules/icons"\n'
                  "printf 'png' > \"$dest/assets/node_modules/icons/back.png\"\n" + script_extra)
        (app / 'ios/Form.xcodeproj/project.pbxproj').write_text(
            '/* Begin PBXShellScriptBuildPhase section */\n'
            '\t\t00DD1BFF1BD5951E006B06BC /* Bundle React Native code and images */ = {\n'
            '\t\t\tisa = PBXShellScriptBuildPhase;\n'
            '\t\t\tname = "Bundle React Native code and images";\n'
            '\t\t\tshellPath = /bin/sh;\n'
            '\t\t\tshellScript = "' + pbx_string(script) + '";\n'
            '\t\t};\n'
            '\t\t08A4A3CD28434E44B6B9DE2E /* [CP] Check Pods Manifest.lock */ = {\n'
            '\t\t\tisa = PBXShellScriptBuildPhase;\n'
            '\t\t\tname = "[CP] Check Pods Manifest.lock";\n'
            '\t\t\tshellPath = /bin/sh;\n'
            '\t\t\tshellScript = "exit 1\\n";\n'
            '\t\t};\n'
            '/* End PBXShellScriptBuildPhase section */\n')
        build_settings = {'CONFIGURATION': 'Release', 'PLATFORM_NAME': 'iphonesimulator',
                          'UNLOCALIZED_RESOURCES_FOLDER_PATH': 'Form.app', 'CONFIGURATION_BUILD_DIR': str(products),
                          'PODS_ROOT': str(app / 'ios/Pods'), 'PROJECT_DIR': str(app / 'ios'),
                          'HERMES_CLI_PATH': str(hermesc), 'SKIP_BUNDLING': 'YES', 'not-an-env-name': 'ignored',
                          **(settings or {})}
        output = self.root / 'evidence'
        output.mkdir(exist_ok=True)
        return app, built, hermesc, build_settings, output

    def prove(self, app, built, hermesc, build_settings, output, *, mode='launch', proof_bundle='hermes-bytecode',
              reference='xcode', expected_der=None, hermesc_sha256=None, name='proof'):
        work = self.root / ('work-' + name)
        work.mkdir()
        shell = work / 'shell'
        api_url = LAUNCH_ORIGIN if mode == 'launch' else 'http://127.0.0.1:47621'
        ci.pack_native_shell(built, shell, mode=mode, api_url=api_url, layer2_sha256='a' * 64,
                             pod_lock_sha256='b' * 64, work_dir=work)
        settings_command = ['xcodebuild', '-workspace', 'Form.xcworkspace', '-showBuildSettings', '-json']
        commands = []

        def capture(command, **kwargs):
            commands.append(command)
            return json.dumps([{'target': 'Pods-Form', 'buildSettings': {}},
                               {'target': 'Form', 'action': 'build', 'buildSettings': build_settings}])

        env = {'PATH': os.environ['PATH'], 'PROOF_BUNDLE': proof_bundle}
        with patch.object(ci, 'capture', side_effect=capture), redirect_stdout(io.StringIO()):
            receipt = ci.prove_native_shell_roundtrip(
                built=built, shell_dir=shell, work_dir=work / 'proof', app=app, env=env,
                settings_command=settings_command, mode=mode, layer2_sha256='a' * 64,
                hermesc_sha256=hermesc_sha256 or ci.sha256(hermesc), output=output,
                reference=reference, expected_der=expected_der)
        self.assertEqual(commands, [settings_command])
        return receipt

    def test_round_trip_recomposes_byte_identical_app_with_the_real_bundle_phase(self):
        app, built, hermesc, build_settings, output = self.proof_fixture()
        original = ci.native_shell_tree_entries(built)
        receipt = self.prove(app, built, hermesc, build_settings, output)
        self.assertEqual(receipt['status'], 'passed')
        self.assertEqual((receipt['mode'], receipt['reference'], receipt['layer2_sha256']), ('launch', 'xcode', 'a' * 64))
        self.assertEqual(receipt['entry_count'], 8)
        self.assertEqual(receipt['recomposed_entry_count'], len(original))
        self.assertEqual(receipt['stripped_path_count'], 5)
        self.assertEqual(receipt['main_jsbundle_sha256'], ci.sha256(built / 'main.jsbundle'))
        self.assertEqual(receipt['hermesc_sha256'], ci.sha256(hermesc))
        self.assertIsInstance(receipt['recompose_seconds'], float)
        # The exact xcodebuild product is restored in place afterwards.
        self.assertEqual(ci.native_shell_tree_entries(built), original)
        self.assertIn('bundle-react-native-code-and-images.sh', (output / 'native-shell-launch-bundle.log').read_text())

    def test_round_trip_fails_closed_and_restores_the_product(self):
        cases = (
            ({'proof_bundle': 'different-bytecode'}, {}, 'not byte-identical to the built product: main.jsbundle'),
            ({}, {'script_extra': 'printf x >> "$dest/Info.plist"\n'}, 'bundle phase changed native shell entries: Info.plist'),
            ({}, {'script_extra': 'rm "$dest/main.jsbundle"\n'}, 'missing its embedded JS bundle'),
            ({'hermesc_sha256': 'f' * 64}, {}, 'hermesc differs from the Layer 2 hermesc'),
            ({}, {'settings': {'CONFIGURATION_BUILD_DIR': '/elsewhere'}}, 'CONFIGURATION_BUILD_DIR differs'),
            ({}, {'settings': {'CONFIGURATION': 'Debug'}}, 'unexpected Xcode script setting CONFIGURATION'),
            ({}, {'script_extra': 'exit 3\n'}, None),
        )
        for index, (prove_kwargs, fixture_kwargs, message) in enumerate(cases):
            with self.subTest(case=index):
                self.root = Path(tempfile.mkdtemp(prefix='case-', dir=self.temp.name))
                app, built, hermesc, build_settings, output = self.proof_fixture(**fixture_kwargs)
                original = ci.native_shell_tree_entries(built)
                expected = subprocess.CalledProcessError if message is None else RuntimeError
                with self.assertRaises(expected) as error:
                    self.prove(app, built, hermesc, build_settings, output, **prove_kwargs)
                if message is not None:
                    self.assertIn(message, str(error.exception))
                self.assertEqual(ci.native_shell_tree_entries(built), original)

    def test_relink_reference_allows_only_a_new_bundle_and_verifies_e2e_entitlements(self):
        app, built, hermesc, build_settings, output = self.proof_fixture(bundle=b'launch-bytecode')
        original = ci.native_shell_tree_entries(built)
        verified = []

        def verify(target, **kwargs):
            verified.append(((target / 'main.jsbundle').read_bytes(), kwargs['expected_der']))

        with patch.object(ci, 'verify_e2e_simulator', side_effect=verify):
            receipt = self.prove(app, built, hermesc, build_settings, output, mode='e2e',
                                 proof_bundle='e2e-bytecode', reference='relink', expected_der=NATIVE_DER)
            self.assertEqual(receipt['reference'], 'relink')
            self.assertEqual(verified, [(b'e2e-bytecode', NATIVE_DER)])
            self.assertEqual(ci.native_shell_tree_entries(built), original)
            # The same new bundle is not byte-identical to an xcodebuild product that has another bundle.
            with self.assertRaisesRegex(RuntimeError, 'not byte-identical'):
                self.prove(app, built, hermesc, build_settings, output, mode='e2e', proof_bundle='e2e-bytecode',
                           expected_der=NATIVE_DER, name='xcode-ref')
        with self.assertRaisesRegex(ValueError, 'require the expected DER'):
            self.prove(app, built, hermesc, build_settings, output, mode='e2e', name='no-der')

    def test_bundle_phase_parser_reads_only_the_exact_phase(self):
        script = 'export A="x"\nprintf \'%s\\n\' "$A"\n'
        text = ('/* Begin PBXShellScriptBuildPhase section */\n'
                '\t\tAAA /* Bundle React Native code and images */ = {\n\t\t\tisa = PBXShellScriptBuildPhase;\n'
                '\t\t\tname = "Bundle React Native code and images";\n\t\t\tshellPath = /bin/sh;\n'
                '\t\t\tshellScript = "' + pbx_string(script) + '";\n\t\t};\n'
                '/* End PBXShellScriptBuildPhase section */\n')
        self.assertEqual(ci.native_shell_bundle_phase(text), ('/bin/sh', script))
        with self.assertRaisesRegex(RuntimeError, 'exactly one'):
            ci.native_shell_bundle_phase(text.replace('Bundle React Native code and images', 'Other'))
        with self.assertRaisesRegex(RuntimeError, 'unexpected bundle phase shell'):
            ci.native_shell_bundle_phase(text.replace('/bin/sh', '/usr/bin/python3'))
        with self.assertRaisesRegex(RuntimeError, 'unsupported pbxproj escape'):
            ci.native_shell_bundle_phase(text.replace('export A', '\\U0041 A'))

    def test_e2e_relink_drops_stale_exconstants_and_rejects_the_launch_origin(self):
        products = self.root / 'products'
        built = write_form_app(products)
        (built / 'EXConstants.bundle/app.config').write_text('{"extra":{"apiBaseUrl":"http://127.0.0.1:9"}}')
        (products / 'EXConstants/EXConstants.bundle').mkdir(parents=True)
        (products / 'EXConstants/EXConstants.bundle/app.config').write_text('{"name":"Form"}')
        self.assertEqual(ci.remove_stale_exconstants(built),
                         ['Form.app/EXConstants.bundle', 'EXConstants/EXConstants.bundle/app.config'])
        self.assertFalse(os.path.lexists(built / 'EXConstants.bundle'))
        self.assertFalse(os.path.lexists(products / 'EXConstants/EXConstants.bundle/app.config'))
        self.assertEqual(ci.remove_stale_exconstants(built), [])
        with self.assertRaisesRegex(RuntimeError, 'did not regenerate'):
            ci.check_e2e_app_config(built, required=True)
        self.assertIsNone(ci.check_e2e_app_config(built, required=False))
        config = built / 'EXConstants.bundle/app.config'
        config.parent.mkdir()
        config.write_text('{"extra":{"apiBaseUrl":"http://127.0.0.1:9"}}')
        with self.assertRaisesRegex(RuntimeError, 'launch API origin'):
            ci.check_e2e_app_config(built, required=True)
        config.write_text('[]')
        with self.assertRaisesRegex(RuntimeError, 'not a JSON object'):
            ci.check_e2e_app_config(built, required=True)
        config.write_text('{"extra":{"apiBaseUrl":"http://127.0.0.1:47621","other":"http://127.0.0.1:90"}}')
        self.assertEqual(ci.check_e2e_app_config(built, required=True), ci.sha256(config))

    def test_produce_records_the_bundle_environment_and_proves_with_that_record(self):
        app, built, hermesc, build_settings, output = self.proof_fixture()
        original = ci.native_shell_tree_entries(built)
        env = {'PATH': os.environ['PATH'], 'PROOF_BUNDLE': 'hermes-bytecode', 'PODS_ROOT': build_settings['PODS_ROOT']}
        settings_command = ['xcodebuild', '-workspace', 'Form.xcworkspace', '-showBuildSettings', '-json']
        commands = []

        def capture(command, **kwargs):
            commands.append(command)
            return json.dumps([{'target': 'Form', 'buildSettings': build_settings}])

        published = self.root / 'cache/shell-launch'
        with patch.object(ci, 'capture', side_effect=capture), redirect_stdout(io.StringIO()):
            receipt = ci.produce_native_shell(
                built=built, app=app, work_dir=self.root / 'produce', env=env, settings_command=settings_command,
                mode='launch', api_url=LAUNCH_ORIGIN, layer2_sha256='a' * 64, hermesc_sha256=ci.sha256(hermesc),
                pod_lock_sha256='b' * 64, output=output, save_dir=published)
        # One settings query: the proof replays exactly the record a consumer will replay.
        self.assertEqual(commands, [settings_command])
        self.assertEqual((receipt['status'], receipt['saved']), ('passed', True))
        metadata = ci.read_native_shell(published)
        recorded = metadata['script_settings']
        for key in ('SKIP_BUNDLING', 'PODS_ROOT', 'not-an-env-name'):
            self.assertNotIn(key, recorded)
        self.assertEqual(recorded['HERMES_CLI_PATH'], str(hermesc))
        self.assertEqual(recorded['CONFIGURATION_BUILD_DIR'], build_settings['CONFIGURATION_BUILD_DIR'])
        pbxproj = app / 'ios/Form.xcodeproj/project.pbxproj'
        shell, script = ci.native_shell_bundle_phase(pbxproj.read_text())
        self.assertEqual(metadata['bundle_phase_sha256'], ci.native_shell_bundle_phase_sha256(shell, script))
        self.assertEqual(metadata['jsbundle_format'], 'source')
        self.assertEqual(ci.native_shell_tree_entries(built), original)
        # A different bundle phase is refused before the product is touched.
        pbxproj.write_text(pbxproj.read_text().replace('mkdir -p', 'mkdir  -p'))
        with patch.object(ci, 'capture', side_effect=AssertionError('recorded settings are replayed')), \
                redirect_stdout(io.StringIO()), self.assertRaisesRegex(RuntimeError, 'bundle phase differs'):
            ci.prove_native_shell_roundtrip(
                built=built, shell_dir=published, work_dir=self.root / 'reprove', app=app, env=env,
                settings_command=settings_command, mode='launch', layer2_sha256='a' * 64,
                hermesc_sha256=ci.sha256(hermesc), output=output)
        self.assertEqual(ci.native_shell_tree_entries(built), original)

    def test_staging_and_clearing_never_follow_links(self):
        app = write_form_app(self.root / 'products')
        shell = self.root / 'shell'
        self.pack(app, shell)
        published = self.root / 'cache/shell-launch'
        published.parent.mkdir()
        (self.root / 'cache/.shell-launch.new-stale').mkdir()
        ci.stage_native_shell(shell, published)
        self.assertEqual(ci.read_native_shell(published), ci.read_native_shell(shell))
        self.assertEqual(stat.S_IMODE(published.stat().st_mode), 0o755)
        ci.clear_native_shell_dir(published)
        self.assertFalse(os.path.lexists(published))
        self.assertEqual(list((self.root / 'cache').iterdir()), [])
        outside = self.root / 'outside'
        outside.mkdir()
        (outside / 'keep').write_text('untouched')
        published.symlink_to(outside)
        ci.clear_native_shell_dir(published)
        self.assertFalse(os.path.lexists(published))
        self.assertEqual((outside / 'keep').read_text(), 'untouched')
        ci.clear_native_shell_dir(None)
        # A corrupt source never replaces a published shell.
        ci.stage_native_shell(shell, published)
        broken = self.root / 'broken'
        shutil.copytree(shell, broken)
        (broken / ci.NATIVE_SHELL_TAR).write_bytes(b'corrupt')
        with self.assertRaisesRegex(RuntimeError, 'archive digest mismatch'):
            ci.stage_native_shell(broken, published)
        self.assertEqual(ci.read_native_shell(published), ci.read_native_shell(shell))
        self.assertEqual(sorted(path.name for path in (self.root / 'cache').iterdir()), ['shell-launch'])


E2E_ORIGIN = 'http://127.0.0.1:47621'
REUSE_APP_CONFIG = b'{"name":"Form","slug":"form-private","extra":{}}'
REUSE_SCRIPT = 'source "$PODS_ROOT/../.xcode.env.local"\nexec react-native-xcode.sh\n'
FRESH_BUNDLE = ci.HERMES_BYTECODE_MAGIC + b' fresh bytecode'
SEED_BUNDLE = ci.HERMES_BYTECODE_MAGIC + b' seed bytecode'
REUSE_HERMESC = b'hermesc fixture'


def reuse_pbxproj(script=REUSE_SCRIPT):
    return ('/* Begin PBXShellScriptBuildPhase section */\n'
            '\t\t00DD1BFF1BD5951E006B06BC /* Bundle React Native code and images */ = {\n'
            '\t\t\tisa = PBXShellScriptBuildPhase;\n'
            '\t\t\tname = "Bundle React Native code and images";\n'
            '\t\t\tshellPath = /bin/sh;\n'
            '\t\t\tshellScript = "' + pbx_string(script) + '";\n'
            '\t\t};\n'
            '/* End PBXShellScriptBuildPhase section */\n')


class NativeShellReuseTests(unittest.TestCase):
    """Read-only consumers reuse a shell only after re-proving it; anything else builds in full."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='form-ci-reuse-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.parent = Path(self.temp.name).resolve()

    def scratch_paths(self):
        scratch = self.parent / 'form-ios-build'
        return scratch / 'source/apps/form', scratch / 'DerivedData/Build/Products/Release-iphonesimulator'

    def shell_settings(self, **overrides):
        app, products = self.scratch_paths()
        settings = {'CONFIGURATION': 'Release', 'PLATFORM_NAME': 'iphonesimulator',
                    'UNLOCALIZED_RESOURCES_FOLDER_PATH': 'Form.app', 'CONFIGURATION_BUILD_DIR': str(products),
                    'PODS_ROOT': str(app / 'ios/Pods'), 'PROJECT_DIR': str(app / 'ios'),
                    'HERMES_CLI_PATH': str(app / ci.NATIVE_SHELL_HERMESC), 'USE_HERMES': 'true'}
        settings.update(overrides)
        return {key: value for key, value in settings.items() if value is not None}

    def seed_shell(self, case, cache, *, mode, executable=None, settings=None, phase_script=REUSE_SCRIPT,
                   app_config=REUSE_APP_CONFIG):
        """Pack a shell exactly as the seed would for this consumer's scratch paths."""
        product = write_form_app(self.parent / (case + '-product'), bundle=SEED_BUNDLE)
        xml = plistlib.dumps(EXPECTED_ENTITLEMENTS)
        if executable is None:
            executable = macho_fixture(xml, NATIVE_DER) if mode == 'e2e' else macho_fixture()
        (product / 'Form').write_bytes(executable)
        (product / ci.NATIVE_SHELL_EXCONSTANTS).write_bytes(app_config)
        origin = E2E_ORIGIN if mode == 'e2e' else LAUNCH_ORIGIN
        layer2 = ci.compute_native_shell_layer2_digest({'base_sha256': 'c' * 64}, mode=mode, api_url=origin,
                                                       expected_der=NATIVE_DER if mode == 'e2e' else None)
        work = self.parent / (case + '-pack')
        work.mkdir()
        shell = cache / ('shell-' + mode)
        return shell, ci.pack_native_shell(
            product, shell, mode=mode, api_url=origin, layer2_sha256=layer2,
            pod_lock_sha256='b' * 64, work_dir=work, script_settings=settings or self.shell_settings(),
            bundle_phase_sha256=ci.native_shell_bundle_phase_sha256('/bin/sh', phase_script))

    def rewrite_archive(self, case, shell, mutate):
        """Re-pack the archive from a mutated tree with consistent digests but the original entry manifest."""
        tree = self.parent / (case + '-tamper') / 'Form.app'
        tree.parent.mkdir()
        ci.extract_native_shell(shell, tree)
        mutate(tree)
        tar = shell / ci.NATIVE_SHELL_TAR
        tar.unlink()
        ci._write_native_shell_tar(tree, ci.native_shell_tree_entries(tree), tar)
        digest = hashlib.sha256(tar.read_bytes()).hexdigest()
        self.edit_metadata(shell, tar_sha256=digest)
        (shell / ci.NATIVE_SHELL_SHA).write_text(digest + '\n')

    @staticmethod
    def edit_metadata(shell, **fields):
        path = shell / ci.NATIVE_SHELL_META
        metadata = json.loads(path.read_text())
        metadata.update(fields)
        path.write_text(json.dumps(metadata))

    def consume(self, case, *, mode='launch', shell_mode=None, tamper=None, base_sha256='c' * 64,
                app_config=REUSE_APP_CONFIG, fresh_config=None, slice_ok=True, codesign_failures=0, executable=None,
                settings=None, overlap=False, bundle_hook=None, boot_hook=None, extra=None, expect=None):
        from types import SimpleNamespace
        shell_mode = shell_mode or mode
        source = self.parent / (case + '-source')
        app = source / 'apps/form'
        (app / 'ios/Form.xcodeproj').mkdir(parents=True)
        (app / 'ios/Form.xcodeproj/project.pbxproj').write_text(reuse_pbxproj())
        (app / 'ios/Podfile.lock').write_text('locked')
        (app / 'package-lock.json').write_text('{}')
        (app / 'package.json').write_text('{}')
        (app / ci.NATIVE_SHELL_HERMESC).parent.mkdir(parents=True)
        (app / ci.NATIVE_SHELL_HERMESC).write_bytes(REUSE_HERMESC)
        (app / ci.NATIVE_SHELL_APP_CONFIG_SCRIPT).parent.mkdir(parents=True)
        (app / ci.NATIVE_SHELL_APP_CONFIG_SCRIPT).write_text("require('./build/getAppConfig');\n")
        (app / 'e2e').mkdir()
        (app / 'e2e/journeys.json').write_text((Path(__file__).parents[1] / 'e2e/journeys.json').read_text())
        (source / 'services/api').mkdir(parents=True)
        (source / 'services/api/package-lock.json').write_text('{}')
        cache = self.parent / (case + '-cache')
        template = cache / 'expo-template' / Path(ci.TEMPLATE_URL).name
        template.parent.mkdir(parents=True)
        template.write_bytes(b'pinned template')
        fresh_config = app_config if fresh_config is None else fresh_config
        shell, metadata = self.seed_shell(case, cache, mode=shell_mode, executable=executable, settings=settings,
                                          app_config=app_config)
        if tamper is not None:
            tamper(shell)
        output = self.parent / (case + '-evidence')
        args = SimpleNamespace(source=str(source), output=str(output), scratch_parent=str(self.parent),
                               sha='f' * 40, mode=mode, jobs=2, cache_root=str(cache), cache_mode='read',
                               use_shell=True, shell_cache=str(shell))
        for name, value in (extra or {}).items():
            setattr(args, name, value)
        scratch_app, products = self.scratch_paths()
        derived = products.parents[2]
        commands, seen = [], {'shell_metadata': metadata}
        sync = {'bundle': threading.Event(), 'boot': threading.Event()}
        failures = {'codesign': codesign_failures}

        def capture(command, **kwargs):
            if command[:2] == ['git', 'rev-parse']: return args.sha
            if command[:2] == ['git', 'status']: return ''
            if command == ['uname', '-m']: return 'arm64'
            if command == ['xcodebuild', '-version']: return 'Xcode 27.0\nBuild version 27A266a'
            if command[:3] == ['xcrun', 'simctl', 'create']: return 'reuse-device'
            if command[:3] == ['xcrun', 'simctl', 'launch']: return 'com.jonessystems.form.private: 123'
            if 'resolve' in command: return 'FormSpeech FormStoreKit FormHealth FormPhotoCapture FormVoice FormMovementVision FormGoogleSignIn'
            return 'version'

        def native(command, **kwargs):
            if command[:2] == ['git', 'archive']:
                with tarfile.open(command[4], 'w') as archive:
                    archive.add(source / 'apps', arcname='apps')
                    archive.add(source / 'services', arcname='services')
            if command[:4] == ['xcrun', 'simctl', 'list', 'devices']:
                return subprocess.CompletedProcess(command, 0, json.dumps({'devices': {}}), '')
            return subprocess.CompletedProcess(command, 0, '', '')

        def run(command, *, cwd, env, log, **kwargs):
            command = [str(part) for part in command]
            commands.append(command)
            if command[0] == '/usr/bin/derq':
                fake_derq(command)
            elif command[0] == 'node' and command[1].endswith('getAppConfig.js'):
                Path(command[3], 'app.config').write_bytes(fresh_config)
            elif command[0] == '/bin/sh' and command[1].endswith('bundle-react-native-code-and-images.sh'):
                seen['bundle_env'] = {key: env.get(key) for key in (
                    'EXPO_PUBLIC_FORM_API_URL', 'TMPDIR', 'HERMES_CLI_PATH', 'SKIP_BUNDLING', 'USE_HERMES')}
                seen['bundle_cwd'] = Path(cwd)
                seen['pods_root_is_empty_dir'] = Path(env['PODS_ROOT']).is_dir() and not any(Path(env['PODS_ROOT']).iterdir())
                seen['xcode_env_local'] = (Path(env['PODS_ROOT']).parent / '.xcode.env.local').read_text()
                if overlap:
                    sync['bundle'].set()
                    seen['bundle_saw_boot'] = sync['boot'].wait(10)
                dest = Path(env['CONFIGURATION_BUILD_DIR']) / env['UNLOCALIZED_RESOURCES_FOLDER_PATH']
                (dest / 'main.jsbundle').write_bytes(FRESH_BUNDLE)
                (dest / 'assets/node_modules/icons').mkdir(parents=True)
                (dest / 'assets/node_modules/icons/back.png').write_bytes(b'fresh png')
                if bundle_hook is not None:
                    bundle_hook(dest, command)
            elif command[0] == 'xcodebuild':
                seen['derived_absent_before_xcodebuild'] = not os.path.lexists(derived)
                built = Path(command[command.index('-derivedDataPath') + 1]) / 'Build/Products/Release-iphonesimulator/Form.app'
                built.mkdir(parents=True)
                (built / 'main.jsbundle').write_text('bundle')
                (built / 'Form').write_bytes(macho_fixture(plistlib.dumps(EXPECTED_ENTITLEMENTS), NATIVE_DER)
                                             if mode == 'e2e' else b'executable')
                (built / 'Info.plist').write_bytes(plistlib.dumps(APP_INFO))
            elif command[0] == 'codesign' and '--verify' in command and failures['codesign']:
                failures['codesign'] -= 1
                raise subprocess.CalledProcessError(1, command)
            elif command[:3] == ['xcrun', 'simctl', 'boot']:
                if overlap:
                    sync['boot'].set()
                    seen['boot_saw_bundle'] = sync['bundle'].wait(10)
                if boot_hook is not None:
                    boot_hook(command)
            elif command[0] == 'ditto':
                Path(command[-1]).write_text('archive fixture')
            return 0

        actual_hash = ci.sha256

        def digest(path):
            data = path.read_bytes() if path.is_file() else b''
            return ci.TEMPLATE_SHA256 if data == b'pinned template' else actual_hash(path)

        def base(**kwargs):
            return {'base_sha256': base_sha256, 'hermesc_sha256': hashlib.sha256(REUSE_HERMESC).hexdigest()}

        from contextlib import ExitStack
        with ExitStack() as stack:
            for name, kwargs in (
                    ('capture', {'side_effect': capture}), ('run', {'side_effect': run}),
                    ('sha256', {'side_effect': digest}), ('native_shell_layer2_base', {'side_effect': base}),
                    ('_verify_arm64_simulator_slice', {'side_effect': lambda *a, **k: slice_ok}),
                    ('write_simulator_disabled_jobs', {}), ('verify_simulator_disabled_jobs', {'return_value': 85}),
                    ('react_native_cache_dir', {'return_value': self.parent / (case + '-rn-cache')}),
                    ('sync_react_native_tarballs', {'return_value': 0}), ('check_launch', {}),
                    ('patch_expo_modules_jsi_script', {'return_value': False}),
                    ('restore_expo_modules_jsi_cache', {}),
                    ('restore_prebuilt_pods_cache', {'return_value': ({}, set())})):
                seen[name] = stack.enter_context(patch.object(ci, name, **kwargs))
            stack.enter_context(patch.object(ci.subprocess, 'run', side_effect=native))
            stack.enter_context(patch.object(ci.sys, 'platform', 'darwin'))
            stack.enter_context(patch.object(ci.time, 'sleep'))
            seen['journeys'] = stack.enter_context(patch.object(ci.e2e, 'execute'))
            stack.enter_context(patch.object(ci.e2e, 'install_maestro', return_value=Path('/owned/maestro')))
            stack.enter_context(patch.dict(os.environ, {'GITHUB_STEP_SUMMARY': str(self.parent / (case + '-summary.md'))}))
            stack.enter_context(redirect_stdout(io.StringIO()))
            if expect is not None:
                with self.assertRaises(expect) as raised:
                    ci.build(args)
                seen['error'] = raised.exception
            else:
                ci.build(args)
        seen['commands'] = commands
        self.assertFalse(os.path.lexists(self.parent / 'form-ios-build'), 'scratch must be removed')
        return json.loads((output / 'manifest.json').read_text()), seen

    def assert_hit(self, manifest, seen, *, mode):
        commands = seen['commands']
        self.assertEqual(manifest['status'], 'passed')
        shell = manifest['native_shell']
        self.assertEqual(shell['status'], 'hit', shell.get('detail'))
        self.assertIs(shell['reuse'], True)
        self.assertIs(shell['parallel_boot'], True)
        metadata = seen['shell_metadata']
        for key in ('layer2_sha256', 'tar_sha256', 'pod_lock_sha256'):
            self.assertEqual(shell[key], metadata[key], key)
        self.assertEqual(shell['shell_executable_sha256'], metadata['executable_sha256'])
        self.assertEqual(shell['bundle']['state'], 'complete')
        self.assertIsInstance(shell['bundle_seconds'], float)
        # Native provenance is reused; the JS bundle and assets are this run's own.
        fresh = hashlib.sha256(FRESH_BUNDLE).hexdigest()
        self.assertEqual(manifest['embedded_js_sha256'], fresh)
        self.assertEqual(shell['fresh_bundle'], {'main_jsbundle_sha256': fresh, 'jsbundle_format': 'hermes-bytecode',
                                                 'stripped_path_count': 5})
        self.assertEqual(manifest['executable_sha256'], metadata['executable_sha256'])
        self.assertFalse(any(command[0] in ('pod', 'xcodebuild') for command in commands))
        seen['patch_expo_modules_jsi_script'].assert_not_called()
        seen['restore_prebuilt_pods_cache'].assert_not_called()
        self.assertEqual(sum(command[0] == '/bin/sh' for command in commands), 1)
        self.assertTrue(seen['pods_root_is_empty_dir'])
        self.assertIn('export NODE_BINARY=', seen['xcode_env_local'])
        self.assertEqual(seen['bundle_cwd'], self.scratch_paths()[0] / 'ios')
        self.assertEqual(seen['bundle_env']['EXPO_PUBLIC_FORM_API_URL'], E2E_ORIGIN if mode == 'e2e' else LAUNCH_ORIGIN)
        self.assertTrue(seen['bundle_env']['TMPDIR'].endswith('native-shell-reuse/tmp'))
        self.assertIsNone(seen['bundle_env']['SKIP_BUNDLING'])
        self.assertEqual(seen['bundle_env']['HERMES_CLI_PATH'], str(self.scratch_paths()[0] / ci.NATIVE_SHELL_HERMESC))
        boot = [i for i, command in enumerate(commands) if command[:3] == ['xcrun', 'simctl', 'boot']]
        install = [i for i, command in enumerate(commands) if command[:3] == ['xcrun', 'simctl', 'install']]
        self.assertEqual(len(boot), 1)
        self.assertEqual(len(install), 1)
        self.assertLess(boot[0], install[0])
        self.assertTrue(seen['boot_saw_bundle'] and seen['bundle_saw_boot'], 'bundling must overlap simulator boot')
        stages = manifest['stage_seconds']
        for stage in ('native-shell-restore', 'native-shell-prepare', 'simulator', 'package'):
            self.assertIn(stage, stages)
        for stage in ('pods', 'build', 'signing'):
            self.assertNotIn(stage, stages)
        zipped = 'Form-e2e-simulator-arm64.zip' if mode == 'e2e' else 'Form-simulator-arm64.zip'
        self.assertTrue((self.parent / (seen['case'] + '-evidence') / zipped).is_file())
        self.assertNotIn('pod_lock_sha256', manifest)

    def test_launch_shell_hit_bundles_fresh_js_while_the_simulator_boots(self):
        manifest, seen = self.consume('launch-hit', overlap=True)
        seen['case'] = 'launch-hit'
        self.assert_hit(manifest, seen, mode='launch')
        commands = seen['commands']
        verify = [c for c in commands if c[0] == 'codesign']
        self.assertEqual(verify, [['codesign', '--verify', '--strict', '--ignore-resources',
                                   str(self.scratch_paths()[1] / 'Form.app/Form')]])
        self.assertFalse(any(c[0] == '/usr/bin/derq' for c in commands))
        self.assertEqual(manifest['signing'], 'disabled')
        seen['check_launch'].assert_called_once()
        seen['journeys'].assert_not_called()
        # The fresh app.config resolver ran against this source with the launch origin.
        [config] = [c for c in commands if c[0] == 'node' and c[1].endswith('getAppConfig.js')]
        self.assertEqual(config[2], str(self.scratch_paths()[0]))

    def test_e2e_shell_hit_reverifies_entitlements_and_runs_every_journey(self):
        manifest, seen = self.consume('e2e-hit', mode='e2e', overlap=True)
        seen['case'] = 'e2e-hit'
        self.assert_hit(manifest, seen, mode='e2e')
        commands = seen['commands']
        # The DER is encoded once for Layer 2; the link step never runs because nothing is linked.
        self.assertEqual(sum(c[0] == '/usr/bin/derq' for c in commands), 1)
        self.assertFalse(any(c[:2] == ['node', '-e'] for c in commands))
        self.assertTrue(manifest['signing_verified'])
        self.assertTrue(manifest['simulator_der_matches_input'])
        output = self.parent / 'e2e-hit-evidence'
        for name in ('diagnostic-Form-executable.bin', 'diagnostic-Form-Info.plist'):
            self.assertTrue((output / name).is_file(), name)
        self.assertTrue(any(c[0] == 'codesign' and '--verify' in c for c in commands))
        self.assertNotIn('node-metro-shim', seen['xcode_env_local'])
        seen['journeys'].assert_called_once()
        self.assertEqual(manifest['maestro_precheck']['state'], 'complete')
        self.assertTrue(manifest['authenticated_acceptance'])

    def assert_fallback(self, manifest, seen, reason, *, mode='launch'):
        commands = seen['commands']
        self.assertEqual(manifest['status'], 'passed')
        shell = manifest['native_shell']
        self.assertEqual((shell['reuse'], shell['status'], shell['reason']), (True, 'fallback', reason),
                         shell.get('detail'))
        self.assertLessEqual(len(shell['detail']), 300)
        self.assertIn('restore_seconds', shell)
        self.assertIn('native-shell-restore', manifest['stage_seconds'])
        # The exact full path: pod install, ExpoModulesJSI and xcodebuild in a clean DerivedData.
        self.assertTrue(any(c[:2] == ['pod', 'install'] for c in commands))
        self.assertEqual(sum(c[0] == 'xcodebuild' for c in commands), 1)
        self.assertTrue(seen['derived_absent_before_xcodebuild'])
        seen['patch_expo_modules_jsi_script'].assert_called_once()
        self.assertFalse(any(c[0] == '/bin/sh' for c in commands), 'no fresh bundling on a rejected shell')
        self.assertEqual(manifest['embedded_js_sha256'], hashlib.sha256(b'bundle').hexdigest())
        self.assertEqual(manifest['pod_lock_sha256'], hashlib.sha256(b'locked').hexdigest())
        for key in ('layer2_sha256', 'tar_sha256', 'fresh_bundle', 'bundle'):
            self.assertNotIn(key, shell)
        if mode == 'e2e':
            # The early-encoded DER is linked as-is; derq never runs twice.
            self.assertEqual(sum(c[0] == '/usr/bin/derq' for c in commands), 1)
            self.assertEqual(sum(c[:2] == ['node', '-e'] for c in commands), 1)
            self.assertTrue(manifest['signing_verified'])
            seen['journeys'].assert_called_once()

    def test_every_tampered_or_mismatched_shell_falls_back_to_the_full_build(self):
        def archive(mutate):
            return lambda case: lambda shell: self.rewrite_archive(case, shell, mutate)

        def metadata(**fields):
            return lambda case: lambda shell: self.edit_metadata(shell, **fields)

        def append(name, data=b'x'):
            def tamper(shell):
                with (shell / name).open('ab') as stream:
                    stream.write(data)
            return lambda case: tamper

        def remove(name):
            return lambda case: lambda shell: (shell / name).unlink()

        def extra_file(tree):
            (tree / 'Extra.dylib').write_bytes(b'unexpected')

        def stray_bundle(tree):
            (tree / 'main.jsbundle').write_bytes(b'stale bytecode')

        def missing_file(tree):
            (tree / 'Frameworks/Lib.framework/Lib').unlink()

        def modified_file(tree):
            (tree / 'Frameworks/Lib.framework/Lib').write_bytes(b'patched library')

        xml = plistlib.dumps(EXPECTED_ENTITLEMENTS)
        cases = (
            ('layer2', {'base_sha256': 'e' * 64}, 'layer2-mismatch'),
            ('tar-bytes', {'tamper': append(ci.NATIVE_SHELL_TAR)}, 'tar-sha256-mismatch'),
            ('sha-file', {'tamper': append(ci.NATIVE_SHELL_SHA, b'0')}, 'tar-sha256-mismatch'),
            ('incomplete', {'tamper': remove(ci.NATIVE_SHELL_SHA)}, 'shell-files-incomplete'),
            ('extra-member', {'tamper': archive(extra_file)}, 'archive-rejected'),
            ('missing-member', {'tamper': archive(missing_file)}, 'archive-rejected'),
            ('stray-bundle', {'tamper': archive(stray_bundle)}, 'archive-rejected'),
            ('modified-member', {'tamper': archive(modified_file)}, 'entries-mismatch'),
            ('mode-swap', {'shell_mode': 'e2e'}, 'mode-mismatch'),
            ('schema', {'tamper': metadata(schema='lift-ios-shell/v0')}, 'schema-mismatch'),
            ('origin', {'tamper': metadata(api_url=E2E_ORIGIN)}, 'api-origin-mismatch'),
            ('no-settings', {'tamper': metadata(script_settings=None)}, 'metadata-incomplete'),
            ('phase', {'tamper': metadata(bundle_phase_sha256='0' * 64)}, 'bundle-phase-mismatch'),
            ('hermesc', {'settings': self.shell_settings(HERMES_CLI_PATH=None)}, 'hermesc-mismatch'),
            ('build-dir', {'settings': self.shell_settings(CONFIGURATION_BUILD_DIR='/elsewhere')}, 'script-settings'),
            ('info-plist', {'tamper': metadata(info_plist_sha256='0' * 64)}, 'info-plist-mismatch'),
            ('exconstants', {'tamper': metadata(exconstants_sha256='0' * 64)}, 'exconstants-mismatch'),
            ('stale-config', {'fresh_config': b'{"name":"Form","extra":{"buildSha":"abcdef1"}}'}, 'exconstants-stale'),
            ('foreign-origin', {'app_config': b'{"extra":{"apiBaseUrl":"http://127.0.0.1:8080"}}'},
             'exconstants-origin'),
            ('slice', {'slice_ok': False}, 'arm64-slice'),
            ('launch-entitlements', {'executable': macho_fixture(xml, NATIVE_DER)}, 'launch-entitlements'),
            ('launch-codesign', {'codesign_failures': 1}, 'codesign'),
        )
        for name, options, reason in cases:
            with self.subTest(case=name):
                case = 'fallback-' + name
                options = dict(options)
                if 'tamper' in options:
                    options['tamper'] = options['tamper'](case)
                manifest, seen = self.consume(case, **options)
                self.assert_fallback(manifest, seen, reason)
                if name == 'stray-bundle':
                    self.assertIn('bundle-owned', manifest['native_shell']['detail'])

    def test_e2e_shell_mismatches_fall_back_and_relink_the_same_entitlements(self):
        xml = plistlib.dumps(EXPECTED_ENTITLEMENTS)
        cases = (
            ('mode-swap', {'shell_mode': 'launch'}, 'mode-mismatch'),
            ('der', {'executable': macho_fixture(xml, NATIVE_DER[:-1] + b'\x00')}, 'e2e-signing'),
            ('codesign', {'codesign_failures': 1}, 'e2e-signing'),
            ('stale-config', {'fresh_config': b'{"extra":{"apiBaseUrl":"http://127.0.0.1:47621"}}'},
             'exconstants-stale'),
            ('launch-origin-config', {'app_config': b'{"extra":{"note":"http://127.0.0.1:9"}}'},
             'exconstants-origin'),
        )
        for name, options, reason in cases:
            with self.subTest(case=name):
                manifest, seen = self.consume('e2e-fallback-' + name, mode='e2e', **options)
                self.assert_fallback(manifest, seen, reason, mode='e2e')

    def test_missing_shell_cache_falls_back_and_reuse_is_refused_for_writers(self):
        manifest, seen = self.consume('no-cache-arg', extra={'shell_cache': None})
        self.assert_fallback(manifest, seen, 'shell-cache-missing')
        manifest, seen = self.consume('absent-dir', tamper=lambda shell: shutil.rmtree(shell))
        self.assert_fallback(manifest, seen, 'shell-cache-missing')
        manifest, seen = self.consume('writer', extra={'cache_mode': 'write'}, expect=ValueError)
        self.assertIn('read-only cache consumers', str(seen['error']))
        self.assertFalse(any(c[0] in ('pod', 'xcodebuild', '/bin/sh') for c in seen['commands']))

    def test_fresh_bundle_failures_fail_the_run_and_release_the_simulator(self):
        def failing(dest, command):
            raise subprocess.CalledProcessError(2, command)

        def native_change(dest, command):
            with (dest / 'Info.plist').open('ab') as stream:
                stream.write(b' ')

        def no_bundle(dest, command):
            (dest / 'main.jsbundle').unlink()

        def source_bundle(dest, command):
            (dest / 'main.jsbundle').write_bytes(b'var plain = "javascript";')

        for name, hook, message in (('script-exit', failing, 'returned non-zero'),
                                    ('native-change', native_change, 'changed native shell entries: Info.plist'),
                                    ('no-bundle', no_bundle, 'no embedded JS bundle'),
                                    ('format', source_bundle, 'format source differs')):
            with self.subTest(case=name):
                manifest, seen = self.consume('bundle-' + name, bundle_hook=hook, expect=ci.NativeShellBundleError)
                self.assertIn(message, str(seen['error']))
                self.assertEqual(manifest['status'], 'failed')
                self.assertEqual(manifest['stage'], 'simulator')
                self.assertNotIn('status', manifest['native_shell'])
                self.assertEqual(manifest['native_shell']['bundle']['state'],
                                 'failed' if name == 'script-exit' else 'complete')
                self.assertTrue(manifest['simulator_removed'])
                self.assertFalse(any(c[:3] == ['xcrun', 'simctl', 'install'] for c in seen['commands']))
                self.assertFalse(any(c[0] in ('pod', 'xcodebuild') for c in seen['commands']))

    def test_boot_failure_cancels_in_flight_bundling(self):
        release = threading.Event()
        started = threading.Event()

        def blocking(dest, command):
            started.set()
            release.wait(10)

        def boot(command):
            self.assertTrue(started.wait(10))
            raise subprocess.CalledProcessError(1, command)

        with patch.object(ci, 'terminate_thread_process', side_effect=lambda _id: release.set()) as terminate:
            manifest, seen = self.consume('boot-cancel', bundle_hook=blocking, boot_hook=boot,
                                          expect=subprocess.CalledProcessError)
        terminate.assert_called()
        self.assertEqual(manifest['status'], 'failed')
        self.assertEqual(manifest['native_shell']['bundle']['state'], 'cancelled')
        self.assertTrue(manifest['simulator_removed'])
        self.assertFalse(any(c[:3] == ['xcrun', 'simctl', 'install'] for c in seen['commands']))
        self.assertNotIn('embedded_js_sha256', manifest)

    def test_restore_rejects_dirty_scratch_and_cleans_partial_products(self):
        cache = self.parent / 'direct-cache'
        cache.mkdir()
        shell, _ = self.seed_shell('direct', cache, mode='launch')
        derived = self.parent / 'direct-derived'
        derived.mkdir()
        kwargs = dict(shell_cache=shell, derived=derived, app=self.parent, env={}, mode='launch',
                      api_url=LAUNCH_ORIGIN, layer2_sha256='0' * 64, hermesc_sha256='0' * 64,
                      expected_der=None, work_dir=self.parent / 'direct-work', output=self.parent)
        with self.assertRaises(ci.NativeShellMismatch) as error:
            ci.restore_verified_native_shell(**kwargs)
        self.assertEqual(error.exception.reason, 'scratch-not-clean')
        self.assertTrue(derived.is_dir(), 'a dirty DerivedData the restore did not create is left alone')
        derived.rmdir()
        with self.assertRaises(ci.NativeShellMismatch) as error:
            ci.restore_verified_native_shell(**kwargs)
        self.assertEqual(error.exception.reason, 'layer2-mismatch')
        self.assertFalse(os.path.lexists(derived))
        self.assertFalse(os.path.lexists(self.parent / 'direct-work'))
        with self.assertRaisesRegex(ValueError, 'expected DER'):
            ci.restore_verified_native_shell(**{**kwargs, 'mode': 'e2e'})
        # The fail-closed reason type never collides with simulator fallback handlers.
        self.assertFalse(issubclass(ci.NativeShellMismatch, (RuntimeError, OSError, ValueError, subprocess.SubprocessError)))
        self.assertFalse(issubclass(ci.NativeShellBundleError, (RuntimeError, OSError, ValueError, subprocess.SubprocessError)))

    def test_launch_entitlement_section_reader(self):
        executable = self.parent / 'Form'
        executable.write_bytes(macho_fixture())
        self.assertEqual(ci.macho_entitlement_section_names(executable), set())
        executable.write_bytes(macho_fixture(plistlib.dumps(EXPECTED_ENTITLEMENTS), NATIVE_DER))
        self.assertEqual(ci.macho_entitlement_section_names(executable), {'__entitlements', '__ents_der'})
        executable.write_bytes(macho_fixture(b'x', None, segment=b'__DATA'))
        self.assertEqual(ci.macho_entitlement_section_names(executable), set())
        executable.write_bytes(b'\xcf\xfa\xed\xfe short')
        with self.assertRaises(RuntimeError):
            ci.macho_entitlement_section_names(executable)


class FakeGroupLeader:
    """A Popen stand-in whose leader exits while its group is being signalled."""

    pid = 424242

    def __init__(self, timeouts):
        self.timeouts = timeouts
        self.waits = 0
        self.exited = False
        self.returncode = None

    def wait(self, timeout=None):
        self.waits += 1
        if self.exited:
            self.returncode = -signal.SIGKILL
            return self.returncode
        if self.waits <= self.timeouts:
            raise subprocess.TimeoutExpired('owned', timeout)
        self.returncode = -signal.SIGKILL
        return self.returncode

    def communicate(self, timeout=None):
        self.wait(timeout)
        return '', ''

    def poll(self):
        if self.exited:
            self.returncode = -signal.SIGKILL
        return self.returncode


class ProcessGroupReapingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='form-ci-reap-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.parent = Path(self.temp.name)

    def darwin_killpg(self, leader, calls, *, exits_on):
        def killpg(pid, signum):
            calls.append((pid, signum))
            if signum == exits_on:
                # Darwin answers EPERM, not ESRCH, once only exited members of the group remain.
                leader.exited = True
                raise PermissionError(1, 'Operation not permitted')
        return killpg

    def test_run_timeout_treats_darwin_eperm_after_exit_as_reaped(self):
        leader, calls = FakeGroupLeader(timeouts=2), []
        log = self.parent / 'eperm.log'
        with patch.object(ci.subprocess, 'Popen', return_value=leader), \
             patch.object(ci.os, 'killpg', side_effect=self.darwin_killpg(leader, calls, exits_on=signal.SIGKILL)):
            with self.assertRaises(subprocess.TimeoutExpired):
                ci.run(['owned'], cwd=self.parent, env={}, log=log, timeout=0.01)
        self.assertEqual(calls, [(leader.pid, signal.SIGTERM), (leader.pid, signal.SIGKILL)])
        self.assertEqual(leader.waits, 3, 'the exited leader must still be reaped')
        self.assertNotIn('Child cleanup error', log.read_text())
        self.assertEqual(ci._ACTIVE_PROCESSES, {})

    def test_run_reports_eperm_while_the_leader_is_still_alive(self):
        leader, calls = FakeGroupLeader(timeouts=99), []
        def killpg(pid, signum):
            calls.append((pid, signum))
            raise PermissionError(1, 'Operation not permitted')
        log = self.parent / 'eperm-alive.log'
        with patch.object(ci.subprocess, 'Popen', return_value=leader), \
             patch.object(ci.os, 'killpg', side_effect=killpg):
            with self.assertRaises(subprocess.TimeoutExpired):
                ci.run(['owned'], cwd=self.parent, env={}, log=log, timeout=0.01)
        self.assertEqual(calls, [(leader.pid, signal.SIGTERM)])
        self.assertIn('Child cleanup error', log.read_text())

    def test_terminate_thread_process_tolerates_darwin_eperm(self):
        for exits_on, expected in ((signal.SIGTERM, [signal.SIGTERM]),
                                   (signal.SIGKILL, [signal.SIGTERM, signal.SIGKILL])):
            with self.subTest(exits_on=exits_on):
                leader, calls = FakeGroupLeader(timeouts=1), []
                tid = -1000 - exits_on
                ci._ACTIVE_PROCESSES[tid] = leader
                self.addCleanup(ci._ACTIVE_PROCESSES.pop, tid, None)
                with patch.object(ci.os, 'killpg', side_effect=self.darwin_killpg(leader, calls, exits_on=exits_on)):
                    ci.terminate_thread_process(tid)
                self.assertEqual([signum for _, signum in calls], expected)

    def test_owned_probe_returns_output_and_status(self):
        result = ci.run_owned_probe([sys.executable, '-c', 'import sys; print("out"); print("err", file=sys.stderr); sys.exit(3)'],
                                    cwd=self.parent, env=os.environ.copy(), timeout=30)
        self.assertEqual((result.returncode, result.stdout, result.stderr), (3, 'out\n', 'err\n'))

    def test_owned_probe_timeout_reaps_the_whole_group(self):
        marker = self.parent / 'grandchild.pid'
        script = ('import subprocess, sys, time\n'
                  'child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])\n'
                  'open(sys.argv[1], "w").write(str(child.pid))\n'
                  'time.sleep(60)\n')
        started = time.monotonic()
        with self.assertRaises(subprocess.TimeoutExpired):
            ci.run_owned_probe([sys.executable, '-c', script, str(marker)], cwd=self.parent,
                               env=os.environ.copy(), timeout=8)
        self.assertLess(time.monotonic() - started, 30)
        grandchild = int(marker.read_text())
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            try:
                os.kill(grandchild, 0)
            except ProcessLookupError:
                break
            state = subprocess.run(['ps', '-o', 'stat=', '-p', str(grandchild)],
                                   capture_output=True, text=True).stdout.strip()
            if not state or state.startswith('Z'):
                break
            time.sleep(0.05)
        else:
            self.fail('timed-out probe left its grandchild running')

    def test_verify_disabled_jobs_timeout_reaps_group_despite_darwin_eperm(self):
        leader, calls = FakeGroupLeader(timeouts=1), []
        with patch.object(ci.subprocess, 'Popen', return_value=leader) as popen, \
             patch.object(ci.os, 'killpg', side_effect=self.darwin_killpg(leader, calls, exits_on=signal.SIGKILL)):
            with self.assertRaises(subprocess.TimeoutExpired):
                ci.verify_simulator_disabled_jobs('owned-device', cwd=self.parent, env={},
                                                  output=self.parent, manifest={})
        self.assertTrue(popen.call_args.kwargs['start_new_session'])
        self.assertEqual(popen.call_args.kwargs['stdout'], subprocess.PIPE)
        self.assertEqual(calls, [(leader.pid, signal.SIGKILL)])
        self.assertEqual(leader.waits, 2, 'the probe leader must be reaped after the group kill')


class ToolchainProbeTests(unittest.TestCase):
    def test_parallel_captures_run_concurrently_and_keep_order(self):
        barrier = threading.Barrier(4, timeout=10)
        def capture(command, *, cwd, env):
            barrier.wait()
            return command[0] + '-out'
        with patch.object(ci, 'capture', side_effect=capture):
            self.assertEqual(ci.parallel_captures([['a'], ['b'], ['c'], ['d']], cwd='/', env={}),
                             ['a-out', 'b-out', 'c-out', 'd-out'])
        self.assertEqual(ci.parallel_captures([], cwd='/', env={}), [])

    def test_parallel_captures_wait_for_all_and_raise_first_failure_in_order(self):
        finished = []
        def capture(command, *, cwd, env):
            if command == ['slow']:
                time.sleep(0.2)
                finished.append('slow')
                return 'slow'
            if command == ['first']:
                raise subprocess.CalledProcessError(2, command)
            raise OSError('second failure')
        with patch.object(ci, 'capture', side_effect=capture):
            with self.assertRaises(subprocess.CalledProcessError) as error:
                ci.parallel_captures([['slow'], ['first'], ['second']], cwd='/', env={})
        self.assertEqual(error.exception.returncode, 2)
        self.assertEqual(finished, ['slow'], 'no probe may outlive the call')

    def test_shared_digest_probes_compilers_in_parallel_and_fails_closed(self):
        temp = tempfile.TemporaryDirectory(prefix='form-ci-probe-', dir=Path(__file__).parent)
        self.addCleanup(temp.cleanup)
        app = Path(temp.name)
        (app / 'ios/Pods/Pods.xcodeproj').mkdir(parents=True)
        (app / 'ios/Pods/Pods.xcodeproj/project.pbxproj').write_text('// fixture')
        (app / 'ios/Podfile.lock').write_text('locked')
        parsed = type('Parsed', (), {'project_fingerprint': 'fixture-project'})()
        barrier = threading.Barrier(2, timeout=10)
        probed = []
        def capture(command, *, cwd, env):
            probed.append(command)
            barrier.wait()
            return {'clang': 'Apple clang 17', 'swiftc': 'Apple Swift 6.3'}[command[1]]
        with patch.object(ci, 'capture', side_effect=capture):
            digest = ci.compute_prebuilt_pod_shared_digest(app=app, env={}, xcode_version='Xcode 27.0',
                                                           sdk_version='27.0', parsed=parsed)
        self.assertRegex(digest, r'^[0-9a-f]{64}$')
        self.assertEqual(sorted(probed), [['xcrun', 'clang', '--version'], ['xcrun', 'swiftc', '--version']])
        def failing(command, *, cwd, env):
            if command[1] == 'swiftc':
                raise subprocess.CalledProcessError(1, command)
            return 'Apple clang 17'
        with patch.object(ci, 'capture', side_effect=failing):
            self.assertIsNone(ci.compute_prebuilt_pod_shared_digest(
                app=app, env={}, xcode_version='Xcode 27.0', sdk_version='27.0', parsed=parsed))


class MaestroPrecheckTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='form-ci-precheck-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.parent = Path(self.temp.name)
        self.output = self.parent / 'evidence'
        self.output.mkdir()

    def precheck(self):
        return ci.MaestroPrecheck(scratch=self.parent, output=self.output, cwd=self.parent,
                                  env=dict(os.environ, LIFT_MAESTRO_CACHE_DIR=str(self.parent / 'maestro-cache')))

    def test_precheck_installs_read_only_and_runs_no_version_probes(self):
        precheck = self.precheck()
        self.assertFalse(hasattr(precheck, 'children'), 'JVM probes must not run during simulator boot')
        with patch.object(ci.e2e, 'install_maestro', return_value=Path('/owned/maestro')) as install, \
             patch.object(ci.e2e.Children, 'versions') as versions, \
             patch.object(ci.e2e.Children, 'start_versions') as start_versions:
            self.assertEqual(precheck.start().result(), Path('/owned/maestro'))
        install.assert_called_once_with(self.parent, cache_dir=str(self.parent / 'maestro-cache'), cache_write=False)
        versions.assert_not_called()
        start_versions.assert_not_called()
        summary = precheck.summary()
        self.assertEqual(summary['state'], 'complete')
        self.assertEqual(summary['overlapped_with'], 'simulator')
        self.assertIsInstance(summary['seconds'], float)

    def test_precheck_failure_surfaces_at_result(self):
        precheck = self.precheck()
        with patch.object(ci.e2e, 'install_maestro', side_effect=ValueError('Maestro ZIP checksum mismatch')):
            precheck.start()
            with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
                precheck.result()
        self.assertEqual(precheck.summary()['state'], 'failed')

    def test_cancel_marks_an_in_flight_install_cancelled(self):
        release = threading.Event()
        def install(*args, **kwargs):
            release.wait(10)
            return Path('/owned/maestro')
        precheck = self.precheck()
        with patch.object(ci.e2e, 'install_maestro', side_effect=install), \
             patch.object(ci, 'terminate_thread_process', side_effect=lambda _id: release.set()):
            precheck.start()
            precheck.cancel()
        self.assertFalse(precheck.thread.is_alive())
        self.assertEqual(precheck.summary()['state'], 'cancelled')
        with self.assertRaises(RuntimeError):
            precheck.result()


if __name__ == '__main__':
    unittest.main()
