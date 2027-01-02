#!/usr/bin/env python3
"""Build an exact Form revision on a disposable GitHub macOS runner."""

import argparse
from collections import deque
import concurrent.futures
from contextlib import contextmanager
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import plistlib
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


# Heavy work on a Mac goes through the machine's shared build queue, so that builds from
# different projects cannot flood it together.
# Where build-gate is absent (CI, Linux) every command stays as it is; --jobs is at most 4,
# inside the contract's limit of 6.
BUILD_GATE_NOT_STARTED = 75
# The wrapper takes up to 20 seconds to stop its build; killing it sooner leaves the build running.
BUILD_GATE_STOP_SECONDS = 25
# React Native prints this for either library when its one request to Maven fails.
PREBUILT_LIBRARY_MISSED = b'No prebuilt artifacts found, reverting to building from source.'
POD_RETRY_SECONDS = (10, 30)


class BuildGateWaiting(RuntimeError):
    """build-gate exit 75: the step never started. It is not a failed build, and is not retried."""

    def __init__(self, command):
        label = command[command.index('--label') + 1]
        step = 'simulator' if 'simulator' in label else 'build'
        super().__init__(f'waiting for room, {step} did not start ({label} was still queued; '
                         'see `build-gate status`)')


def find_build_gate():
    if sys.platform != 'darwin':
        return None
    path = shutil.which('build-gate') or str(Path.home() / '.local/bin/build-gate')
    return path if os.access(path, os.X_OK) else None


def gate_command(gate, label, command, *, max_jobs=None):
    """Queue one heavy command. build-gate replaces a `{jobs}` argument with the granted count."""
    if gate is None:
        return command
    limit = [] if max_jobs is None else ['--max-jobs', str(max_jobs)]
    return [gate, 'run', '--label', label, *limit, '--', *command]


def is_gated(command):
    return Path(str(command[0])).name == 'build-gate'


def check_gate_admission(command, status):
    if status == BUILD_GATE_NOT_STARTED and is_gated(command):
        raise BuildGateWaiting(command)


