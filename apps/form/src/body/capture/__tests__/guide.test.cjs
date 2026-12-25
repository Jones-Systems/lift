const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');
const scan = require('../../__tests__/scanFixture.cjs');

const { GUIDE, createScanGuide, planShots, steady } = load('./guide');
const { parseObservation } = load('./observation');
const { MAX_ROUND_DIFFERENCE } = load('./limits');
const { TARGET_DISTANCE_M, NEAR_DISTANCE_M, distanceM, phoneLevel } = load('./framing');
const { FIX, STEP, LEVEL } = load('./prompts');
const { RETAKE_GUIDANCE, SCAN_LIMITS } = load('../scan/bodyScan');

// A made-up person in front of a made-up camera, checked ten times a second. No real body, image or camera.
const NOSE_ANKLE = 0.7;
function person(view, { side = 0, scale = 1, arms = true, sway = 0, facing = view, torso, score } = {}) {
  // With this lens the person is about 3 m away.
  const value = scan.observation(facing, { torso, score, capture: { intrinsics: { fx: 2250, fy: 2250, cx: 600, cy: 800 } } });
  for (const [name, joint] of Object.entries(value.joints)) {
    joint.x = 0.5 + (joint.x - 0.5) * scale + side + sway;
    joint.y = 0.55 + (joint.y - 0.55) * scale;
    if (!arms && /Elbow|Wrist/.test(name)) { joint.x = 0.5 + (name.startsWith('left') ? 0.14 : -0.14); joint.y = /Elbow/.test(name) ? 0.42 : 0.52; }
  }
  if (view === 'side') for (const name of ['leftElbow', 'rightElbow', 'leftWrist', 'rightWrist']) delete value.joints[name];
  return parseObservation(value, view);
}
const nobody = view => parseObservation({ stand: 1, personCount: 0, poseCount: 0, capture: scan.capture() }, view);

/** Runs the guide against `act(state)`, which returns what the camera sees at that moment, or null for no reading. */
function run(guide, act, { mode = 'auto', until = 120_000, burst = 10, capture = () => true } = {}) {
  const log = [], captures = [], started = 0;
  let at = started, sequence = 0, held = 0, pending = null;
  const apply = effects => {
    for (const effect of effects) {
      log.push({ at, ...effect });
      if (effect.type === 'capture') { captures.push({ ...effect.shot, at }); held = burst; pending = effect.shot; }
    }
  };
  if (mode) apply(guide.handle({ type: 'start', mode, at }));
  while (at < until && guide.view().phase !== 'done') {
    at += 100;
    const { shot } = guide.view();
    const observation = act({ at, ...guide.view(), said: log.filter(e => e.type === 'say').at(-1), captures });
    if (observation) {
      const isHeld = pending !== null && held > 0;
      if (isHeld) held -= 1;
      apply(guide.handle({ type: 'reading', at, reading: { view: shot.view, sequence: ++sequence, held: isHeld, observation } }));
    } else if (pending) held -= 1;
    if (pending && held <= 0) { const ok = capture(pending, captures.length); pending = null; apply(guide.handle({ type: 'captured', ok, at })); }
    apply(guide.handle({ type: 'tick', at }));
  }
  return { at, log, captures, spoken: log.filter(e => e.type === 'say').map(e => e.text), shots: captures.map(c => `${c.view}${c.stand}`) };
}
/** Follows each instruction after a short delay. */
const obedient = ({ phase, shot, at, said }) => {
  if (at - (said?.at ?? 0) < 1500 && phase !== 'counting' && phase !== 'capturing') {
    return phase === 'clearing' ? person(shot.view) : nobody(shot.view);
  }
  return phase === 'clearing' ? nobody(shot.view) : person(shot.view);
};

