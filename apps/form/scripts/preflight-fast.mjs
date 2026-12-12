import { spawn } from 'node:child_process';
import path from 'node:path';
import { scanPublicFiles } from './public-leak-guard.mjs';

const app = path.resolve(import.meta.dirname, '..');
const root = path.resolve(app, '../..');
const findings = scanPublicFiles(root);
if (findings.length) {
  console.error(`Public leak check failed:\n${findings.join('\n')}`);
  process.exit(1);
}

function runCheck(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: app, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => { resolve({ status: code ?? 1, stdout, stderr }); });
  });
}

const checks = [
  ['npm', ['run', 'typecheck']],
  ['npm', ['run', 'check:tokens']],
  [process.execPath, ['--test', '--test-concurrency=1', 'scripts/ship-config.test.cjs']],
];

const results = await Promise.all(checks.map(([command, args]) => runCheck(command, args)));
let exitCode = 0;
for (const result of results) {
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0 && exitCode === 0) exitCode = result.status;
}
if (exitCode !== 0) process.exit(exitCode);
console.log('Public leak check passed.');
