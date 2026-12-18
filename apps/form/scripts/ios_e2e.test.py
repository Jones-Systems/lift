"""Portable evidence and subprocess checks; native rendering needs the hosted run."""

import importlib.util
import json
import os
from pathlib import Path
import re
import signal
import struct
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch
import zipfile
import zlib

spec = importlib.util.spec_from_file_location('ios_e2e', Path(__file__).with_name('ios_e2e.py'))
e2e = importlib.util.module_from_spec(spec)
spec.loader.exec_module(e2e)
REPO = Path(__file__).resolve().parents[3]


def png_bytes():
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(b'\0\xff\0\0\xff')) + chunk(b'IEND', b''))


def atom(kind, data):
    return struct.pack('>I4s', 8 + len(data), kind) + data


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='ios-e2e-test-', dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_install_maestro_enforces_checksum_permissions_and_safe_paths(self):
        def untrusted(url, path):
            path.write_bytes(b'untrusted download')
        with patch.object(e2e.zipfile, 'ZipFile') as extract, patch.object(e2e.subprocess, 'Popen') as execute:
            with self.assertRaisesRegex(ValueError, 'checksum'):
                e2e.install_maestro(self.root, untrusted)
        extract.assert_not_called()
        execute.assert_not_called()
        self.assertFalse((self.root / 'maestro-cli').exists())

        def download(url, path):
            with zipfile.ZipFile(path, 'w') as package:
                package.writestr('maestro/bin/maestro', '#!/bin/sh\nexit 0\n')
        with patch.object(e2e, 'sha256', return_value=e2e.MAESTRO_SHA256):
            binary = e2e.install_maestro(self.root, download)
        self.assertTrue(os.access(binary, os.X_OK))
        other = self.root / 'other'
        other.mkdir()
        def unsafe(url, path):
            with zipfile.ZipFile(path, 'w') as package:
                package.writestr('../escape', 'bad')
        with patch.object(e2e, 'sha256', return_value=e2e.MAESTRO_SHA256), self.assertRaisesRegex(ValueError, 'unsafe'):
            e2e.install_maestro(other, unsafe)
        self.assertFalse((other / 'escape').exists())

    def test_install_maestro_reuses_verified_cache_and_rejects_corrupt_cache(self):
        cache = self.root / 'cache'
        cache.mkdir()
        cached_zip = cache / f'maestro-{e2e.MAESTRO_VERSION}.zip'
        with zipfile.ZipFile(cached_zip, 'w') as package:
            package.writestr('maestro/bin/maestro', '#!/bin/sh\nexit 0\n')
        good_hash = e2e.sha256(cached_zip)
        good_bytes = cached_zip.read_bytes()

        # Cache hit with matching SHA256 skips download entirely.
        scratch_hit = self.root / 'hit'
        scratch_hit.mkdir()
        digest = e2e.sha256

        def verify(path):
            self.assertEqual(path, scratch_hit / 'maestro.zip')
            result = digest(path)
            cached_zip.write_bytes(b'replaced after verification')
            return result

        class CheckedZip(zipfile.ZipFile):
            def infolist(self):
                self.checked = super().infolist()
                return self.checked

            def extractall(self, path, members):
                if members is not self.checked:
                    raise AssertionError('expected the validated archive members')
                super().extractall(path, members)

        with patch.object(e2e, 'MAESTRO_SHA256', good_hash), patch.object(e2e, 'sha256', side_effect=verify) as check, \
             patch.object(e2e.zipfile, 'ZipFile', side_effect=CheckedZip) as opened, \
             patch.object(e2e.subprocess, 'run') as external:
            binary = e2e.install_maestro(scratch_hit, download=self.fail, cache_dir=cache, cache_write=False)
        check.assert_called_once_with(scratch_hit / 'maestro.zip')
        opened.assert_called_once_with(scratch_hit / 'maestro.zip')
        external.assert_not_called()
        self.assertEqual(binary.read_bytes(), b'#!/bin/sh\nexit 0\n')
        self.assertTrue(os.access(binary, os.X_OK))

        # Corrupt cache triggers fresh download, verifies SHA256, and refreshes cache.
        cached_zip.write_bytes(b'corrupted cache entry')
        scratch_miss = self.root / 'miss'
        scratch_miss.mkdir()
        downloaded = []
        def fresh_download(url, path):
            downloaded.append(url)
            path.write_bytes(good_bytes)
        with patch.object(e2e, 'MAESTRO_SHA256', good_hash):
            binary = e2e.install_maestro(scratch_miss, download=fresh_download, cache_dir=cache)
        self.assertEqual(downloaded, [e2e.MAESTRO_URL])
        self.assertTrue(os.access(binary, os.X_OK))
        self.assertEqual(e2e.sha256(cached_zip), good_hash)

        # Untrusted fresh download is still rejected even when cache_dir is provided.
        cached_zip.unlink()
        scratch_bad = self.root / 'bad'
        scratch_bad.mkdir()
        with self.assertRaisesRegex(ValueError, 'checksum'):
            e2e.install_maestro(scratch_bad, download=lambda url, path: path.write_bytes(b'bad'), cache_dir=cache)
        self.assertFalse(cached_zip.exists())

    def report(self, names=None, extra='', status='SUCCESS'):
        names = e2e.FLOW_NAMES if names is None else names
        return '<testsuites><testsuite tests="' + str(len(names)) + '" failures="0">' + ''.join(
            '<testcase name="' + name + '" status="' + status + '">' + extra + '</testcase>' for name in names
        ) + '</testsuite></testsuites>'

    def test_journey_screenshot_is_the_one_flattened_debug_capture(self):
        flow = {'name': '07-body-session-only', 'screenshot': '07-body-session-only'}
        debug = self.root / 'maestro-debug' / flow['name'] / 'takeScreenshot'
        debug.mkdir(parents=True)
        (debug / '07-body-session-only-results.png').write_bytes(png_bytes())
        with self.assertRaisesRegex(RuntimeError, 'expected one screenshot'):
            e2e.journey_screenshot(self.root, flow)
        (debug / '07-body-session-only.png').write_bytes(png_bytes())
        self.assertEqual(e2e.journey_screenshot(self.root, flow), debug / '07-body-session-only.png')
        copy = self.root / 'maestro-results'
        copy.mkdir()
        (copy / '07-body-session-only.png').write_bytes(png_bytes())
        with self.assertRaisesRegex(RuntimeError, 'expected one screenshot'):
            e2e.journey_screenshot(self.root, flow)

    def test_junit_accepts_hosted_success_and_refuses_invalid_reports(self):
        report = self.root / 'junit.xml'
        with self.assertRaises(FileNotFoundError):
            e2e.validate_junit(report, e2e.FLOW_NAMES)
        # Run 39670865743 passed all seven journeys; Maestro 2.11.0 wrote status="SUCCESS".
        # Preserve that report shape with the current journey names and count.
        report.write_text('<?xml version=\'1.0\' encoding=\'UTF-8\'?>\n<testsuites>\n  <testsuite name="Test Suite" '
                          f'device="Form-CI - iOS 27.0" tests="{len(e2e.FLOW_NAMES)}" failures="0" time="978.288">\n' + ''.join(
                              '    <testcase id="' + name + '" name="' + name + '" classname="' + name + '" file="/flows/'
                              + name + '.yaml" time="1.0" status="SUCCESS"/>\n' for name in e2e.FLOW_NAMES)
                          + '  </testsuite>\n</testsuites>\n')
        self.assertEqual(e2e.validate_junit(report, e2e.FLOW_NAMES), e2e.FLOW_NAMES)
        invalid = ['', '<broken', self.report([]), self.report(e2e.FLOW_NAMES[:-1]),
                   self.report(['wrong'] + e2e.FLOW_NAMES[1:]), self.report(e2e.FLOW_NAMES + [e2e.FLOW_NAMES[0]]),
                   self.report(extra='<skipped/>'), self.report(extra='<error/>'), self.report(extra='<failure/>'),
                   self.report(status='SKIPPED'), self.report(status='PENDING'), self.report(status='PASSED'),
                   self.report(status='success'), self.report(status='WARNING'), self.report(status='ERROR'),
                   self.report(status='CANCELED'), self.report(status='STOPPED'),
                   self.report().replace(' status="SUCCESS"', ''),
                   self.report().replace('failures="0"', 'failures="1"'),
                   self.report().replace(f'tests="{len(e2e.FLOW_NAMES)}"', 'tests="0"')]
        for text in invalid:
            with self.subTest(report=text[:80]):
                report.write_text(text)
                with self.assertRaises((ValueError, e2e.ET.ParseError)):
                    e2e.validate_junit(report, e2e.FLOW_NAMES)

    def test_png_requires_complete_crc_checked_decodable_image(self):
        path = self.root / 'journey.png'
        valid = png_bytes()
        path.write_bytes(valid)
        self.assertEqual(e2e.validate_png(path), {'width': 1, 'height': 1})
        for content in (b'', b'\x89PNG\r\n\x1a\n', valid[:-4], valid + b'trailing',
                        valid[:42] + bytes([valid[42] ^ 1]) + valid[43:]):
            with self.subTest(size=len(content)):
                path.write_bytes(content)
                with self.assertRaises(ValueError):
                    e2e.validate_png(path)

    def test_mp4_requires_finalized_atom_and_payload_not_moov_string(self):
        path = self.root / 'journeys.mp4'
        valid = atom(b'ftyp', b'isom0000') + atom(b'mdat', b'video') + atom(b'moov', b'metadata')
        path.write_bytes(valid)
        self.assertTrue(e2e.validate_mp4(path)['finalized'])
        for content in (b'', b'moov', atom(b'mdat', b'moov'), valid[:-3],
                        atom(b'ftyp', b'isom') + atom(b'mdat', b'video')):
            path.write_bytes(content)
            with self.assertRaises(ValueError):
                e2e.validate_mp4(path)

    def test_exact_device_and_report_paths_and_no_automatic_rerun(self):
        variables = {'E2E_EMAIL': 'fixture@synthetic.invalid', 'E2E_CONTROL_TOKEN': 'private-test-token'}
        command = e2e.maestro_command(Path('/owned/maestro'), 'owned-udid', Path('/owned/flows'), self.root, variables)
        self.assertEqual(command[:6], ['/owned/maestro', '--device', 'owned-udid', '--platform', 'ios', 'test'])
        for flag, value in [('--output', self.root / 'junit.xml'),
                            ('--test-output-dir', self.root / 'maestro-results'),
                            ('--debug-output', self.root / 'maestro-debug')]:
            self.assertEqual(command[command.index(flag) + 1], str(value))
        self.assertEqual(command[-1], '/owned/flows')
        self.assertIn('--no-reinstall-driver', command)
        self.assertGreater(command.index('--no-reinstall-driver'), command.index('test'))
        self.assertNotIn('--retry', command)
        self.assertIn('E2E_CONTROL_TOKEN=private-test-token', command)

    def test_manifest_hashes_all_retained_evidence_after_token_redaction(self):
        token = 'ephemeral-test-token'
        (self.root / 'maestro.log').write_text('env token=' + token)
        (self.root / 'nested').mkdir()
        (self.root / 'nested/flow.png').write_bytes(png_bytes())
        e2e.redact_token(self.root, token)
        manifest = {'status': 'failed', 'source_sha': '1' * 40, 'mode': 'e2e'}
        with patch.dict(os.environ, {}, clear=True):
            e2e.write_evidence_manifest(self.root, manifest)
        self.assertNotIn(token, (self.root / 'maestro.log').read_text())
        saved = json.loads((self.root / 'manifest.json').read_text())
        self.assertEqual(set(saved['evidence_sha256']), {'maestro.log', 'nested/flow.png', 'summary.md'})
        for name, digest in saved['evidence_sha256'].items():
            self.assertEqual(e2e.sha256(self.root / name), digest)

    def test_original_failure_survives_cleanup_failure_and_success_does_not(self):
        children = e2e.Children(self.root, os.environ.copy(), self.root)
        manifest = {}
        failure = RuntimeError('original journey failure')
        with patch.object(children, 'stop', side_effect=RuntimeError('cleanup failure')):
            children.cleanup(manifest, failure)
        self.assertEqual(len(manifest['cleanup_errors']), 3)
        with patch.object(children, 'stop', side_effect=RuntimeError('cleanup failure')):
            with self.assertRaisesRegex(RuntimeError, 'cleanup failed'):
                children.cleanup({})

    def test_cancellation_cleanup_order_and_short_budgets(self):
        children = e2e.Children(self.root, {}, self.root)
        for sig in e2e.SIGNALS:
            previous = signal.getsignal(sig)
            self.addCleanup(signal.signal, sig, previous)
        with patch.object(children, 'stop') as stop:
            children.cleanup({}, SystemExit(143))
        self.assertEqual(stop.call_args_list, [unittest.mock.call('recorder', signal.SIGINT, 4),
                                             unittest.mock.call('maestro', signal.SIGTERM, 1.5),
                                             unittest.mock.call('backend', signal.SIGTERM, 1)])

    def test_timeout_error_does_not_expose_command_arguments(self):
        children = e2e.Children(self.root, os.environ.copy(), self.root)
        failure = None
        try:
            with self.assertRaises(TimeoutError) as caught:
                children.command('maestro', [sys.executable, '-c', 'import time; time.sleep(30)',
                                            'private-test-token'], timeout=0.1)
            failure = caught.exception
            self.assertNotIn('private-test-token', str(failure))
        finally:
            children.cleanup({}, failure)
        self.assertIsNotNone(children.processes['maestro'].poll())

    def test_real_process_success_failure_and_repeated_signal_cleanup(self):
        program = r'''
import importlib.util, os, pathlib, signal, sys, time
spec = importlib.util.spec_from_file_location('ci', sys.argv[1])
ci = importlib.util.module_from_spec(spec); spec.loader.exec_module(ci)
root, mode = pathlib.Path(sys.argv[2]), sys.argv[3]
events = root / 'events'
for sig in ci.e2e.SIGNALS: signal.signal(sig, ci.interrupted)
with ci.owned_scratch(root, {}) as scratch:
    (root / 'scratch').write_text(str(scratch))
    children = ci.e2e.Children(scratch, os.environ.copy(), root)
    error = None
    try:
        for name in ['recorder', 'maestro', 'backend']:
            delay = ' if name=="recorder": time.sleep(.25)\n' if mode == 'signal' else ''
            code = "import os,pathlib,signal,sys,time\nroot=pathlib.Path(sys.argv[1]); name=sys.argv[2]\ndef stop(sig,frame):\n with (root/'events').open('a') as f: f.write(name+'\\n')\n" + delay + " raise SystemExit(0)\nsignal.signal(signal.SIGINT,stop); signal.signal(signal.SIGTERM,stop)\n(root/(name+'-ready')).write_text(str(os.getpid()))\ntime.sleep(30)"
            children.start(name, [sys.executable, '-c', code, str(root), name])
            children.wait_ready(name, (root/(name+'-ready')).exists, 5)
        (root / 'ready').touch()
        if mode == 'failure': raise RuntimeError('original journey failure')
        if mode == 'signal': time.sleep(30)
    except BaseException as exc:
        error = exc
        raise
    finally:
        children.cleanup({}, error)
        with events.open('a') as stream: stream.write('simulator-delete\n')
'''
        for mode in ('success', 'failure', 'signal'):
            with self.subTest(mode=mode):
                root = self.root / mode
                root.mkdir()
                sibling = root / 'unowned'
                sibling.mkdir()
                with (root / 'parent.log').open('w') as log:
                    process = subprocess.Popen([sys.executable, '-c', program,
                        str(Path(__file__).with_name('ci-ios-simulator.py')), str(root), mode],
                        stdout=log, stderr=subprocess.STDOUT)
                    self.addCleanup(lambda p=process: p.kill() if p.poll() is None else None)
                    deadline = time.monotonic() + 8
                    while not (root / 'ready').exists() and process.poll() is None and time.monotonic() < deadline:
                        time.sleep(0.02)
                    self.assertTrue((root / 'ready').exists(), (root / 'parent.log').read_text())
                    if mode == 'signal':
                        process.send_signal(signal.SIGTERM)
                        deadline = time.monotonic() + 2
                        while not (root / 'events').exists() and time.monotonic() < deadline:
                            time.sleep(0.01)
                        process.send_signal(signal.SIGTERM)
                    status = process.wait(timeout=10)
                self.assertEqual(status, 0 if mode == 'success' else 143 if mode == 'signal' else 1,
                                 (root / 'parent.log').read_text())
                self.assertEqual((root / 'events').read_text().splitlines(),
                                 ['recorder', 'maestro', 'backend', 'simulator-delete'])
                self.assertFalse(Path((root / 'scratch').read_text()).exists())
                self.assertTrue(sibling.is_dir())
                for name in ('recorder', 'maestro', 'backend'):
                    with self.assertRaises(ProcessLookupError):
                        os.kill(int((root / (name + '-ready')).read_text()), 0)
                if mode == 'failure':
                    self.assertIn('original journey failure', (root / 'parent.log').read_text())


    def diagnostic_fixture(self):
        from types import SimpleNamespace
        home = self.root / 'java17'
        (home / 'bin').mkdir(parents=True)
        for name in ('java', 'jcmd'):
            (home / 'bin' / name).touch()
        (home / 'release').write_text('JAVA_VERSION="17.0.1"\n')
        children = e2e.Children(self.root, {'JAVA_HOME': str(home),
                                'JAVA_TOOL_OPTIONS': '-Djava.io.tmpdir=' + str(self.root)}, self.root)
        process = SimpleNamespace(pid=12345, poll=lambda: None,
                                  wait=unittest.mock.Mock(side_effect=subprocess.TimeoutExpired('hidden', 60)))
        children.processes['maestro-version'] = process
        return children, process, home

    def test_version_timeout_retains_hashable_sanitized_diagnostic_without_changing_failure_or_deadline(self):
        children, process, home = self.diagnostic_fixture()
        raw = (b'"secret-thread-name" arbitrary properties private-test-token\n'
               b'   java.lang.Thread.State: WAITING (parking)\n'
               b'\tat java.base@17.0.1/java.lang.Thread.sleep(Native Method)\n'
               b'\tat maestro.cli.Main.main(Main.kt:12)\n'
               b'  - locked <secret-address>\n' + b'x' * 800)
        captures = [('complete', f'12345 12345 S {home}/bin/java\n'.encode()), ('complete', raw)]
        with patch.object(children, 'start', return_value=process), \
             patch.object(e2e.os, 'getpgid', return_value=12345), \
             patch.object(e2e, 'diagnostic_capture', side_effect=captures, create=True) as capture:
            with self.assertRaisesRegex(TimeoutError, '^maestro-version timed out$'):
                children.command('maestro-version', ['/owned/maestro', '--version'])
        self.assertTrue((self.root / 'maestro-version-diagnostic.json').is_file(), 'timeout diagnostic must be retained')
        process.wait.assert_called_once_with(timeout=60)
        self.assertEqual(capture.call_args_list[0].args[0], ['/bin/ps', '-p', '12345', '-o', 'pid=,pgid=,state=,comm='])
        self.assertEqual(capture.call_args_list[1].args[0], [str(home / 'bin/jcmd'), '12345', 'Thread.print'])
        self.assertLessEqual(capture.call_args_list[1].args[3] - capture.call_args_list[0].args[3], 4)
        path = self.root / 'maestro-version-diagnostic.json'
        text = path.read_text()
        self.assertNotIn('secret', text)
        self.assertNotIn('private-test-token', text)
        self.assertNotIn(str(home), text)
        self.assertEqual(len(json.loads(text)['load_average']), 3)
        self.assertEqual(json.loads(text)['cpu_count'], os.cpu_count())
        self.assertEqual(json.loads(text)['frames'], ['java.lang.Thread.State: WAITING',
                         'at java.base@17.0.1/java.lang.Thread.sleep(Native Method)',
                         'at maestro.cli.Main.main(Main.kt:12)'])
        manifest = {'status': 'failed', 'source_sha': '1' * 40}
        with patch.dict(os.environ, {}, clear=True):
            e2e.write_evidence_manifest(self.root, manifest)
        self.assertEqual(manifest['evidence_sha256'][path.name], e2e.sha256(path))
        self.assertEqual(len(e2e.sanitized_thread_frames(b'at java.lang.Thread.sleep(Native Method)\n' * 1000)), 256)

    def test_diagnostic_never_attaches_without_owned_selected_java_leader(self):
        children, process, home = self.diagnostic_fixture()
        for kind in ('foreign_group', 'exited', 'replaced_owner', 'shell', 'missing_tool', 'wrong_java', 'changed_group'):
            with self.subTest(kind=kind):
                children.processes['maestro-version'] = process
                process.poll = lambda: 0 if kind == 'exited' else None
                if kind == 'replaced_owner': children.processes['maestro-version'] = object()
                if kind == 'missing_tool': (home / 'bin/jcmd').unlink()
                executable = '/bin/sh' if kind == 'shell' else '/other/java' if kind == 'wrong_java' else str(home / 'bin/java')
                groups = [999] if kind == 'foreign_group' else [12345, 999] if kind == 'changed_group' else [12345, 12345]
                with patch.object(e2e.os, 'getpgid', side_effect=groups), \
                     patch.object(e2e, 'diagnostic_capture', return_value=('complete', f'12345 12345 S {executable}'.encode())) as capture:
                    children.maestro_timeout_diagnostic(process)
                self.assertLessEqual(capture.call_count, 1)
                (home / 'bin/jcmd').touch()

    def test_missing_failed_or_hung_probe_preserves_timeout_and_cancellation_propagates(self):
        children, process, home = self.diagnostic_fixture()
        for outcome in ('unavailable', 'failed', 'timed_out', 'output_limit'):
            with self.subTest(outcome=outcome), patch.object(children, 'start', return_value=process), \
                 patch.object(e2e.os, 'getpgid', return_value=12345), \
                 patch.object(e2e, 'diagnostic_capture', return_value=(outcome, b'private-test-token')):
                with self.assertRaisesRegex(TimeoutError, '^maestro-version timed out$'):
                    children.command('maestro-version', ['secret-argument'])
                self.assertNotIn('private-test-token', (self.root / 'maestro-version-diagnostic.json').read_text())
        for cancellation in (KeyboardInterrupt(), SystemExit(143)):
            with patch.object(children, 'start', return_value=process), \
                 patch.object(e2e.os, 'getpgid', side_effect=cancellation):
                with self.assertRaises(type(cancellation)) as caught:
                    children.command('maestro-version', ['secret-argument'])
            self.assertIs(caught.exception, cancellation)
            self.assertEqual(json.loads((self.root / 'maestro-version-diagnostic.json').read_text())['state'], 'interrupted')
            with patch.object(children, 'start', return_value=process), \
                 patch.object(e2e.os, 'getpgid', side_effect=ProcessLookupError), \
                 patch.object(Path, 'write_text', side_effect=cancellation):
                with self.assertRaises(type(cancellation)) as caught:
                    children.command('maestro-version', ['secret-argument'])
            self.assertIs(caught.exception, cancellation)
        with patch.object(children, 'start', return_value=process), \
             patch.object(e2e.os, 'getpgid', side_effect=ProcessLookupError), \
             patch.object(Path, 'write_text', side_effect=OSError):
            with self.assertRaisesRegex(TimeoutError, '^maestro-version timed out$'):
                children.command('maestro-version', ['secret-argument'])

    def test_other_commands_and_successful_version_do_not_probe(self):
        children, process, _ = self.diagnostic_fixture()
        with patch.object(children, 'start', return_value=process), patch.object(children, 'maestro_timeout_diagnostic') as diagnostic:
            with self.assertRaises(TimeoutError): children.command('other', ['hidden'])
            diagnostic.assert_not_called()
            process.wait.side_effect = None
            process.wait.return_value = 0
            (self.root / 'maestro-version.log').write_text('2.11.0\n')
            with patch.object(children, 'stop'):
                self.assertEqual(children.command('maestro-version', ['hidden']), '2.11.0\n')
            diagnostic.assert_not_called()
        self.assertEqual(list(children.durations), ['maestro-version'])
        self.assertGreaterEqual(children.durations['maestro-version'], 0)

    def test_probe_capture_bounds_output_time_and_reaps_owned_children(self):
        with patch.object(e2e.subprocess, 'Popen') as launch:
            self.assertEqual(e2e.diagnostic_capture(['not-run'], self.root, {}, time.monotonic() - 1),
                             ('timed_out', b''))
            launch.assert_not_called()
        processes = []
        original = subprocess.Popen
        def launch(*args, **kwargs):
            child = original(*args, **kwargs)
            processes.append(child)
            return child
        with patch.object(e2e.subprocess, 'Popen', side_effect=launch):
            state, raw = e2e.diagnostic_capture([sys.executable, '-c', 'import os; os.write(1,b"x"*10000)'],
                                              self.root, {}, time.monotonic() + 2, limit=100)
            self.assertEqual((state, len(raw)), ('output_limit', 100))
            start = time.monotonic()
            state, _ = e2e.diagnostic_capture([sys.executable, '-c', 'import time; time.sleep(30)'],
                                            self.root, {}, start + 0.1)
            self.assertEqual(state, 'timed_out')
            self.assertLess(time.monotonic() - start, 1.5)
        self.assertTrue(all(child.poll() is not None for child in processes))
        self.assertEqual(list(self.root.iterdir()), [])

    def test_default_host_probe_uses_launchctl_list_for_simulator_device(self):
        from types import SimpleNamespace
        calls = []
        def fake_run(command, **kwargs):
            calls.append((command, kwargs))
            return SimpleNamespace(returncode=0)
        with patch.object(e2e.subprocess, 'run', side_effect=fake_run):
            elapsed = e2e._default_host_probe(device='owned-udid', timeout=3.5)
        self.assertIsInstance(elapsed, float)
        self.assertEqual(len(calls), 1)
        cmd, kwargs = calls[0]
        self.assertEqual(cmd, ['xcrun', 'simctl', 'spawn', 'owned-udid', 'launchctl', 'list'])
        self.assertNotIn('/usr/bin/true', cmd)
        self.assertEqual(kwargs['stdout'], subprocess.DEVNULL)
        self.assertEqual(kwargs['stderr'], subprocess.DEVNULL)
        self.assertEqual(kwargs['timeout'], 3.5)
        self.assertIs(kwargs['check'], False)

        calls.clear()
        with patch.object(e2e.subprocess, 'run', side_effect=fake_run):
            elapsed_host = e2e._default_host_probe(device=None, timeout=2.0)
        self.assertIsInstance(elapsed_host, float)
        self.assertEqual(calls[0][0], ['/usr/bin/true'])

        with patch.object(e2e.subprocess, 'run', return_value=SimpleNamespace(returncode=1)):
            self.assertIsNone(e2e._default_host_probe(device='owned-udid', timeout=1.0))

        with patch.object(e2e.subprocess, 'run', side_effect=subprocess.TimeoutExpired('simctl', 1.0)):
            self.assertIsNone(e2e._default_host_probe(device='owned-udid', timeout=1.0))

    def test_host_settle_is_bounded_records_samples_and_never_fails(self):
        self.assertEqual(e2e.HOST_SETTLE_SECONDS, 30)

        def run(probes, loads=None):
            now, sleeps = [0.0], []
            probe_iter = iter(probes)
            load_iter = iter(loads if loads is not None else [240.0] * 100)
            def sleep(seconds):
                sleeps.append(seconds)
                now[0] += seconds
            def probe():
                ms = next(probe_iter)
                if ms is not None:
                    now[0] += ms / 1000.0
                return ms
            with patch.object(e2e.os, 'getloadavg', side_effect=lambda: (next(load_iter), 0, 0)):
                return e2e.settle_host(sleep=sleep, clock=lambda: now[0], probe=probe), sleeps

        # Fast completion on responsive host even when virtualized loadavg is very high.
        result, sleeps = run([120.0, 80.0], loads=[310.5, 295.2])
        self.assertTrue(result['settled'])
        self.assertEqual(result['cpu_count'], os.cpu_count() or 1)
        self.assertEqual(result['probe_ms'], 80.0)
        self.assertEqual(result['load_average'], [310.5, 295.2])
        self.assertEqual(len(result['samples']), 2)
        self.assertEqual(sleeps, [e2e.HOST_SETTLE_INTERVAL])
        self.assertLess(result['seconds'], 5.0)

        # Slow probe resets consecutive counter, then settles on two fast probes.
        result, sleeps = run([2500.0, 150.0, 2100.0, 100.0, 90.0])
        self.assertTrue(result['settled'])
        self.assertEqual(result['probe_ms'], 90.0)
        self.assertEqual(len(sleeps), 4)

        # Persistently slow or failing probes stop at HOST_SETTLE_SECONDS without raising.
        result, sleeps = run([3000.0] * 20)
        self.assertFalse(result['settled'])
        self.assertGreaterEqual(result['seconds'], e2e.HOST_SETTLE_SECONDS)
        self.assertLessEqual(result['seconds'], e2e.HOST_SETTLE_SECONDS + 3.0)
        self.assertLessEqual(len(result['samples']), 60)

        # Probe exceptions and missing getloadavg never fail the run.
        now = [0.0]
        def sleep(seconds):
            now[0] += seconds
        with patch.object(e2e.os, 'getloadavg', side_effect=OSError):
            result = e2e.settle_host(sleep=sleep, clock=lambda: now[0], probe=lambda: 50.0)
        self.assertTrue(result['settled'])
        self.assertEqual(result['load_average'], [None, None])
        self.assertEqual(result['probe_ms'], 50.0)

    def test_group_signal_tolerates_darwin_eperm_only_after_leader_exit(self):
        import errno
        processes = []
        original, real_killpg = subprocess.Popen, os.killpg
        def launch(*args, **kwargs):
            child = original(*args, **kwargs)
            processes.append(child)
            return child
        def darwin_killpg(pid, signum):
            # Darwin rejects signalling a group whose members have all exited.
            real_killpg(pid, signal.SIGKILL)
            next(child for child in processes if child.pid == pid).wait()
            raise PermissionError(errno.EPERM, 'Operation not permitted')
        with patch.object(e2e.subprocess, 'Popen', side_effect=launch), \
             patch.object(e2e.os, 'killpg', side_effect=darwin_killpg), \
             patch.object(e2e.selectors, 'DefaultSelector') as selector:
            selector.return_value.__enter__.return_value.select.side_effect = SystemExit(143)
            with self.assertRaises(SystemExit) as caught:
                e2e.diagnostic_capture([sys.executable, '-c', 'import time; time.sleep(30)'],
                                       self.root, {}, time.monotonic() + 2)
        self.assertEqual(caught.exception.code, 143)
        self.assertTrue(all(child.poll() is not None for child in processes))
        live = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(30)'], start_new_session=True)
        self.addCleanup(live.wait)
        self.addCleanup(live.kill)
        with patch.object(e2e.os, 'killpg', side_effect=PermissionError(errno.EPERM, 'Operation not permitted')):
            with self.assertRaises(PermissionError):
                e2e.signal_group(live, signal.SIGTERM)

    def test_probe_capture_cancellation_reaps_probe_and_keeps_maestro_cleanup_owned(self):
        from types import SimpleNamespace
        processes = []
        original = subprocess.Popen
        def launch(*args, **kwargs):
            child = original(*args, **kwargs)
            processes.append(child)
            return child
        # Freeze the driver clock so slow hosted process launches cannot expire the
        # probe budget before the injected cancellation is reached.
        frozen = SimpleNamespace(monotonic=lambda: 0.0, sleep=time.sleep)
        for cancellation in (KeyboardInterrupt(), SystemExit(143)):
            with patch.object(e2e, 'time', frozen), \
                 patch.object(e2e.subprocess, 'Popen', side_effect=launch), \
                 patch.object(e2e.selectors, 'DefaultSelector') as selector:
                selector.return_value.__enter__.return_value.select.side_effect = cancellation
                with self.assertRaises(type(cancellation)) as caught:
                    e2e.diagnostic_capture([sys.executable, '-c', 'import time; time.sleep(30)'],
                                           self.root, {}, 2)
            self.assertIs(caught.exception, cancellation)
        self.assertTrue(all(child.poll() is not None for child in processes))
        children = e2e.Children(self.root, {}, self.root)
        child = children.start('maestro-version', [sys.executable, '-c', 'import time; time.sleep(30)'])
        for sig in e2e.SIGNALS:
            self.addCleanup(signal.signal, sig, signal.getsignal(sig))
        with patch.object(children, 'stop', wraps=children.stop) as stop:
            children.cleanup({}, SystemExit(143))
        self.assertIn(unittest.mock.call('maestro-version', signal.SIGTERM, 0.2), stop.call_args_list)
        self.assertIsNotNone(child.poll())

        program = r'''
import importlib.util, pathlib, sys, time, types
from unittest.mock import patch
spec = importlib.util.spec_from_file_location('e2e', sys.argv[1])
e2e = importlib.util.module_from_spec(spec); spec.loader.exec_module(e2e)
root = pathlib.Path(sys.argv[2])
children = e2e.Children(root, {}, root)
error = None
try:
    # The frozen driver clock keeps the ps probe budget open on slow runners;
    # subprocess.wait still uses the real clock, so the version timeout fires.
    with patch.object(e2e, 'time', types.SimpleNamespace(monotonic=lambda: 0.0, sleep=time.sleep)), \
         patch.object(e2e.selectors, 'DefaultSelector') as selector:
        selector.return_value.__enter__.return_value.select.side_effect = SystemExit(143)
        children.command('maestro-version', [sys.executable, '-c', 'import time; time.sleep(30)'], timeout=.01)
except BaseException as exc:
    error = exc
    raise
finally:
    children.cleanup({}, error)
    assert all(p.poll() is not None for p in children.processes.values())
'''
        completed = subprocess.run([sys.executable, '-B', '-c', program,
                                    str(Path(__file__).with_name('ios_e2e.py')), str(self.root)],
                                   stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=5)
        self.assertEqual(completed.returncode, 143, completed.stderr.decode())
        self.assertEqual(json.loads((self.root / 'maestro-version-diagnostic.json').read_text())['state'], 'interrupted')

    def test_execute_orders_readiness_evidence_final_assertion_and_cleanup(self):
        from types import SimpleNamespace
        import shutil
        import io
        contract = e2e.load_contract(REPO / 'apps/form/e2e/journeys.json')
        tree = self.root / 'source'
        (tree / 'apps/form/e2e').mkdir(parents=True)
        (tree / 'apps/form/e2e/journeys.json').write_text(json.dumps(contract))
        (tree / 'services/api').mkdir(parents=True)
        for outcome in ('passed', 'failed', 'timeout'):
            with self.subTest(outcome=outcome):
                scratch = self.root / (outcome + '-scratch')
                output = self.root / (outcome + '-output')
                scratch.mkdir(); output.mkdir()
                events = []
                owner = self
                class FakeChildren:
                    def __init__(self, cwd, env, output):
                        owner.assertEqual(cwd, tree / 'services/api')
                        owner.assertIn('-XX:TieredStopAtLevel=1', env['JAVA_TOOL_OPTIONS'])
                        owner.assertIn('-Djava.io.tmpdir=' + str(scratch), env['JAVA_TOOL_OPTIONS'])
                        self.env = env
                        self.durations = {'java-version': 0.5}
                    def command(self, name, command, timeout=60):
                        events.append(name)
                        if name == 'java-version': return 'openjdk version "17.0.1"'
                        if name == 'maestro-version': return '2.11.0\n'
                        owner.assertIn('E2E_SEQUENTIAL=true', command)
                        owner.assertIn('E2E_FRESH_SIMULATOR=false', command)
                        if outcome == 'failed': raise RuntimeError('journey failed')
                        if outcome == 'timeout': raise TimeoutError('journey timed out')
                        (output / 'junit.xml').write_text(owner.report())
                        for flow in e2e.FLOW_NAMES:
                            images = output / 'maestro-debug' / flow / 'takeScreenshot'
                            images.mkdir(parents=True)
                            (images / (flow + '.png')).write_bytes(png_bytes())
                    def versions(self, binary):
                        raise AssertionError('standalone execute must overlap version probes with settle')
                    def start_versions(self, binary):
                        owner.assertEqual(binary, Path('/owned/maestro'))
                        events.append('versions-start')
                        return [('java-version', None, 0), ('maestro-version', None, 0)]
                    def finish_versions(self, running):
                        return tuple(self.command(name, []) for name, _, _ in running)
                    def start(self, name, command):
                        events.append(name)
                        if name == 'backend':
                            (scratch / 'backend-data').mkdir()
                            (scratch / 'backend-ready.json').write_text(json.dumps({
                                'origin': contract['api_origin'], 'control_url': 'http://127.0.0.1:47622'}))
                        else:
                            owner.assertIn('owned-device', command)
                            (output / 'recorder.log').write_text('Recording started')
                    def wait_ready(self, name, predicate, timeout):
                        owner.assertTrue(predicate())
                        events.append(name + '-ready')
                    def cleanup(self, manifest, error):
                        events.append('recorder-finalize')
                        events.append('backend-stop')
                        shutil.rmtree(scratch / 'backend-data')
                        (output / 'journeys.mp4').write_bytes(atom(b'ftyp', b'isom') + atom(b'mdat', b'data') + atom(b'moov', b'meta'))
                class Response(io.BytesIO):
                    status = 200
                def assert_final(request, timeout):
                    events.append('assert-final')
                    self.assertEqual(json.loads(request.data), contract['expected'])
                    self.assertEqual(request.full_url, 'http://127.0.0.1:47622/assert-final-state')
                    self.assertTrue(request.get_header('Authorization').startswith('Bearer '))
                    return Response(b'{"accepted":true}')
                manifest = {}
                with patch.object(e2e, 'Children', FakeChildren), \
                     patch.object(e2e, 'settle_host', side_effect=lambda device=None: events.append(('settle', device)) or {'settled': True}), \
                     patch.object(e2e, 'install_maestro', return_value=Path('/owned/maestro')) as install_mock, \
                     patch.object(e2e.urllib.request, 'urlopen', side_effect=assert_final):
                    if outcome == 'passed':
                        e2e.execute(tree=tree, scratch=scratch, output=output, device='owned-device',
                                    env={'LIFT_MAESTRO_CACHE_DIR': '/tmp/maestro-cache'}, manifest=manifest)
                    else:
                        with self.assertRaisesRegex((RuntimeError, TimeoutError), 'journey'):
                            e2e.execute(tree=tree, scratch=scratch, output=output, device='owned-device',
                                        env={'LIFT_MAESTRO_CACHE_DIR': '/tmp/maestro-cache'}, manifest=manifest)
                install_mock.assert_called_once_with(scratch, cache_dir='/tmp/maestro-cache', cache_write=False)
                self.assertLess(events.index('backend'), events.index(('settle', 'owned-device')))
                # Version probes start before the settle window and are collected after it.
                self.assertLess(events.index('versions-start'), events.index(('settle', 'owned-device')))
                self.assertLess(events.index(('settle', 'owned-device')), events.index('java-version'))
                self.assertLess(events.index('backend-ready'), events.index('recorder'))
                self.assertLess(events.index('recorder-ready'), events.index('maestro'))
                self.assertEqual(events[-2:], ['recorder-finalize', 'backend-stop'])
                self.assertEqual(manifest['startup_seconds'], {'java-version': 0.5})
                self.assertEqual(events[:5], ['backend', 'versions-start', ('settle', 'owned-device'),
                                              'java-version', 'maestro-version'])
                self.assertEqual(manifest['host_settle'], {'settled': True})
                self.assertFalse(manifest['fresh_simulator'])
                self.assertIn('load_at_finish', manifest)
                if outcome == 'passed':
                    self.assertEqual(manifest['journeys_passed'], e2e.FLOW_NAMES)
                    self.assertEqual(sorted(manifest['journey_screenshots']), sorted(
                        'maestro-debug/' + flow + '/takeScreenshot/' + flow + '.png' for flow in e2e.FLOW_NAMES))
                    self.assertTrue(manifest['backend_root_removed'])
                    self.assertIn('assert-final', events)
                else:
                    self.assertNotIn('assert-final', events)
                    self.assertEqual(manifest['video_validation']['state'], 'valid')
                    self.assertNotIn('journeys_passed', manifest)

    def write_commands(self, path, records):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(records))

    @staticmethod
    def command_record(kind, duration, **arguments):
        return {'command': {kind: arguments or {'optional': False}},
                'metadata': {'status': 'COMPLETED', 'timestamp': 1, 'duration': duration,
                             'evaluatedCommand': {kind: arguments}}}

    def test_maestro_command_timings_keep_only_command_types_and_numbers(self):
        debug = self.root / 'maestro-debug'
        secret = 'private-control-token-value'
        selector = 'Sign in with synthetic account'
        records = [self.command_record('tapOnElement', ms, selector={'text': selector}) for ms in range(1, 21)]
        records += [
            self.command_record('inputTextCommand', 50, text=secret + ' fixture@synthetic.invalid'),
            self.command_record('openLinkCommand', 30, link='http://127.0.0.1:47622/reset?token=' + secret),
            # Composite parents repeat their children's time and are excluded, not double counted.
            self.command_record('runFlowCommand', 5000, sourceDescription='helpers/' + secret + '.yaml'),
            self.command_record('repeatCommand', 4000),
            self.command_record('retryCommand', 3000),
            # Malformed shapes are counted, never surfaced.
            {'command': {'tapOnElement': {}, 'inputTextCommand': {}}, 'metadata': {'duration': 5}},
            {'command': {'tap ' + secret: {}}, 'metadata': {'duration': 5}},
            {'command': {secret: {}}, 'metadata': {'duration': 5}},
            {'command': {'tapOnElement': {}}, 'metadata': {'duration': True}},
            {'command': {'tapOnElement': {}}, 'metadata': {'duration': -1}},
            {'command': {'tapOnElement': {}}, 'metadata': {'duration': float('nan')}},
            {'command': {'tapOnElement': {}}, 'metadata': {}},
            {'command': 'tapOnElement', 'metadata': {'duration': 5}},
            'not-a-record', None,
        ]
        (debug).mkdir()
        (debug / 'commands-(01-account-first-plan).json').write_text(json.dumps(records, allow_nan=True))
        # Per-flow nested layout is accepted as well as the flattened layout.
        self.write_commands(debug / '03-workout-log' / 'commands.json',
                            [self.command_record('assertConditionCommand', 10.25, condition={'visible': selector})])
        (debug / 'commands-(bad).json').write_text('{not json ' + secret)
        (debug / 'commands-(object).json').write_text(json.dumps({'command': secret}))
        outside = self.root / 'outside.json'
        outside.write_text(json.dumps([self.command_record('tapOnElement', 999)]))
        (debug / 'commands-(link).json').symlink_to(outside)
        (debug / 'unrelated.json').write_text(json.dumps([self.command_record('tapOnElement', 999)]))

        timings = e2e.summarize_maestro_commands(debug)
        self.assertEqual(timings['state'], 'partial')
        self.assertEqual(timings['files'], 2)
        self.assertEqual(timings['skipped_files'], 3)
        self.assertEqual(timings['aggregate_commands_excluded'], 3)
        self.assertEqual(timings['unrecognized_records'], 10)
        self.assertEqual(timings['commands'], 23)
        self.assertEqual(timings['by_type'], {
            'tapOnElement': {'count': 20, 'total_ms': 210.0, 'max_ms': 20.0, 'p95_ms': 19.0},
            'inputTextCommand': {'count': 1, 'total_ms': 50.0, 'max_ms': 50.0, 'p95_ms': 50.0},
            'openLinkCommand': {'count': 1, 'total_ms': 30.0, 'max_ms': 30.0, 'p95_ms': 30.0},
            'assertConditionCommand': {'count': 1, 'total_ms': 10.2, 'max_ms': 10.2, 'p95_ms': 10.2},
        })
        serialized = json.dumps(timings)
        for private in (secret, selector, 'synthetic.invalid', '127.0.0.1', 'helpers/', 'token='):
            self.assertNotIn(private, serialized)
        table = e2e.maestro_timing_table(timings)
        self.assertEqual(table.splitlines()[2], '| `tapOnElement` | 20 | 210.0 | 19.0 | 20.0 |')
        self.assertNotIn(secret, table)

        # Missing, non-directory and symlinked roots are unavailable rather than errors.
        self.assertEqual(e2e.summarize_maestro_commands(self.root / 'missing')['state'], 'unavailable')
        self.assertEqual(e2e.summarize_maestro_commands(outside)['state'], 'unavailable')
        (self.root / 'debug-link').symlink_to(debug)
        self.assertEqual(e2e.summarize_maestro_commands(self.root / 'debug-link')['state'], 'unavailable')
        self.assertEqual(e2e.maestro_timing_table({'by_type': {}}), '')
        self.assertEqual(e2e.maestro_timing_table(None), '')

    def test_maestro_command_timings_are_bounded(self):
        debug = self.root / 'bounded-debug'
        self.write_commands(debug / 'commands-(big).json', [self.command_record('tapOnElement', 1)] * 10)
        self.write_commands(debug / 'commands-(small).json', [self.command_record('tapOnElement', 1)])
        with patch.object(e2e, 'MAESTRO_COMMANDS_MAX_FILE_BYTES', 200):
            timings = e2e.summarize_maestro_commands(debug)
        self.assertEqual((timings['files'], timings['skipped_files'], timings['commands']), (1, 1, 1))
        with patch.object(e2e, 'MAESTRO_COMMANDS_MAX_FILES', 1):
            timings = e2e.summarize_maestro_commands(debug)
        self.assertEqual((timings['files'], timings['skipped_files'], timings['state']), (1, 1, 'partial'))
        with patch.object(e2e, 'MAESTRO_COMMANDS_MAX_RECORDS', 4):
            timings = e2e.summarize_maestro_commands(debug)
        self.assertEqual(timings['commands'], 4)
        many = [self.command_record('command' + str(index), 1) for index in range(5)]
        self.write_commands(debug / 'commands-(many).json', many)
        with patch.object(e2e, 'MAESTRO_COMMANDS_MAX_TYPES', 2):
            timings = e2e.summarize_maestro_commands(debug)
        self.assertEqual(len(timings['by_type']), 3)
        # tapOnElement and command0 fill the bound; command1-command4 share one overflow bucket.
        self.assertEqual(sorted(timings['by_type']), ['command0', 'otherCommand', 'tapOnElement'])
        self.assertEqual(timings['by_type']['otherCommand']['count'], 4)

    def test_summary_appends_sanitized_command_timing_table(self):
        manifest = {'status': 'passed', 'source_sha': '1' * 40, 'mode': 'e2e',
                    'maestro_command_timings': {'by_type': {
                        'inputTextCommand': {'count': 2, 'total_ms': 80.0, 'max_ms': 50.0, 'p95_ms': 50.0},
                        'tapOnElement': {'count': 3, 'total_ms': 300.0, 'max_ms': 200.0, 'p95_ms': 200.0}}}}
        with patch.dict(os.environ, {}, clear=True):
            e2e.write_evidence_manifest(self.root, manifest)
        summary = (self.root / 'summary.md').read_text()
        self.assertIn('Maestro command timings (by command type):', summary)
        self.assertLess(summary.index('`tapOnElement`'), summary.index('`inputTextCommand`'))
        # A malformed timing report never breaks evidence finalization.
        broken = self.root / 'broken'
        broken.mkdir()
        manifest = {'status': 'passed', 'source_sha': '1' * 40, 'maestro_command_timings': {'by_type': {'x': {}}}}
        with patch.dict(os.environ, {}, clear=True):
            e2e.write_evidence_manifest(broken, manifest)
        self.assertNotIn('Maestro command timings', (broken / 'summary.md').read_text())

    def test_execute_uses_precomputed_versions_and_records_sanitized_timings(self):
        import io
        import shutil
        contract = e2e.load_contract(REPO / 'apps/form/e2e/journeys.json')
        tree = self.root / 'precomputed-source'
        (tree / 'apps/form/e2e').mkdir(parents=True)
        (tree / 'apps/form/e2e/journeys.json').write_text(json.dumps(contract))
        (tree / 'services/api').mkdir(parents=True)
        token = 'fixed-ephemeral-control-token'
        owner = self
        for case in ('passed', 'timings-error', 'old-java', 'wrong-maestro'):
            with self.subTest(case=case):
                scratch = self.root / (case + '-scratch')
                output = self.root / (case + '-output')
                scratch.mkdir(); output.mkdir()
                events = []

                class FakeChildren:
                    def __init__(self, cwd, env, out):
                        owner.assertIn('-XX:TieredStopAtLevel=1', env['JAVA_TOOL_OPTIONS'])
                        owner.assertEqual(env['E2E_CONTROL_TOKEN'], token)
                        self.env = env
                        self.durations = {}
                    def versions(self, binary):
                        raise AssertionError('precomputed versions must not be probed again')
                    def start_versions(self, binary):
                        raise AssertionError('precomputed versions must not be probed again')
                    def start(self, name, command):
                        events.append(name)
                        if name == 'backend':
                            (scratch / 'backend-data').mkdir()
                            (scratch / 'backend-ready.json').write_text(json.dumps({
                                'origin': contract['api_origin'], 'control_url': 'http://127.0.0.1:47622'}))
                        else:
                            (output / 'recorder.log').write_text('Recording started')
                    def wait_ready(self, name, predicate, timeout):
                        owner.assertTrue(predicate())
                    def command(self, name, command, timeout=60):
                        events.append(name)
                        (output / 'junit.xml').write_text(owner.report())
                        for flow in e2e.FLOW_NAMES:
                            images = output / 'maestro-debug' / flow / 'takeScreenshot'
                            images.mkdir(parents=True)
                            (images / (flow + '.png')).write_bytes(png_bytes())
                        owner.write_commands(output / 'maestro-debug' / 'commands-(06-settings).json', [
                            owner.command_record('inputTextCommand', 40, text=token),
                            owner.command_record('runFlowCommand', 900, sourceDescription=token)])
                    def cleanup(self, manifest, error):
                        if (scratch / 'backend-data').exists():
                            shutil.rmtree(scratch / 'backend-data')
                        (output / 'journeys.mp4').write_bytes(atom(b'ftyp', b'isom') + atom(b'mdat', b'data') + atom(b'moov', b'meta'))

                class Response(io.BytesIO):
                    status = 200
                versions = {'passed': ('openjdk version "17.0.1"', '2.11.0\n'),
                            'timings-error': ('openjdk version "21.0.2"', 'noise\n2.11.0\n'),
                            'old-java': ('openjdk version "11.0.2"', '2.11.0\n'),
                            'wrong-maestro': ('openjdk version "17.0.1"', '2.10.0\n')}[case]
                manifest = {}
                timings_patch = (patch.object(e2e, 'summarize_maestro_commands', side_effect=RecursionError('boom'))
                                 if case == 'timings-error' else patch.object(e2e, 'MAESTRO_COMMANDS_MAX_FILES', 64))
                with patch.object(e2e, 'Children', FakeChildren), \
                     patch.object(e2e.secrets, 'token_urlsafe', return_value=token), \
                     patch.object(e2e, 'settle_host', side_effect=lambda device=None: events.append('settle') or {'settled': True}), \
                     patch.object(e2e, 'install_maestro') as install_mock, timings_patch, \
                     patch.object(e2e.urllib.request, 'urlopen', return_value=Response(b'{"accepted":true}')):
                    run = lambda: e2e.execute(tree=tree, scratch=scratch, output=output, device='owned-device',
                                              env={}, manifest=manifest, maestro_binary=Path('/owned/maestro'),
                                              maestro_versions=versions)
                    if case in ('old-java', 'wrong-maestro'):
                        with self.assertRaisesRegex(RuntimeError, 'Java 17' if case == 'old-java' else 'Maestro version'):
                            run()
                        self.assertNotIn('maestro', events)
                        continue
                    run()
                install_mock.assert_not_called()
                self.assertEqual(events[:2], ['backend', 'settle'])
                self.assertEqual(manifest['java'], versions[0])
                self.assertEqual(manifest['maestro_reported_version'], e2e.MAESTRO_VERSION)
                self.assertEqual(manifest['journeys_passed'], e2e.FLOW_NAMES)
                timings = manifest['maestro_command_timings']
                if case == 'timings-error':
                    self.assertEqual(timings['state'], 'unavailable')
                    self.assertEqual(timings['error'], 'RecursionError')
                else:
                    self.assertEqual(timings['state'], 'complete')
                    self.assertEqual(timings['by_type'], {'inputTextCommand': {
                        'count': 1, 'total_ms': 40.0, 'max_ms': 40.0, 'p95_ms': 40.0}})
                    self.assertEqual(timings['aggregate_commands_excluded'], 1)
                self.assertNotIn(token, json.dumps(manifest))
                # Redaction still runs after the timing parse.
                commands = (output / 'maestro-debug' / 'commands-(06-settings).json').read_text()
                self.assertNotIn(token, commands)
                self.assertIn('[REDACTED-E2E-CONTROL-TOKEN]', commands)

    def test_execute_cleans_up_on_install_error_without_starting_host_settle(self):
        import shutil
        contract = e2e.load_contract(REPO / 'apps/form/e2e/journeys.json')
        tree = self.root / 'overlap-source'
        (tree / 'apps/form/e2e').mkdir(parents=True)
        (tree / 'apps/form/e2e/journeys.json').write_text(json.dumps(contract))
        (tree / 'services/api').mkdir(parents=True)
        scratch = self.root / 'overlap-scratch'
        output = self.root / 'overlap-output'
        scratch.mkdir(); output.mkdir()
        cleaned = []

        class FakeChildren:
            def __init__(self, cwd, env, out):
                self.env = env
                self.durations = {}
            def start(self, name, command):
                if name == 'backend':
                    (scratch / 'backend-data').mkdir()
                    (scratch / 'backend-ready.json').write_text(json.dumps({
                        'origin': contract['api_origin'], 'control_url': 'http://127.0.0.1:47622'}))
            def versions(self, binary):
                raise AssertionError('unexpected version check after failed install')
            def start_versions(self, binary):
                raise AssertionError('unexpected version check after failed install')
            def cleanup(self, manifest, error):
                cleaned.append(type(error).__name__)
                if (scratch / 'backend-data').exists():
                    shutil.rmtree(scratch / 'backend-data')

        manifest = {}
        with patch.object(e2e, 'Children', FakeChildren), \
             patch.object(e2e, 'install_maestro', side_effect=ValueError('Maestro ZIP checksum mismatch')), \
             patch.object(e2e, 'settle_host') as settle:
            with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
                e2e.execute(tree=tree, scratch=scratch, output=output, device='owned-device',
                            env={}, manifest=manifest)
        self.assertEqual(cleaned, ['ValueError'])
        settle.assert_not_called()
        self.assertTrue(manifest['backend_root_removed'])

    def test_execute_gates_fresh_simulator_env_on_explicit_flag_or_ci_manifest(self):
        import io
        import shutil
        contract = e2e.load_contract(REPO / 'apps/form/e2e/journeys.json')
        tree = self.root / 'fresh-source'
        (tree / 'apps/form/e2e').mkdir(parents=True)
        (tree / 'apps/form/e2e/journeys.json').write_text(json.dumps(contract))
        (tree / 'services/api').mkdir(parents=True)
        ci_manifest = {
            'schema': 'form-ios-simulator/v1',
            'simulator_udid': 'owned-device',
            'simulator_boot_seconds': 4.2,
        }
        cases = [
            ('default_standalone', {}, None, False),
            ('explicit_false_overrides_ci', dict(ci_manifest), False, False),
            ('explicit_true_overrides_empty', {}, True, True),
            ('ci_fresh_manifest', dict(ci_manifest), None, True),
            ('mismatched_udid', dict(ci_manifest, simulator_udid='other-device'), None, False),
            ('bool_boot_seconds', dict(ci_manifest, simulator_boot_seconds=True), None, False),
            ('missing_boot_seconds', {'schema': 'form-ios-simulator/v1', 'simulator_udid': 'owned-device'}, None, False),
        ]
        for name, initial_manifest, flag, expected in cases:
            with self.subTest(case=name):
                scratch = self.root / (name + '-scratch')
                output = self.root / (name + '-output')
                scratch.mkdir(); output.mkdir()
                captured = []
                owner = self
                class FakeChildren:
                    def __init__(self, cwd, env, out):
                        self.env = env
                        self.durations = {}
                    def start(self, proc_name, command):
                        if proc_name == 'backend':
                            (scratch / 'backend-data').mkdir()
                            (scratch / 'backend-ready.json').write_text(json.dumps({
                                'origin': contract['api_origin'], 'control_url': 'http://127.0.0.1:47622'}))
                        else:
                            (output / 'recorder.log').write_text('Recording started')
                    def wait_ready(self, proc_name, predicate, timeout):
                        owner.assertTrue(predicate())
                    def command(self, proc_name, command, timeout=60):
                        if proc_name == 'java-version': return 'openjdk version "17.0.1"'
                        if proc_name == 'maestro-version': return '2.11.0\n'
                        captured.append(list(command))
                        (output / 'junit.xml').write_text(owner.report())
                        for flow in e2e.FLOW_NAMES:
                            images = output / 'maestro-debug' / flow / 'takeScreenshot'
                            images.mkdir(parents=True)
                            (images / (flow + '.png')).write_bytes(png_bytes())
                    def start_versions(self, binary):
                        return [('java-version', None, 0), ('maestro-version', None, 0)]
                    def finish_versions(self, running):
                        return tuple(self.command(name, []) for name, _, _ in running)
                    def cleanup(self, manifest, error):
                        shutil.rmtree(scratch / 'backend-data')
                        (output / 'journeys.mp4').write_bytes(atom(b'ftyp', b'isom') + atom(b'mdat', b'data') + atom(b'moov', b'meta'))
                class Response(io.BytesIO):
                    status = 200
                manifest = dict(initial_manifest)
                kwargs = {'fresh_simulator': flag} if flag is not None else {}
                with patch.object(e2e, 'Children', FakeChildren), \
                     patch.object(e2e, 'settle_host', return_value={'settled': True}), \
                     patch.object(e2e, 'install_maestro', return_value=Path('/owned/maestro')), \
                     patch.object(e2e.urllib.request, 'urlopen', return_value=Response(b'{"accepted":true}')):
                    e2e.execute(tree=tree, scratch=scratch, output=output, device='owned-device',
                                env={}, manifest=manifest, **kwargs)
                self.assertEqual(len(captured), 1)
                expected_value = 'true' if expected else 'false'
                self.assertIn('E2E_FRESH_SIMULATOR=' + expected_value, captured[0])
                self.assertIn('E2E_SEQUENTIAL=true', captured[0])
                self.assertIs(manifest['fresh_simulator'], expected)


