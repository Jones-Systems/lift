import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {ANSWERS, CONTENT, ORDERS, PROMISE, SECTIONS, answerIds} from '../public/welcome/content.mjs';
import {NORMAL, arrange, changed, fresh, moveDay, revive, see, sessionAt, shape, weekOf} from '../public/welcome/model.mjs';
import {parts, sectionBody, startState} from '../public/welcome/views.mjs';
import {welcomeAssets, welcomePages} from '../src/variations/welcome.mjs';
import {root} from '../build.mjs';

const shaping = answerIds.filter(id => id !== 'looking');

test('a section that was seen keeps its words and its place, whatever is answered afterwards', () => {
  for (const first of answerIds) for (const second of answerIds) for (let count = 0; count <= SECTIONS.length; count++) {
    const read = see(fresh(SECTIONS), SECTIONS.slice(0, count));
    const once = shape(read, first, ORDERS);
    const further = see(once, [once.order[count]].filter(Boolean));
    const twice = shape(further, second, ORDERS);
    const off = shape(twice, null, ORDERS);
    for (const after of [twice, off]) for (const id of further.seen) {
      assert.equal(after.shown[id], further.shown[id], `${first} ${second} ${count} ${id}`);
      assert.equal(after.order.indexOf(id), further.order.indexOf(id), `${first} ${second} ${count} ${id}`);
    }
    for (const id of SECTIONS.filter(id => !further.seen.includes(id))) {
      assert.equal(twice.shown[id], second);
      assert.equal(off.shown[id], NORMAL);
    }
    assert.deepEqual([...twice.order].sort(), [...SECTIONS].sort());
  }
});

test('sections that were jumped over change their words but not their place', () => {
  const jumped = see(fresh(SECTIONS), ['day', 'record']);
  const after = shape(jumped, 'joint', ORDERS, {above: ['app', 'coach', 'week']});
  assert.deepEqual(after.order.slice(0, 5), ['day', 'app', 'coach', 'week', 'record']);
  assert.equal(after.shown.app, 'joint');
  assert.equal(after.shown.day, NORMAL);
  assert.deepEqual(changed(jumped, after), ['app', 'coach', 'week', 'care', 'end']);
});

test('when everything was seen, an answer changes nothing, and undo is the previous answer again', () => {
  const all = see(fresh(SECTIONS), SECTIONS);
  assert.deepEqual(changed(all, shape(all, 'strong', ORDERS)), []);
  const some = see(fresh(SECTIONS), ['day']);
  const back = shape(shape(some, 'years', ORDERS), some.answer, ORDERS);
  assert.deepEqual(back, some);
  assert.equal(see(some, ['day', 'unknown']), some);
});

test('arranging fills only the open places', () => {
  assert.deepEqual(arrange(['a', 'b', 'c', 'd'], ['b'], ['d', 'c', 'a']), ['d', 'b', 'c', 'a']);
  assert.deepEqual(arrange(['a', 'b', 'c'], ['a', 'b', 'c'], ['c', 'b', 'a']), ['a', 'b', 'c']);
  for (const order of Object.values(ORDERS)) {
    assert.deepEqual([...order].sort(), [...SECTIONS].sort());
    assert.equal(order.at(-1), 'end');
  }
});

test('a saved visit comes back unchanged, and anything unexpected starts fresh', () => {
  const state = shape(see(fresh(SECTIONS), ['day', 'app']), 'back', ORDERS);
  const saved = JSON.parse(JSON.stringify({v: 1, ...state, asked: 'yes', at: {id: 'app', top: 12}}));
  const revived = revive(saved, SECTIONS, answerIds);
  for (const key of ['answer', 'order', 'shown', 'seen']) assert.deepEqual(revived[key], state[key]);
  for (const bad of [null, 'text', {}, {...saved, v: 2}, {...saved, answer: 'other'}, {...saved, order: ['day']}, {...saved, seen: ['other']}, {...saved, shown: {...saved.shown, day: '<b>'}}, {...saved, asked: 'maybe'}]) assert.equal(revive(bad, SECTIONS, answerIds), null);
});

