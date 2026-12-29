const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// The rules behind the ten takes are plain TypeScript with no imports, compiled here in memory.
const mod = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync(join(__dirname, '..', 'model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(mod, mod.exports);
const { after, agreed, cueLine, told, line, numberIn, openAt, openState, reduce, shownChange, soundsLike, understand, MOVES } = mod.exports;
const say = (s, text) => reduce(reduce(s, { type: 'say', line: understand(text, s.move), via: 'typed' }), { type: 'heard' });

test('a spoken number is written into the set, and Undo puts back exactly what was there', () => {
  const before = openState('calf-raise'), told = say(before, 'that was ten, felt heavy');
  assert.deepEqual([told.sets[1].reps, told.sets[1].feel], [10, 'heavy']);
  assert.equal(shownChange(told).reply.change.label, 'Set 2: 10 reps, heavy');
  const back = reduce(told, { type: 'undo', id: told.turn.id });
  assert.deepEqual([back.sets[1].reps, back.sets[1].feel], [12, undefined]);
  const again = reduce(back, { type: 'redo', id: told.turn.id });
  assert.equal(again.sets[1].reps, 10);
  assert.equal(say(again, 'scratch that').sets[1].reps, 12);
});

test('a number the room swallowed is asked about and not written until one is chosen', () => {
  const loud = after(openState('calf-raise'), 'mumble');
  assert.deepEqual(loud.turn.reply.unsure, [12, 20]);
  assert.equal(loud.sets[1].feel, undefined);
  assert.equal(loud.turn.reply.change, undefined);
  const chosen = reduce(loud, { type: 'choose', n: 20 });
  assert.deepEqual([chosen.sets[1].reps, chosen.sets[1].feel, chosen.turn.reply.unsure], [20, 'heavy', undefined]);
  assert.deepEqual([soundsLike(15), soundsLike(50), soundsLike(12), numberIn('fifteen of them'), numberIn('no number')], [50, 15, 20, 15, null]);
});

test('warning signs win over everything else in a sentence, and no answer to pain offers a fix', () => {
  for (const [text, id, alert] of [['twelve but my chest feels tight', 'chest', 'now'], ['count me, I feel dizzy', 'dizzy', 'now'], ['heavy and a sharp pain', 'sharp', 'see']]) {
    assert.equal(understand(text).id, id);
    assert.equal(say(openState('reverse-lunge'), text).alert, alert);
  }
  const knee = after(openState('reverse-lunge'), 'knee', 'kneeYes');
  assert.equal(knee.out, true);
  assert.match(knee.turn.reply.more, /See a doctor or physiotherapist/);
  for (const id of ['knee', 'kneeYes', 'kneeNo', 'sharp', 'hurts']) assert.doesNotMatch(Object.values(after(openState('reverse-lunge'), id).turn.reply).join(' '), /lighter|shorter|slower|smaller|instead|try (a|an|the|this|doing)/i);
});

test('what is agreed before the start waits for its moment, stands at three sets, and comes back next time', () => {
  const start = reduce(openState('reverse-lunge'), { type: 'restart' }), three = told(start, cueLine(1), cueLine('Remind me to look up'), line('lastSet'));
  assert.deepEqual(agreed(three).map((x) => x.reply.big), ['Left leg first.', 'Look up.', 'Twelve kilos, last set.']);
  assert.deepEqual(three.sets.map((r) => r.kg), [10, 10, 12]);
  const again = reduce(three, { type: 'restart', keep: true });
  assert.deepEqual([agreed(again).length, again.sets[2].kg, agreed(reduce(three, { type: 'restart' })).length], [3, 12, 0]);
  const loud = told(start, { id: 'lastSet', say: 'Tw… kilos for the last set' });
  assert.deepEqual([loud.sets[2].kg, agreed(loud).length, reduce(loud, { type: 'choose', n: 12 }).sets[2].kg], [10, 0, 12]);
  assert.equal(reduce(three, { type: 'forget', id: three.turns[2].id }).sets[2].kg, 10);
});

test('a question that needs the outside service stays on the phone after a no', () => {
  const no = reduce(openState('reverse-lunge'), { type: 'service', yes: false }), asked = after(no, 'other');
  assert.equal(asked.turn.reply.away, undefined);
  assert.match(asked.turn.reply.more, /saved on this phone/);
  assert.equal(after(no, 'where').turn.reply.big, MOVES['reverse-lunge'].where[0]);
});

test('talking over Coach keeps the place, a refused microphone stays off, and other people’s words are not kept', () => {
  const speaking = say(openState('calf-raise'), 'where should I feel this?');
  const cut = reduce(speaking, { type: 'cut', words: 3 });
  assert.deepEqual([cut.stage, cut.turn.cut, reduce(cut, { type: 'resume' }).stage], ['answered', 3, 'answering']);
  assert.equal(reduce(openAt('calf-raise', 'blocked'), { type: 'mic', on: true }).mic, 'blocked');
  const aside = after(openState('calf-raise'), 'aside');
  assert.doesNotMatch(JSON.stringify(aside.turns), new RegExp(line('aside').say.slice(0, 12)));
});

test('release reaches the hold pad even if the original word disappeared', () => {
  const target = new EventTarget(), endings = [];
  const dispose = mod.exports.watchRelease(target, (cancelled) => endings.push(cancelled));
  target.dispatchEvent(new Event('pointerup'));
  target.dispatchEvent(new Event('pointercancel'));
  dispose();
  target.dispatchEvent(new Event('pointerup'));
  assert.deepEqual(endings, [false, true]);
});

test('Thursday uses only kept answers, even after undo, forget or deletion', () => {
  const { followUp } = mod.exports;
  const start = openState('reverse-lunge');
  assert.equal(followUp(start).question, undefined);
  const asked = after(start, 'other');
  assert.equal(followUp(asked).question.said, line('other').say);
  assert.equal(followUp(reduce(asked, { type: 'forget', id: asked.turn.id })).question, undefined);
  const heavy = after(start, 'heavy');
  assert.equal(followUp(heavy).heavy, true);
  assert.equal(followUp(reduce(heavy, { type: 'undo', id: heavy.turn.id })).heavy, false);
  assert.equal(followUp(after(start, 'breathe')).tired, undefined);
  const part = { name: 'Lower back', group: 'erectors' };
  assert.equal(followUp(told(start, { ...line('tired'), part })).tired.part, part);
  assert.equal(followUp(after(start, 'stop')).notes.length, 0);
  assert.equal(followUp(after(start, 'where')).notes[0].said, line('where').say);
  assert.equal(followUp(reduce(start, { type: 'log' })).report, undefined);
  assert.equal(followUp(start).notes.length, 0);
  assert.equal(followUp(asked, true).notes.length, 0);
});

test('an edited read-back records the confirmed values together and undo removes it', () => {
  const report = { said: 'Twelve', reps: 8, kg: 18, feel: 'easy', fixed: true };
  const s = told(openState('romanian-deadlift'), { ...line('twelve'), report });
  assert.deepEqual([s.sets[1].reps, s.sets[1].kg, s.sets[1].feel], [8, 18, 'easy']);
  assert.deepEqual(mod.exports.followUp(s).report, report);
  const undone = reduce(s, { type: 'undo', id: s.turn.id });
  assert.equal(mod.exports.followUp(undone).report, undefined);
  assert.equal(undone.sets[1].kg, 14);
});

test('one rep has a singular spoken answer and written label', () => {
  const { reply } = told(openState('calf-raise'), { id: 'twelve', say: 'That was one' }).turn;
  assert.deepEqual([reply.big, reply.change.label], ['One rep.', 'Set 2: 1 rep']);
});
