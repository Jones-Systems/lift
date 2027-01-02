// node --test design/form-figure-engine/match/match.test.mjs : is the score still worth trusting? Committed numbers only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXERCISES, LIMBS, readReference, references, score } from './lib.mjs';
import { SETTINGS, WRECKS, resettle, wreck } from './wreck.mjs';

const named = (part) => WRECKS.find(([name]) => name.startsWith(part));

test('every lift has several athletes, one of them held out, each with a source and an open licence', () => {
  assert.deepEqual(references(), Object.keys(EXERCISES).sort());
  for (const lift of references()) {
    const { athletes } = readReference(lift);
    assert.ok(athletes.filter((a) => !a.holdout).length >= 2 && athletes.some((a) => a.holdout), lift);
    for (const a of athletes) {
      assert.match(a.source, /^https:\/\/(www\.youtube\.com\/watch\?v=|commons\.wikimedia\.org\/wiki\/File:)/, a.id);
      assert.match(a.licence, /^CC BY/, a.id);
    }
  }
});

test('a good movement spoiled on purpose scores worse, and the limb that was moved gets the blame', () => {
  for (const [lift, part] of [['bench-press', 'elbows flared'], ['bench-press', 'hands 8 cm'], ['back-squat', 'trunk tipped 15° forward'], ['overhead-press', 'forearms leaning'], ['pull-up', 'elbows flared'], ['bent-over-row', 'elbows flared']]) {
    const [name, spoil, blame] = named(part), { rise, worse } = wreck(lift, spoil, { ideal: true });
    assert.ok(rise > 0.3, `${lift}, ${name}: rose by ${rise.toFixed(2)}`);
    assert.ok(blame.includes(worse[0][0]), `${lift}, ${name}: blamed ${worse[0][0]}`);
  }
});

test('elbows that go wrong only in mid-rep are caught, and at the right moment', () => {
  const [, spoil, blame] = named('elbows swung');
  for (const lift of ['bench-press', 'overhead-press', 'push-up']) {
    const { worse, phase } = wreck(lift, spoil, { ideal: true }), peak = phase.indexOf(Math.max(...phase));
    assert.ok(blame.includes(worse[0][0]), lift);
    assert.ok(peak >= 3 && peak <= 6 && phase[peak] > 3, `${lift}: worst in step ${peak}, by ${phase[peak].toFixed(1)}`);
  }
});

test('our own figure cannot gain by a narrow grip, half a rep, or standing still', () => {
  for (const setting of SETTINGS) {
    const { rise, worse } = resettle(setting);
    assert.ok(rise > 0.3 && setting[3].includes(worse[0][0]), `${setting[0]}, ${setting[1]}: ${rise.toFixed(2)}, ${worse[0][0]}`);
  }
});

test('the average athlete scores close to the spread, so a perfect figure could', () => {
  for (const lift of references()) {
    const r = score(EXERCISES[lift]);
    assert.ok(r.best < r.spread * 1.25, `${lift}: ${r.best.toFixed(1)} against ${r.spread.toFixed(1)}`);
    assert.ok(Object.keys(LIMBS).every((n) => r.limbs[n] == null || Number.isFinite(r.limbs[n])), lift);
    assert.equal(r.phase.length, 20);
    assert.ok(r.athletes.every((a) => a.others !== 0), `${lift}: an athlete with nothing to compare must not count as a perfect match`);
  }
});
