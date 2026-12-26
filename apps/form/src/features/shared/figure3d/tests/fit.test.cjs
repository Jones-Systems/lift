const { test } = require('node:test');
const assert = require('node:assert/strict');
const { part } = require('./load-engine.cjs');
const { bodies, bodyOf, files, header, ids, judge, PEOPLE, person, run, was } = require('./fit-people.cjs');

const { audit } = part('audit');
const { createBody } = part('body');
const { parseExercise } = part('exercise');
const { LEAN_LIMIT, readStill, USUAL_ANKLE } = part('fit/fit');
const { ankleFrom, guideFor, planFor } = part('fit/guide');
const { buildOf, PARTS, personFrom, usualFor, vary } = part('fit/person');
const { FIGURE_HEIGHT } = part('fit/shape');
const { createStills } = part('motion');

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(3)}, wanted ${b.toFixed(3)}`);

test('a person is the average for their height, moved by what was read off them', () => {
  const plain = buildOf({ heightCm: 180, group: 'men' });
  for (const p of PARTS) assert.equal(plain.parts[p].cm, usualFor(p, 180, 'men'));
  // The same reading counts for less the less sure it is.
  const thigh = error => buildOf({ heightCm: 180, group: 'men', readings: { thigh: { cm: plain.parts.thigh.cm + 3, error } } }).parts.thigh.cm - plain.parts.thigh.cm;
  assert.ok(thigh(0.1) > 2.9 && thigh(1.2) > 1.3 && thigh(1.2) < 1.7 && thigh(8) < 0.1, `${[0.1, 1.2, 8].map(thigh)}`);
  // A long reach makes the arms longer, and the legs a little.
  const reach = buildOf({ heightCm: 180, group: 'men', readings: { armSpan: { cm: usualFor('armSpan', 180, 'men') + 8, error: 3 } } }).parts, more = p => reach[p].cm - reach[p].usual;
  assert.ok(more('upper') > 0.5 && more('fore') > 0.5 && more('thigh') > 0.2 && more('trunk') < 0);
  // What a method usually reads is what it is measured against, wherever it thinks the hip is.
  const camera = buildOf({ heightCm: 180, group: 'men', readings: { hipToAnkle: { cm: 90, usual: 90, error: 1 } } }).parts;
  near(camera.thigh.cm, camera.thigh.usual, 1e-9, 'a usual reading changes nothing');
  // A slip of the camera cannot make a monster.
  const slip = buildOf({ heightCm: 180, group: 'men', readings: { thigh: { cm: 90, error: 1 } } }).parts.thigh;
  assert.ok(slip.cm - slip.usual < 4.7, `${slip.cm - slip.usual} cm`);
  assert.ok(vary(plain, 'thigh', 1).parts.shin.cm > plain.parts.shin.cm && vary(plain, 'thigh', 1).parts.trunk.cm < plain.parts.trunk.cm, 'longer thighs come with longer shins and a shorter trunk');
});

test('the shaped figure is as tall as the person, stands on its soles and has their lengths', () => {
  const plain = createBody(header), crown = 1.69;
  for (const [name, p] of Object.entries(PEOPLE)) {
    const body = bodies[name], build = buildOf(p), top = body.grown.skin(crown, 0)[0];
    near(top * 100 / (crown * 100), p.heightCm / FIGURE_HEIGHT, 0.012, `${name}: height`);
    near(Math.min(body.leg.L.heel[1], body.leg.L.toe[1]) - Math.min(plain.leg.L.heel[1], plain.leg.L.toe[1]) * body.grown.size, 0, 0.004, `${name}: soles`);
    for (const [bone, part2, own] of [['thigh', 'thigh', plain.leg.L.thigh], ['shank', 'shin', plain.leg.L.shank]]) near(body.leg.L[bone] / own, build.parts[part2].cm / usualFor(part2, FIGURE_HEIGHT, p.group), 0.03, `${name}: ${part2}`);
  }
});

test('a lift that needs no change is left as its file has it', () => {
  const same = bodies['as the figure'];
  for (const id of ids) assert.deepEqual(run(id, same, {}).gave.filter(g => g !== 'height'), [], id);
  // Feet two centimetres longer than the scan's let the hips of a deadlift start a little lower.
  near(run('deadlift', same, {}).top.lean, readStill(was, createStills(was, files.deadlift, true)(0)).lean, 1.5, 'deadlift start');
});

test('what gives, gives in order: the ankle, then the lean, then the depth', () => {
  const body = bodies['tall, long thighs'], at = ankle => run('back-squat', body, { ankle }), free = at(USUAL_ANKLE);
  let last = free;
  assert.ok(!free.gave.includes('depth') && Math.abs(free.low.thigh) < 1);
  for (const ankle of [30, 26, 22, 18, 14]) {
    const next = at(ankle); assert.ok(next.low.ankle <= last.low.ankle + 0.1 && next.low.thigh >= last.low.thigh - 0.1 && next.low.lean <= LEAN_LIMIT + 0.5, `${ankle} degrees`);
    if (!next.gave.includes('depth')) assert.ok(next.low.lean >= last.low.lean - 0.1, `${ankle} degrees leans ${next.low.lean}`);
    last = next;
  }
  assert.ok(last.gave.includes('depth') && last.low.thigh > 10);
  // Eleven lifters leaned 0.64 degrees more for each degree their shin test fell short, with a standard error of 0.24 (Fuglsang and others 2017).
  const usual = bodies['as the figure'], lean = shin => run('back-squat', usual, ankleFrom({ shin }).limits).low.lean, slope = (lean(26) - lean(40)) / 14;
  assert.ok(slope > 0.64 - 2 * 0.24 && slope < 0.64 + 2 * 0.24, `${slope.toFixed(2)} degrees for each degree`);
});

test('size, thighs and ankles are weighed together, not one by one', () => {
  const lean = (p, ankle) => run('back-squat', bodyOf(p), { ankle }, { anyway: true }).low.lean, usual = person(175), long = person(175, { thigh: 2 });
  const thighs = lean(long, 35) - lean(usual, 35), ankles = lean(usual, 20) - lean(usual, 35), both = lean(long, 20) - lean(usual, 35);
  assert.ok(both > thighs + ankles + 1.5, `thighs ${thighs.toFixed(1)}, ankles ${ankles.toFixed(1)}, both ${both.toFixed(1)}`);
  // The same stiff ankles ask four different things of four people.
  const told = ([h, more]) => { const g = guideFor(files['back-squat'], header, { person: person(h, { thigh: more }), limits: { ankle: 18 } }), now = g.path.find(s => s.when === 'now'); return { free: g.free, short: g.facts.some(f => f.what === 'depth'), help: Object.keys(now.setup).sort().join() }; };
  const [a, b, c, d] = [[160, -2], [160, 2], [190, -2], [190, 2]].map(told);
  assert.ok(!a.short && b.short && !c.short && d.short, 'long thighs stop high, short ones do not');
  assert.deepEqual([a.help, b.help, c.help, d.help], ['stance,toeOut', 'wedge', 'wedge', 'stance,toeOut,wedge']);
  assert.ok(b.free > a.free + 4 && d.free > c.free + 4);
});

test('the help it suggests works on the body it is suggested to', () => {
  for (const [h, more] of [[155, 2], [175, 0], [175, 2.4], [192, -1], [192, 2.4]]) for (const ankle of [22, 16]) {
    const p = person(h, { thigh: more }), body = bodyOf(p), limits = { ankle };
    for (const id of ['back-squat', 'deadlift']) {
      const g = guideFor(files[id], header, { person: p, limits }), now = g.path.find(s => s.when === 'now'); if (!now) continue;
      const before = run(id, body, limits), after = run(id, body, limits, now.setup), { found } = judge(body, after.exercise);
      assert.deepEqual(found, [], `${id}, ${h} cm, ${ankle} degrees, with ${JSON.stringify(now.setup)}`);
      if (id === 'back-squat') assert.ok(after.low.thigh < before.low.thigh - 1 || after.low.lean < before.low.lean - 1); else assert.ok(after.top.lean < before.top.lean - 1);
      // At the bend it names, the lift needs no help any more, and a little below it still does.
      if (g.free) { const path = a => guideFor(files[id], header, { person: p, limits: { ankle: a } }).path; assert.ok(path(g.free).every(s => s.maybe), `${id}, ${h} cm at ${g.free}`); assert.ok(path(g.free - 2).length, `${id}, ${h} cm at ${g.free - 2}`); }
    }
  }
});

test('it says how sure it is, asks before it assumes, and never judges a body', () => {
  const p = person(178), [known, unknown] = [{ person: p, limits: { ankle: 22 } }, { person: p }].map(l => planFor(Object.values(files), header, l));
  assert.equal(known.guides.length, ids.length); assert.deepEqual(known.helped.filter(id => !['back-squat', 'deadlift', 'reverse-lunge'].includes(id)), []); assert.ok(known.helped.includes('back-squat') && known.free > 22);
  assert.deepEqual(unknown.helped, [], 'nobody is told to change for ankles that were not measured');
  assert.ok(unknown.guides.find(g => g.lift === 'back-squat').path.some(s => /do not know how far your ankles bend/.test(s.text)));
  // A surer reading gives a narrower answer.
  const width = ankleError => { const f = guideFor(files['back-squat'], header, { person: p, limits: { ankle: 22 }, ankleError }).facts[0]; return f.high - f.low; };
  assert.ok(width(5) > width(1) + 1);
  const words = [...known.guides, ...unknown.guides].flatMap(g => [...g.facts, ...g.path].map(x => x.text)).join(' ');
  assert.ok(!/\b(long|short|unusual|bad|good|wrong|poor|normal|injur\w*|safe\w*)\b/i.test(words), words);
  assert.ok(!/NaN|undefined|null/.test(words));
});

test('an ordinary shin reading changes nothing, and a stiff one no more than it can be believed', () => {
  const limit = shin => ankleFrom({ shin }).limits.ankle;
  assert.deepEqual(ankleFrom({}), {});
  for (const shin of [42, 47, 60]) assert.equal(limit(shin), USUAL_ANKLE);
  for (const id of ['back-squat', 'deadlift', 'reverse-lunge']) assert.deepEqual(run(id, bodies['tall, long thighs'], ankleFrom({ shin: 42 }).limits).exercise, run(id, bodies['tall, long thighs'], {}).exercise, `${id}: measured as ordinary, and not measured`);
  // Lifters who read `shin` bent their ankles 30.8 + 0.56 (shin - 42.2) degrees in a loaded squat, on average. What an ankle can do is no less.
  for (const shin of [40, 35, 30, 25]) assert.ok(limit(shin) >= 30.8 + 0.56 * (shin - 42.2) && limit(shin) < limit(shin + 2), `${shin}: ${limit(shin)}`);
  // An ankle that was filmed bending further can bend further.
  assert.ok(limit(28) < 26); assert.equal(ankleFrom({ shin: 28, seen: 29 }).limits.ankle, 29); assert.ok(ankleFrom({ shin: 33 }).ankleError > 5); assert.ok(limit(1) >= 5);
});

test('help is certain only when the ankles leave no doubt', () => {
  const now = shin => guideFor(files['back-squat'], header, { person: person(178, { thigh: 2 }), ...ankleFrom({ shin }) }).path.find(s => s.when === 'now');
  assert.equal(now(42), undefined);
  for (const shin of [36, 30]) { const s = now(shin); assert.ok(s.maybe && s.setup && /^If /.test(s.text), `${shin}: ${s.text}`); }
  assert.ok(!now(20).maybe && !/^If /.test(now(20).text));
});

test('a lift that cannot be fitted goes back to the scanned figure and leaves the rest alone', () => {
  // Standing already bends the ankle more than this.
  const { guides } = planFor(Object.values(files), header, { person: person(178), limits: { ankle: 4 } }), squat = guides.find(g => g.lift === 'back-squat'), press = guides.find(g => g.lift === 'bench-press');
  assert.equal(guides.length, ids.length); assert.equal(squat.body, 'scanned'); assert.deepEqual([squat.facts, squat.path, squat.ways], [[], [], []]); assert.equal(squat.fitted.exercise, files['back-squat']); assert.ok(squat.fitted.failed && squat.note);
  assert.equal(press.body, 'theirs'); assert.ok(press.facts.length && !press.note);
});

test('a saved scan gives the leg, as sure as the scan is, and no more', () => {
  const usual = usualFor('hipToAnkle', 180, 'men'), scan = { heightCm: 180, hipToAnkle: { cm: usual + 3, errorCm: 1.1 }, armSpan: { cm: 200, errorCm: 5 } }, read = buildOf(personFrom(scan, 'men')).parts;
  assert.ok(read.thigh.cm - read.thigh.usual > 0.8 && read.shin.cm - read.shin.usual > 0.8);
  const plain = buildOf({ heightCm: 180, group: 'men', readings: { hipToAnkle: { cm: usual + 3, error: 1.1 } } }).parts;
  assert.equal(read.thigh.cm, plain.thigh.cm); assert.ok(read.thigh.sd > plain.thigh.sd);
  assert.deepEqual(personFrom({ heightCm: 180 }).readings, {}); assert.ok(!('armSpan' in personFrom(scan).readings));
});

test('fitted exercises are files like any other', () => {
  for (const id of ids) { const p = parseExercise(run(id, bodies['tall, long thighs'], { ankle: 20 }).exercise); assert.ok(p.ok, `${id}: ${p.errors}`); }
  const file = structuredClone(files.deadlift); file.hands.stands = -0.1; assert.ok(!parseExercise(file).ok); file.hands.stands = 0.05; assert.ok(parseExercise(file).ok);
  // Plates that hang in the air or sink are caught.
  assert.ok(audit(was, file).findings.some(f => f.code === 'plates')); assert.ok(audit(bodies['small, short arms'], files.deadlift).findings.some(f => f.code === 'plates'));
});

test('fitting and explaining all twelve lifts keeps arm solves within budget', () => {
  // A shin reading below the usual range makes the guide try other stances, heels and ankle limits.
  const solver = part('solve'), solve = solver.solveArm;
  let calls = 0;
  solver.solveArm = (...args) => { calls += 1; return solve(...args); };
  try {
    const { guides } = planFor(Object.values(files), header, { person: { heightCm: 181, group: 'men' }, ...ankleFrom({ shin: 22 }) });
    assert.equal(guides.filter(g => g.body === 'theirs').length, 12);
    assert.ok(calls > 0 && calls < 11000, `${calls} arm solves`);
  } finally { solver.solveArm = solve; }
});
