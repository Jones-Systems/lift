#!/usr/bin/env python3
"""Build an exact Form revision on a disposable GitHub macOS runner."""

import argparse
from collections import deque
import concurrent.futures
from contextlib import contextmanager
import gzip
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import plistlib
import posixpath
import re
import shlex
import shutil
import signal
import stat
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


def _validate_owned_scratch_path(path, parent):
    resolved_parent = Path(parent).resolve()
    candidate = Path(path)
    if candidate.is_symlink() or not candidate.is_dir():
        raise OSError('refusing to remove non-directory or symlink scratch: ' + str(candidate))
    resolved = candidate.resolve()
    if (resolved == resolved_parent or resolved == Path('/') or
            resolved == Path.home().resolve() or
            not resolved.is_relative_to(resolved_parent)):
        raise OSError('refusing to remove path outside scratch parent: ' + str(resolved))
    return resolved


def remove_owned_tree(path, parent):
    """Remove an owned scratch directory quickly via rm -rf, falling back to shutil.rmtree."""
    resolved = _validate_owned_scratch_path(path, parent)
    try:
        result = subprocess.run(['rm', '-rf', '--', str(resolved)],
                                capture_output=True, text=True, check=False)
        if result.returncode == 0 and not resolved.exists():
            return
    except OSError:
        pass
    if resolved.exists():
        shutil.rmtree(resolved)


@contextmanager
def owned_scratch(parent, manifest, name=None, *, parallel_cleanup=None):
    # A fixed name keeps compiler cache keys path-stable; creation still proves ownership.
    parent_path = Path(parent)
    if name is None:
        path = Path(tempfile.mkdtemp(prefix='form-ios-', dir=parent_path))
    else:
        path = parent_path / name
        path.mkdir(mode=0o700)
    manifest['scratch_root'] = str(path)
    try:
        yield path
    finally:
        original_error = sys.exc_info()[0] is not None
        if parallel_cleanup is not None:
            on_main = threading.current_thread() is threading.main_thread()
            sig_ctx = e2e.cleanup_signals(CANCELLED) if on_main else contextmanager(lambda: (yield))()
            with sig_ctx:
                other_exc = None
                scratch_exc = None
                with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
                    scratch_future = pool.submit(remove_owned_tree, path, parent_path)
                    other_future = pool.submit(parallel_cleanup)
                    try:
                        other_future.result()
                    except BaseException as exc:
                        other_exc = exc
                    try:
                        scratch_future.result()
                    except OSError as exc:
                        scratch_exc = exc
                if scratch_exc is not None:
                    manifest.setdefault('cleanup_errors', []).append(str(scratch_exc))
                if other_exc is not None:
                    if not original_error:
                        raise other_exc
                elif scratch_exc is not None and not original_error:
                    raise scratch_exc
        else:
            if CANCELLED and threading.current_thread() is threading.main_thread():
                for sig in e2e.SIGNALS:
                    signal.signal(sig, signal.SIG_IGN)
            try:
                remove_owned_tree(path, parent_path)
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
        # Darwin reports EPERM once only exited members remain; signal_group treats that as gone.
        e2e.signal_group(process, signal.SIGTERM)
    except OSError:
        return
    try:
        process.wait(timeout=1 if CANCELLED else 5)
    except subprocess.TimeoutExpired:
        try:
            e2e.signal_group(process, signal.SIGKILL)
        except OSError:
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
                    e2e.signal_group(process, signal.SIGTERM)
                try:
                    process.wait(timeout=1 if CANCELLED else 10)
                except subprocess.TimeoutExpired:
                    e2e.signal_group(process, signal.SIGKILL)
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


def parallel_captures(commands, *, cwd, env):
    """Run independent read-only toolchain probes concurrently.

    Every probe is awaited before returning, and the first failure in command
    order is re-raised so callers see the same error a serial loop would.
    """
    commands = list(commands)
    if not commands:
        return []
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(commands)) as pool:
        futures = [pool.submit(capture, command, cwd=cwd, env=env) for command in commands]
        concurrent.futures.wait(futures)
    return [future.result() for future in futures]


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


def simulator_listed(device, *, timeout=30):
    """Return whether simctl lists the device, or None when that is unknown."""
    try:
        result = subprocess.run(['xcrun', 'simctl', 'list', 'devices', '-j'], capture_output=True,
                                text=True, timeout=timeout)
        if result.returncode:
            return None
        groups = json.loads(result.stdout).get('devices', {})
        return any(entry.get('udid') == device for group in groups.values() for entry in group)
    except (OSError, subprocess.TimeoutExpired, ValueError, AttributeError, TypeError):
        return None


SIMULATOR_ALREADY_SHUTDOWN_RE = re.compile(r'Unable to shutdown device in current state:\s*Shutdown')


def cleanup_simulator(device, manifest, *, cancelled, already_shutdown=False):
    """Shut down and delete the owned simulator, failing unless removal is proven.

    A slow CoreSimulator can finish an operation after the client times out, so a
    timeout is excused only when the device is then confirmed absent; command
    failures and an unconfirmed removal remain cleanup errors.
    """
    started = time.monotonic()
    errors, timeouts = [], []
    listed = None
    operations = ['delete'] if already_shutdown else ['shutdown', 'delete']
    for operation in operations:
        try:
            result = subprocess.run(['xcrun', 'simctl', operation, device], capture_output=True, text=True,
                                    timeout=1 if cancelled else SIMULATOR_CLEANUP_TIMEOUTS[operation])
            if result.returncode:
                stderr = result.stderr.strip()
                if operation == 'shutdown' and SIMULATOR_ALREADY_SHUTDOWN_RE.search(stderr):
                    continue
                errors.append(operation + ': ' + stderr)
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
    # Only remove CoreSimulator/launchd_sim per-UDID temp state dirs after positive UDID absence.
    if listed is False:
        _cleanup_simulator_state_dirs(device)
    manifest['simulator_state_dirs_cleaned'] = listed is False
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
    try:
        usage = subprocess.check_output(['du', '-sk', os.path.abspath(path)],
                                        stderr=subprocess.DEVNULL, text=True, timeout=30)
        return round(int(usage.split(maxsplit=1)[0]) / 1024.0, 1)
    except (OSError, subprocess.SubprocessError, IndexError, ValueError):
        pass
    total = 0
    for root, _, files in os.walk(path):
        for name in files:
            try:
                total += os.lstat(os.path.join(root, name)).st_size
            except OSError:
                pass
    return round(total / 1048576, 1)


def cached_template(cache, scratch, manifest, *, cache_write=True):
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
    if stored and cache_write and manifest['cache']['expo_template'] == 'miss':
        stored.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(template, stored)
    return template


def write_step_summary(manifest):
    path = os.environ.get('GITHUB_STEP_SUMMARY')
    if not path:
        return
    fields = {key: manifest.get(key) for key in ('status', 'stage', 'xcodebuild_jobs', 'stage_seconds',
                                                 'build_telemetry', 'cache', 'host')}
    for key in ('native_shell', 'native_shell_proof', 'native_shell_e2e_proof'):
        if key in manifest:
            fields[key] = manifest[key]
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
    expected_der = encode_e2e_entitlements(app=app, scratch=scratch, env=env, output=output)
    link_e2e_entitlements(app=app, scratch=scratch, env=env, output=output, manifest=manifest)
    return expected_der


def _e2e_entitlement_paths(scratch):
    return scratch / 'e2e-simulator-entitlements.plist', scratch / 'e2e-simulator-entitlements.der'


def encode_e2e_entitlements(*, app, scratch, env, output):
    """Encode this invocation's E2E entitlements with derq; the project itself is not changed."""
    xml, der = _e2e_entitlement_paths(scratch)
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
    # Carry this invocation's encoder output through compilation, not an artifact path.
    return expected_der


def link_e2e_entitlements(*, app, scratch, env, output, manifest):
    """Embed the encoded entitlements into the Form Release link (Mach-O sections, never a signature)."""
    xml, der = _e2e_entitlement_paths(scratch)
    if not xml.is_file() or not der.is_file():
        raise RuntimeError('E2E entitlements must be encoded before linking')
    flags = []
    for section, path in [('__entitlements', xml), ('__ents_der', der)]:
        for argument in ('-sectcreate', '__TEXT', section, str(path)):
            flags.extend(['-Xlinker', argument])
    run(['node', '-e', E2E_LINK_SCRIPT, str(app / 'ios/Form.xcodeproj/project.pbxproj'), json.dumps(flags)],
        cwd=app, env=env, log=output / 'simulator-entitlements-link.log', timeout=30)
    manifest['simulator_entitlements_link_flags'] = flags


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


LOCAL_NATIVE_MODULES = ('FormSpeech', 'FormStoreKit', 'FormHealth', 'FormPhotoCapture', 'FormVoice',
                        'FormMovementVision', 'FormGoogleSignIn')

SIMULATOR_RUNTIME = 'com.apple.CoreSimulator.SimRuntime.iOS-27-0'
SIMULATOR_DEVICE_TYPE = 'com.apple.CoreSimulator.SimDeviceType.iPhone-17'

# Non-essential Apple Intelligence, ML, Spotlight, Siri, media-analysis, iCloud,
# HomeKit, Watch, Fitness+, ScreenTime, Safari, Ads, Maps, Mail, GameCenter,
# Finance and Weather leaf daemons disabled during sequential simulator boot.
# apsd (Apple Push Service) is disabled because its unreachable-courier retry
# storm competes with boot and Maestro; simctl push does not need it.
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
    'com.apple.nanoregistrylaunchd',
    'com.apple.nanoprefsyncd.2',
    'com.apple.nanotimekitcompaniond',
    'com.apple.wcd',
    'com.apple.fitnesscoachingd',
    'com.apple.fitnessintelligenced',
    'com.apple.fitcore',
    'com.apple.activityawardsd',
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
    'com.apple.apsd',
)

CACHE_DIRS = ('npm', 'cocoapods', 'react-native', 'expo-template',
              'xcode-cas', 'expo-modules-jsi', 'prebuilt-pods')
CACHE_METRIC_DIRS = ('npm', 'cocoapods', 'react-native',
                     'xcode-cas', 'expo-modules-jsi', 'metro-cache', 'prebuilt-pods')
EXPO_MODULES_JSI_SLICE_ID = 'ios-arm64_x86_64-simulator'

SIMULATOR_UDID_RE = re.compile(
    r'^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$'
)
SIMULATOR_LAUNCHD_STATE_DIR = Path('/private/var/tmp')
SIMULATOR_CORESIM_STATE_DIR = Path('/private/tmp')
BOOTSTATUS_DEVICEPAIR_RE = re.compile(r'Invalid parameter not satisfying:\s*devicePair')
LAUNCHCTL_DISABLED_LINE_RE = re.compile(r'^\s*"([^"]+)"\s*=>\s*(disabled|true)\s*$')

SIMULATOR_WARM_BOOT_TIMEOUT_SECONDS = 120
SIMULATOR_WARM_BOOTSTATUS_TIMEOUT_SECONDS = 120
SIMULATOR_COLD_BOOT_TIMEOUT_SECONDS = 300
SIMULATOR_COLD_BOOTSTATUS_TIMEOUT_SECONDS = 300
SIMULATOR_INSTALL_TIMEOUT_SECONDS = 180
SIMULATOR_SHUTDOWN_TIMEOUT_SECONDS = 120

SIM_IMAGE_SCHEMA = 'lift-ios-simimg/v2'
SIM_IMAGE_TAR = 'sim-image.tar.gz'
SIM_IMAGE_SHA = 'sim-image.sha256'
SIM_IMAGE_META = 'metadata.json'
SIM_IMAGE_EXCLUDED_DIRS = frozenset({
    'Library/Keychains',
    'Library/TCC',
    'var/run',
    'var/db/diagnostics',
    'tmp',
    'Library/Logs',
    'Library/Caches/locationd',
    'Library/com.apple.nsurlsessiond',
    'private/var/MobileAsset/AssetsV2/locks',
    'private/var/MobileAsset/AssetsV2/persisted',
    'Media/iTunes_Control',
})
SIM_IMAGE_EXCLUDED_DIR_CONTENTS = tuple(path + '/' for path in SIM_IMAGE_EXCLUDED_DIRS)
SIM_IMAGE_EXCLUDED_EXACT = frozenset({
    'Library/Keychains',
    'Library/TCC',
    'Library/Logs',
    'Library/com.apple.nsurlsessiond',
    'private/var/MobileAsset/AssetsV2/locks',
    'private/var/MobileAsset/AssetsV2/persisted',
    'Media/iTunes_Control',
})
SIM_IMAGE_EXCLUDED_SUFFIXES = ('.pid', '.lock', '.locker')
SIM_IMAGE_SCAN_SUFFIXES = frozenset({
    '.plist', '.sqlite', '.sqlite3', '.db', '.sqlitedb',
    '.db-wal', '.sqlite-wal', '.sqlite3-wal',
    '.db-shm', '.sqlite-shm', '.sqlite3-shm', '.state',
})
SIM_IMAGE_SCAN_MAX_FILE_BYTES = 32 * 1024 * 1024
SIM_IMAGE_SCAN_MAX_TOTAL_BYTES = 512 * 1024 * 1024
SIM_IMAGE_EPHEMERAL_APPLE_PREF_RE = re.compile(
    r'^Containers/Data/Application/[^/]+/Library/Preferences/com\.apple\.[A-Za-z0-9._-]+\.plist$'
)
SIM_IMAGE_EPHEMERAL_APP_CACHE_RE = re.compile(
    r'^Containers/Data/Application/[^/]+/Library/Caches/.+$'
)
SIM_IMAGE_EPHEMERAL_EXACT_PREFS = frozenset({
    'Library/Preferences/com.apple.businessservicesd.plist',
    'Library/Preferences/com.apple.mediaanalysisd.plist',
    'Library/Preferences/com.apple.assetsd.plist',
})

PREBUILT_PODS = (
    'RNReanimated',
    'RNSVG',
    'RNWorklets',
    'RNGestureHandler',
    'react-native-safe-area-context',
    'ReactCodegen',
)
PREBUILT_POD_SOURCE_DIRS = {
    'RNReanimated': 'node_modules/react-native-reanimated',
    'RNSVG': 'node_modules/react-native-svg',
    'RNWorklets': 'node_modules/react-native-worklets',
    'RNGestureHandler': 'node_modules/react-native-gesture-handler',
    'react-native-safe-area-context': 'node_modules/react-native-safe-area-context',
    'ReactCodegen': 'ios/build/generated/ios',
}
PREBUILT_POD_NATIVE_SUFFIXES = frozenset({
    '.c', '.cc', '.cpp', '.cxx', '.m', '.mm', '.h', '.hh', '.hpp', '.hxx',
    '.inl', '.inc', '.s', '.swift', '.modulemap', '.podspec', '.json',
    '.metal', '.def', '.pch', '.xcconfig', '.plist', '.rb',
})
PREBUILT_POD_HASH_SCHEMA = 'v2'
# W2-10 leaves the archives and their hashed build inputs compatible with the
# base driver. The alias applies only to this exact driver; later edits use
# their own digest. Normalize the expected hash itself to avoid self-reference.
PREBUILT_COMPATIBLE_DRIVER_SHA256 = '955028fc9a59659a60bad77556f88b11a06c11582cf934405c7b6492a45e071c'
PREBUILT_COMPATIBILITY_REVISION_SHA256 = '865b8bc8b3434c88cbc374bd9302bf3238605f79a7f10a581fa49f99b0dcde07'
PREBUILT_POD_MANIFEST_SCHEMA = 'lift-prebuilt-pod/v2'
EXPO_MODULES_JSI_MANIFEST_SCHEMA = 'lift-expo-modules-jsi/v2'
METRO_CACHE_NAMESPACE_SCHEMA = 'v1'
BSD_ARCHIVE_MAGIC = b'!<arch>\n'
MACHO_CPU_TYPE_ARM64 = 0x0100000c
MACHO_LC_BUILD_VERSION = 0x32
MACHO_PLATFORM_IOSSIMULATOR = 7

PREBUILT_PODS_PATCH_SCRIPT = r"""
const fs = require('fs');
const path = require('path');
const xcode = require('xcode');
const pbxPath = process.argv[1];
const { hits, skipGenerateSpecs } = JSON.parse(process.argv[2]);
const unquote = value => typeof value === 'string' ? value.replace(/^"|"$/g, '') : value;
const refValue = entry => (entry && typeof entry === 'object' ? entry.value : entry);

const project = xcode.project(pbxPath);
project.parseSync();
const objects = project.hash.project.objects;
const targets = project.pbxNativeTargetSection();
const sourcesSection = objects.PBXSourcesBuildPhase || {};
const headersSection = objects.PBXHeadersBuildPhase || {};
const frameworksSection = objects.PBXFrameworksBuildPhase || {};
const buildFilesSection = objects.PBXBuildFile || {};
const fileRefsSection = objects.PBXFileReference || {};
const shellSection = objects.PBXShellScriptBuildPhase || (objects.PBXShellScriptBuildPhase = {});

const assertNoSwiftSources = (podName, target, srcSection, bfSection, frSection) => {
    for (const phaseRef of target.buildPhases || []) {
        const phase = srcSection[refValue(phaseRef)];
        if (!phase || typeof phase !== 'object') continue;
        for (const fileEntry of phase.files || []) {
            const bf = bfSection[refValue(fileEntry)];
            if (!bf || typeof bf !== 'object') continue;
            const fr = frSection[refValue(bf.fileRef)];
            if (!fr || typeof fr !== 'object') continue;
            const fileType = unquote(fr.lastKnownFileType || fr.explicitFileType || '');
            const filePath = unquote(fr.path || fr.name || '');
            if (fileType === 'sourcecode.swift' || filePath.toLowerCase().endsWith('.swift')) {
                throw new Error('Refusing to prebuild Swift source in ' + podName + ': ' + filePath);
            }
        }
    }
};

const assertExpectedProduct = (podName, target, frSection) => {
    if (!target.productReference) return;
    const refId = refValue(target.productReference);
    const fr = frSection[refId];
    if (!fr || typeof fr !== 'object') {
        throw new Error('Missing productReference PBXFileReference for ' + podName);
    }
    const productPath = unquote(fr.path || fr.name || '');
    const expected = 'lib' + podName + '.a';
    if (path.basename(productPath) !== expected) {
        throw new Error('Unexpected build product for ' + podName + ': ' + productPath);
    }
};

const phaseFilesSignature = (section, phaseIds) =>
    phaseIds.map(id => {
        const phase = section[id];
        if (!phase || typeof phase !== 'object') return [id, null];
        return [id, (phase.files || []).map(refValue)];
    });

const snapshots = {};
for (const [podName, spec] of Object.entries(hits)) {
    const matched = Object.values(targets).filter(target =>
        target && typeof target === 'object' &&
        unquote(target.name) === podName &&
        unquote(target.productType) === 'com.apple.product-type.library.static');
    if (matched.length !== 1) {
        throw new Error('Expected exactly one static library target for ' + podName);
    }
    const target = matched[0];
    if (!Array.isArray(target.buildPhases)) {
        throw new Error('Missing buildPhases for ' + podName);
    }
    assertNoSwiftSources(podName, target, sourcesSection, buildFilesSection, fileRefsSection);
    assertExpectedProduct(podName, target, fileRefsSection);

    const headerIds = [];
    const frameworkIds = [];
    const existingShellIds = [];
    const sourceIds = [];
    for (const phaseRef of target.buildPhases) {
        const id = refValue(phaseRef);
        if (sourcesSection[id] && typeof sourcesSection[id] === 'object') sourceIds.push(id);
        if (headersSection[id] && typeof headersSection[id] === 'object') headerIds.push(id);
        if (frameworksSection[id] && typeof frameworksSection[id] === 'object') frameworkIds.push(id);
        if (shellSection[id] && typeof shellSection[id] === 'object') existingShellIds.push(id);
    }
    if (sourceIds.length === 0) {
        throw new Error('Missing PBXSourcesBuildPhase for ' + podName);
    }
    const preHeaders = phaseFilesSignature(headersSection, headerIds);
    const preFrameworks = phaseFilesSignature(frameworksSection, frameworkIds);

    for (const id of sourceIds) {
        sourcesSection[id].files = [];
    }
    const phaseUuid = project.generateUuid();
    const phaseName = '[Lift] Restore prebuilt ' + podName;
    shellSection[phaseUuid] = {
        isa: 'PBXShellScriptBuildPhase',
        buildActionMask: 2147483647,
        files: [],
        inputFileListPaths: [],
        inputPaths: [JSON.stringify(spec.archive)],
        name: JSON.stringify(phaseName),
        outputFileListPaths: [],
        outputPaths: ['"$(BUILT_PRODUCTS_DIR)/$(EXECUTABLE_PATH)"'],
        runOnlyForDeploymentPostprocessing: 0,
        shellPath: '/bin/sh',
        shellScript: JSON.stringify(spec.script),
        showEnvVarsInLog: 0,
    };
    shellSection[phaseUuid + '_comment'] = phaseName;
    target.buildPhases.push({ value: phaseUuid, comment: phaseName });
    snapshots[podName] = {
        phaseUuid,
        phaseName,
        sourceIds,
        headerIds,
        frameworkIds,
        existingShellIds,
        preHeaders,
        preFrameworks,
        expectedInput: spec.archive,
        expectedScript: spec.script,
    };
}

const expoDSYMPods = new Set(['ExpoModulesCore', 'ExpoFont', 'ExpoModulesWorklets', 'ExpoFileSystem']);
const scriptChanges = [];
const noDSYMGuard = 'if [ "$DEBUG_INFORMATION_FORMAT" = dwarf ] && ' +
    '[ "$DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT" = NO ]; then exit 0; fi\n';
for (const [targetId, target] of Object.entries(targets)) {
    if (!target || typeof target !== 'object') continue;
    const podName = unquote(target.name);
    for (const phaseRef of target.buildPhases || []) {
        const id = refValue(phaseRef);
        const phase = shellSection[id];
        if (!phase || typeof phase.shellScript !== 'string') continue;
        const name = unquote(phase.name);
        if (podName === 'ReactCodegen' && skipGenerateSpecs && snapshots.ReactCodegen &&
            name === '[CP-User] Generate Specs' && snapshots.ReactCodegen.existingShellIds.includes(id)) {
            phase.shellScript = JSON.stringify(':\n');
            scriptChanges.push({ targetId, id, name, script: phase.shellScript, kind: 'codegen' });
        } else if (expoDSYMPods.has(podName) && name === '[Expo] Resolve ' + podName + ' dSYM source maps') {
            // Preserve the existing Xcode-escaped script after the guard.
            phase.shellScript = phase.shellScript.startsWith('"')
                ? JSON.stringify(noDSYMGuard).slice(0, -1) + phase.shellScript.slice(1)
                : JSON.stringify(noDSYMGuard + phase.shellScript);
            scriptChanges.push({ targetId, id, name, script: phase.shellScript, kind: 'dsym' });
        }
    }
}

const tmpPath = path.join(
    path.dirname(pbxPath),
    '.project.pbxproj.tmp.' + process.pid + '.' + Date.now()
);
try {
    fs.writeFileSync(tmpPath, project.writeSync(), { mode: 0o644 });
    const reparsed = xcode.project(tmpPath);
    reparsed.parseSync();
    const rObjects = reparsed.hash.project.objects;
    const rTargets = reparsed.pbxNativeTargetSection();
    const rSources = rObjects.PBXSourcesBuildPhase || {};
    const rHeaders = rObjects.PBXHeadersBuildPhase || {};
    const rFrameworks = rObjects.PBXFrameworksBuildPhase || {};
    const rBuildFiles = rObjects.PBXBuildFile || {};
    const rFileRefs = rObjects.PBXFileReference || {};
    const rShells = rObjects.PBXShellScriptBuildPhase || {};

    for (const { targetId, id, name, script } of scriptChanges) {
        if (!(rTargets[targetId]?.buildPhases || []).map(refValue).includes(id) ||
            unquote(rShells[id]?.name) !== name || rShells[id].shellScript !== script) {
            throw new Error('Reparse verification failed: altered shell phase ' + name);
        }
    }
    for (const [podName, snap] of Object.entries(snapshots)) {
        const matched = Object.values(rTargets).filter(target =>
            target && typeof target === 'object' &&
            unquote(target.name) === podName &&
            unquote(target.productType) === 'com.apple.product-type.library.static');
        if (matched.length !== 1) {
            throw new Error('Reparse verification failed: target count mismatch for ' + podName);
        }
        const target = matched[0];
        const phaseIds = (target.buildPhases || []).map(refValue);
        assertNoSwiftSources(podName, target, rSources, rBuildFiles, rFileRefs);
        assertExpectedProduct(podName, target, rFileRefs);
        for (const id of snap.sourceIds) {
            if (!phaseIds.includes(id) || !rSources[id] || !Array.isArray(rSources[id].files) || rSources[id].files.length !== 0) {
                throw new Error('Reparse verification failed: non-empty PBXSourcesBuildPhase for ' + podName);
            }
        }
        for (const id of snap.headerIds) {
            if (!phaseIds.includes(id)) {
                throw new Error('Reparse verification failed: missing PBXHeadersBuildPhase for ' + podName);
            }
        }
        for (const id of snap.frameworkIds) {
            if (!phaseIds.includes(id)) {
                throw new Error('Reparse verification failed: missing PBXFrameworksBuildPhase for ' + podName);
            }
        }
        if (JSON.stringify(phaseFilesSignature(rHeaders, snap.headerIds)) !== JSON.stringify(snap.preHeaders)) {
            throw new Error('Reparse verification failed: altered PBXHeadersBuildPhase for ' + podName);
        }
        if (JSON.stringify(phaseFilesSignature(rFrameworks, snap.frameworkIds)) !== JSON.stringify(snap.preFrameworks)) {
            throw new Error('Reparse verification failed: altered PBXFrameworksBuildPhase for ' + podName);
        }
        for (const id of snap.existingShellIds) {
            if (!phaseIds.includes(id) || !rShells[id]) {
                throw new Error('Reparse verification failed: missing existing shell phase for ' + podName);
            }
        }
        if (!phaseIds.includes(snap.phaseUuid) || !rShells[snap.phaseUuid]) {
            throw new Error('Reparse verification failed: missing copy phase for ' + podName);
        }
        const copyPhase = rShells[snap.phaseUuid];
        const outputs = (copyPhase.outputPaths || []).map(unquote);
        const inputs = (copyPhase.inputPaths || []).map(unquote);
        if (!outputs.includes('$(BUILT_PRODUCTS_DIR)/$(EXECUTABLE_PATH)') || !inputs.includes(snap.expectedInput)) {
            throw new Error('Reparse verification failed: unexpected copy phase paths for ' + podName);
        }
        if (unquote(copyPhase.name) !== snap.phaseName) {
            throw new Error('Reparse verification failed: unexpected copy phase name for ' + podName);
        }
    }
    fs.renameSync(tmpPath, pbxPath);
    const codegen = scriptChanges.filter(change => change.kind === 'codegen').length;
    console.log('Generate Specs skipped: ' + codegen + ', Expo dSYM phases guarded: ' + (scriptChanges.length - codegen));
} catch (err) {
    try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch (_) {
        // Preserve the original reparse/write error.
    }
    throw err;
}
"""


