import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('../../../../scripts/run-public-breadth.py', import.meta.url));
const count = `
import importlib.util, json, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("breadth", sys.argv[1])
breadth = importlib.util.module_from_spec(spec); spec.loader.exec_module(breadth)
command = {"group": "website", "cwd": ".", "reporter": "tap", "argv": json.loads(sys.argv[3])}
try: print(json.dumps(breadth.counts(command, Path(sys.argv[2]), Path("."))))
except ValueError as error: print(json.dumps({"refused": str(error)}))
`;

// Node reports a file that registers no tests as one passing test named after the file, so these logs come from Node itself.
for (const isolation of ['none', 'process']) test(`the nightly runner refuses a selected file with no tests (isolation ${isolation})`, t => {
  const root = mkdtempSync(join(tmpdir(), 'form-breadth-empty-')); t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'tests/nested'), { recursive: true });
  writeFileSync(join(root, 'tests/real.test.mjs'), "import test from 'node:test'; test('one', () => {}); test('two', () => {});\n");
  writeFileSync(join(root, 'tests/nested/empty.test.mjs'), "import 'node:test';\n");
  const { NODE_TEST_CONTEXT: _parent, ...env } = process.env;
  const counted = (...files) => {
    const argv = ['node', '--test', '--test-reporter=tap', `--test-isolation=${isolation}`, '--test-concurrency=1', ...files];
    const run = spawnSync(process.execPath, argv.slice(1), { cwd: root, env, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    writeFileSync(join(root, 'run.log'), run.stdout + run.stderr);
    const result = spawnSync('python3', ['-B', '-c', count, runner, join(root, 'run.log'), JSON.stringify(argv)], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  assert.deepEqual(counted('tests/real.test.mjs'), { passed: 2, failed: 0, skipped: 0, todo: 0 });
  assert.deepEqual(counted('tests/nested/empty.test.mjs', 'tests/real.test.mjs'), { refused: 'Selected files registered no tests: tests/nested/empty.test.mjs' });
});
