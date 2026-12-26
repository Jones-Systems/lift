const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { part } = require('./load-engine.cjs');
const { bodyOf, files, header, ids, person, run } = require('./fit-people.cjs');
const { guideFor, planFor } = part('fit/guide');
const { haveFrom, needsOf, sticksAt } = part('fit/needs');
const { readStill } = part('fit/fit');
const { createStills } = part('motion');

const squat = files['back-squat'], p = person(178), rose = (heelsRoseAt, error = 1) => ({ heelsRoseAt, error });
const guide = (file, have, who = p) => guideFor(file, header, { person: who, have });
const unknown = { sure: 'cannot tell' };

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
  assert.deepEqual(haveFrom({ ankle: rose(NaN), hip: rose(20, -1) }), {});
  assert.equal(haveFrom({ ankle: seen }).limits, undefined);
  assert.equal(haveFrom({ ankle: seen }, { limits: { ankle: 31 } }).limits.ankle, 31);
  assert.equal(haveFrom({ ankle: seen }, { limits: { ankle: 20 } }).limits.ankle, 28);
  const both = haveFrom({ ankle: rose(20, 2), hip: { atLeast: 70, error: 4 } });
  assert.deepEqual(both.have.ankle, rose(20, 2));
  assert.equal(both.limits, undefined);
  assert.deepEqual(haveFrom({ hip: rose(20) }), {}, 'heel events are ankle only');
  const clash = { ankle: { ...seen, heelsRoseAt: 20 }, hip: { atLeast: 80, error: 1 } };
  assert.deepEqual(haveFrom(clash, { limits: { ankle: 20, hinge: 70 } }).limits, { ankle: 28, hinge: 80 });
  const needs = needsOf(squat, header, { person: p });
  for (const h of [{}, { ankle: seen }, clash, { ankle: rose(40) }, { hip: { atLeast: 65, error: 0 } }]) assert.deepEqual(sticksAt(needs, h), unknown);
});

test('the first crossing matters even when the other gap is larger, unless the evidence overlaps', () => {
  const needs = needsOf(squat, header, { person: p }), { ankle, hip } = needs;
  const compare = (bend, hinge) => sticksAt(needs, { ankle: rose(bend) }, { limits: { hinge }, hingeError: 1 });
  assert.deepEqual(compare(18, 90), { joint: 'ankle', sure: 'maybe', short: ankle.degrees - 18 });
  assert.equal(compare(28, 38).joint, 'hip');
  assert.deepEqual(sticksAt(needs, { ankle: rose(ankle.degrees - 1) }), unknown);
  assert.deepEqual(compare(ankle.course[6], hip.course[6]), unknown);
  assert.deepEqual(compare(ankle.degrees - 8, hip.degrees - 9), unknown);
  assert.deepEqual(sticksAt({}, { ankle: rose(20) }), unknown);
});

test('a heel rise is one observation, and only a deeper raised-heel squat can strengthen it', () => {
  const needs = needsOf(squat, header, { person: p }), have = { ankle: rose(22) }, yes = { deeper: 'yes', by: 0.08 };
  assert.equal(sticksAt(needs, have).sure, 'maybe');
  assert.equal(sticksAt(needs, have, { raisedHeels: yes }).sure, 'likely');
  assert.equal(sticksAt(needs, have, { raisedHeels: { deeper: 'cannot tell' } }).sure, 'maybe');
  assert.deepEqual(sticksAt(needs, have, { raisedHeels: { deeper: 'no' }, holdingOn: yes }), unknown);
  assert.deepEqual(sticksAt(needs, {}, { raisedHeels: yes, holdingOn: yes }), unknown);
  assert.deepEqual(sticksAt(needs, { ankle: rose(28) }, { raisedHeels: { deeper: 'no' }, limits: { hinge: 38 } }), unknown);
  assert.equal(sticksAt(needs, have, { holdingOn: yes }).sure, 'maybe');
  const trial = guideFor(squat, header, { person: p, have, raisedHeels: yes });
  assert.equal(trial.reach.stuck.sure, 'likely');
  assert.deepEqual(trial.fitted.exercise, run('back-squat', bodyOf(p), { ankle: 22 }).exercise);
  assert.match(trial.reach.text, /heels came up at about 22°/);
  assert.match(trial.note, /with your heels down/);
  assert.ok(trial.path[0].maybe && /^If /.test(trial.path[0].text));
  const wide = guideFor(squat, header, { person: p, have: { ankle: rose(31, 0) }, raisedHeels: yes });
  assert.ok(wide.reach.needs.wider.ankle.degrees < 31 && wide.reach.needs.ankle.degrees > 31);
  assert.deepEqual(wide.reach.stuck, unknown); assert.ok(wide.reach.tryWider); assert.equal(wide.path[0].setup.stance, 2.3);
  const hip = guideFor(squat, header, { person: p, limits: { hinge: needs.hip.degrees - needs.hip.error - 0.5 } });
  assert.deepEqual(hip.reach.stuck, unknown); assert.ok(hip.reach.tryWider); assert.equal(hip.path[0].setup.stance, 2.3);
  const { guides } = planFor([squat, files['reverse-lunge']], header, { person: p, observedLift: squat.id, have, raisedHeels: yes });
  assert.equal(guides[0].reach.stuck.sure, 'likely');
  assert.deepEqual(guides[1].reach.stuck, unknown);
  const other = guideFor(files['reverse-lunge'], header, { person: p, observedLift: squat.id, have, raisedHeels: yes });
  assert.deepEqual(other, guides[1]);
  assert.deepEqual(guides[1].fitted.exercise, guide(files['reverse-lunge'], {}).fitted.exercise);
});