def _raise_walk_error(exc):
    raise exc


@contextmanager
def _open_regular_nofollow(path):
    flags = os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0)
    fd = os.open(path, flags)
    stream = None
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode):
            raise RuntimeError('refusing non-regular file: ' + str(path))
        stream = os.fdopen(fd, 'rb')
        fd = None
        yield stream, st
    finally:
        if stream is not None:
            stream.close()
        elif fd is not None:
            os.close(fd)


def _has_symlink_component(path):
    current = Path(path.anchor)
    for part in path.parts[1:]:
        current = current / part
        if current.is_symlink():
            return True
    return False


def _write_bytes_atomic(dst, data, *, mode=0o644):
    fd, tmp_name = tempfile.mkstemp(prefix='.' + dst.name + '.tmp.', dir=dst.parent)
    tmp = Path(tmp_name)
    try:
        with os.fdopen(fd, 'wb') as stream:
            stream.write(data)
        os.chmod(tmp, mode)
        os.replace(tmp, dst)
    except BaseException:
        try:
            tmp.unlink()
        except OSError:
            pass
        raise


def disabled_jobs_sha256(jobs=SLIM_SIMULATOR_DISABLED_JOBS):
    return hashlib.sha256('\n'.join(jobs).encode('utf-8')).hexdigest()


def simulator_devices_dir():
    return Path.home() / 'Library/Developer/CoreSimulator/Devices'


def write_simulator_disabled_jobs(device, jobs=SLIM_SIMULATOR_DISABLED_JOBS, *,
                                  base_dir=SIMULATOR_LAUNCHD_STATE_DIR):
    """Merge and atomically write launchd_sim's disabled.plist under /private/var/tmp (0o700 dir)."""
    if not isinstance(device, str) or not SIMULATOR_UDID_RE.fullmatch(device):
        raise ValueError('invalid simulator UDID: ' + repr(device))
    base = Path(base_dir)
    if not base.is_absolute() or _has_symlink_component(base) or not base.is_dir() or base.resolve() != base:
        raise RuntimeError('unsafe simulator state directory: ' + str(base))
    target_dir = base / ('com.apple.CoreSimulator.SimDevice.' + device)
    if target_dir.is_symlink():
        raise RuntimeError('refusing symlink simulator state directory: ' + str(target_dir))
    if target_dir.exists():
        st = os.lstat(target_dir)
        if not stat.S_ISDIR(st.st_mode):
            raise RuntimeError('simulator state path is not a directory: ' + str(target_dir))
        if hasattr(os, 'geteuid') and st.st_uid != os.geteuid():
            raise RuntimeError('simulator state directory not owned by current user: ' + str(target_dir))
        os.chmod(target_dir, 0o700)
    else:
        os.mkdir(target_dir, 0o700)
        os.chmod(target_dir, 0o700)
    plist_path = target_dir / 'disabled.plist'
    if plist_path.is_symlink() or plist_path.is_dir():
        raise RuntimeError('refusing unsafe disabled.plist path: ' + str(plist_path))
    merged = {}
    if plist_path.exists():
        with _open_regular_nofollow(plist_path) as (stream, _):
            existing = plistlib.loads(stream.read())
        if not isinstance(existing, dict):
            raise RuntimeError('existing disabled.plist is not a dictionary: ' + str(plist_path))
        merged.update(existing)
    for label in jobs:
        merged[label] = True
    payload = plistlib.dumps(merged, fmt=plistlib.FMT_XML)
    _write_bytes_atomic(plist_path, payload, mode=0o600)
    return plist_path


def run_owned_probe(command, *, cwd, env, timeout):
    """Capture a bounded probe in its own session and reap the whole group on timeout or interrupt.

    A hung `simctl spawn` can leave launchd_sim helpers behind; subprocess.run would
    only kill the leader, so the owned group is signalled (EPERM-safe) instead.
    """
    process = subprocess.Popen(command, cwd=cwd, env=env, stdout=subprocess.PIPE,
                               stderr=subprocess.PIPE, text=True, start_new_session=True)
    try:
        stdout, stderr = process.communicate(timeout=timeout)
    except BaseException:
        try:
            e2e.signal_group(process, signal.SIGKILL)
        except OSError:
            pass
        try:
            process.communicate(timeout=0.3 if CANCELLED else 5)
        except (OSError, ValueError, subprocess.TimeoutExpired):
            pass
        raise
    try:
        # Descendants that outlived the leader still belong to this probe.
        e2e.signal_group(process, signal.SIGKILL)
    except OSError:
        pass
    return subprocess.CompletedProcess(command, process.returncode, stdout, stderr)


def verify_simulator_disabled_jobs(device, *, jobs=SLIM_SIMULATOR_DISABLED_JOBS,
                                   cwd, env, output, manifest, timeout=30):
    """Prove launchd_sim applied our disabled jobs via `launchctl print-disabled system`."""
    result = run_owned_probe(
        ['xcrun', 'simctl', 'spawn', device, 'launchctl', 'print-disabled', 'system'],
        cwd=cwd, env=env, timeout=timeout,
    )
    log_path = Path(output) / 'simulator-disabled-jobs.log'
    try:
        with log_path.open('a', encoding='utf-8') as stream:
            stream.write(f'$ xcrun simctl spawn {device} launchctl print-disabled system\n')
            stream.write(result.stdout or '')
            if result.stderr:
                stream.write(result.stderr)
    except OSError:
        pass
    if result.returncode != 0:
        raise RuntimeError(
            'launchctl print-disabled system failed: ' + (result.stderr or result.stdout or '').strip()
        )
    disabled_labels = set()
    for line in (result.stdout or '').splitlines():
        match = LAUNCHCTL_DISABLED_LINE_RE.match(line)
        if match:
            disabled_labels.add(match.group(1))
    verified = sorted(set(jobs) & disabled_labels)
    manifest['simulator_disabled_jobs_verified'] = len(verified)
    if jobs and not verified:
        raise RuntimeError('launchctl print-disabled did not confirm any disabled simulator jobs')
    return len(verified)


def _cleanup_simulator_state_dirs(device, *,
                                  base_dirs=(SIMULATOR_LAUNCHD_STATE_DIR, SIMULATOR_CORESIM_STATE_DIR)):
    if not isinstance(device, str) or not SIMULATOR_UDID_RE.fullmatch(device):
        return
    for base in base_dirs:
        base_path = Path(base)
        if (not base_path.is_absolute() or _has_symlink_component(base_path) or
                not base_path.is_dir() or base_path.resolve() != base_path):
            continue
        target = base_path / ('com.apple.CoreSimulator.SimDevice.' + device)
        if target.is_symlink() or not target.is_dir():
            continue
        try:
            if target.parent.resolve() != base_path:
                continue
            shutil.rmtree(target, ignore_errors=True)
        except OSError:
            pass


def run_simctl_bootstatus(device, *, cwd, env, log, timeout=None):
    """Run simctl bootstatus -b with 1 bounded retry for the SimDeviceSet devicePair SIGABRT race."""
    command = ['xcrun', 'simctl', 'bootstatus', device, '-b']
    for attempt in range(2):
        start_offset = log.stat().st_size if log.exists() else 0
        try:
            run(command, cwd=cwd, env=env, log=log, timeout=timeout)
            return 0
        except subprocess.CalledProcessError as exc:
            if attempt == 0 and exc.returncode == -signal.SIGABRT:
                attempt_output = ''
                if log.exists():
                    with log.open('rb') as stream:
                        stream.seek(start_offset)
                        attempt_output = stream.read().decode('utf-8', errors='replace')
                if BOOTSTATUS_DEVICEPAIR_RE.search(attempt_output):
                    print('Retrying simctl bootstatus after SimDeviceSet devicePair SIGABRT', flush=True)
                    time.sleep(2)
                    continue
            raise


def _assert_no_installed_apps(data_dir):
    apps_dir = Path(data_dir) / 'Containers/Bundle/Application'
    if apps_dir.is_symlink() or (apps_dir.exists() and (not apps_dir.is_dir() or any(apps_dir.iterdir()))):
        raise RuntimeError('simulator container contains installed apps')
    data_apps_dir = Path(data_dir) / 'Containers/Data/Application'
    if data_apps_dir.is_symlink():
        raise RuntimeError('simulator container has symlinked application data directory')
    if data_apps_dir.exists():
        if not data_apps_dir.is_dir():
            raise RuntimeError('simulator container has non-directory application data path')
        for container in sorted(data_apps_dir.iterdir()):
            if container.is_symlink() or not container.is_dir():
                raise RuntimeError('unexpected non-directory app data container: ' + container.name)
            meta_plist = container / '.com.apple.mobile_container_manager.metadata.plist'
            if meta_plist.is_symlink() or not meta_plist.is_file():
                raise RuntimeError('app data container missing metadata plist: ' + container.name)
            try:
                with _open_regular_nofollow(meta_plist) as (stream, _):
                    meta = plistlib.loads(stream.read())
            except (OSError, ValueError, plistlib.InvalidFileException) as exc:
                raise RuntimeError('malformed app data container metadata: ' + container.name) from exc
            bundle_id = meta.get('MCMMetadataIdentifier') if isinstance(meta, dict) else None
            if not isinstance(bundle_id, str) or not bundle_id.startswith('com.apple.'):
                raise RuntimeError(
                    'unexpected third-party app data container in simulator: ' + repr(bundle_id)
                )


def _is_sim_image_excluded_path(rel_path):
    return (
        rel_path in SIM_IMAGE_EXCLUDED_EXACT or
        rel_path.startswith(SIM_IMAGE_EXCLUDED_DIR_CONTENTS) or
        rel_path.lower().endswith(SIM_IMAGE_EXCLUDED_SUFFIXES)
    )


def _is_sim_image_ephemeral_prunable(rel_path):
    if rel_path in SIM_IMAGE_EPHEMERAL_EXACT_PREFS:
        return True
    if rel_path.startswith(('Library/Caches/', 'Library/Photos/', 'Library/com.apple.ManagedSettings/')):
        return True
    if SIM_IMAGE_EPHEMERAL_APPLE_PREF_RE.fullmatch(rel_path):
        return True
    if SIM_IMAGE_EPHEMERAL_APP_CACHE_RE.fullmatch(rel_path):
        return True
    return False


def _sim_image_leak_tokens(*, source_udid=None, devices_root=None):
    raw_texts = ['/Users/runner/', 'CoreSimulator/Devices/']
    for candidate in (Path.home(), Path.home().resolve()):
        text = str(candidate)
        if len(text) >= 4:
            raw_texts.append(text.rstrip('/') + '/')
            raw_texts.append(text.rstrip('/'))
    if devices_root is not None:
        dev_text = str(Path(devices_root).resolve()).rstrip('/')
        if len(dev_text) >= 4:
            raw_texts.append(dev_text)
    if source_udid:
        raw_texts.append(source_udid)
    tokens = []
    seen = set()
    for text in raw_texts:
        lower = text.lower()
        for encoding in ('utf-8', 'utf-16-le'):
            encoded = lower.encode(encoding)
            if encoded not in seen:
                seen.add(encoded)
                tokens.append((text, encoded))
    return tokens


def _is_sim_image_leak_candidate(path, rel_path):
    if Path(rel_path).suffix.lower() in SIM_IMAGE_SCAN_SUFFIXES:
        return True
    with _open_regular_nofollow(path) as (stream, _):
        head = stream.read(16)
    return head.startswith((b'bplist00', b'SQLite format 3\x00', b'<?xml'))


def _scan_file_for_tokens(path, tokens, *, max_file_bytes=SIM_IMAGE_SCAN_MAX_FILE_BYTES):
    overlap = max((len(pattern) for _, pattern in tokens), default=0)
    scanned = 0
    prev = b''
    with _open_regular_nofollow(path) as (stream, st):
        if st.st_size > max_file_bytes:
            raise RuntimeError(f'sim-image scanned file exceeds {max_file_bytes} bytes: {path.name}')
        while True:
            chunk = stream.read(1024 * 1024)
            if not chunk:
                break
            scanned += len(chunk)
            if scanned > max_file_bytes:
                raise RuntimeError(f'sim-image scanned file exceeds {max_file_bytes} bytes: {path.name}')
            window = prev + chunk.lower()
            for label, pattern in tokens:
                if pattern in window:
                    return label, scanned
            prev = window[-overlap:] if overlap else b''
    return None, scanned


def _scan_sim_image_tree_for_leaks(data_dir, *, tokens, allow_ephemeral_prune=False):
    total_scanned = 0
    excluded_ephemeral = set()
    for root, dirs, files in os.walk(data_dir, followlinks=False, onerror=_raise_walk_error):
        rel_root = Path(root).relative_to(data_dir).as_posix()
        if rel_root in SIM_IMAGE_EXCLUDED_DIRS:
            dirs[:] = []
            continue
        kept_dirs = []
        for name in sorted(dirs):
            child = Path(root) / name
            rel_child = child.relative_to(data_dir).as_posix()
            if _is_sim_image_excluded_path(rel_child):
                continue
            st = os.lstat(child)
            if stat.S_ISDIR(st.st_mode) and rel_child not in SIM_IMAGE_EXCLUDED_DIRS:
                kept_dirs.append(name)
        dirs[:] = kept_dirs
        for name in sorted(files):
            child = Path(root) / name
            rel_child = child.relative_to(data_dir).as_posix()
            if _is_sim_image_excluded_path(rel_child):
                continue
            st = os.lstat(child)
            if not stat.S_ISREG(st.st_mode):
                continue
            if not _is_sim_image_leak_candidate(child, rel_child):
                continue
            hit, scanned = _scan_file_for_tokens(child, tokens)
            total_scanned += scanned
            if total_scanned > SIM_IMAGE_SCAN_MAX_TOTAL_BYTES:
                raise RuntimeError('sim-image leak scan exceeded total byte budget')
            if hit is not None:
                if allow_ephemeral_prune and _is_sim_image_ephemeral_prunable(rel_child):
                    excluded_ephemeral.add(rel_child)
                    for suffix in ('-wal', '-shm'):
                        if rel_child.endswith(suffix):
                            excluded_ephemeral.add(rel_child[:-len(suffix)])
                        else:
                            excluded_ephemeral.add(rel_child + suffix)
                else:
                    raise RuntimeError(
                        f'sim-image contains forbidden host/UDID reference ({hit}) in {rel_child}'
                    )
    return excluded_ephemeral


def _clear_sim_image_cache(cache_dir):
    """Remove any staged or published sim-image files so a broken image is never published."""
    if cache_dir is None:
        return
    cache_path = Path(cache_dir)
    if cache_path.is_symlink() or not cache_path.is_dir():
        return
    for name in (SIM_IMAGE_TAR, SIM_IMAGE_SHA, SIM_IMAGE_META):
        target = cache_path / name
        if target.is_file() and not target.is_symlink():
            try:
                target.unlink()
            except OSError:
                pass


def _safe_relative_symlink_target(link_path, data_root_resolved):
    raw_target = os.readlink(link_path)
    root_str = str(data_root_resolved)
    parent_str = str(link_path.parent.resolve())
    if os.path.isabs(raw_target):
        norm_target = os.path.normpath(raw_target)
        if norm_target != root_str and not norm_target.startswith(root_str + '/'):
            return None
        rel_target = os.path.relpath(norm_target, parent_str)
    else:
        norm_target = os.path.normpath(os.path.join(parent_str, raw_target))
        if norm_target != root_str and not norm_target.startswith(root_str + '/'):
            return None
        rel_target = raw_target
    return rel_target


def save_simulator_image(*, device, cache_dir, runtime=SIMULATOR_RUNTIME,
                         device_type=SIMULATOR_DEVICE_TYPE, jobs=SLIM_SIMULATOR_DISABLED_JOBS,
                         devices_dir=None):
    """Snapshot a clean, portable shut-down simulator data container into cache_dir."""
    if not isinstance(device, str) or not SIMULATOR_UDID_RE.fullmatch(device):
        raise ValueError('invalid simulator UDID: ' + repr(device))
    devices_root = Path(devices_dir) if devices_dir is not None else simulator_devices_dir()
    data_dir = devices_root / device / 'data'
    if data_dir.is_symlink() or not data_dir.is_dir():
        raise RuntimeError('missing simulator data container: ' + str(data_dir))
    _assert_no_installed_apps(data_dir)
    tokens = _sim_image_leak_tokens(source_udid=device, devices_root=devices_root)
    excluded_ephemeral = _scan_sim_image_tree_for_leaks(
        data_dir, tokens=tokens, allow_ephemeral_prune=True
    )

    cache_path = Path(cache_dir)
    if cache_path.is_symlink():
        raise RuntimeError('refusing symlink sim-image cache dir: ' + str(cache_path))
    cache_path.mkdir(parents=True, exist_ok=True)
    if cache_path.is_symlink() or not cache_path.is_dir():
        raise RuntimeError('invalid sim-image cache dir: ' + str(cache_path))

    tar_path = cache_path / SIM_IMAGE_TAR
    sha_path = cache_path / SIM_IMAGE_SHA
    meta_path = cache_path / SIM_IMAGE_META
    for target in (tar_path, sha_path, meta_path):
        if target.is_symlink() or target.is_dir():
            raise RuntimeError('refusing unsafe sim-image target: ' + str(target))

    data_root_resolved = data_dir.resolve()
    fd, tmp_tar_name = tempfile.mkstemp(prefix='.' + SIM_IMAGE_TAR + '.tmp.', dir=cache_path)
    os.close(fd)
    tmp_tar = Path(tmp_tar_name)
    try:
        with tarfile.open(tmp_tar, mode='w:gz', compresslevel=1) as archive:
            for root, dirs, files in os.walk(data_dir, followlinks=False, onerror=_raise_walk_error):
                rel_root = Path(root).relative_to(data_dir).as_posix()
                if rel_root in SIM_IMAGE_EXCLUDED_DIRS:
                    dirs[:] = []
                    continue
                kept_dirs = []
                for name in sorted(dirs):
                    child = Path(root) / name
                    rel_child = child.relative_to(data_dir).as_posix()
                    if _is_sim_image_excluded_path(rel_child):
                        continue
                    st = os.lstat(child)
                    if stat.S_ISLNK(st.st_mode):
                        rel_target = _safe_relative_symlink_target(child, data_root_resolved)
                        if rel_target is not None:
                            info = tarfile.TarInfo(rel_child)
                            info.type = tarfile.SYMTYPE
                            info.linkname = rel_target
                            info.mtime = int(st.st_mtime)
                            info.uid = 0
                            info.gid = 0
                            info.uname = ''
                            info.gname = ''
                            archive.addfile(info)
                    elif stat.S_ISDIR(st.st_mode):
                        info = tarfile.TarInfo(rel_child)
                        info.type = tarfile.DIRTYPE
                        info.linkname = ''
                        info.mode = st.st_mode & 0o7777
                        info.mtime = int(st.st_mtime)
                        info.uid = 0
                        info.gid = 0
                        info.uname = ''
                        info.gname = ''
                        archive.addfile(info)
                        if rel_child not in SIM_IMAGE_EXCLUDED_DIRS:
                            kept_dirs.append(name)
                dirs[:] = kept_dirs
                for name in sorted(files):
                    child = Path(root) / name
                    rel_child = child.relative_to(data_dir).as_posix()
                    if _is_sim_image_excluded_path(rel_child) or rel_child in excluded_ephemeral:
                        continue
                    st = os.lstat(child)
                    if stat.S_ISREG(st.st_mode):
                        # Explicitly serialize REGTYPE via TarInfo so hardlinks (LNKTYPE) are never emitted.
                        with _open_regular_nofollow(child) as (fh, fst):
                            info = tarfile.TarInfo(rel_child)
                            info.type = tarfile.REGTYPE
                            info.linkname = ''
                            info.size = fst.st_size
                            info.mode = fst.st_mode & 0o7777
                            info.mtime = int(fst.st_mtime)
                            info.uid = 0
                            info.gid = 0
                            info.uname = ''
                            info.gname = ''
                            archive.addfile(info, fh)
                    elif stat.S_ISLNK(st.st_mode):
                        rel_target = _safe_relative_symlink_target(child, data_root_resolved)
                        if rel_target is not None:
                            info = tarfile.TarInfo(rel_child)
                            info.type = tarfile.SYMTYPE
                            info.linkname = rel_target
                            info.mtime = int(st.st_mtime)
                            info.uid = 0
                            info.gid = 0
                            info.uname = ''
                            info.gname = ''
                            archive.addfile(info)
        os.chmod(tmp_tar, 0o644)
        os.replace(tmp_tar, tar_path)
    except BaseException:
        try:
            tmp_tar.unlink()
        except OSError:
            pass
        raise

    tar_hash = sha256(tar_path)
    metadata = {
        'schema': SIM_IMAGE_SCHEMA,
        'runtime': runtime,
        'device_type': device_type,
        'disabled_jobs_sha256': disabled_jobs_sha256(jobs),
        'tar_sha256': tar_hash,
        'excluded_ephemeral_leaks': len(excluded_ephemeral),
    }
    _write_bytes_atomic(sha_path, (tar_hash + '\n').encode('utf-8'), mode=0o644)
    _write_bytes_atomic(meta_path, (json.dumps(metadata, indent=2, sort_keys=True) + '\n').encode('utf-8'), mode=0o644)
    return metadata


