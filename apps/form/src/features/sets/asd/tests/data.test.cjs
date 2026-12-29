// The rules behind the ten takes: undo, removing, the copy, and what deleting may claim.
// Run from apps/form: node --test src/features/sets/asd/tests/data.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

function load(file) {
  const mod = { exports: {} }, code = ts.transpileModule(readFileSync(join(__dirname, '..', file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('module', 'exports', 'require', code)(mod, mod.exports, (name) => load(`${name.replace('./', '')}.ts`));
  return mod.exports;
}
const { find, kept, LEAVE, codeMatches, load: weight, progress, reduce, sheetRows, START, STAGE_BODY, STAGE_TITLE } = load('data.ts');
const { understand } = load('understand.ts');
const run = (...actions) => actions.reduce(reduce, START);

test('a setting changes once, and Undo puts back what was there', () => {
  const s = run({ do: 'set', key: 'unit', to: 'kg' }, { do: 'set', key: 'unit', to: 'kg' }, { do: 'set', key: 'text', to: 2 });
  assert.equal(s.changes.length, 2);
  const back = reduce(s, { do: 'undo', id: s.changes[0].id });
  assert.equal(back.settings.unit, 'lb');
  assert.equal(back.settings.text, 2);
});
test('undoing an older change never overrides a newer one', () => {
  const s = run({ do: 'set', key: 'text', to: 1 }, { do: 'set', key: 'text', to: 2 });
  assert.equal(reduce(s, { do: 'undo', id: s.changes[0].id }).settings.text, 2);
});
test('choosing a reminder time turns reminders on, and Undo turns them off again', () => {
  const s = run({ do: 'set', key: 'reminders', to: false }, { do: 'set', key: 'remindAt', to: '12:00 PM' });
  assert.deepEqual([s.settings.reminders, s.settings.remindAt], [true, '12:00 PM']);
  const back = reduce(s, { do: 'undo', id: s.changes[1].id });
  assert.deepEqual([back.settings.reminders, back.settings.remindAt], [false, '7:30 AM']);
});
test('kilos only change how a weight is shown', () => {
  assert.equal(weight(11.34, 'lb'), '25 lb');
  assert.equal(weight(11.34, 'kg'), '11.5 kg');
});
test('a removed workout leaves the list, the search and the spreadsheet, and comes back with Undo', () => {
  const first = kept(START, 'workouts')[0], s = run({ do: 'remove', ids: [first.id] });
  assert.equal(kept(s, 'workouts').length, kept(START, 'workouts').length - 1);
  assert.equal(sheetRows(s).length, sheetRows(START).length - first.lines.length);
  assert.ok(!find(s, first.date).some((i) => i.id === first.id));
  assert.equal(kept(reduce(s, { do: 'putBack', ids: [first.id] })).length, kept(START).length);
});
test('changing what is in the copy means the old copy no longer counts', () => {
  assert.equal(run({ do: 'copy', to: 'ready' }, { do: 'leaveOut', group: 'photos' }).copy, 'none');
});
test('deleting closes the account everywhere and can’t be signed back into', () => {
  const s = run({ do: 'leaveOn', day: 'January 12' }, { do: 'delete' }, { do: 'signIn' });
  assert.deepEqual([s.signedIn, s.otherDevices, s.leaveOn, s.deletion.stage], [false, false, null, 0]);
});
test('backups are never called deleted, no time is promised, and a membership is never called cancelled', () => {
  const end = [1, 2, 3].reduce((s) => reduce(s, { do: 'check' }), run({ do: 'delete' }));
  assert.equal(end.deletion.stage, 2);
  assert.equal(progress(2).find((r) => /backup/i.test(r.title)).state, 'kept');
  const said = JSON.stringify([LEAVE, STAGE_BODY, STAGE_TITLE]);
  assert.doesNotMatch(said, /\b\d+ (hours?|days?|weeks?|months?)\b/);
  assert.match(LEAVE.billing, /doesn’t cancel/);
});
test('only the right code confirms', () => {
  assert.ok(codeMatches('482 913'));
  assert.ok(!codeMatches('482914'));
});
test('Coach understands plain requests, and asks when a sentence could mean two things', () => {
  const to = (t) => understand(t, START.settings);
  assert.deepEqual(to('Can you use kilos?'), { kind: 'set', key: 'unit', to: 'kg' });
  assert.deepEqual(to('the letters are too small'), { kind: 'set', key: 'text', to: 1 });
  assert.deepEqual(to('Remind me after work'), { kind: 'set', key: 'remindAt', to: '5:30 PM' });
  assert.deepEqual(to('delete my photos'), { kind: 'remove', group: 'photos' });
  assert.equal(to('Delete my account').kind, 'leave');
  assert.equal(to('I want to quit').kind, 'unsure');
  assert.equal(to('order a pizza').kind, 'unknown');
});
