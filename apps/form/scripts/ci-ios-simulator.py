#!/usr/bin/env python3
"""Build an exact Form revision on a disposable GitHub macOS runner."""

import argparse
from collections import deque
from contextlib import contextmanager
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import plistlib
import re
import shlex
import shutil
import signal
import struct
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import urllib.request


helper_spec = importlib.util.spec_from_file_location('ios_e2e', Path(__file__).with_name('ios_e2e.py'))
e2e = importlib.util.module_from_spec(helper_spec)
helper_spec.loader.exec_module(e2e)
CANCELLED = False


TEMPLATE_URL = 'https://registry.npmjs.org/expo-template-bare-minimum/-/expo-template-bare-minimum-57.0.26.tgz'
TEMPLATE_SHA256 = '6b19d4235ab57c66fac699de7a2c57fe0ea277bf8a355ed45b2a37258bd93366'


@contextmanager
def owned_scratch(parent, manifest, name=None):
    # A fixed name keeps compiler cache keys path-stable; creation still proves ownership.
    if name is None:
        path = Path(tempfile.mkdtemp(prefix='form-ios-', dir=parent))
    else:
        path = Path(parent) / name
        path.mkdir(mode=0o700)
    manifest['scratch_root'] = str(path)
    try:
        yield path
    finally:
        original_error = sys.exc_info()[0] is not None
        if CANCELLED:
            for sig in e2e.SIGNALS:
                signal.signal(sig, signal.SIG_IGN)
        try:
            shutil.rmtree(path)
        except OSError as exc:
            manifest.setdefault('cleanup_errors', []).append(str(exc))
            if not original_error:
                raise


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


_ACTIVE_PROCESSES = {}
_ACTIVE_PROCESSES_LOCK = threading.Lock()


def terminate_thread_process(thread_id):
    """Best-effort termination of the subprocess group owned by a worker thread."""
    with _ACTIVE_PROCESSES_LOCK:
        process = _ACTIVE_PROCESSES.get(thread_id)
    if process is None or process.poll() is not None:
        return
    try:
        os.killpg(process.pid, signal.SIGTERM)
    except (OSError, ProcessLookupError):
        return
    try:
        process.wait(timeout=1 if CANCELLED else 5)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except (OSError, ProcessLookupError):
            pass


