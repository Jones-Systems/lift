import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE, EQUIPMENT, MINUTES, normalize, buildSession, barSegments, createSessionStore, quickReplies, applyReply, views} from '../public/session-model.mjs';
import {variations, chooserPage, variationPage, kit} from '../src/variation-kit.mjs';
import {variationPages} from '../src/variations.mjs';
import {editorialPages} from '../src/editorial.mjs';
import {root} from '../build.mjs';

const ids = ['daily', 'session', 'guided', 'guide', 'second-wind', 'still'];
const everyState = () => ['strength', 'calm'].flatMap(mode => MINUTES[mode].flatMap(minutes => Object.keys(EQUIPMENT).map(equipment => ({mode, minutes, equipment}))));

test('every fictional session accounts for exactly the minutes it claims', () => {
  for (const state of everyState()) {
    const session = buildSession(state);
    assert.equal(session.blocks.reduce((sum, block) => sum + block.minutes, 0), state.minutes, JSON.stringify(state));
    assert.equal(barSegments(session).reduce((sum, segment) => sum + segment.minutes, 0), MINUTES[state.mode].at(-1), JSON.stringify(state));
    for (const key of ['kept', 'trimmed', 'why']) assert.ok(session[key].length > 0 && session[key].every(line => typeof line === 'string' && line.trim()), `${key} ${JSON.stringify(state)}`);
  }
});

test('the 35 to 20 minute adaptation keeps the main lifts, moves the carry and explains why', () => {
  const full = buildSession(BASE), short = buildSession({...BASE, minutes: 20});
  assert.equal(full.changed, false);
  assert.deepEqual(full.trimmed, ['Nothing. This is the whole session.']);
  assert.equal(short.changed, true);
  assert.equal(short.label, 'Trimmed');
  for (const id of ['squat', 'pull', 'push']) {
    const before = full.blocks.find(block => block.id === id), after = short.blocks.find(block => block.id === id);
    assert.equal(after.name, before.name);
    assert.equal(after.change, 'shortened');
    assert.ok(after.minutes > 0 && after.minutes < before.minutes);
  }
  assert.deepEqual(short.blocks.find(block => block.id === 'carry'), {id: 'carry', role: 'Carry', name: 'Suitcase carry', detail: 'Moved to Friday', minutes: 0, change: 'moved'});
  assert.ok(short.kept[0].includes('Goblet squat'));
  assert.ok(short.trimmed.some(line => line.includes('moved to Friday')));
  assert.ok(short.why.some(line => line.includes('main lifts')));
  assert.equal(barSegments(short).find(segment => segment.id === 'back').minutes, 15);
  assert.equal(buildSession({...BASE, minutes: 50}).label, 'Added');
});

test('equipment swaps the version of each movement without changing the pattern or the time', () => {
  const gym = buildSession({...BASE, equipment: 'gym'}), none = buildSession({...BASE, equipment: 'bodyweight'});
  assert.equal(gym.label, 'Swapped');
  assert.equal(gym.blocks.find(block => block.id === 'squat').name, 'Leg press');
  assert.equal(none.blocks.find(block => block.id === 'push').name, 'Incline push-up');
  for (const session of [gym, none]) {
    assert.deepEqual(session.blocks.map(block => [block.id, block.minutes]), buildSession(BASE).blocks.map(block => [block.id, block.minutes]));
    assert.ok(session.blocks.filter(block => ['squat', 'pull', 'push', 'carry'].includes(block.id)).every(block => block.change === 'swapped'));
  }
});

test('unknown input falls back to a valid example rather than an invented one', () => {
  assert.deepEqual(normalize({}), BASE);
  assert.deepEqual(normalize({mode: 'sprint', minutes: 'soon', equipment: 'jetpack'}), BASE);
  assert.deepEqual(normalize({mode: 'calm', minutes: 35}), {mode: 'calm', minutes: 30, equipment: 'dumbbells'});
  assert.deepEqual(normalize({minutes: 24}), {...BASE, minutes: 20});
  assert.throws(() => applyReply('delete-everything', BASE), RangeError);
});