def restore_simulator_image(*, device, cache_dir, runtime=SIMULATOR_RUNTIME,
                            device_type=SIMULATOR_DEVICE_TYPE, jobs=SLIM_SIMULATOR_DISABLED_JOBS,
                            devices_dir=None):
    """Verify and restore a pre-migrated shut-down simulator container into a fresh UDID."""
    staging = None
    backup = None
    data_dir = None
    try:
        if not isinstance(device, str) or not SIMULATOR_UDID_RE.fullmatch(device):
            raise ValueError('invalid simulator UDID')
        cache_path = Path(cache_dir)
        if cache_path.is_symlink() or not cache_path.is_dir():
            return False
        tar_path = cache_path / SIM_IMAGE_TAR
        sha_path = cache_path / SIM_IMAGE_SHA
        meta_path = cache_path / SIM_IMAGE_META
        for path in (tar_path, sha_path, meta_path):
            if path.is_symlink() or not path.is_file():
                return False
        metadata = json.loads(meta_path.read_text(encoding='utf-8'))
        if not isinstance(metadata, dict):
            raise ValueError('malformed sim-image metadata')
        expected_hash = metadata.get('tar_sha256')
        if (metadata.get('schema') != SIM_IMAGE_SCHEMA or
                metadata.get('runtime') != runtime or
                metadata.get('device_type') != device_type or
                metadata.get('disabled_jobs_sha256') != disabled_jobs_sha256(jobs) or
                not isinstance(expected_hash, str) or
                not re.fullmatch('[0-9a-f]{64}', expected_hash)):
            raise ValueError('sim-image metadata mismatch')
        if sha_path.read_text(encoding='utf-8').strip() != expected_hash:
            raise ValueError('sim-image sha256 file mismatch')
        if sha256(tar_path) != expected_hash:
            raise ValueError('sim-image archive digest mismatch')

        devices_root = Path(devices_dir) if devices_dir is not None else simulator_devices_dir()
        device_dir = devices_root / device
        if device_dir.is_symlink() or not device_dir.is_dir():
            raise RuntimeError('missing simulator device directory')
        data_dir = device_dir / 'data'
        if data_dir.is_symlink():
            raise RuntimeError('refusing symlink simulator data directory')

        staging = Path(tempfile.mkdtemp(prefix='.data.restore-', dir=device_dir))
        staging_resolved = str(staging.resolve())
        with tarfile.open(tar_path, mode='r:gz') as archive:
            for member in archive.getmembers():
                if not member.name or member.name.startswith('/'):
                    raise ValueError('unsafe absolute path in sim-image archive')
                posix = PurePosixPath(member.name)
                if '..' in posix.parts:
                    raise ValueError('path traversal in sim-image archive')
                norm = posix.as_posix().lstrip('./')
                if norm == 'Containers/Bundle/Application' and not member.isdir():
                    raise ValueError('unexpected non-directory app container in sim-image')
                if norm.startswith('Containers/Bundle/Application/'):
                    raise ValueError('sim-image contains installed app entries')
                if _is_sim_image_excluded_path(norm):
                    raise ValueError('sim-image contains forbidden excluded path: ' + norm)
                if member.islnk() or member.type not in (tarfile.REGTYPE, tarfile.AREGTYPE, tarfile.DIRTYPE, tarfile.SYMTYPE):
                    raise ValueError('unsupported entry type in sim-image archive: ' + member.name)
                if member.issym():
                    if os.path.isabs(member.linkname):
                        raise ValueError('absolute symlink in sim-image archive: ' + member.name)
                    target_resolved = os.path.normpath(
                        os.path.join(staging_resolved, os.path.dirname(norm), member.linkname))
                    if target_resolved != staging_resolved and not target_resolved.startswith(staging_resolved + '/'):
                        raise ValueError('escaping symlink in sim-image archive: ' + member.name)
            archive.extractall(staging, filter='data')
        _assert_no_installed_apps(staging)
        restore_tokens = _sim_image_leak_tokens(devices_root=devices_root)
        _scan_sim_image_tree_for_leaks(staging, tokens=restore_tokens, allow_ephemeral_prune=False)

        orig_logs = data_dir / 'Library/Logs'
        staged_logs = staging / 'Library/Logs'
        if orig_logs.is_symlink() and not staged_logs.exists() and not staged_logs.is_symlink():
            staged_logs.parent.mkdir(parents=True, exist_ok=True)
            os.symlink(os.readlink(orig_logs), staged_logs)

        # CoreSimulator creates var/run/memory_warning_simulation at simctl create time;
        # libdispatch aborts simulator daemons with ENOENT if it is absent on boot.
        orig_memwarn = data_dir / 'var/run/memory_warning_simulation'
        staged_memwarn = staging / 'var/run/memory_warning_simulation'
        if not staged_memwarn.exists() and not staged_memwarn.is_symlink():
            staged_memwarn.parent.mkdir(parents=True, exist_ok=True)
            if orig_memwarn.is_file() and not orig_memwarn.is_symlink():
                shutil.copy2(orig_memwarn, staged_memwarn)
            else:
                staged_memwarn.write_bytes(b'')
                os.chmod(staged_memwarn, 0o644)

        orig_mode = (data_dir.stat().st_mode & 0o777) if data_dir.is_dir() else 0o755
        os.chmod(staging, orig_mode)

        if data_dir.exists():
            backup = device_dir / ('.data.old-' + str(os.getpid()))
            if backup.exists():
                shutil.rmtree(backup)
            os.replace(data_dir, backup)
        os.replace(staging, data_dir)
        staging = None
        if backup is not None and backup.exists():
            try:
                remove_owned_tree(backup, device_dir)
            except OSError:
                shutil.rmtree(backup, ignore_errors=True)
            backup = None
        return True
    except (OSError, ValueError, RuntimeError, tarfile.TarError, json.JSONDecodeError) as exc:
        print('sim-image cache fallback: ' + str(exc), flush=True)
        if staging is not None and staging.exists():
            shutil.rmtree(staging, ignore_errors=True)
        if backup is not None and backup.exists() and data_dir is not None and not data_dir.exists():
            try:
                os.replace(backup, data_dir)
            except OSError as rollback_exc:
                raise RuntimeError('sim-image restore rollback failed: ' + str(rollback_exc)) from exc
        return False


def _extract_pbxproj_section_blocks(text, section_name):
    begin_marker = f'/* Begin {section_name} section */'
    end_marker = f'/* End {section_name} section */'
    start = text.find(begin_marker)
    if start < 0:
        return {}
    end = text.find(end_marker, start)
    if end < 0:
        return {}
    section = text[start + len(begin_marker):end]
    blocks = {}
    current_id = None
    buf = []
    depth = 0
    in_string = False
    escaped = False
    in_comment = False
    for line in section.splitlines(keepends=True):
        if current_id is None:
            match = re.match(r'^\s*([A-Za-z0-9_]+)(?:\s*/\*.*?\*/)?\s*=\s*\{', line)
            if not match:
                continue
            current_id = match.group(1)
            buf = [line]
        else:
            buf.append(line)
        i = 0
        length = len(line)
        while i < length:
            ch = line[i]
            if in_comment:
                if ch == '*' and i + 1 < length and line[i + 1] == '/':
                    in_comment = False
                    i += 2
                    continue
                i += 1
                continue
            if in_string:
                if escaped:
                    escaped = False
                elif ch == '\\':
                    escaped = True
                elif ch == '"':
                    in_string = False
                i += 1
                continue
            if ch == '/' and i + 1 < length and line[i + 1] == '*':
                in_comment = True
                i += 2
                continue
            if ch == '"':
                in_string = True
            elif ch == '{':
                depth += 1
            elif ch == '}':
                depth -= 1
            i += 1
        if current_id is not None and depth <= 0:
            blocks[current_id] = ''.join(buf).strip()
            current_id = None
            buf = []
            depth = 0
    return blocks


def _pbxproj_parse_list_ids(block, field_name):
    match = re.search(r'\b' + re.escape(field_name) + r'\s*=\s*\((.*?)\);', block, re.S)
    if not match:
        return []
    cleaned = re.sub(r'/\*.*?\*/', '', match.group(1))
    ids = []
    for item in cleaned.split(','):
        token = item.strip().strip('"')
        if token and re.fullmatch(r'[A-Za-z0-9_]+', token):
            ids.append(token)
    return ids


def _pbxproj_extract_attr(block, attr_name):
    match = re.search(
        r'\b' + re.escape(attr_name) + r'\s*=\s*(?:"([^"]*)"|([^;\s}]+?))(?:\s*/\*.*?\*/)?\s*;',
        block,
    )
    if not match:
        return None
    return match.group(1) if match.group(1) is not None else match.group(2)


def _is_swift_file_ref_block(file_ref_block):
    for attr in ('lastKnownFileType', 'explicitFileType'):
        value = _pbxproj_extract_attr(file_ref_block, attr)
        if value == 'sourcecode.swift':
            return True
    for attr in ('path', 'name'):
        value = _pbxproj_extract_attr(file_ref_block, attr)
        if value and value.lower().endswith('.swift'):
            return True
    return False


def _read_xcconfig_closure(path, *, app_root_resolved, visited):
    resolved = path.resolve()
    if resolved in visited or not resolved.is_relative_to(app_root_resolved):
        return []
    if path.is_symlink() or not path.is_file():
        return []
    visited.add(resolved)
    text = path.read_text(encoding='utf-8', errors='replace')
    rel = resolved.relative_to(app_root_resolved).as_posix()
    chunks = [f'XCCONFIG {rel}\n{len(text)}\n{text}']
    for inc in re.findall(r'^\s*#include\??\s+"([^"]+)"', text, re.M):
        inc_path = (path.parent / inc)
        chunks.extend(_read_xcconfig_closure(inc_path, app_root_resolved=app_root_resolved, visited=visited))
    return chunks


def _collect_config_list_fingerprint(cfg_list_id, *, cfg_lists, build_configs, file_refs, app_path=None):
    cfg_list_block = cfg_lists.get(cfg_list_id)
    if not cfg_list_block:
        return None
    cfg_ids = _pbxproj_parse_list_ids(cfg_list_block, 'buildConfigurations')
    cfg_blocks = [build_configs[cid] for cid in cfg_ids if cid in build_configs]
    if not cfg_blocks:
        return None
    parts = [cfg_list_block]
    visited_xcconfigs = set()
    app_root_resolved = Path(app_path).resolve() if app_path is not None else None
    pods_root = Path(app_path) / 'ios/Pods' if app_path is not None else None
    for cfg_block in cfg_blocks:
        parts.append(cfg_block)
        base_ref = _pbxproj_extract_attr(cfg_block, 'baseConfigurationReference')
        if base_ref and base_ref in file_refs:
            fr_block = file_refs[base_ref]
            parts.append('BASE_CONFIG_REF\n' + fr_block)
            if pods_root is not None and app_root_resolved is not None:
                rel_cfg = _pbxproj_extract_attr(fr_block, 'path')
                if rel_cfg:
                    parts.extend(_read_xcconfig_closure(
                        pods_root / rel_cfg,
                        app_root_resolved=app_root_resolved,
                        visited=visited_xcconfigs,
                    ))
    return '\n---\n'.join(parts)


class _PrebuiltPodsProject:
    def __init__(self, text, app_path):
        self.text = text
        self.sections = {}
        self.project_fingerprint = _extract_pbxproj_project_fingerprint(text, app_path=app_path, parsed=self)

    def section(self, name):
        if name not in self.sections:
            self.sections[name] = _extract_pbxproj_section_blocks(self.text, name)
        return self.sections[name]


def _extract_pbxproj_project_fingerprint(pbxproj_text, *, app_path=None, parsed=None):
    def section(name):
        return parsed.section(name) if parsed is not None else _extract_pbxproj_section_blocks(pbxproj_text, name)

    projects = section('PBXProject')
    if not projects:
        return None
    cfg_lists = section('XCConfigurationList')
    build_configs = section('XCBuildConfiguration')
    file_refs = section('PBXFileReference')
    parts = []
    for pid in sorted(projects):
        proj_block = projects[pid]
        parts.append(proj_block)
        cfg_list_id = _pbxproj_extract_attr(proj_block, 'buildConfigurationList')
        if not cfg_list_id:
            return None
        cfg_fp = _collect_config_list_fingerprint(
            cfg_list_id, cfg_lists=cfg_lists, build_configs=build_configs,
            file_refs=file_refs, app_path=app_path,
        )
        if not cfg_fp:
            return None
        parts.append(cfg_fp)
    return '\n===\n'.join(parts)


def _extract_pbxproj_target_fingerprint(pbxproj_text, pod_name, *, app_path=None, parsed=None):
    parsed = parsed if parsed is not None else _PrebuiltPodsProject(pbxproj_text, app_path)
    project_fp = parsed.project_fingerprint
    if not project_fp:
        return None
    targets = parsed.section('PBXNativeTarget')
    name_pat = re.compile(r'\bname\s*=\s*"?' + re.escape(pod_name) + r'"?\s*;')
    type_pat = re.compile(r'\bproductType\s*=\s*"?com\.apple\.product-type\.library\.static"?\s*;')
    matched = [(tid, block) for tid, block in targets.items()
               if name_pat.search(block) and type_pat.search(block)]
    if len(matched) != 1:
        return None
    _, target_block = matched[0]
    cfg_list_id = _pbxproj_extract_attr(target_block, 'buildConfigurationList')
    if not cfg_list_id:
        return None
    cfg_lists = parsed.section('XCConfigurationList')
    build_configs = parsed.section('XCBuildConfiguration')
    file_refs = parsed.section('PBXFileReference')
    cfg_fp = _collect_config_list_fingerprint(
        cfg_list_id, cfg_lists=cfg_lists, build_configs=build_configs,
        file_refs=file_refs, app_path=app_path,
    )
    if not cfg_fp:
        return None

    sources_phases = parsed.section('PBXSourcesBuildPhase')
    headers_phases = parsed.section('PBXHeadersBuildPhase')
    frameworks_phases = parsed.section('PBXFrameworksBuildPhase')
    shell_phases = parsed.section('PBXShellScriptBuildPhase')
    build_files = parsed.section('PBXBuildFile')

    phase_ids = _pbxproj_parse_list_ids(target_block, 'buildPhases')
    source_phase_parts = []
    other_phase_parts = []
    for phase_id in phase_ids:
        if phase_id in sources_phases:
            phase_block = sources_phases[phase_id]
            source_phase_parts.append('SOURCES_PHASE\n' + phase_block)
            for bf_id in _pbxproj_parse_list_ids(phase_block, 'files'):
                bf_block = build_files.get(bf_id)
                if not bf_block:
                    return None
                source_phase_parts.append('BUILD_FILE\n' + bf_block)
                fr_id = _pbxproj_extract_attr(bf_block, 'fileRef')
                if fr_id:
                    fr_block = file_refs.get(fr_id)
                    if not fr_block:
                        return None
                    if _is_swift_file_ref_block(fr_block):
                        return None
                    source_phase_parts.append('FILE_REF\n' + fr_block)
        elif phase_id in headers_phases:
            other_phase_parts.append('HEADERS_PHASE\n' + headers_phases[phase_id])
        elif phase_id in frameworks_phases:
            other_phase_parts.append('FRAMEWORKS_PHASE\n' + frameworks_phases[phase_id])
        elif phase_id in shell_phases:
            other_phase_parts.append('SHELL_PHASE\n' + shell_phases[phase_id])
    if not source_phase_parts:
        return None
    parts = [
        'PROJECT_CONFIG\n' + project_fp,
        'TARGET\n' + target_block,
        'TARGET_CONFIG\n' + cfg_fp,
        *source_phase_parts,
        *other_phase_parts,
    ]
    prod_ref_id = _pbxproj_extract_attr(target_block, 'productReference')
    if prod_ref_id and prod_ref_id in file_refs:
        parts.append('PRODUCT_REF\n' + file_refs[prod_ref_id])
    return '\n---\n'.join(parts)


def _hash_optional_file(digest, base_dir, rel_path, *, dereference_within=None):
    candidate = Path(base_dir) / rel_path
    if candidate.is_symlink():
        raw_link = os.readlink(candidate)
        digest.update(os.fsencode(f'LINK {rel_path}\n{raw_link}\n'))
        if dereference_within is not None:
            resolved = candidate.resolve()
            if resolved.is_relative_to(dereference_within) and resolved.is_file():
                data = resolved.read_bytes()
                digest.update(os.fsencode(f'TARGET {rel_path}\n{len(data)}\n'))
                digest.update(data)
                digest.update(b'\n')
    elif candidate.is_file():
        data = candidate.read_bytes()
        digest.update(os.fsencode(f'FILE {rel_path}\n{len(data)}\n'))
        digest.update(data)
        digest.update(b'\n')
    else:
        digest.update(os.fsencode(f'ABSENT {rel_path}\n'))


def _hash_directory_files(digest, base_dir, *, prefix, suffixes=None, skip_dirs=(), dereference_within=None):
    skipped = set(skip_dirs)
    entries = []
    for root, dirs, files in os.walk(base_dir, followlinks=False, onerror=_raise_walk_error):
        dirs[:] = sorted(name for name in dirs if name not in skipped and not (Path(root) / name).is_symlink())
        for name in sorted(files):
            candidate = Path(root) / name
            rel = candidate.relative_to(base_dir).as_posix()
            if suffixes is not None:
                if candidate.suffix.lower() not in suffixes and name not in ('Podfile', 'CMakeLists.txt'):
                    continue
            entries.append((rel, candidate))
    entries.sort(key=lambda item: item[0])
    for rel, candidate in entries:
        if candidate.is_symlink():
            raw_link = os.readlink(candidate)
            digest.update(os.fsencode(f'LINK {prefix}/{rel}\n{raw_link}\n'))
            if dereference_within is not None:
                try:
                    resolved = candidate.resolve(strict=True)
                except OSError:
                    resolved = None
                if resolved is not None and resolved.is_relative_to(dereference_within) and resolved.is_file():
                    data = resolved.read_bytes()
                    digest.update(os.fsencode(f'TARGET {prefix}/{rel}\n{len(data)}\n'))
                    digest.update(data)
                    digest.update(b'\n')
        elif candidate.is_file():
            data = candidate.read_bytes()
            digest.update(os.fsencode(f'FILE {prefix}/{rel}\n{len(data)}\n'))
            digest.update(data)
            digest.update(b'\n')


def _prebuilt_driver_digests(driver):
    data = driver.read_bytes()
    actual = hashlib.sha256(data).hexdigest()
    normalized = re.sub(rb"(?m)^PREBUILT_COMPATIBILITY_REVISION_SHA256 = '[0-9a-f]{64}'$",
                        b"PREBUILT_COMPATIBILITY_REVISION_SHA256 = '" + b'0' * 64 + b"'", data)
    if hashlib.sha256(normalized).hexdigest() == PREBUILT_COMPATIBILITY_REVISION_SHA256:
        return actual, PREBUILT_COMPATIBLE_DRIVER_SHA256
    return actual, actual


def workflow_cache_driver_digest(driver, expected):
    # Actions hashFiles hashes the binary file digest again, even for one file.
    actual, compatible = _prebuilt_driver_digests(driver)
    if hashlib.sha256(bytes.fromhex(actual)).hexdigest() != expected:
        return expected
    return hashlib.sha256(bytes.fromhex(compatible)).hexdigest()


def compute_prebuilt_pod_shared_digest(*, app, env, xcode_version=None, clang_version=None,
                                       swiftc_version=None, sdk_version=None, pbxproj_text=None,
                                       driver_path=None, parsed=None):
    """Compute the post-pod-install shared native-input digest across toolchain, config, and all 6 pods."""
    app_path = Path(app)
    app_resolved = app_path.resolve()
    pbxproj = app_path / 'ios/Pods/Pods.xcodeproj/project.pbxproj'
    podfile_lock = app_path / 'ios/Podfile.lock'
    if (pbxproj.is_symlink() or not pbxproj.is_file() or
            podfile_lock.is_symlink() or not podfile_lock.is_file()):
        return None
    driver = Path(driver_path) if driver_path is not None else Path(__file__)
    if driver.is_symlink() or not driver.is_file():
        return None
    if parsed is None:
        if pbxproj_text is None:
            pbxproj_text = pbxproj.read_text(encoding='utf-8', errors='replace')
        parsed = _PrebuiltPodsProject(pbxproj_text, app_path)
    project_fp = parsed.project_fingerprint
    if not project_fp:
        return None

    probes = {name: command for name, value, command in (
        ('xcode', xcode_version, ['xcodebuild', '-version']),
        ('clang', clang_version, ['xcrun', 'clang', '--version']),
        ('swiftc', swiftc_version, ['xcrun', 'swiftc', '--version']),
        ('sdk', sdk_version, ['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-version']),
    ) if value is None}
    try:
        probed = dict(zip(probes, (value.strip() for value in
                                   parallel_captures(probes.values(), cwd=app_path, env=env))))
    except (OSError, subprocess.SubprocessError):
        return None
    xcode_version = probed.get('xcode', xcode_version)
    clang_version = probed.get('clang', clang_version)
    swiftc_version = probed.get('swiftc', swiftc_version)
    sdk_version = probed.get('sdk', sdk_version)
    if not (xcode_version and clang_version and swiftc_version and sdk_version):
        return None

    flavor = env.get('EXPO_PRECOMPILED_FLAVOR', 'release') if env is not None else 'release'
    digest = hashlib.sha256()
    digest.update(os.fsencode(
        f'PREBUILT_POD_SHARED_SCHEMA={PREBUILT_POD_HASH_SCHEMA}\n'
        'ARCHS=arm64\n'
        'CONFIGURATION=Release\n'
        f'EXPO_PRECOMPILED_FLAVOR={flavor}\n'
        f'XCODE_VERSION={xcode_version}\n'
        f'CLANG_VERSION={clang_version}\n'
        f'SWIFTC_VERSION={swiftc_version}\n'
        f'SDK_VERSION={sdk_version}\n'
        f'DRIVER_SHA256={_prebuilt_driver_digests(driver)[1]}\n'
        f'PODFILE_LOCK_SHA256={sha256(podfile_lock)}\n'
        'PROJECT_PBXPROJ\n'
        f'{project_fp}\n'
    ))

    for rel_file in (
        'ios/Podfile',
        'ios/Podfile.properties.json',
        'app.json',
        'app.config.ts',
        'app.config.js',
        'app.config.cjs',
        'app.config.mjs',
        'scripts/ship-config.cjs',
        'ios/Pods/React-Core-prebuilt/React-VFS.yaml',
    ):
        _hash_optional_file(digest, app_path, rel_file)

    # Local config plugins and local native module descriptors/podspecs.
    for extra_dir in ('modules', 'plugins'):
        target_dir = app_path / extra_dir
        if target_dir.is_dir() and not target_dir.is_symlink():
            _hash_directory_files(
                digest, target_dir, prefix=extra_dir,
                suffixes=frozenset({'.podspec', '.json', '.js', '.cjs', '.mjs', '.ts'}),
                skip_dirs=('node_modules', '.git', 'build'),
            )
        else:
            digest.update(os.fsencode(f'ABSENT_DIR {extra_dir}\n'))

    # Shared generated ReactCodegen headers + CocoaPods public/private headers & support files.
    headers_dir = app_path / 'ios/Pods/Headers'
    if headers_dir.is_dir() and not headers_dir.is_symlink():
        _hash_directory_files(
            digest, headers_dir, prefix='Pods/Headers', suffixes=None,
            skip_dirs=('.git',), dereference_within=app_resolved,
        )
    else:
        digest.update(b'ABSENT_DIR Pods/Headers\n')

    local_podspecs = app_path / 'ios/Pods/Local Podspecs'
    if local_podspecs.is_dir() and not local_podspecs.is_symlink():
        _hash_directory_files(digest, local_podspecs, prefix='Pods/Local Podspecs', suffixes=None)
    else:
        digest.update(b'ABSENT_DIR Pods/Local Podspecs\n')

    # Cross-pod dependency closure across all 6 prebuilt targets (e.g. RNSVG -> ReactCodegen
    # Props.h, RNReanimated -> RNWorklets StableApi.h).
    for pod_name in PREBUILT_PODS:
        support_dir = app_path / 'ios/Pods/Target Support Files' / pod_name
        if support_dir.is_dir() and not support_dir.is_symlink():
            _hash_directory_files(digest, support_dir, prefix=f'Target Support Files/{pod_name}')
        else:
            digest.update(os.fsencode(f'ABSENT_DIR Target Support Files/{pod_name}\n'))
        source_rel = PREBUILT_POD_SOURCE_DIRS[pod_name]
        source_dir = app_path / source_rel
        if source_dir.is_dir() and not source_dir.is_symlink():
            if pod_name == 'ReactCodegen':
                _hash_directory_files(
                    digest, source_dir, prefix=source_rel, suffixes=None,
                    skip_dirs=('node_modules', '.git'),
                )
            else:
                _hash_directory_files(
                    digest, source_dir, prefix=source_rel,
                    suffixes=PREBUILT_POD_NATIVE_SUFFIXES,
                    skip_dirs=('node_modules', '.git', 'android'),
                )
        else:
            digest.update(os.fsencode(f'ABSENT_DIR {source_rel}\n'))
    return digest.hexdigest()