test('one start gives two rounds of both views without another touch, in under a minute', () => {
  const guide = createScanGuide({ views: ['front', 'side'] });
  assert.deepEqual([guide.view().phase, guide.view().step, guide.view().steps], ['ready', 1, 4]);
  const result = run(guide, obedient);
  assert.deepEqual(result.shots, ['front1', 'side1', 'front2', 'side2']);
  assert.ok(result.at < 60_000, `took ${result.at} ms`);
  const signals = result.log.filter(e => e.type === 'signal').map(e => e.kind);
  assert.deepEqual(signals, [...Array(4).fill(['count', 'count', 'count', 'taken']).flat(), 'done']);
  // The countdown is aloud, in order, and directly before each burst.
  for (const { at } of result.captures) {
    const counted = result.log.filter(e => e.type === 'say' && e.at < at && e.at >= at - 3100).map(e => e.text);
    assert.deepEqual(counted, ['3', '2', '1']);
  }
  for (const line of [STEP.turn, STEP.step_away, STEP.front_back, STEP.side_again, STEP.done]) assert.ok(result.spoken.includes(line.say), line.show);
  assert.equal(result.log.at(-1).type, 'done');
  assert.deepEqual(guide.handle({ type: 'shutter', at: result.at + 1 }), []);
});

test('nothing is taken before start, and a failing pose never counts down', () => {
  const guide = createScanGuide({ views: ['front', 'side'] });
  assert.deepEqual(run(guide, ({ shot }) => person(shot.view), { mode: null, until: 5000 }).log, []);
  for (const pose of [{ arms: false }, { scale: 0.5 }, { side: 0.3 }, { arms: false, score: 0.5 }]) {
    const wrong = run(createScanGuide({ views: ['front', 'side'] }), () => person('front', pose), { until: 20_000 });
    assert.deepEqual([wrong.captures.length, wrong.spoken.some(text => /^\d$/.test(text))], [0, false], JSON.stringify(pose));
  }
});

test('someone still moving is asked to hold still, and moving during the countdown stops it', () => {
  const swaying = run(createScanGuide({ views: ['front'] }),
    ({ at }) => person('front', { sway: at % 400 < 200 ? 0.03 : -0.03 }), { until: 15_000 });
  assert.equal(swaying.captures.length, 0);
  assert.ok(swaying.spoken.includes(STEP.hold_still.say));

  let dropped = false;
  const interrupted = run(createScanGuide({ views: ['front'] }), ({ phase, at, count }) => {
    if (phase === 'counting' && count === 2) dropped ||= at;
    return person('front', { arms: !(dropped && at - dropped < 2000) });
  }, { until: 30_000 });
  const first = interrupted.captures[0];
  assert.ok(first.at - dropped > 2000 + GUIDE.hold, 'a fresh hold and count follow');
  assert.ok(interrupted.spoken.includes(FIX.arms_position.say));
  // One weak check during the count is not movement.
  let blinked = 0;
  const blink = run(createScanGuide({ views: ['front'] }), ({ phase }) =>
    phase === 'counting' && blinked++ === 5 ? person('front', { arms: false }) : person('front'), { until: 20_000 });
  assert.equal(blink.spoken.filter(text => text === '3').length, 1);
});

test('a burst that moved is taken again before Form moves on', () => {
  let bursts = 0;
  const result = run(createScanGuide({ views: ['front', 'side'] }), state => {
    if (state.phase === 'capturing' && state.captures.length === 1) { bursts += 1; return person('front', { side: bursts * 0.03 }); }
    return obedient(state);
  });
  assert.deepEqual(result.shots, ['front1', 'front1', 'side1', 'front2', 'side2']);
  assert.ok(result.spoken.includes(STEP.moved.say));
  // A burst the camera could not fill is retried the same way.
  const failed = run(createScanGuide({ views: ['front'] }), obedient, { capture: (_, n) => n !== 1 });
  assert.deepEqual(failed.shots, ['front1', 'front1', 'front2']);
});

