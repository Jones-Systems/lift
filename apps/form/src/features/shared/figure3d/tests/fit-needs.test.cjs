const { test } = require('node:test');
const assert = require('node:assert/strict');
const { part } = require('./load-engine.cjs');
const { bodyOf, files, header, ids, person, run } = require('./fit-people.cjs');
const { guideFor } = part('fit/guide');
const { haveFrom, needsOf, sticksAt } = part('fit/needs');
const { readStill } = part('fit/fit');
const { createStills } = part('motion');

const squat = files['back-squat'], p = person(178), stop = (stoppedAt, error = 1) => ({ stoppedAt, error });
const guide = (file, have, who = p) => guideFor(file, header, { person: who, have });
const unknown = { certainty: 'cannot tell' };

test('each standing lift asks for the peak on these bones, even before the bottom or at the start', () => {
  const who = person(190, { thigh: 2 }), body = bodyOf(who);
  for (const id of ids) {
    const file = files[id], needs = needsOf(file, header, { person: who, limits: { ankle: 14, hinge: 50 } });
    if (file.root.mode !== 'stand') { assert.deepEqual(needs, {}); continue; }
    const still = createStills(body, run(id, body, {}).exercise, true);
    const rep = Array.from({ length: 49 }, (_, i) => readStill(body, still(i / 48)));
    for (const joint of ['ankle', 'hip']) {
      const n = needs[joint], peak = Math.max(0, ...rep.map(r => r[joint]));
      assert.ok(Math.abs(peak - n.degrees) < 0.3, id + joint);
      assert.equal(Math.max(0, rep[Math.round(48 * n.at)][joint]), n.degrees);
      assert.ok(n.error > 0);
    }
    if (id === 'back-squat') assert.ok(needs.ankle.at < 1 && needs.hip.at === 1);
    if (id === 'deadlift') assert.equal(needs.hip.at, 0);
  }
  const precise = needsOf(squat, header, { person: person(178, { thigh: 0, shin: 0, trunk: 0 }) }), plain = needsOf(squat, header, { person: p });
  for (const joint of ['ankle', 'hip']) assert.ok(precise[joint].error < plain[joint].error);
});

test('a bend can raise an earlier limit but cannot set one, even when a rep ends early', () => {
  const seen = { atLeast: 28, error: 2 };
  assert.deepEqual(haveFrom({}), {});
  assert.deepEqual(haveFrom({ ankle: stop(NaN), hip: stop(20, -1) }), {});
  assert.equal(haveFrom({ ankle: seen }).limits, undefined);
  assert.equal(haveFrom({ ankle: seen }, { limits: { ankle: 31 } }).limits.ankle, 31);
  assert.equal(haveFrom({ ankle: seen }, { limits: { ankle: 20 } }).limits.ankle, 28);
  const both = haveFrom({ ankle: stop(20, 2), hip: stop(70, 4) });
  assert.equal(both.ankleError, 2); assert.equal(both.hingeError, 4);
  assert.ok(both.limits.ankle > 20 && both.limits.ankle <= 22 && both.limits.hinge > 70 && both.limits.hinge <= 74);
  const clash = { ankle: { ...seen, stoppedAt: 20 }, hip: { ...stop(70), atLeast: 80 } };
  assert.deepEqual(haveFrom(clash).limits, { ankle: 28, hinge: 80 });
  const needs = needsOf(squat, header, { person: p });
  for (const h of [{}, { ankle: seen }, clash, { ankle: stop(40) }]) assert.deepEqual(sticksAt(needs, h), unknown);
});

test('the first joint to cross wins even when the other gap is larger, unless the evidence overlaps', () => {
  const needs = needsOf(squat, header, { person: p }), { ankle, hip } = needs;
  const first = sticksAt(needs, { ankle: stop(18), hip: stop(90) });
  assert.equal(first.joint, 'ankle'); assert.equal(first.certainty, 'yes'); assert.ok(first.at < 0.5);
  assert.equal(first.gap, ankle.degrees - 18);
  assert.equal(sticksAt(needs, { ankle: stop(28), hip: stop(38) }).joint, 'hip');
  assert.equal(sticksAt(needs, { ankle: stop(ankle.degrees - 1) }).certainty, 'maybe');
  assert.deepEqual(sticksAt(needs, { ankle: stop(ankle.course[6]), hip: stop(hip.course[6]) }), unknown);
  assert.deepEqual(sticksAt(needs, { ankle: stop(ankle.degrees - 8), hip: stop(hip.degrees - 9) }), unknown);
  assert.deepEqual(sticksAt({}, { hip: stop(20) }), unknown);
});

test('one bend clears one reference squat but changes another, and a heel lift alone can fall short', () => {
  const small = person(160, { thigh: 2 }), tall = person(190, { thigh: 2 });
  const need = who => needsOf(squat, header, { person: who });
  assert.deepEqual(sticksAt(need(person(160, { thigh: -2 })), { ankle: stop(31, 0) }), unknown);
  assert.equal(sticksAt(need(small), { ankle: stop(31, 0) }).joint, 'ankle');
  for (const who of [small, tall]) {
    const g = guide(squat, { ankle: stop(18, 0) }, who);
    assert.deepEqual(g.reach.needs, need(who));
    assert.equal(g.ways.find(w => w.help === 'heels').enough, who === small);
    assert.equal(g.path[0].setup, g.ways.find(w => w.enough).setup);
    assert.deepEqual(g.path.map(s => s.when), ['now', 'meanwhile', 'later']);
    assert.ok(g.path[2].text.includes(g.free + '°') && /film/i.test(g.path[2].text));
    assert.ok(g.free < g.reach.needs.ankle.degrees);
  }
});

test('the hip sets hinge depth only in a Romanian deadlift, and a spoken answer gives no angle', () => {
  const have = { hip: stop(65, 0) }, hinge = guide(files['romanian-deadlift'], have), other = guide(squat, have);
  assert.equal(hinge.reach.stop.joint, 'hip'); assert.ok(hinge.fitted.gave.includes('depth'));
  assert.match(hinge.path.at(-1).text, /film.*hip bend/i);
  assert.equal(other.reach.stop.joint, 'hip'); assert.match(other.note, /hip bend/);
  assert.deepEqual(other.fitted.exercise, guide(squat, {}).fitted.exercise);
  const answer = guideFor(squat, header, { person: p, heelsLift: true });
  assert.deepEqual(answer.reach.stop, unknown); assert.deepEqual(answer.ways, []);
  assert.ok(answer.path[0].maybe && /^If /.test(answer.path[0].text));
  assert.doesNotMatch([answer.reach.text, ...answer.path.map(s => s.text)].join(' '), /\d/);
  const passed = guide(squat, { ankle: { stoppedAt: 15, atLeast: 20, error: 1 } });
  assert.deepEqual(passed.reach.stop, unknown); assert.ok(!passed.path.some(s => s.when === 'now'));
  const seen = guide(squat, { ankle: { atLeast: 19, error: 1 } });
  assert.deepEqual(seen.reach.stop, unknown); assert.match(seen.reach.text, /at least 19°/);
  assert.ok(!seen.path.some(s => s.when === 'now'));
  for (const g of [hinge, other, answer, seen, guide(squat, { ankle: stop(18) })]) {
    const words = [g.note, g.reach.text, ...g.facts.map(f => f.text), ...g.path.map(s => s.text)].join(' ');
    assert.doesNotMatch(words, /\b(long|short|unusual|bad|good|wrong|poor|normal|ideal|optimal|correct|injur\w*|safe\w*)\b|NaN|undefined|null/i);
  }
});
