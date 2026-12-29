// The rules of the learning set, and that every step can really be drawn: each move solves, stays on or above the floor,
// and keeps planted feet and hands where they are.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, statSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../../integration/tests/fixtures/transpile-cache.cjs');

const root = join(__dirname, '..'), modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file).exports;
  const mod = { exports: {} };
  modules.set(file, mod);
  const code = transpileCached(ts, file, readFileSync(file, 'utf8'), { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true });
  new Function('require', 'module', 'exports', code)(name => load(`${resolve(dirname(file), name)}.ts`), mod, mod.exports);
  return mod.exports;
}
const { comeBack, easierStep, goodDays, MOVEMENTS, MOVE_IDS, nextStep, readyByCount, WEEK } = load(join(root, 'data.ts'));
const { compileMove, MOVES } = load(join(root, 'person/poses.ts'));
const { createBody } = load(join(root, '../../shared/figure3d/body.ts'));
const { add, rotate, sub } = load(join(root, '../../shared/figure3d/math.ts'));
const { STRIDE } = load(join(root, '../../shared/figure3d/track.ts'));
const body = createBody(JSON.parse(readFileSync(join(root, '../../../../assets/figure/anatomy.json'), 'utf8')));

test('moving on needs two full practices in a row at this step, neither hard nor painful', () => {
  const good = ago => ({ ago, step: 1, done: 6, feel: 'right' });
  assert.equal(readyByCount('push', 1, [good(4), good(2)]), true);
  assert.equal(readyByCount('push', 1, [good(2)]), false);
  assert.equal(readyByCount('push', 1, [good(4), { ...good(2), done: 5 }]), false);
  assert.equal(readyByCount('push', 1, [good(4), { ...good(2), feel: 'hard' }]), false);
  assert.equal(readyByCount('push', 1, [good(4), { ...good(2), pain: true }]), false);
  assert.equal(readyByCount('push', 1, [good(4), { ...good(2), step: 0 }]), false);
});

test('a gap asks for less and never takes more than one step away', () => {
  assert.deepEqual([comeBack(2, 3).step, comeBack(2, 3).share], [2, 1]);
  assert.deepEqual([comeBack(2, 9).step, comeBack(2, 9).share], [2, 0.5]);
  assert.deepEqual([comeBack(2, 30).step, comeBack(0, 30).step], [1, 0]);
  assert.deepEqual([nextStep(4), easierStep(0)], [4, 0]);
});

test('practice days are never two in a row and prefer days with other muscles', () => {
  for (const move of MOVE_IDS) {
    const days = goodDays(move);
    assert.ok(days.length >= 2, move);
    days.slice(1).forEach((d, i) => assert.ok(d - days[i] > 1, `${move}: ${days}`));
    assert.ok(!(move === 'floor' || move === 'squat' ? WEEK[days[0]].legs : WEEK[days[0]].arms), move);
  }
});

test('every movement has a safe place, a check with a way out, and pictures for each step', () => {
  for (const id of MOVE_IDS) {
    const m = MOVEMENTS[id];
    assert.equal(m.steps.length, 5);
    assert.ok(m.place.length >= 3 && m.review.length > 20);
    assert.equal(m.check.answers[2][0], 'Not today');
    for (const pose of [m.real, m.check.pose, ...m.steps.map(s => s.pose)]) for (const end of [0, 1]) assert.ok(statSync(join(root, `assets/${pose}-${end}.webp`)).size > 12000, `${pose}-${end} is half drawn`);
  }
});

test('every move solves, stays above the floor and keeps planted contacts still', () => {
  const at = (track, row, name) => { const o = row * track.row + body.names.indexOf(name) * STRIDE + 4; return [track.data[o], track.data[o + 1], track.data[o + 2]]; };
  const drift = (track, name) => { const a = at(track, 0, name); let most = 0; for (let i = 1; i < track.samples; i += 1) { const b = at(track, i, name); most = Math.max(most, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } return most; };
  for (const [id, move] of Object.entries(MOVES)) {
    const track = compileMove(body, id, move);
    for (let i = 0; i < track.samples; i += 1) for (const name of ['tibL', 'tibR', 'handL', 'handR', 'head', 'pelvis']) assert.ok(at(track, i, name)[1] > 0.015, `${id}: ${name} goes into the floor`);
    if (!/^hang-(short|free)$/.test(id)) assert.ok(drift(track, 'toeL') < 0.05, `${id}: the front foot slides ${drift(track, 'toeL')}`);
    if (id.startsWith('push')) for (const hand of ['handL', 'handR']) assert.ok(drift(track, hand) < 0.03, `${id}: ${hand} slides ${drift(track, hand)}`);
    if (id === 'knee-seat') for (let i = 0; i < track.samples; i += 1) { const s = i / track.samples * track.seconds - move.wait[0]; if (s < 1.6) assert.ok(at(track, i, 'handR')[1] < 0.56, `${id}: the hand is ${at(track, i, 'handR')[1].toFixed(3)} m up at ${s.toFixed(1)} s, off the seat`); }
    // A wrist turns round a bar, so a grip is measured where the bar lies in the hand.
    const bar = move.props.find(p => p.kind === 'rod');
    if (bar && id !== 'hang-hold') for (let i = 0; i < track.samples; i += 1) for (const S of ['L', 'R']) {
      const o = i * track.row + body.names.indexOf(`hand${S}`) * STRIDE, r = [...track.data.slice(o, o + 4)], grip = add([...track.data.slice(o + 4, o + 7)], rotate(r, sub(body.arm[S].grip, body.arm[S].wrist)));
      const off = Math.hypot(grip[1] - bar.at[1], grip[2] - bar.at[2]);
      assert.ok(off < 0.025, `${id}: hand ${S} is ${off.toFixed(3)} m off the bar at ${(i / track.samples).toFixed(2)}`);
    }
  }
});