def run(command, *, cwd, env, log, timeout=None, check=True):
    """Retain output and terminate the exact child process group on interruption."""
    print('Running ' + str(command[0]) + ' (' + log.name + ')', flush=True)
    tid = threading.get_ident()
    with log.open('a') as stream:
        stream.write('$ ' + ' '.join(map(str, command)) + '\n')
        stream.flush()
        process = subprocess.Popen(command, cwd=cwd, env=env, stdout=stream,
                                   stderr=subprocess.STDOUT, start_new_session=True)
        with _ACTIVE_PROCESSES_LOCK:
            _ACTIVE_PROCESSES[tid] = process
        try:
            status = process.wait(timeout=timeout)
        except BaseException:
            if CANCELLED and threading.current_thread() is threading.main_thread():
                for sig in e2e.SIGNALS:
                    signal.signal(sig, signal.SIG_IGN)
            try:
                if process.poll() is None:
                    try:
                        os.killpg(process.pid, signal.SIGTERM)
                    except ProcessLookupError:
                        pass
                try:
                    process.wait(timeout=1 if CANCELLED else 10)
                except subprocess.TimeoutExpired:
                    try:
                        os.killpg(process.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                    process.wait(timeout=0.3 if CANCELLED else 2)
            except (OSError, subprocess.TimeoutExpired) as cleanup_error:
                stream.write('Child cleanup error: ' + str(cleanup_error) + '\n')
            raise
        finally:
            with _ACTIVE_PROCESSES_LOCK:
                if _ACTIVE_PROCESSES.get(tid) is process:
                    _ACTIVE_PROCESSES.pop(tid, None)
        if status and check:
            stream.flush()
            print_failure_log(log)
            raise subprocess.CalledProcessError(status, command)
        return status


def print_failure_log(log):
    """Keep bounded diagnostics available even when artifact upload fails."""
    tail = deque(maxlen=80)
    errors = []
    with log.open(errors='replace') as stream:
        for line in stream:
            bounded = line.rstrip()[:1000]
            tail.append(bounded)
            if len(errors) < 20 and re.search(r'error:|fatal error|BUILD FAILED|No space left|Unhandled JS Exception|Terminating app|RCTFatal|Library not loaded', line, re.IGNORECASE):
                errors.append(bounded)
    print('Failure diagnostics from ' + log.name + ':', flush=True)
    for line in errors + list(tail):
        print(line, flush=True)


def capture(command, *, cwd, env):
    return subprocess.check_output(command, cwd=cwd, env=env, text=True).strip()


def diagnostic(command, *, cwd, env, output, manifest, name, echo=True, timeout=30):
    """A bounded probe must not replace the launch failure being diagnosed."""
    log = output / (name + '.log')
    result = {}
    try:
        result['returncode'] = run(command, cwd=cwd, env=env, log=log,
                                   timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        result['error'] = str(exc)
    manifest.setdefault('launch_diagnostics', {})[name] = result
    if echo and log.exists():
        try:
            print_failure_log(log)
        except OSError as exc:
            result['log_error'] = str(exc)
    return result.get('returncode')


def matching_crash_report(text, bundle_id, pid):
    # Apple IPS reports contain a metadata object followed by the report object.
    header, end = json.JSONDecoder().raw_decode(text.lstrip())
    report = json.loads(text.lstrip()[end:])
    if header.get('bundleID') == bundle_id and report.get('pid') == int(pid):
        return report
    return None


def crash_summary(report):
    summary = {key: report.get(key) for key in ['pid', 'procPath', 'exception', 'termination', 'asi']}
    threads = report.get('threads', [])
    index = report.get('faultingThread')
    frames = threads[index].get('frames', []) if isinstance(index, int) and 0 <= index < len(threads) else []
    images = report.get('usedImages', [])
    summary['faulting_frames'] = []
    for frame in frames[:15]:
        item = {key: frame.get(key) for key in ['symbol', 'imageIndex', 'imageOffset']}
        index = frame.get('imageIndex')
        if isinstance(index, int) and 0 <= index < len(images):
            item['image'] = images[index].get('name') or images[index].get('path')
        summary['faulting_frames'].append(item)
    summary['lastExceptionBacktrace'] = report.get('lastExceptionBacktrace', [])[:15]
    return summary


def collect_crashes(directory, *, since, bundle_id, pid, output, manifest):
    """Read only fresh Form reports for this PID on the disposable CI host."""
    deadline = time.monotonic() + 10
    retained = []
    while True:
        for path in sorted(directory.glob('Form*.ips'))[:20]:
            try:
                if path.is_symlink() or path.stat().st_mtime < since:
                    continue
                with path.open('rb') as stream:
                    content = stream.read(4 * 1024 * 1024 + 1)
                if len(content) > 4 * 1024 * 1024:
                    continue
                report = matching_crash_report(content.decode('utf-8'), bundle_id, pid)
                if report is None:
                    continue
                (output / ('crash-' + path.name)).write_bytes(content)
                summary = output / ('crash-' + path.stem + '.json')
                fields = crash_summary(report)
                summary.write_text(json.dumps(fields, indent=2) + '\n')
                retained.append(path.name)
                for key, value in fields.items():
                    print('Form crash ' + key + ': ' + json.dumps(value)[:4000], flush=True)
            except (OSError, ValueError, TypeError, AttributeError, KeyError, IndexError):
                # A crash reporter may still be writing; retry within this deadline.
                continue
        if retained or time.monotonic() >= deadline:
            break
        time.sleep(1)
    manifest['matching_crash_reports'] = retained
    print('Matching Form crash reports: ' + json.dumps(retained), flush=True)


def app_process_evidence(text, *, returncode, device, pid, built):
    if returncode != 0:
        return {'state': 'unknown', 'reason': 'process query unavailable'}
    rows = [line.split(None, 3) for line in text.splitlines()
            if line.split() and line.split()[0] == pid]
    if len(rows) != 1 or len(rows[0]) != 4:
        return {'state': 'unknown', 'reason': 'matching PID row unavailable or malformed'}
    _, status, elapsed, executable = rows[0]
    marker = '/Devices/' + device + '/data/Containers/Bundle/Application/'
    if marker not in executable or not executable.endswith('/' + built.name + '/' + built.stem):
        return {'state': 'unknown', 'reason': 'PID executable identity mismatch'}
    if 'Z' in status or 'X' in status:
        return {'state': 'dead', 'reason': 'process is a zombie or exited'}
    try:
        days, clock = elapsed.split('-', 1) if '-' in elapsed else ('0', elapsed)
        fields = clock.split(':')
        if len(fields) not in (2, 3) or not all(x.isdigit() for x in [days, *fields]):
            raise ValueError('malformed elapsed time')
        hours, minutes, seconds = map(int, fields if len(fields) == 3 else ['0', *fields])
        if seconds >= 60 or (len(fields) == 3 and minutes >= 60):
            raise ValueError('malformed elapsed time')
        lifetime = int(days) * 86400 + hours * 3600 + minutes * 60 + seconds
    except ValueError:
        return {'state': 'unknown', 'reason': 'process lifetime unavailable'}
    if lifetime < 15:
        return {'state': 'unknown', 'reason': 'process lifetime below 15 seconds'}
    return {'state': 'alive', 'pid': pid, 'elapsed_seconds': lifetime,
            'executable': executable, 'status': status}


def launch_screenshot(*, device, cwd, env, output, manifest):
    # Fresh paths prevent a timed-out or partial capture from satisfying a later attempt.
    for attempt in range(2):
        path = output / ('launch-attempt-' + str(attempt + 1) + '.png')
        name = 'screenshot' if attempt == 0 else 'screenshot-retry'
        result = diagnostic(['xcrun', 'simctl', 'io', device, 'screenshot', str(path)],
                            cwd=cwd, env=env, output=output, manifest=manifest,
                            name=name, timeout=60)
        valid = False
        if result == 0 and path.is_file() and path.stat().st_size > 8:
            with path.open('rb') as stream:
                valid = stream.read(8) == b'\x89PNG\r\n\x1a\n'
        manifest.setdefault('screenshot_attempts', []).append(
            {'attempt': attempt + 1, 'returncode': result, 'valid_png': valid})
        if valid:
            screenshot = output / 'launch.png'
            path.replace(screenshot)
            manifest['screenshot_sha256'] = sha256(screenshot)
            return
        if attempt == 0:
            time.sleep(5)


def check_launch(*, device, bundle_id, pid, launch_epoch, built, cwd, env, output, manifest):
    launch_wall = time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(launch_epoch))
    probe = dict(cwd=cwd, env=env, output=output, manifest=manifest)
    launch_screenshot(device=device, **probe)
    diagnostic(['xcrun', 'simctl', 'get_app_container', device, bundle_id, 'app'],
               name='installed-container', **probe)
    processes_rc = diagnostic(['xcrun', 'simctl', 'spawn', device, 'launchctl', 'list'],
                              name='processes', echo=False, **probe)
    processes_path = output / 'processes.log'
    processes = processes_path.read_text() if processes_path.exists() else ''
    lines = processes.splitlines()
    manifest['launchctl_app_rows'] = [line[:1000] for line in lines if bundle_id in line][:20]
    manifest['launchctl_query_available'] = processes_rc == 0
    print('launchctl lines: ' + str(len(lines)) + '; app rows: ' +
          json.dumps(manifest['launchctl_app_rows']), flush=True)
    # A timed-out simctl query cannot establish process death; check the executable last.
    process_rc = diagnostic(['ps', '-ww', '-p', pid, '-o', 'pid=,stat=,etime=,comm='],
                            name='app-process', **probe)
    process_log = output / 'app-process.log'
    evidence = app_process_evidence(process_log.read_text() if process_log.exists() else '',
                                    returncode=process_rc, device=device, pid=pid, built=built)
    manifest['app_process'] = evidence
    if evidence['state'] != 'alive':
        diagnostic(['xcrun', 'simctl', 'spawn', device, 'log', 'show', '--info',
                    '--style', 'compact', '--start', launch_wall, '--predicate',
                    'process == "Form" OR ((process == "runningboardd" OR process == "SpringBoard") '
                    'AND eventMessage CONTAINS "' + bundle_id + '")'], name='app-startup', **probe)
        diagnostic(['codesign', '-dv', str(built)], name='app-signature', **probe)
        collect_crashes(Path.home() / 'Library/Logs/DiagnosticReports', since=launch_epoch,
                        bundle_id=bundle_id, pid=pid, output=output, manifest=manifest)
        raise RuntimeError('app process identity/survival unverified: ' + evidence['reason'])
    if 'screenshot_sha256' not in manifest:
        raise RuntimeError('launch screenshot capture failed; see diagnostics')


# Hosted macOS runners can take well over 20 seconds to shut down or delete a
# freshly booted simulator once a Release app has run in it. Bound each step
# generously, then require positive proof that the owned device is gone.
SIMULATOR_CLEANUP_TIMEOUTS = {'shutdown': 120, 'delete': 120}
SIMULATOR_REMOVAL_CONFIRM_SECONDS = 90


def simulator_listed(device):
    """Return whether simctl lists the device, or None when that is unknown."""
    try:
        result = subprocess.run(['xcrun', 'simctl', 'list', 'devices', '-j'], capture_output=True,
                                text=True, timeout=30)
        if result.returncode:
            return None
        groups = json.loads(result.stdout).get('devices', {})
        return any(entry.get('udid') == device for group in groups.values() for entry in group)
    except (OSError, subprocess.TimeoutExpired, ValueError, AttributeError, TypeError):
        return None


def cleanup_simulator(device, manifest, *, cancelled):
    """Shut down and delete the owned simulator, failing unless removal is proven.

    A slow CoreSimulator can finish an operation after the client times out, so a
    timeout is excused only when the device is then confirmed absent; command
    failures and an unconfirmed removal remain cleanup errors.
    """
    started = time.monotonic()
    errors, timeouts = [], []
    for operation in ['shutdown', 'delete']:
        try:
            result = subprocess.run(['xcrun', 'simctl', operation, device], capture_output=True, text=True,
                                    timeout=1 if cancelled else SIMULATOR_CLEANUP_TIMEOUTS[operation])
            if result.returncode:
                errors.append(operation + ': ' + result.stderr.strip())
        except subprocess.TimeoutExpired as exc:
            timeouts.append(operation + ': ' + str(exc))
        except OSError as exc:
            errors.append(operation + ': ' + str(exc))
    if cancelled:
        errors.extend(timeouts)
    else:
        deadline = time.monotonic() + SIMULATOR_REMOVAL_CONFIRM_SECONDS
        listed = simulator_listed(device)
        while listed is not False and time.monotonic() < deadline:
            time.sleep(5)
            listed = simulator_listed(device)
        manifest['simulator_removed'] = listed is False
        if listed is False:
            if timeouts:
                manifest['simulator_cleanup_timeouts'] = timeouts
        else:
            errors.extend(timeouts)
            errors.append('delete: ' + ('device still listed' if listed else 'removal could not be confirmed')
                          + ' after ' + str(SIMULATOR_REMOVAL_CONFIRM_SECONDS) + ' seconds')
    manifest['simulator_cleanup_seconds'] = round(time.monotonic() - started, 1)
    if errors:
        manifest.setdefault('cleanup_errors', []).extend(errors)


def enter_stage(manifest, name):
    """Record wall-clock seconds per stage without changing stage semantics."""
    now = time.monotonic()
    previous, started = manifest.get('stage'), manifest.pop('_stage_started', None)
    if started is not None and previous:
        timings = manifest.setdefault('stage_seconds', {})
        timings[previous] = round(timings.get(previous, 0) + now - started, 1)
    manifest['stage'] = name
    manifest['_stage_started'] = now


def probe(command):
    """Read-only host metric; Popen keeps it independent of patched subprocess.run."""
    try:
        with subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                              text=True) as process:
            try:
                out, _ = process.communicate(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.communicate()
                return None
            return out if process.returncode == 0 else None
    except OSError:
        return None


def memory_sample():
    """Bounded numeric memory/swap sample in MiB; missing probes yield absent keys."""
    sample = {}
    swap = probe(['sysctl', '-n', 'vm.swapusage'])
    if swap:
        for key, value, unit in re.findall(r'(total|used|free) = ([0-9.]+)([MG])', swap):
            sample['swap_' + key + '_mb'] = round(float(value) * (1024 if unit == 'G' else 1), 1)
    stats = probe(['vm_stat'])
    if stats:
        size = re.search(r'page size of (\d+) bytes', stats)
        page = int(size.group(1)) if size else 16384
        fields = {name.strip().lower(): int(value) for name, value in
                  re.findall(r'^([A-Za-z\- ]+?):\s+(\d+)\.?$', stats, re.MULTILINE)}
        for name, key in [('pages free', 'free_mb'), ('pages occupied by compressor', 'compressor_mb'),
                          ('pages wired down', 'wired_mb')]:
            if name in fields:
                sample[key] = round(fields[name] * page / 1048576, 1)
        for name in ('swapins', 'swapouts', 'pageouts'):
            if name in fields:
                sample[name] = fields[name]
    rss = probe(['ps', '-A', '-o', 'rss='])
    if rss:
        sample['process_rss_mb'] = round(sum(int(x) for x in rss.split() if x.isdigit()) / 1024, 1)
    return sample


class MemoryMonitor:
    """Sample host memory during one command; never affects its outcome."""

    def __init__(self, interval=5):
        self.interval, self.samples, self.stop = interval, [], threading.Event()
        self.thread = threading.Thread(target=self.loop, daemon=True)

    def loop(self):
        while True:
            try:
                self.samples.append(memory_sample())
            except Exception:  # Telemetry must not mask the build result.
                pass
            if len(self.samples) >= 2000 or self.stop.wait(self.interval):
                return

    def __enter__(self):
        self.started = time.monotonic()
        self.thread.start()
        return self

    def __exit__(self, *_):
        self.stop.set()
        self.thread.join(timeout=10)
        self.elapsed = round(time.monotonic() - self.started, 1)

    def summary(self):
        samples = [s for s in self.samples if s]
        result = {'samples': len(samples), 'interval_seconds': self.interval,
                  'elapsed_seconds': getattr(self, 'elapsed', None)}
        for key, pick in [('swap_used_mb', max), ('compressor_mb', max), ('wired_mb', max),
                          ('process_rss_mb', max), ('free_mb', min)]:
            values = [s[key] for s in samples if key in s]
            if values:
                result[('peak_' if pick is max else 'min_') + key] = pick(values)
        for key in ('swapins', 'swapouts', 'pageouts'):
            values = [s[key] for s in samples if key in s]
            if len(values) >= 2:
                result[key + '_delta'] = values[-1] - values[0]
        return result


def host_profile():
    profile = {}
    for key in ('hw.ncpu', 'hw.memsize'):
        value = (probe(['sysctl', '-n', key]) or '').strip()
        if value.isdigit():
            profile[key] = int(value)
    return profile


def directory_mb(path):
    total = 0
    for root, _, files in os.walk(path):
        for name in files:
            try:
                total += os.lstat(os.path.join(root, name)).st_size
            except OSError:
                pass
    return round(total / 1048576, 1)


def cached_template(cache, scratch, manifest):
    """Reuse only a byte-identical, hash-pinned template; always verify the used copy."""
    template = scratch / 'expo-template.tgz'
    stored = cache / 'expo-template' / Path(TEMPLATE_URL).name if cache else None
    if stored and stored.is_file() and not stored.is_symlink() and sha256(stored) == TEMPLATE_SHA256:
        shutil.copyfile(stored, template)
        manifest.setdefault('cache', {})['expo_template'] = 'hit'
    else:
        urllib.request.urlretrieve(TEMPLATE_URL, template)
        if stored:
            manifest.setdefault('cache', {})['expo_template'] = 'miss'
    if sha256(template) != TEMPLATE_SHA256:
        raise RuntimeError('Expo template integrity mismatch')
    if stored and manifest['cache']['expo_template'] == 'miss':
        stored.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(template, stored)
    return template


def write_step_summary(manifest):
    path = os.environ.get('GITHUB_STEP_SUMMARY')
    if not path:
        return
    fields = {key: manifest.get(key) for key in ('status', 'stage', 'xcodebuild_jobs', 'stage_seconds',
                                                 'build_telemetry', 'cache', 'host')}
    try:
        with open(path, 'a', encoding='utf-8') as summary:
            summary.write('### Simulator build timing and memory\n\n```json\n' +
                          json.dumps(fields, indent=2, sort_keys=True) + '\n```\n')
    except OSError:
        pass


def interrupted(signum, _frame):
    global CANCELLED
    CANCELLED = True
    raise SystemExit(128 + signum)


E2E_ENTITLEMENTS = {'application-identifier': 'com.jonessystems.form.private',
                    'keychain-access-groups': ['com.jonessystems.form.private']}

E2E_LINK_SCRIPT = r"""
const fs = require('fs');
const project = require('xcode').project(process.argv[1]);
project.parseSync();
const unquote = value => typeof value === 'string' ? value.replace(/^"|"$/g, '') : value;
const targets = Object.values(project.pbxNativeTargetSection()).filter(target =>
    target && unquote(target.name) === 'Form' &&
    unquote(target.productType) === 'com.apple.product-type.application');
if (targets.length !== 1) throw new Error('Expected exactly one Form app target');
const list = project.pbxXCConfigurationList()[targets[0].buildConfigurationList];
const configurations = project.pbxXCBuildConfigurationSection();
const release = list.buildConfigurations.map(ref => configurations[ref.value])
    .filter(config => unquote(config.name) === 'Release');
if (release.length !== 1) throw new Error('Expected exactly one Form Release configuration');
const settings = release[0].buildSettings;
const existing = settings.OTHER_LDFLAGS;
const flags = existing === undefined ? ['"$(inherited)"'] :
    (Array.isArray(existing) ? existing.slice() : [existing]);
settings.OTHER_LDFLAGS = flags.concat(JSON.parse(process.argv[2]).map(flag => JSON.stringify(flag)));
fs.writeFileSync(process.argv[1], project.writeSync());
"""


def prepare_e2e_entitlements(*, app, scratch, env, output, manifest):
    xml = scratch / 'e2e-simulator-entitlements.plist'
    der = scratch / 'e2e-simulator-entitlements.der'
    xml.write_bytes(plistlib.dumps(E2E_ENTITLEMENTS))
    xml_input = xml.read_bytes()
    if plistlib.loads(xml_input) != E2E_ENTITLEMENTS:
        raise RuntimeError('E2E XML encoder input mismatch')
    # Simulator entitlements belong in Mach-O sections, never the host signature.
    # Encoding/linking follows rules_apple 27c50237 (see BUILD.md).
    run(['/usr/bin/derq', 'query', '-f', 'xml', '-i', str(xml), '-o', str(der), '--raw'],
        cwd=app, env=env, log=output / 'simulator-entitlements-encode.log', timeout=30)
    if xml.read_bytes() != xml_input:
        raise RuntimeError('E2E XML encoder input changed')
    if not der.is_file() or not 0 < der.stat().st_size <= 65536:
        raise RuntimeError('missing, empty or oversized E2E DER encoder output')
    expected_der = der.read_bytes()
    for path in (xml, der):
        shutil.copyfile(path, output / ('simulator-entitlements-input' + path.suffix))
    flags = []
    for section, path in [('__entitlements', xml), ('__ents_der', der)]:
        for argument in ('-sectcreate', '__TEXT', section, str(path)):
            flags.extend(['-Xlinker', argument])
    run(['node', '-e', E2E_LINK_SCRIPT, str(app / 'ios/Form.xcodeproj/project.pbxproj'), json.dumps(flags)],
        cwd=app, env=env, log=output / 'simulator-entitlements-link.log', timeout=30)
    manifest['simulator_entitlements_link_flags'] = flags
    # Carry this invocation's encoder output through compilation, not an artifact path.
    return expected_der


def simulator_macho_evidence(executable):
    # Read only bounded arm64 load commands/sections; leave linker-signed bytes intact.
    with executable.open('rb') as stream:
        total = executable.stat().st_size
        def read(offset, size, limit=1024 * 1024):
            if offset < 0 or size <= 0 or size > limit or offset + size > total:
                raise RuntimeError('invalid Mach-O evidence range')
            stream.seek(offset)
            data = stream.read(size)
            if len(data) != size:
                raise RuntimeError('truncated Mach-O evidence')
            return data
        header = struct.unpack('<8I', read(0, 32))
        if header[:2] != (0xfeedfacf, 0x100000c) or header[3] != 2:
            raise RuntimeError('expected a thin arm64 Mach-O executable')
        count, length = header[4:6]
        if not 0 < count <= 4096:
            raise RuntimeError('invalid Mach-O command count')
        commands = read(32, length)
        cursor, ranges, signature_range = 0, {}, None
        for _ in range(count):
            if cursor + 8 > length:
                raise RuntimeError('truncated Mach-O command')
            kind, size = struct.unpack_from('<II', commands, cursor)
            if size < 8 or cursor + size > length:
                raise RuntimeError('invalid Mach-O command size')
            command = commands[cursor:cursor + size]
            if kind == 0x19:  # LC_SEGMENT_64
                if size < 72:
                    raise RuntimeError('truncated Mach-O segment')
                nsects = struct.unpack_from('<I', command, 64)[0]
                if 72 + nsects * 80 != size:
                    raise RuntimeError('invalid Mach-O section count')
                for index in range(nsects):
                    section = command[72 + index * 80:72 + (index + 1) * 80]
                    name, segment, _, section_size, offset = struct.unpack_from('<16s16sQQI', section)
                    name, segment = name.rstrip(b'\0'), segment.rstrip(b'\0')
                    if segment == b'__TEXT' and name in (b'__entitlements', b'__ents_der'):
                        if command[8:24].rstrip(b'\0') != segment or name in ranges:
                            raise RuntimeError('ambiguous Mach-O entitlement section')
                        ranges[name] = (offset, section_size)
            elif kind == 0x1d:  # LC_CODE_SIGNATURE
                if size != 16 or signature_range is not None:
                    raise RuntimeError('ambiguous Mach-O signature')
                signature_range = struct.unpack_from('<II', command, 8)
            cursor += size
        if cursor != length or set(ranges) != {b'__entitlements', b'__ents_der'} or signature_range is None:
            raise RuntimeError('missing or malformed simulator sections/signature')
        sections = {name.decode(): read(*position, limit=65536) for name, position in ranges.items()}
        signature = read(*signature_range, limit=16 * 1024 * 1024)
        if len(signature) < 12:
            raise RuntimeError('truncated code signature')
        magic, blob_length, blob_count = struct.unpack_from('>III', signature)
        if magic != 0xfade0cc0 or not 12 + 8 * blob_count <= blob_length <= len(signature) or blob_count > 64:
            raise RuntimeError('invalid code signature index')
        slots, flags = [], None
        for index in range(blob_count):
            slot, offset = struct.unpack_from('>II', signature, 12 + index * 8)
            if slot in slots or offset < 12 + 8 * blob_count or offset + 8 > blob_length:
                raise RuntimeError('invalid code signature slot')
            slots.append(slot)
            blob_magic, size = struct.unpack_from('>II', signature, offset)
            if size < 8 or offset + size > blob_length:
                raise RuntimeError('invalid code signature blob')
            if slot == 0:
                if blob_magic != 0xfade0c02 or size < 16:
                    raise RuntimeError('invalid CodeDirectory')
                flags = struct.unpack_from('>I', signature, offset + 12)[0]
        # No XML/DER entitlement slots; require CS_ADHOC | CS_LINKER_SIGNED.
        if 5 in slots or 7 in slots or flags is None or flags & 0x20002 != 0x20002:
            raise RuntimeError('expected linker ad-hoc signature without entitlement slots')
        return sections, slots, flags


def verify_e2e_simulator(built, *, expected_der, cwd, env, output, manifest):
    info = plistlib.loads((built / 'Info.plist').read_bytes())
    if (info.get('CFBundleIdentifier') != E2E_ENTITLEMENTS['application-identifier'] or
            info.get('CFBundleExecutable') != 'Form' or
            info.get('CFBundleSupportedPlatforms') != ['iPhoneSimulator']):
        raise RuntimeError('E2E verification requires the Form simulator app')
    manifest.update(signing='linker-ad-hoc-simulator-unverified', signing_verified=False)
    if not isinstance(expected_der, bytes) or not 0 < len(expected_der) <= 65536:
        raise RuntimeError('missing, empty or oversized expected E2E DER input')
    executable = built / 'Form'
    sections, slots, flags = simulator_macho_evidence(executable)
    xml = output / 'simulator-entitlements-embedded.plist'
    der = output / 'simulator-entitlements-embedded.der'
    xml.write_bytes(sections['__entitlements'])
    der.write_bytes(sections['__ents_der'])
    if plistlib.loads(xml.read_bytes()) != E2E_ENTITLEMENTS:
        raise RuntimeError('E2E XML entitlement readback mismatch')
    if sections['__ents_der'] != expected_der:
        raise RuntimeError('E2E DER section differs from this invocation encoder output')
    for source, name in [(executable, 'diagnostic-Form-executable.bin'),
                         (built / 'Info.plist', 'diagnostic-Form-Info.plist')]:
        destination = output / name
        shutil.copyfile(source, destination)
        manifest.setdefault('diagnostic_files_sha256', {})[name] = sha256(destination)
    # The linker signature seals executable bytes, without a bundle resource envelope.
    run(['codesign', '--verify', '--strict', '--ignore-resources', str(executable)],
        cwd=cwd, env=env, log=output / 'signing-verification.log', timeout=30)
    run(['codesign', '--display', '--verbose=4', str(executable)],
        cwd=cwd, env=env, log=output / 'signing-details.log', timeout=30)
    manifest.update(signing='linker-ad-hoc-simulator', signing_verified=True,
                    simulator_entitlements=E2E_ENTITLEMENTS, simulator_der_matches_input=True,
                    host_signature_slots=slots,
                    host_signature_flags=hex(flags))


SIMULATOR_RUNTIME = 'com.apple.CoreSimulator.SimRuntime.iOS-27-0'
SIMULATOR_DEVICE_TYPE = 'com.apple.CoreSimulator.SimDeviceType.iPhone-17'

# Non-essential Apple Intelligence, ML, Spotlight, Siri, media-analysis, iCloud,
# HomeKit, Watch, Fitness+, ScreenTime, Safari, Ads, Maps, Mail, GameCenter,
# Finance and Weather leaf daemons disabled during sequential simulator boot.
# Core UI, install, Keychain, XCTest and Form-module daemons remain enabled.
SLIM_SIMULATOR_DISABLED_JOBS = (
    'com.apple.intelligenceplatformd',
    'com.apple.intelligenceflowd',
    'com.apple.generativeexperiencesd',
    'com.apple.modelcatalogd',
    'com.apple.modelmanagerd',
    'com.apple.textunderstandingd',
    'com.apple.translationd',
    'com.apple.triald',
    'com.apple.searchd',
    'com.apple.spotlightknowledged.updater',
    'com.apple.hybridsearchd',
    'com.apple.fileindexerd',
    'com.apple.mediaanalysisd',
    'com.apple.photoanalysisd',
    'com.apple.assetsd',
    'com.apple.medialibraryd',
    'com.apple.biomed',
    'com.apple.biomesyncd',
    'com.apple.parsecd',
    'com.apple.parsec-fbf',
    'com.apple.suggestd',
    'com.apple.assistantd',
    'com.apple.assistant_cdmd',
    'com.apple.siri.context.service',
    'com.apple.siriactionsd',
    'com.apple.siriinferenced',
    'com.apple.siriknowledged',
    'com.apple.sirittsd',
    'com.apple.corespeechd',
    'com.apple.voicebankingd',
    'com.apple.cloudd',
    'com.apple.bird',
    'com.apple.cksharingmanagementd',
    'com.apple.syncdefaultsd',
    'com.apple.homed',
    'com.apple.homeeventsd',
    'com.apple.PosterBoard',
    'com.apple.chronod',
    'com.apple.nanoregistryd',
    'com.apple.nanoregistrylaunchd',
    'com.apple.nanoprefsyncd.2',
    'com.apple.nanotimekitcompaniond',
    'com.apple.wcd',
    'com.apple.fitnesscoachingd',
    'com.apple.fitnessintelligenced',
    'com.apple.fitcore',
    'com.apple.activityawardsd',
    'com.apple.sleepd',
    'com.apple.ScreenTimeAgent',
    'com.apple.ScreenTimeSettingsAgent',
    'com.apple.UsageTrackingAgent',
    'com.apple.FamilyControlsAgent',
    'com.apple.familycircled',
    'com.apple.ManagedSettingsAgent',
    'com.apple.SafariBookmarksSyncAgent',
    'com.apple.Safari.passwordbreachd',
    'com.apple.WebBookmarks.webbookmarksd',
    'com.apple.ap.adprivacyd',
    'com.apple.ap.promotedcontentd',
    'com.apple.Maps.mapssyncd',
    'com.apple.MapKit.SnapshotService',
    'com.apple.navd',
    'com.apple.geod',
    'com.apple.geoanalyticsd',
    'com.apple.routined',
    'com.apple.findmy.findmylocated',
    'com.apple.email.maild',
    'com.apple.icloudmailagent',
    'com.apple.calaccessd',
    'com.apple.contactsd',
    'com.apple.remindd',
    'com.apple.dataaccess.dataaccessd',
    'com.apple.peopled',
    'com.apple.avatarsd',
    'com.apple.gamed',
    'com.apple.GameController.gamecontrollerd',
    'com.apple.carkitd',
    'com.apple.tvremoted',
    'com.apple.weatherd',
    'com.apple.passd',
    'com.apple.financed',
    'com.apple.finhealthd',
    'com.apple.itunesstored',
    'com.apple.itunescloudd',
    'com.apple.appstored',
    'com.apple.amsaccountsd',
    'com.apple.amsengagementd',
    'com.apple.videosubscriptionsd',
)

CACHE_DIRS = ('npm', 'cocoapods', 'react-native', 'expo-template',
              'xcode-cas', 'expo-modules-jsi', 'metro-cache')
CACHE_METRIC_DIRS = ('npm', 'cocoapods', 'react-native',
                     'xcode-cas', 'expo-modules-jsi', 'metro-cache')
EXPO_MODULES_JSI_SLICE_ID = 'ios-arm64_x86_64-simulator'


def simulator_boot_command(device):
    return ['xcrun', 'simctl', 'boot', device,
            *('--disabledJob=' + label for label in SLIM_SIMULATOR_DISABLED_JOBS)]


def react_native_cache_dir():
    return Path.home() / 'Library/Caches/ReactNative'


def _copy_file_atomic(src, dst):
    tmp = dst.parent / ('.' + dst.name + '.tmp.' + str(os.getpid()))
    try:
        shutil.copy2(src, tmp)
        os.replace(tmp, dst)
    except BaseException:
        try:
            tmp.unlink()
        except OSError:
            pass
        raise


def sync_react_native_tarballs(source_dir, dest_dir):
    """Copy regular non-symlink .tar.gz/.sha1 Maven tarballs without replacing symlinks."""
    if source_dir.is_symlink() or not source_dir.is_dir():
        return 0
    if dest_dir.is_symlink():
        return 0
    dest_dir.mkdir(parents=True, exist_ok=True)
    if dest_dir.is_symlink() or not dest_dir.is_dir():
        return 0
    copied = 0
    for entry in sorted(source_dir.iterdir()):
        if entry.is_symlink() or not entry.is_file():
            continue
        if not entry.name.endswith(('.tar.gz', '.sha1')):
            continue
        target = dest_dir / entry.name
        if target.is_symlink() or target.is_dir():
            continue
        src_stat = entry.stat()
        if target.is_file():
            dst_stat = target.stat()
            if dst_stat.st_size == src_stat.st_size and dst_stat.st_mtime_ns == src_stat.st_mtime_ns:
                continue
        _copy_file_atomic(entry, target)
        copied += 1
    return copied


def copy_regular_tree(source_dir, dest_dir):
    """Copy regular non-symlink files from source_dir into dest_dir safely."""
    if source_dir.is_symlink() or not source_dir.is_dir():
        return 0
    if dest_dir.is_symlink():
        return 0
    dest_dir.mkdir(parents=True, exist_ok=True)
    if dest_dir.is_symlink() or not dest_dir.is_dir():
        return 0
    copied = 0
    for root, dirs, files in os.walk(source_dir, followlinks=False):
        rel = Path(root).relative_to(source_dir)
        dst_root = dest_dir / rel
        if dst_root.is_symlink():
            dirs[:] = []
            continue
        dst_root.mkdir(parents=True, exist_ok=True)
        dirs[:] = [name for name in sorted(dirs) if not (Path(root) / name).is_symlink()]
        for name in sorted(files):
            src = Path(root) / name
            if src.is_symlink() or not src.is_file():
                continue
            dst = dst_root / name
            if dst.is_symlink() or dst.is_dir():
                continue
            src_stat = src.stat()
            if dst.is_file():
                dst_stat = dst.stat()
                if dst_stat.st_size == src_stat.st_size and dst_stat.st_mtime_ns == src_stat.st_mtime_ns:
                    continue
            _copy_file_atomic(src, dst)
            copied += 1
    return copied


def replace_regular_tree(source_dir, dest_dir):
    """Replace dest_dir atomically with a regular-file copy of source_dir."""
    if source_dir.is_symlink() or not source_dir.is_dir():
        return False
    if dest_dir.is_symlink() or dest_dir.parent.is_symlink():
        return False
    dest_dir.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix='.' + dest_dir.name + '.new-', dir=dest_dir.parent))
    backup = None
    try:
        copy_regular_tree(source_dir, staging)
        if dest_dir.exists():
            backup = dest_dir.parent / ('.' + dest_dir.name + '.old-' + str(os.getpid()))
            if backup.exists():
                shutil.rmtree(backup)
            os.replace(dest_dir, backup)
        os.replace(staging, dest_dir)
        if backup is not None and backup.exists():
            shutil.rmtree(backup)
        return True
    except BaseException:
        if staging.exists():
            shutil.rmtree(staging, ignore_errors=True)
        if backup is not None and backup.exists() and not dest_dir.exists():
            try:
                os.replace(backup, dest_dir)
            except OSError:
                pass
        raise


