#!/usr/bin/env python3
"""Run Form with a made-up-data server, in a simulator or as a file to install on a registered iPhone.

  try-form.py server            start (or restart) the test server for the simulator
  try-form.py sim UDID          build this commit and install it on a booted simulator
  try-form.py server --phone    start a second test server this Mac's Tailscale peers can reach
  try-form.py phone             build and sign this commit for the iPhone in an existing development profile
  try-form.py stop [--phone]    stop a test server; its made-up accounts stay

Nothing here contacts Apple. BUILD.md, "Try Form with made-up data", has the whole procedure.
"""

import argparse
import contextlib
import datetime
import fcntl
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import secrets
import shlex
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[3]
HOME = Path(os.environ.get('FORM_TRY_HOME', Path.home() / '.cache/form-try')).absolute()
PROFILES = Path.home() / 'Library/Developer/Xcode/UserData/Provisioning Profiles'
PORTS = {'sim': 47651, 'phone': 47652}
EMAILS = [f'test{number}@synthetic.invalid' for number in range(1, 11)]
PASSWORD = 'Made-up-data-only-1'
PHONE_BUNDLE = 'com.jonessystems.form.private.exp-10'
LAUNCH_MARKER = '.launch-ready'
RELEASE_MARKER = '.try-form-release'
LAUNCHER_ENTRY = Path('Form test server.app/Contents/MacOS/server')
CANCEL_GRACE_SECONDS = 2
_sigterm_allowed = False
_sigterm_pending = False


class _SigtermInterrupt(SystemExit):
    def __init__(self):
        super().__init__('Interrupted by SIGTERM')


def _handle_sigterm(_signum, _frame):
    global _sigterm_allowed, _sigterm_pending
    if _sigterm_allowed:
        # Close the window even if the handler interrupts the scope as it exits.
        _sigterm_allowed = False
        raise _SigtermInterrupt()
    _sigterm_pending = True


@contextlib.contextmanager
def install_sigterm_handler():
    """Defer SIGTERM until an interruptible scope or until cleanup finishes."""
    global _sigterm_allowed, _sigterm_pending
    if threading.current_thread() is not threading.main_thread():
        yield
        return
    previous_handler = signal.getsignal(signal.SIGTERM)
    # An untracked native handler (None) cannot be restored by signal.signal().
    if previous_handler in (_handle_sigterm, signal.SIG_IGN, None):
        yield
        return

    previous_state = _sigterm_allowed, _sigterm_pending
    try:
        _sigterm_allowed = _sigterm_pending = False
        signal.signal(signal.SIGTERM, _handle_sigterm)
        yield
    finally:
        try:
            signal.signal(signal.SIGTERM, previous_handler)
        finally:
            pending = _sigterm_pending
            _sigterm_allowed, _sigterm_pending = previous_state
    if pending:
        raise _SigtermInterrupt()


@contextlib.contextmanager
def allow_sigterm():
    """Allow SIGTERM to interrupt work while its handler is installed."""
    global _sigterm_allowed
    previous = _sigterm_allowed
    try:
        _sigterm_allowed = True
        if _sigterm_pending:
            raise _SigtermInterrupt()
        yield
    finally:
        _sigterm_allowed = previous


@contextlib.contextmanager
def defer_sigint():
    """Let the caller record a resource for cleanup before delivering Ctrl-C."""
    if threading.current_thread() is not threading.main_thread():
        yield
        return
    previous = signal.getsignal(signal.SIGINT)
    if previous is None or previous == signal.SIG_IGN:
        yield
        return

    pending = None

    def record_sigint(signum, frame):
        nonlocal pending
        pending = (signum, frame)

    try:
        signal.signal(signal.SIGINT, record_sigint)
        yield
    finally:
        signal.signal(signal.SIGINT, previous)
        if pending is not None:
            if callable(previous):
                previous(*pending)
            else:
                raise KeyboardInterrupt


