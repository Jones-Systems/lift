import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {join, posix} from 'node:path';
import {root} from '../build.mjs';
import {MOVE, TIMES, PLACES, SORE, WEEKS, REST, initial, buildPlan, compare, minutesFor, reduce, run, understand, weeksOf, suggestions, lifted, clock} from '../public/hf-model.mjs';
import {screen, phone} from '../public/hf-screens.mjs';
import {SEQUENCES} from '../public/hf-sequences.mjs';
import {heroFeaturePages} from '../src/hero-features/index.mjs';

const act = (name, v) => ({act: name, v}), everyAsk = () => TIMES.flatMap(minutes => Object.keys(PLACES).flatMap(place => Object.keys(SORE).map(sore => ({minutes, place, sore}))));

test('every example plan adds up, uses known movements and never runs over the time asked for', () => {
  for (const ask of everyAsk()) {
    const plan = buildPlan(ask), label = JSON.stringify(ask);
    assert.equal(plan.sets, plan.items.reduce((n, x) => n + x.sets, 0), label);
    assert.equal(plan.minutes, minutesFor(plan.sets), label);
    assert.ok(plan.minutes <= ask.minutes && plan.items.length > 1, label);
    assert.ok(plan.items.every(x => MOVE[x.id] && x.sets > 0 && x.sets <= 4), label);
    if (ask.place === 'hotel') assert.ok(plan.items.every(x => x.lb === 0), label);
    if (ask.sore === 'knee') assert.ok(!plan.items.some(x => ['back-squat', 'reverse-lunge'].includes(x.id)), label);
    if (ask.sore === 'shoulder') assert.ok(!plan.items.some(x => ['bench-press', 'push-up', 'overhead-press'].includes(x.id)), label);
  }
});

test('a change is shown on the movement it touched and undo puts back exactly what was there', () => {
  const start = initial(), knee = reduce(start, act('sore', 'knee')), short = reduce(knee, act('minutes', 15));
  assert.equal(knee.change.rows['romanian-deadlift'], 'In for back squat');
  assert.deepEqual(knee.change.out, ['Back squat']);
  assert.ok(screen(knee).includes('In for back squat') && screen(knee).includes('data-act="undo"'));
  assert.equal(short.plan.minutes, 15);
  assert.deepEqual(reduce(short, act('undo')).plan, knee.plan);
  assert.deepEqual(run(short, [act('undo'), act('undo')]).plan, start.plan);
  assert.equal(run(short, [act('undo'), act('undo')]).past.length, 0);
  assert.equal(reduce(start, act('undo')), start);
  assert.equal(reduce(start, act('minutes', 35)).plan, start.plan);
  assert.deepEqual(compare(start.plan, start.plan), {rows: {}, out: []});
});

test('the rest clock reads like a clock', () => {
  assert.deepEqual([90, 89.75, 60, 59.75, 9.2, 0].map(clock), ['1:30', '1:30', '1:00', '1:00', '0:10', '0:00']);
});

test('a workout goes set by set, rests in between, and a logged set can be taken back', () => {
  let s = run(initial(), [act('start'), act('lb', 5), act('reps', -1), act('log')]);
  assert.equal(s.session.phase, 'rest');
  assert.deepEqual(s.session.logged.map(x => [x.id, x.set, x.reps, x.lb]), [['back-squat', 1, 9, 95]]);
  assert.equal(reduce(s, act('log')), s);
  const back = reduce(s, act('undo-log'));
  assert.deepEqual([back.session.phase, back.session.set, back.session.lb, back.session.logged.length], ['set', 1, 95, 0]);
  s = reduce(s, act('tick', 30)); assert.equal(s.session.left, REST - 30);
  s = reduce(s, act('more-rest', 15)); assert.equal(s.session.left, REST - 15);
  s = reduce(s, act('tick', 500)); assert.equal(s.session.left, 0);
  s = reduce(s, act('next')); assert.deepEqual([s.session.phase, s.session.set, s.session.lb], ['set', 2, 95]);
  let whole = run(initial(), [act('start')]); while (whole.session.phase !== 'done') whole = run(whole, [act('log'), act('next')]);
  assert.equal(whole.session.logged.length, whole.plan.sets);
  const week = weeksOf(whole).at(-1);
  assert.equal(week.weight, WEEKS.at(-1).weight + whole.session.logged.reduce((n, x) => n + lifted(x), 0));
  assert.equal(week.workouts, WEEKS.at(-1).workouts + 1);
});