def compute_prebuilt_pod_hash(pod_name, *, app, env, xcode_version=None, clang_version=None,
                              swiftc_version=None, sdk_version=None, pbxproj_text=None,
                              shared_digest=None, driver_path=None, parsed=None):
    """Compute a deterministic SHA-256 build hash for a pure-C/C++ static-library pod."""
    source_rel = PREBUILT_POD_SOURCE_DIRS.get(pod_name)
    if not source_rel:
        return None
    app_path = Path(app)
    pbxproj = app_path / 'ios/Pods/Pods.xcodeproj/project.pbxproj'
    podfile_lock = app_path / 'ios/Podfile.lock'
    support_dir = app_path / 'ios/Pods/Target Support Files' / pod_name
    source_dir = app_path / source_rel
    if (pbxproj.is_symlink() or not pbxproj.is_file() or
            podfile_lock.is_symlink() or not podfile_lock.is_file() or
            support_dir.is_symlink() or not support_dir.is_dir() or
            source_dir.is_symlink() or not source_dir.is_dir()):
        return None
    if parsed is None and pbxproj_text is None:
        pbxproj_text = pbxproj.read_text(encoding='utf-8', errors='replace')
    target_fingerprint = _extract_pbxproj_target_fingerprint(
        pbxproj_text, pod_name, app_path=app_path, parsed=parsed)
    if not target_fingerprint:
        return None
    if shared_digest is None:
        shared_digest = compute_prebuilt_pod_shared_digest(
            app=app_path, env=env, xcode_version=xcode_version,
            clang_version=clang_version, swiftc_version=swiftc_version,
            sdk_version=sdk_version, pbxproj_text=pbxproj_text,
            driver_path=driver_path, parsed=parsed,
        )
    if not shared_digest or not re.fullmatch('[0-9a-f]{64}', shared_digest):
        return None

    digest = hashlib.sha256()
    digest.update(os.fsencode(
        f'PREBUILT_POD_HASH_SCHEMA={PREBUILT_POD_HASH_SCHEMA}\n'
        f'POD_NAME={pod_name}\n'
        f'SHARED_DIGEST={shared_digest}\n'
        'PBXPROJ_TARGET_BLOCK\n'
        f'{target_fingerprint}\n'
    ))
    return digest.hexdigest()


def _is_bsd_archive(path):
    try:
        with _open_regular_nofollow(Path(path)) as (stream, _):
            return stream.read(len(BSD_ARCHIVE_MAGIC)) == BSD_ARCHIVE_MAGIC
    except (OSError, RuntimeError):
        return False


def _validate_prebuilt_pod_generation(gen_dir, *, pod_name, expected_hash):
    """Verify an immutable prebuilt-pods/<Pod>/<build-hash>/ generation directory."""
    if gen_dir.is_symlink() or not gen_dir.is_dir():
        return None
    manifest_path = gen_dir / 'manifest.json'
    archive = gen_dir / f'lib{pod_name}.a'
    if (manifest_path.is_symlink() or not manifest_path.is_file() or
            archive.is_symlink() or not archive.is_file()):
        return None
    try:
        with _open_regular_nofollow(manifest_path) as (stream, _):
            meta = json.loads(stream.read().decode('utf-8'))
    except (OSError, RuntimeError, UnicodeDecodeError, json.JSONDecodeError):
        return None
    if not isinstance(meta, dict):
        return None
    expected_sha = meta.get('archive_sha256')
    size_bytes = meta.get('size_bytes')
    if (meta.get('schema') != PREBUILT_POD_MANIFEST_SCHEMA or
            meta.get('pod') != pod_name or
            meta.get('build_hash') != expected_hash or
            meta.get('stripped') is not True or
            type(size_bytes) is not int or size_bytes <= 0 or
            not isinstance(expected_sha, str) or
            not re.fullmatch('[0-9a-f]{64}', expected_sha)):
        return None
    try:
        st = os.lstat(archive)
        if not stat.S_ISREG(st.st_mode) or st.st_size != size_bytes:
            return None
        if not _is_bsd_archive(archive) or sha256(archive) != expected_sha:
            return None
    except OSError:
        return None
    return archive.resolve()


def _prune_old_prebuilt_generations(pod_dir, *, keep_hash):
    for entry in sorted(pod_dir.iterdir()):
        if entry.name == keep_hash or entry.is_symlink():
            continue
        try:
            if entry.is_dir():
                shutil.rmtree(entry)
            else:
                entry.unlink()
        except OSError:
            pass


def patch_pods_xcodeproj_for_prebuilt(*, app, hit_archives, env, output):
    """Replace Compile/Libtool sources on verified hit pod targets with copy-from-cache script phases."""
    if not hit_archives:
        return
    pbxproj = Path(app) / 'ios/Pods/Pods.xcodeproj/project.pbxproj'
    if pbxproj.is_symlink() or not pbxproj.is_file():
        raise RuntimeError('refusing missing or symlinked Pods project.pbxproj')
    payload = {}
    for pod_name, archive_path in hit_archives.items():
        quoted = shlex.quote(str(archive_path))
        payload[pod_name] = {
            'archive': str(archive_path),
            'script': (
                'set -e\n'
                'mkdir -p "$BUILT_PRODUCTS_DIR/$(dirname "$EXECUTABLE_PATH")"\n'
                f'cp -c {quoted} "$BUILT_PRODUCTS_DIR/$EXECUTABLE_PATH" 2>/dev/null || '
                f'cp -f {quoted} "$BUILT_PRODUCTS_DIR/$EXECUTABLE_PATH"\n'
            ),
        }
    generated_parent = Path(app) / PREBUILT_POD_SOURCE_DIRS['ReactCodegen']
    generated = generated_parent / 'ReactCodegen'
    skip_specs = ('ReactCodegen' in hit_archives and not generated.is_symlink()
                  and not generated_parent.is_symlink() and generated.is_dir()
                  and any(entry.is_file() and not entry.is_symlink() for entry in generated.iterdir()))
    plan = {'hits': payload, 'skipGenerateSpecs': skip_specs}
    run(['node', '-e', PREBUILT_PODS_PATCH_SCRIPT, str(pbxproj), json.dumps(plan)],
        cwd=app, env=env, log=output / 'prebuilt-pods-patch.log', timeout=30)


def restore_prebuilt_pods_cache(*, app, cache, env, xcode_version=None, sdk=None, output, manifest):
    """Verify immutable prebuilt-pod generations independently per pod and patch Pods.xcodeproj for hits."""
    app_path = Path(app)
    pbxproj = app_path / 'ios/Pods/Pods.xcodeproj/project.pbxproj'
    pbxproj_text = pbxproj.read_text(encoding='utf-8', errors='replace') if (
        pbxproj.is_file() and not pbxproj.is_symlink()) else None
    shared_digest = None
    parsed = None
    if pbxproj_text is not None:
        parsed = _PrebuiltPodsProject(pbxproj_text, app_path)
        shared_digest = compute_prebuilt_pod_shared_digest(
            app=app_path, env=env, xcode_version=xcode_version,
            sdk_version=sdk, parsed=parsed,
        )
    pods_cache_root = Path(cache) / 'prebuilt-pods'
    pod_hashes = {}
    verified_hits = {}
    for pod_name in PREBUILT_PODS:
        expected_hash = compute_prebuilt_pod_hash(
            pod_name, app=app_path, env=env, xcode_version=xcode_version,
            sdk_version=sdk, shared_digest=shared_digest, parsed=parsed,
        ) if shared_digest else None
        pod_hashes[pod_name] = expected_hash
        if not expected_hash or not re.fullmatch('[0-9a-f]{64}', expected_hash):
            continue
        if pods_cache_root.is_symlink() or not pods_cache_root.is_dir():
            continue
        pod_dir = pods_cache_root / pod_name
        if pod_dir.is_symlink() or not pod_dir.is_dir():
            continue
        gen_dir = pod_dir / expected_hash
        verified = _validate_prebuilt_pod_generation(gen_dir, pod_name=pod_name, expected_hash=expected_hash)
        if verified is not None:
            verified_hits[pod_name] = verified

    hit_pods = set()
    if verified_hits:
        try:
            patch_pods_xcodeproj_for_prebuilt(app=app_path, hit_archives=verified_hits, env=env, output=output)
            hit_pods = set(verified_hits)
        except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
            print('prebuilt-pods patch fallback: ' + str(exc), flush=True)
            manifest.setdefault('cache', {})['prebuilt_pods_patch_error'] = str(exc)

    cache_manifest = manifest.setdefault('cache', {})
    cache_manifest['prebuilt_pods_hits'] = len(hit_pods)
    cache_manifest['prebuilt_pods_misses'] = len(PREBUILT_PODS) - len(hit_pods)
    return pod_hashes, hit_pods


def save_prebuilt_pods_cache(*, derived, cache, pod_hashes, hit_pods, cwd, env, output, manifest):
    """Strip debug symbols (-S) and atomically publish immutable prebuilt-pods/<Pod>/<hash>/ generations."""
    pods_cache_root = Path(cache) / 'prebuilt-pods'
    if pods_cache_root.is_symlink():
        manifest.setdefault('cache', {})['prebuilt_pods_saved'] = 0
        return 0
    pods_cache_root.mkdir(parents=True, exist_ok=True)
    saved = 0
    for pod_name in PREBUILT_PODS:
        if pod_name in hit_pods:
            continue
        build_hash = pod_hashes.get(pod_name)
        if not build_hash or not re.fullmatch('[0-9a-f]{64}', build_hash):
            continue
        built_archive = Path(derived) / 'Build/Products/Release-iphonesimulator' / pod_name / f'lib{pod_name}.a'
        if built_archive.is_symlink() or not built_archive.is_file() or not _is_bsd_archive(built_archive):
            continue
        pod_dir = pods_cache_root / pod_name
        if pod_dir.is_symlink():
            continue
        pod_dir.mkdir(parents=True, exist_ok=True)
        gen_dir = pod_dir / build_hash
        if gen_dir.is_symlink():
            continue
        if gen_dir.exists():
            if _validate_prebuilt_pod_generation(gen_dir, pod_name=pod_name, expected_hash=build_hash) is not None:
                _prune_old_prebuilt_generations(pod_dir, keep_hash=build_hash)
                continue
            corrupt_dir = pod_dir / f'.corrupt-{build_hash[:12]}-{os.getpid()}'
            if corrupt_dir.exists():
                shutil.rmtree(corrupt_dir, ignore_errors=True)
            os.replace(gen_dir, corrupt_dir)
            shutil.rmtree(corrupt_dir, ignore_errors=True)
        staged_dir = Path(tempfile.mkdtemp(prefix=f'.{build_hash[:12]}.staging-', dir=pod_dir))
        try:
            staged_archive = staged_dir / f'lib{pod_name}.a'
            shutil.copyfile(built_archive, staged_archive)
            os.chmod(staged_archive, 0o644)
            run(['xcrun', 'strip', '-S', str(staged_archive)], cwd=cwd, env=env,
                log=output / 'prebuilt-pods-strip.log', timeout=60)
            size_bytes = staged_archive.stat().st_size
            if not _is_bsd_archive(staged_archive) or size_bytes <= 0:
                raise RuntimeError('stripped archive invalid for ' + pod_name)
            archive_sha = sha256(staged_archive)
            os.chmod(staged_archive, 0o644)
            gen_manifest = {
                'schema': PREBUILT_POD_MANIFEST_SCHEMA,
                'pod': pod_name,
                'build_hash': build_hash,
                'archive_sha256': archive_sha,
                'size_bytes': size_bytes,
                'stripped': True,
            }
            manifest_file = staged_dir / 'manifest.json'
            manifest_file.write_text(json.dumps(gen_manifest, indent=2, sort_keys=True) + '\n', encoding='utf-8')
            os.chmod(manifest_file, 0o644)
            os.chmod(staged_dir, 0o755)
            # Single atomic directory rename publishes lib<Pod>.a and manifest.json together.
            os.replace(staged_dir, gen_dir)
            staged_dir = None
            _prune_old_prebuilt_generations(pod_dir, keep_hash=build_hash)
            saved += 1
        except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
            print(f'prebuilt-pods save skipped for {pod_name}: {exc}', flush=True)
        finally:
            if staged_dir is not None and staged_dir.exists():
                shutil.rmtree(staged_dir, ignore_errors=True)
    manifest.setdefault('cache', {})['prebuilt_pods_saved'] = saved
    return saved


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
    """Keep ExpoModulesJSI's nested xcodebuild arm64-only, dwarf, job-bounded, and RN_ROOT-canonical."""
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
    updated = text.replace(target, replacement, 1)
    # Canonicalize RN_ROOT fallback so .build-hash matches whether or not `node` is on Xcode's PATH.
    rn_fallback = '|| echo "${PODS_ROOT}/../../node_modules/react-native")"'
    if rn_fallback in updated:
        updated = updated.replace(
            rn_fallback,
            '|| (cd "${PODS_ROOT}/../../node_modules/react-native" && pwd))"',
            1,
        )
    mode = script.stat().st_mode & 0o777
    script.write_text(updated, encoding='utf-8')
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


def _is_thin_macho_arm64_simulator(data, offset, size):
    if offset < 0 or size < 32 or offset + size > len(data):
        return False
    magic, cputype, _cpusubtype, _filetype, ncmds, sizeofcmds, _flags, _reserved = struct.unpack_from(
        '<8I', data, offset
    )
    if magic != 0xfeedfacf or cputype != MACHO_CPU_TYPE_ARM64:
        return False
    if ncmds == 0 or ncmds > 4096 or 32 + sizeofcmds > size:
        return False
    cursor = offset + 32
    end = cursor + sizeofcmds
    saw_sim_platform = False
    for _ in range(ncmds):
        if cursor + 8 > end:
            return False
        cmd, cmdsize = struct.unpack_from('<II', data, cursor)
        if cmdsize < 8 or cursor + cmdsize > end:
            return False
        if cmd == MACHO_LC_BUILD_VERSION:
            if cmdsize < 12:
                return False
            platform = struct.unpack_from('<I', data, cursor + 8)[0]
            if platform != MACHO_PLATFORM_IOSSIMULATOR:
                return False
            saw_sim_platform = True
        elif cmd == 0x24:  # LC_VERSION_MIN_IPHONEOS (device iOS, not simulator)
            return False
        cursor += cmdsize
    return saw_sim_platform


def _is_bsd_archive_arm64_simulator(data, offset, size):
    if offset < 0 or size < len(BSD_ARCHIVE_MAGIC) or offset + size > len(data):
        return False
    if data[offset:offset + len(BSD_ARCHIVE_MAGIC)] != BSD_ARCHIVE_MAGIC:
        return False
    cursor = offset + len(BSD_ARCHIVE_MAGIC)
    end = offset + size
    saw_macho = False
    while cursor + 60 <= end:
        header = data[cursor:cursor + 60]
        if header[58:60] != b'`\n':
            return False
        raw_name = header[0:16].decode('ascii', errors='replace').rstrip()
        try:
            member_size = int(header[48:58].decode('ascii').strip())
        except ValueError:
            return False
        body_start = cursor + 60
        body_end = body_start + member_size
        if member_size < 0 or body_end > end:
            return False
        name = raw_name
        payload_start = body_start
        if raw_name.startswith('#1/'):
            try:
                name_len = int(raw_name[3:])
            except ValueError:
                return False
            if name_len < 0 or body_start + name_len > body_end:
                return False
            name = data[body_start:body_start + name_len].rstrip(b'\0').decode('ascii', errors='replace')
            payload_start = body_start + name_len
        payload_size = body_end - payload_start
        if not (name.startswith('__.SYMDEF') or name in ('/', '//')):
            if payload_size >= 4 and struct.unpack_from('<I', data, payload_start)[0] == 0xfeedfacf:
                if not _is_thin_macho_arm64_simulator(data, payload_start, payload_size):
                    return False
                saw_macho = True
        cursor = body_end + (member_size & 1)
    return saw_macho


def _parse_arm64_simulator_binary(data):
    if len(data) < 8:
        return False
    if data.startswith(BSD_ARCHIVE_MAGIC):
        return _is_bsd_archive_arm64_simulator(data, 0, len(data))
    magic_le = struct.unpack_from('<I', data, 0)[0]
    if magic_le == 0xfeedfacf:
        return _is_thin_macho_arm64_simulator(data, 0, len(data))
    magic_be = struct.unpack_from('>I', data, 0)[0]
    if magic_be in (0xcafebabe, 0xcafebabf):
        nfat_arch = struct.unpack_from('>I', data, 4)[0]
        if not 0 < nfat_arch <= 32:
            return False
        entry_size = 20 if magic_be == 0xcafebabe else 32
        if 8 + nfat_arch * entry_size > len(data):
            return False
        for idx in range(nfat_arch):
            pos = 8 + idx * entry_size
            if magic_be == 0xcafebabe:
                cputype, _sub, slice_off, slice_size, _align = struct.unpack_from('>IIIII', data, pos)
            else:
                cputype, _sub, slice_off, slice_size, _align, _res = struct.unpack_from('>IIQQII', data, pos)
            if cputype == MACHO_CPU_TYPE_ARM64:
                if (_is_thin_macho_arm64_simulator(data, slice_off, slice_size) or
                        _is_bsd_archive_arm64_simulator(data, slice_off, slice_size)):
                    return True
        return False
    return False


def _verify_arm64_simulator_slice(binary, *, cwd=None, env=None):
    """Verify binary is an arm64 iOS Simulator Mach-O / archive slice (plus lipo -archs on macOS)."""
    try:
        with _open_regular_nofollow(Path(binary)) as (stream, st):
            if st.st_size <= 0 or st.st_size > 256 * 1024 * 1024:
                return False
            data = stream.read()
    except (OSError, RuntimeError):
        return False
    if not _parse_arm64_simulator_binary(data):
        return False
    if sys.platform == 'darwin':
        try:
            archs = capture(
                ['xcrun', 'lipo', '-archs', str(binary)],
                cwd=cwd or Path(binary).parent,
                env=env if env is not None else os.environ.copy(),
            ).split()
        except (OSError, subprocess.SubprocessError):
            return False
        if 'arm64' not in archs:
            return False
    return True


def _build_regular_file_manifest(root_dir):
    root = Path(root_dir)
    if root.is_symlink() or not root.is_dir():
        raise RuntimeError('manifest root is missing or symlink: ' + str(root))
    entries = []
    for walk_root, dirs, files in os.walk(root, followlinks=False, onerror=_raise_walk_error):
        for name in sorted(dirs):
            if (Path(walk_root) / name).is_symlink():
                raise RuntimeError('refusing symlink directory in cached tree: ' + name)
        dirs[:] = sorted(dirs)
        for name in sorted(files):
            candidate = Path(walk_root) / name
            if candidate.is_symlink():
                raise RuntimeError('refusing symlink file in cached tree: ' + name)
            with _open_regular_nofollow(candidate) as (stream, st):
                digest = hashlib.sha256()
                for block in iter(lambda: stream.read(1024 * 1024), b''):
                    digest.update(block)
            entries.append({
                'path': candidate.relative_to(root).as_posix(),
                'sha256': digest.hexdigest(),
                'size_bytes': st.st_size,
            })
    entries.sort(key=lambda item: item['path'])
    return entries


def _verify_regular_file_manifest(root_dir, expected_entries):
    root = Path(root_dir)
    if root.is_symlink() or not root.is_dir():
        return False
    if not isinstance(expected_entries, list) or not expected_entries:
        return False
    expected_map = {}
    for item in expected_entries:
        if not isinstance(item, dict):
            return False
        rel = item.get('path')
        digest = item.get('sha256')
        size_bytes = item.get('size_bytes')
        if (not isinstance(rel, str) or not rel or rel.startswith('/') or
                '..' in PurePosixPath(rel).parts or rel in expected_map or
                not isinstance(digest, str) or not re.fullmatch('[0-9a-f]{64}', digest) or
                type(size_bytes) is not int or size_bytes < 0):
            return False
        expected_map[rel] = (digest, size_bytes)
    try:
        actual_entries = _build_regular_file_manifest(root)
    except (OSError, RuntimeError):
        return False
    if len(actual_entries) != len(expected_map):
        return False
    for entry in actual_entries:
        expected = expected_map.get(entry['path'])
        if expected != (entry['sha256'], entry['size_bytes']):
            return False
    return True


def _validate_cached_expo_modules_jsi(cached_entry, *, expected_hash, cwd, env):
    if cached_entry.is_symlink() or not cached_entry.is_dir():
        return None
    manifest_path = cached_entry / 'manifest.json'
    cached_slice = cached_entry / 'slice'
    if (manifest_path.is_symlink() or not manifest_path.is_file() or
            cached_slice.is_symlink() or not cached_slice.is_dir()):
        return None
    try:
        with _open_regular_nofollow(manifest_path) as (stream, _):
            meta = json.loads(stream.read().decode('utf-8'))
    except (OSError, RuntimeError, UnicodeDecodeError, json.JSONDecodeError):
        return None
    if not isinstance(meta, dict):
        return None
    if (meta.get('schema') != EXPO_MODULES_JSI_MANIFEST_SCHEMA or
            meta.get('slice_id') != EXPO_MODULES_JSI_SLICE_ID or
            meta.get('build_hash') != expected_hash):
        return None
    if not _verify_regular_file_manifest(cached_slice, meta.get('files')):
        return None
    cached_hash_file = cached_slice / '.build-hash'
    cached_binary = cached_slice / 'ExpoModulesJSI.framework/ExpoModulesJSI'
    if (cached_hash_file.is_symlink() or not cached_hash_file.is_file() or
            cached_binary.is_symlink() or not cached_binary.is_file()):
        return None
    try:
        if cached_hash_file.read_text(encoding='utf-8').strip() != expected_hash:
            return None
    except OSError:
        return None
    if not _verify_arm64_simulator_slice(cached_binary, cwd=cwd, env=env):
        return None
    return cached_slice


