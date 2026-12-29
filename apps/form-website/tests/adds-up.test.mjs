import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {MINUTES, MONTH_WEEKS, OFTEN, WEEKS, createStore, dateOf, hoursText, planText, sums, total, yearDays} from '../public/adds-up-model.mjs';
import {EXAMPLE, firstMonth, lifted, missedWeeks, slabs, stackSvg, stackTotal, stacksFor, words} from '../public/adds-up-stack-model.mjs';
import {addsUpPages} from '../src/adds-up/pages.mjs';
import {root} from '../build.mjs';

test('two 30-minute sessions a week come to 104 sessions and 52 hours in a year', () => {
  const plan = {often: 2, minutes: 30};
  assert.deepEqual(total(plan), {weeks: 52, missed: 0, kept: 52, sessions: 104, minutes: 3120});
  assert.equal(hoursText(3120), '52 hours');
  assert.equal(planText(plan), 'Two 30-minute sessions a week');
  assert.deepEqual(sums(plan), {week: '2 × 30 minutes = 1 hour a week', sessions: '2 × 52 weeks = 104 sessions', year: '104 × 30 minutes = 52 hours'});
  assert.equal(hoursText(total({...plan, weeks: 4}).minutes), '4 hours');
  assert.equal(MONTH_WEEKS.reduce((sum, weeks) => sum + weeks, 0), WEEKS);
});

test('the day-by-day year always ends on the same total as the simple sum', () => {
  for (const often of OFTEN) for (const minutes of MINUTES) for (const away of [[], [10, 31], [0, 51]]) {
    const days = yearDays({often, minutes, away}), expected = total({often, minutes, missed: away.length});
    assert.equal(days.length, 365);
    assert.equal(days.at(-1).sessions, expected.sessions, `${often} ${minutes}`);
    assert.equal(days.at(-1).running, expected.minutes, `${often} ${minutes}`);
  }
  assert.equal(dateOf(0).text, 'January 1');
  assert.equal(dateOf(364).text, 'December 31');
});

test('the stacks hold exactly the sessions in the sum, for every plan and any missed weeks', () => {
  for (const often of OFTEN) for (const minutes of MINUTES) for (const missed of [0, 1, 2, 3, 4, 5, 9, 13, 16]) {
    const state = {...EXAMPLE, often, minutes, missed}, expected = total({often, minutes, missed}), say = words(state);
    assert.equal(new Set(missedWeeks(missed).filter(week => week >= 4 && week < 52)).size, missed);
    assert.equal(stackTotal(state, 'year').sessions, expected.sessions);
    assert.ok(slabs(state, 'year').slice(stacksFor(state)).every(amount => amount === 0));
    assert.ok(Math.max(...slabs(state, 'year')) <= 182, 'more slabs than one stack can draw');
    const standing = slabs(state, 'year').slice(0, stacksFor(state));
    if (!missed) assert.ok(Math.max(...standing) - Math.min(...standing) <= 1, `${often} ${minutes}: the stacks of a full year are not level`);
    if (missed) { const fuller = slabs({...state, missed: missed - 1}, 'year'); assert.ok(slabs(state, 'year').every((amount, i) => amount <= fuller[i]), 'a missed week added to a stack'); }
    assert.equal(slabs(state, 'month')[0], firstMonth(state));
    assert.equal((stackSvg(state, 'year').match(/<rect /g) ?? []).length, expected.sessions);
    assert.ok(say.sum.endsWith(`${hoursText(expected.minutes)}.`) && say.plan.includes(hoursText(expected.minutes)));
  }
  assert.deepEqual(['one', 'week', 'month', 'half', 'year'].map(period => stackTotal(EXAMPLE, period).sessions), [1, 2, 8, 52, 104]);
  assert.deepEqual(slabs(EXAMPLE, 'half'), [26, 26, 0, 0]);
  assert.deepEqual(lifted(EXAMPLE), {sessions: 104, each: 10, sets: 1040, lifts: 10400, pounds: 104000});
  assert.equal(words({...EXAMPLE, missed: 4}).year, '48 hours');
  assert.equal(words({...EXAMPLE, missed: 8}).plan, 'Two 30-minute sessions a week, with 8 weeks missed, come to 44 hours in a year.');
});

test('each change can be undone one step at a time', () => {
  const store = createStore({often: 2, minutes: 30, away: [31]});
  assert.equal(store.set({often: 2}), false);
  store.set({often: 3}); store.set({away: []});
  assert.deepEqual(store.undoFields, ['away']);
  assert.equal(store.undo(), true);
  assert.deepEqual(store.state, {often: 3, minutes: 30, away: [31]});
  store.undo();
  assert.deepEqual(store.state, {often: 2, minutes: 30, away: [31]});
  assert.equal(store.canUndo, false);
  assert.equal(store.undo(), false);
});

test('all three pages work from a subfolder, say their example without scripts and keep nothing', async () => {
  const pages = addsUpPages();
  assert.deepEqual(pages.map(page => page.path), ['stack', 'year', 'day'].map(id => `variations/adds-up-${id}/index.html`));
  for (const {path, html} of pages) {
    assert.ok(!/(?:href|src)="\//.test(html), `${path} has an address that only works at the root`);
    assert.ok(!/<script(?![^>]*\bsrc=)/i.test(html), path);
    assert.ok(!/<form|type="password"|type="file"/i.test(html), path);
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.ok(/\d+ hours/.test(text), `${path} shows no total without scripts`);
    assert.ok(!/!/.test(text.replace(/<!doctype html>/i, '')), `${path} has an exclamation mark`);
    assert.ok(/not saved or sent/.test(text), path);
    const id = path.match(/adds-up-(\w+)/)[1], script = await readFile(join(root, `public/adds-up-${id}.mjs`), 'utf8');
    assert.ok(!/localStorage|sessionStorage|document\.cookie|fetch\(|sendBeacon|XMLHttpRequest/.test(script), path);
  }
});
