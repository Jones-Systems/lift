// The main path of the flow, and the turns people take in it. Run from apps/form with Node 24 or later:
//   node --test src/features/flows/cm3/flow.check.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { reduce, start, stateAt, STATES, gathered, stillBusy, finishedTogether, setsDone, doing, numbers } = require('./model.ts');

const play = (state, ...steps) => steps.reduce((s, a) => {
  if (typeof a !== 'number') return reduce(s, typeof a === 'string' ? { type: a } : a);
  for (let i = 0; i < a; i += 1) s = reduce(s, { type: 'tick' });
  return s;
}, state);
const who = (s, id) => s.plan.people.find((p) => p.id === id);
const ask = (...ids) => play(start, ...ids.map((id) => ({ type: 'person', id })), 'ask');

test('ask, get ready, train, meet after each movement and finish together', () => {
  let s = play(ask('ruth'), 5);
  assert.equal(who(s, 'ruth').status, 'coming');
  s = play(s, 'ready', 3, 'start');
  assert.equal(s.screen, 'workout');
  for (let move = 0; move < 3; move += 1) {
    s = play(s, 'log', 2, 'log', 2, 'log');
    assert.equal(s.you.stage, 'meet');
    assert.deepEqual(stillBusy(s).map((p) => p.id), ['ruth']);
    s = play(s, 40);
    assert.equal(gathered(s), true, 'Ruth waits at the end of the movement');
    s = play(s, 'go-on');
  }
  assert.equal(s.screen, 'finish');
  assert.equal(setsDone(s), 9);
  assert.equal(finishedTogether(s), true);
});

test('someone who drops out is no longer waited for, and can keep the rest', () => {
  let s = play(ask('ruth', 'daniel'), 6, { type: 'answer', with: 'moved' }, 'ready', 8, 'start', 'log', 'log', 'log', 50, 'go-on', 60);
  assert.equal(who(s, 'daniel').status, 'stopped');
  assert.match(doing(s, who(s, 'daniel')), /after 3 sets/);
  s = play(s, 'log', 'log', 'log', { type: 'open-rest', id: 'daniel', on: true });
  assert.equal(gathered(s), true);
  assert.equal(who(s, 'daniel').open, true);
});

test('undo, correcting a set and doing the rest later keep what was logged', () => {
  let s = play(ask('ruth'), 5, 'ready', 3, 'start', { type: 'weight', by: 1 }, 'log');
  assert.deepEqual(s.you.logs[0], [{ reps: 8, weight: 70 }]);
  assert.equal(play(s, 'undo').you.logs[0].length, 0);
  s = play(s, { type: 'edit', set: 0 }, { type: 'reps', by: -1 }, 'log');
  assert.deepEqual(s.you.logs[0], [{ reps: 7, weight: 70 }]);
  assert.deepEqual(numbers(s), { reps: 8, weight: 70 }, 'the next set keeps its own numbers');
  s = play(s, { type: 'stop', how: 'later' }, 200);
  assert.equal(who(s, 'ruth').status, 'finished', 'the others are not held up');
  s = play(s, 'start');
  assert.equal(s.screen, 'workout');
  assert.equal(setsDone(s), 1);
});

test('someone who cannot make the time joins later without holding anyone up', () => {
  const asked = play(ask('daniel'), 6);
  assert.equal(who(asked, 'daniel').status, 'counter');
  const s = play(asked, { type: 'answer', with: 'own' });
  assert.deepEqual([who(s, 'daniel').way, who(s, 'daniel').status], ['own', 'later']);
  assert.equal(who(play(s, 'unanswer'), 'daniel').status, 'counter');
  assert.deepEqual(stillBusy(play(s, 'ready', 'start', 'log', 'log', 'log')), []);
});

test('saying yes to someone else keeps your own plan, and ending early can be taken back', () => {
  let s = play(ask('ruth'), 5, { type: 'accept', when: 'now' }, 'start', 'log', { type: 'stop', how: 'early' });
  assert.equal(s.screen, 'finish');
  s = play(s, 'start');
  assert.deepEqual([s.screen, s.plan.from, setsDone(s)], ['workout', 'priya', 1]);
  s = play(s, 'swap');
  assert.deepEqual([s.plan.from, setsDone(s), s.aside.plan.from], ['you', 0, 'priya']);
  s = play(s, 'call-off');
  assert.deepEqual([s.plan.from, setsDone(s)], ['priya', 1]);
  s = play(s, 'restore');
  assert.deepEqual([s.plan.from, s.aside.plan.from], ['you', 'priya']);
});

test('every named state opens', () => {
  for (const name of STATES) assert.ok(stateAt(name).screen, name);
  assert.equal(finishedTogether(stateAt('finish')), true);
  assert.equal(stillBusy(stateAt('finish-wait')).length, 1);
});
