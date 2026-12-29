// The working examples inside the sections. Each one keeps its own state in memory and shows a change where it happens.
import {CONTENT} from './content.mjs';
import {DAYS, NORMAL, beside, moveDay, nextFree, planned, screenOf, sessionAt, weekOf} from './model.mjs';
import {changeLine, parts, startState} from './views.mjs';

/**
 * `variantOf` names the answer a part was written for, `tell` speaks to a screen reader, and `still` keeps the reader's
 * place. All parts written for the same answer show one plan: a change made in one of them is there in the others too.
 */
export function mountDemos(root, variantOf, tell, still) {
  const states = new Map(), drawn = new Map(), part = topic => root.querySelector(`[data-w="${topic}"]`);
  const stateOf = topic => { if (!states.has(topic)) states.set(topic, startState[topic](variantOf(topic))); return states.get(topic); };
  /** "Just looking" is the usual page, so both share one plan. A part this page does not have shares none. */
  const planOf = topic => { const variant = part(topic) && variantOf(topic); return variant === 'looking' ? NORMAL : variant; };
  const together = (one, two) => Boolean(planOf(one)) && planOf(one) === planOf(two);
  /** What was accepted in the opening. The conversation further down keeps its own list. */
  let opening = null;
  const topicOf = (key, talk) => { const [topic, answer] = key.split('.'); return answer === undefined ? talk[topic] : talk[topic].ask[answer]; };
  function changesFor(topic) {
    const plan = planOf(topic), list = opening && plan === NORMAL ? [opening] : [];
    if (planOf('coach') === plan) for (const key of Object.keys(states.get('coach')?.accepted ?? {})) list.push(topicOf(key, CONTENT.coach[plan].talk).effect ?? {});
    return list;
  }
  const minutesFor = topic => together('day', topic) ? states.get('day')?.minutes ?? 35 : 35;
  const screenNow = () => screenOf(CONTENT.app[planOf('app')], CONTENT.day[planOf('app')], minutesFor('app'), changesFor('app'));
  function weekNow() {
    const all = changesFor('week').map(change => change.week ?? {}), later = minutesFor('week') === 20 ? CONTENT.day[planOf('week')].later ?? {} : {};
    return {names: Object.assign({}, ...all.map(item => item.names ?? {})), notes: Object.assign({}, later, ...all.map(item => item.notes ?? {}))};
  }

  /** Replaces a part and keeps the keyboard where it was. */
  function swap(section, name, html) {
    const box = section.querySelector(`[data-part="${name}"]`), held = box.contains(document.activeElement) ? document.activeElement : null;
    const key = held && [held.dataset.do, held.dataset.value];
    box.innerHTML = html;
    if (!held) return box;
    const same = [...box.querySelectorAll('[data-do]')].find(item => item.dataset.do === key[0] && item.dataset.value === key[1] && !item.disabled);
    (same ?? box.querySelector('.w-btn-main, .w-undo, [data-do]:not([disabled])'))?.focus({preventScroll: true});
    return box;
  }
  const press = (section, name, value) => section.querySelectorAll(`[data-do="${name}"]`).forEach(item => item.setAttribute('aria-pressed', String(item.dataset.value === String(value))));

  function day(section, content, state, action, value) {
    const before = state.minutes;
    if (action === 'minutes') { if (Number(value) === before) return; state.past.push(before); state.minutes = Number(value); }
    else if (action === 'undo' && state.past.length) state.minutes = state.past.pop();
    else return;
    const plan = planned(content, changesFor('day')), now = sessionAt(plan, state.minutes), was = sessionAt(plan, before);
    press(section, 'minutes', state.minutes);
    const rows = drawDay(section, plan, state);
    [...rows.children].forEach((row, index) => { if (was.rows[index]?.minutes !== now.rows[index].minutes) (now.rows[index].state === 'out' || now.rows[index].state === 'added' ? row : row.querySelector('.w-min')).classList.add('is-fresh'); });
    const said = state.past.length ? `Now ${state.minutes} minutes, not ${state.past.at(-1)}.` : 'Back to 35 minutes.';
    swap(section, 'change', changeLine(said, state.past.length > 0)); tell(said);
    if (action === 'undo' && !state.past.length) section.querySelector(`[data-do="minutes"][data-value="${state.minutes}"]`).focus({preventScroll: true});
  }

  function drawDay(section, plan, state) {
    section.querySelector('[data-part="total"]').textContent = sessionAt(plan, state.minutes).total;
    section.querySelector('[data-part="with"]').textContent = plan.with;
    section.querySelector('[data-part="why"]').textContent = parts.why(plan, state.minutes);
    return swap(section, 'rows', parts.sessionRows(plan, state.minutes));
  }

  /** Plays the movement a few times, down and back, and then rests. With reduced motion it shows the two ends in turn. */
  let playing = 0;
  function play(box, button) {
    cancelAnimationFrame(playing);
    if (button.getAttribute('aria-pressed') === 'true') { rest(box, button); return; }
    button.setAttribute('aria-pressed', 'true'); button.textContent = 'Stop';
    const from = performance.now(), one = 1800, rounds = 3, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const turn = time => {
      if (!box.isConnected) return;
      const at = (time - from) / one;
      if (at >= rounds * 2) return rest(box, button);
      const leg = at % 2, way = leg < 1 ? leg : 2 - leg;
      show(box, still ? leg < 1 ? 0 : 23 : Math.round(way * 23));
      playing = requestAnimationFrame(turn);
    };
    playing = requestAnimationFrame(turn);
  }
  const show = (box, frame) => { box.style.backgroundPosition = `${(frame % 6) * 20}% ${Math.floor(frame / 6) * 100 / 3}%`; };
  const rest = (box, button) => { cancelAnimationFrame(playing); box.style.backgroundPosition = ''; button.setAttribute('aria-pressed', 'false'); button.textContent = 'See it move'; };

  /** Another movement gets a screen of its own. What was recorded for the first one is kept for when it returns. */
  function fitScreen(state, now) {
    if (state.move !== now.move) {
      state.kept[state.move] = {load: state.load, reps: state.reps, sets: state.sets, base: state.base};
      Object.assign(state, state.kept[now.move] ?? {load: now.load, reps: now.reps, sets: [], base: now.load}, {move: now.move, check: null});
    }
    if (state.base !== now.load) { if (state.load === state.base) state.load = now.load; state.base = now.load; }
  }
  function drawApp(section, state, now) {
    // The screen keeps its height, so nothing under it moves.
    const screen = section.querySelector('.phone-screen');
    screen.style.minHeight = `${screen.getBoundingClientRect().height}px`;
    swap(section, 'tabs', parts.appTabs(state.tab));
    return swap(section, 'app', parts.appBody(null, state, now));
  }

  function app(section, _, state, action, value) {
    let said = '';
    const content = screenNow();
    if (action === 'play') { const box = section.querySelector('.p-person'); return play(box, box.nextElementSibling); }
    if (action === 'tab') { state.tab = value; state.check = null; }
    else if (action === 'check') state.check = value === 'none' ? null : value;
    else if (action === 'step') { const [what, by] = value.split(':'); if (what === 'load') state.load = Math.max(0, state.load + Number(by) * content.inc); else state.reps = Math.min(30, Math.max(1, state.reps + Number(by))); said = what === 'load' ? state.load ? `${state.load} pounds` : 'No added weight' : `${state.reps} reps`; }
    else if (action === 'record' && state.sets.length < content.sets) { state.sets.push({reps: state.reps, load: state.load}); said = `Set ${state.sets.length} recorded.`; }
    else if (action === 'undo') { const set = state.sets.pop(); if (set) { state.reps = set.reps; state.load = set.load; said = `Set ${state.sets.length + 1} is open again.`; } }
    else return;
    const body = drawApp(section, state, content);
    if (action === 'check') {
      said = content.check[state.check] ?? 'Back to the set.';
      if (!state.check) body.querySelector('.p-check')?.focus({preventScroll: true});
      // The question starts at the top of the screen. If that is out of sight, the page goes there.
      const top = body.querySelector('.p-title').getBoundingClientRect().top - document.querySelector('.w-header').getBoundingClientRect().bottom - 96;
      if (state.check && top < -60) window.scrollBy({top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
    if (said) tell(said);
    if (action === 'record') body.querySelectorAll('.p-sets li')[state.sets.length - 1]?.classList.add('is-fresh');
  }

  /** The present state of the conversation, as the view needs it. */
  function talkNow(content, state) {
    const topic = content.talk[state.topic], answer = state.answers[state.topic] ?? null, key = answer === null ? String(state.topic) : `${state.topic}.${answer}`;
    const done = state.accepted[key], days = together('coach', 'week') ? stateOf('week').days : weekOf(CONTENT.week[variantOf('coach')], CONTENT.week[variantOf('coach')].count);
    const to = topicOf(key, content.talk).also;
    return {topic: state.topic, answer, applied: Boolean(done), key, move: done ? done.move : topic.away === undefined ? null : nextFree(days, topic.away), also: together('coach', to) ? to : null};
  }
  // The conversation itself is a live region, so its answers are read without help.
  function coach(section, content, state, action, value) {
    const {key, move, applied} = talkNow(content, state);
    if (action === 'topic') state.topic = Number(value);
    else if (action === 'reply') { state.answers[state.topic] = value === 'none' ? null : Number(value); if (value === 'none') delete state.accepted[key]; }
    else if (action === 'apply' && !applied) state.accepted[key] = {move, before: move && moveSession(move)};
    else if (action === 'undo' && applied) { if (move) moveBack(move, state.accepted[key].before); delete state.accepted[key]; }
    else return;
    press(section, 'topic', state.topic);
    const panel = swap(section, 'talk', parts.talkLog(content, talkNow(content, state)));
    if (action === 'apply') panel.querySelector('.t-change').classList.add('is-fresh');
  }
  /** The coach moves a session in the week on this page, if that is the same plan. */
  function moveSession(move) {
    if (!together('coach', 'week')) return null;
    const state = stateOf('week'), keep = keepWeek(state), moved = moveDay(state.days, move.from, move.to);
    state.past.push(keep); Object.assign(state, {days: moved.days, moved, picked: null});
    still(() => drawWeek(part('week'), state), part('coach'));
    return keep;
  }
  function moveBack(move, before) {
    if (!before) return;
    const state = stateOf('week');
    if (state.past.at(-1) === before) Object.assign(state, state.past.pop(), {picked: null});
    else { const back = moveDay(state.days, move.to, move.from); if (back) Object.assign(state, {days: back.days, moved: null, picked: null}); }
    still(() => drawWeek(part('week'), state), part('coach'));
  }

  const keepWeek = state => ({count: state.count, days: state.days, moved: state.moved});
  // The day itself offers Undo after a move. The line here has it after a change of the number of days.
  function drawWeek(section, state, said = '') {
    swap(section, 'change', changeLine(said, state.past.length > 0 && !state.moved));
    press(section, 'count', state.count);
    return swap(section, 'days', parts.weekRow(state.days, {...state, ...weekNow()}));
  }

  function week(section, content, state, action, value) {
    let said = '';
    const keep = keepWeek(state), from = state.picked, {names} = weekNow(), name = session => names[session] ?? session;
    if (action === 'count') { if (Number(value) === state.count) return; state.past.push(keep); state.count = Number(value); state.days = weekOf(content, state.count); state.moved = null; state.picked = null; said = `The week now has ${['', '', 'two', 'three', 'four'][state.count]} sessions.${state.days.some((session, day) => session && state.days[day + 1]) ? ' Two of them are on neighboring days.' : ''}`; }
    else if (action === 'pick') state.picked = Number(value);
    else if (action === 'stay') state.picked = null;
    else if (action === 'to') {
      const moved = moveDay(state.days, state.picked, Number(value));
      if (!moved) return;
      state.past.push(keep); Object.assign(state, {days: moved.days, moved, picked: null});
      const near = beside(moved.days, moved.to);
      said = `${name(moved.days[moved.to])} is on ${DAYS[moved.to]} now. ${near === null ? 'The other days stay.' : `There is no free day between it and ${name(moved.days[near])}.`}`;
    } else if (action === 'undo' && state.past.length) { Object.assign(state, state.past.pop()); said = 'Put back as it was.'; }
    else return;
    if (action === 'undo') state.picked = null;
    const days = drawWeek(section, state, said); if (said) tell(said);
    const goal = {pick: `[data-do="to"]`, stay: `[data-do="pick"][data-value="${from}"]`, to: `[data-do="undo"]`, undo: '[data-do="pick"]'}[action];
    if (goal && (action !== 'undo' || !section.contains(document.activeElement))) days.querySelector(goal)?.focus({preventScroll: true});
  }

  function record(section, content, state, action, value) {
    if (action !== 'view') return;
    state.view = Number(value); press(section, 'view', value);
    const view = content.views[state.view];
    swap(section, 'chart', parts.chart(view, topOf(view))); tell(`${view.tab}. ${view.note}`);
  }

  /** The heaviest set recorded on this page, if the record shows that movement. */
  const topOf = view => { const app = states.get('app'); return app && view.move && view.move === app.move && together('app', 'record') ? Math.max(0, ...app.sets.map(set => set.load)) : 0; };

  /** How each part follows the plan. `now` says what it depends on, so a part is only drawn again when that changed. */
  const follow = {
    day: {now: () => changesFor('day'), draw: section => drawDay(section, planned(CONTENT.day[planOf('day')], changesFor('day')), stateOf('day'))},
    app: {now: () => [minutesFor('app'), changesFor('app')], draw: section => { const state = stateOf('app'), now = screenNow(); fitScreen(state, now); drawApp(section, state, now); }},
    week: {now: weekNow, draw: section => drawWeek(section, stateOf('week'), section.querySelector('[data-part="say"]').textContent)},
    record: {now: () => { const app = states.get('app'); return app?.sets.length ? [app.move, app.sets] : []; }, draw: section => {
      const state = states.get('app'), view = CONTENT.record[planOf('record')].views[stateOf('record').view];
      section.querySelector('[data-part=recorded]').textContent = parts.recorded(state, state?.sets ?? []);
      if (view.move) swap(section, 'chart', parts.chart(view, topOf(view)));
    }},
    coach: {now: () => { const state = stateOf('coach'), {applied, move} = talkNow(CONTENT.coach[planOf('coach')], state); return [applied, move]; }, draw: section => {
      const box = section.querySelector('[data-part="talk"]');
      // This follows something done elsewhere, so it is not read out.
      box.setAttribute('aria-live', 'off');
      const content = CONTENT.coach[planOf('coach')]; swap(section, 'talk', parts.talkLog(content, talkNow(content, stateOf('coach'))));
      setTimeout(() => box.setAttribute('aria-live', 'polite'), 500);
    }}
  };
  const signOf = topic => JSON.stringify(follow[topic].now());
  /** Brings every part in line with the plan, and leaves the one that was just used alone. */
  function refresh(used) {
    // A move that was accepted in the conversation ends when the session is moved again in the week.
    const talk = states.get('coach');
    if (talk && together('coach', 'week')) for (const [key, {move}] of Object.entries(talk.accepted)) if (move && stateOf('week').days[move.to] !== move.session) delete talk.accepted[key];
    const changed = Object.keys(follow).filter(topic => part(topic) && drawn.get(topic) !== signOf(topic));
    for (const topic of changed) drawn.set(topic, signOf(topic));
    const others = changed.filter(topic => topic !== used);
    if (others.length) still(() => { for (const topic of others) follow[topic].draw(part(topic)); }, used ? part(used) : undefined);
  }
  for (const topic of Object.keys(follow)) if (part(topic)) drawn.set(topic, signOf(topic));
  const untouched = new Map(drawn);

  const run = {day, app, coach, week, record};
  root.addEventListener('click', event => {
    const control = event.target.closest('[data-do]'), section = control?.closest('[data-w]');
    if (!section || control.disabled) return;
    const topic = section.dataset.w;
    run[topic]?.(section, CONTENT[topic][variantOf(topic)], stateOf(topic), control.dataset.do, control.dataset.value);
    refresh(topic);
  });
  let across = innerWidth;
  addEventListener('resize', () => { if (innerWidth === across) return; across = innerWidth; root.querySelectorAll('.phone-screen').forEach(screen => { screen.style.minHeight = ''; }); });
  return {
    /** A part that was written again for an answer starts over, and then follows the plan it now belongs to. */
    forget: topic => { states.delete(topic); drawn.set(topic, untouched.get(topic)); },
    refresh,
    /** The opening has an exchange of its own. Says whether its change also shows in the part it names. */
    accept: (change, where) => { opening = change; refresh(); return planOf(where) === NORMAL; }
  };
}
