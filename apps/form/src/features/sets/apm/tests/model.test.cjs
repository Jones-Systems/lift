const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

const code = ts.transpileModule(readFileSync(join(__dirname, '../model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
const { START, KINDS, PRESETS, canAsk, found, reduce, statusOf, works } = mod.exports;
const run = (state, ...actions) => actions.reduce(reduce, state);
const ask = (kind, types) => ({ type: 'ask', kind, types }), no = { type: 'answer', yes: false }, yes = { type: 'answer', yes: true };

test('an iPhone asks once: after a no, asking again shows no question', () => {
  for (const kind of ['camera', 'mic', 'notify']) {
    const s = run(START, ask(kind), no);
    assert.equal(statusOf(s, kind), 'off');
    assert.equal(canAsk(s, kind), false);
    assert.equal(run(s, ask(kind)).question, null);
  }
});

test('a no can only be changed in iPhone Settings, and leaves everything else alone', () => {
  const said = run(START, ask('camera'), no), s = run(said, { type: 'trip', kind: 'camera' }, { type: 'flip', row: 'camera' }, { type: 'home' });
  assert.equal(works(s, 'camera'), true);
  assert.deepEqual(s.news, { kind: 'camera', from: 'trip', changed: true, result: 'on' });
  assert.deepEqual(s.health, said.health);
  const same = run(said, { type: 'trip', kind: 'camera' }, { type: 'home' });
  assert.equal(statusOf(same, 'camera'), 'off');
  assert.equal(same.news.changed, false);
});

test('speaking needs two answers, and a no to the first ends it there', () => {
  const first = run(START, ask('mic'));
  assert.equal(first.question.row, 'speech');
  assert.equal(run(first, yes).question.row, 'mic');
  assert.equal(works(run(first, yes, yes), 'mic'), true);
  assert.equal(run(first, no).question, null);
  assert.equal(run(first, no).phone.mic, 'unasked');
});

test('Health looks the same whether something was not shared or not recorded', () => {
  const heart = (...picks) => run(START, ask('health', ['sleep', 'heart']), ...picks.map((health) => ({ type: 'pick', health })), yes, { type: 'history', recent: true });
  assert.equal(found(heart('sleep'), 'heart'), 'nothing');
  assert.equal(found(heart('sleep', 'heart'), 'heart'), 'nothing');
  const refused = run(START, ask('health', ['sleep']), no);
  assert.equal(statusOf(refused, 'health'), 'nothing');
  assert.notEqual(statusOf(refused, 'health'), 'off');
});

test('stopping something in Form can be undone and never touches the iPhone answer', () => {
  const on = run(START, ask('notify'), yes), stopped = run(on, { type: 'use', kind: 'notify', on: false, say: 'Stopped.' });
  assert.equal(statusOf(stopped, 'notify'), 'resting');
  assert.equal(stopped.phone.notify, 'on');
  assert.equal(works(run(stopped, { type: 'undo' }), 'notify'), true);
  assert.equal(run(stopped, ask('notify')).question, null, 'turning it back on needs no new question');
});

test('every main state opens on something real', () => {
  for (const [name, to] of Object.entries(PRESETS)) for (const kind of KINDS) assert.ok(statusOf({ ...START, ...to }, kind), name);
});

test('Form never says Health was refused, and never puts “Allow” on a button of its own', () => {
  const files = readdirSync(join(__dirname, '..')).filter((f) => /\.tsx?$/.test(f));
  for (const f of files) {
    const text = readFileSync(join(__dirname, '..', f), 'utf8');
    assert.doesNotMatch(text, /(denied|refused|declined|turned down)[^.\n]{0,40}Health|Health[^.\n]{0,40}(denied|refused|declined)/i, f);
    if (f !== 'system.tsx') assert.doesNotMatch(text, /label="[^"]*\bAllow\b/, f);
  }
});
