const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { transpileCached } = require('../../../../integration/tests/fixtures/transpile-cache.cjs');

const file = path.resolve(__dirname, '../shared.ts'), loaded = { exports: {} };
new Function('module', 'exports', transpileCached(ts, file, fs.readFileSync(file, 'utf8'), {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
}))(loaded, loaded.exports);
const { R, WEEKS, ask, bigger, plotOf, sessionsOf, smaller, tell, trail } = loaded.exports;

test('the website takes answer from the log, never lose a piece, and undo exactly', () => {
  // Pain goes to a person, whatever else the question mentions. What is not logged is said to be so.
  assert.equal(ask('my shoulder hurts when I press').kind, 'care');
  assert.deepEqual(ask('how did I sleep'), { kind: 'unknown', about: 'sleep' });
  assert.deepEqual(ask('Am I getting stronger at pressing?').report, { what: 'strength', focus: 'press', span: 26 });

  // A sentence and its chart are read from the same weeks, and sessions add up to their week.
  const minutes = { what: 'minutes', focus: 'all', span: 12 }, total = plotOf(minutes).values.reduce((sum, value) => sum + value, 0);
  assert.ok(tell(minutes).say.startsWith(total.toLocaleString('en-US')));
  WEEKS.forEach((week, index) => assert.equal(sessionsOf(index).reduce((sum, one) => sum + one.lifted, 0), week.lifted));

  // Bigger and smaller only change places.
  const front = { lead: R.lifted, beside: ['next', R.sets], lines: [R.minutes, R.strength], away: [], tabs: ['start'], where: 'web' };
  const all = (page) => [page.lead, ...page.beside, ...page.lines].sort();
  const once = bigger(front, R.strength), twice = bigger(once, R.strength);
  assert.deepEqual([twice.lead, twice.beside], [R.strength, [R.lifted, 'next']]);
  for (const page of [once, twice, smaller(twice, R.strength), smaller(once, 'next')]) assert.deepEqual(all(page), all(front));

  // Undo gives back the very page that was there.
  const start = { now: front, past: [], flash: null }, changed = trail(start, { type: 'do', next: twice, change: { at: 'x', say: 'Kept.' } });
  assert.equal(trail(changed, { type: 'undo' }).now, front);
  assert.equal(trail(start, { type: 'undo' }), start);
});
