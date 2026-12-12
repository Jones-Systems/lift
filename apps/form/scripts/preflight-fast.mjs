import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { scanPublicFiles } from './public-leak-guard.mjs';

const app = path.resolve(import.meta.dirname, '..');
const root = path.resolve(app, '../..');
const findings = scanPublicFiles(root);
if (findings.length) {
  console.error(`Public leak check failed:\n${findings.join('\n')}`);
  process.exit(1);
}

for (const [command, args] of [
  ['npm', ['run', 'typecheck']],
  ['npm', ['run', 'check:tokens']],
  [process.execPath, ['--test', '--test-concurrency=1', 'scripts/ship-config.test.cjs']],
]) {
  const result = spawnSync(command, args, { cwd: app, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('Public leak check passed.');
