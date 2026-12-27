// Node 24+, macOS, Swift compiler. No server, downloads, frames or report on stdout.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, lstatSync, mkdtempSync, readFileSync,
  realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measure, validate, warning } from './measure.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = realpathSync(resolve(here, '../../..'));
const ios = join(repo, 'apps/form/modules/form-movement-vision/ios');

export function privateFile(path) {
  const file = realpathSync(path);
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.nlink !== 1 || lstatSync(path).isSymbolicLink()) throw Error('Expected local file');
  const dir = dirname(file);
  outsideRepo(dir);
  const folder = statSync(dir);
  if (folder.uid !== process.getuid() || (folder.mode & 0o077)) throw Error('Use a private directory (mode 700)');
  return file;
}

export function outsideRepo(dir) {
  for (let d = realpathSync(dir); ; d = dirname(d)) {
    if (d === repo || existsSync(join(d, '.git'))) throw Error('Move files outside the repository');
    if (d === dirname(d)) break;
  }
}

async function digest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

function vision(mode, file, frames) {
  const tmp = mkdtempSync(join(dirname(file), '.pilot-'));
  try {
    const binary = join(tmp, 'vision');
    const compile = ['swiftc', '-j1', '-module-cache-path', join(tmp, 'cache'),
      join(ios, 'MovementTypes.swift'), join(ios, 'MovementPose.swift'),
      join(here, 'main.swift'), join(here, 'Mark.swift'), '-o', binary];
    const command = process.env.PATH.split(':').some(p => existsSync(join(p, 'build-gate')))
      ? ['build-gate', 'run', '--label', 'Lift', '--max-jobs', '1', '--', ...compile] : compile;
    const build = spawnSync(command[0], command.slice(1), { cwd: tmp, stdio: 'inherit' });
    if (build.status !== 0) {
      process.exitCode = build.status || 1;
      throw Error('Build did not complete');
    }
    const res = spawnSync(binary, [mode, file], {
      cwd: tmp, input: JSON.stringify(frames?.map(f => f.index) ?? []),
      stdio: ['pipe','pipe','inherit'], encoding: 'utf8',
    });
    if (res.status !== 0) throw Error('Native step failed');
    return JSON.parse(res.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

async function run([mode, source, ...args]) {
  process.umask(0o077);
  if (!(mode === 'mark' && args.length === 3 || mode === 'analyze' && args.length === 2))
    throw Error('See README for mark and analyze usage');
  const file = privateFile(source);
  if (!/\.(mov|mp4)$/i.test(file)) throw Error('Use a local MOV or MP4');
  const out = join(dirname(file), mode === 'mark' ? 'marks.json' : 'report.json');
  if (existsSync(out)) throw Error('Output already exists. Preserve it before continuing');
  const sha256 = await digest(file);
  let data;
  if (mode === 'mark') {
    const [side, facing, check] = args;
    const checkMm = Number(check);
    if (![side, facing].every(v => ['left','right'].includes(v)) || !(checkMm > 0 && Number.isFinite(checkMm)))
      throw Error('Invalid side, facing or check length');
    data = { sha256, side, facing, checkMm, ...vision(mode, file) };
    validate(data);
  } else {
    const marks = privateFile(args[1]);
    if (dirname(marks) !== dirname(file)) throw Error('Keep video and marks together');
    const input = JSON.parse(readFileSync(marks, 'utf8'));
    if (input.sha256 !== sha256) throw Error('Marks belong to another video');
    validate(input);
    data = { sha256, ...measure(input, vision(mode, file, input.frames), Number(args[0])) };
  }
  if (await digest(file) !== sha256 || privateFile(source) !== file) throw Error('Video changed');
  writeFileSync(out, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  console.log(mode === 'mark' ? 'Saved marks.json.' : 'Saved report.json.');
}

if (import.meta.main) {
  console.log(warning);
  run(process.argv.slice(2)).catch(error => {
    // Never echo a parse error containing marks or input paths.
    console.error(error.constructor === Error ? error.message : 'Invalid input, output or file permissions.');
    process.exitCode ||= 1;
  });
}
