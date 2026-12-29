const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

const code = ts.transpileModule(readFileSync(join(__dirname, '../data.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
const { easeIn, FLOOR, fit, gain, GYM, HOME, LEFT, LEGS, MOVES, nextQuestion, nextStep, placeOn, PRESS, RACK, ROOM, tally, TRIP, WEEK, weekTruth, WHOLE } = mod.exports;
const kit = (has, pairs = []) => ({ has, pairs });
const kinds = (workout, place) => fit(workout, place).map((one) => one.kind);

test('each workout is unchanged where it was planned', () => {
  assert.deepEqual(kinds(LEGS, GYM.kit), ['same', 'same', 'same', 'same', 'same']);
  for (const workout of [PRESS, WHOLE]) assert.equal(tally(fit(workout, HOME.kit)).same, workout.slots.length);
});

test('nothing is used that a place is not known to have, and no weight is heavier than planned', () => {
  for (const place of [HOME.kit, ROOM.kit, kit({ band: true }), kit({ dumbbells: true }, [5, 10, 15, 20]), kit({ dumbbells: true }, []), kit({ dumbbells: true }, [50])]) {
    for (const workout of [...WEEK, FLOOR]) for (const one of fit(workout, place)) {
      if (!one.move) { assert.equal(one.kind, 'wait'); continue; }
      for (const thing of one.move.needs) assert.equal(place.has[thing], true, `${one.move.id} needs ${thing}`);
      if (one.move.load === 'pair' || one.move.load === 'one') { assert.ok(place.pairs.includes(one.lb)); assert.ok(one.lb <= (one.move.id === one.slot.move ? one.slot.lb : one.move.usual)); }
    }
  }
});

test('lighter is called lighter, and a week with lighter work is never summed up as equal', () => {
  const [squat, row, hinge] = fit(LEGS, HOME.kit);
  assert.equal(squat.move.id, 'goblet'); assert.equal(squat.kind, 'lighter');
  assert.equal(row.move.id, 'row'); assert.equal(row.kind, 'other');
  assert.deepEqual([hinge.kind, hinge.lb, hinge.reps], ['lighter', 25, 12]);
  assert.match(weekTruth(tally(fit(LEGS, ROOM.kit))), /lighter than planned.*not the same week/);
  assert.equal(fit(WHOLE, ROOM.kit).find((one) => one.slot.move === 'carry').kind, 'wait');
});

test('questions stop as soon as the workout is settled, whatever the answers', () => {
  assert.equal(nextQuestion(LEGS, GYM.kit), null);
  assert.equal(nextQuestion(FLOOR, ROOM.kit), null);
  assert.equal(nextQuestion(LEGS, ROOM.kit).thing, 'dumbbells');
  for (const answers of [[true, true, true, true, true], [false, false, false, false, false], [true, false, false, true, false]]) {
    let known = ROOM.kit, asked = [];
    for (const yes of answers) { const next = nextQuestion(LEGS, known); if (!next) break; asked.push(next.thing); known = kit({ ...known.has, [next.thing]: yes }, next.thing === 'dumbbells' && yes ? RACK : known.pairs); }
    assert.equal(nextQuestion(LEGS, known), null); assert.equal(new Set(asked).size, asked.length); assert.ok(asked.length <= 4);
  }
});

test('a new pair helps only what it reaches, and big steps are marked', () => {
  assert.deepEqual(gain(HOME.kit, { pair: 40 }).names, ['Dumbbell deadlift']);
  assert.deepEqual(gain(HOME.kit, { pair: 20 }).names, []);
  assert.deepEqual(nextStep(15, [15, 25]), { next: 25, by: 10, big: true });
  assert.equal(nextStep(25, [15, 25]), null);
});

test('home comes back by itself with the weights that were left', () => {
  const stay = { ...TRIP, place: 'room' };
  assert.deepEqual([1, 6, 8, 11, 12, 15].map((day) => placeOn(day, stay)), ['gym', 'home', 'room', 'room', 'home', 'gym']);
  for (const one of LEFT) assert.ok(HOME.kit.pairs.includes(one.lb), MOVES[one.move].name);
  assert.deepEqual(easeIn(WHOLE, HOME.kit).slots.map((slot) => slot.lb), [15, undefined, 15, 15, undefined]);
});