class JourneyContractTests(unittest.TestCase):
    def test_email_navigation_waits_for_capability_notice_to_clear_before_targeting_buttons(self):
        source = (REPO / 'apps/form/e2e/maestro/helpers/open-email.yaml').read_text()
        commands = re.split(r'^- ', source.split('\n---\n', 1)[1], flags=re.M)[1:]
        self.assertEqual(len(commands), 3)
        readiness, tap, destination = commands
        self.assertTrue(readiness.startswith('extendedWaitUntil:\n'),
                        'Wait for capability readiness before evaluating or tapping either email button')
        self.assertRegex(readiness, r'(?m)^    notVisible:\n      id: a-signin-error$')
        timeout = re.search(r'(?m)^    timeout: (\d+)$', readiness)
        self.assertIsNotNone(timeout, 'The readiness wait must fail within a bounded deadline')
        self.assertGreater(int(timeout.group(1)), 0)
        self.assertLessEqual(int(timeout.group(1)), 30000)
        self.assertNotRegex(readiness, r'(?m)^\s*(?:when|runFlow|tapOn):')
        self.assertTrue(tap.startswith('tapOn:\n'),
                        'Use one regex tapOn instead of sequential when: visible: branches')
        selector_match = re.search(r'(?m)^    id: "([^"]+)"$', tap)
        self.assertIsNotNone(selector_match)
        pattern = selector_match.group(1)
        self.assertIsNotNone(re.fullmatch(pattern, 'a-signin-email'))
        self.assertIsNotNone(re.fullmatch(pattern, 'a-signin-email-link'))
        self.assertIsNone(re.fullmatch(pattern, 'a-signin-apple'))
        self.assertNotIn('when:', source)
        self.assertTrue(destination.startswith('extendedWaitUntil:\n'))
        self.assertRegex(destination, r'(?m)^    visible:\n      id: screen-email$')
        self.assertRegex(destination, r'(?m)^    timeout: 30000$')

    def test_single_contract_names_order_and_screenshots(self):
        contract = e2e.load_contract(REPO / 'apps/form/e2e/journeys.json')
        flows = REPO / 'apps/form/e2e/maestro'
        config = (flows / 'config.yaml').read_text()
        self.assertIn('continueOnFailure: false', config)
        self.assertEqual(re.findall(r'^    - (\S+)$', config, re.M), e2e.FLOW_NAMES)
        self.assertEqual(re.findall(r'^  - "([^"]+)\.yaml"$', config, re.M), e2e.FLOW_NAMES)
        self.assertEqual(sorted(path.stem for path in flows.glob('*.yaml') if path.name != 'config.yaml'),
                         sorted(e2e.FLOW_NAMES))
        for flow in contract['flows']:
            source = (flows / (flow['name'] + '.yaml')).read_text()
            self.assertIn('\nname: ' + flow['name'] + '\n', source)
            self.assertIn('\n- takeScreenshot: ' + flow['screenshot'] + '\n', source)
            self.assertRegex(source, r'assertVisible:|assertNotVisible:|extendedWaitUntil:')

    def test_pressable_row_values_are_asserted_through_their_merged_row_text(self):
        # A Pressable AccountRow is one accessibility element: "label, [detail, ]value".
        flows = '\n'.join(path.read_text() for path in (REPO / 'apps/form/e2e/maestro').rglob('*.yaml'))
        self.assertNotIn('assertVisible: "${E2E_EXPECTED_NAME}"', flows)
        self.assertNotIn('assertVisible: "170.0 cm"', flows)
        self.assertEqual(flows.count('text: "Name, ${E2E_EXPECTED_NAME}"'), 2)
        self.assertIn("text: 'Standing height, 170\\.0 cm'", flows)
        self.assertIn("text: 'Standing height, .*, 170\\.0 cm'", flows)
        # A bare full-text "170.0 cm" never matches a merged row, so its absence proves nothing.
        session_only = (REPO / 'apps/form/e2e/maestro/07-body-session-only.yaml').read_text()
        self.assertNotIn('assertNotVisible: "170.0 cm"', session_only)
        self.assertEqual(session_only.count("assertNotVisible: '.*170\\.0 cm.*'"), 3)
        settings = (REPO / 'apps/form/src/settings/SettingsScreen.tsx').read_text()
        self.assertIn('<AccountRow label="Name" value={profile.name} testID="a-row-name" onPress=', settings)
        self.assertIn("label: 'Standing height'", (REPO / 'apps/form/src/body/session.ts').read_text())
        row = (REPO / 'apps/form/src/features/shared/ui.tsx').read_text()
        self.assertRegex(row, r'\{label\}</Txt>\s*\{detail \?[^\n]*\n[^\n]*\n\s*\{value \?')

    def test_body_setup_guards_checklist_and_final_rows_above_sticky_footer(self):
        # Runs 39658529514 and 48929491647: checklist taps and final rows must stay guarded above body-protocol-enter.
        setup = (REPO / 'apps/form/e2e/maestro/helpers/body-setup.yaml').read_text()
        commands = re.split(r'^- ', setup.split('\n---\n', 1)[1], flags=re.M)[1:]
        check_taps = [cmd for cmd in commands if cmd.startswith('tapOn:\n') and 'id: body-check-' in cmd]
        self.assertEqual(len(check_taps), 8)
        for cmd in check_taps:
            self.assertIn('    above:\n      id: body-protocol-enter', cmd,
                          'Every body checklist tap must be guarded above the sticky footer')
        scrolls = [cmd for cmd in commands if cmd.startswith('scrollUntilVisible:\n')]
        self.assertGreaterEqual(sum('centerElement: true' in cmd for cmd in scrolls), 2)
        self.assertLessEqual(len(scrolls), 5, 'Batch-scroll checklist rows instead of centering all 7 individually')
        for cmd in scrolls:
            if 'centerElement: false' in cmd:
                self.assertIn('      above:\n        id: body-protocol-enter', cmd,
                              'Non-centered body-setup scrolls must require visibility above the sticky footer')
        self.assertNotIn('- tapOn: "Side"', setup)
        front, side = setup.split('- tapOn:\n    id: body-view-side\n')
        self.assertTrue(side.startswith('- assertVisible:\n    id: body-view-side\n    text: "radio button, checked"\n'))
        for view, section, next_step in (
            ('front', front, '- scrollUntilVisible:\n    element:\n      id: body-view\n    direction: UP'),
            ('side', side, '- tapOn:\n    id: body-protocol-enter'),
        ):
            with self.subTest(view=view):
                row = f'body-check-{view}_facing'
                self.assertIn(
                    f'- scrollUntilVisible:\n    element:\n      id: {row}\n'
                    '      above:\n        id: body-protocol-enter\n'
                    '    direction: DOWN\n    timeout: 20000\n    centerElement: false\n'
                    f'- tapOn:\n    id: {row}\n    text: "checkbox, unchecked"\n'
                    '    above:\n      id: body-protocol-enter\n'
                    f'- assertVisible:\n    id: {row}\n    text: "checkbox, checked"\n'
                    '    above:\n      id: body-protocol-enter\n' + next_step, section)

    def test_maestro_flow_diet_guards_password_prompt_and_ensure_home(self):
        # Run 48963964209: waiting on Save Password before screen-email unmounted
        # raced POST /api/auth/sign-in/email and let the alert cover screen-today.
        prompt = (REPO / 'apps/form/e2e/maestro/helpers/password-prompt.yaml').read_text()
        prompt_cmds = re.split(r'^- ', prompt.split('\n---\n', 1)[1], flags=re.M)[1:]
        self.assertEqual(len(prompt_cmds), 3)
        self.assertRegex(prompt_cmds[0], r'^extendedWaitUntil:\n    notVisible:\n      id: screen-email\n    timeout: (\d+)\n$')
        leave_timeout = int(re.search(r'timeout: (\d+)', prompt_cmds[0]).group(1))
        self.assertLessEqual(leave_timeout, 30000)
        self.assertRegex(prompt_cmds[1], r'^extendedWaitUntil:\n    visible: "Save Password\.\*"\n    timeout: (\d+)\n    optional: true\n$')
        prompt_timeout = int(re.search(r'timeout: (\d+)', prompt_cmds[1]).group(1))
        self.assertGreaterEqual(prompt_timeout, 1000)
        self.assertLessEqual(prompt_timeout, 1500)
        self.assertIn('tapOn: "Not Now"', prompt_cmds[2])
        self.assertRegex(prompt_cmds[2], r'extendedWaitUntil:\n          notVisible: "Save Password\.\*"\n          timeout: (\d+)')
        dismiss_timeout = int(re.search(r'notVisible: "Save Password\.\*"\n          timeout: (\d+)', prompt_cmds[2]).group(1))
        self.assertLessEqual(dismiss_timeout, 10000)

        ensure_home = (REPO / 'apps/form/e2e/maestro/helpers/ensure-home.yaml').read_text()
        self.assertIn("typeof E2E_SEQUENTIAL === 'undefined' || E2E_SEQUENTIAL != 'true'", ensure_home)
        self.assertRegex(ensure_home, r'when:\n\s+notVisible:\n\s+id: screen-today\n')
        self.assertIn('launchApp:', ensure_home)
        self.assertRegex(ensure_home, r'(?m)^- extendedWaitUntil:\n    visible:\n      id: screen-today\n    timeout: 30000$')

        lifecycle = (REPO / 'apps/form/e2e/maestro/04-session-lifecycle.yaml').read_text()
        self.assertEqual(lifecycle.count('helpers/ensure-home.yaml'), 1)

        # Header taps replace hideKeyboard across every Maestro flow.
        maestro_root = REPO / 'apps/form/e2e/maestro'
        for path in sorted(maestro_root.rglob('*.yaml')):
            with self.subTest(flow=path.name):
                self.assertNotIn('- hideKeyboard', path.read_text())
        self.assertIn('- tapOn:\n    id: a-email-title\n', (maestro_root / 'helpers/sign-in.yaml').read_text())
        onboarding = (maestro_root / '01-account-first-plan.yaml').read_text()
        self.assertEqual(onboarding.count('- tapOn:\n    id: a-email-title\n'), 2)
        self.assertIn('- tapOn:\n    id: a-question\n', onboarding)

    def test_body_measurement_guards_scrolling_keyboard_and_tape_commit(self):
        # Run 39664906828: dismiss decimal pad before commit and scroll once per list end.
        text = (REPO / 'apps/form/e2e/maestro/helpers/body-measurement.yaml').read_text()
        self.assertGreater(text.count('scrollUntilVisible:'), 0)
        self.assertEqual(text.count('scrollUntilVisible:'), text.count('centerElement: true'))
        self.assertEqual(text.count('centerElement: false'), 0)
        steps = [text.index(step) for step in (
            'inputText: "170"', "tapOn: 'Who measured\\?'", 'notVisible: "Delete"', 'id: body-measure-commit')]
        self.assertEqual(steps, sorted(steps))
        self.assertIn("measuredBy: 'Who measured?'", (REPO / 'apps/form/src/body/copy.ts').read_text())
        self.assertIn('keyboardType="decimal-pad"', (REPO / 'apps/form/src/body/BodyFlow.tsx').read_text())
        tail = text.split('- tapOn:\n    id: body-by-self\n', 1)[1]
        self.assertNotIn('scrollUntilVisible:', tail, 'The last rows cannot reach the screen centre')
        before, after = tail.split('- tapOn:\n    id: body-measure-commit\n')
        self.assertEqual(before.count('- scroll\n'), 1)
        self.assertIn('- scroll\n- tapOn:\n    id: body-tool-tape\n    above:\n      id: body-measure-commit\n', before)
        self.assertIn('- assertVisible:\n    id: body-tool-tape\n    text: "checkbox, checked"\n', before)
        self.assertEqual(after.count('- scroll\n'), 1)
        self.assertIn('    text: "Review 1 measurement"\n- scroll\n', after)
        self.assertIn('- assertVisible:\n    id: body-added-stature:none\n', after)
        self.assertIn('    above:\n      id: a-footer-secondary\n- tapOn:\n    id: a-footer-secondary\n', after)

    def test_today_rows_below_the_plan_are_reached_only_after_the_plan_loads(self):
        # Run 39677396386 attempt 2 tapped a-entry-body before the plan loaded and hit Start.
        settled = (REPO / 'apps/form/e2e/maestro/helpers/today-settled.yaml').read_text()
        self.assertIn('      id: a-today-primary\n      text: "Start"\n', settled)
        reached = 0
        for path in sorted((REPO / 'apps/form/e2e/maestro').glob('0*.yaml')):
            lines = path.read_text().splitlines()
            for index, line in enumerate(lines):
                if line in ('      id: a-entry-body', '      id: a-today-primary') and lines[index - 2] == '- scrollUntilVisible:':
                    reached += 1
                    with self.subTest(flow=path.name, line=index + 1):
                        self.assertEqual(lines[index - 3], '- runFlow: helpers/today-settled.yaml')
        self.assertEqual(reached, 5)
        today = (REPO / 'apps/form/src/features/training/screens.tsx').read_text()
        self.assertIn('<PrimaryAction label="Start" captureId="a-today-primary" onPress={onStart} />', today)
        self.assertIn('<PrimaryAction label="Create a plan" icon="plus" captureId="a-today-primary"', today)

    def test_flow_selectors_have_current_source_declarations(self):
        source_root = REPO / 'apps/form/src'
        source = '\n'.join(path.read_text() for path in source_root.rglob('*.tsx')
                           if '__tests__' not in path.parts)
        body_model = '\n'.join(p.read_text() for p in (source_root / 'body').rglob('*.ts'))
        flows = '\n'.join(path.read_text() for path in (REPO / 'apps/form/e2e/maestro').rglob('*.yaml'))
        selectors = set(re.findall(r'^\s+id: ["\']?([^\n"\']+)', flows, re.M))
        dynamic = {
            'a-goal-1': '`a-goal-${i}`', 'a-exp-new': "`a-exp-${e.value === 'returning' ? 'some' : e.value}`",
            'a-area-knee': '`a-area-${a.key}`', 'a-style-direct': '`a-style-${c.id}`',
            'a-days-3': '`a-days-${d}`', 'a-minutes-35': '`a-minutes-${m}`',
            'a-equipment-dumbbells': '`a-equipment-${e.key}`',
            'a-history-.+': '`a-history-${session.id}`',
            'a-start-plan-.+': '`a-start-plan-${p.id}`',
            'a-mode-advanced': '`a-mode-${mode}`', 'a-mode-basic': '`a-mode-${mode}`',
            'a-setlog-1': '`a-setlog-${set.setNumber}`', 'a-setlog-2': '`a-setlog-${set.setNumber}`',
            'body-construct-stature': '`body-construct-${id}`',
            'body-view-side': '`${testID}-${item.value}`',
            'body-by-self': '`body-by-${by}`', 'body-tool-tape': '`body-tool-${tool}`',
            'body-added-stature:none': '`body-added-${m.id}`', 'body-added-.+': '`body-added-${m.id}`',
            'body-result-stature:none': '`body-result-${m.id}`', 'body-result-.+': '`body-result-${m.id}`',
            'a-unit-load-${E2E_EXPECTED_LOAD_UNIT}': '`${testID}-${item.value}`',
        }
        for selector in selectors:
            with self.subTest(selector=selector):
                if selector in dynamic:
                    self.assertTrue(dynamic[selector] in source, 'missing renderer for ' + selector)
                elif selector.startswith('screen-onboarding-'):
                    self.assertTrue('`screen-onboarding-${screen}`' in source, 'onboarding screen ID renderer drift')
                    self.assertTrue("'" + selector.removeprefix('screen-onboarding-') + "'" in source, "unknown onboarding screen " + selector)
                elif selector.endswith('-input'):
                    self.assertTrue('`${testID}-input`' in source, 'TextAnswer input ID drift')
                    self.assertTrue('"' + selector.removesuffix('-input') + '"' in source, 'missing input wrapper ' + selector)
                elif selector.startswith('body-check-'):
                    self.assertTrue('`body-check-${id}`' in source, 'body checklist renderer drift')
                    self.assertTrue(selector.removeprefix('body-check-') in body_model, 'body checklist key drift: ' + selector)
                elif selector == 'screen-(today|sign-in)':
                    self.assertTrue('screen-today' in source, 'today screen missing')
                    self.assertTrue('screen-sign-in' in source, 'sign-in screen missing')
                elif selector == 'a-signin-email(-link)?':
                    self.assertTrue('a-signin-email' in source, 'email primary button missing')
                    self.assertTrue('a-signin-email-link' in source, 'email secondary link missing')
                else:
                    self.assertTrue(any(quote + selector + quote in source for quote in ('"', "'")), 'literal selector drift: ' + selector)
        onboarding = (source_root / 'features/onboarding/model.ts').read_text()
        self.assertRegex(onboarding, r'MINUTES\s*=\s*\[[^\]]*35')
        self.assertNotIn('id: a-minutes-30', flows)
        self.assertNotIn('id: a-tab-', flows)
        self.assertIn('text: "Native E2E plan,.*"', flows)
        self.assertRegex((source_root / 'body/BodyFlow.tsx').read_text(),
                         r"""<Segmented testID="body-view"[^>]*value: 'side'""")

    def test_maestro_r3_speedup_contracts_preserve_assertions_and_guards(self):
        maestro_root = REPO / 'apps/form/e2e/maestro'
        # Every launchApp must pass permissions: {} to skip applesimutils/simctl privacy grants.
        for path in sorted(maestro_root.rglob('*.yaml')):
            lines = path.read_text().splitlines()
            for index, line in enumerate(lines):
                if re.match(r'^\s*- launchApp(?:\s*:)?\s*$', line):
                    with self.subTest(flow=path.name, line=index + 1):
                        self.assertTrue(line.rstrip().endswith('launchApp:'), 'bare launchApp skips permissions: {}')
                        block = '\n'.join(lines[index + 1:index + 5])
                        self.assertIn('permissions: {}', block)

        onboarding = (maestro_root / '01-account-first-plan.yaml').read_text()
        self.assertIn("E2E_FRESH_SIMULATOR == 'true'", onboarding)
        self.assertIn("E2E_FRESH_SIMULATOR != 'true'", onboarding)
        self.assertNotIn('E2E_SEQUENTIAL', onboarding)
        self.assertEqual(onboarding.count('clearState: true'), 1)
        self.assertEqual(onboarding.count('clearKeychain: true'), 2)
        onboarding_launches = [
            '\n'.join(onboarding.splitlines()[i + 1:i + 6])
            for i, line in enumerate(onboarding.splitlines())
            if re.match(r'^\s*- launchApp:\s*$', line)
        ]
        self.assertEqual(len(onboarding_launches), 2)
        self.assertIn('clearKeychain: true', onboarding_launches[0])
        self.assertNotIn('clearState: true', onboarding_launches[0])
        self.assertIn('clearKeychain: true', onboarding_launches[1])
        self.assertIn('clearState: true', onboarding_launches[1])
        for path in sorted(maestro_root.rglob('*.yaml')):
            if path.name != '01-account-first-plan.yaml':
                with self.subTest(keychain_preserved=path.name):
                    self.assertNotIn('clearKeychain', path.read_text())
        self.assertRegex(onboarding, r'(?m)^- extendedWaitUntil:\n    visible:\n      id: a-email-error\n    timeout: 30000$')
        self.assertRegex(onboarding, r'(?m)^- extendedWaitUntil:\n    visible:\n      id: a-ready-plan\n    timeout: 30000$')

        session_only = (maestro_root / '07-body-session-only.yaml').read_text()
        self.assertEqual(session_only.count('- runFlow: helpers/body-setup.yaml'), 1)
        self.assertEqual(session_only.count('- runFlow: helpers/body-measurement.yaml'), 1)
        self.assertEqual(session_only.count('- runFlow: helpers/body-enter-measure.yaml'), 3)
        self.assertEqual(session_only.count('- runFlow: helpers/body-measurement-quick.yaml'), 2)
        self.assertEqual(session_only.count('id: "body-added-.+"'), 3)

        enter_measure = (maestro_root / 'helpers/body-enter-measure.yaml').read_text()
        body_copy = (REPO / 'apps/form/src/body/copy.ts').read_text()
        self.assertIn("skip: 'Skip'", body_copy)
        self.assertIn("skip: 'Skip for now'", body_copy)
        self.assertIn(
            '- assertVisible:\n    id: body-check-one_person\n    text: "checkbox, unchecked"\n'
            '    above:\n      id: body-protocol-enter\n'
            '- assertVisible:\n    id: a-footer-secondary\n    text: "Skip"\n'
            '- tapOn:\n    id: body-check-one_person\n    text: "checkbox, unchecked"\n'
            '    above:\n      id: body-protocol-enter\n'
            '- assertVisible:\n    id: body-check-one_person\n    text: "checkbox, checked"\n'
            '    above:\n      id: body-protocol-enter\n'
            '- tapOn:\n    id: body-protocol-enter\n',
            enter_measure,
        )
        self.assertIn(
            '- extendedWaitUntil:\n    visible:\n      id: body-measure\n    timeout: 30000\n'
            '- assertVisible:\n    id: a-footer-secondary\n    text: "Skip for now"',
            enter_measure,
        )

        quick = (maestro_root / 'helpers/body-measurement-quick.yaml').read_text()
        self.assertNotIn('body-tool-tape', quick)
        self.assertIn("tapOn: 'Who measured\\?'", quick)
        self.assertIn('notVisible: "Delete"', quick)
        self.assertIn('id: body-measure-commit', quick)
        self.assertIn("text: 'Standing height, .*, 170\\.0 cm'", quick)


class StartupOptimizationTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix='ios-e2e-startup-', dir=Path(__file__).parent)
        self.addCleanup(workspace.cleanup)
        self.root = Path(workspace.name)

    def test_host_settle_never_probes_after_sleep_reaches_deadline(self):
        now = 0.0

        def clock():
            return now

        def sleep(seconds):
            nonlocal now
            now += seconds + 0.1

        def probe(*, device, timeout):
            nonlocal now
            if not now:
                now += 0.1
                return 100.0
            self.assertLess(now, e2e.HOST_SETTLE_SECONDS)
            self.assertLessEqual(timeout, e2e.HOST_SETTLE_SECONDS - now)
            now += timeout
            return None

        with patch.object(e2e, '_default_host_probe', side_effect=probe) as command:
            result = e2e.settle_host(sleep=sleep, clock=clock, device='owned-device')
        self.assertFalse(result['settled'])
        self.assertEqual(command.call_count, len(result['samples']))
        self.assertEqual(result['probe_samples'], [100.0] + [None] * (command.call_count - 1))
        self.assertEqual(result['probe_ms'], 100.0)
        self.assertLessEqual(result['seconds'], 30.1)

    def test_host_settle_rejects_fast_probe_finishing_after_deadline(self):
        now = 0.0

        def sleep(seconds):
            nonlocal now
            now = e2e.HOST_SETTLE_SECONDS - 0.05

        def probe():
            nonlocal now
            now += 0.1
            return 100.0

        result = e2e.settle_host(sleep=sleep, clock=lambda: now, probe=probe)
        self.assertFalse(result['settled'])
        self.assertEqual(result['probe_samples'], [100.0, 100.0])
        self.assertGreater(now, e2e.HOST_SETTLE_SECONDS)

    def test_zip_members_all_checked_before_extraction(self):
        symlink = zipfile.ZipInfo('maestro/link')
        symlink.create_system = 3
        symlink.external_attr = 0o120777 << 16
        for index, (bad_member, message) in enumerate((
                ('maestro/../bin/other', 'unsafe'), ('/absolute', 'unsafe'), (symlink, 'symlink'))):
            with self.subTest(member=bad_member):
                scratch = self.root / str(index)
                scratch.mkdir()

                def download(url, path):
                    with zipfile.ZipFile(path, 'w') as archive:
                        archive.writestr('maestro/bin/maestro', '#!/bin/sh\n')
                        archive.writestr(bad_member, 'malformed')

                with patch.object(e2e, 'sha256', return_value=e2e.MAESTRO_SHA256), \
                     patch.object(zipfile.ZipFile, 'extractall') as extract:
                    with self.assertRaisesRegex(ValueError, message):
                        e2e.install_maestro(scratch, download)
                extract.assert_not_called()
                self.assertFalse((scratch / 'maestro-cli').exists())

    def test_version_processes_are_both_started_before_waiting(self):
        children = e2e.Children(self.root, {}, self.root)
        java_command = ['java', '-version']
        maestro_command = ['/owned/maestro', '--version']
        java, maestro = object(), object()
        launched = []

        def start(name, command):
            launched.append((name, command))
            return {'java-version': java, 'maestro-version': maestro}[name]

        def finish(name, process, started, timeout):
            self.assertEqual(launched, [('java-version', java_command), ('maestro-version', maestro_command)])
            self.assertGreater(timeout, 0)
            self.assertLessEqual(timeout, 120)
            self.assertGreater(timeout, 60)
            return {java: 'openjdk version "17.0.1"', maestro: '2.11.0\n'}[process]

        with patch.object(children, 'start', side_effect=start), \
             patch.object(children, 'finish_command', side_effect=finish):
            self.assertEqual(children.versions(Path('/owned/maestro')), ('openjdk version "17.0.1"', '2.11.0\n'))

    def test_tuned_scrolls_keep_keyboard_centering(self):
        root = REPO / 'apps/form/e2e/maestro'
        for path in ('helpers/body-measurement-quick.yaml', '06-settings.yaml',
                     '07-body-session-only.yaml', '03-workout-log.yaml'):
            commands = re.split(r'(?m)^- ', (root / path).read_text())
            for command in commands:
                if command.startswith('scrollUntilVisible:'):
                    self.assertIn('    speed: 85\n', command, path)
                    if 'id: body-value-input' in command:
                        self.assertIn('    centerElement: true\n', command)


if __name__ == '__main__':
    unittest.main()
