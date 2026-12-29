// The rules every version of the cardio set leans on: counting, the sentence reader, clashes, missed taps and the pulse.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');

const file = resolve(__dirname, '../cardio.ts'), loaded = { exports: {} };
const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
new Function('require', 'module', 'exports', code)(require, loaded, loaded.exports);
const c = loaded.exports;

test('a talking minute counts once, a hard one twice and an easy stroll stays outside', () => {
  assert.equal(c.worth(20, 'sing'), 0);
  assert.equal(c.worth(20, 'talk'), 20);
  assert.equal(c.worth(20, 'words'), 40);
  const t = c.totals(c.WEEK);
  assert.deepEqual([t.counted, t.moved, t.lifted, t.left], [24 + 26 + 12, 76, 1, 88]);
});

test('the sentence reader keeps every word and never guesses what is missing', () => {
  const full = c.readSentence('Swam twenty minutes, had to stop to breathe');
  assert.deepEqual([full.kind, full.minutes, full.talk, full.now], ['swim', 20, 'words', false]);
  assert.equal(full.parts.map((p) => p.text).join(''), 'Swam twenty minutes, had to stop to breathe');
  const hills = c.readSentence('Walked to the shops and back, hilly, 35 minutes');
  assert.deepEqual([hills.kind, hills.minutes, hills.talk, hills.hills], ['walk', 35, null, true]);
  const vague = c.readSentence('Went out with the dog, just walking');
  assert.deepEqual([vague.minutes, vague.talk], [null, null]);
  assert.deepEqual([c.readSentence('Going for a walk, half an hour').now, c.readSentence('Going for a walk, half an hour').minutes], [true, 30]);
  assert.equal(c.readSentence('Rode an hour and a half, could just about talk').minutes, 90);
  assert.equal(c.readSentence('Rode home for 15 minutes, could not talk').talk, 'words');
});

test('fixing a sentence rewrites its words, so reading it again gives the same answer', () => {
  const start = 'Slow stroll in the evening, 20 minutes', longer = c.fixSentence(start, { minutes: 30 }), felt = c.fixSentence(longer, { talk: 'words' });
  assert.equal(felt, 'Slow stroll in the evening, 30 minutes, and I could only say a few words');
  assert.deepEqual([c.readSentence(felt).minutes, c.readSentence(felt).talk], [30, 'words']);
  for (const talk of ['sing', 'talk', 'words']) assert.equal(c.readSentence(c.fixSentence('Swam twenty minutes, had to stop to breathe', { talk })).talk, talk);
  assert.equal(c.readSentence(c.fixSentence('Went out with the dog, just walking', { minutes: 15 })).minutes, 15);
});

test('what fits always adds up to the time given, and heavy legs never get the hill', () => {
  for (let m = 10; m <= 60; m += 5) {
    assert.equal(c.split(m).reduce((a, b) => a + b, 0), m);
    for (const place of ['outside', 'inside']) for (const f of c.fits(m, 'heavy', place)) assert.notEqual(f.aim, 'words');
  }
});

test('two hard leg days next to each other clash until one moves', () => {
  assert.deepEqual(c.clashes(c.BOARD).map((p) => p.map((b) => b.id)), [['legs', 'hills']]);
  assert.equal(c.clashes(c.BOARD.map((b) => (b.id === 'hills' ? { ...b, day: 5 } : b))).length, 0);
  assert.equal(c.clashes(c.BOARD.map((b) => (b.id === 'hills' ? { ...b, talk: 'talk' } : b))).length, 0);
});

test('hard stretches count twice, and a stretch far longer than the others looks like a missed tap', () => {
  const s = [{ hard: true, seconds: 60 }, { hard: false, seconds: 120 }, { hard: true, seconds: 60 }, { hard: false, seconds: 120 }];
  assert.equal(c.countStretches(s).worth, 8);
  assert.equal(c.missedTap(s, 100, true), false);
  assert.equal(c.missedTap(s, 200, true), true);
  assert.equal(c.missedTap(s.slice(0, 1), 900, true), false);
});

test('a lost pulse stays lost, and an impossible jump is left out without changing what follows', () => {
  const read = c.readPulse([110, 112, null, null, 114, 188, 187, 115].map((bpm, i) => ({ at: i * 10, bpm })));
  assert.deepEqual(read.map((r) => r.state), ['ok', 'ok', 'lost', 'lost', 'ok', 'odd', 'odd', 'ok']);
  const sample = c.readPulse(Array.from({ length: 150 }, (_, i) => ({ at: i * 10, bpm: c.samplePulse(i * 10) })));
  assert.deepEqual([sample.filter((r) => r.state === 'lost').length, sample.filter((r) => r.state === 'odd').length], [9, 3]);
});
