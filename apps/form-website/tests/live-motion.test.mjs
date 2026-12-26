import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { characterOf, characters, growth, spring, turns } from '../live/browser/motion/character.mjs';
import { arrive, check, drawChart, first, land, onSight, play, washes } from '../live/browser/motion/motion.mjs';
import { joint, pose, squat } from '../live/browser/motion/figure.mjs';
import { buildSvgBarChart } from '../live/browser/training/charts.mjs';
import { landing } from '../live/src/public-pages.mjs';

test('every web theme has its own complete character', async () => {
  const css = await readFile(new URL('../live/browser/styles/tokens.css', import.meta.url), 'utf8');
  const themes = new Set([...css.matchAll(/data-form-theme=["']?([a-z]+)/g)].map((m) => m[1]));
  for (const theme of [...themes, 'daylight']) {
    const c = characters[theme];
    assert.ok(c, theme);
    assert.ok(c.pace > 0 && c.step >= 0 && c.from.length === 2, theme);
    assert.ok(washes[c.wash] && growth[c.grow], theme);
  }
  assert.equal(new Set(Object.values(characters).map((c) => c.wash)).size, Object.keys(characters).length);
  assert.equal(characterOf({ closest: () => ({ dataset: { formTheme: 'my-own' } }) }), characters.daylight);
  assert.equal(characterOf(undefined), characters.daylight);
});

test('each mark takes one turn and nobody waits past the last', () => {
  for (const count of [0, 1, 2, 6, 8, 12, 13]) {
    for (const order of ['forward', 'scatter']) {
      assert.deepEqual([...turns(order, count)].sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i), `${order} ${count}`);
    }
    assert.ok(turns('centre', count).every((turn) => turn >= 0 && turn < Math.max(1, count)));
  }
  assert.deepEqual(turns('centre', 5), [2, 1, 0, 1, 2]);
});

test('every way a bar grows, and every theme change, ends on the finished page', () => {
  for (const stops of Object.values(growth)) assert.equal(stops.at(-1), 1);
  for (const ease of [spring(0.42, 13), spring(0.9, 8)]) assert.match(ease, /^linear\(0(?:, -?[\d.]+)+, 1\)$/);
  for (const [name, shape] of Object.entries(washes)) {
    const { ms, frames } = shape(40, 60, 390, 844);
    assert.ok(ms <= 700 && frames.length >= 2, name);
    assert.doesNotMatch(JSON.stringify(frames), /NaN|undefined|null/, name);
  }
});

test('an entrance plays once a day in each tab', () => {
  const kept = new Map(), store = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  assert.equal(first('chart:volume', store, 'Mon'), true);
  assert.equal(first('chart:volume', store, 'Mon'), false);
  assert.equal(first('chart:sets', store, 'Mon'), true);
  assert.equal(first('chart:volume', store, 'Tue'), true);
});

test('pages work where nothing can be animated', () => {
  const still = { closest: () => null, querySelectorAll: () => [] };
  assert.equal(play(still, [{ transform: 'none' }]), null);
  assert.deepEqual(land([still]), [null]);
  assert.deepEqual(arrive([still]), [null]);
  assert.ok(check(still).every((x) => x === null));
  assert.deepEqual(drawChart(still), []);
  assert.equal(onSight(still, () => assert.fail('nothing to draw without an observer')), undefined);
});

test('the figure bends at the joints and keeps its feet down', () => {
  const parts = {};
  const svg = { querySelector: (q) => (parts[q] ??= { set: {}, setAttribute(name, value) { this.set[name] = value; } }) };
  const drawn = (name) => squat().match(new RegExp(`data-part="${name}"[^>]*? d="([^"]+)"`))[1];
  const points = (d) => d.match(/-?[\d.]+/g).map(Number);
  pose(svg, 0);
  for (const name of ['left-thigh', 'left-shin', 'right-thigh', 'right-shin', 'arm', 'forearm'])
    points(parts[`[data-part="${name}"]`].set.d).forEach((n, i) => assert.ok(Math.abs(n - points(drawn(name))[i]) < 0.6, name));
  for (const rise of [0, 0.25, 0.5, 0.75, 1]) {
    pose(svg, rise, rise);
    for (const [name, foot] of [['left-shin', [135, 139]], ['right-shin', [204, 139]]])
      assert.deepEqual(points(parts[`[data-part="${name}"]`].set.d).slice(2), foot);
  }
  const knee = joint([0, 0], [0, 10], 6, 6, 1);
  assert.ok(Math.abs(Math.hypot(...knee) - 6) < 1e-9);
  assert.ok(joint([0, 0], [0, 40], 6, 6, 1).every(Number.isFinite));
});

test('charts say how each part is drawn, and only values that exist grow', () => {
  const points = [{ label: '2026-06-01', value: 120 }, { label: '2026-06-08', value: null }, { label: '2026-06-15', value: 90, partial: true }];
  const count = (html, mark) => html.split(mark).length - 1;
  const bars = buildSvgBarChart(points);
  assert.equal(count(bars, 'data-grow="y"'), 2);
  assert.equal(count(bars, 'data-ride'), 1);
  assert.equal(count(buildSvgBarChart(points, { kind: 'line' }), 'data-wipe'), 1);
  assert.equal(count(buildSvgBarChart([{ label: 'Back', value: 11 }], { kind: 'balance' }), 'data-grow="x"'), 1);
  assert.match(buildSvgBarChart([{ label: 'Done', value: 70 }], { kind: 'ring' }), /data-ring="70 100".*pathLength="100"/s);
});

test('the landing page is complete before any script runs', () => {
  const html = landing();
  assert.match(html, /\/assets\/styles\/motion\.css/);
  assert.equal(html.split('data-grow="y"').length - 1, 8);
  assert.match(html, /class="squat"[^>]*aria-hidden="true"/);
  assert.doesNotMatch(html, /opacity:\s*0|class="[^"]*\bhidden\b/);
});