def run(command, *, cwd=None, env=None, log=None, isolate=False):
    command = list(map(str, command))
    print('+ ' + ' '.join(command[:6]), flush=True)
    with (log.open('w') if log is not None else contextlib.nullcontext()) as stream:
        options = {'cwd': cwd, 'env': env, 'stdout': stream,
                   'stderr': subprocess.STDOUT if stream is not None else None}
        if isolate:
            status = _run_isolated(command, **options)
        else:
            # Keep build-gate in the caller's process group so it can shut down its own workers.
            status = subprocess.run(command, **options).returncode
    if status == 0:
        return
    if log is None:
        raise subprocess.CalledProcessError(status, command)
    print('\n'.join(log.read_text(errors='replace').splitlines()[-40:]))
    if status == 75:
        raise SystemExit('No room to build yet, so nothing started; see `build-gate status`.')
    raise SystemExit(f'Failed; the whole log is {log}')


def _run_isolated(command, **options):
    global _sigterm_allowed
    with install_sigterm_handler():
        process = None
        previous = _sigterm_allowed
        try:
            # Server archive extraction calls run() with SIGTERM already allowed.
            _sigterm_allowed = False
            with defer_sigint():
                process = subprocess.Popen(command, start_new_session=True, **options)
            with allow_sigterm():
                return process.wait()
        except BaseException:
            if process is not None:
                _cancel_process_group(process)
            raise
        finally:
            _sigterm_allowed = previous


def _cancel_process_group(process):
    with contextlib.suppress(ProcessLookupError):
        for signum, timeout in ((signal.SIGTERM, CANCEL_GRACE_SECONDS), (signal.SIGKILL, 1)):
            deadline = time.monotonic() + timeout
            next_signal = signum
            while True:
                try:
                    os.killpg(process.pid, next_signal)
                except PermissionError:
                    # macOS can return EPERM while the last group members are exiting.
                    if sys.platform != 'darwin' or time.monotonic() >= deadline:
                        raise
                else:
                    next_signal = 0
                    if time.monotonic() >= deadline:
                        break
                # Descendants can keep writing after the group leader exits.
                process.poll()
                time.sleep(0.05)
    process.wait()


def capture(command, **options):
    return subprocess.run(list(map(str, command)), check=True, capture_output=True, text=True, **options).stdout.strip()


def tailscale_self():
    binary = shutil.which('tailscale') or '/Applications/Tailscale.app/Contents/MacOS/Tailscale'
    node = json.loads(capture([binary, 'status', '--json']))['Self']
    return node['DNSName'].rstrip('.'), next(ip for ip in node['TailscaleIPs'] if ':' not in ip)


def address(target):
    """Return (listen address, origin the app calls). The phone server is never bound to a public interface."""
    host, listen = tailscale_self() if target == 'phone' else ('127.0.0.1', '127.0.0.1')
    return listen, f'http://{host}:{PORTS[target]}'


def private(path):
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    return path


def releases_root(home, *, create=False):
    releases = home / 'api-releases'
    if create and not releases.is_symlink():
        private(releases)
    if releases.is_symlink():
        raise SystemExit(f'Refusing symlinked release directory: {releases}')
    if create and not releases.is_dir():
        raise SystemExit(f'Expected a release directory: {releases}')
    return releases


def is_owned_release(release):
    marker = release / RELEASE_MARKER
    return release.is_dir() and not release.is_symlink() and marker.is_file() and not marker.is_symlink()


def extract_legacy_archive(package, source):
    """Copy only files and directories, without applying archive owners or special modes."""
    root = source.resolve()
    for member in package:
        name = Path(member.name)
        destination = root / name
        if (name.is_absolute() or '..' in name.parts or not (member.isfile() or member.isdir())
                or not destination.resolve().is_relative_to(root)):
            raise ValueError(f'Unsafe archive member: {member.name!r}')
        if member.isdir():
            destination.mkdir(mode=0o755, parents=True, exist_ok=True)
        else:
            destination.parent.mkdir(parents=True, exist_ok=True)
            with package.extractfile(member) as contents, destination.open('wb') as output:
                shutil.copyfileobj(contents, output)
            destination.chmod((member.mode & 0o755) | 0o600)