def run(command, *, cwd, env, log, timeout=None, check=True, cancel_event=None):
    """Retain output and terminate the exact child process group on interruption."""
    if cancel_event is not None and cancel_event.is_set():
        return 0
    print('Running ' + str(command[0]) + ' (' + log.name + ')', flush=True)
    gated = is_gated(command)
    if gated:
        print('Queued through build-gate; `build-gate status` shows the line.', flush=True)
    tid = threading.get_ident()
    with log.open('a') as stream:
        stream.write('$ ' + ' '.join(map(str, command)) + '\n')
        stream.flush()
        process = subprocess.Popen(command, cwd=cwd, env=env, stdout=stream,
                                   stderr=subprocess.STDOUT, start_new_session=True)
        cancelled_on_start = False
        with _ACTIVE_PROCESSES_LOCK:
            if cancel_event is not None and cancel_event.is_set():
                cancelled_on_start = True
            else:
                _ACTIVE_PROCESSES[tid] = process
        if cancelled_on_start:
            try:
                if process.poll() is None:
                    try:
                        os.killpg(process.pid, signal.SIGTERM)
                    except ProcessLookupError:
                        pass
                try:
                    process.wait(timeout=1)
                except subprocess.TimeoutExpired:
                    try:
                        os.killpg(process.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                    process.wait(timeout=0.3)
            except (OSError, subprocess.TimeoutExpired) as cleanup_error:
                stream.write('Child cleanup error: ' + str(cleanup_error) + '\n')
            return 0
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
                    process.wait(timeout=BUILD_GATE_STOP_SECONDS if gated else 1 if CANCELLED else 10)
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
        if cancel_event is not None and cancel_event.is_set():
            return status
        check_gate_admission(command, status)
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
    try:
        return subprocess.check_output(command, cwd=cwd, env=env, text=True).strip()
    except subprocess.CalledProcessError as exc:
        check_gate_admission(command, exc.returncode)
        raise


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
    manifest.setdefault('launch_diagnostics', {})
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        container_future = pool.submit(
            diagnostic, ['xcrun', 'simctl', 'get_app_container', device, bundle_id, 'app'],
            name='installed-container', **probe)
        processes_future = pool.submit(
            diagnostic, ['xcrun', 'simctl', 'spawn', device, 'launchctl', 'list'],
            name='processes', echo=False, **probe)
        container_future.result()
        processes_rc = processes_future.result()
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


def cleanup_simulator(device, manifest, *, cancelled):
    """Shut down and delete the owned simulator, failing unless removal is proven.

    A slow CoreSimulator can finish an operation after the client times out, so a
    timeout is excused only when the device is then confirmed absent; command
    failures and an unconfirmed removal remain cleanup errors.
    """
    started = time.monotonic()
    errors, timeouts = [], []
    listed = None
    for operation in ('shutdown', 'delete'):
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


def measure_cache_dirs_mb(cache, *, suffix, only_existing=False):
    targets = [name for name in CACHE_METRIC_DIRS
               if not only_existing or (cache / name).is_dir()]
    if not targets:
        return {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(targets)) as pool:
        futures = {name: pool.submit(directory_mb, cache / name) for name in targets}
        return {name.replace('-', '_') + suffix: futures[name].result() for name in targets}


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


def _has_cache_data(cache, *parts, pattern='**/*'):
    try:
        directory = cache
        for part in parts:
            directory = directory / part
            if directory.is_symlink() or not directory.is_dir():
                return False
        for path in directory.glob(pattern):
            info = path.lstat()
            if stat.S_ISREG(info.st_mode) and info.st_size > 0:
                return True
    except OSError:
        return False
    return False


def downloads_export_ready(cache):
    """Logs, version files and checksum sidecars alone are not downloads."""
    template = cache / 'expo-template' / Path(TEMPLATE_URL).name
    try:
        return (not template.parent.is_symlink() and not template.is_symlink() and
                template.is_file() and sha256(template) == TEMPLATE_SHA256 and
                _has_cache_data(cache, 'npm', '_cacache', 'content-v2') and
                any(_has_cache_data(cache, 'cocoapods', 'Pods', kind) for kind in ('Release', 'External')) and
                _has_cache_data(cache, 'react-native', pattern='*.tar.gz'))
    except OSError:
        return False


def compiler_reuse(log):
    # Xcode can print both a replay diagnostic and a bare/local hit for one CAS key.
    seen = {'hit': set(), 'miss': set()}
    remark = re.compile(
        r'^note: (?:'
        r'[Rr]eplay(?:ed)? cache (hit)(?::| for key:)'
        r'|[Cc]ache (hit|miss):'
        r'|[Ll]ocal cache (found|miss) for key:'
        r') llvmcas://([0-9a-f]{64})(?: |$)'
    )
    try:
        with log.open(errors='replace') as stream:
            for line in stream:
                match = remark.match(line)
                if match:
                    kind = match[1] or match[2] or match[3]
                    seen['hit' if kind in ('hit', 'found') else 'miss'].add(match[4])
    except OSError:
        return 'unavailable'
    if not any(seen.values()):
        return 'unavailable'
    return f"hits={len(seen['hit'])} misses={len(seen['miss'])}"


def cache_summary(evidence, env):
    """Report archive matches separately from measured compiler and journey work."""
    try:
        manifest = json.loads((evidence / 'manifest.json').read_text())
    except (OSError, ValueError):
        manifest = {}

    def duration(section, key):
        values = manifest.get(section) if isinstance(manifest, dict) else None
        seconds = values.get(key) if isinstance(values, dict) else None
        return f'{seconds}s' if type(seconds) in (int, float) and seconds >= 0 else 'n/a'

    names = ('downloads', 'compiler', 'prebuilt_pods', 'metro', 'maestro')
    states = ' '.join(f"{name}={env.get(name.upper(), 'n/a')}" for name in names)
    return (f"Archives — {states} cache_root_enabled={env.get('CACHE_USABLE') == 'true'} "
            f"xcodebuild={duration('build_telemetry', 'elapsed_seconds')} "
            f"maestro_journeys={duration('startup_seconds', 'maestro')} "
            f"— Distinct compiler CAS keys {compiler_reuse(evidence / 'xcodebuild.log')}")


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

SIMULATOR_COLD_BOOT_TIMEOUT_SECONDS = 300
SIMULATOR_COLD_BOOTSTATUS_TIMEOUT_SECONDS = 300
SIMULATOR_INSTALL_TIMEOUT_SECONDS = 180

PREBUILT_PODS = (
    'RNReanimated',
    'RNSVG',
    'RNWorklets',
    'RNGestureHandler',
    'react-native-safe-area-context',
    'ReactCodegen',
    'react-native-webrtc',
    'ReactAppDependencyProvider',
)
PREBUILT_POD_SOURCE_DIRS = {
    'RNReanimated': 'node_modules/react-native-reanimated',
    'RNSVG': 'node_modules/react-native-svg',
    'RNWorklets': 'node_modules/react-native-worklets',
    'RNGestureHandler': 'node_modules/react-native-gesture-handler',
    'react-native-safe-area-context': 'node_modules/react-native-safe-area-context',
    'ReactCodegen': 'ios/build/generated/ios',
    'react-native-webrtc': 'node_modules/react-native-webrtc',
    'ReactAppDependencyProvider': 'ios/build/generated/ios/ReactAppDependencyProvider',
}
# Vendored framework dependencies of prebuilt pods whose headers/xcconfigs live outside Pods/Headers.
PREBUILT_POD_EXTRA_SUPPORT_PODS = ('JitsiWebRTC',)
PREBUILT_POD_EXTRA_NATIVE_DIRS = ('ios/Pods/JitsiWebRTC',)
PREBUILT_POD_NATIVE_SUFFIXES = frozenset({
    '.c', '.cc', '.cpp', '.cxx', '.m', '.mm', '.h', '.hh', '.hpp', '.hxx',
    '.inl', '.inc', '.s', '.swift', '.modulemap', '.podspec', '.json',
    '.metal', '.def', '.pch', '.xcconfig', '.plist', '.rb',
})
PREBUILT_POD_HASH_SCHEMA = 'v2'
# Bump only for incompatible pod build, pod-list, or archive changes not covered by the
# post-install fingerprints. Unrelated edits to this script must not churn it.
PREBUILT_PODS_CACHE_EPOCH = 'a275ede93a076db44bfb533541bbe35a0f614d9e83ea6365639b830c9f6db726'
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

const scriptChanges = [];
const dsymGuardMarker = '# lift-no-dsym-guard';
const noDSYMGuard = '# lift-no-dsym-guard\n' +
    'if [ "$DEBUG_INFORMATION_FORMAT" = dwarf ] && ' +
    '[ "$DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT" = NO ]; then ' +
    'if [ -n "${SCRIPT_OUTPUT_FILE_0:-}" ]; then ' +
    'mkdir -p "$(dirname "$SCRIPT_OUTPUT_FILE_0")" && touch "$SCRIPT_OUTPUT_FILE_0" || exit $?; ' +
    'fi; exit 0; fi\n';
const isPosixShell = shellPath => {
    const shell = unquote(shellPath || '').trim();
    return !shell || /(?:^|\/)(?:sh|bash)$/.test(shell);
};
const expoDSYMPhasePattern = /^(?:\[CP-User\] )?\[Expo\] Resolve [A-Za-z0-9_.-]+ dSYM source maps$/;
const isExpoDSYMPhase = (podName, phaseName) =>
    phaseName === '[Expo] Resolve ' + podName + ' dSYM source maps' ||
    phaseName === '[CP-User] [Expo] Resolve ' + podName + ' dSYM source maps' ||
    expoDSYMPhasePattern.test(phaseName);
const targetSections = [
    ['PBXNativeTarget', targets],
    ['PBXAggregateTarget', objects.PBXAggregateTarget || {}],
];
for (const [section, sectionTargets] of targetSections) {
    for (const [targetId, target] of Object.entries(sectionTargets)) {
        if (!target || typeof target !== 'object') continue;
        const podName = unquote(target.name);
        for (const phaseRef of target.buildPhases || []) {
            const id = refValue(phaseRef);
            const phase = shellSection[id];
            if (!phase || typeof phase.shellScript !== 'string') continue;
            const name = unquote(phase.name);
            if (section === 'PBXNativeTarget' && podName === 'ReactCodegen' && skipGenerateSpecs &&
                snapshots.ReactCodegen && name === '[CP-User] Generate Specs' &&
                snapshots.ReactCodegen.existingShellIds.includes(id)) {
                phase.shellScript = JSON.stringify(':\n');
                scriptChanges.push({ section, targetId, id, name, script: phase.shellScript, kind: 'codegen' });
            } else if (isExpoDSYMPhase(podName, name) && isPosixShell(phase.shellPath) &&
                !phase.shellScript.includes(dsymGuardMarker)) {
                // Preserve the existing Xcode-escaped script after the guard.
                phase.shellScript = phase.shellScript.startsWith('"')
                    ? JSON.stringify(noDSYMGuard).slice(0, -1) + phase.shellScript.slice(1)
                    : JSON.stringify(noDSYMGuard + phase.shellScript);
                scriptChanges.push({ section, targetId, id, name, script: phase.shellScript, kind: 'dsym' });
            }
        }
    }
}

if (Object.keys(snapshots).length === 0 && scriptChanges.length === 0) {
    console.log('Generate Specs skipped: 0, Expo dSYM phases guarded: 0');
    process.exit(0);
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

    for (const { section, targetId, id, name, script } of scriptChanges) {
        const rSectionTargets = rObjects[section] || {};
        if (!(rSectionTargets[targetId]?.buildPhases || []).map(refValue).includes(id) ||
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


def verify_simulator_disabled_jobs(device, *, jobs=SLIM_SIMULATOR_DISABLED_JOBS,
                                   cwd, env, output, manifest, timeouts=(30, 60, 60)):
    """Prove launchd_sim applied our disabled jobs via `launchctl print-disabled system`.

    A freshly booted simulator on a small runner can leave this read-only query hanging, so only a timeout is
    tried again. Any answer, including a failed or empty one, is final.
    """
    command = ['xcrun', 'simctl', 'spawn', device, 'launchctl', 'print-disabled', 'system']
    log_path = Path(output) / 'simulator-disabled-jobs.log'
    for attempt, timeout in enumerate(timeouts, start=1):
        manifest['simulator_disabled_jobs_attempts'] = attempt
        try:
            result = subprocess.run(
                command, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout, check=False)
            break
        except subprocess.TimeoutExpired:
            if attempt == len(timeouts):
                raise
            print(f'Retrying launchctl print-disabled after no answer in {timeout} seconds', flush=True)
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


def run_simctl_bootstatus(device, *, cwd, env, log, timeout=None, gate=None):
    """Run simctl bootstatus -b with 1 bounded retry for the SimDeviceSet devicePair SIGABRT race.

    With a gate, `build-gate sim-boot` runs that same command once there is room.
    """
    command = ['xcrun', 'simctl', 'bootstatus', device, '-b']
    aborted = (-signal.SIGABRT,)
    if gate is not None:
        # The gate times the boot itself; a timeout here would also count the wait for room.
        limit = SIMULATOR_COLD_BOOT_TIMEOUT_SECONDS + SIMULATOR_COLD_BOOTSTATUS_TIMEOUT_SECONDS
        command = [gate, 'sim-boot', '--label', 'Lift simulator boot', '--run-timeout', str(limit), device]
        aborted += (128 + signal.SIGABRT,)
    for attempt in range(2):
        start_offset = log.stat().st_size if log.exists() else 0
        try:
            run(command, cwd=cwd, env=env, log=log, timeout=timeout)
            return 0
        except subprocess.CalledProcessError as exc:
            if attempt == 0 and exc.returncode in aborted:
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


def _hash_pod_config(digest, app_path, *, installed):
    """Keep the Actions key and installed Pod fingerprints on the same source inputs."""
    configs = ('app.config.ts', 'app.config.js', 'app.config.cjs', 'app.config.mjs', 'scripts/ship-config.cjs')
    if not installed:
        if not (app_path / 'app.json').is_file() or not any((app_path / name).is_file() for name in configs):
            raise ValueError('missing Pod configuration')
        descriptors = ('*.podspec', 'app.plugin.*', 'expo-module.config.json')
        if not any(path.is_file() for pattern in descriptors for path in (app_path / 'modules').rglob(pattern)):
            raise ValueError('missing local module descriptors')
    for rel_file in ('app.json', *configs):
        _hash_optional_file(digest, app_path, rel_file)
    if installed:
        # Preserve the v2 byte order for generated inputs.
        _hash_optional_file(digest, app_path, 'ios/Pods/React-Core-prebuilt/React-VFS.yaml')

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


def compute_pod_input_digest(app):
    if not re.fullmatch('[0-9a-f]{64}', PREBUILT_PODS_CACHE_EPOCH):
        raise ValueError('invalid Pod cache epoch')
    digest = hashlib.sha256(os.fsencode(f'DRIVER_SHA256={PREBUILT_PODS_CACHE_EPOCH}\n'))
    _hash_pod_config(digest, Path(app), installed=False)
    return digest.hexdigest()


def _digest_optional_directory(base_dir, *, prefix, suffixes=None, skip_dirs=(), dereference_within=None):
    if base_dir.is_dir() and not base_dir.is_symlink():
        sub = hashlib.sha256()
        _hash_directory_files(
            sub, base_dir, prefix=prefix, suffixes=suffixes,
            skip_dirs=skip_dirs, dereference_within=dereference_within,
        )
        return os.fsencode(f'DIR_SHA256 {prefix}\n{sub.hexdigest()}\n')
    return os.fsencode(f'ABSENT_DIR {prefix}\n')


def compute_prebuilt_pod_shared_digest(*, app, env, xcode_version=None, clang_version=None,
                                       swiftc_version=None, sdk_version=None, pbxproj_text=None,
                                       parsed=None):
    """Compute the post-pod-install shared native-input digest across toolchain, config, and all prebuilt pods."""
    app_path = Path(app)
    app_resolved = app_path.resolve()
    pbxproj = app_path / 'ios/Pods/Pods.xcodeproj/project.pbxproj'
    podfile_lock = app_path / 'ios/Podfile.lock'
    if (pbxproj.is_symlink() or not pbxproj.is_file() or
            podfile_lock.is_symlink() or not podfile_lock.is_file()):
        return None
    if parsed is None:
        if pbxproj_text is None:
            pbxproj_text = pbxproj.read_text(encoding='utf-8', errors='replace')
        parsed = _PrebuiltPodsProject(pbxproj_text, app_path)
    project_fp = parsed.project_fingerprint
    if not project_fp:
        return None

    if xcode_version is None:
        try:
            xcode_version = capture(['xcodebuild', '-version'], cwd=app_path, env=env).strip()
        except (OSError, subprocess.SubprocessError):
            return None
    if clang_version is None:
        try:
            clang_version = capture(['xcrun', 'clang', '--version'], cwd=app_path, env=env).strip()
        except (OSError, subprocess.SubprocessError):
            return None
    if swiftc_version is None:
        try:
            swiftc_version = capture(['xcrun', 'swiftc', '--version'], cwd=app_path, env=env).strip()
        except (OSError, subprocess.SubprocessError):
            return None
    if sdk_version is None:
        try:
            sdk_version = capture(['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-version'],
                                  cwd=app_path, env=env).strip()
        except (OSError, subprocess.SubprocessError):
            return None
    if not (xcode_version and clang_version and swiftc_version and sdk_version):
        return None

    # Hash independent header, support, and pod source directories in parallel, folding in fixed order.
    dir_tasks = [
        (app_path / 'ios/Pods/Headers',
         dict(prefix='Pods/Headers', suffixes=None, skip_dirs=('.git',), dereference_within=app_resolved)),
        (app_path / 'ios/Pods/Local Podspecs',
         dict(prefix='Pods/Local Podspecs', suffixes=None)),
    ]
    for pod_name in PREBUILT_PODS:
        dir_tasks.append((
            app_path / 'ios/Pods/Target Support Files' / pod_name,
            dict(prefix=f'Target Support Files/{pod_name}'),
        ))
        source_rel = PREBUILT_POD_SOURCE_DIRS[pod_name]
        if pod_name == 'ReactCodegen':
            dir_tasks.append((
                app_path / source_rel,
                dict(prefix=source_rel, suffixes=None, skip_dirs=('node_modules', '.git')),
            ))
        else:
            dir_tasks.append((
                app_path / source_rel,
                dict(prefix=source_rel, suffixes=PREBUILT_POD_NATIVE_SUFFIXES,
                     skip_dirs=('node_modules', '.git', 'android')),
            ))
    for extra_pod in PREBUILT_POD_EXTRA_SUPPORT_PODS:
        dir_tasks.append((
            app_path / 'ios/Pods/Target Support Files' / extra_pod,
            dict(prefix=f'Target Support Files/{extra_pod}'),
        ))
    for extra_rel in PREBUILT_POD_EXTRA_NATIVE_DIRS:
        dir_tasks.append((
            app_path / extra_rel,
            dict(prefix=extra_rel, suffixes=PREBUILT_POD_NATIVE_SUFFIXES,
                 skip_dirs=('node_modules', '.git', 'android')),
        ))

    flavor = env.get('EXPO_PRECOMPILED_FLAVOR', 'release') if env is not None else 'release'
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(8, len(dir_tasks))) as pool:
        dir_futures = [pool.submit(_digest_optional_directory, path, **kwargs) for path, kwargs in dir_tasks]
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
            f'DRIVER_SHA256={PREBUILT_PODS_CACHE_EPOCH}\n'
            f'PODFILE_LOCK_SHA256={sha256(podfile_lock)}\n'
            'PROJECT_PBXPROJ\n'
            f'{project_fp}\n'
        ))
        for rel_file in ('ios/Podfile', 'ios/Podfile.properties.json'):
            _hash_optional_file(digest, app_path, rel_file)
        _hash_pod_config(digest, app_path, installed=True)
        for future in dir_futures:
            digest.update(future.result())
    return digest.hexdigest()


def compute_prebuilt_pod_hash(pod_name, *, app, env, xcode_version=None, clang_version=None,
                              swiftc_version=None, sdk_version=None, pbxproj_text=None,
                              shared_digest=None, parsed=None):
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
            parsed=parsed,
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
    """Replace Compile/Libtool sources on verified hit pod targets and guard Expo dSYM script phases."""
    pbxproj = Path(app) / 'ios/Pods/Pods.xcodeproj/project.pbxproj'
    if not hit_archives:
        if pbxproj.is_symlink() or not pbxproj.is_file():
            return
        if 'dSYM source maps' not in pbxproj.read_text(encoding='utf-8', errors='replace'):
            return
    elif pbxproj.is_symlink() or not pbxproj.is_file():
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


def _verified_pod_archive(cache, pod_name, expected_hash):
    root = Path(cache) / 'prebuilt-pods'
    pod_dir = root / pod_name
    if (not expected_hash or not re.fullmatch('[0-9a-f]{64}', expected_hash) or
            root.is_symlink() or not root.is_dir() or pod_dir.is_symlink() or not pod_dir.is_dir()):
        return None
    return _validate_prebuilt_pod_generation(pod_dir / expected_hash, pod_name=pod_name, expected_hash=expected_hash)


def restore_prebuilt_pods_cache(*, app, cache, env, xcode_version=None, clang_version=None,
                                swiftc_version=None, sdk=None, output, manifest):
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
            clang_version=clang_version, swiftc_version=swiftc_version,
            sdk_version=sdk, parsed=parsed,
        )
    pod_hashes = {}
    verified_hits = {}
    for pod_name in PREBUILT_PODS:
        expected_hash = compute_prebuilt_pod_hash(
            pod_name, app=app_path, env=env, xcode_version=xcode_version,
            clang_version=clang_version, swiftc_version=swiftc_version,
            sdk_version=sdk, shared_digest=shared_digest, parsed=parsed,
        ) if shared_digest else None
        pod_hashes[pod_name] = expected_hash
        verified = _verified_pod_archive(cache, pod_name, expected_hash)
        if verified is not None:
            verified_hits[pod_name] = verified

    hit_pods = set()
    needs_dsym_guard = pbxproj_text is not None and 'dSYM source maps' in pbxproj_text
    if verified_hits or needs_dsym_guard:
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