def restore_expo_modules_jsi_cache(*, app, cache, env, output, manifest):
    """Restore prebuilt ExpoModulesJSI simulator slice only on full manifest + arm64 + hash match."""
    expected_hash = compute_expo_modules_jsi_hash(app=app, env=env, output=output)
    cached_entry = Path(cache) / 'expo-modules-jsi' / EXPO_MODULES_JSI_SLICE_ID
    if expected_hash and re.fullmatch('[0-9a-f]{64}', expected_hash):
        cached_slice = _validate_cached_expo_modules_jsi(
            cached_entry, expected_hash=expected_hash, cwd=app, env=env
        )
        if cached_slice is not None:
            target_slice = (Path(app) / 'node_modules/expo-modules-jsi/apple/Products/ExpoModulesJSI.xcframework'
                            / EXPO_MODULES_JSI_SLICE_ID)
            try:
                replaced = replace_regular_tree(cached_slice, target_slice)
            except OSError as exc:
                print('expo-modules-jsi restore fallback: ' + str(exc), flush=True)
                replaced = False
            if replaced:
                manifest.setdefault('cache', {})['expo_modules_jsi_cache'] = 'hit'
                return True
    manifest.setdefault('cache', {})['expo_modules_jsi_cache'] = 'miss'
    return False


def save_expo_modules_jsi_cache(*, app, cache, env=None):
    """Persist built ExpoModulesJSI simulator slice atomically with full regular-file manifest."""
    built_slice = (Path(app) / 'node_modules/expo-modules-jsi/apple/Products/ExpoModulesJSI.xcframework'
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
    if not _verify_arm64_simulator_slice(built_binary, cwd=app, env=env):
        return False
    cache_root = Path(cache) / 'expo-modules-jsi'
    if cache_root.is_symlink():
        return False
    cache_root.mkdir(parents=True, exist_ok=True)
    cached_entry = cache_root / EXPO_MODULES_JSI_SLICE_ID
    if cached_entry.is_symlink():
        return False
    if _validate_cached_expo_modules_jsi(cached_entry, expected_hash=built_hash, cwd=app, env=env) is not None:
        return False
    staging = Path(tempfile.mkdtemp(prefix='.' + EXPO_MODULES_JSI_SLICE_ID + '.new-', dir=cache_root))
    backup = None
    try:
        staged_slice = staging / 'slice'
        copied = copy_regular_tree(built_slice, staged_slice)
        if copied <= 0:
            raise RuntimeError('empty ExpoModulesJSI slice copy')
        files_manifest = _build_regular_file_manifest(staged_slice)
        meta = {
            'schema': EXPO_MODULES_JSI_MANIFEST_SCHEMA,
            'slice_id': EXPO_MODULES_JSI_SLICE_ID,
            'build_hash': built_hash,
            'files': files_manifest,
        }
        manifest_path = staging / 'manifest.json'
        manifest_path.write_text(json.dumps(meta, indent=2, sort_keys=True) + '\n', encoding='utf-8')
        os.chmod(manifest_path, 0o644)
        os.chmod(staging, 0o755)
        if cached_entry.exists():
            backup = cache_root / ('.' + EXPO_MODULES_JSI_SLICE_ID + '.old-' + str(os.getpid()))
            if backup.exists():
                shutil.rmtree(backup)
            os.replace(cached_entry, backup)
        os.replace(staging, cached_entry)
        staging = None
        if backup is not None and backup.exists():
            shutil.rmtree(backup, ignore_errors=True)
        return True
    except (OSError, RuntimeError) as exc:
        print('expo-modules-jsi save skipped: ' + str(exc), flush=True)
        if staging is not None and staging.exists():
            shutil.rmtree(staging, ignore_errors=True)
        if backup is not None and backup.exists() and not cached_entry.exists():
            try:
                os.replace(backup, cached_entry)
            except OSError:
                pass
        return False


def compute_metro_cache_namespace(app):
    """Namespace Metro transforms by lockfile + Babel/Metro/Expo config so edits never hit stale entries."""
    app_path = Path(app)
    digest = hashlib.sha256()
    digest.update(os.fsencode(f'METRO_CACHE_NAMESPACE_SCHEMA={METRO_CACHE_NAMESPACE_SCHEMA}\n'))
    rel_candidates = ['package-lock.json', 'app.json', 'scripts/ship-config.cjs']
    for pattern in ('babel.config.*', 'metro.config.*', 'app.config.*'):
        rel_candidates.extend(sorted(
            p.relative_to(app_path).as_posix()
            for p in app_path.glob(pattern)
            if p.is_file() or p.is_symlink()
        ))
    seen = set()
    for rel in rel_candidates:
        if rel in seen:
            continue
        seen.add(rel)
        _hash_optional_file(digest, app_path, rel)
    return digest.hexdigest()[:16]


def _prune_stale_metro_namespaces(metro_root, *, keep_namespace):
    if metro_root.is_symlink() or not metro_root.is_dir():
        return
    for entry in sorted(metro_root.iterdir()):
        if entry.name == keep_namespace or entry.is_symlink():
            continue
        try:
            if entry.is_dir():
                shutil.rmtree(entry)
            else:
                entry.unlink()
        except OSError:
            pass


def metro_cache_allowed(*, cache, mode, manifest, env):
    # Binary transforms can embed the launch origin even when a byte scan cannot find it.
    if not cache or mode != 'launch' or manifest.get('api_url') != 'http://127.0.0.1:9':
        return False
    expo_public = {key: value for key, value in env.items() if key.startswith('EXPO_PUBLIC_')}
    return expo_public == {'EXPO_PUBLIC_FORM_API_URL': manifest['api_url']}


def _metro_regular_files(root):
    if not stat.S_ISDIR(root.lstat().st_mode):
        raise ValueError('Metro cache root is not a directory')
    for folder, dirs, files in os.walk(root, followlinks=False, onerror=_raise_walk_error):
        for name in dirs:
            if not stat.S_ISDIR((Path(folder) / name).lstat().st_mode):
                raise ValueError('Metro cache contains a non-directory entry')
        for name in files:
            path = Path(folder) / name
            if not stat.S_ISREG(path.lstat().st_mode):
                raise ValueError('Metro cache contains a non-regular file')
            yield path


def copy_metro_tree(source, destination):
    staging = destination.with_name('metro-cache-staging')
    if os.path.lexists(staging) or os.path.lexists(destination):
        return 0
    try:
        if source.parent.is_symlink():
            return 0
        count = sum(1 for _ in _metro_regular_files(source))
        if not count:
            return 0
        if sys.platform == 'darwin':
            subprocess.run(['/bin/cp', '-cR', '-P', str(source), str(staging)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=120)
        else:
            shutil.copytree(source, staging, symlinks=True)
        # A link introduced during the copy must never reach Metro, even with cp -P.
        if sum(1 for _ in _metro_regular_files(staging)) != count:
            raise ValueError('incomplete Metro cache copy')
        os.replace(staging, destination)
        return count
    except (OSError, ValueError, subprocess.SubprocessError):
        try:
            if not staging.is_symlink() and staging.is_dir():
                shutil.rmtree(staging)
            else:
                staging.unlink(missing_ok=True)
        except OSError:
            pass
        return 0


def prepare_metro_cache(*, app, scratch, cache, mode, cache_mode, manifest, env, real_node):
    if not cache and mode != 'e2e':
        return real_node, None
    metrics = manifest.setdefault('cache', {})
    metrics['metro_cache'] = 'disabled'
    if not real_node or not metro_cache_allowed(cache=cache, mode=mode, manifest=manifest, env=env):
        return real_node, None
    namespace = compute_metro_cache_namespace(app)
    metro_root = cache / 'metro-cache'
    source = metro_root / namespace
    destination = scratch / 'metro-cache'
    metrics.update(metro_cache='cold', metro_cache_namespace=namespace, metro_cache_restored_files=0)
    if os.path.lexists(destination):
        return real_node, None
    try:
        if os.path.lexists(metro_root):
            if not stat.S_ISDIR(metro_root.lstat().st_mode):
                return real_node, None
        elif cache_mode == 'write':
            metro_root.mkdir(parents=True)
    except OSError:
        return real_node, None
    if os.path.lexists(source):
        restored = copy_metro_tree(source, destination)
        if not restored:
            return real_node, None
        metrics.update(metro_cache='warm', metro_cache_restored_files=restored)
    # A new launch seed also needs the shim to direct Metro output into owned scratch.
    node = write_node_metro_shim(scratch=scratch, real_node=real_node)
    return str(node), source if cache_mode == 'write' else None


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


def api_install_env(env, cache):
    """Environment for the E2E API ``npm ci`` and which npm cache backs it.

    E2E restores the API tarballs into a dedicated read-only ``api-npm`` cache so the API and app
    installs do not contend on one cache directory. A missing, symlinked or non-directory
    ``api-npm`` falls back to the shared ``npm`` cache, and without a cache root the scratch cache
    already present in ``env`` is kept. The caller's environment is never mutated.
    """
    api_env = env.copy()
    if cache is None:
        return api_env, 'scratch'
    api_npm = cache / 'api-npm'
    if api_npm.is_dir() and not api_npm.is_symlink():
        api_env['npm_config_cache'] = str(api_npm)
        return api_env, 'api-npm'
    api_env['npm_config_cache'] = str(cache / 'npm')
    return api_env, 'npm'


# Verified Native Shell: Form.app minus the JS bundle and assets that
# react-native-xcode.sh writes. Layer 1 is the workflow's exact cache key;
# Layer 2 is the deep fingerprint below. The trusted seed packs, proves and
# publishes shells; a read-only consumer may reuse one only after
# restore_verified_native_shell re-proves every condition, and then always
# compiles main.jsbundle and assets/ fresh from this source. Any mismatch falls
# back to the full pod install + xcodebuild path in the same invocation.
NATIVE_SHELL_SCHEMA = 'lift-ios-shell/v1'
NATIVE_SHELL_TAR = 'shell.tar.gz'
NATIVE_SHELL_SHA = 'shell.sha256'
NATIVE_SHELL_META = 'metadata.json'
NATIVE_SHELL_FILES = (NATIVE_SHELL_TAR, NATIVE_SHELL_SHA, NATIVE_SHELL_META)
NATIVE_SHELL_STRIPPED_FILES = ('main.jsbundle', 'main.jsbundle.map')
NATIVE_SHELL_STRIPPED_DIRS = ('assets',)
NATIVE_SHELL_BUNDLE_PHASE = 'Bundle React Native code and images'
NATIVE_SHELL_SHELLS = ('/bin/sh', '/bin/bash')
NATIVE_SHELL_HERMESC = 'node_modules/hermes-compiler/hermesc/osx-bin/hermesc'
# (path, required): the scripts the bundle phase runs to recompose a shell.
NATIVE_SHELL_BUNDLE_SCRIPTS = (
    ('node_modules/react-native/scripts/react-native-xcode.sh', True),
    ('node_modules/react-native/scripts/node-binary.sh', False),
    ('node_modules/react-native/scripts/xcode/with-environment.sh', False),
    ('node_modules/expo-constants/scripts/get-app-config-ios.sh', False),
)
NATIVE_SHELL_BUNDLE_TIMEOUT_SECONDS = 1200
NATIVE_SHELL_MAX_METADATA_BYTES = 64 * 1024 * 1024
NATIVE_SHELL_EXCONSTANTS = 'EXConstants.bundle/app.config'
# expo-constants' own resolver, run by its pod's script phase to write EXConstants.bundle/app.config.
NATIVE_SHELL_APP_CONFIG_SCRIPT = 'node_modules/expo-constants/scripts/getAppConfig.js'
NATIVE_SHELL_APP_CONFIG_TIMEOUT_SECONDS = 120
NATIVE_SHELL_MAX_APP_CONFIG_BYTES = 4 * 1024 * 1024
HERMES_BYTECODE_MAGIC = bytes.fromhex('c61fbc03c103191f')
LAUNCH_API_ORIGIN_RE = re.compile(rb'http://127\.0\.0\.1:9(?![0-9])')


def _canonical_sha256(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':')).encode('utf-8')).hexdigest()


def _native_shell_stripped(rel):
    return rel in NATIVE_SHELL_STRIPPED_FILES or rel.split('/', 1)[0] in NATIVE_SHELL_STRIPPED_DIRS


def _validate_native_shell_rel(rel):
    if (not isinstance(rel, str) or not rel or rel.startswith('/') or '\\' in rel or '\0' in rel or
            any(part in ('', '.', '..') for part in rel.split('/'))):
        raise RuntimeError('unsafe native shell path: ' + repr(rel))
    return rel


def _native_shell_link_target(rel, raw):
    """Accept only a relative symlink whose target stays inside the tree root."""
    if not isinstance(raw, str) or not raw or os.path.isabs(raw) or '\0' in raw:
        raise RuntimeError('refusing absolute or empty native shell symlink: ' + rel)
    resolved = posixpath.normpath(posixpath.join(posixpath.dirname(rel), raw))
    if resolved == '..' or resolved.startswith('../') or resolved.startswith('/'):
        raise RuntimeError('refusing escaping native shell symlink: ' + rel)
    return raw


def native_shell_tree_entries(root, *, skip=None):
    """Sorted path/type/mode/target/SHA-256 manifest of a tree; symlinks are never followed."""
    root = Path(root)
    if root.is_symlink() or not root.is_dir():
        raise RuntimeError('native shell tree root is missing or a symlink: ' + str(root))
    entries = []
    for folder, dirs, files in os.walk(root, followlinks=False, onerror=_raise_walk_error):
        base = Path(folder)
        prefix = '' if base == root else base.relative_to(root).as_posix() + '/'
        descend = []
        for name in sorted(dirs + files):
            rel = prefix + name
            if skip is not None and skip(rel):
                continue
            path = base / name
            st = os.lstat(path)
            if stat.S_ISLNK(st.st_mode):
                entries.append({'path': rel, 'type': 'symlink',
                                'target': _native_shell_link_target(rel, os.readlink(path))})
            elif stat.S_ISDIR(st.st_mode):
                entries.append({'path': rel, 'type': 'dir', 'mode': st.st_mode & 0o7777})
                descend.append(name)
            elif stat.S_ISREG(st.st_mode):
                with _open_regular_nofollow(path) as (stream, fst):
                    digest = hashlib.sha256()
                    for block in iter(lambda: stream.read(1024 * 1024), b''):
                        digest.update(block)
                entries.append({'path': rel, 'type': 'file', 'mode': fst.st_mode & 0o7777,
                                'size': fst.st_size, 'sha256': digest.hexdigest()})
            else:
                raise RuntimeError('refusing special file in native shell tree: ' + rel)
        dirs[:] = descend
    entries.sort(key=lambda entry: entry['path'])
    return entries


def native_shell_entry_diff(expected, actual, *, ignore=None):
    """Paths whose presence, type, mode, size, target or SHA-256 differ."""
    want = {entry['path']: entry for entry in expected if ignore is None or not ignore(entry['path'])}
    have = {entry['path']: entry for entry in actual if ignore is None or not ignore(entry['path'])}
    return sorted(path for path in want.keys() | have.keys() if want.get(path) != have.get(path))


def _native_shell_file_sha256(path, *, required):
    try:
        with _open_regular_nofollow(path) as (stream, _):
            digest = hashlib.sha256()
            for block in iter(lambda: stream.read(1024 * 1024), b''):
                digest.update(block)
            return digest.hexdigest()
    except FileNotFoundError:
        if required:
            raise RuntimeError('missing required native shell input: ' + str(path)) from None
        return None


def native_shell_layer2_base(*, app, env, autolinking, toolchain, driver_path=None):
    """Mode-independent Layer 2 inputs, computed after prebuild and before pod install."""
    app = Path(app)
    for key in ('xcode', 'sdk', 'node', 'pods'):
        if not isinstance(toolchain.get(key), str) or not toolchain[key]:
            raise RuntimeError('missing native shell toolchain identity: ' + key)
    if not isinstance(autolinking, str) or not autolinking:
        raise RuntimeError('missing autolinking resolution for the native shell fingerprint')
    clang, swiftc = (value.strip() for value in parallel_captures(
        [['xcrun', 'clang', '--version'], ['xcrun', 'swiftc', '--version']], cwd=app, env=env))
    if not clang or not swiftc:
        raise RuntimeError('missing compiler identity for the native shell fingerprint')
    driver = Path(driver_path) if driver_path is not None else Path(__file__)
    # The exact driver bytes: any change to how shells are built or proven changes Layer 2.
    driver_sha256 = _prebuilt_driver_digests(driver)[0]
    ios_entries = native_shell_tree_entries(app / 'ios')
    fingerprint = capture(['node', 'scripts/native-fingerprint.mjs'], cwd=app, env=env)
    if not fingerprint:
        raise RuntimeError('native-fingerprint.mjs produced no output')
    hermesc_sha256 = _native_shell_file_sha256(app / NATIVE_SHELL_HERMESC, required=True)
    scripts = {rel: _native_shell_file_sha256(app / rel, required=required) or 'absent'
               for rel, required in NATIVE_SHELL_BUNDLE_SCRIPTS}
    components = {
        'schema': NATIVE_SHELL_SCHEMA,
        'app_path': str(app.resolve()),
        'driver_sha256': driver_sha256,
        'xcode': toolchain['xcode'], 'clang': clang, 'swiftc': swiftc,
        'sdk': toolchain['sdk'], 'pods': toolchain['pods'], 'node': toolchain['node'],
        'template_sha256': TEMPLATE_SHA256,
        'ios_tree_sha256': _canonical_sha256(ios_entries),
        'autolinking_sha256': hashlib.sha256(autolinking.encode('utf-8')).hexdigest(),
        'native_fingerprint_sha256': hashlib.sha256(fingerprint.encode('utf-8')).hexdigest(),
        'hermesc_sha256': hermesc_sha256,
        'bundle_scripts_sha256': scripts,
    }
    return {'base_sha256': _canonical_sha256(components), 'driver_sha256': driver_sha256,
            'hermesc_sha256': hermesc_sha256, 'ios_tree_sha256': components['ios_tree_sha256'],
            'ios_entry_count': len(ios_entries)}


def compute_native_shell_layer2_digest(base, *, mode, api_url, expected_der=None):
    """Layer 2: the base inputs plus build mode, embedded API origin and E2E entitlements."""
    base_sha256 = base.get('base_sha256') if isinstance(base, dict) else None
    if not isinstance(base_sha256, str) or not re.fullmatch('[0-9a-f]{64}', base_sha256):
        raise ValueError('invalid native shell Layer 2 base')
    if mode not in ('launch', 'e2e'):
        raise ValueError('native shell mode must be launch or e2e')
    if not isinstance(api_url, str) or not api_url:
        raise ValueError('native shell API origin is required')
    entitlements = None
    if mode == 'e2e':
        if not isinstance(expected_der, bytes) or not 0 < len(expected_der) <= 65536:
            raise ValueError('E2E native shell requires this invocation\'s DER entitlements')
        entitlements = {'xml_sha256': hashlib.sha256(plistlib.dumps(E2E_ENTITLEMENTS)).hexdigest(),
                        'der_sha256': hashlib.sha256(expected_der).hexdigest()}
    elif expected_der is not None:
        raise ValueError('launch native shells carry no E2E entitlements')
    return _canonical_sha256({'schema': NATIVE_SHELL_SCHEMA, 'base_sha256': base_sha256, 'mode': mode,
                              'api_url': api_url, 'e2e_entitlements': entitlements})


class _HashingReader:
    def __init__(self, stream):
        self.stream = stream
        self.digest = hashlib.sha256()

    def read(self, size=-1):
        data = self.stream.read(size)
        self.digest.update(data)
        return data


def _write_native_shell_tar(root, entries, tar_path):
    """Sorted entries, root-owned, mtime 0, gzip mtime 0 and no file name: byte-reproducible."""
    with open(tar_path, 'xb') as raw, \
            gzip.GzipFile(filename='', mode='wb', fileobj=raw, compresslevel=6, mtime=0) as compressed, \
            tarfile.open(fileobj=compressed, mode='w', format=tarfile.PAX_FORMAT) as archive:
        for entry in entries:
            info = tarfile.TarInfo(entry['path'])
            info.uid = info.gid = 0
            info.uname = info.gname = ''
            info.mtime = 0
            if entry['type'] == 'dir':
                info.type = tarfile.DIRTYPE
                info.mode = entry['mode']
                archive.addfile(info)
            elif entry['type'] == 'symlink':
                info.type = tarfile.SYMTYPE
                info.linkname = entry['target']
                info.mode = 0o755
                archive.addfile(info)
            else:
                # Always REGTYPE, so a hardlink in the product is never emitted as LNKTYPE.
                with _open_regular_nofollow(root / entry['path']) as (stream, st):
                    if st.st_size != entry['size']:
                        raise RuntimeError('native shell file changed while packing: ' + entry['path'])
                    info.type = tarfile.REGTYPE
                    info.size = st.st_size
                    info.mode = entry['mode']
                    reader = _HashingReader(stream)
                    archive.addfile(info, reader)
                    if reader.digest.hexdigest() != entry['sha256']:
                        raise RuntimeError('native shell file changed while packing: ' + entry['path'])


def clear_native_shell_dir(shell_dir):
    """Remove a staged or published shell (and staging leftovers) without following links."""
    if shell_dir is None:
        return
    target = Path(shell_dir)
    try:
        if target.is_symlink() or (os.path.lexists(target) and not target.is_dir()):
            target.unlink()
        elif target.is_dir():
            shutil.rmtree(target)
        parent = target.parent
        if parent.is_dir() and not parent.is_symlink():
            for leftover in parent.glob('.' + target.name + '.new-*'):
                if leftover.is_dir() and not leftover.is_symlink():
                    shutil.rmtree(leftover, ignore_errors=True)
    except OSError as exc:
        print('native shell cleanup failed for ' + str(target) + ': ' + str(exc), flush=True)


def read_native_shell(shell_dir):
    """Validate a shell's metadata, recorded digest, archive digest and entry manifest."""
    shell_dir = Path(shell_dir)
    if shell_dir.is_symlink() or not shell_dir.is_dir():
        raise RuntimeError('native shell directory is missing or a symlink: ' + str(shell_dir))
    blobs = {}
    for name in (NATIVE_SHELL_SHA, NATIVE_SHELL_META):
        with _open_regular_nofollow(shell_dir / name) as (stream, st):
            if st.st_size > NATIVE_SHELL_MAX_METADATA_BYTES:
                raise RuntimeError('oversized native shell ' + name)
            blobs[name] = stream.read()
    metadata = json.loads(blobs[NATIVE_SHELL_META].decode('utf-8'))
    if not isinstance(metadata, dict) or metadata.get('schema') != NATIVE_SHELL_SCHEMA:
        raise RuntimeError('native shell metadata schema mismatch')
    tar_sha256 = metadata.get('tar_sha256')
    for key in ('tar_sha256', 'layer2_sha256', 'pod_lock_sha256'):
        if not isinstance(metadata.get(key), str) or not re.fullmatch('[0-9a-f]{64}', metadata[key]):
            raise RuntimeError('invalid native shell metadata ' + key)
    if metadata.get('mode') not in ('launch', 'e2e') or not isinstance(metadata.get('api_url'), str):
        raise RuntimeError('invalid native shell mode or API origin')
    if blobs[NATIVE_SHELL_SHA].decode('utf-8').strip() != tar_sha256:
        raise RuntimeError('native shell sha256 file mismatch')
    if _native_shell_file_sha256(shell_dir / NATIVE_SHELL_TAR, required=True) != tar_sha256:
        raise RuntimeError('native shell archive digest mismatch')
    entries = metadata.get('entries')
    if not isinstance(entries, list) or not entries:
        raise RuntimeError('native shell metadata has no entries')
    seen = set()
    for entry in entries:
        if not isinstance(entry, dict):
            raise RuntimeError('malformed native shell entry')
        rel = _validate_native_shell_rel(entry.get('path'))
        if rel in seen or _native_shell_stripped(rel):
            raise RuntimeError('duplicate or bundle-owned native shell entry: ' + rel)
        seen.add(rel)
        kind = entry.get('type')
        if kind == 'file':
            valid = (set(entry) == {'path', 'type', 'mode', 'size', 'sha256'} and
                     type(entry['mode']) is int and type(entry['size']) is int and entry['size'] >= 0 and
                     isinstance(entry['sha256'], str) and re.fullmatch('[0-9a-f]{64}', entry['sha256']))
        elif kind == 'dir':
            valid = set(entry) == {'path', 'type', 'mode'} and type(entry['mode']) is int
        elif kind == 'symlink':
            valid = set(entry) == {'path', 'type', 'target'}
            _native_shell_link_target(rel, entry.get('target'))
        else:
            valid = False
        if not valid:
            raise RuntimeError('malformed native shell entry: ' + rel)
    if [entry['path'] for entry in entries] != sorted(seen):
        raise RuntimeError('native shell entries are not sorted')
    return metadata