def patch_expo_modules_jsi_script(app, *, jobs):
    """Keep ExpoModulesJSI's nested xcodebuild arm64-only, dwarf, and job-bounded."""
    script = app / 'node_modules/expo-modules-jsi/apple/scripts/build-xcframework.sh'
    if script.is_symlink() or not script.is_file():
        return False
    text = script.read_text(encoding='utf-8')
    target = '    DEBUG_INFORMATION_FORMAT=dwarf-with-dsym \\\n'
    if text.count(target) != 1:
        return False
    nested_jobs = min(max(int(jobs), 1), 2)
    replacement = (
        f'    -jobs {nested_jobs} \\\n'
        '    ARCHS=arm64 \\\n'
        '    ONLY_ACTIVE_ARCH=YES \\\n'
        '    DEBUG_INFORMATION_FORMAT=dwarf \\\n'
    )
    mode = script.stat().st_mode & 0o777
    script.write_text(text.replace(target, replacement, 1), encoding='utf-8')
    os.chmod(script, mode)
    return True


def compute_expo_modules_jsi_hash(*, app, env, output):
    """Compute the exact SHA-256 .build-hash used by ExpoModulesJSI build-xcframework.sh."""
    package_dir = app / 'node_modules/expo-modules-jsi/apple'
    pods_root = app / 'ios/Pods'
    rn_root = app / 'node_modules/react-native'
    if not (package_dir.is_dir() and pods_root.is_dir() and (package_dir / 'Package.swift').is_file()):
        return None
    package_dir = package_dir.resolve()
    pods_root = pods_root.resolve()
    rn_root = rn_root.resolve()
    gen_script = package_dir / 'scripts/generate-modulemap.sh'
    if gen_script.is_file() and not gen_script.is_symlink():
        gen_env = env.copy()
        gen_env['PODS_ROOT'] = str(pods_root)
        gen_env['RN_ROOT'] = str(rn_root)
        try:
            run([str(gen_script)], cwd=app, env=gen_env,
                log=output / 'expo-modules-jsi-modulemap.log', timeout=30)
        except (OSError, subprocess.SubprocessError):
            return None
    source_dirs = [
        package_dir / 'Sources/ExpoModulesJSI',
        package_dir / 'Sources/ExpoModulesJSI-Cxx',
        package_dir / 'APINotes',
    ]
    source_files = [
        package_dir / 'Package.swift',
        package_dir / 'scripts/build-xcframework.sh',
        package_dir / 'scripts/create-stub-xcframework.sh',
        package_dir / 'scripts/xcframework-helpers.sh',
        pods_root / 'Headers/Public/React-jsi/jsi/jsi.h',
        pods_root / 'Headers/Public/React-jsi/jsi/jsi-inl.h',
        pods_root / 'Local Podspecs/React-Core.podspec.json',
        package_dir / '.generated/module.modulemap',
    ]
    all_files = []
    for directory in source_dirs:
        if directory.is_dir() and not directory.is_symlink():
            for root, dirs, files in os.walk(directory, followlinks=False):
                dirs[:] = [name for name in dirs if not (Path(root) / name).is_symlink()]
                for name in files:
                    candidate = Path(root) / name
                    if not candidate.is_symlink() and candidate.is_file():
                        all_files.append(str(candidate))
    for candidate in source_files:
        if candidate.is_file():
            all_files.append(str(candidate))
    all_files.sort(key=os.fsencode)
    try:
        toolchain = capture(['xcrun', 'swiftc', '--version'], cwd=app, env=env).rstrip('\n')
    except (OSError, subprocess.SubprocessError):
        toolchain = ''
    digest = hashlib.sha256()
    digest.update(os.fsencode(f'PODS_ROOT={pods_root}\n'))
    digest.update(os.fsencode(f'RN_ROOT={rn_root}\n'))
    digest.update(os.fsencode(f'TOOLCHAIN_VERSION={toolchain}\n'))
    for file_path in all_files:
        digest.update(os.fsencode(file_path) + b'\n')
        digest.update(Path(file_path).read_bytes())
    return digest.hexdigest()


