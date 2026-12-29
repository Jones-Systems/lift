const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// The rules all ten versions share, compiled in memory. Nothing here renders a screen.
const compiled = ts.transpileModule(readFileSync(join(__dirname, '..', 'data.ts'), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const mod = { exports: {} };
new Function('require', 'module', 'exports', compiled)((name) => { throw new Error(`unexpected import ${name}`); }, mod, mod.exports);
const { answer, compare, held, loadedBy, RACK, sideDose, startLight, step, TROUBLE } = mod.exports;

test('a weight comes down exactly as far as it goes up, and always says why', () => {
  const start = startLight();
  const up = answer(start, 'squat', 'light'), down = answer(start, 'squat', 'heavy');
  assert.equal(RACK.indexOf(up.next.squat.lb) - RACK.indexOf(start.squat.lb), 1);
  assert.equal(RACK.indexOf(start.squat.lb) - RACK.indexOf(down.next.squat.lb), 1);
  for (const change of [...up.changes, ...down.changes]) assert.ok(change.why.length > 10);
});

test('a related weight moves only while nobody has tried it, and small muscles never follow', () => {
  const first = answer(startLight(), 'squat', 'heavy');
  assert.deepEqual(first.changes.map((c) => c.id), ['squat', 'hinge']);
  const tried = answer(first.next, 'hinge', 'right').next;
  assert.deepEqual(answer(tried, 'squat', 'light').changes.map((c) => c.id), ['squat']);
  assert.ok(!answer(startLight(), 'overhead', 'light').changes.some((c) => c.id === 'raise'));
});

test('the rack has ends', () => {
  assert.equal(step(RACK[0], -1), RACK[0]);
  assert.equal(step(RACK.at(-1), 1), RACK.at(-1));
});

test('small differences counted at home are the same, and a cap is never a maximum', () => {
  assert.equal(compare('count', 9, 13), 'same');
  assert.equal(compare('count', 9, 14), 'more');
  assert.equal(compare('count', null, 14), 'unknown');
  assert.equal(compare('hold', 20, 20, 20), 'same');
  assert.equal(held(20), 'at least 20 seconds');
  assert.equal(held(null), 'not known yet');
});

test('both sides get the same work, from the shorter side, or none at all when one is unknown', () => {
  assert.equal(sideDose(11, 17), 6);
  assert.equal(sideDose(17, 11), 6);
  assert.equal(sideDose(null, 17), null);
});

test('pain sets aside what loads that place, and stopping never offers a fix', () => {
  assert.ok(loadedBy('Shoulder').includes('overhead'));
  assert.ok(!loadedBy('Shoulder').includes('squat'));
  for (const what of ['chest', 'dizzy', 'pain']) assert.match(TROUBLE[what].lines.join(' '), /medical help|emergency|See someone/);
});

test('the row review uses both December numbers and the side actually chosen', () => {
  const pair = { lo: 8, hi: 12 };
  assert.match(mod.exports.rowReview(pair, 'lo'), /8 than 12/);
  assert.match(mod.exports.rowReview(pair, 'hi'), /12 than 8/);
  assert.doesNotMatch(mod.exports.rowReview(pair, null), /December|rather/);
});

test('a chair count stopped early is not a half-minute result', () => {
  assert.equal(mod.exports.chairInterval(true), 'before stopping early');
  assert.equal(mod.exports.chairInterval(false), 'in half a minute');
  assert.equal(mod.exports.compareChair({ chair: 2, stopped: true }, { chair: 10 }), 'unknown');
});