def stage_native_shell(source_dir, dest_dir):
    """Atomically replace dest_dir with a verified copy of a shell's three files."""
    dest_dir = Path(dest_dir)
    if dest_dir.is_symlink() or dest_dir.parent.is_symlink():
        raise RuntimeError('refusing symlinked native shell destination: ' + str(dest_dir))
    dest_dir.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix='.' + dest_dir.name + '.new-', dir=dest_dir.parent))
    try:
        for name in NATIVE_SHELL_FILES:
            with _open_regular_nofollow(Path(source_dir) / name) as (stream, _), \
                    open(staging / name, 'xb') as copy:
                shutil.copyfileobj(stream, copy, 1024 * 1024)
            os.chmod(staging / name, 0o644)
        os.chmod(staging, 0o755)
        read_native_shell(staging)
        if os.path.lexists(dest_dir):
            clear_native_shell_dir(dest_dir)
        os.replace(staging, dest_dir)
    except BaseException:
        shutil.rmtree(staging, ignore_errors=True)
        raise


def pack_native_shell(app_bundle, dest_dir, *, mode, api_url, layer2_sha256, pod_lock_sha256, work_dir,
                      script_settings=None, bundle_phase_sha256=None):
    """Strip only bundle-phase outputs from a copy of Form.app and stage a deterministic shell.

    script_settings and bundle_phase_sha256 record the exact bundle-phase environment and script the
    seed's proof recomposes with, so a consumer can rerun that phase without pod install or xcodebuild.
    """
    app_bundle = Path(app_bundle)
    if mode not in ('launch', 'e2e') or not isinstance(api_url, str) or not api_url:
        raise ValueError('native shell needs a launch/e2e mode and API origin')
    for name, value in (('layer2_sha256', layer2_sha256), ('pod_lock_sha256', pod_lock_sha256)):
        if not isinstance(value, str) or not re.fullmatch('[0-9a-f]{64}', value):
            raise ValueError('invalid native shell ' + name)
    if script_settings is not None:
        _validate_native_shell_settings(script_settings)
    if bundle_phase_sha256 is not None and (not isinstance(bundle_phase_sha256, str) or
                                            not re.fullmatch('[0-9a-f]{64}', bundle_phase_sha256)):
        raise ValueError('invalid native shell bundle_phase_sha256')
    staging = Path(tempfile.mkdtemp(prefix='native-shell-pack-', dir=work_dir))
    try:
        original = native_shell_tree_entries(app_bundle)
        stripped_paths = [entry['path'] for entry in original if _native_shell_stripped(entry['path'])]
        copy = staging / app_bundle.name
        shutil.copytree(app_bundle, copy, symlinks=True)
        for name in NATIVE_SHELL_STRIPPED_FILES:
            path = copy / name
            if os.path.lexists(path):
                if not stat.S_ISREG(os.lstat(path).st_mode):
                    raise RuntimeError('bundle output is not a regular file: ' + name)
                path.unlink()
        for name in NATIVE_SHELL_STRIPPED_DIRS:
            path = copy / name
            if os.path.lexists(path):
                if path.is_symlink() or not path.is_dir():
                    raise RuntimeError('bundle asset output is not a directory: ' + name)
                shutil.rmtree(path)
        entries = native_shell_tree_entries(copy)
        if entries != [entry for entry in original if not _native_shell_stripped(entry['path'])]:
            raise RuntimeError('native shell staging copy differs from the built product')
        index = {entry['path']: entry for entry in entries}
        for required in ('Form', 'Info.plist'):
            if index.get(required, {}).get('type') != 'file':
                raise RuntimeError('native shell is missing ' + required)
        packed = staging / 'shell'
        packed.mkdir()
        _write_native_shell_tar(copy, entries, packed / NATIVE_SHELL_TAR)
        tar_sha256 = sha256(packed / NATIVE_SHELL_TAR)
        app_config = index.get(NATIVE_SHELL_EXCONSTANTS)
        metadata = {
            'schema': NATIVE_SHELL_SCHEMA, 'mode': mode, 'api_url': api_url,
            'layer2_sha256': layer2_sha256, 'tar_sha256': tar_sha256, 'pod_lock_sha256': pod_lock_sha256,
            'executable_sha256': index['Form']['sha256'], 'info_plist_sha256': index['Info.plist']['sha256'],
            'stripped_paths': stripped_paths, 'entries': entries,
        }
        if app_config is not None:
            if app_config['type'] != 'file':
                raise RuntimeError('EXConstants app.config is not a regular file')
            metadata['exconstants_sha256'] = app_config['sha256']
        if 'main.jsbundle' in stripped_paths:
            metadata['jsbundle_format'] = native_shell_bundle_format(app_bundle / 'main.jsbundle')
        if script_settings is not None:
            metadata['script_settings'] = dict(script_settings)
        if bundle_phase_sha256 is not None:
            metadata['bundle_phase_sha256'] = bundle_phase_sha256
        (packed / NATIVE_SHELL_SHA).write_text(tar_sha256 + '\n', encoding='utf-8')
        (packed / NATIVE_SHELL_META).write_text(json.dumps(metadata, indent=2, sort_keys=True) + '\n',
                                                encoding='utf-8')
        stage_native_shell(packed, dest_dir)
        return metadata
    except BaseException:
        clear_native_shell_dir(dest_dir)
        raise
    finally:
        shutil.rmtree(staging, ignore_errors=True)


class NativeShellEntryMismatch(RuntimeError):
    """An extracted shell whose tree differs from its recorded entry manifest."""


def extract_native_shell(shell_dir, dest_app):
    """Extract a verified shell into a new directory and prove it matches its manifest."""
    metadata = read_native_shell(shell_dir)
    dest_app = Path(dest_app)
    if os.path.lexists(dest_app):
        raise RuntimeError('native shell extraction target already exists: ' + str(dest_app))
    expected = metadata['entries']
    with tarfile.open(Path(shell_dir) / NATIVE_SHELL_TAR, mode='r:gz') as archive:
        members = archive.getmembers()
        for member in members:
            _validate_native_shell_rel(member.name)
            if member.islnk() or member.type not in (tarfile.REGTYPE, tarfile.AREGTYPE,
                                                     tarfile.DIRTYPE, tarfile.SYMTYPE):
                raise RuntimeError('unsupported native shell archive entry (hardlink or special): ' + member.name)
            if member.issym():
                _native_shell_link_target(member.name, member.linkname)
            if _native_shell_stripped(member.name):
                raise RuntimeError('bundle-owned path in native shell archive: ' + member.name)
        if [member.name for member in members] != [entry['path'] for entry in expected]:
            raise RuntimeError('native shell archive members differ from its manifest')
        dest_app.mkdir(mode=0o755)
        # Every member was validated above; keep its exact recorded mode.
        archive.extractall(dest_app, members=members, filter='fully_trusted')
    mismatch = native_shell_entry_diff(expected, native_shell_tree_entries(dest_app))
    if mismatch:
        raise NativeShellEntryMismatch('extracted native shell differs from its manifest: ' + ', '.join(mismatch[:20]))
    return metadata


def _pbxproj_quoted_value(block, key):
    match = re.search(r'^\s*' + re.escape(key) + r' = "', block, re.M)
    if not match:
        raise RuntimeError('missing quoted pbxproj value: ' + key)
    escapes = {'n': '\n', 't': '\t', 'r': '\r', '"': '"', '\\': '\\', "'": "'"}
    out, index = [], match.end()
    while index < len(block):
        char = block[index]
        if char == '"':
            return ''.join(out)
        if char == '\\':
            escaped = block[index + 1:index + 2]
            if escaped not in escapes:
                raise RuntimeError('unsupported pbxproj escape in ' + key)
            out.append(escapes[escaped])
            index += 2
            continue
        out.append(char)
        index += 1
    raise RuntimeError('unterminated pbxproj value: ' + key)


def native_shell_bundle_phase(pbxproj_text):
    """The exact shell and script of the app target's 'Bundle React Native code and images' phase."""
    marker = re.compile(r'^\s*name = "?' + re.escape(NATIVE_SHELL_BUNDLE_PHASE) + r'"?;', re.M)
    phases = [block for block in _extract_pbxproj_section_blocks(pbxproj_text, 'PBXShellScriptBuildPhase').values()
              if marker.search(block)]
    if len(phases) != 1:
        raise RuntimeError('expected exactly one bundle React Native build phase')
    shell = re.search(r'^\s*shellPath = "?([^";\n]+)"?;', phases[0], re.M)
    if not shell or shell.group(1) not in NATIVE_SHELL_SHELLS:
        raise RuntimeError('unexpected bundle phase shell')
    return shell.group(1), _pbxproj_quoted_value(phases[0], 'shellScript')


def _validate_native_shell_settings(settings):
    if not isinstance(settings, dict):
        raise RuntimeError('native shell build settings must be an object')
    for key, value in settings.items():
        if not isinstance(key, str) or not re.fullmatch('[A-Za-z_][A-Za-z0-9_]*', key):
            raise RuntimeError('invalid native shell build setting name: ' + repr(key))
        if not isinstance(value, str) or '\0' in value:
            raise RuntimeError('unexpected build setting value from xcodebuild: ' + key)
    return settings


def native_shell_build_settings(settings_command, *, app, env):
    """The Form target's script-exportable build settings from xcodebuild -showBuildSettings -json."""
    settings = [item for item in json.loads(capture(settings_command, cwd=app, env=env))
                if isinstance(item, dict) and item.get('target') == 'Form']
    if len(settings) != 1 or not isinstance(settings[0].get('buildSettings'), dict):
        raise RuntimeError('expected exactly one Form target in xcodebuild -showBuildSettings')
    exported = {}
    for key, value in settings[0]['buildSettings'].items():
        # Xcode can only export identifier-named settings to a script phase.
        if not isinstance(key, str) or not re.fullmatch('[A-Za-z_][A-Za-z0-9_]*', key):
            continue
        if not isinstance(value, str) or '\0' in value:
            raise RuntimeError('unexpected build setting value from xcodebuild: ' + key)
        exported[key] = value
    return exported


def native_shell_recorded_settings(settings, env):
    """The settings Xcode adds to or changes in this environment; plain environment passthrough is omitted."""
    return {key: value for key, value in settings.items() if key != 'SKIP_BUNDLING' and env.get(key) != value}


def native_shell_script_environment(settings_command, *, app, env, products, tmp):
    """Xcode's script-phase environment: this run's environment plus the Form target build settings."""
    return native_shell_settings_environment(native_shell_build_settings(settings_command, app=app, env=env),
                                             env=env, products=products, tmp=tmp)


def native_shell_settings_environment(settings, *, env, products, tmp):
    """Rebuild the bundle phase environment from exported (or recorded) Form target build settings."""
    script_env = dict(env)
    script_env.update(_validate_native_shell_settings(settings))
    for key, expected in (('CONFIGURATION', 'Release'), ('PLATFORM_NAME', 'iphonesimulator'),
                          ('UNLOCALIZED_RESOURCES_FOLDER_PATH', 'Form.app')):
        if script_env.get(key) != expected:
            raise RuntimeError('unexpected Xcode script setting ' + key + ': ' + repr(script_env.get(key)))
    build_dir = script_env.get('CONFIGURATION_BUILD_DIR')
    if not build_dir or Path(build_dir).resolve() != Path(products).resolve():
        raise RuntimeError('Xcode CONFIGURATION_BUILD_DIR differs from the built product directory')
    if not script_env.get('PODS_ROOT') or not script_env.get('PROJECT_DIR'):
        raise RuntimeError('missing PODS_ROOT or PROJECT_DIR in Xcode build settings')
    script_env.pop('SKIP_BUNDLING', None)
    # Metro's transform cache follows TMPDIR; keep every recompose write inside scratch.
    script_env.update(TMPDIR=str(tmp), TMP=str(tmp), TEMP=str(tmp))
    return script_env


def native_shell_bundle_phase_sha256(shell, script):
    return _canonical_sha256({'shell': shell, 'script': script})


def native_shell_bundle_format(path):
    """'hermes-bytecode' when a bundle starts with the Hermes bytecode magic, otherwise 'source'."""
    with _open_regular_nofollow(Path(path)) as (stream, _):
        head = stream.read(len(HERMES_BYTECODE_MAGIC))
    return 'hermes-bytecode' if head == HERMES_BYTECODE_MAGIC else 'source'


def native_shell_effective_hermesc_sha256(script_env):
    """SHA-256 of the hermesc that react-native-xcode.sh will run with this environment."""
    hermesc = script_env.get('HERMES_CLI_PATH') or str(
        Path(script_env['PODS_ROOT']) / 'hermes-engine/destroot/bin/hermesc')
    return _native_shell_file_sha256(Path(hermesc), required=True)


def prove_native_shell_roundtrip(*, built, shell_dir, work_dir, app, env, settings_command, mode,
                                 layer2_sha256, hermesc_sha256, output, reference='xcode', expected_der=None):
    """Recompose the shell at the product's own path with the real bundle phase and compare every byte.

    reference='xcode' requires the recomposed Form.app to equal the xcodebuild product entry for entry.
    reference='relink' (the seed's incremental E2E shell, whose product kept a launch bundle) requires
    equality for every entry except main.jsbundle and its map. The product is always restored.
    """
    started = time.monotonic()
    built, work_dir = Path(built), Path(work_dir)
    if reference not in ('xcode', 'relink'):
        raise ValueError('unknown native shell proof reference')
    if (mode == 'e2e') != (expected_der is not None):
        raise ValueError('E2E native shell proofs require the expected DER and launch proofs forbid it')
    metadata = read_native_shell(shell_dir)
    if metadata['mode'] != mode or metadata['layer2_sha256'] != layer2_sha256:
        raise RuntimeError('native shell metadata does not match this build')
    work_dir.mkdir(parents=True)
    tmp = work_dir / 'tmp'
    tmp.mkdir()
    # A shell that records its bundle phase environment is proven with exactly that record,
    # which is what a consumer replays.
    if 'script_settings' in metadata:
        script_env = native_shell_settings_environment(metadata['script_settings'], env=env,
                                                       products=built.parent, tmp=tmp)
    else:
        script_env = native_shell_script_environment(settings_command, app=app, env=env,
                                                     products=built.parent, tmp=tmp)
    effective_hermesc = native_shell_effective_hermesc_sha256(script_env)
    if effective_hermesc != hermesc_sha256:
        raise RuntimeError('the bundle phase hermesc differs from the Layer 2 hermesc')
    shell, script = native_shell_bundle_phase(
        (Path(app) / 'ios/Form.xcodeproj/project.pbxproj').read_text(encoding='utf-8'))
    phase_sha256 = native_shell_bundle_phase_sha256(shell, script)
    if metadata.get('bundle_phase_sha256', phase_sha256) != phase_sha256:
        raise RuntimeError('the bundle phase differs from the one recorded in the native shell')
    script_file = work_dir / 'bundle-react-native-code-and-images.sh'
    script_file.write_text(script, encoding='utf-8')
    original_entries = native_shell_tree_entries(built)
    holding = work_dir / 'xcode-product'
    holding.mkdir()
    original = holding / built.name
    os.replace(built, original)
    try:
        extract_native_shell(shell_dir, built)
        before = native_shell_tree_entries(built)
        run([shell, str(script_file)], cwd=Path(app) / 'ios', env=script_env,
            log=output / ('native-shell-' + mode + '-bundle.log'), timeout=NATIVE_SHELL_BUNDLE_TIMEOUT_SECONDS)
        after = native_shell_tree_entries(built)
        outside = [path for path in native_shell_entry_diff(before, after) if not _native_shell_stripped(path)]
        if outside:
            raise RuntimeError('bundle phase changed native shell entries: ' + ', '.join(outside[:20]))
        bundle = {entry['path']: entry for entry in after}.get('main.jsbundle')
        if not bundle or bundle['type'] != 'file' or not bundle['size']:
            raise RuntimeError('recomposed app is missing its embedded JS bundle')
        ignore = None if reference == 'xcode' else (lambda path: path in NATIVE_SHELL_STRIPPED_FILES)
        mismatch = native_shell_entry_diff(original_entries, after, ignore=ignore)
        if mismatch:
            raise RuntimeError('recomposed Form.app is not byte-identical to the built product: ' +
                               ', '.join(mismatch[:20]))
        if expected_der is not None:
            proof_output = output / ('native-shell-' + mode + '-recomposed')
            proof_output.mkdir(exist_ok=True)
            verify_e2e_simulator(built, expected_der=expected_der, cwd=app, env=env,
                                 output=proof_output, manifest={})
        recompose_seconds = round(time.monotonic() - started, 1)
    finally:
        if built.is_symlink() or (os.path.lexists(built) and not built.is_dir()):
            built.unlink()
        elif built.is_dir():
            shutil.rmtree(built)
        os.replace(original, built)
    if native_shell_entry_diff(original_entries, native_shell_tree_entries(built)):
        raise RuntimeError('restored built product differs after the native shell proof')
    return {'status': 'passed', 'mode': mode, 'reference': reference, 'layer2_sha256': layer2_sha256,
            'tar_sha256': metadata['tar_sha256'], 'entry_count': len(metadata['entries']),
            'recomposed_entry_count': len(after), 'stripped_path_count': len(metadata['stripped_paths']),
            'main_jsbundle_sha256': bundle['sha256'], 'hermesc_sha256': effective_hermesc,
            'recompose_seconds': recompose_seconds}


def produce_native_shell(*, built, app, work_dir, env, settings_command, mode, api_url, layer2_sha256,
                         hermesc_sha256, pod_lock_sha256, output, reference='xcode', expected_der=None,
                         save_dir=None):
    """Pack and prove a shell inside scratch; publish it to save_dir only after the proof passes."""
    work_dir = Path(work_dir)
    work_dir.mkdir(parents=True)
    shell_dir = work_dir / 'shell'
    settings = native_shell_build_settings(settings_command, app=app, env=env)
    phase = native_shell_bundle_phase((Path(app) / 'ios/Form.xcodeproj/project.pbxproj').read_text(encoding='utf-8'))
    pack_native_shell(built, shell_dir, mode=mode, api_url=api_url, layer2_sha256=layer2_sha256,
                      pod_lock_sha256=pod_lock_sha256, work_dir=work_dir,
                      script_settings=native_shell_recorded_settings(settings, env),
                      bundle_phase_sha256=native_shell_bundle_phase_sha256(*phase))
    receipt = prove_native_shell_roundtrip(
        built=built, shell_dir=shell_dir, work_dir=work_dir / 'proof', app=app, env=env,
        settings_command=settings_command, mode=mode, layer2_sha256=layer2_sha256,
        hermesc_sha256=hermesc_sha256, output=output, reference=reference, expected_der=expected_der)
    if save_dir is not None:
        stage_native_shell(shell_dir, save_dir)
    receipt['saved'] = save_dir is not None
    print('Native shell proof: ' + json.dumps(receipt, sort_keys=True), flush=True)
    return receipt


def remove_stale_exconstants(built):
    """Drop the launch EXConstants app.config so a relink must regenerate it."""
    removed = []
    bundle = built / 'EXConstants.bundle'
    if bundle.is_symlink() or (os.path.lexists(bundle) and not bundle.is_dir()):
        bundle.unlink()
        removed.append(built.name + '/EXConstants.bundle')
    elif bundle.is_dir():
        shutil.rmtree(bundle)
        removed.append(built.name + '/EXConstants.bundle')
    products = built.parent
    for config in sorted(products.glob('*/EXConstants.bundle/app.config')) + [products / 'EXConstants.bundle/app.config']:
        if os.path.lexists(config):
            config.unlink()
            removed.append(config.relative_to(products).as_posix())
    return removed


def check_e2e_app_config(built, *, required):
    """A regenerated E2E app.config must be valid JSON without the launch-only API origin."""
    config = built / 'EXConstants.bundle/app.config'
    if not os.path.lexists(config):
        if required:
            raise RuntimeError('E2E relink did not regenerate EXConstants.bundle/app.config')
        return None
    with _open_regular_nofollow(config) as (stream, _):
        data = stream.read(4 * 1024 * 1024 + 1)
    if len(data) > 4 * 1024 * 1024 or not isinstance(json.loads(data.decode('utf-8')), dict):
        raise RuntimeError('E2E EXConstants app.config is oversized or not a JSON object')
    if LAUNCH_API_ORIGIN_RE.search(data):
        raise RuntimeError('E2E EXConstants app.config still carries the launch API origin')
    return hashlib.sha256(data).hexdigest()


def seed_incremental_e2e_native_shell(*, tree, app, scratch, env, built, xcode_target, xcode_overrides, jobs,
                                      base, pod_lock_sha256, output, save_dir):
    """Relink the launch DerivedData for E2E, verify it, then pack, prove and publish its shell."""
    api_url = e2e.load_contract(tree / 'apps/form/e2e/journeys.json')['api_origin']
    e2e_output = output / 'native-shell-e2e'
    e2e_output.mkdir()
    work = scratch / 'native-shell-e2e'
    (work / 'entitlements').mkdir(parents=True)
    relink = {'api_url': api_url}
    had_app_config = os.path.lexists(built / 'EXConstants.bundle/app.config')
    expected_der = prepare_e2e_entitlements(app=app, scratch=work / 'entitlements', env=env,
                                            output=e2e_output, manifest=relink)
    e2e_env = dict(env, EXPO_PUBLIC_FORM_API_URL=api_url)
    # The launch port-9 app.config must not survive into the E2E product.
    relink['stale_exconstants_removed'] = remove_stale_exconstants(built)
    run(['xcodebuild', *xcode_target, '-jobs', str(jobs), *xcode_overrides, 'SKIP_BUNDLING=1', 'build'],
        cwd=app, env=e2e_env, log=e2e_output / 'xcodebuild.log')
    relink['exconstants_sha256'] = check_e2e_app_config(built, required=had_app_config)
    verify_e2e_simulator(built, expected_der=expected_der, cwd=app, env=e2e_env, output=e2e_output,
                         manifest=relink)
    layer2 = compute_native_shell_layer2_digest(base, mode='e2e', api_url=api_url, expected_der=expected_der)
    receipt = produce_native_shell(
        built=built, app=app, work_dir=work / 'shell-work', env=e2e_env,
        settings_command=['xcodebuild', *xcode_target, *xcode_overrides, '-showBuildSettings', '-json'],
        mode='e2e', api_url=api_url, layer2_sha256=layer2, hermesc_sha256=base['hermesc_sha256'],
        pod_lock_sha256=pod_lock_sha256, output=e2e_output, reference='relink',
        expected_der=expected_der, save_dir=save_dir)
    receipt['relink'] = {key: relink.get(key) for key in (
        'api_url', 'stale_exconstants_removed', 'exconstants_sha256', 'signing', 'signing_verified')}
    return receipt


class NativeShellMismatch(Exception):
    """A cached native shell that must not be reused; the build falls back to pod install + xcodebuild.

    Deliberately not a RuntimeError, so no simulator fallback handler can absorb it.
    """

    def __init__(self, reason, detail=''):
        super().__init__(reason + (': ' + str(detail) if detail else ''))
        self.reason = reason


class NativeShellBundleError(Exception):
    """The fresh bundle phase on a reused shell failed or changed native entries; the run fails."""


@contextmanager
def _native_shell_check(reason):
    """Turn any failed reuse check into a short fallback reason; cancellation still propagates."""
    try:
        yield
    except NativeShellMismatch:
        raise
    except Exception as exc:
        raise NativeShellMismatch(reason, exc) from exc


