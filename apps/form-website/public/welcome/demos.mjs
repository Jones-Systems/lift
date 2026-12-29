// The working examples inside the sections. A change shows where it happens, and stays in this tab like the answer.
import {CONTENT, OPENING_TALK} from './content.mjs';
import {DAYS, NORMAL, beside, moveDay, nextFree, planned, screenOf, sessionAt, weekOf} from './model.mjs';
import {changeLine, parts, startState} from './views.mjs';

const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const topicOf = (key, talk) => { const [topic, answer] = key.split('.'); return answer === undefined ? talk[topic] : talk[topic]?.ask?.[answer]; };
/** The movements the app screen can show for one answer: its own, and those an accepted change brings. */
const movesOf = variant => [CONTENT.app[variant].move, ...CONTENT.coach[variant].talk.flatMap(topic => [topic, ...topic.ask ?? []]).map(item => item.effect?.app?.move).filter(Boolean)];
/** Reads the example of one part back after a reload. Anything unexpected gives null, and the part starts over. */
export function reviveExample(topic, value, variant) {
  if (!value || typeof value !== 'object') return null;
  const lengths = [20, 35, 45], content = CONTENT[topic]?.[variant], said = typeof value.said === 'string' ? value.said : '';
  if (topic === 'day') return lengths.includes(value.minutes) && Array.isArray(value.past) && value.past.every(item => lengths.includes(item)) ? {minutes: value.minutes, past: value.past.slice(-20), said} : null;
  if (topic === 'app') {
    const set = item => whole(item?.reps, 1, 30) && whole(item?.load, 0, 9999), {tab, check, move, base} = value, moves = movesOf(variant);
    const screen = item => set(item) && whole(item.base, 0, 9999) && Array.isArray(item.sets) && item.sets.length <= 4 && item.sets.every(set);
    const plain = ({load, reps, base, sets}) => ({load, reps, base, sets: sets.map(item => ({reps: item.reps, load: item.load}))}), kept = Object.entries(value.kept ?? {});
    const good = ['today', 'set', 'why'].includes(tab) && [null, 'ask', 'known', 'fresh'].includes(check) && (!check || content.check) && moves.includes(move) && screen(value) && kept.every(([name, item]) => moves.includes(name) && screen(item));
    return good ? {...startState.app(variant), ...plain(value), tab, check, move, kept: Object.fromEntries(kept.map(([name, item]) => [name, plain(item)]))} : null;
  }
  const sessions = CONTENT.week[variant] && [null, ...CONTENT.week[variant].sessions, ...CONTENT.week[variant].four ?? []];
  const weekly = item => whole(item?.count, 2, 4) && Array.isArray(item.days) && item.days.length === 7 && item.days.every(day => sessions.includes(day)) && (item.moved === null || whole(item.moved?.from, 0, 6) && whole(item.moved?.to, 0, 6));
  if (topic === 'week') return weekly(value) && Array.isArray(value.past) && value.past.every(weekly) ? {count: value.count, days: value.days, moved: value.moved, picked: null, past: value.past.slice(-20), said} : null;
  if (topic === 'record') return whole(value.view, 0, content.views.length - 1) ? {view: value.view} : null;
  if (topic !== 'coach' || !whole(value.topic, 0, content.talk.length - 1)) return null;
  const answers = Object.entries(value.answers ?? {}), accepted = Object.entries(value.accepted ?? {});
  const move = item => item === null || sessions.includes(item?.session) && whole(item?.from, 0, 6) && whole(item?.to, 0, 6);
  const good = answers.every(([at, answer]) => answer === null || topicOf(`${at}.${answer}`, content.talk)) && accepted.every(([key, item]) => (topicOf(key, content.talk)?.change || topicOf(key, content.talk)?.away !== undefined) && move(item?.move ?? null) && (!item.before || weekly(item.before)));
  return good ? {topic: value.topic, answers: Object.fromEntries(answers), accepted: Object.fromEntries(accepted)} : null;
}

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
  function changesFor(topic) {
    const plan = planOf(topic), list = opening && plan === NORMAL ? [OPENING_TALK.talk[0].effect] : [];
    if (planOf('coach') === plan) for (const key of Object.keys(states.get('coach')?.accepted ?? {})) list.push(topicOf(key, CONTENT.coach[plan].talk).effect ?? {});
    return list;
  }
  const minutesFor = topic => together('day', topic) ? states.get('day')?.minutes ?? 35 : 35;
  const screenNow = () => screenOf(CONTENT.app[planOf('app')], CONTENT.day[planOf('app')], minutesFor('app'), changesFor('app'));
  /** The answers in the conversation that stop the session. While one stands, the app screen of the same plan is stopped too. */
  const stops = () => together('coach', 'app') ? Object.entries(states.get('coach')?.answers ?? {}).filter(([topic, answer]) => answer !== null && topicOf(`${topic}.${answer}`, CONTENT.coach[planOf('coach')].talk).stops).map(([topic]) => topic) : [];
  /** Every set recorded on this page, also for a movement that was exchanged since. */
  function recordedNow() {
    const state = states.get('app');
    return state ? movesOf(state.variant).map(move => ({move, sets: (move === state.move ? state : state.kept[move])?.sets ?? []})).filter(item => item.sets.length) : [];
  }
  function weekNow() {
    const all = changesFor('week').map(change => change.week ?? {}), later = minutesFor('week') === 20 ? CONTENT.day[planOf('week')].later ?? {} : {};
    const notes = {}, wanted = Object.entries(Object.assign({}, later, ...all.map(item => item.notes ?? {})));
    // In a shorter week the session a note belongs to may be missing. Then the last one takes it on.
    const days = wanted.length ? stateOf('week').days : [];
    for (const [session, note] of wanted) { const to = days.includes(session) ? session : days.filter(Boolean).at(-1); notes[to] = notes[to] ? `${notes[to]} and ${note.replace('plus ', '')}` : note; }
    return {names: Object.assign({}, ...all.map(item => item.names ?? {})), notes};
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
    state.said = state.past.length ? `Now ${state.minutes} minutes, not ${state.past.at(-1)}.` : 'Back to 35 minutes.';
    const rows = drawDay(section, plan, state);
    [...rows.children].forEach((row, index) => { if (was.rows[index]?.minutes !== now.rows[index].minutes) (now.rows[index].state === 'out' || now.rows[index].state === 'added' ? row : row.querySelector('.w-min')).classList.add('is-fresh'); });
    tell(state.said);
    if (action === 'undo' && !state.past.length) section.querySelector(`[data-do="minutes"][data-value="${state.minutes}"]`).focus({preventScroll: true});
  }

  function drawDay(section, plan, state) {
    press(section, 'minutes', state.minutes);
    swap(section, 'change', changeLine(state.said, state.past.length > 0));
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
      delete state.kept[now.move];
    }
    if (state.base !== now.load) { if (state.load === state.base) state.load = now.load; state.base = now.load; }
  }
  function drawApp(section, state, now) {
    // The screen keeps its height, so nothing under it moves.
    const screen = section.querySelector('.phone-screen');
    screen.style.minHeight = `${screen.getBoundingClientRect().height}px`;
    swap(section, 'tabs', parts.appTabs(state.tab));
    const told = stops().length > 0;
    return swap(section, 'app', parts.appBody(null, told ? {...state, check: 'fresh', told} : state, now));
  }

  function app(section, _, state, action, value) {
    let said = '';
    const content = screenNow();
    if (action === 'play') { const box = section.querySelector('.p-person'); return play(box, box.nextElementSibling); }
    if (action === 'tab') { state.tab = value; if (state.check !== 'fresh') state.check = null; } // A stop stays until the person takes it back.
    else if (action === 'check') { state.check = value === 'none' ? null : value; if (!state.check) for (const topic of stops()) stateOf('coach').answers[topic] = null; }
    else if (action === 'step') { const [what, by] = value.split(':'); if (what === 'load') state.load = Math.max(0, state.load + Number(by) * content.inc); else state.reps = Math.min(30, Math.max(1, state.reps + Number(by))); said = what === 'load' ? state.load ? `${state.load} pounds` : 'No added weight' : `${state.reps} reps`; }
    else if (action === 'record' && state.sets.length < content.sets) { state.sets.push({reps: state.reps, load: state.load}); said = `Set ${state.sets.length} recorded.`; }
    else if (action === 'undo') { const set = state.sets.pop(); if (set) { state.reps = set.reps; state.load = set.load; said = `Set ${state.sets.length + 1} is open again.`; } }
    else return;
    const body = drawApp(section, state, content);
    if (action === 'check') {
      said = content.check?.[state.check] ?? 'Back to the set.';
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
    const {also, stops} = topicOf(key, content.talk), to = stops ? 'app' : also;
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
    state.said = said;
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
  const topOf = view => together('app', 'record') ? Math.max(0, ...recordedNow().filter(item => item.move === view.move).flatMap(item => item.sets.map(set => set.load))) : 0;

  /** How each part follows the plan. `now` says what it depends on, so a part is only drawn again when that changed. */
  const follow = {
    day: {now: () => changesFor('day'), draw: section => drawDay(section, planned(CONTENT.day[planOf('day')], changesFor('day')), stateOf('day'))},
    app: {now: () => [minutesFor('app'), changesFor('app'), stops()], draw: section => { const state = stateOf('app'), now = screenNow(); fitScreen(state, now); drawApp(section, state, now); }},
    week: {now: weekNow, draw: section => drawWeek(section, stateOf('week'), stateOf('week').said)},
    record: {now: () => { const all = recordedNow(); return all.length ? [together('app', 'record'), all] : []; }, draw: section => {
      const view = CONTENT.record[planOf('record')].views[stateOf('record').view];
      section.querySelector('[data-part=recorded]').textContent = parts.recorded(recordedNow(), together('app', 'record'));
      press(section, 'view', stateOf('record').view);
      swap(section, 'chart', parts.chart(view, topOf(view)));
    }},
    coach: {now: () => { const {applied, move, answer} = talkNow(CONTENT.coach[planOf('coach')], stateOf('coach')); return [applied, move, answer]; }, draw: section => {
      const box = section.querySelector('[data-part="talk"]');
      // This follows something done elsewhere, so it is not read out.
      box.setAttribute('aria-live', 'off');
      const content = CONTENT.coach[planOf('coach')]; press(section, 'topic', stateOf('coach').topic); swap(section, 'talk', parts.talkLog(content, talkNow(content, stateOf('coach'))));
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
    accept(on) { opening = on ? {also: planOf(OPENING_TALK.talk[0].also) === NORMAL ? OPENING_TALK.talk[0].also : null} : null; refresh(); return opening; },
    get opening() { return opening; },
    /** What the visitor did in the examples, to be kept in this tab. */
    keep: () => ({opening, parts: Object.fromEntries(states)}),
    restore(saved) {
      const {also} = OPENING_TALK.talk[0];
      if (saved?.opening && part('coach')) opening = {also: saved.opening.also === also ? also : null};
      for (const topic of Object.keys(run)) { const state = part(topic) && reviveExample(topic, saved?.parts?.[topic], variantOf(topic)); if (state) states.set(topic, state); }
      // The coach can still take back its own move in one step.
      const past = states.get('week')?.past ?? [], last = JSON.stringify(past.at(-1));
      for (const item of Object.values(states.get('coach')?.accepted ?? {})) if (item.before && JSON.stringify(item.before) === last) item.before = past.at(-1);
      for (const topic of Object.keys(follow)) if (states.has(topic) || drawn.has(topic) && drawn.get(topic) !== signOf(topic)) { follow[topic].draw(part(topic)); drawn.set(topic, signOf(topic)); }
    }
  };
}