def restore_expo_modules_jsi_cache(*, app, cache, env, output, manifest):
    """Restore prebuilt ExpoModulesJSI simulator slice only on exact .build-hash match."""
    expected_hash = compute_expo_modules_jsi_hash(app=app, env=env, output=output)
    cached_slice = cache / 'expo-modules-jsi' / EXPO_MODULES_JSI_SLICE_ID
    cached_hash_file = cached_slice / '.build-hash'
    cached_binary = cached_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI'
    if (expected_hash and re.fullmatch('[0-9a-f]{64}', expected_hash) and
            not cached_slice.is_symlink() and cached_slice.is_dir() and
            not cached_hash_file.is_symlink() and cached_hash_file.is_file() and
            not cached_binary.is_symlink() and cached_binary.is_file() and
            cached_hash_file.read_text(encoding='utf-8').strip() == expected_hash):
        target_slice = (app / 'node_modules/expo-modules-jsi/apple/Products/ExpoModulesJSI.xcframework'
                        / EXPO_MODULES_JSI_SLICE_ID)
        replace_regular_tree(cached_slice, target_slice)
        manifest.setdefault('cache', {})['expo_modules_jsi_cache'] = 'hit'
        return True
    manifest.setdefault('cache', {})['expo_modules_jsi_cache'] = 'miss'
    return False