test('the session store undoes one change at a time and ignores changes that change nothing', () => {
  const store = createSessionStore(BASE);
  assert.equal(store.canUndo, false);
  assert.equal(store.undo(), false);
  assert.equal(store.move(BASE), false);
  assert.equal(store.move({...BASE, minutes: 20}), true);
  assert.equal(store.move({...BASE, minutes: 20, equipment: 'gym'}), true);
  assert.deepEqual(store.state, {mode: 'strength', minutes: 20, equipment: 'gym'});
  assert.equal(store.undo(), true);
  assert.deepEqual(store.state, {...BASE, minutes: 20});
  assert.equal(store.undo(), true);
  assert.deepEqual(store.state, BASE);
  assert.equal(store.canUndo, false);
  store.move({...BASE, mode: 'calm', minutes: 20});
  store.reset();
  assert.deepEqual(store.state, BASE);
  assert.equal(store.canUndo, false);
});

test('quick replies offer only moves that are possible and each one reshapes the previewed session', () => {
  assert.deepEqual(quickReplies(BASE).map(reply => reply.id), ['short', 'calm', 'home']);
  assert.deepEqual(quickReplies({...BASE, minutes: 20, equipment: 'bodyweight'}, {canUndo: true}).map(reply => reply.id), ['calm', 'why', 'undo']);
  assert.deepEqual(quickReplies({mode: 'calm', minutes: 10}).map(reply => reply.id), ['strength']);
  const calm = applyReply('calm', BASE);
  assert.deepEqual(calm.state, {mode: 'calm', minutes: 20, equipment: 'dumbbells'});
  assert.equal(calm.session.title, 'Mobility and breath');
  assert.equal(calm.session.label, 'Changed');
  assert.match(calm.coach, /20 minutes of mobility and breath/);
  assert.equal(applyReply('short', BASE).state.minutes, 20);
  assert.equal(applyReply('short', calm.state).state.minutes, 10);
  assert.equal(applyReply('home', BASE).state.equipment, 'bodyweight');
  assert.deepEqual(applyReply('strength', calm.state).state, BASE);
  for (const state of everyState()) for (const reply of quickReplies(state)) assert.ok(applyReply(reply.id, state).coach.length > 20);
});

test('shared views escape their text and match on the server and in the browser', () => {
  assert.equal(views.list(['<b>&"\'']), '<li>&lt;b&gt;&amp;&quot;&#39;</li>');
  const session = buildSession({...BASE, minutes: 20});
  assert.ok(kit.blocks({session}).includes(views.blocks(session)));
  assert.ok(kit.timeline({session}).includes(views.bar(session)));
  assert.equal((views.bar(session).match(/class="bar-seg"/g) ?? []).length, barSegments(session).length);
  assert.ok(views.minuteOptions(session).includes('data-set-minutes="20" aria-pressed="true"'));
});