test('every answer has its own words, app screen, example and order', () => {
  assert.ok(ANSWERS.length >= 4 && ANSWERS.length <= 6);
  for (const topic of SECTIONS) {
    const titles = [NORMAL, ...shaping].map(id => CONTENT[topic][id].title);
    assert.equal(new Set(titles).size, titles.length, topic);
    assert.equal(CONTENT[topic].looking, CONTENT[topic].normal);
  }
  assert.equal(new Set(shaping.map(id => ORDERS[id].join())).size, shaping.length);
  assert.deepEqual(ORDERS.looking, ORDERS.normal);
  for (const id of answerIds) assert.ok(PROMISE[id]);
});

test('each example session lasts exactly as long as it says, and the app shows a movement from it', () => {
  for (const id of [NORMAL, ...shaping]) {
    const session = CONTENT.day[id], app = CONTENT.app[id];
    for (const minutes of [20, 35, 45]) assert.equal(sessionAt(session, minutes).total, minutes, `${id} ${minutes}`);
    const usual = session.moves.filter(move => move[2][1]), at = usual.findIndex(([name]) => name === app.move);
    assert.equal(app.step, `${at + 1} of ${usual.length}`, id);
    assert.match(usual[at][1], new RegExp(`^${['', 'One', 'Two', 'Three', 'Four'][app.sets]} sets? of ${app.reps}\\b`), id);
    for (const minutes of [20, 45]) assert.ok(session.why[minutes].length > 20);
  }
  assert.match(parts.sessionRows(CONTENT.day.normal, 20), /Two sets of 8/);
});

test('moving a day takes the next free one, and a full week stays put', () => {
  const week = weekOf(CONTENT.week.normal, 3);
  const moved = moveDay(week, 0);
  assert.equal(moved.to, 1);
  assert.deepEqual(moved.days.filter(Boolean).sort(), week.filter(Boolean).sort());
  assert.equal(moveDay(week, 1), null);
  assert.equal(moveDay(Array(7).fill('Session'), 2), null);
  assert.equal(moveDay([null, null, null, null, null, null, 'Session'], 6).to, 5);
  for (const id of [NORMAL, ...shaping]) assert.equal(startState.week(id).days.filter(Boolean).length, CONTENT.week[id].count);
});

test('the words never diagnose, push or ask for age or weight', () => {
  const words = JSON.stringify([ANSWERS, PROMISE, CONTENT]) + welcomePages().map(page => page.html.replace(/<!doctype html>/i, '')).join('');
  const text = words.replace(/<[^>]*>/g, ' ');
  assert.ok(!text.includes('!'), 'no exclamation marks');
  assert.ok(!/\b(your age|how old|your weight|body weight goal|you have arthritis|hurry|last chance|don.t miss|guarantee)/i.test(text));
  assert.ok(!/\bForm\b/.test(text), 'the name is written in lowercase');
});

test('the three pages are complete without a script, work from a subfolder and collect nothing', async () => {
  const pages = welcomePages();
  assert.deepEqual(pages.map(page => page.path), ['takeover', 'section', 'coach'].map(id => `variations/welcome-${id}/index.html`));
  for (const {path, html} of pages) {
    for (const topic of SECTIONS) assert.ok(html.includes(sectionBody(topic)), `${path} ${topic}`);
    for (const [, target] of html.matchAll(/(?:href|src)="([^"]*)"/g)) assert.ok(/^(#[a-z]+|\.\.\/\.\.\/[\w./-]+)$/.test(target), `${path} ${target}`);
    for (const [, id] of html.matchAll(/href="#([a-z]+)"/g)) assert.ok(html.includes(`id="${id}"`), `${path} #${id}`);
    assert.ok(!/<(input|form|textarea|select|iframe|img)\b/i.test(html), path);
    assert.equal((html.match(/data-pick="/g) ?? []).length, path.includes('coach') ? 0 : ANSWERS.length);
    assert.ok(html.includes('role="switch" aria-checked="false"'), path);
  }
  assert.ok(pages[0].html.includes('no address is collected or sent'));
  assert.equal(pages.filter(page => page.html.includes('data-letter')).length, 1);
  const files = (await readdir(join(root, 'public/welcome'))).sort();
  assert.deepEqual(files, [...welcomeAssets].sort());
  for (const name of files.filter(file => file.endsWith('.mjs'))) {
    const code = await readFile(join(root, 'public/welcome', name), 'utf8');
    assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|document\.cookie|localStorage|https?:/.test(code), name);
  }
});