def save_expo_modules_jsi_cache(*, app, cache):
    """Persist built ExpoModulesJSI simulator slice with its SHA-256 .build-hash."""
    built_slice = (app / 'node_modules/expo-modules-jsi/apple/Products/ExpoModulesJSI.xcframework'
                   / EXPO_MODULES_JSI_SLICE_ID)
    built_hash_file = built_slice / '.build-hash'
    built_binary = built_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI'
    if (built_slice.is_symlink() or not built_slice.is_dir() or
            built_hash_file.is_symlink() or not built_hash_file.is_file() or
            built_binary.is_symlink() or not built_binary.is_file()):
        return False
    built_hash = built_hash_file.read_text(encoding='utf-8').strip()
    if not re.fullmatch('[0-9a-f]{64}', built_hash):
        return False
    cached_slice = cache / 'expo-modules-jsi' / EXPO_MODULES_JSI_SLICE_ID
    cached_hash_file = cached_slice / '.build-hash'
    if (cached_hash_file.is_file() and not cached_hash_file.is_symlink() and
            cached_hash_file.read_text(encoding='utf-8').strip() == built_hash):
        return False
    return replace_regular_tree(built_slice, cached_slice)


def metro_cache_allowed(*, cache, mode, manifest, env):
    """Allow warm Metro transform cache only in default launch mode with no custom EXPO_PUBLIC_*."""
    if not cache or mode != 'launch' or manifest.get('api_url') != 'http://127.0.0.1:9':
        return False
    expo_public = {key: value for key, value in env.items() if key.startswith('EXPO_PUBLIC_')}
    return expo_public == {'EXPO_PUBLIC_FORM_API_URL': 'http://127.0.0.1:9'}