def macho_entitlement_section_names(executable):
    """__TEXT entitlement section names of a thin arm64 Mach-O, from a bounded load-command read."""
    with _open_regular_nofollow(Path(executable)) as (stream, st):
        header = stream.read(32)
        if len(header) != 32:
            raise RuntimeError('truncated Mach-O header')
        magic, cputype, _, _, count, length = struct.unpack_from('<6I', header)
        if ((magic, cputype) != (0xfeedfacf, MACHO_CPU_TYPE_ARM64) or not 0 < count <= 4096 or
                not 0 < length <= 1024 * 1024 or 32 + length > st.st_size):
            raise RuntimeError('expected a thin arm64 Mach-O executable')
        commands = stream.read(length)
    names, cursor = set(), 0
    for _ in range(count):
        if cursor + 8 > length:
            raise RuntimeError('truncated Mach-O command')
        kind, size = struct.unpack_from('<II', commands, cursor)
        if size < 8 or cursor + size > length:
            raise RuntimeError('invalid Mach-O command size')
        if kind == 0x19:  # LC_SEGMENT_64
            if size < 72:
                raise RuntimeError('truncated Mach-O segment')
            nsects = struct.unpack_from('<I', commands, cursor + 64)[0]
            if 72 + nsects * 80 != size:
                raise RuntimeError('invalid Mach-O section count')
            for index in range(nsects):
                name, segment = (value.rstrip(b'\0') for value in
                                 struct.unpack_from('<16s16s', commands, cursor + 72 + index * 80))
                if segment == b'__TEXT' and name in (b'__entitlements', b'__ents_der'):
                    names.add(name.decode())
        cursor += size
    return names


def resolve_native_shell_app_config(*, app, env, work_dir, output):
    """The app.config bytes expo-constants' own resolver writes for this source and environment."""
    script = Path(app) / NATIVE_SHELL_APP_CONFIG_SCRIPT
    if not script.is_file():
        raise RuntimeError('missing expo-constants app config resolver: ' + NATIVE_SHELL_APP_CONFIG_SCRIPT)
    destination = Path(work_dir) / 'app-config'
    destination.mkdir()
    run(['node', str(script), str(app), str(destination)], cwd=app, env=env,
        log=output / 'native-shell-app-config.log', timeout=NATIVE_SHELL_APP_CONFIG_TIMEOUT_SECONDS)
    with _open_regular_nofollow(destination / 'app.config') as (stream, _):
        data = stream.read(NATIVE_SHELL_MAX_APP_CONFIG_BYTES + 1)
    if len(data) > NATIVE_SHELL_MAX_APP_CONFIG_BYTES:
        raise RuntimeError('oversized resolved app.config')
    return data


def check_native_shell_app_config(data, *, mode, api_url):
    """A reusable app.config is a JSON object with no API origin other than this mode's own."""
    config = json.loads(data.decode('utf-8'))
    extra = config.get('extra', {}) if isinstance(config, dict) else None
    if not isinstance(extra, dict):
        raise RuntimeError('app.config is not a JSON object with an object extra')
    if 'apiBaseUrl' in extra and extra['apiBaseUrl'] != api_url:
        raise RuntimeError('app.config carries another API origin')
    if mode == 'e2e' and LAUNCH_API_ORIGIN_RE.search(data):
        raise RuntimeError('E2E app.config carries the launch API origin')


def _remove_owned_path(path):
    if path.is_symlink() or (os.path.lexists(path) and not path.is_dir()):
        path.unlink()
    elif path.is_dir():
        shutil.rmtree(path)


def restore_verified_native_shell(*, shell_cache, derived, app, env, mode, api_url, layer2_sha256,
                                  hermesc_sha256, expected_der, work_dir, output):
    """Re-prove every reuse condition, then leave the shell extracted at the product path.

    Raises NativeShellMismatch with a short reason on any failed check, after removing the partial
    product, DerivedData and work directory so the full pod install + xcodebuild path starts clean.
    """
    derived, work_dir = Path(derived), Path(work_dir)
    if mode not in ('launch', 'e2e') or (mode == 'e2e') != (expected_der is not None):
        raise ValueError('E2E native shell reuse requires the expected DER and launch reuse forbids it')
    if os.path.lexists(derived) or os.path.lexists(work_dir):
        raise NativeShellMismatch('scratch-not-clean', 'DerivedData or the reuse work directory exists')
    try:
        return _restore_verified_native_shell(
            shell_cache=shell_cache, built=derived / 'Build/Products/Release-iphonesimulator/Form.app',
            app=Path(app), env=env, mode=mode, api_url=api_url, layer2_sha256=layer2_sha256,
            hermesc_sha256=hermesc_sha256, expected_der=expected_der, work_dir=work_dir, output=output)
    except BaseException:
        for path in (derived, work_dir):
            try:
                _remove_owned_path(path)
            except OSError as exc:
                print('native shell reuse cleanup failed for ' + str(path) + ': ' + str(exc), flush=True)
        raise


def _restore_verified_native_shell(*, shell_cache, built, app, env, mode, api_url, layer2_sha256,
                                   hermesc_sha256, expected_der, work_dir, output):
    with _native_shell_check('shell-cache-missing'):
        shell_cache = Path(shell_cache) if shell_cache else None
        if shell_cache is None or shell_cache.is_symlink() or not shell_cache.is_dir():
            raise RuntimeError('no restored native shell directory: ' + str(shell_cache))
    with _native_shell_check('shell-files-incomplete'):
        for name in NATIVE_SHELL_FILES:
            st = os.lstat(shell_cache / name)
            if not stat.S_ISREG(st.st_mode) or not st.st_size:
                raise RuntimeError('not a non-empty regular file: ' + name)
    with _native_shell_check('metadata-invalid'):
        with _open_regular_nofollow(shell_cache / NATIVE_SHELL_META) as (stream, st):
            if st.st_size > NATIVE_SHELL_MAX_METADATA_BYTES:
                raise RuntimeError('oversized native shell metadata')
            metadata = json.loads(stream.read().decode('utf-8'))
        if not isinstance(metadata, dict):
            raise RuntimeError('native shell metadata is not an object')
    for reason, key, expected in (('schema-mismatch', 'schema', NATIVE_SHELL_SCHEMA), ('mode-mismatch', 'mode', mode),
                                  ('api-origin-mismatch', 'api_url', api_url),
                                  ('layer2-mismatch', 'layer2_sha256', layer2_sha256)):
        if metadata.get(key) != expected:
            raise NativeShellMismatch(reason, key + ' ' + repr(metadata.get(key))[:80] + ' != ' + repr(expected))
    with _native_shell_check('tar-sha256-mismatch'):
        with _open_regular_nofollow(shell_cache / NATIVE_SHELL_SHA) as (stream, _):
            recorded = stream.read(1024).decode('utf-8').strip()
        actual = _native_shell_file_sha256(shell_cache / NATIVE_SHELL_TAR, required=True)
        if not recorded == metadata.get('tar_sha256') == actual:
            raise RuntimeError('shell.sha256, metadata tar_sha256 and the archive digest disagree')
    with _native_shell_check('metadata-invalid'):
        metadata = read_native_shell(shell_cache)
    with _native_shell_check('metadata-incomplete'):
        settings = _validate_native_shell_settings(metadata.get('script_settings'))
        for key in ('bundle_phase_sha256', 'exconstants_sha256', 'info_plist_sha256', 'executable_sha256'):
            if not isinstance(metadata.get(key), str) or not re.fullmatch('[0-9a-f]{64}', metadata[key]):
                raise RuntimeError('native shell metadata lacks ' + key)
        if metadata.get('jsbundle_format') not in ('hermes-bytecode', 'source'):
            raise RuntimeError('native shell metadata lacks its JS bundle format')
    with _native_shell_check('bundle-phase-mismatch'):
        shell, script = native_shell_bundle_phase((app / 'ios/Form.xcodeproj/project.pbxproj').read_text(encoding='utf-8'))
        if native_shell_bundle_phase_sha256(shell, script) != metadata['bundle_phase_sha256']:
            raise RuntimeError('this source\'s bundle phase differs from the shell\'s')
    with _native_shell_check('script-settings'):
        work_dir.mkdir(parents=True)
        (work_dir / 'tmp').mkdir()
        script_env = native_shell_settings_environment(settings, env=env, products=built.parent, tmp=work_dir / 'tmp')
        if (Path(script_env['PROJECT_DIR']).resolve() != (app / 'ios').resolve() or
                Path(script_env['PODS_ROOT']).resolve() != (app / 'ios/Pods').resolve()):
            raise RuntimeError('recorded PROJECT_DIR or PODS_ROOT is not this source\'s ios/ project')
    with _native_shell_check('hermesc-mismatch'):
        if native_shell_effective_hermesc_sha256(script_env) != hermesc_sha256:
            raise RuntimeError('the bundle phase hermesc differs from the Layer 2 hermesc')
    built.parent.mkdir(parents=True)
    try:
        extract_native_shell(shell_cache, built)
    except Exception as exc:
        reason = 'entries-mismatch' if isinstance(exc, NativeShellEntryMismatch) else 'archive-rejected'
        raise NativeShellMismatch(reason, exc) from exc
    with _native_shell_check('info-plist-mismatch'):
        info_bytes = (built / 'Info.plist').read_bytes()
        if hashlib.sha256(info_bytes).hexdigest() != metadata['info_plist_sha256']:
            raise RuntimeError('Info.plist differs from the shell metadata')
        info = plistlib.loads(info_bytes)
        if (info.get('CFBundleIdentifier') != E2E_ENTITLEMENTS['application-identifier'] or
                info.get('CFBundleExecutable') != 'Form' or info.get('CFBundleSupportedPlatforms') != ['iPhoneSimulator']):
            raise RuntimeError('Info.plist is not the Form simulator app')
    with _native_shell_check('exconstants-mismatch'):
        with _open_regular_nofollow(built / NATIVE_SHELL_EXCONSTANTS) as (stream, _):
            shell_config = stream.read(NATIVE_SHELL_MAX_APP_CONFIG_BYTES + 1)
        if hashlib.sha256(shell_config).hexdigest() != metadata['exconstants_sha256']:
            raise RuntimeError('EXConstants app.config differs from the shell metadata')
    with _native_shell_check('exconstants-stale'):
        fresh_config = resolve_native_shell_app_config(app=app, env=env, work_dir=work_dir, output=output)
        if fresh_config != shell_config:
            raise RuntimeError('the shell app.config differs from the freshly resolved Expo config')
    with _native_shell_check('exconstants-origin'):
        check_native_shell_app_config(fresh_config, mode=mode, api_url=api_url)
    with _native_shell_check('arm64-slice'):
        if not _verify_arm64_simulator_slice(built / 'Form', cwd=app, env=env):
            raise RuntimeError('Form is not an arm64 iOS Simulator executable')
    signing = {}
    if mode == 'e2e':
        with _native_shell_check('e2e-signing'):
            verify_e2e_simulator(built, expected_der=expected_der, cwd=app, env=env, output=output, manifest=signing)
    else:
        with _native_shell_check('launch-entitlements'):
            if macho_entitlement_section_names(built / 'Form'):
                raise RuntimeError('launch shell carries E2E entitlement sections')
        with _native_shell_check('codesign'):
            run(['codesign', '--verify', '--strict', '--ignore-resources', str(built / 'Form')],
                cwd=app, env=env, log=output / 'native-shell-signing-verification.log', timeout=30)
    script_file = work_dir / 'bundle-react-native-code-and-images.sh'
    script_file.write_text(script, encoding='utf-8')
    return {'metadata': metadata, 'built': built, 'shell': shell, 'script_file': script_file,
            'script_env': script_env, 'signing': signing, 'exconstants_sha256': metadata['exconstants_sha256']}


def complete_native_shell_bundle(restored, bundler):
    """Wait for the fresh bundle and prove it changed only bundle-owned paths of the verified shell."""
    try:
        bundler.result()
        built = restored['built']
        after = native_shell_tree_entries(built)
        outside = [path for path in native_shell_entry_diff(restored['metadata']['entries'], after)
                   if not _native_shell_stripped(path)]
        if outside:
            raise RuntimeError('bundle phase changed native shell entries: ' + ', '.join(outside[:20]))
        bundle = {entry['path']: entry for entry in after}.get('main.jsbundle')
        if not bundle or bundle['type'] != 'file' or not bundle['size']:
            raise RuntimeError('the fresh bundle phase produced no embedded JS bundle')
        bundle_format = native_shell_bundle_format(built / 'main.jsbundle')
        if bundle_format != restored['metadata']['jsbundle_format']:
            raise RuntimeError('fresh JS bundle format ' + bundle_format + ' differs from the shell\'s ' +
                               restored['metadata']['jsbundle_format'])
    except Exception as exc:
        raise NativeShellBundleError(str(exc)) from exc
    return {'main_jsbundle_sha256': bundle['sha256'], 'jsbundle_format': bundle_format,
            'stripped_path_count': sum(1 for entry in after if _native_shell_stripped(entry['path']))}


SIMULATOR_BOOT_PHASES = ('create', 'restore', 'disabled_jobs_write', 'boot', 'bootstatus',
                         'verify_disabled_jobs', 'install', 'total')


def new_boot_breakdown():
    """Monotonic seconds per simulator phase; None marks a phase this attempt never reached."""
    return dict.fromkeys(SIMULATOR_BOOT_PHASES)


@contextmanager
def boot_phase(breakdown, name):
    """Record a phase even when it fails or times out, so a hang shows where it stalled."""
    started = time.monotonic()
    try:
        yield
    finally:
        breakdown[name] = round((breakdown.get(name) or 0) + time.monotonic() - started, 3)


def load_average_sample():
    try:
        return [round(value, 2) for value in os.getloadavg()]
    except OSError:
        return None


def create_simulator(name, *, cwd, env, breakdown):
    with boot_phase(breakdown, 'create'):
        return capture(['xcrun', 'simctl', 'create', name, SIMULATOR_DEVICE_TYPE, SIMULATOR_RUNTIME],
                       cwd=cwd, env=env)


def boot_slim_simulator(device, *, cwd, env, output, manifest, breakdown, boot_timeout, bootstatus_timeout):
    """Write the slim disabled-job set, boot, wait for bootstatus and prove launchd applied it."""
    log = output / 'simulator.log'
    with boot_phase(breakdown, 'disabled_jobs_write'):
        write_simulator_disabled_jobs(device)
    with boot_phase(breakdown, 'boot'):
        run(simulator_boot_command(device), cwd=cwd, env=env, log=log, timeout=boot_timeout)
    with boot_phase(breakdown, 'bootstatus'):
        run_simctl_bootstatus(device, cwd=cwd, env=env, log=log, timeout=bootstatus_timeout)
    with boot_phase(breakdown, 'verify_disabled_jobs'):
        verify_simulator_disabled_jobs(device, cwd=cwd, env=env, output=output, manifest=manifest)


def install_simulator_app(device, built, *, cwd, env, output, breakdown):
    with boot_phase(breakdown, 'install'):
        run(['xcrun', 'simctl', 'install', device, str(built)], cwd=cwd, env=env,
            log=output / 'simulator.log', timeout=SIMULATOR_INSTALL_TIMEOUT_SECONDS)


class OverlappedWork:
    """One worker thread overlapped with simulator boot; cancel() also stops its owned subprocess group."""

    label = 'overlapped work'

    def __init__(self, name):
        self.value = self.error = self.seconds = None
        self.state = 'pending'
        self.cancelled = threading.Event()
        self.thread = threading.Thread(target=self._work, name=name, daemon=True)

    def _body(self):
        raise NotImplementedError

    def _work(self):
        started = time.monotonic()
        self.state = 'running'
        try:
            self.value = self._body()
            if self.cancelled.is_set():
                raise RuntimeError(self.label + ' cancelled')
            self.state = 'complete'
        except BaseException as exc:
            self.error = exc
            self.state = 'cancelled' if self.cancelled.is_set() else 'failed'
        finally:
            self.seconds = round(time.monotonic() - started, 3)

    def start(self):
        self.thread.start()
        return self

    def result(self):
        self.thread.join()
        if self.error is not None:
            raise self.error
        return self.value

    def cancel(self):
        self.cancelled.set()
        terminate_thread_process(self.thread.ident)
        deadline = time.monotonic() + (1 if CANCELLED else 15)
        while self.thread.is_alive() and time.monotonic() < deadline:
            self.thread.join(timeout=0.2)

    def summary(self):
        return {'state': self.state, 'seconds': self.seconds, 'overlapped_with': 'simulator'}


class MaestroPrecheck(OverlappedWork):
    """Install Maestro (light ZIP verify + unzip) while the simulator boots.

    The JVM version probes deliberately do NOT run here: on the 3-vCPU runner a cold
    simulator boot drives the load average past 100 and the JVM start-up then times out.
    e2e.execute runs them after boot, overlapped with the host settle window.
    """

    label = 'Maestro precheck'

    def __init__(self, *, scratch, output, cwd, env):
        self.scratch = scratch
        self.cache_dir = env.get('LIFT_MAESTRO_CACHE_DIR')
        super().__init__('maestro-precheck')

    def _body(self):
        return e2e.install_maestro(self.scratch, cache_dir=self.cache_dir, cache_write=False)


class NativeShellBundler(OverlappedWork):
    """Run the app target's real bundle phase into a verified shell while the simulator boots.

    react-native-xcode.sh compiles main.jsbundle and assets/ fresh from this source; launch keeps
    the warm Metro shim when allowed and E2E keeps --reset-cache. xcodebuild never runs here.
    """

    label = 'native shell bundling'

    def __init__(self, *, restored, app, output, mode):
        self.restored, self.app, self.output, self.mode = restored, Path(app), output, mode
        super().__init__('native-shell-bundle')

    def _body(self):
        return run([self.restored['shell'], str(self.restored['script_file'])], cwd=self.app / 'ios',
                   env=self.restored['script_env'], log=self.output / ('native-shell-' + self.mode + '-bundle.log'),
                   timeout=NATIVE_SHELL_BUNDLE_TIMEOUT_SECONDS)


