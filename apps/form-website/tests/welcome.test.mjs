import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {ANSWERS, CONTENT, FIGURES, NOTES, OPENING_TALK, ORDERS, PAGES, PARTS, PROMISE, SECTIONS, answerIds, answerOf} from '../public/welcome/content.mjs';
import {NORMAL, arrange, beside, changed, fresh, moveDay, nextFree, oneFewer, planned, revive, screenOf, see, sessionAt, shape, weekOf} from '../public/welcome/model.mjs';
import {fitLine, nextList, parts, sectionBody, startState} from '../public/welcome/views.mjs';
import {reviveExample} from '../public/welcome/demos.mjs';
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

test('the line about the answer stays true when the answer changes later, and always offers a way back', () => {
  const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  for (const id of shaping) {
    const same = fitLine(id), later = fitLine(id, null, true), other = fitLine(id, id === 'joint' ? 'move' : 'joint', true);
    assert.ok(plain(same).startsWith(`From here on, this page is about ${answerOf(id).about}`), id);
    assert.ok(same.includes('data-ask') && same.includes('data-usual') && !same.includes('data-line-undo'), id);
    assert.match(plain(later), /^The parts after this one are the usual page again\./);
    assert.ok(later.includes('data-line-undo') && !later.includes('data-usual'), id);
    assert.match(plain(other), /^The parts after this one are now about /);
  }
  assert.ok(!fitLine('strong', null).includes('data-line-undo'), 'no Undo without anything to undo');
});

test('what comes next is listed by name, in the present order, with the present titles', () => {
  const titleOf = id => CONTENT[id].years.title, list = nextList(ORDERS.years, titleOf);
  assert.equal(list.length, 4);
  list.forEach((item, at) => { const id = ORDERS.years[at]; assert.ok(item.includes(`href="#${id}"`) && item.includes(PARTS[id]), id); });
  for (const topic of SECTIONS) assert.ok(NOTES[topic], topic);
});

test('every movement on the app screen has a picture, words for it and a credit', () => {
  for (const id of [NORMAL, ...shaping]) {
    const {figure} = CONTENT.app[id];
    assert.ok(FIGURES[figure], `${id} ${figure}`);
    assert.ok(welcomeAssets.includes(`figure-${figure}.webp`), figure);
    assert.ok(sectionBody('app', id).includes(`data-figure="${figure}"`), id);
  }
  for (const {html, path} of welcomePages()) assert.ok(html.includes('BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International'), path);
});

test('a session moves only to the free day that was chosen, and a full neighbor is named', () => {
  const week = weekOf(CONTENT.week.normal, 3);
  for (let from = 0; from < 7; from++) for (let to = 0; to < 7; to++) {
    const moved = moveDay(week, from, to);
    if (!week[from] || week[to]) { assert.equal(moved, null, `${from} ${to}`); continue; }
    assert.equal(moved.days[to], week[from]);
    assert.equal(moved.days[from], null);
    week.forEach((session, day) => { if (day !== from && day !== to) assert.equal(moved.days[day], session); });
  }
  assert.equal(moveDay(week, 0, 9), null);
  assert.equal(beside(moveDay(week, 0, 1).days, 1), 2);
  assert.equal(beside(week, 0), null);
  const picked = parts.weekRow(week, {picked: 0}), moved = parts.weekRow(moveDay(week, 0, 1).days, {moved: {from: 0, to: 1}});
  assert.equal((picked.match(/data-do="to"/g) ?? []).length, 4, 'every free day is offered');
  assert.equal((picked.match(/data-do="stay"/g) ?? []).length, 1);
  assert.ok(moved.includes('from Monday') && moved.includes('data-do="undo"'), 'the new day says where it came from');
  for (const id of [NORMAL, ...shaping]) assert.equal(startState.week(id).days.filter(Boolean).length, CONTENT.week[id].count);
});

test('each page has its own parts, five or more and an ending, and an answer shapes all that are ahead', () => {
  assert.equal(new Set(Object.values(PAGES).map(order => order.join())).size, 3);
  for (const [page, order] of Object.entries(PAGES)) {
    assert.ok(order.length >= 6 && order.at(-1) === 'end' && order.every(id => SECTIONS.includes(id)), page);
    for (const id of answerIds) {
      const read = see(fresh(order), order.slice(0, 1)), after = shape(read, id, ORDERS);
      assert.equal(after.order[0], order[0]);
      assert.equal(after.order.at(-1), 'end');
      assert.deepEqual([...after.order].sort(), [...order].sort());
      assert.equal(after.shown[order[0]], NORMAL);
      assert.ok(order.slice(1).every(topic => after.shown[topic] === id), `${page} ${id}`);
    }
    assert.equal(new Set(shaping.map(id => shape(fresh(order), id, ORDERS).order.join())).size, shaping.length, `${page} orders`);
  }
});