def write_node_metro_shim(*, scratch, real_node):
    """Wrap Node so only Expo export:embed reuses scratch/metro-cache without --reset-cache."""
    shim_dir = scratch / 'bin'
    shim_dir.mkdir(parents=True, exist_ok=True)
    shim = shim_dir / 'node-metro-shim'
    shim.write_text(
        '#!/usr/bin/env bash\n'
        'set -euo pipefail\n'
        f'real_node={shlex.quote(str(real_node))}\n'
        'is_export_embed=0\n'
        'for arg in "$@"; do\n'
        '  if [[ "$arg" == "export:embed" ]]; then\n'
        '    is_export_embed=1\n'
        '    break\n'
        '  fi\n'
        'done\n'
        'if [[ "$is_export_embed" == "1" ]]; then\n'
        f'  export TMPDIR={shlex.quote(str(scratch))}\n'
        '  args=()\n'
        '  for arg in "$@"; do\n'
        '    if [[ "$arg" != "--reset-cache" ]]; then\n'
        '      args+=("$arg")\n'
        '    fi\n'
        '  done\n'
        '  exec "$real_node" ${args[@]+"${args[@]}"}\n'
        'fi\n'
        'exec "$real_node" "$@"\n',
        encoding='utf-8',
    )
    os.chmod(shim, 0o700)
    return shim