test('one instruction at a time: it must last, never cuts off the last one, and repeats slowly', () => {
  const result = run(createScanGuide({ views: ['front'] }), ({ at }) => person('front', at % 1000 < 500 ? { arms: false } : { scale: 0.5 }), { until: 30_000 });
  const lines = result.log.filter(e => e.type === 'say');
  for (let i = 1; i < lines.length; i += 1) {
    assert.ok(lines[i].at - lines[i - 1].at >= 60 * lines[i - 1].text.length, `${lines[i - 1].text} was cut off`);
  }
  const repeated = run(createScanGuide({ views: ['front'] }), () => person('front', { arms: false }), { until: 30_000 })
    .log.filter(e => e.type === 'say' && e.text === FIX.arms_position.say);
  assert.ok(repeated.length >= 2);
  for (let i = 1; i < repeated.length; i += 1) assert.ok(repeated[i].at - repeated[i - 1].at >= GUIDE.repeatAfter);
});

test('the screen moves on to a new problem while the voice is still finishing the last one', () => {
  // Arms down, then too far away as soon as Form starts talking about the arms.
  let changed = null, shownAt = null;
  const result = run(createScanGuide({ views: ['front'] }), ({ said, at, prompt }) => {
    if (said?.text === FIX.arms_position.say) changed ??= at;
    if (prompt === FIX.too_far) shownAt ??= at;
    return person('front', changed ? { scale: 0.5 } : { arms: false });
  }, { until: 20_000 });
  const lines = result.log.filter(e => e.type === 'say'), arms = lines.findIndex(e => e.text === FIX.arms_position.say);
  const [first, next] = lines.slice(arms);
  assert.equal(next.text, FIX.too_far.say);
  assert.ok(next.at - first.at >= 60 * first.text.length, 'the voice finishes first');
  assert.ok(shownAt < next.at - 1000, `shown at ${shownAt}, spoken at ${next.at}`);
});

test('a stalled camera says so instead of guessing, and trouble offers the timer', () => {
  const guide = createScanGuide({ views: ['front', 'side'] });
  const stalled = run(guide, ({ at }) => at < 3000 ? person('front', { arms: false }) : null, { until: 12_000 });
  assert.ok(stalled.spoken.includes(STEP.camera_wait.say));
  assert.equal(stalled.captures.length, 0);
  const stuck = createScanGuide({ views: ['front', 'side'] });
  assert.ok(run(stuck, () => person('front', { arms: false }), { until: GUIDE.troubleAfter + 6000 }).spoken.includes(STEP.trouble.say));
  assert.equal(stuck.view().trouble, true);
});

test('the timer needs no position checks, still takes two rounds and counts the last three seconds', () => {
  const front = run(createScanGuide({ views: ['front'] }), () => null, { mode: 'timer' });
  assert.deepEqual(front.shots, ['front1', 'front2']);
  assert.deepEqual(front.spoken.filter(text => !/^\d$/.test(text)), [STEP.timer_front.say, STEP.timer_again.say, STEP.done.say]);
  assert.ok(front.captures[1].at - front.captures[0].at >= GUIDE.timerAgain);
  const result = run(createScanGuide({ views: ['front', 'side'] }), () => null, { mode: 'timer' });
  assert.deepEqual(result.shots, ['front1', 'side1', 'front2', 'side2']);
  assert.ok(result.captures[0].at >= GUIDE.timerFirst && result.captures[0].at <= GUIDE.timerFirst + 200);
  assert.deepEqual(result.spoken.filter(text => /^\d$/.test(text)), Array(4).fill(['3', '2', '1']).flat());
});

