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

test('160 or 110 and up shows the pregnancy line, unless the very high steps already open', () => {
  const line = (...r) => d.needsLine(r.map(([up, low]) => ({ up, low })));
  assert.deepEqual([line([159, 109]), line([160, 80]), line([130, 110]), line([180, 120])], [false, true, true, true]);
  assert.equal(line([181, 100]), false, 'the very high steps have their own lines');
  assert.equal(line([164, 96], [150, 90]), true, 'one severe reading is enough, even when the average is lower');
  assert.match(d.PREGNANT_LINE, /care team about this reading now.*severe headache, a change in vision, belly pain, chest pain, marked swelling or trouble breathing, call 911/);
  assert.match(d.PREGNANT_SIGNS, /severe headache, belly pain or marked swelling/);
  const before = d.livedInDb(['bp']), after = d.addSit(before, { at: d.NOW, arm: 'left', how: 'hand', r: [{ up: 168, low: 104 }] });
  assert.deepEqual(d.justSaved(before, after), [{ up: 168, low: 104 }]);
});

test('a second reading sounds settled only below 140 and below 90', () => {
  const first = { up: 188, low: 124 }, after = (up, low) => d.afterSecond(first, { up, low });
  assert.deepEqual(after(176, 112), { step: 'high', title: 'Lower, but still high.' });
  assert.deepEqual([after(140, 80).step, after(130, 90).step, after(139, 89).step], ['high', 'high', 'lower']);
  assert.equal(after(139, 89).title, 'Lower the second time.');
  assert.equal(after(189, 121).step, 'still');
  assert.equal(d.afterSecond({ up: 150, low: 124 }, { up: 172, low: 96 }).title, 'Still high.', 'never called lower when one number rose');
});

test('a reading far above the usual range is not called a little above', () => {
  assert.equal(d.beside({ up: 176, low: 112 }, d.usual(d.SITS)), 'Well above where you usually are.');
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
