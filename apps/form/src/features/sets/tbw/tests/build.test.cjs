// node --test apps/form/src/features/sets/tbw/tests/build.test.cjs
// The promises the ten takes share: nothing unclear is guessed, pairs stay whole, and minutes add up.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

const source = readFileSync(join(__dirname, '..', 'model.ts'), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const made = { exports: {} };
new Function('module', 'exports', js)(made, made.exports);
const m = made.exports;

test('a line that is not clear asks, and never fills itself in', () => {
  const [rdl, raise, , curls, band] = m.NOTE.map(m.read);
  assert.deepEqual([rdl.move, rdl.sets, rdl.amount, rdl.load, rdl.ask], ['romanian-deadlift', 3, 10, 65, null]);
  assert.equal(raise.pair, true);
  assert.equal(curls.amount, null); assert.ok(curls.ask, 'a missing number is asked about');
  assert.ok(band.ask && band.ask.answers.length >= 2, 'an unclear name offers choices');
  assert.equal(m.read('zorbing 3x10').move, null);
  assert.ok(m.MOVES.every((x) => x.low && x.low.toLowerCase() === x.name.toLowerCase()), 'every movement has a name for the middle of a sentence');
  const rested = m.read('rdl 3x10 65 rest 2 min');
  assert.deepEqual([rested.load, rested.rest], [65, 120], 'a rest written after a weight does not lose the weight');
  const settled = m.settle(curls, { amount: 12 });
  assert.equal(settled.ask, null); assert.equal(m.fromRead(settled).amount, 12);
});

test('two done back to back stay together, share their rounds and take less time', () => {
  const items = [m.item('goblet-squat', { key: 'a', sets: 3 }), m.item('overhead-press', { key: 'b', sets: 3 }), m.item('plank', { key: 'c' })];
  const pair = m.join(items, 'a');
  assert.equal(m.joined(pair, 0), true);
  assert.ok(m.minutes(pair) < m.minutes(items));
  const more = m.step(pair, 'a', 'sets', 1);
  assert.equal(more[0].sets, more[1].sets);
  assert.equal(m.remove(pair, 'b').some((x) => x.pair), false, 'one left alone is no longer a pair');
});

test('a day filled for you stays within the minutes and says what it leaves out', () => {
  for (const mins of [20, 30, 45]) {
    const items = m.compose(['arms', 'hips'], mins);
    assert.ok(items.length > 1); assert.ok(m.minutes(items) <= mins + 1, `${m.minutes(items)} of ${mins}`);
  }
  assert.ok(m.gaps([m.item('goblet-squat'), m.item('push-up'), m.item('plank')]).includes('pull'));
  const curls = [m.item('biceps-curl'), m.item('goblet-squat')];
  assert.equal(m.setsBy(curls).pull, 0); assert.ok(m.gaps(curls).includes('pull'), 'the count and the note agree');
});

test('weeks grow from the first one and leave it as it was', () => {
  const x = m.item('romanian-deadlift', { load: 65 });
  assert.equal(m.inWeek(x, 1, 'reps').amount, x.amount);
  assert.ok(m.inWeek(x, 3, 'reps').amount > x.amount);
  assert.equal(m.inWeek(x, 3, 'same').load, 65);
  assert.equal(m.dateIn('Thu', 1), 'Jan 14'); assert.equal(m.dateIn('Thu', 4), 'Feb 4');
});

test('the saved summary names a single movement in the singular', () => {
  assert.equal(m.movementCount(1), 'one movement');
  assert.equal(m.movementCount(2), 'two movements');
});