test('the chooser offers all six directions and the original website', () => {
  assert.deepEqual(variations.map(variant => variant.id), ids);
  assert.deepEqual(variations.map(variant => variant.number), ['01', '02', '03', '04', '05', '06']);
  const html = chooserPage();
  assert.match(html, /<title>Six directions · Form<\/title>/);
  for (const variant of variations) {
    assert.ok(html.includes(`href="/variations/${variant.id}/"`), variant.id);
    assert.ok(html.includes(`id="direction-${variant.id}"`), variant.id);
    assert.ok(variant.mood.length >= 2 && variant.focus && variant.summary);
  }
  assert.equal((html.match(/class="chooser-card /g) ?? []).length, 6);
  assert.equal((html.match(/class="chooser-new"/g) ?? []).length, 2);
  assert.ok(html.includes('href="/original/"'));
  assert.ok(!/<script/i.test(html));
});

test('every direction page can step to its neighbours and back to the gallery', () => {
  for (const [index, variant] of variations.entries()) {
    const html = variationPage(variant, variant.name, '<p>Body</p>');
    const previous = variations[(index + 5) % 6], next = variations[(index + 1) % 6];
    assert.ok(html.includes(`href="/variations/${previous.id}/" aria-label="Previous direction: ${previous.name}"`), variant.id);
    assert.ok(html.includes(`href="/variations/${next.id}/" aria-label="Next direction: ${next.name}"`), variant.id);
    assert.ok(html.includes('href="/variations/"'));
    assert.ok(html.includes(`/assets/variant-${variant.id}.css`));
    assert.ok(html.includes(`<body class="variant-${variant.id}">`));
  }
});

test('each direction ships its interactive example, readable without scripts', async () => {
  const records = variationPages({editorialRecords: await editorialPages({root})});
  const home = id => records.find(record => record.path === `variations/${id}/index.html`).html;
  for (const id of ids) {
    const html = home(id);
    assert.ok(html.includes('data-session-scope'), id);
    assert.ok(html.includes('data-undo aria-disabled="true"'), id);
    assert.ok(html.includes('id="demo"'), id);
    assert.ok(html.includes('class="demo-panel"'), id);
    assert.ok(html.includes('src="/assets/variations.mjs"'), id);
    assert.ok(!/<script(?![^>]*\bsrc=)/i.test(html), id);
    assert.ok(!/type="file"|type="password"/.test(html), id);
    for (const path of ['how-it-works', 'use-cases', 'journal', 'privacy', 'account']) assert.ok(records.some(record => record.path === `variations/${id}/${path}/index.html`), `${id} ${path}`);
  }
  const secondWind = home('second-wind');
  for (const hook of ['data-shortcut="20"', 'data-set-minutes="20"', 'data-set-minutes="35" aria-pressed="true"', 'data-set-equipment="gym"', 'data-set-equipment="bodyweight"', 'data-view="kept"', 'data-view="trimmed"', 'data-view="why"', 'data-view="bar"', 'data-reset', 'role="status"']) assert.ok(secondWind.includes(hook), hook);
  for (const label of ['>Kept<', '>Trimmed<', '>Why<', 'I only have 20 minutes today', 'Undo the last change', 'Goblet squat', 'Not exercise instruction']) assert.ok(secondWind.includes(label), label);
  const still = home('still');
  for (const hook of ['data-transcript-log', 'role="log"', 'data-view="replies"', 'data-reply="calm"', 'data-reply="short"', 'data-set-mode="calm"', 'data-breath', 'data-breath-toggle', 'class="k-phone"']) assert.ok(still.includes(hook), hook);
  assert.ok(still.includes('No AI, microphone or account is connected'));
  assert.ok(home('session').includes('data-wheel') && home('session').includes('role="spinbutton"'));
  assert.equal((home('guided').match(/data-preset=/g) ?? []).length, 3);
  assert.ok(home('guide').includes('Fig. 1b'));
  assert.ok(home('daily').includes('data-transcript-log'));
});

test('motion helpers map scrolling to a steady share and settle the same at any frame rate', async () => {
  const {clamp, easeOut, mix, trail, travel} = await import('../public/motion.mjs');
  assert.deepEqual([clamp(-1), clamp(.4), clamp(3)], [0, .4, 1]);
  assert.equal(mix(10, 20, .25), 12.5);
  assert.deepEqual([easeOut(0), easeOut(1)], [0, 1]);
  const at = top => travel({top, height: 400}, 1000, {enter: .9, leave: .5});
  assert.equal(at(900), 0); assert.equal(at(100), 1); assert.equal(at(500), .5); assert.equal(at(2000), 0);
  const slow = trail(0, 1, 32), fast = trail(trail(0, 1, 16), 1, 16);
  assert.ok(Math.abs(slow - fast) < 1e-9);
  assert.equal(trail(.9999, 1, 16), 1);
});

test('Daily is one day whose suns, sets and notes are all in the page without a script', async () => {
  const record = variationPages({editorialRecords: await editorialPages({root})}).find(item => item.path === 'variations/daily/index.html').html;
  assert.equal((record.match(/ data-day="/g) ?? []).length, 9);
  assert.equal((record.match(/, day off</g) ?? []).length, 5);
  assert.equal((record.match(/> ?[^<]* Note: /g) ?? []).length, 4);
  assert.ok(record.includes('Nine sessions, five days off, four notes.'));
  assert.ok(record.includes('Monday, 8:15 am, 35 minutes'));
  assert.ok(record.includes('data-next-set>Next<'));
  assert.ok(record.includes('src="/assets/motion-daily.mjs"'));
  assert.ok(!/class="[^"]*is-movable|class="motion"/.test(record));
});