def install_pods(ios, *, gate, env, log):
    """Run pod install, and again if React Native could not reach its ready-made libraries.

    React Native asks Maven about each library with one request that is never retried. If only one
    of the two requests fails, that library is built from source while the other still expects the
    ready-made copy, and the app builds but cannot open ("Library not loaded").
    """
    for wait in (*POD_RETRY_SECONDS, None):
        start = log.stat().st_size if log.exists() else 0
        run(gate_command(gate, 'Lift iOS pod install', ['pod', 'install']), cwd=ios, env=env, log=log)
        with log.open('rb') as stream:
            stream.seek(start)
            if PREBUILT_LIBRARY_MISSED not in stream.read():
                return
        if wait is None:
            raise RuntimeError('React Native could not reach its ready-made libraries on Maven after '
                               f'{len(POD_RETRY_SECONDS) + 1} tries; stopped before building an app '
                               'that could not open (see pods.log)')
        print(f'React Native could not reach a ready-made library; pod install again in {wait}s', flush=True)
        time.sleep(wait)
        # Both are generated by the install being repeated; keeping them would pin its choices.
        shutil.rmtree(ios / 'Pods', ignore_errors=True)
        (ios / 'Podfile.lock').unlink(missing_ok=True)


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


def patch_expo_modules_jsi_script(app, *, jobs, gated=False):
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
    if gated:
        # Whole-module Swift compiles take one thread per CPU whatever -jobs says.
        replacement += '    SWIFT_USE_PARALLEL_WHOLE_MODULE_OPTIMIZATION=NO \\\n'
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