def extract_commit(sha, archive, source, *paths, isolate=False):
    archive = archive.absolute()
    try:
        command = ['git', 'archive', '--format=tar', '-o', archive, sha, '--', *paths]
        options = {'isolate': True} if isolate else {}
        run(command, cwd=ROOT, **options)
        source.mkdir()
        with tarfile.open(archive) as package:
            if hasattr(tarfile, 'data_filter'):
                package.extractall(source, filter='data')
            else:
                extract_legacy_archive(package, source)
    finally:
        archive.unlink(missing_ok=True)


def health(origin):
    try:
        with urllib.request.urlopen(origin + '/health', timeout=3) as response:
            return json.load(response)
    except (OSError, ValueError):
        return None


@contextlib.contextmanager
def server_lock(home):
    fd = os.open(home / 'server.lock', os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    try:
        with allow_sigterm():
            fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        os.close(fd)


def stop_server(target):
    home = private(private(HOME) / target).resolve()
    with server_lock(home):
        _stop_server(target)


def _stop_server(target, *, keep_active_pid=False):
    home = HOME / target
    releases = releases_root(home.resolve())
    pid_file = home / 'server.pid'
    if pid_file.is_symlink():
        target_pid = pid_file.parent / os.readlink(pid_file)
        resolved = target_pid.parent.resolve() / target_pid.name
        if (resolved.name == pid_file.name and resolved.parent.parent == releases
                and not target_pid.is_symlink() and is_owned_release(resolved.parent)):
            active_release_pid = resolved
            (active_release_pid.parent / LAUNCH_MARKER).unlink(missing_ok=True)
            _stop_pid_file(active_release_pid, home, runtime=active_release_pid.parent, keep_pid=keep_active_pid)
        else:
            active_release_pid = None
        if not keep_active_pid:
            pid_file.unlink(missing_ok=True)
    else:
        active_release_pid = None
        _stop_pid_file(pid_file, home, keep_pid=keep_active_pid)

    if releases.is_dir():
        for release in releases.iterdir():
            if not is_owned_release(release):
                continue
            release_pid = release / 'server.pid'
            if release_pid != active_release_pid:
                (release / LAUNCH_MARKER).unlink(missing_ok=True)
                if os.path.lexists(release_pid) and not release_pid.is_symlink():
                    _stop_pid_file(release_pid, home, runtime=release)
                elif release_pid.is_symlink():
                    release_pid.unlink(missing_ok=True)
    return active_release_pid


def command_matches_server(command, home, *, runtime=None, allow_launcher=False, allow_legacy_only=False):
    command = command.strip()
    resolved_home = home.resolve()
    boundaries = re.compile(r'\s+(?=\S)')
    env_prefix = '/usr/bin/env -i '
    env_handoff = command.startswith(env_prefix)

    def matches_script(script, entry, *, allow_legacy=False):
        if not os.path.isabs(script):
            return False
        resolved_script = Path(os.path.realpath(script))
        if allow_legacy_only:
            return allow_legacy and resolved_script == resolved_home / 'api' / entry
        if runtime is not None:
            if resolved_script != runtime.resolve() / entry:
                return False
            if not env_handoff:
                return True
        depth = len(entry.parts)
        if resolved_script.parts[-depth:] != entry.parts:
            return False
        release = resolved_script.parents[depth - 1]
        return (release.parent == resolved_home / 'api-releases'
                or (allow_legacy and release == resolved_home / 'api'))

    def has_program_prefix(path):
        # An executable can take an argument whose path looks like part of its own name in ps.
        return (any(os.path.isfile(path[:separator.start()]) for separator in boundaries.finditer(path))
                and not os.path.isfile(path))

    if allow_launcher and command.endswith(f'/{LAUNCHER_ENTRY}'):
        words = command.split(maxsplit=1)
        script = words[1] if len(words) == 2 and words[0] in ('/bin/sh', 'sh') else command
        return matches_script(script, LAUNCHER_ENTRY) and not has_program_prefix(script)

    entry = Path('dist/src/cli.js')
    if not command.endswith(f'/{entry}'):
        return False
    if env_handoff:
        if not allow_launcher:
            return False
        arguments = command[len(env_prefix):]
        # ps flattens spaces in the launcher's path settings and registration JSON.
        settings = re.match(
            r'(?:PATH=.*? HOME=.*? BETTER_AUTH_SECRET=\S+ FORM_DATABASE_PATH=.*? (?=FORM_BASE_URL=))?'
            r'(?:[A-Za-z_]\w*=\S*\s+)*FORM_RELEASE_ID=\S+\s+'
            r'(?:FORM_REGISTRATION=\{[^}]*\}\s+)?(?:[A-Za-z_]\w*=\S*\s+)*', arguments)
        if settings is None:
            return False
        command = arguments[settings.end():]

    # ps leaves spaces in paths unquoted, so try each boundary between the two paths.
    for separator in boundaries.finditer(command):
        executable = command[:separator.start()]
        script = command[separator.end():]
        if executable != 'node' and (not os.path.isabs(executable) or os.path.basename(executable) != 'node'
                                     or has_program_prefix(executable)):
            continue
        if matches_script(script, entry, allow_legacy=not env_handoff):
            return True
    return False


def _stop_pid_file(pid_file, home, *, runtime=None, keep_pid=False):
    try:
        pid = int(pid_file.read_text())
    except FileNotFoundError:
        pass
    else:
        if pid <= 0:
            raise SystemExit(f'Invalid test server PID in {pid_file}')
        _stop_server_process(pid, home, runtime=runtime)
    if not keep_pid:
        pid_file.unlink(missing_ok=True)


def _inspect_process_command(pid):
    # macOS ps escapes non-ASCII paths when the caller uses the C locale.
    return subprocess.run(['ps', '-o', 'command=', '-p', str(pid)], capture_output=True,
                          encoding='utf-8', env={**os.environ, 'LC_ALL': 'C.UTF-8'})


def _stop_server_process(pid, home, *, runtime=None):
    process = _inspect_process_command(pid)
    command = process.stdout.strip()
    if process.returncode != 0 or not command:
        try:
            os.kill(pid, 0)
        except ProcessLookupError:
            return
        except PermissionError:
            pass
        raise SystemExit(f'Could not inspect test server {pid}')
    if runtime is None:
        matches_server = command_matches_server(command, home, allow_legacy_only=True)
    else:
        matches_server = command_matches_server(command, home, runtime=runtime, allow_launcher=True)
    if not matches_server:
        return

    try:
        with contextlib.suppress(ProcessLookupError):
            os.kill(pid, signal.SIGTERM)
        deadline = time.monotonic() + 10
        while True:
            os.kill(pid, 0)
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            time.sleep(min(0.1, remaining))
    except ProcessLookupError:
        return
    except PermissionError:
        pass
    raise SystemExit(f'Test server {pid} did not stop')


def launcher(target, command, env, runtime):
    """Wrap the server in a small background app.

    Jones Code kills every process an agent's session started when that session closes, detached ones too. It
    spares apps opened through macOS, which are never the session's children. Nothing starts this at login.
    """
    home = (HOME / target).resolve()
    app = runtime / LAUNCHER_ENTRY.parts[0]
    program = runtime / LAUNCHER_ENTRY
    private(program.parent)
    (app / 'Contents/Info.plist').write_bytes(plistlib.dumps({
        'CFBundleIdentifier': f'com.jonessystems.form.try-server.{target}', 'CFBundleName': 'Form test server',
        'CFBundleExecutable': program.name, 'CFBundlePackageType': 'APPL', 'LSBackgroundOnly': True}))
    settings = [f'{name}={value}' for name, value in env.items()]
    # `env -i` drops whatever `open` passes on from the caller. `exec` keeps the recorded process ID.
    # Publish the PID atomically before rechecking the marker so cancellation can find any launcher that proceeds.
    program.write_text(f"""#!/bin/sh
umask 077
cd {shlex.quote(str(runtime))} && test -f {LAUNCH_MARKER} || exit 1
echo $$ > .server.pid.$$ || exit 1
/bin/ln .server.pid.$$ server.pid
published=$?
/bin/rm -f .server.pid.$$
test "$published" -eq 0 && test -f {LAUNCH_MARKER} || exit 1
exec /usr/bin/env -i {shlex.join([*settings, *map(str, command)])} </dev/null >{shlex.quote(str(home / 'server.log'))} 2>&1
""")
    program.chmod(0o700)
    return app


def prune_previous_runtimes(home, runtime, previous_release_pid):
    releases = releases_root(home)
    # build/lift expects to recreate the legacy API directory with copytree.
    installed = home / 'api'
    if installed.is_symlink():
        installed.unlink()
    elif installed.is_dir():
        shutil.rmtree(installed)

    if previous_release_pid is not None:
        previous_release_pid.unlink(missing_ok=True)
    for older in releases.iterdir():
        # A failed launch can leave an unconfirmed PID without an active link.
        if older != runtime and is_owned_release(older) and not os.path.lexists(older / 'server.pid'):
            shutil.rmtree(older)


def start_server(target):
    listen, origin = address(target)
    sha = capture(['git', 'rev-parse', '--verify', 'HEAD'], cwd=ROOT)
    home_alias = private(private(HOME) / target)
    home = home_alias.resolve()
    releases_root(home)
    active_pid = home / 'server.pid'
    staging = None
    with install_sigterm_handler():
        try:
            staging = Path(tempfile.mkdtemp(prefix='api-build-', dir=home))

            logs = Path(tempfile.mkdtemp(prefix=f'{sha[:12]}-', dir=private(home / 'logs')))
            source = staging / 'source'
            with allow_sigterm():
                extract_commit(sha, staging / 'source.tar', source, 'services/api', isolate=True)
            api = source / 'services/api'
            run(['npm', 'ci', '--no-audit', '--no-fund'], cwd=api, log=logs / 'install.log', isolate=True)
            run(['npm', 'run', 'build:server'], cwd=api, log=logs / 'build.log', isolate=True)

            # Keep the complete runtime together so it works after this worktree is removed.
            ready = private(staging / 'api')
            for name in ('dist', 'node_modules', 'package.json'):
                (api / name).rename(ready / name)
            (ready / RELEASE_MARKER).touch(mode=0o600, exist_ok=False)

            with server_lock(home):
                runtime = releases_root(home) / logs.name
                if os.path.lexists(runtime):
                    raise SystemExit(f'Test server release already exists: {runtime}')
                # Keep the previous PID record until the replacement is confirmed and published.
                with allow_sigterm():
                    previous_release_pid = _stop_server(target, keep_active_pid=True)
                with allow_sigterm():
                    existing_health = health(origin)
                if existing_health:
                    raise SystemExit(f'Another program already answers on {origin}')
                releases_root(home, create=True)
                # build/lift looks for the caller's literal API path in ps.
                runtime_alias = home_alias / 'api-releases' / logs.name
                runtime_pid = runtime / 'server.pid'
                next_pid = staging / 'next-server.pid'
                armed = runtime / LAUNCH_MARKER
                runtime_installed = False

                def finish_launch():
                    if not runtime_installed:
                        return
                    # The PID swap commits the promotion even if interrupted just after the syscall.
                    if active_pid.is_symlink() and active_pid.readlink() == runtime_pid:
                        prune_previous_runtimes(home, runtime, previous_release_pid)
                    else:
                        armed.unlink(missing_ok=True)
                        _stop_pid_file(runtime_pid, home, runtime=runtime)
                        if runtime.is_dir():
                            shutil.rmtree(runtime)

                try:
                    with defer_sigint():
                        ready.rename(runtime)
                        runtime_installed = True
                    armed.touch(mode=0o600)
                    with allow_sigterm():
                        launch_server(target, listen, origin, sha, runtime_alias)
                    next_pid.symlink_to(runtime_pid)
                    os.replace(next_pid, active_pid)
                finally:
                    finish_launch()
        finally:
            if staging is not None:
                shutil.rmtree(staging)
    print(f'Test server is ready on {origin}\nCreate an account with test1@synthetic.invalid to '
          f'test10@synthetic.invalid and a password of 12 characters or more, such as {PASSWORD}')


def launch_owns_listener(runtime, target):
    lsof = shutil.which('lsof') or ('/usr/sbin/lsof' if Path('/usr/sbin/lsof').is_file() else None)
    if lsof is None:
        raise SystemExit('lsof is required to verify the test server listener')
    try:
        pid = int((runtime / 'server.pid').read_text())
        if pid <= 0:
            return False
        os.kill(pid, 0)
        process = _inspect_process_command(pid)
        if process.returncode or not command_matches_server(process.stdout, HOME / target, runtime=runtime):
            return False
        command = [lsof, '-nP', '-a', '-p', str(pid), f'-iTCP:{PORTS[target]}', '-sTCP:LISTEN', '-t']
        listener = subprocess.run(command, capture_output=True, text=True)
    except (OSError, OverflowError, ValueError):
        return False
    return listener.returncode == 0 and str(pid) in listener.stdout.splitlines()


def launch_server(target, listen, origin, sha, runtime):
    home = (HOME / target).resolve()
    secret = home / 'secret'
    if not secret.exists():
        secret.touch(mode=0o600)
        secret.write_text(secrets.token_hex(32))
    # Only these settings: nothing from the caller's environment can add a real provider or database.
    env = {'PATH': os.environ['PATH'], 'HOME': os.environ['HOME'], 'BETTER_AUTH_SECRET': secret.read_text(),
           'FORM_DATABASE_PATH': str(private(home / 'data') / 'made-up.sqlite'), 'FORM_BASE_URL': origin,
           'FORM_HOST': listen, 'FORM_PORT': str(PORTS[target]), 'FORM_RELEASE_ID': sha,
           'FORM_REGISTRATION': json.dumps({'mode': 'allowlist', 'emails': EMAILS}),
           'FORM_STARTER_FIRST_PLAN': 'true'}
    log = home / 'server.log'
    log.write_text('')
    run(['open', '-g', '-n', launcher(target, [shutil.which('node'), runtime / 'dist/src/cli.js'], env, runtime)])
    for _ in range(60):
        if (health(origin) or {}).get('release') == sha and launch_owns_listener(runtime, target):
            return
        time.sleep(0.5)
    raise SystemExit(f'The test server did not start:\n{log.read_text()[-2000:]}')


def native_build(target, *, sdk, destination, env, settings):
    """Build a Release app from the committed source, in a copy, because prebuild rewrites the checkout."""
    if capture(['git', 'status', '--porcelain'], cwd=ROOT):
        raise SystemExit('Commit your changes first: the build uses the committed source')
    sha = capture(['git', 'rev-parse', '--verify', 'HEAD'], cwd=ROOT)
    work = private(HOME / target)
    source = work / 'source'
    shutil.rmtree(source, ignore_errors=True)
    extract_commit(sha, work / 'source.tar', source)
    app = source / 'apps/form'
    # Metro's cache lives in TMPDIR and ignores changed EXPO_PUBLIC_ values, so a shared one can put another
    # build's server address and switches in this app.
    temporary = work / 'tmp'
    shutil.rmtree(temporary, ignore_errors=True)
    env = {**os.environ, **env, 'TMPDIR': str(private(temporary)), 'CI': '1', 'EXPO_NO_TELEMETRY': '1', 'EXPO_NO_DOTENV': '1',
           'COCOAPODS_DISABLE_STATS': 'true', 'EXPO_PRECOMPILED_FLAVOR': 'release',
           'FORM_BUILD_SHA': sha}
    gate = shutil.which('build-gate')
    queue = [gate, 'run', '--label', f'Form {target}', '--'] if gate else []
    run(['npm', 'ci', '--no-audit', '--no-fund'], cwd=app, env=env, log=work / 'install.log')
    run(['node', 'node_modules/expo/bin/cli', 'prebuild', '--platform', 'ios', '--no-install'],
        cwd=app, env=env, log=work / 'prebuild.log')
    run([*queue, 'pod', 'install', '--project-directory=ios'], cwd=app, env=env, log=work / 'pods.log')
    (app / 'ios/.xcode.env.local').write_text('export NODE_BINARY=' + json.dumps(shutil.which('node')) + '\n')
    workspace, = (app / 'ios').glob('*.xcworkspace')
    derived = work / 'DerivedData'
    run([*queue, 'xcodebuild', '-workspace', workspace, '-scheme', workspace.stem, '-configuration', 'Release',
         '-sdk', sdk, '-destination', destination, '-derivedDataPath', derived, '-jobs', '{jobs}' if gate else '4',
         'ARCHS=arm64', 'COMPILER_INDEX_STORE_ENABLE=NO', 'SWIFT_USE_PARALLEL_WHOLE_MODULE_OPTIMIZATION=NO',
         *settings, 'build'], cwd=app, env=env, log=work / 'xcodebuild.log')
    built = derived / f'Build/Products/Release-{sdk}' / f'{workspace.stem}.app'
    if not (built / 'main.jsbundle').is_file():
        raise SystemExit('The app has no JavaScript inside it')
    return app, built


def discard_build(target):
    """Free about 3 GB; every build starts from a fresh copy, so nothing here is reused."""
    for name in ('source', 'DerivedData', 'tmp'):
        shutil.rmtree(HOME / target / name)


def build_sim(udid):
    _, origin = address('sim')
    # Xcode's ad hoc signing adds the entitlements the simulator Keychain needs to keep a sign-in.
    _, built = native_build('sim', sdk='iphonesimulator', destination='generic/platform=iOS Simulator',
                            env={'EXPO_PUBLIC_FORM_API_URL': origin, 'EXPO_PUBLIC_FORM_NEW_PLAN': '1'},
                            settings=['CODE_SIGN_IDENTITY=-'])
    run(['xcrun', 'simctl', 'install', udid, built])
    discard_build('sim')
    print(f'Installed on {udid}. The test server must be running: {origin}')


def find_profile(bundle, now=None):
    """Newest unexpired development profile on this Mac for exactly this app, whose certificate is in the keychain."""
    now = now or datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    identities = set(re.findall(r'\b[0-9A-F]{40}\b', capture(['security', 'find-identity', '-v', '-p', 'codesigning'])))
    usable = []
    for path in PROFILES.glob('*.mobileprovision'):
        raw = subprocess.run(['security', 'cms', '-D', '-i', str(path)], check=True, capture_output=True).stdout
        profile = plistlib.loads(raw)
        rights = profile['Entitlements']
        certificates = {hashlib.sha1(item).hexdigest().upper() for item in profile['DeveloperCertificates']}
        if (rights.get('application-identifier', '').split('.', 1)[-1] == bundle and rights.get('get-task-allow')
                and profile.get('ProvisionedDevices') and profile['ExpirationDate'] > now and certificates & identities):
            usable.append((profile['ExpirationDate'], path, profile, sorted(certificates & identities)[0]))
    if not usable:
        raise SystemExit(f'No usable development profile for {bundle} is on this Mac. Making one needs M Jones\'s '
                         'approval, so stop here.')
    return max(usable, key=lambda item: item[0])[1:]


def signing_entitlements(wanted, allowed):
    """What the app asks for, with this team's identifiers. Refuse anything the profile does not cover."""
    missing = sorted(set(wanted) - set(allowed))
    if missing:
        raise SystemExit('The existing profile does not allow: ' + ', '.join(missing))
    identifier = allowed['application-identifier']
    return {**wanted, 'application-identifier': identifier, 'get-task-allow': True,
            'com.apple.developer.team-identifier': allowed['com.apple.developer.team-identifier'],
            'keychain-access-groups': [identifier]}


def build_phone(bundle):
    profile_path, profile, identity = find_profile(bundle)
    host, _ = tailscale_self()
    _, origin = address('phone')
    work = private(HOME / 'phone')
    overlay = work / 'overlay.json'
    # iOS refuses plain HTTP to a name unless the app lists it. Tailscale encrypts the connection.
    overlay.write_text(json.dumps({'extra': {'apiBaseUrl': origin}, 'ios': {'infoPlist': {'NSAppTransportSecurity': {
        'NSAllowsLocalNetworking': True,
        'NSExceptionDomains': {host: {'NSExceptionAllowsInsecureHTTPLoads': True}}}}}}))
    number = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d.%H%M%S').replace('.0', '.')
    app, built = native_build('phone', sdk='iphoneos', destination='generic/platform=iOS', env={
        'FORM_PRIVATE_OVERLAY_FILE': str(overlay), 'FORM_IOS_BUNDLE_ID': bundle, 'FORM_IOS_APP_NAME': 'Form Test',
        'FORM_IOS_BUILD_NUMBER': number, 'EXPO_PUBLIC_FORM_NEW_PLAN': '1',
    }, settings=['CODE_SIGNING_ALLOWED=NO', 'CODE_SIGN_IDENTITY='])
    entitlements, = [path for path in (app / 'ios').glob('*/*.entitlements') if 'Pods' not in path.parts]
    signing = work / 'signing.plist'
    signing.write_bytes(plistlib.dumps(signing_entitlements(plistlib.loads(entitlements.read_bytes()),
                                                            profile['Entitlements'])))
    ready = work / 'Form Test.app'
    shutil.rmtree(ready, ignore_errors=True)
    shutil.copytree(built, ready, symlinks=True)
    shutil.copy(profile_path, ready / 'embedded.mobileprovision')
    for nested in sorted((ready / 'Frameworks').glob('*')):
        run(['codesign', '--force', '--sign', identity, '--timestamp=none', nested])
    run(['codesign', '--force', '--sign', identity, '--timestamp=none', '--entitlements', signing, ready])
    run(['codesign', '--verify', '--deep', '--strict', ready])
    package = work / 'Form-Test.zip'
    package.unlink(missing_ok=True)
    run(['ditto', '-c', '-k', '--keepParent', ready, package])
    discard_build('phone')
    print(f'Ready: {package}\nIt opens only on {len(profile["ProvisionedDevices"])} registered device(s) until '
          f'{profile["ExpirationDate"]:%Y-%m-%d}, and needs the phone test server: {origin}\n'
          'On a Mac the iPhone is plugged into: unzip it, then\n'
          '  xcrun devicectl device install app --device DEVICE_ID "Form Test.app"')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    for name in ('server', 'stop'):
        commands.add_parser(name).add_argument('--phone', action='store_true')
    commands.add_parser('sim').add_argument('udid')
    commands.add_parser('phone').add_argument('--bundle', default=PHONE_BUNDLE)
    args = parser.parse_args()
    os.umask(0o077)
    if args.command == 'sim':
        build_sim(args.udid)
    elif args.command == 'phone':
        build_phone(args.bundle)
    elif args.command == 'server':
        start_server('phone' if args.phone else 'sim')
    else:
        stop_server('phone' if args.phone else 'sim')


if __name__ == '__main__':
    sys.exit(main())