test('the timer can take over partway: it starts from the photo that is due and keeps what was taken', () => {
  const guide = createScanGuide({ views: ['front'] });
  run(guide, state => state.phase === 'clearing' ? person('front') : obedient(state), { until: 20_000 });
  assert.deepEqual([guide.view().phase, guide.view().step], ['clearing', 2]);
  const taken = run(guide, () => null, { mode: 'timer', until: 40_000 });
  assert.deepEqual(taken.shots, ['front2']);
  assert.equal(taken.spoken[0], STEP.timer_again.say);
  assert.ok(taken.captures[0].at >= GUIDE.timerFirst, 'there is time to walk back');
  assert.equal(taken.log.at(-1).type, 'done');

  // Taking over during a burst keeps that burst, although no checks can confirm it any more.
  const during = createScanGuide({ views: ['front'] });
  during.handle({ type: 'shutter', at: 0 });
  assert.deepEqual(during.handle({ type: 'start', mode: 'timer', at: 10 }), []);
  during.handle({ type: 'captured', ok: true, at: 900 });
  during.handle({ type: 'tick', at: 900 + GUIDE.burstSettle });
  assert.deepEqual([during.view().phase, during.view().step, during.view().prompt], ['guiding', 2, STEP.timer_again]);
});

test('the manual shutter works at any time and is never judged', () => {
  const guide = createScanGuide({ views: ['front', 'side'] });
  const first = guide.handle({ type: 'shutter', at: 10 });
  assert.deepEqual(first, [{ type: 'capture', shot: { view: 'front', stand: 1 } }]);
  assert.deepEqual(guide.handle({ type: 'shutter', at: 20 }), [], 'one burst at a time');
  guide.handle({ type: 'captured', ok: true, at: 900 });
  guide.handle({ type: 'tick', at: 900 + GUIDE.burstSettle });
  assert.deepEqual([guide.view().phase, guide.view().shot.view], ['guiding', 'side']);
});

test('the first round is enough: finishing early or running out of time keeps it', () => {
  const early = createScanGuide({ views: ['front', 'side'] });
  assert.deepEqual(early.handle({ type: 'finish', at: 0 }), []);
  run(early, state => state.phase === 'clearing' ? null : obedient(state), { until: 25_000 });
  assert.equal(early.view().canFinish, true);
  assert.equal(early.handle({ type: 'finish', at: 25_100 }).at(-1).type, 'done');
  // The person never steps away for the second round.
  const late = run(createScanGuide({ views: ['front', 'side'] }), state => person(state.shot.view));
  assert.deepEqual(late.shots, ['front1', 'side1']);
  assert.equal(late.log.at(-1).type, 'done');
  assert.ok(late.at - late.captures[1].at < GUIDE.optionalFor + 3000);
});

test('a third round is off until the accuracy bench sets a limit, and then follows that one number', () => {
  const rounds = (second, limit) => run(createScanGuide({ views: ['front', 'side'], maxRoundDifference: limit }), state => {
    const seen = obedient(state);
    return seen.personCount && state.phase !== 'clearing' && state.shot.stand === 2 ? person(state.shot.view, { torso: 0.225 * second }) : seen;
  }, { until: 180_000 }).shots.length;
  assert.equal(MAX_ROUND_DIFFERENCE, null);
  assert.equal(rounds(1.2), 4);
  assert.equal(rounds(1.04, 0.06), 4);
  assert.equal(rounds(1.08, 0.06), 6);
});

test('low landmark scores suggest more light once and never stop the scan', () => {
  // Real people's weakest landmarks score about 0.43 to 0.78. Only a score the estimator would refuse earns the advice.
  for (const score of [SCAN_LIMITS.minScore - 0.05, 0.43, 0.6, 0.78]) {
    const result = run(createScanGuide({ views: ['front', 'side'] }), state => {
      const seen = obedient(state);
      return seen.personCount && state.phase !== 'clearing' ? person(state.shot.view, { score }) : seen;
    });
    assert.deepEqual(result.shots, ['front1', 'side1', 'front2', 'side2'], `score ${score}`);
    assert.equal(result.spoken.filter(text => text === FIX.low_confidence.say).length, score < SCAN_LIMITS.minScore ? 1 : 0);
  }
  const clear = run(createScanGuide({ views: ['front', 'side'] }), obedient);
  assert.equal(clear.spoken.includes(FIX.low_confidence.say), false);
});