test('one bend clears one reference squat but changes another, and a heel lift alone can fall short', () => {
  const small = person(160, { thigh: 2 }), tall = person(190, { thigh: 2 });
  const need = who => needsOf(squat, header, { person: who });
  assert.deepEqual(sticksAt(need(person(160, { thigh: -2 })), { ankle: rose(31, 0) }), unknown);
  assert.equal(sticksAt(need(small), { ankle: rose(31, 0) }).joint, 'ankle');
  for (const who of [small, tall]) {
    const g = guide(squat, { ankle: rose(18, 0) }, who);
    assert.deepEqual(g.reach.needs, need(who));
    assert.equal(g.ways.find(w => w.help === 'heels').enough, who === small);
    assert.equal(g.path[0].setup, g.ways.find(w => w.enough).setup);
    assert.deepEqual(g.path.map(s => s.when), ['now', 'meanwhile', 'later']);
    assert.ok(g.path[2].text.includes(g.free + '°') && /film/i.test(g.path[2].text));
    assert.ok(g.free < g.reach.needs.ankle.degrees);
  }
});

test('the hip sets hinge depth only in a Romanian deadlift, and a spoken answer gives no angle', () => {
  const prior = { person: p, limits: { hinge: 65 } }, hinge = guideFor(files['romanian-deadlift'], header, prior), other = guideFor(squat, header, prior);
  assert.equal(hinge.reach.stuck.joint, 'hip'); assert.ok(hinge.fitted.gave.includes('depth'));
  assert.match(hinge.path.at(-1).text, /film.*hip bend/i);
  assert.equal(other.reach.stuck.joint, 'hip'); assert.match(other.note, /hip bend/);
  assert.deepEqual(other.fitted.exercise, guide(squat, {}).fitted.exercise);
  const mixed = planFor([files['romanian-deadlift'], squat], header, prior);
  assert.equal(mixed.guides[0].reach.stuck.joint, 'hip');
  assert.deepEqual(mixed.guides[1].reach.stuck, unknown);
  const answer = guideFor(squat, header, { person: p, heelsLift: true });
  assert.deepEqual(answer.reach.stuck, unknown); assert.deepEqual(answer.ways, []);
  assert.ok(answer.path[0].maybe && /^If /.test(answer.path[0].text));
  assert.doesNotMatch([answer.reach.text, ...answer.path.map(s => s.text)].join(' '), /\d/);
  const passed = guide(squat, { ankle: { heelsRoseAt: 15, atLeast: 20, error: 1 } });
  assert.deepEqual(passed.reach.stuck, unknown); assert.ok(!passed.path.some(s => s.when === 'now'));
  const seen = guide(squat, { ankle: { atLeast: 19, error: 1 } });
  assert.deepEqual(seen.reach.stuck, unknown); assert.match(seen.reach.text, /at least 19°/);
  assert.match(seen.reach.text, /not seen.*yet/); assert.doesNotMatch(seen.reach.text, /which joint/, 'nothing held them back');
  assert.match(guide(squat, { ankle: { atLeast: 40, error: 1 } }).reach.text, /all the ankle bend it asks for/);
  assert.doesNotMatch(guide(squat, { ankle: { atLeast: 19, heelsRoseAt: 20, error: 1 } }).reach.text, /at least/, 'said once');
  const level = guide(files.deadlift, { ankle: rose(14) }, person(190, { thigh: 2 })).facts[0];
  assert.ok(level.value > 88); assert.match(level.text, /back about level/); assert.ok(!seen.path.some(s => s.when === 'now'));
  for (const g of [hinge, other, answer, seen, guide(squat, { ankle: rose(18) })]) {
    const words = [g.note, g.reach.text, ...g.facts.map(f => f.text), ...g.path.map(s => s.text)].join(' ');
    assert.doesNotMatch(words, /\b(long|short|unusual|bad|good|wrong|poor|normal|ideal|optimal|correct|injur\w*|safe\w*)\b|NaN|undefined|null|ankles? (?:stop|cannot|run out)/i);
  }
});

test('a woman gets the same guidance on her own figure', () => {
  const hers = JSON.parse(readFileSync(join(__dirname, '../../../../../assets/figure/female/anatomy.json'), 'utf8')), have = { ankle: rose(20, 2) };
  for (const heightCm of [150, 163, 180]) {
    const who = { heightCm, group: 'women' }, on = figure => guideFor(squat, figure, { person: who, have, raisedHeels: { deeper: 'yes', by: 0.08 } });
    const own = on(hers), other = on(header);
    assert.equal(own.body, 'theirs'); assert.equal(own.fitted.failed, undefined);
    assert.equal(own.reach.stuck.joint, 'ankle'); assert.equal(own.reach.stuck.sure, 'likely');
    assert.deepEqual(own.path.map(s => s.when), ['now', 'meanwhile', 'later']);
    // One person needs about the same bend whichever figure draws them.
    for (const joint of ['ankle', 'hip']) assert.ok(Math.abs(own.reach.needs[joint].degrees - other.reach.needs[joint].degrees) < 3, joint + heightCm);
    for (const id of ids) { const g = guideFor(files[id], hers, { person: who }); assert.equal(g.body, 'theirs', id); }
  }
});
