const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// The rules all ten versions share are plain TypeScript, compiled here in memory.
const mod = { exports: {} };
const code = ts.transpileModule(readFileSync(join(__dirname, '..', 'data.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
new Function('module', 'exports', code)(mod, mod.exports);
const d = mod.exports;

test('nothing is kept until the person chooses it', () => {
  const db = d.emptyDb();
  assert.deepEqual([db.kept, db.sits, db.remind], [[], [], 'Never']);
  assert.ok(Object.values(db.points).every((p) => p.length === 0));
});

test('very high means higher than 180 or higher than 120, and is never held back by a question', () => {
  assert.equal(d.veryHigh({ up: 180, low: 120 }), false);
  assert.equal(d.veryHigh({ up: 181, low: 80 }), true);
  assert.equal(d.veryHigh({ up: 150, low: 121 }), true);
  assert.equal(d.check(188, 124, d.usual(d.SITS)).kind, 'veryHigh');
});

test('slips are asked about, and swapped numbers get a fix', () => {
  const u = d.usual(d.SITS);
  assert.deepEqual(d.check(84, 130, u).fix, { up: 130, low: 84 });
  assert.equal(d.check(124, 188, u).kind, 'swap', 'a swapped pair is asked about before anyone is told it is very high');
  assert.equal(d.check(12, 8, u).kind, 'odd');
  assert.equal(d.check(130, 0, u).kind, 'missing');
  assert.equal(d.check(165, 84, u).kind, 'far');
  assert.equal(d.check(130, 83, u).kind, 'ok');
});

test('the usual range needs five sittings, skips the ones set aside and ignores one odd one', () => {
  assert.equal(d.usual(d.SITS.slice(0, 4)), null);
  const usual = d.usual(d.SITS), odd = { ...d.SITS[0], id: 'odd', at: d.NOW, r: [{ up: 170, low: 100 }] };
  assert.ok(d.usual([...d.SITS, odd]).up[1] < 170);
  assert.equal(d.usualShort(usual).replace(/\u2060/g, ''), '126–133 over\u00a079–84');
  assert.deepEqual(d.usual([...d.SITS, { ...odd, aside: 'Right after training' }]), usual);
});

test('a two month break is named, not drawn across', () => {
  assert.equal(d.gaps(d.SITS).length, 1);
  assert.equal(d.monthDay(d.gaps(d.SITS)[0].from), 'Oct 17');
});

test('a plain sentence becomes a reading and keeps the person’s own words', () => {
  assert.deepEqual(d.readLine('132 over 84, left arm, slept badly'), { kind: 'bp', up: 132, low: 84, arm: 'left', rest: 'Slept badly' });
  assert.equal(d.readLine('weight 81.4').value, 81.4);
  assert.equal(d.readLine('Stood 26 seconds on my left leg').kind, 'balance');
  assert.equal(d.readLine('had a good walk'), null);
});

test('the keypad splits digits and only offers keys that can still make a reading', () => {
  assert.deepEqual(d.splitDigits('12884'), { up: '128', low: '84' });
  assert.deepEqual(d.wholeRun('9862'), { up: 98, low: 62 });
  assert.ok(!d.nextKeys('').has('3'));
  assert.ok(d.nextKeys('188').has('1'));
  assert.equal(d.nextKeys('12884').size, 0);
  assert.equal(d.wholeRun('1288'), null);
});

test('hiding keeps the entries and deleting removes them', () => {
  const db = d.livedInDb(['bp']);
  assert.equal(d.hide(db, 'bp').sits.length, d.SITS.length);
  assert.equal(d.forget(db, 'bp').sits.length, 0);
});
