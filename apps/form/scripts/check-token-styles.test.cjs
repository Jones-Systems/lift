const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const APP = path.resolve(__dirname, '..');
const SCRIPT = path.join(__dirname, 'check-token-styles.cjs');
const BASELINE = path.join(__dirname, 'token-style-baseline.json');
const { run } = require('./check-token-styles.cjs');

function checkCli(args = [], env = {}) {
  const { CI: _ci, ...inherited } = process.env;
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...inherited, ...env } });
  assert.equal(result.error, undefined);
  return result;
}

function check(args = [], env = {}) {
  const { CI: _ci, ...inherited } = process.env;
  let stdout = '';
  let stderr = '';
  const status = run(args, { write(chunk) { stdout += chunk; } }, { write(chunk) { stderr += chunk; } }, { ...inherited, ...env });
  return { status, stdout, stderr };
}

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lift-token-styles-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function write(root, rel, text) {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
}

// A minimal app tree: one baselined App.tsx literal, a clean product file and a clean variant.
function fixture(t) {
  const root = scratch(t);
  write(root, 'App.tsx', "const s = { maxWidth: 402, width: '100%' };\n");
  write(root, 'src/screen.tsx', 'import { tokens } from "./tokens";\nconst s = { color: tokens.ink };\n');
  write(root, 'src/tokens.ts', "export const tokens = { ink: '#111111' };\n");
  write(root, 'src/variants/a/card.tsx', 'const s = { padding: space.md, opacity: 1 };\n');
  write(root, 'scripts/token-style-baseline.json', `${JSON.stringify({
    schema: 'lift.token-style-baseline/v1', total: 1, files: { 'App.tsx': { 'maxWidth: 402': 1 } },
  }, null, 2)}\n`);
  return root;
}

const inspected = output => Number(/inspected (\d+) files/.exec(output)?.[1]);

test('the checked-in tree passes against its baseline and reports a non-zero inspected-file count', () => {
  const result = checkCli();
  assert.equal(result.status, 0, result.stderr);
  const count = inspected(result.stdout);
  assert.ok(count > 34, `expected App.tsx and product files beyond the 34 variants, got ${count}`);
  assert.match(result.stdout, /\(App\.tsx, \d+ product, \d+ variants\)/);
});

test('a planted raw literal in a copied product file fails the real baseline', t => {
  const root = scratch(t);
  fs.copyFileSync(path.join(APP, 'App.tsx'), path.join(root, 'App.tsx'));
  fs.cpSync(path.join(APP, 'src'), path.join(root, 'src'), { recursive: true });
  const before = check(['--root', root, '--baseline', BASELINE]);
  assert.equal(before.status, 0, before.stderr);

  write(root, 'src/settings/planted-canary.tsx', "export const canary = { color: '#C0FFEE' };\n");
  const after = check(['--root', root, '--baseline', BASELINE]);
  assert.equal(after.status, 1);
  assert.match(after.stderr, /src\/settings\/planted-canary\.tsx:1 color: '#C0FFEE' \(1 found, 0 baselined\)/);
  assert.equal(inspected(after.stderr), inspected(before.stdout) + 1);
});

test('one more occurrence of an already-baselined literal fails', t => {
  const root = fixture(t);
  assert.equal(check(['--root', root]).status, 0);
  write(root, 'App.tsx', "const s = { maxWidth: 402 };\nconst t = { maxWidth: 402 };\n");
  const result = check(['--root', root]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /App\.tsx:1, 2 maxWidth: 402 \(2 found, 1 baselined\)/);
});

test('src/variants stays strict and cannot be baselined', t => {
  const root = fixture(t);
  write(root, 'src/variants/a/card.tsx', 'const s = { padding: 12 };\n');
  const result = check(['--root', root]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /src\/variants\/a\/card\.tsx:1 padding: 12/);

  const update = check(['--root', root, '--update-baseline']);
  assert.equal(update.status, 1);
  const written = JSON.parse(fs.readFileSync(path.join(root, 'scripts/token-style-baseline.json'), 'utf8'));
  assert.deepEqual(Object.keys(written.files), ['App.tsx']);

  written.files['src/variants/a/card.tsx'] = { 'padding: 12': 1 };
  written.total = 2;
  write(root, 'scripts/token-style-baseline.json', JSON.stringify(written));
  const exempted = check(['--root', root]);
  assert.equal(exempted.status, 2);
  assert.match(exempted.stderr, /may not exempt src\/variants/);
});

test('scanning zero files is a hard error', t => {
  const root = scratch(t);
  write(root, 'src/variants/a/tokens.ts', "export const tokens = { ink: '#111111' };\n");
  const result = check(['--root', root, '--baseline', BASELINE]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /inspected 0 files/);
});

test('a resolved baselined literal is reported without failing', t => {
  const root = fixture(t);
  write(root, 'App.tsx', 'const s = { maxWidth: layout.max };\n');
  const result = check(['--root', root]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1 baselined violations were resolved; run `npm run check:tokens -- --update-baseline`/);
});

test('--update-baseline is refused under CI and the baseline is never rewritten there', t => {
  const root = fixture(t);
  const baseline = path.join(root, 'scripts/token-style-baseline.json');
  const original = fs.readFileSync(baseline, 'utf8');
  write(root, 'App.tsx', "const s = { maxWidth: 402, color: '#000001' };\n");
  const result = check(['--root', root, '--update-baseline'], { CI: 'true' });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /refused under CI/);
  assert.equal(fs.readFileSync(baseline, 'utf8'), original);
});

test('a missing or inconsistent baseline is a hard error', t => {
  const root = fixture(t);
  fs.rmSync(path.join(root, 'scripts/token-style-baseline.json'));
  assert.equal(check(['--root', root]).status, 2);
  write(root, 'scripts/token-style-baseline.json', JSON.stringify({
    schema: 'lift.token-style-baseline/v1', total: 5, files: { 'App.tsx': { 'maxWidth: 402': 1 } },
  }));
  const result = check(['--root', root]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /total 5 does not match/);
});