def compute_expo_modules_jsi_hash(*, app, env, output, swiftc_version=None):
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
    if swiftc_version is not None:
        toolchain = swiftc_version.rstrip('\n')
    else:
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


def restore_expo_modules_jsi_cache(*, app, cache, env, output, manifest, swiftc_version=None):
    """Restore prebuilt ExpoModulesJSI simulator slice only on full manifest + arm64 + hash match."""
    expected_hash = compute_expo_modules_jsi_hash(
        app=app, env=env, output=output, swiftc_version=swiftc_version)
    manifest.setdefault('cache', {})['expo_modules_jsi_expected_hash'] = expected_hash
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


def prebuilt_pods_export_ready(*, cache, pod_hashes, jsi_hash, app, env):
    """A save can skip a valid hit or fail. Verify the actual combined archive inputs."""
    jsi = cache / 'expo-modules-jsi'
    if not jsi_hash or not re.fullmatch('[0-9a-f]{64}', jsi_hash) or jsi.is_symlink():
        return False
    if any(_verified_pod_archive(cache, pod, pod_hashes.get(pod)) is None for pod in PREBUILT_PODS):
        return False
    return _validate_cached_expo_modules_jsi(
        jsi / EXPO_MODULES_JSI_SLICE_ID, expected_hash=jsi_hash, cwd=app, env=env) is not None


