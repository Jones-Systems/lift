// The flow's main path, without a screen: use what someone shared, change your mind, do it, tell them, share your own.
// Run from apps/form: node --test src/features/flows/cm2/tests/main-path.check.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

/** Loads a plain TypeScript module of this folder. They import nothing outside it. */
const loaded = new Map();
function load(name) {
  if (loaded.has(name)) return loaded.get(name);
  const file = path.join(__dirname, '..', `${name}.ts`), module = { exports: {} };
  loaded.set(name, module.exports);
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  new Function('require', 'module', 'exports', outputText)((id) => load(id.replace('./', '')), module, module.exports);
  return module.exports;
}
const { initialFlow, reduce, itemsOf, nextSet, findMessage, setsDone, mentioned } = load('model');
const { opening, STATES } = load('states');
const run = (...actions) => actions.reduce(reduce, initialFlow);

test('a shared exercise goes into the plan, moves to another day, and comes out again', () => {
  const added = run({ do: 'add', id: 'm3' });
  assert.equal(added.added.m3.day, 'thu');
  assert.equal(reduce(added, { do: 'add', id: 'm3', day: 'sat' }).added.m3.day, 'sat');
  assert.deepEqual(reduce(added, { do: 'unadd', id: 'm3' }).added, {});
});

test('trying it starts from your own weight, keeps your sets if you leave, and can be undone', () => {
  let s = run({ do: 'start', id: 'm3' });
  assert.deepEqual(nextSet(s.attempts.m3), { reps: 8, weight: 65 });
  s = reduce(s, { do: 'log', id: 'm3', set: { reps: 7, weight: 60 } });
  assert.deepEqual(nextSet(s.attempts.m3), { reps: 7, weight: 60 });
  s = reduce(s, { do: 'start', id: 'm3' });
  assert.equal(setsDone(s.attempts.m3), 1, 'opening it again continues');
  assert.equal(setsDone(reduce(s, { do: 'unlog', id: 'm3' }).attempts.m3), 0);
  assert.equal(setsDone([{ do: 'forget', id: 'm3' }, { do: 'restore', id: 'm3' }].reduce(reduce, s).attempts.m3), 1);
});

test('a reply lands under the message it answers and nothing is shared by finishing', () => {
  const before = findMessage(initialFlow, 'm3').replies.length;
  let s = run({ do: 'start', id: 'm3' }, { do: 'finish', id: 'm3' });
  assert.equal(findMessage(s, 'm3').replies.length, before);
  s = [{ do: 'draft', patch: { replyTo: 'm3', text: ' Tried it. ' } }, { do: 'send' }].reduce(reduce, s);
  assert.equal(findMessage(s, 'm3').replies.at(-1).text, 'Tried it.');
  assert.ok(s.openReplies.includes('m3'));
  assert.equal(s.drafts.morning.text, '');
});

test('leaving an exercise out changes what is started and planned, and the last one stays', () => {
  let s = run({ do: 'add', id: 'm1' }, { do: 'leaveOut', id: 'm1', index: 0 });
  assert.equal(s.added.m1.items.length, 3);
  for (const index of [1, 2, 3]) s = reduce(s, { do: 'leaveOut', id: 'm1', index });
  assert.equal(itemsOf(s, 'm1').length, 1);
});

test('your own exercise is attached, looked over, sent, removed and brought back', () => {
  assert.equal(mentioned('has anyone tried a push up').id, 'push-up');
  let s = run({ do: 'draft', patch: { attach: { kind: 'exercise', move: 'push-up', sets: 3, reps: 6 } } }, { do: 'send' });
  const mine = s.messages.morning.at(-1);
  assert.equal(mine.attach.move, 'push-up');
  assert.equal(JSON.stringify(mine).includes('weight'), false, 'your weight is never in the message');
  s = reduce(s, { do: 'remove', id: mine.id, removed: true });
  assert.ok(s.removed[mine.id]);
  assert.equal(reduce(s, { do: 'remove', id: mine.id, removed: false }).removed[mine.id], undefined);
});

test('an answer can be changed and taken back; a draft waits in its own group', () => {
  let s = run({ do: 'answer', id: 'm4', option: 0 }, { do: 'answer', id: 'm4', option: 1 });
  assert.equal(findMessage(s, 'm4').attach.answers.You, 1);
  assert.equal(findMessage(reduce(s, { do: 'answer', id: 'm4', option: 1 }), 'm4').attach.answers.You, undefined);
  s = [{ do: 'draft', patch: { text: 'Half a thought' } }, { do: 'open', group: 'home' }].reduce(reduce, s);
  assert.equal(s.drafts.home.text, '');
  assert.equal(reduce(s, { do: 'open', group: 'morning' }).drafts.morning.text, 'Half a thought');
});

test('reports and mutes hide a message for you and can be taken back', () => {
  const s = run({ do: 'report', id: 'm2', reason: 'Unsafe training advice' }, { do: 'hidePerson', who: 'Pat', hide: true }, { do: 'mute', length: 'morning' });
  assert.equal(s.reported.m2, 'Unsafe training advice');
  const back = [{ do: 'report', id: 'm2', reason: null }, { do: 'hidePerson', who: 'Pat', hide: false }, { do: 'mute', length: null }].reduce(reduce, s);
  assert.deepEqual([back.reported, back.hiddenPeople, back.muted], [{}, [], {}]);
});

test('every named state opens', () => { for (const name of STATES) assert.ok(opening(name).route, name); });