def build(args):
    mode = getattr(args, 'mode', 'launch')
    jobs = int(getattr(args, 'jobs', 1) or 1)
    cache = getattr(args, 'cache_root', None)
    cache = Path(cache).resolve() if cache else None
    source = Path(args.source).resolve()
    output = Path(args.output).resolve()
    output.mkdir(parents=True, exist_ok=False)
    manifest = {'schema': 'form-ios-simulator/v1', 'source_sha': args.sha,
                'status': 'failed', 'stage': 'identity', 'configuration': 'Release',
                'scheme': 'Form', 'architecture': 'arm64', 'signing': 'disabled',
                'api_url': 'http://127.0.0.1:9', 'authenticated_acceptance': False,
                'mode': mode, 'xcodebuild_jobs': jobs,
                'run_id': os.environ.get('GITHUB_RUN_ID'),
                'run_attempt': os.environ.get('GITHUB_RUN_ATTEMPT'),
                'runner_image': os.environ.get('ImageOS'),
                'runner_image_version': os.environ.get('ImageVersion'),
                'workflow_sha': os.environ.get('GITHUB_SHA')}
    env = os.environ.copy()
    device = None
    enter_stage(manifest, 'identity')
    try:
        if not 1 <= jobs <= 4:
            raise ValueError('xcodebuild jobs must be between 1 and 4')
        if not re.fullmatch('[0-9a-f]{40}', args.sha):
            raise ValueError('source SHA must be full lowercase hexadecimal')
        if capture(['git', 'rev-parse', 'HEAD'], cwd=source, env=env) != args.sha:
            raise ValueError('checkout does not match requested SHA')
        if capture(['git', 'status', '--porcelain'], cwd=source, env=env):
            raise ValueError('source checkout must be clean')
        if sys.platform != 'darwin' or capture(['uname', '-m'], cwd=source, env=env) != 'arm64':
            raise RuntimeError('requires an arm64 macOS runner')
        if mode == 'e2e':
            contract = e2e.load_contract(source / 'apps/form/e2e/journeys.json')
            manifest.update(api_url=contract['api_origin'],
                            acceptance_scope=f"synthetic local API and {len(contract['flows'])} installed-app journeys; no private corpus or external providers")
        manifest['xcode'] = capture(['xcodebuild', '-version'], cwd=source, env=env)
        if manifest['xcode'] != 'Xcode 27.0\nBuild version 27A266a':
            raise RuntimeError('unexpected Xcode toolchain; requalify the image')
        manifest['sdk'] = capture(['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-version'], cwd=source, env=env)
        manifest['node'] = capture(['node', '--version'], cwd=source, env=env)
        manifest['cocoapods'] = capture(['pod', '--version'], cwd=source, env=env)
        manifest['package_lock_sha256'] = sha256(source / 'apps/form/package-lock.json')
        manifest['host'] = host_profile()
        if cache:
            # Integrity-checked download caches and content-addressed build caches only:
            # npm verifies lockfile integrity, CocoaPods verifies spec checksums,
            # React Native verifies Maven SHA-1, the template is hash-pinned, and
            # ExpoModulesJSI verifies its full source/toolchain SHA-256 .build-hash.
            for name in CACHE_DIRS:
                (cache / name).mkdir(parents=True, exist_ok=True)
            manifest['cache'] = {name.replace('-', '_') + '_restored_mb': directory_mb(cache / name)
                                 for name in CACHE_METRIC_DIRS}
        scratch_name = 'form-ios-build' if cache else None
        with owned_scratch(Path(args.scratch_parent).resolve(), manifest, scratch_name) as scratch:
            env.update(TMPDIR=str(scratch), TMP=str(scratch), TEMP=str(scratch),
                       npm_config_cache=str((cache or scratch) / ('npm' if cache else 'npm-cache')),
                       CP_HOME_DIR=str(scratch / 'cocoapods-home'),
                       CP_CACHE_DIR=str(cache / 'cocoapods' if cache else scratch / 'cocoapods-cache'),
                       COCOAPODS_DISABLE_STATS='true',
                       EXPO_NO_DOTENV='1', EXPO_NO_TELEMETRY='1', CI='1',
                       EXPO_PUBLIC_FORM_API_URL=manifest['api_url'])
            archive = scratch / 'source.tar'
            subprocess.run(['git', 'archive', '--format=tar', '-o', str(archive), args.sha],
                           cwd=source, check=True)
            tree = scratch / 'source'
            tree.mkdir()
            with tarfile.open(archive) as package:
                package.extractall(tree, filter='data')
            app = tree / 'apps/form'
            npm_ci = ['npm', 'ci', '--no-audit', '--no-fund', *(['--prefer-offline'] if cache else [])]
            if mode == 'e2e':
                manifest['api_package_lock_sha256'] = sha256(tree / 'services/api/package-lock.json')
                enter_stage(manifest, 'install')
                api_error = []

                def install_api():
                    try:
                        run(npm_ci, cwd=tree / 'services/api', env=env.copy(), log=output / 'api-install.log')
                    except BaseException as exc:
                        api_error.append(exc)

                api_thread = threading.Thread(target=install_api, name='api-install', daemon=True)
                api_thread.start()
                try:
                    run(npm_ci, cwd=app, env=env, log=output / 'install.log')
                except BaseException:
                    if api_thread.is_alive():
                        terminate_thread_process(api_thread.ident)
                    api_thread.join(timeout=15)
                    raise
                api_thread.join()
                if api_error:
                    raise api_error[0]
            else:
                enter_stage(manifest, 'install')
                run(npm_ci, cwd=app, env=env, log=output / 'install.log')
            autolinking = capture(['node', 'node_modules/expo-modules-autolinking/bin/expo-modules-autolinking.js',
                                   'resolve', '--platform', 'apple'], cwd=app, env=env)
            (output / 'autolinking.json').write_text(autolinking + '\n')
            for name in ['FormSpeech', 'FormStoreKit', 'FormHealth', 'FormPhotoCapture', 'FormVoice']:
                if name not in autolinking:
                    raise RuntimeError('missing local native module in autolinking: ' + name)
            enter_stage(manifest, 'prebuild')
            template = cached_template(cache, scratch, manifest)
            manifest['template_sha256'] = TEMPLATE_SHA256
            run(['node', 'node_modules/expo/bin/cli', 'prebuild', '--platform', 'ios', '--no-install',
                 '--template', str(template), '--skip-dependency-update', 'expo,react,react-native'],
                cwd=app, env=env, log=output / 'prebuild.log')
            if sha256(app / 'package-lock.json') != manifest['package_lock_sha256']:
                raise RuntimeError('prebuild changed the locked dependencies')
            (output / 'generated-package.json').write_text((app / 'package.json').read_text())
            enter_stage(manifest, 'pods')
            if cache:
                rn_cache = react_native_cache_dir()
                manifest['cache']['react_native_tarballs_restored'] = sync_react_native_tarballs(
                    cache / 'react-native', rn_cache)
            run(['pod', 'install'], cwd=app / 'ios', env=env, log=output / 'pods.log')
            if cache:
                manifest['cache']['react_native_tarballs_saved'] = sync_react_native_tarballs(
                    rn_cache, cache / 'react-native')
            manifest['expo_modules_jsi_patched'] = patch_expo_modules_jsi_script(app, jobs=jobs)
            if cache:
                restore_expo_modules_jsi_cache(app=app, cache=cache, env=env, output=output, manifest=manifest)
            real_node = shutil.which('node')
            use_metro_cache = metro_cache_allowed(cache=cache, mode=mode, manifest=manifest, env=env) and bool(real_node)
            if use_metro_cache:
                restored_metro = copy_regular_tree(cache / 'metro-cache', scratch / 'metro-cache')
                manifest['cache']['metro_cache'] = 'warm' if restored_metro else 'cold'
                manifest['cache']['metro_cache_restored_files'] = restored_metro
                node_binary = str(write_node_metro_shim(scratch=scratch, real_node=real_node))
            else:
                if cache:
                    manifest['cache']['metro_cache'] = 'disabled'
                node_binary = real_node
            (app / 'ios/.xcode.env.local').write_text('export NODE_BINARY=' + json.dumps(node_binary) + '\n')
            manifest['pod_lock_sha256'] = sha256(app / 'ios/Podfile.lock')
            if mode == 'e2e':
                enter_stage(manifest, 'simulator-entitlements')
                expected_der = prepare_e2e_entitlements(app=app, scratch=scratch, env=env, output=output, manifest=manifest)
            enter_stage(manifest, 'build')
            derived = scratch / 'DerivedData'
            # Products are always rebuilt in this run's DerivedData. Only the
            # content-addressed compiler cache is shared, and a miss compiles cold.
            caching = [
                'COMPILATION_CACHE_ENABLE_CACHING=YES',
                'COMPILATION_CACHE_CAS_PATH=' + str(cache / 'xcode-cas'),
                'COMPILATION_CACHE_ENABLE_DIAGNOSTIC_REMARKS=YES',
                'SWIFT_ENABLE_COMPILE_CACHE=YES',
                'CLANG_ENABLE_COMPILE_CACHE=YES',
                'SWIFT_ENABLE_EXPLICIT_MODULES=YES',
                'SWIFT_COMPILATION_MODE=wholemodule',
            ] if cache else []
            manifest['compilation_cache'] = bool(caching)
            telemetry = MemoryMonitor()
            build_log = output / 'xcodebuild.log'
            try:
                with telemetry:
                    run(['xcodebuild', '-workspace', str(app / 'ios/Form.xcworkspace'),
                         '-scheme', 'Form', '-configuration', 'Release', '-sdk', 'iphonesimulator',
                         '-destination', 'generic/platform=iOS Simulator', '-derivedDataPath', str(derived),
                         '-jobs', str(jobs), '-showBuildTimingSummary',
                         'ARCHS=arm64', 'ONLY_ACTIVE_ARCH=YES',
                         'CODE_SIGNING_ALLOWED=NO', 'CODE_SIGNING_REQUIRED=NO', 'CODE_SIGN_IDENTITY=',
                         'DEBUG_INFORMATION_FORMAT=dwarf', 'DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT=NO',
                         'COMPILER_INDEX_STORE_ENABLE=NO',
                         *caching, 'build'],
                        cwd=app, env=env, log=build_log)
                telemetry_result = {'returncode': 0}
            except subprocess.CalledProcessError as exc:
                telemetry_result = {'returncode': exc.returncode}
                raise
            except BaseException as exc:
                telemetry_result = {'error': type(exc).__name__}
                raise
            finally:
                result = {**telemetry.summary(), **telemetry_result, 'jobs': jobs}
                try:
                    text = build_log.read_text(errors='replace') if build_log.exists() else ''
                    result['cache_hit_remarks'] = len(re.findall(r'cache hit', text, re.IGNORECASE))
                    result['cache_miss_remarks'] = len(re.findall(r'cache miss', text, re.IGNORECASE))
                    result['memory_kill_signals'] = len(re.findall(r'Killed: 9|signal 9|out of memory|No space left', text, re.IGNORECASE))
                except OSError:
                    pass
                manifest['build_telemetry'] = result
                (output / 'xcodebuild-telemetry.json').write_text(
                    json.dumps({'summary': result, 'samples': telemetry.samples[:2000]}, indent=1) + '\n')
                print('xcodebuild telemetry: ' + json.dumps(result, sort_keys=True), flush=True)
            if cache:
                save_expo_modules_jsi_cache(app=app, cache=cache)
            if use_metro_cache:
                manifest['cache']['metro_cache_saved_files'] = copy_regular_tree(
                    scratch / 'metro-cache', cache / 'metro-cache')
            built = derived / 'Build/Products/Release-iphonesimulator/Form.app'
            bundle = built / 'main.jsbundle'
            if not bundle.is_file() or not bundle.stat().st_size:
                raise RuntimeError('Release app is missing its embedded JS bundle')
            if mode == 'e2e':
                enter_stage(manifest, 'signing')
                verify_e2e_simulator(built, expected_der=expected_der, cwd=app, env=env,
                                   output=output, manifest=manifest)
            manifest['embedded_js_sha256'] = sha256(bundle)
            manifest['executable_sha256'] = sha256(built / 'Form')
            enter_stage(manifest, 'package')
            zipped = output / ('Form-e2e-simulator-arm64.zip' if mode == 'e2e' else 'Form-simulator-arm64.zip')
            run(['ditto', '-c', '-k', '--sequesterRsrc', '--keepParent', str(built), str(zipped)],
                cwd=app, env=env, log=output / 'package.log')
            manifest['archive_sha256'] = sha256(zipped)
            # Boot the simulator strictly sequentially after compilation releases RAM/CPUs.
            enter_stage(manifest, 'simulator')
            boot_started = time.monotonic()
            device = capture(['xcrun', 'simctl', 'create', 'Form-CI-' + args.sha[:12],
                              SIMULATOR_DEVICE_TYPE, SIMULATOR_RUNTIME], cwd=app, env=env)
            manifest.update(simulator_udid=device, simulator_runtime=SIMULATOR_RUNTIME,
                            simulator_device_type=SIMULATOR_DEVICE_TYPE,
                            simulator_disabled_jobs_count=len(SLIM_SIMULATOR_DISABLED_JOBS))
            run(simulator_boot_command(device), cwd=app, env=env, log=output / 'simulator.log')
            run(['xcrun', 'simctl', 'bootstatus', device, '-b'], cwd=app, env=env, log=output / 'simulator.log')
            manifest['simulator_boot_seconds'] = round(time.monotonic() - boot_started, 1)
            run(['xcrun', 'simctl', 'install', device, str(built)], cwd=app, env=env, log=output / 'simulator.log')
            if mode == 'e2e':
                enter_stage(manifest, 'journeys')
                e2e.execute(tree=tree, scratch=scratch, output=output, device=device, env=env, manifest=manifest)
                enter_stage(manifest, 'complete')
                manifest.update(status='passed', authenticated_acceptance=True)
            else:
                enter_stage(manifest, 'launch')
                bundle_id = 'com.jonessystems.form.private'
                launch_epoch = time.time()
                manifest['launch_started_epoch'] = launch_epoch
                launched = capture(['xcrun', 'simctl', 'launch', device, bundle_id], cwd=app, env=env)
                (output / 'launch.txt').write_text(launched + '\n')
                manifest['launch_result'] = launched
                pid = launched.rsplit(': ', 1)[-1]
                if not pid.isdigit():
                    raise RuntimeError('simctl did not return an app process ID')
                time.sleep(15)
                check_launch(device=device, bundle_id=bundle_id, pid=pid, launch_epoch=launch_epoch,
                             built=built, cwd=app, env=env, output=output, manifest=manifest)
                enter_stage(manifest, 'complete')
                manifest.update(status='passed', process_alive_after_seconds=15)
    except BaseException as exc:
        manifest['error'] = str(exc)
        raise
    finally:
        with e2e.cleanup_signals(CANCELLED):
            if device:
                cleanup_simulator(device, manifest, cancelled=CANCELLED)
        manifest['scratch_removed'] = not Path(manifest.get('scratch_root', '/')).exists()
        if manifest.get('stage') != 'complete':
            enter_stage(manifest, manifest.get('stage'))
        manifest.pop('_stage_started', None)
        if cache:
            manifest.setdefault('cache', {}).update(
                {name.replace('-', '_') + '_final_mb': directory_mb(cache / name)
                 for name in CACHE_METRIC_DIRS if (cache / name).is_dir()})
        cleanup_failed = bool(manifest.get('cleanup_errors')) and manifest['status'] == 'passed'
        if cleanup_failed:
            manifest['status'] = 'failed'
        if mode == 'e2e':
            e2e.write_evidence_manifest(output, manifest)
        else:
            (output / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
        print('Build manifest:\n' + json.dumps(manifest, indent=2), flush=True)
        write_step_summary(manifest)
        if cleanup_failed:
            raise RuntimeError('simulator cleanup failed; see manifest')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for option in ['source', 'output', 'scratch-parent', 'sha']:
        parser.add_argument('--' + option, required=True)
    parser.add_argument('--mode', choices=['launch', 'e2e'], default='launch')
    parser.add_argument('--jobs', type=int, default=1, help='xcodebuild -jobs (1-4)')
    parser.add_argument('--cache-root', help='Persistent integrity-checked download and compiler cache root')
    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, interrupted)
    build(parser.parse_args())