test('a front-only scan never mentions the side', () => {
  const guide = createScanGuide({ views: ['front'] });
  assert.equal(guide.view().steps, 2);
  const result = run(guide, obedient);
  assert.deepEqual(result.shots, ['front1', 'front2']);
  assert.equal(result.spoken.some(text => /sideways/i.test(text)), false, result.spoken.join(' / '));
  assert.equal(guide.view().canFinish, true);
});

test('retaking one view guides only that view', () => {
  const guide = createScanGuide({ views: ['side'] });
  assert.equal(guide.view().prompt, STEP.side_start);
  assert.deepEqual(run(guide, obedient).shots, ['side1', 'side2']);
  assert.deepEqual(planShots(['front', 'side'], 2).map(s => s.view + s.stand), ['front1', 'side1', 'front2', 'side2']);
});

test('someone too near is asked once for more room, and the scan then carries on', () => {
  // The same pose fills the frame from nearer when the lens is wider.
  const near = view => { const o = person(view); return { ...o, capture: { ...o.capture, intrinsics: { fx: 1400, fy: 1400, cx: 600, cy: 800 } } }; };
  assert.ok(distanceM(near('front'), null) < NEAR_DISTANCE_M);
  const result = run(createScanGuide({ views: ['front', 'side'] }), state => state.phase === 'clearing' ? nobody(state.shot.view) : near(state.shot.view));
  assert.equal(result.spoken.filter(text => text === STEP.more_room.say).length, 1);
  assert.equal(result.shots.length, 4);
});

test('distance comes from the lens and height, and is unknown without them', () => {
  const observation = person('front');
  const spanPx = NOSE_ANKLE * 1600;
  const at3m = { ...observation, capture: { ...observation.capture, intrinsics: { fx: 1, fy: 3 * spanPx / (0.88 * 1.8), cx: 600, cy: 800 } } };
  assert.ok(Math.abs(distanceM(at3m, 180) - TARGET_DISTANCE_M) < 1e-9);
  assert.equal(distanceM({ ...observation, capture: scan.capture() }, 180), null);
  assert.equal(distanceM(nobody('front'), 180), null);
});

test('leveling advice uses the estimator’s own limit and names one direction', () => {
  const at = (pitchDeg, rollDeg) => phoneLevel({ motion: 'measured', pitchDeg, rollDeg });
  const limit = SCAN_LIMITS.maxCameraTiltDeg;
  assert.equal(at(limit, -limit), 'level');
  assert.deepEqual([at(-limit - 1, 0), at(limit + 1, 0), at(0, limit + 1), at(0, -limit - 1)], ['top_toward_you', 'top_away', 'turn_left', 'turn_right']);
  assert.equal(phoneLevel({ motion: 'unavailable', pitchDeg: null, rollDeg: null }), 'unknown');
  assert.ok(Object.values(LEVEL).every(text => text.endsWith('.')));
});

test('live guidance covers exactly the estimator’s reasons, briefly enough to read and hear at a distance', () => {
  assert.deepEqual(Object.keys(FIX).sort(), Object.keys(RETAKE_GUIDANCE).sort());
  for (const { show, say } of [...Object.values(FIX), ...Object.values(STEP)]) {
    assert.ok(show.length <= 24, show);
    assert.ok(say.length <= 200, say);
  }
});

test('steadiness allows more sway at the hands than at the body', () => {
  const sample = (name, x) => ({ span: 1000, points: new Map([['nose', { x: 0, y: 0 }], [name, { x, y: 0 }]]) });
  const move = (name, share) => steady([sample(name, 0), sample(name, share * 1000)]);
  assert.deepEqual([move('leftHip', GUIDE.bodySway - 0.001), move('leftHip', GUIDE.bodySway + 0.001)], [true, false]);
  assert.deepEqual([move('leftWrist', GUIDE.armSway - 0.001), move('leftWrist', GUIDE.armSway + 0.001)], [true, false]);
});