def compute_metro_cache_namespace(app):
    """Namespace Metro transforms by lockfile + Babel/Metro/Expo config so edits never hit stale entries."""
    app_path = Path(app)
    digest = hashlib.sha256()
    digest.update(os.fsencode(f'METRO_CACHE_NAMESPACE_SCHEMA={METRO_CACHE_NAMESPACE_SCHEMA}\n'))
    rel_candidates = ['package.json', 'package-lock.json', 'tsconfig.json', 'app.json', 'scripts/ship-config.cjs']
    for pattern in ('babel.config.*', '.babelrc*', 'metro.config.*', 'app.config.*'):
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


def metro_export_ready(directory, saved_files):
    """Only publish a complete launch namespace that this build populated."""
    if not saved_files:
        return False
    root = directory.parent
    try:
        if root.is_symlink() or set(root.iterdir()) != {directory}:
            return False
        count = 0
        for path in _metro_regular_files(directory):
            if not path.stat().st_size:
                return False
            count += 1
        return count >= saved_files
    except (OSError, ValueError):
        return False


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


def build(args):
    mode = getattr(args, 'mode', 'launch')
    cache_mode = 'read' if mode == 'e2e' or getattr(args, 'cache_read_only', False) else 'write'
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
    device_cleaned = False
    gate = find_build_gate()
    if gate:
        manifest['build_gate'] = True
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
        if sys.platform != 'darwin':
            raise RuntimeError('requires an arm64 macOS runner')

        def optional_capture(command):
            try:
                return capture(command, cwd=source, env=env)
            except (OSError, subprocess.SubprocessError):
                return None

        with concurrent.futures.ThreadPoolExecutor(max_workers=9 if cache else 7) as pool:
            arch_future = pool.submit(capture, ['uname', '-m'], cwd=source, env=env)
            xcode_future = pool.submit(capture, ['xcodebuild', '-version'], cwd=source, env=env)
            sdk_future = pool.submit(capture, ['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-version'],
                                     cwd=source, env=env)
            node_future = pool.submit(capture, ['node', '--version'], cwd=source, env=env)
            pod_future = pool.submit(capture, ['pod', '--version'], cwd=source, env=env)
            lock_future = pool.submit(sha256, source / 'apps/form/package-lock.json')
            host_future = pool.submit(host_profile)
            clang_future = pool.submit(optional_capture, ['xcrun', 'clang', '--version']) if cache else None
            swiftc_future = pool.submit(optional_capture, ['xcrun', 'swiftc', '--version']) if cache else None
            if arch_future.result() != 'arm64':
                raise RuntimeError('requires an arm64 macOS runner')
            if mode == 'e2e':
                contract = e2e.load_contract(source / 'apps/form/e2e/journeys.json')
                manifest.update(api_url=contract['api_origin'],
                                acceptance_scope=f"synthetic local API and {len(contract['flows'])} installed-app journeys; no private corpus or external providers")
            manifest['xcode'] = xcode_future.result()
            if manifest['xcode'] != 'Xcode 27.0\nBuild version 27A266a':
                raise RuntimeError('unexpected Xcode toolchain; requalify the image')
            manifest['sdk'] = sdk_future.result()
            manifest['node'] = node_future.result()
            manifest['cocoapods'] = pod_future.result()
            manifest['package_lock_sha256'] = lock_future.result()
            manifest['host'] = host_future.result()
            clang_version = clang_future.result() if clang_future is not None else None
            swiftc_version = swiftc_future.result() if swiftc_future is not None else None
        if cache:
            # Integrity-checked download caches and content-addressed build caches only:
            # npm verifies lockfile integrity, CocoaPods verifies spec checksums,
            # React Native verifies Maven SHA-1, the template is hash-pinned, and
            # ExpoModulesJSI / prebuilt-pods verify full source/toolchain SHA-256 hashes.
            for name in CACHE_DIRS:
                (cache / name).mkdir(parents=True, exist_ok=True)
            manifest['cache'] = measure_cache_dirs_mb(cache, suffix='_restored_mb')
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
            template = cached_template(cache, scratch, manifest, cache_write=cache_mode == 'write')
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
            install_pods(app / 'ios', gate=gate, env=env, log=output / 'pods.log')
            if cache and cache_mode == 'write':
                manifest['cache']['react_native_tarballs_saved'] = sync_react_native_tarballs(
                    rn_cache, cache / 'react-native')
            manifest['expo_modules_jsi_patched'] = patch_expo_modules_jsi_script(app, jobs=jobs, gated=bool(gate))
            prebuilt_pod_hashes, prebuilt_hit_pods = {}, set()
            if cache:
                restore_expo_modules_jsi_cache(
                    app=app, cache=cache, env=env, output=output, manifest=manifest,
                    swiftc_version=swiftc_version)
                prebuilt_pod_hashes, prebuilt_hit_pods = restore_prebuilt_pods_cache(
                    app=app, cache=cache, env=env, xcode_version=manifest['xcode'],
                    clang_version=clang_version, swiftc_version=swiftc_version,
                    sdk=manifest['sdk'], output=output, manifest=manifest)
            else:
                try:
                    patch_pods_xcodeproj_for_prebuilt(app=app, hit_archives={}, env=env, output=output)
                except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
                    print('expo dSYM guard fallback: ' + str(exc), flush=True)
            # Expo prebuild can rewrite the scratch app's package.json. Key the same source as Actions.
            node_binary, metro_cache_dir = prepare_metro_cache(
                app=source / 'apps/form', scratch=scratch, cache=cache, mode=mode, cache_mode=cache_mode,
                manifest=manifest, env=env, real_node=shutil.which('node'))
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
                    run(gate_command(gate, 'Lift iOS xcodebuild', [
                            'xcodebuild', '-workspace', str(app / 'ios/Form.xcworkspace'),
                            '-scheme', 'Form', '-configuration', 'Release', '-sdk', 'iphonesimulator',
                            '-destination', 'generic/platform=iOS Simulator', '-derivedDataPath', str(derived),
                            '-jobs', '{jobs}' if gate else str(jobs), '-showBuildTimingSummary',
                            'ARCHS=arm64', 'ONLY_ACTIVE_ARCH=YES',
                            'CODE_SIGNING_ALLOWED=NO', 'CODE_SIGNING_REQUIRED=NO', 'CODE_SIGN_IDENTITY=',
                            'DEBUG_INFORMATION_FORMAT=dwarf', 'DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT=NO',
                            'COMPILER_INDEX_STORE_ENABLE=NO',
                            *(['SWIFT_USE_PARALLEL_WHOLE_MODULE_OPTIMIZATION=NO'] if gate else []),
                            *caching, 'build'], max_jobs=jobs),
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
                    result['cache_hit_remarks'] = len(re.findall(r'cache hit|local cache found', text, re.IGNORECASE))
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
                manifest['cache'].update(
                    downloads_ready=downloads_export_ready(cache),
                    compiler_ready=_has_cache_data(cache, 'xcode-cas'),
                    prebuilt_pods_ready=prebuilt_pods_export_ready(
                        cache=cache, pod_hashes=prebuilt_pod_hashes, app=app, env=env,
                        jsi_hash=manifest['cache']['expo_modules_jsi_expected_hash']))
            if cache_mode == 'write' and metro_cache_dir is not None:
                manifest['cache']['metro_cache_saved_files'] = copy_regular_tree(
                    scratch / 'metro-cache', metro_cache_dir)
                _prune_stale_metro_namespaces(metro_cache_dir.parent, keep_namespace=metro_cache_dir.name)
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
            package_error = []
            package_archive_sha = []
            package_elapsed = []
            package_cancel = threading.Event()

            def package_app():
                pkg_started = time.monotonic()
                try:
                    if package_cancel.is_set():
                        return
                    run(['ditto', '-c', '-k', '--sequesterRsrc', '--keepParent', str(built), str(zipped)],
                        cwd=app, env=env.copy(), log=output / 'package.log', cancel_event=package_cancel)
                    if not package_cancel.is_set():
                        package_archive_sha.append(sha256(zipped))
                        package_elapsed.append(round(time.monotonic() - pkg_started, 1))
                except BaseException as exc:
                    if not package_cancel.is_set():
                        package_error.append(exc)

            package_thread = threading.Thread(target=package_app, name='package-app', daemon=True)
            package_thread.start()
            package_wait = 0.0
            try:
                if mode == 'e2e':
                    enter_stage(manifest, 'maestro-install')
                    maestro_binary = e2e.install_maestro(
                        scratch, cache_dir=env.get('LIFT_MAESTRO_CACHE_DIR'), cache_write=False)
                # Boot the simulator strictly sequentially after compilation releases RAM/CPUs.
                enter_stage(manifest, 'simulator')
                boot_started = time.monotonic()
                device = capture(gate_command(gate, 'Lift simulator create', [
                    'xcrun', 'simctl', 'create', 'Form-CI-' + args.sha[:12],
                    SIMULATOR_DEVICE_TYPE, SIMULATOR_RUNTIME]), cwd=app, env=env)
                manifest.update(simulator_udid=device, simulator_runtime=SIMULATOR_RUNTIME,
                                simulator_device_type=SIMULATOR_DEVICE_TYPE,
                                simulator_disabled_jobs_count=len(SLIM_SIMULATOR_DISABLED_JOBS))
                write_simulator_disabled_jobs(device)
                join_started = time.monotonic()
                package_thread.join()
                package_wait = time.monotonic() - join_started
                if package_error:
                    manifest['stage'] = 'package'
                    raise package_error[0]
                if package_elapsed:
                    manifest['stage_seconds']['package'] = package_elapsed[0]
                manifest['archive_sha256'] = package_archive_sha[0]
            except BaseException:
                package_cancel.set()
                if package_thread.is_alive():
                    terminate_thread_process(package_thread.ident)
                package_thread.join(timeout=15)
                try:
                    zipped.unlink(missing_ok=True)
                except OSError:
                    pass
                raise
            if gate:
                # sim-boot boots and waits in one step; the disabled jobs come from the plist above.
                run_simctl_bootstatus(device, cwd=app, env=env, log=output / 'simulator.log', gate=gate)
            else:
                run(simulator_boot_command(device), cwd=app, env=env,
                    log=output / 'simulator.log', timeout=SIMULATOR_COLD_BOOT_TIMEOUT_SECONDS)
                run_simctl_bootstatus(device, cwd=app, env=env, log=output / 'simulator.log',
                                      timeout=SIMULATOR_COLD_BOOTSTATUS_TIMEOUT_SECONDS)
            verify_simulator_disabled_jobs(device, cwd=app, env=env, output=output, manifest=manifest)
            manifest['simulator_boot_seconds'] = round(max(0.0, (time.monotonic() - boot_started) - package_wait), 1)
            run(['xcrun', 'simctl', 'install', device, str(built)], cwd=app, env=env,
                log=output / 'simulator.log', timeout=SIMULATOR_INSTALL_TIMEOUT_SECONDS)
            if mode == 'e2e':
                enter_stage(manifest, 'journeys')
                e2e.execute(tree=tree, scratch=scratch, output=output, device=device, env=env,
                            manifest=manifest, maestro_binary=maestro_binary)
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
    except BuildGateWaiting as exc:
        manifest.update(status='waiting-for-room', error=str(exc))
        raise
    except BaseException as exc:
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
        if cache:
            manifest.setdefault('cache', {}).update(
                measure_cache_dirs_mb(cache, suffix='_final_mb', only_existing=True))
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

    action_output = os.environ.get('GITHUB_OUTPUT')
    if action_output and cache and cache_mode == 'write':
        with open(action_output, 'a', encoding='utf-8') as stream:
            for field in ('downloads_ready', 'compiler_ready', 'prebuilt_pods_ready'):
                if manifest['cache'][field]:
                    stream.write(f'{field}=true\n')
            if (metro_cache_dir is not None and
                    metro_export_ready(metro_cache_dir, manifest['cache']['metro_cache_saved_files'])):
                stream.write(f'metro_export={metro_cache_dir.name}\n')


def build_or_wait(args):
    """Run the build and return the exit status; 75 means the shared queue never made room."""
    try:
        build(args)
    except BuildGateWaiting as exc:
        print(exc, file=sys.stderr, flush=True)
        return BUILD_GATE_NOT_STARTED
    return 0


if __name__ == '__main__':
    if sys.argv[1:] == ['--cache-summary']:
        print(cache_summary(Path('evidence'), os.environ))
        sys.exit(0)
    if sys.argv[1:] == ['--cache-epoch']:
        print(PREBUILT_PODS_CACHE_EPOCH)
        sys.exit(0)
    if len(sys.argv) == 3 and sys.argv[1] == '--pod-input-digest':
        print(compute_pod_input_digest(sys.argv[2]))
        sys.exit(0)
    if len(sys.argv) == 3 and sys.argv[1] == '--metro-namespace':
        print(compute_metro_cache_namespace(sys.argv[2]))
        sys.exit(0)
    parser = argparse.ArgumentParser(description=__doc__)
    for option in ['source', 'output', 'scratch-parent', 'sha']:
        parser.add_argument('--' + option, required=True)
    parser.add_argument('--mode', choices=['launch', 'e2e'], default='launch')
    parser.add_argument('--jobs', type=int, default=1, help='xcodebuild -jobs (1-4)')
    parser.add_argument('--cache-root', help='Persistent integrity-checked download and compiler cache root')
    parser.add_argument('--cache-read-only', action='store_true', help='Do not prepare archives for publication')
    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, interrupted)
    sys.exit(build_or_wait(parser.parse_args()))