test('the app example keeps Undo away from Record, shares the chosen length, and says when it stops', () => {
  const app = CONTENT.app.normal, state = startState.app(NORMAL), at = (html, text) => html.indexOf(text);
  const none = parts.appBody(app, state), one = parts.appBody(app, {...state, sets: [{reps: 8, load: 25}]});
  assert.ok(none.includes('Nothing recorded yet.') && !none.includes('data-do="undo"'));
  assert.ok(at(one, 'data-do="record"') < at(one, 'data-do="undo"') && one.includes('8 × 25 lb'));
  const all = parts.appBody(app, {...state, sets: Array(3).fill({reps: 1, load: 0})});
  assert.ok(!all.includes('data-do="record"') && all.includes('All 3 sets recorded.') && all.includes('1 rep<'));
  const today = parts.appBody(app, {...state, tab: 'today', minutes: 20});
  assert.ok(today.includes('Today, 20 minutes') && !today.includes('Suitcase carry'));
  const stopped = parts.appBody(CONTENT.app.joint, {...startState.app('joint'), check: 'fresh'});
  assert.ok(stopped.includes('Stopped for today.') && stopped.includes('Left out today') && stopped.includes('I tapped this by mistake'));
  assert.ok(!stopped.includes('w-btn-main'), 'after a report nothing urges the person on');
  const list = parts.appBody(CONTENT.app.joint, {...startState.app('joint'), check: 'fresh', tab: 'today'});
  assert.ok(list.includes('Stopped for today') && list.match(/left out/g).length === 4 && !list.includes('w-btn-main'), 'the stop is there on the list too');
  const two = [{move: 'Romanian deadlift', sets: [{}, {}]}, {move: 'Squat to a chair', sets: [{}]}];
  assert.match(parts.recorded(two), /this page: 2 sets of Romanian deadlift and 1 set of squat to a chair, just now/);
  assert.match(parts.recorded(two, false), /an earlier example/, 'a record of another example says so');
});

const exchanges = id => CONTENT.coach[id].talk.flatMap(topic => topic.ask ? topic.ask : [topic]);
test('a change that is accepted fits the plan, reaches the parts it names, and any order gives the same plan', () => {
  assert.deepEqual([4, 3, 2, 1].map(many => oneFewer(`${['', 'One set', 'Two sets', 'Three sets', 'Four sets'][many]} of 8`)), ['Three sets of 8', 'Two sets of 8', 'One set of 8', 'One set of 8']);
  for (const id of [NORMAL, ...shaping]) {
    const day = CONTENT.day[id], app = CONTENT.app[id], names = new Set(day.moves.map(([name]) => name));
    const changes = [...id === NORMAL ? [OPENING_TALK.talk[0]] : [], ...exchanges(id)].filter(item => item.effect);
    for (const {effect, also, change} of changes) {
      assert.ok(change && (also || !effect.week), id);
      for (const name of [...effect.out ?? [], ...Object.keys({...effect.swap, ...effect.shift, ...effect.note}), ...Array.isArray(effect.fewer) ? effect.fewer : []]) assert.ok(names.has(name), `${id} ${name}`);
      for (const name of Object.keys({...effect.week?.names, ...effect.week?.notes})) assert.ok(CONTENT.week[id].sessions.includes(name), `${id} ${name}`);
    }
    const all = changes.map(item => item.effect);
    for (const list of [[], ...all.map(effect => [effect]), all]) for (const minutes of [20, 35, 45]) {
      const screen = screenOf(app, day, minutes, list), out = list.some(effect => effect.out);
      if (!out) assert.equal(screen.total, minutes, `${id} ${minutes}`);
      assert.ok(screen.rows.some(row => row.name === screen.move) && screen.sets >= 1 && /^[1-9] of \d$/.test(screen.step), `${id} ${minutes} ${screen.step}`);
      assert.ok(FIGURES[screen.figure]);
      if (!list.some(effect => effect.note)) assert.deepEqual(planned(day, list), planned(day, [...list].reverse()));
    }
    for (const name of Object.keys(day.later ?? {})) assert.ok([...CONTENT.week[id].sessions, ...CONTENT.week[id].four ?? []].includes(name), `${id} ${name}`);
  }
  const {effect, change} = OPENING_TALK.talk[0], shorter = screenOf(CONTENT.app.normal, CONTENT.day.normal, 35, [effect]);
  assert.equal(change[1].match(/\d+/)[0], String(shorter.total), 'the opening promises the length the app screen shows');
  assert.equal(screenOf(CONTENT.app.normal, CONTENT.day.normal, 20).sets, 2, 'a short day asks for one set fewer on the app screen too');
  assert.equal(parts.chart(CONTENT.record.normal.views[0], 30).match(/<li /g).length, 5);
  assert.ok(parts.chart(CONTENT.record.normal.views[0], 30).includes('The last one is from this page.'));
});