def build(args):
    mode = getattr(args, 'mode', 'launch')
    # Explicit workflows pass --cache-mode; direct callers keep the historical per-mode default.
    cache_mode = getattr(args, 'cache_mode', None) or ('read' if mode == 'e2e' else 'write')
    if cache_mode not in ('read', 'write'):
        raise ValueError('cache mode must be read or write')
    jobs = int(getattr(args, 'jobs', 1) or 1)
    cache = getattr(args, 'cache_root', None)
    cache = Path(cache).resolve() if cache else None
    sim_image_cache = getattr(args, 'sim_image_cache', None)
    sim_image_cache = Path(sim_image_cache).resolve() if sim_image_cache else None
    save_sim_image = bool(getattr(args, 'save_sim_image', False))
    # Native shells are packed and proven inside scratch; only the trusted seed publishes them.
    prove_shell = bool(getattr(args, 'prove_shell_on_miss', False))
    save_shell_dir, save_e2e_shell_dir = (
        Path(value).absolute() if value else None
        for value in (getattr(args, 'save_shell_dir', None), getattr(args, 'save_e2e_shell_dir', None)))
    proves_build_shell = prove_shell or save_shell_dir is not None
    # Read-only consumers may reuse a verified shell; any mismatch falls back to the full build.
    use_shell = bool(getattr(args, 'use_shell', False))
    shell_cache = getattr(args, 'shell_cache', None)
    shell_cache = Path(shell_cache).absolute() if shell_cache else None
    shell_enabled = proves_build_shell or save_e2e_shell_dir is not None or use_shell
    source = Path(args.source).resolve()
    output = Path(args.output).resolve()
    output.mkdir(parents=True, exist_ok=False)
    manifest = {'schema': 'form-ios-simulator/v1', 'source_sha': args.sha,
                'status': 'failed', 'stage': 'identity', 'configuration': 'Release',
                'scheme': 'Form', 'architecture': 'arm64', 'signing': 'disabled',
                'api_url': 'http://127.0.0.1:9', 'authenticated_acceptance': False,
                'mode': mode, 'xcodebuild_jobs': jobs, 'cache_mode': cache_mode,
                'run_id': os.environ.get('GITHUB_RUN_ID'),
                'run_attempt': os.environ.get('GITHUB_RUN_ATTEMPT'),
                'runner_image': os.environ.get('ImageOS'),
                'runner_image_version': os.environ.get('ImageVersion'),
                'workflow_sha': os.environ.get('GITHUB_SHA')}
    env = os.environ.copy()
    device = None
    device_cleaned = False
    sim_image_saved_this_run = False
    enter_stage(manifest, 'identity')
    try:
        if not 1 <= jobs <= 4:
            raise ValueError('xcodebuild jobs must be between 1 and 4')
        if shell_enabled:
            manifest['native_shell'] = {'schema': NATIVE_SHELL_SCHEMA, 'prove_on_miss': prove_shell,
                                        'save_launch': save_shell_dir is not None,
                                        'save_e2e': save_e2e_shell_dir is not None, 'reuse': use_shell}
        if (save_shell_dir is not None or save_e2e_shell_dir is not None) and cache_mode != 'write':
            raise ValueError('native shell seeding requires the trusted write cache mode')
        if use_shell and cache_mode != 'read':
            raise ValueError('native shell reuse is only for read-only cache consumers')
        if save_e2e_shell_dir is not None and mode != 'launch':
            raise ValueError('the incremental E2E native shell is seeded only from a launch build')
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
        (manifest['xcode'], manifest['sdk'], manifest['node'], manifest['cocoapods']) = parallel_captures(
            [['xcodebuild', '-version'], ['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-version'],
             ['node', '--version'], ['pod', '--version']], cwd=source, env=env)
        if manifest['xcode'] != 'Xcode 27.0\nBuild version 27A266a':
            raise RuntimeError('unexpected Xcode toolchain; requalify the image')
        manifest['package_lock_sha256'] = sha256(source / 'apps/form/package-lock.json')
        manifest['host'] = host_profile()
        if cache:
            # Integrity-checked download caches and content-addressed build caches only:
            # npm verifies lockfile integrity, CocoaPods verifies spec checksums,
            # React Native verifies Maven SHA-1, the template is hash-pinned, and
            # ExpoModulesJSI / prebuilt-pods verify full source/toolchain SHA-256 hashes.
            for name in CACHE_DIRS:
                (cache / name).mkdir(parents=True, exist_ok=True)
            manifest['cache'] = {name.replace('-', '_') + '_restored_mb': directory_mb(cache / name)
                                 for name in CACHE_METRIC_DIRS}
        scratch_name = 'form-ios-build' if cache else None

        def cleanup_owned_device():
            nonlocal device_cleaned
            if device and not device_cleaned:
                device_cleaned = True
                cleanup_simulator(device, manifest, cancelled=CANCELLED)

        with owned_scratch(Path(args.scratch_parent).resolve(), manifest, scratch_name,
                           parallel_cleanup=cleanup_owned_device) as scratch:
            env.update(TMPDIR=str(scratch), TMP=str(scratch), TEMP=str(scratch),
                       npm_config_cache=str((cache or scratch) / ('npm' if cache else 'npm-cache')),
                       CP_HOME_DIR=str(scratch / 'cocoapods-home'),
                       CP_CACHE_DIR=str(cache / 'cocoapods' if cache else scratch / 'cocoapods-cache'),
                       COCOAPODS_DISABLE_STATS='true',
                       EXPO_PRECOMPILED_FLAVOR='release',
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
                api_env, api_npm_cache = api_install_env(env, cache)
                if cache:
                    manifest['cache']['api_npm_cache'] = api_npm_cache
                    if api_npm_cache == 'api-npm':
                        manifest['cache']['api_npm_restored_mb'] = directory_mb(cache / 'api-npm')

                def install_api():
                    try:
                        run(npm_ci, cwd=tree / 'services/api', env=api_env, log=output / 'api-install.log')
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
            for name in LOCAL_NATIVE_MODULES:
                if name not in autolinking:
                    raise RuntimeError('missing local native module in autolinking: ' + name)
            enter_stage(manifest, 'prebuild')
            template = cached_template(cache, scratch, manifest, cache_write=cache_mode == 'write')
            manifest['template_sha256'] = TEMPLATE_SHA256
            run(['node', 'node_modules/expo/bin/cli', 'prebuild', '--platform', 'ios', '--no-install',
                 '--template', str(template), '--skip-dependency-update', 'expo,react,react-native'],
                cwd=app, env=env, log=output / 'prebuild.log')
            if sha256(app / 'package-lock.json') != manifest['package_lock_sha256']:
                raise RuntimeError('prebuild changed the locked dependencies')
            (output / 'generated-package.json').write_text((app / 'package.json').read_text())
            native_shell_base = None
            if shell_enabled:
                # Layer 2 hashes the generated ios/ tree before pod install rewrites it.
                try:
                    native_shell_base = native_shell_layer2_base(
                        app=app, env=env, autolinking=autolinking,
                        toolchain={'xcode': manifest['xcode'], 'sdk': manifest['sdk'],
                                   'node': manifest['node'], 'pods': manifest['cocoapods']})
                except Exception as exc:
                    # Proofs and seeds fail closed; a reuse-only consumer just builds in full.
                    if proves_build_shell or save_e2e_shell_dir is not None:
                        raise
                    manifest['native_shell'].update(status='fallback', reason='layer2-unavailable',
                                                    detail=str(exc)[:300])
                else:
                    manifest['native_shell_layer2_inputs'] = native_shell_base
            derived = scratch / 'DerivedData'
            built = derived / 'Build/Products/Release-iphonesimulator/Form.app'
            expected_der = restored = None
            if use_shell and native_shell_base is not None:
                enter_stage(manifest, 'native-shell-restore')
                restore_started = time.monotonic()
                if mode == 'e2e':
                    # Encode only: the full build links these exact bytes later if reuse falls back.
                    expected_der = encode_e2e_entitlements(app=app, scratch=scratch, env=env, output=output)
                try:
                    restored = restore_verified_native_shell(
                        shell_cache=shell_cache, derived=derived, app=app, env=env, mode=mode,
                        api_url=manifest['api_url'],
                        layer2_sha256=compute_native_shell_layer2_digest(
                            native_shell_base, mode=mode, api_url=manifest['api_url'], expected_der=expected_der),
                        hermesc_sha256=native_shell_base['hermesc_sha256'], expected_der=expected_der,
                        work_dir=scratch / 'native-shell-reuse', output=output)
                except NativeShellMismatch as miss:
                    manifest['native_shell'].update(status='fallback', reason=miss.reason, detail=str(miss)[:300])
                    print('Native shell reuse falls back to pod install + xcodebuild: ' + str(miss), flush=True)
                manifest['native_shell']['restore_seconds'] = round(time.monotonic() - restore_started, 1)

            def package_app():
                enter_stage(manifest, 'package')
                zipped = output / ('Form-e2e-simulator-arm64.zip' if mode == 'e2e' else 'Form-simulator-arm64.zip')
                run(['ditto', '-c', '-k', '--sequesterRsrc', '--keepParent', str(built), str(zipped)],
                    cwd=app, env=env, log=output / 'package.log')
                manifest['archive_sha256'] = sha256(zipped)

            if restored is None:
                enter_stage(manifest, 'pods')
                if cache:
                    rn_cache = react_native_cache_dir()
                    manifest['cache']['react_native_tarballs_restored'] = sync_react_native_tarballs(
                        cache / 'react-native', rn_cache)
                run(['pod', 'install'], cwd=app / 'ios', env=env, log=output / 'pods.log')
                if cache and cache_mode == 'write':
                    manifest['cache']['react_native_tarballs_saved'] = sync_react_native_tarballs(
                        rn_cache, cache / 'react-native')
                manifest['expo_modules_jsi_patched'] = patch_expo_modules_jsi_script(app, jobs=jobs)
                prebuilt_pod_hashes, prebuilt_hit_pods = {}, set()
                if cache:
                    restore_expo_modules_jsi_cache(app=app, cache=cache, env=env, output=output, manifest=manifest)
                    prebuilt_pod_hashes, prebuilt_hit_pods = restore_prebuilt_pods_cache(
                        app=app, cache=cache, env=env, xcode_version=manifest['xcode'],
                        sdk=manifest['sdk'], output=output, manifest=manifest)
                node_binary, metro_cache_dir = prepare_metro_cache(
                    app=app, scratch=scratch, cache=cache, mode=mode, cache_mode=cache_mode,
                    manifest=manifest, env=env, real_node=shutil.which('node'))
                (app / 'ios/.xcode.env.local').write_text('export NODE_BINARY=' + json.dumps(node_binary) + '\n')
                manifest['pod_lock_sha256'] = sha256(app / 'ios/Podfile.lock')
                if mode == 'e2e':
                    enter_stage(manifest, 'simulator-entitlements')
                    if expected_der is None:
                        expected_der = prepare_e2e_entitlements(app=app, scratch=scratch, env=env, output=output,
                                                                manifest=manifest)
                    else:
                        # Encoded for the shell's Layer 2 before a fallback; link the same encoder output.
                        link_e2e_entitlements(app=app, scratch=scratch, env=env, output=output, manifest=manifest)
                enter_stage(manifest, 'build')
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
                # Shared by the build, its -showBuildSettings for shell proofs and the E2E shell relink.
                xcode_target = ['-workspace', str(app / 'ios/Form.xcworkspace'),
                                '-scheme', 'Form', '-configuration', 'Release', '-sdk', 'iphonesimulator',
                                '-destination', 'generic/platform=iOS Simulator', '-derivedDataPath', str(derived)]
                xcode_overrides = ['ARCHS=arm64', 'ONLY_ACTIVE_ARCH=YES',
                                   'CODE_SIGNING_ALLOWED=NO', 'CODE_SIGNING_REQUIRED=NO', 'CODE_SIGN_IDENTITY=',
                                   'DEBUG_INFORMATION_FORMAT=dwarf', 'DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT=NO',
                                   'COMPILER_INDEX_STORE_ENABLE=NO', *caching]
                telemetry = MemoryMonitor()
                build_log = output / 'xcodebuild.log'
                try:
                    with telemetry:
                        run(['xcodebuild', *xcode_target, '-jobs', str(jobs), '-showBuildTimingSummary',
                             *xcode_overrides, 'build'],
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
                if cache and cache_mode == 'write':
                    save_expo_modules_jsi_cache(app=app, cache=cache, env=env)
                    save_prebuilt_pods_cache(
                        derived=derived, cache=cache, pod_hashes=prebuilt_pod_hashes,
                        hit_pods=prebuilt_hit_pods, cwd=app, env=env, output=output, manifest=manifest)
                if cache_mode == 'write' and metro_cache_dir is not None:
                    manifest['cache']['metro_cache_saved_files'] = copy_regular_tree(
                        scratch / 'metro-cache', metro_cache_dir)
                    _prune_stale_metro_namespaces(metro_cache_dir.parent, keep_namespace=metro_cache_dir.name)
                bundle = built / 'main.jsbundle'
                if not bundle.is_file() or not bundle.stat().st_size:
                    raise RuntimeError('Release app is missing its embedded JS bundle')
                if mode == 'e2e':
                    enter_stage(manifest, 'signing')
                    verify_e2e_simulator(built, expected_der=expected_der, cwd=app, env=env,
                                       output=output, manifest=manifest)
                manifest['embedded_js_sha256'] = sha256(bundle)
                manifest['executable_sha256'] = sha256(built / 'Form')
                if proves_build_shell:
                    enter_stage(manifest, 'native-shell')
                    shell_der = expected_der if mode == 'e2e' else None
                    manifest['native_shell_proof'] = produce_native_shell(
                        built=built, app=app, work_dir=scratch / 'native-shell' / mode, env=env,
                        settings_command=['xcodebuild', *xcode_target, *xcode_overrides, '-showBuildSettings', '-json'],
                        mode=mode, api_url=manifest['api_url'],
                        layer2_sha256=compute_native_shell_layer2_digest(
                            native_shell_base, mode=mode, api_url=manifest['api_url'], expected_der=shell_der),
                        hermesc_sha256=native_shell_base['hermesc_sha256'],
                        pod_lock_sha256=manifest['pod_lock_sha256'], output=output, expected_der=shell_der,
                        save_dir=save_shell_dir)
                package_app()
            else:
                # Verified shell: no pod install, ExpoModulesJSI or xcodebuild. Only the bundle phase runs,
                # overlapped with simulator boot, with this run's Metro policy and API origin.
                enter_stage(manifest, 'native-shell-prepare')
                node_binary, _ = prepare_metro_cache(
                    app=app, scratch=scratch, cache=cache, mode=mode, cache_mode=cache_mode,
                    manifest=manifest, env=env, real_node=shutil.which('node'))
                (app / 'ios/.xcode.env.local').write_text('export NODE_BINARY=' + json.dumps(node_binary) + '\n')
                # Pods are not installed: an empty PODS_ROOT lets the phase source $PODS_ROOT/../.xcode.env*
                # exactly as under Xcode.
                Path(restored['script_env']['PODS_ROOT']).mkdir(exist_ok=True)
                manifest.update(restored['signing'])
            maestro_binary = bundler = None
            fresh_bundle = {}

            def install_app(target, phases):
                # A reused shell is installed only after its fresh bundle is proven.
                if bundler is not None and not fresh_bundle:
                    wait_started = time.monotonic()
                    fresh_bundle.update(complete_native_shell_bundle(restored, bundler))
                    manifest['native_shell']['bundle_wait_seconds'] = round(time.monotonic() - wait_started, 1)
                install_simulator_app(target, built, cwd=app, env=env, output=output, breakdown=phases)

            # Compilation has finished and released RAM/CPUs, so the light Maestro install
            # overlaps simulator boot; JVM version probes run later, in e2e.execute.
            precheck = MaestroPrecheck(scratch=scratch, output=output, cwd=tree / 'services/api',
                                       env=env).start() if mode == 'e2e' else None
            try:
                if restored is not None:
                    # xcodebuild never ran, so fresh JS/asset compilation overlaps the simulator boot.
                    bundler = NativeShellBundler(restored=restored, app=app, output=output, mode=mode).start()
                # The full build boots strictly after xcodebuild released RAM/CPUs; a verified shell
                # never compiles natively, so only its bundle phase overlaps the boot.
                enter_stage(manifest, 'simulator')
                boot_started = attempt_started = time.monotonic()
                breakdown = new_boot_breakdown()
                manifest['simulator_boot_breakdown_seconds'] = breakdown
                boot_load = manifest['simulator_boot_load_average'] = {'start': load_average_sample(), 'end': None}
                device = create_simulator('Form-CI-' + args.sha[:12], cwd=app, env=env, breakdown=breakdown)
                manifest.update(simulator_udid=device, simulator_runtime=SIMULATOR_RUNTIME,
                                simulator_device_type=SIMULATOR_DEVICE_TYPE,
                                simulator_disabled_jobs_count=len(SLIM_SIMULATOR_DISABLED_JOBS))
                sim_image_hit = False
                if sim_image_cache is not None:
                    with boot_phase(breakdown, 'restore'):
                        sim_image_hit = restore_simulator_image(
                            device=device, cache_dir=sim_image_cache,
                            runtime=SIMULATOR_RUNTIME, device_type=SIMULATOR_DEVICE_TYPE,
                            jobs=SLIM_SIMULATOR_DISABLED_JOBS)
                    manifest.setdefault('cache', {})['sim_image_restore_seconds'] = round(breakdown['restore'], 1)
                    manifest['cache']['sim_image_cache'] = 'hit' if sim_image_hit else 'miss'
                elif cache:
                    manifest.setdefault('cache', {})['sim_image_cache'] = 'disabled'

                if sim_image_hit:
                    # Warm consumer hit: enforce bounded timeouts and allow 1 clean cold slim-boot
                    # fallback ONLY on pre-acceptance failures (never retrying app launch or Maestro).
                    try:
                        boot_slim_simulator(device, cwd=app, env=env, output=output, manifest=manifest,
                                            breakdown=breakdown,
                                            boot_timeout=SIMULATOR_WARM_BOOT_TIMEOUT_SECONDS,
                                            bootstatus_timeout=SIMULATOR_WARM_BOOTSTATUS_TIMEOUT_SECONDS)
                        manifest['simulator_boot_seconds'] = round(time.monotonic() - boot_started, 1)
                        install_app(device, breakdown)
                    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as warm_exc:
                        breakdown['total'] = round(time.monotonic() - attempt_started, 3)
                        print('sim-image warm pre-acceptance failed, falling back to clean cold slim-boot: ' +
                              str(warm_exc), flush=True)
                        broken_device = device
                        fallback_cleanup = {}
                        cleanup_simulator(broken_device, fallback_cleanup, cancelled=CANCELLED)
                        if fallback_cleanup.get('cleanup_errors') or not fallback_cleanup.get('simulator_removed'):
                            cleanup_errs = fallback_cleanup.get('cleanup_errors') or [
                                'warm sim-image fallback simulator removal unconfirmed'
                            ]
                            manifest.setdefault('cleanup_errors', []).extend(cleanup_errs)
                            device = None
                            device_cleaned = True
                            raise RuntimeError('warm sim-image rollback cleanup failed: ' + '; '.join(cleanup_errs)) from warm_exc
                        device = None
                        fallback_boot_started = attempt_started = time.monotonic()
                        # Keep the failed warm attempt's phase timings beside the fallback's own.
                        breakdown = dict(new_boot_breakdown(), warm_attempt=breakdown)
                        manifest['simulator_boot_breakdown_seconds'] = breakdown
                        device = create_simulator('Form-CI-' + args.sha[:12] + '-fallback',
                                                  cwd=app, env=env, breakdown=breakdown)
                        manifest['simulator_udid'] = device
                        manifest.setdefault('cache', {}).update(
                            sim_image_cache='fallback',
                            sim_image_fallback=True,
                            sim_image_fallback_reason=str(warm_exc),
                        )
                        boot_slim_simulator(device, cwd=app, env=env, output=output, manifest=manifest,
                                            breakdown=breakdown,
                                            boot_timeout=SIMULATOR_COLD_BOOT_TIMEOUT_SECONDS,
                                            bootstatus_timeout=SIMULATOR_COLD_BOOTSTATUS_TIMEOUT_SECONDS)
                        manifest['simulator_boot_seconds'] = round(time.monotonic() - fallback_boot_started, 1)
                        install_app(device, breakdown)
                elif sim_image_cache is not None and save_sim_image:
                    # Seed proof: cold boot UDID A -> verify disabled jobs -> shutdown -> save image ->
                    # positively delete UDID A -> create fresh UDID B -> restore image into B -> boot B
                    # -> install & accept Form.app on B BEFORE publishing.
                    boot_slim_simulator(device, cwd=app, env=env, output=output, manifest=manifest,
                                        breakdown=breakdown,
                                        boot_timeout=SIMULATOR_COLD_BOOT_TIMEOUT_SECONDS,
                                        bootstatus_timeout=SIMULATOR_COLD_BOOTSTATUS_TIMEOUT_SECONDS)
                    breakdown['total'] = round(time.monotonic() - attempt_started, 3)
                    save_started = time.monotonic()
                    run(['xcrun', 'simctl', 'shutdown', device], cwd=app, env=env,
                        log=output / 'simulator.log', timeout=SIMULATOR_SHUTDOWN_TIMEOUT_SECONDS)
                    save_simulator_image(
                        device=device, cache_dir=sim_image_cache,
                        runtime=SIMULATOR_RUNTIME, device_type=SIMULATOR_DEVICE_TYPE,
                        jobs=SLIM_SIMULATOR_DISABLED_JOBS)
                    sim_image_saved_this_run = True
                    manifest.setdefault('cache', {})['sim_image_save_seconds'] = round(
                        time.monotonic() - save_started, 1)
                    source_device = device
                    seed_cleanup = {}
                    cleanup_simulator(source_device, seed_cleanup, cancelled=CANCELLED, already_shutdown=True)
                    if seed_cleanup.get('cleanup_errors') or not seed_cleanup.get('simulator_removed'):
                        cleanup_errs = seed_cleanup.get('cleanup_errors') or [
                            'seed source simulator removal unconfirmed'
                        ]
                        manifest.setdefault('cleanup_errors', []).extend(cleanup_errs)
                        device = None
                        device_cleaned = True
                        raise RuntimeError('seed source simulator cleanup failed: ' + '; '.join(cleanup_errs))
                    device = None
                    manifest['cache']['sim_image_seed_source_removed'] = True
                    proof_boot_started = attempt_started = time.monotonic()
                    breakdown = dict(new_boot_breakdown(), seed_source_attempt=breakdown)
                    manifest['simulator_boot_breakdown_seconds'] = breakdown
                    device = create_simulator('Form-CI-' + args.sha[:12] + '-proof',
                                              cwd=app, env=env, breakdown=breakdown)
                    if device == source_device:
                        raise RuntimeError('seed proof simulator reused source UDID')
                    manifest['simulator_udid'] = device
                    with boot_phase(breakdown, 'restore'):
                        proof_restored = restore_simulator_image(
                            device=device, cache_dir=sim_image_cache,
                            runtime=SIMULATOR_RUNTIME, device_type=SIMULATOR_DEVICE_TYPE,
                            jobs=SLIM_SIMULATOR_DISABLED_JOBS,
                        )
                    if not proof_restored:
                        raise RuntimeError('seed proof restore into fresh UDID failed')
                    boot_slim_simulator(device, cwd=app, env=env, output=output, manifest=manifest,
                                        breakdown=breakdown,
                                        boot_timeout=SIMULATOR_WARM_BOOT_TIMEOUT_SECONDS,
                                        bootstatus_timeout=SIMULATOR_WARM_BOOTSTATUS_TIMEOUT_SECONDS)
                    manifest['cache']['sim_image_cache'] = 'saved'
                    manifest['cache']['sim_image_seed_proof'] = 'restored'
                    manifest['simulator_boot_seconds'] = round(time.monotonic() - proof_boot_started, 1)
                    install_app(device, breakdown)
                else:
                    boot_slim_simulator(device, cwd=app, env=env, output=output, manifest=manifest,
                                        breakdown=breakdown,
                                        boot_timeout=SIMULATOR_COLD_BOOT_TIMEOUT_SECONDS,
                                        bootstatus_timeout=SIMULATOR_COLD_BOOTSTATUS_TIMEOUT_SECONDS)
                    manifest['simulator_boot_seconds'] = round(time.monotonic() - boot_started, 1)
                    install_app(device, breakdown)
                breakdown['total'] = round(time.monotonic() - attempt_started, 3)
                boot_load['end'] = load_average_sample()
                if precheck is not None:
                    # Usually already finished; this stage records only the residual wait.
                    enter_stage(manifest, 'maestro-precheck')
                    maestro_binary = precheck.result()
            except BaseException:
                if bundler is not None:
                    bundler.cancel()
                if precheck is not None:
                    precheck.cancel()
                raise
            finally:
                if bundler is not None:
                    manifest['native_shell']['bundle'] = bundler.summary()
                if precheck is not None:
                    manifest['maestro_precheck'] = precheck.summary()
                load = manifest.get('simulator_boot_load_average')
                if load is not None and load['end'] is None:
                    load['end'] = load_average_sample()
            if restored is not None:
                metadata = restored['metadata']
                manifest['embedded_js_sha256'] = sha256(built / 'main.jsbundle')
                manifest['executable_sha256'] = sha256(built / 'Form')
                # Reused native provenance stays separate from the JS/assets compiled in this run.
                manifest['native_shell'].update(
                    status='hit', layer2_sha256=metadata['layer2_sha256'], tar_sha256=metadata['tar_sha256'],
                    pod_lock_sha256=metadata['pod_lock_sha256'], shell_executable_sha256=metadata['executable_sha256'],
                    exconstants_sha256=restored['exconstants_sha256'], fresh_bundle=fresh_bundle,
                    bundle_seconds=bundler.seconds, parallel_boot=True)
                package_app()
            if mode == 'e2e':
                enter_stage(manifest, 'journeys')
                e2e.execute(tree=tree, scratch=scratch, output=output, device=device, env=env,
                            manifest=manifest, maestro_binary=maestro_binary,
                            maestro_versions=None)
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
                if save_e2e_shell_dir is not None:
                    # Launch acceptance is complete; release the simulator before relinking for E2E.
                    cleanup_owned_device()
                    enter_stage(manifest, 'native-shell-e2e')
                    manifest['native_shell_e2e_proof'] = seed_incremental_e2e_native_shell(
                        tree=tree, app=app, scratch=scratch, env=env, built=built,
                        xcode_target=xcode_target, xcode_overrides=xcode_overrides, jobs=jobs,
                        base=native_shell_base, pod_lock_sha256=manifest['pod_lock_sha256'],
                        output=output, save_dir=save_e2e_shell_dir)
                enter_stage(manifest, 'complete')
                manifest.update(status='passed', process_alive_after_seconds=15)
    except BaseException as exc:
        if sim_image_saved_this_run:
            _clear_sim_image_cache(sim_image_cache)
            manifest.setdefault('cache', {})['sim_image_cache'] = 'aborted'
        # A failed run never leaves a staged shell behind for the seed's save steps.
        for shell_dir in (save_shell_dir, save_e2e_shell_dir):
            clear_native_shell_dir(shell_dir)
        manifest['error'] = str(exc)
        raise
    finally:
        with e2e.cleanup_signals(CANCELLED):
            if device and not device_cleaned:
                device_cleaned = True
                cleanup_simulator(device, manifest, cancelled=CANCELLED)
        manifest['scratch_removed'] = not Path(manifest.get('scratch_root', '/')).exists()
        if manifest.get('stage') != 'complete':
            enter_stage(manifest, manifest.get('stage'))
        manifest.pop('_stage_started', None)
        if cache and cache_mode == 'write':
            # Read-only consumers export nothing, so a final du -sk walk would only add latency.
            manifest.setdefault('cache', {}).update(
                {name.replace('-', '_') + '_final_mb': directory_mb(cache / name)
                 for name in CACHE_METRIC_DIRS if (cache / name).is_dir()})
        cleanup_failed = bool(manifest.get('cleanup_errors')) and manifest['status'] == 'passed'
        if cleanup_failed:
            if sim_image_saved_this_run:
                _clear_sim_image_cache(sim_image_cache)
                manifest.setdefault('cache', {})['sim_image_cache'] = 'aborted'
            for shell_dir in (save_shell_dir, save_e2e_shell_dir):
                clear_native_shell_dir(shell_dir)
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
    if len(sys.argv) == 3 and sys.argv[1] == '--cache-key-driver':
        print(workflow_cache_driver_digest(Path(__file__), sys.argv[2]))
        sys.exit(0)
    parser = argparse.ArgumentParser(description=__doc__)
    for option in ['source', 'output', 'scratch-parent', 'sha']:
        parser.add_argument('--' + option, required=True)
    parser.add_argument('--mode', choices=['launch', 'e2e'], default='launch')
    parser.add_argument('--jobs', type=int, default=1, help='xcodebuild -jobs (1-4)')
    parser.add_argument('--cache-root', help='Persistent integrity-checked download and compiler cache root')
    parser.add_argument('--cache-mode', choices=('read', 'write'), default=None,
                        help='write exports/prunes local caches (trusted seed only); read never does. '
                             'Default: read for e2e, write for launch')
    parser.add_argument('--sim-image-cache', help='Directory for pre-migrated shut-down simulator container cache')
    parser.add_argument('--save-sim-image', action='store_true',
                        help='Snapshot and save pre-migrated simulator container on cold miss (seed job only)')
    parser.add_argument('--prove-shell-on-miss', action='store_true',
                        help='Pack this build\'s native shell inside scratch and prove its live round trip')
    parser.add_argument('--save-shell-dir',
                        help='Publish the proven native shell of this build here (trusted seed only)')
    parser.add_argument('--save-e2e-shell-dir',
                        help='Relink the launch build for E2E and publish its proven native shell here '
                             '(trusted seed only)')
    parser.add_argument('--shell-cache',
                        help='Restored native shell directory for --use-shell (read-only consumers only)')
    parser.add_argument('--use-shell', action='store_true',
                        help='Reuse a fully re-verified native shell and compile only JS/assets; '
                             'any mismatch falls back to pod install + xcodebuild')
    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, interrupted)
    build(parser.parse_args())