test('the coach changes the same plan, says why, and points to help when words sound serious', () => {
  for (const [text, id] of [['my left knee aches', 'knee'], ['I am travelling', 'hotel'], ['only 15 minutes', 'short'], ['put it back', 'undo'], ['why?', 'why'], ['I have chest pain', 'stop'], ['purple', 'unknown']]) assert.equal(understand(text), id, text);
  const s = run(initial({screen: 'coach'}), [act('ask', 'knee'), act('answer', 'knee')]);
  assert.equal(s.ask.sore, 'knee'); assert.equal(s.typing, false); assert.ok(screen(s).includes('data-act="undo-card"'));
  const undone = reduce(s, act('undo-card', 1)); assert.equal(undone.ask.sore, 'none'); assert.ok(screen(undone).includes('Undone.'));
  assert.equal(run(s, [act('answer', 'knee')]).chat.at(-1).text, 'Today is already set up that way.');
  for (const ask of everyAsk()) assert.equal(new Set(suggestions(initial({ask}))).size, suggestions(initial({ask})).length);
});

test('every demonstration taps only controls that are on the screen, and has three or four finished steps', () => {
  for (const seq of Object.values(SEQUENCES)) {
    let s = seq.start(), pictures = 0;
    for (const step of seq.steps) {
      if (step.tap) { const {act: name, v} = step.tap; assert.match(screen(s), new RegExp(`data-act="${name}"${v === undefined ? '' : ` data-v="${String(v).replace('.', '\\.')}"`}`), `${seq.id}: ${name} ${v}`); }
      for (const a of [step.tap, step.act, step.pass && act('tick', step.pass)].filter(Boolean)) { const next = reduce(s, a); assert.notEqual(next, s, `${seq.id}: ${a.act} did nothing`); s = next; }
      if (step.still) pictures += 1;
    }
    assert.ok(pictures >= 3 && pictures <= 4, `${seq.id} has ${pictures}`);
  }
});

test('what a visitor writes is shown as text, and still pictures stay out of the way of the keyboard', () => {
  const s = run(initial({screen: 'coach'}), [act('say', '<img src=x onerror=alert(1)>')]);
  assert.ok(!screen(s).includes('<img')); assert.ok(phone(s, {still: true}).includes('inert'));
});

test('the three pages use addresses that work from any folder, and stay readable without scripts', async () => {
  const pages = heroFeaturePages(), files = new Set(await readdir(join(root, 'public')));
  assert.deepEqual(pages.map(p => p.path), ['hero-one-phone', 'hero-one-day', 'hero-out-of-the-screen'].map(id => `variations/${id}/index.html`));
  for (const {path, html} of pages) {
    for (const [, address] of html.matchAll(/(?:href|src)="([^"]*)"/g)) {
      if (address.startsWith('#')) { assert.ok(html.includes(`id="${address.slice(1)}"`), `${path} ${address}`); continue; }
      assert.ok(!/^(\/|[a-z]+:)/.test(address), `${path} ${address}`);
      const target = posix.join(posix.dirname(path), address.split(/[?#]/)[0]);
      if (target.startsWith('assets/')) assert.ok(files.has(target.slice(7)), `${path} ${address}`);
    }
    assert.ok(/<h1[^>]*>[^<]+/.test(html) && html.includes('class="hf-phone') && !/<script(?![^>]*\bsrc=)/.test(html), path);
    assert.ok(html.includes('is in development') && html.includes('example'), path);
    assert.ok(!html.replace(/<[^>]*>/g, ' ').includes('!'), `${path} has an exclamation mark`);
  }
  for (const name of [...files].filter(x => /^hf-.*\.css$/.test(x))) for (const [, address] of (await readFile(join(root, 'public', name), 'utf8')).matchAll(/url\("?((?!data:)[^")]+)"?\)/g)) assert.ok(files.has(address), `${name} ${address}`);
});