test('a day that falls through moves to the next free day, and nothing is moved when nothing is there', () => {
  const week = weekOf(CONTENT.week.normal, 3), topic = CONTENT.coach.normal.talk.findIndex(item => item.away !== undefined);
  const move = nextFree(week, 4);
  assert.deepEqual(move, {session: 'Legs and carry', from: 4, to: 5});
  assert.equal(nextFree(weekOf(CONTENT.week.normal, 4), 4), null);
  assert.equal(nextFree(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 4), null);
  const state = {topic, answer: null, applied: false};
  assert.ok(parts.talkLog(CONTENT.coach.normal, {...state, move}).includes('Legs and carry on Saturday'));
  const none = parts.talkLog(CONTENT.coach.normal, {...state, move: null});
  assert.ok(none.includes('nothing has to move') && !none.includes('data-do="apply"'));
  const strong = weekOf(CONTENT.week.strong, 4).map(day => /heavier/.test(day ?? ''));
  assert.ok(!strong.some((heavy, day) => heavy && strong[day + 1]), 'heavy days keep a day between them');
});

test('the words never diagnose, push or ask for age or weight', () => {
  const words = JSON.stringify([ANSWERS, PROMISE, CONTENT, OPENING_TALK]) + welcomePages().map(page => page.html.replace(/<!doctype html>/i, '')).join('');
  const text = words.replace(/<[^>]*>/g, ' ');
  assert.ok(!text.includes('!'), 'no exclamation marks');
  assert.ok(!/\b(your age|how old|your weight|body weight goal|you have arthritis|hurry|last chance|don.t miss|guarantee)/i.test(text));
  assert.ok(!/\bForm\b/.test(text), 'the name is written in lowercase');
});

test('the three pages are complete without a script, work from a subfolder and collect nothing', async () => {
  const pages = welcomePages();
  assert.deepEqual(pages.map(page => page.path), ['takeover', 'section', 'coach'].map(id => `variations/welcome-${id}/index.html`));
  for (const {path, html} of pages) {
    const order = PAGES[path.match(/welcome-(\w+)/)[1]];
    for (const topic of SECTIONS) assert.equal(html.includes(sectionBody(topic)), order.includes(topic), `${path} ${topic}`);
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

test('what was done in the examples comes back after a reload, and anything unexpected starts that part over', () => {
  for (const variant of [NORMAL, ...answerIds]) for (const topic of ['day', 'app', 'coach', 'week', 'record']) {
    const start = startState[topic](variant);
    assert.deepEqual(reviveExample(topic, JSON.parse(JSON.stringify(start)), variant), start, `${topic} ${variant}`);
    for (const bad of [null, 'text', [], {}]) assert.equal(reviveExample(topic, bad, variant), null, `${topic} ${JSON.stringify(bad)}`);
  }
  const app = startState.app(NORMAL), week = startState.week(NORMAL), coach = startState.coach();
  const sets = [{reps: 8, load: 30}, {reps: 6, load: 25}];
  assert.deepEqual(reviveExample('app', {...app, sets, tab: 'today'}, NORMAL).sets, sets);
  for (const bad of [{load: '<b>'}, {sets: [{reps: 8, load: '9'}]}, {tab: 'other'}, {check: 'fresh'}, {reps: 0}]) assert.equal(reviveExample('app', {...app, ...bad}, NORMAL), null, JSON.stringify(bad));
  for (const bad of [{days: ['<b>', null, null, null, null, null, null]}, {days: []}, {count: 9}, {moved: {from: 0, to: 9}}, {past: [{}]}]) assert.equal(reviveExample('week', {...week, ...bad}, NORMAL), null, JSON.stringify(bad));
  assert.equal(reviveExample('day', {minutes: 30, past: []}, NORMAL), null);
  const aside = {...app, move: 'Squat to a chair', load: 0, base: 0, kept: {'Romanian deadlift': {load: 30, reps: 8, base: 25, sets}}};
  assert.deepEqual(reviveExample('app', aside, NORMAL), aside, 'sets of a movement that was exchanged stay too');
  for (const bad of [{move: 'Other'}, {kept: {Other: aside.kept['Romanian deadlift']}}, {kept: {'Romanian deadlift': {load: 30}}}]) assert.equal(reviveExample('app', {...aside, ...bad}, NORMAL), null, JSON.stringify(bad));
  const move = nextFree(week.days, 4), kept = {...coach, topic: 1, accepted: {1: {move, before: {count: 3, days: week.days, moved: null}}}};
  assert.deepEqual(reviveExample('coach', kept, NORMAL), kept);
  for (const bad of [{topic: 7}, {accepted: {9: {move: null}}}, {accepted: {2: {move: null}}}, {accepted: {1: {move: {session: '<b>', from: 4, to: 5}}}}, {answers: {0: 3}}]) assert.equal(reviveExample('coach', {...coach, ...bad}, NORMAL), null, JSON.stringify(bad));
});
