// The working examples inside the sections. Each one keeps its own state in memory and shows a change where it happens.
import {CONTENT} from './content.mjs';
import {DAYS, beside, moveDay, sessionAt, weekOf} from './model.mjs';
import {changeLine, parts, startState} from './views.mjs';

export function mountDemos(root, variantOf, tell) {
  const states = new Map();
  const stateOf = topic => { if (!states.has(topic)) states.set(topic, startState[topic](variantOf(topic))); return states.get(topic); };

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
    const now = sessionAt(content, state.minutes), was = sessionAt(content, before);
    press(section, 'minutes', state.minutes);
    section.querySelector('[data-part="total"]').textContent = state.minutes;
    section.querySelector('[data-part="why"]').textContent = parts.why(content, state.minutes);
    const rows = swap(section, 'rows', parts.sessionRows(content, state.minutes));
    [...rows.children].forEach((row, index) => { if (was.rows[index]?.minutes !== now.rows[index].minutes) (now.rows[index].state === 'out' || now.rows[index].state === 'added' ? row : row.querySelector('.w-min')).classList.add('is-fresh'); });
    const said = state.past.length ? `Now ${state.minutes} minutes, not ${state.past.at(-1)}.` : 'Back to 35 minutes.';
    swap(section, 'change', changeLine(said, state.past.length > 0)); tell(said);
    if (action === 'undo' && !state.past.length) section.querySelector(`[data-do="minutes"][data-value="${state.minutes}"]`).focus({preventScroll: true});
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

  /** What is done in one part shows in the others: the length of the day on the app's list, and recorded sets in the record. */
  function share() {
    const section = root.querySelector('[data-w=app]'), state = states.get('app'), record = root.querySelector('[data-part=recorded]');
    if (state && section) {
      state.minutes = variantOf('day') === variantOf('app') ? states.get('day')?.minutes ?? 35 : 35;
      if (state.tab === 'today') swap(section, 'app', parts.appBody(CONTENT.app[state.variant], state));
    }
    if (record) record.textContent = parts.recorded(CONTENT.app[variantOf('app')], state?.sets ?? []);
  }

  function app(section, content, state, action, value) {
    let said = '';
    if (action === 'play') { const box = section.querySelector('.p-person'); return play(box, box.nextElementSibling); }
    if (action === 'tab') { state.tab = value; state.check = null; }
    else if (action === 'check') state.check = value === 'none' ? null : value;
    else if (action === 'step') { const [what, by] = value.split(':'); if (what === 'load') state.load = Math.max(0, state.load + Number(by) * content.inc); else state.reps = Math.min(30, Math.max(1, state.reps + Number(by))); said = what === 'load' ? state.load ? `${state.load} pounds` : 'No added weight' : `${state.reps} reps`; }
    else if (action === 'record' && state.sets.length < content.sets) { state.sets.push({reps: state.reps, load: state.load}); said = `Set ${state.sets.length} recorded.`; }
    else if (action === 'undo') { const set = state.sets.pop(); if (set) { state.reps = set.reps; state.load = set.load; said = `Set ${state.sets.length + 1} is open again.`; } }
    else return;
    // The screen keeps its height, so nothing under it moves.
    const screen = section.querySelector('.phone-screen');
    screen.style.minHeight = `${screen.offsetHeight}px`;
    swap(section, 'tabs', parts.appTabs(state.tab));
    const body = swap(section, 'app', parts.appBody(content, state));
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

  // The conversation itself is a live region, so its answers are read without help.
  function coach(section, content, state, action, value) {
    if (action === 'topic') Object.assign(state, {topic: Number(value), answer: null, applied: false});
    else if (action === 'reply') Object.assign(state, {answer: value === 'none' ? null : Number(value), applied: false});
    else if (action === 'apply') state.applied = true;
    else if (action === 'undo') state.applied = false;
    else return;
    press(section, 'topic', state.topic);
    const panel = swap(section, 'talk', parts.talkLog(content, state));
    if (action === 'apply') panel.querySelector('.t-change').classList.add('is-fresh');
  }

  function week(section, content, state, action, value) {
    let said = '';
    const keep = {count: state.count, days: state.days, moved: state.moved}, from = state.picked;
    if (action === 'count') { if (Number(value) === state.count) return; state.past.push(keep); state.count = Number(value); state.days = weekOf(content, state.count); state.moved = null; state.picked = null; said = `The week now has ${['', '', 'two', 'three', 'four'][state.count]} sessions.`; }
    else if (action === 'pick') state.picked = Number(value);
    else if (action === 'stay') state.picked = null;
    else if (action === 'to') {
      const moved = moveDay(state.days, state.picked, Number(value));
      if (!moved) return;
      state.past.push(keep); Object.assign(state, {days: moved.days, moved, picked: null});
      const near = beside(moved.days, moved.to);
      said = `${moved.days[moved.to]} is on ${DAYS[moved.to]} now. ${near === null ? 'The other days stay.' : `There is no free day between it and ${moved.days[near]}.`}`;
    } else if (action === 'undo' && state.past.length) { Object.assign(state, state.past.pop()); said = 'Put back as it was.'; }
    else return;
    press(section, 'count', state.count);
    if (action === 'undo') state.picked = null;
    const days = swap(section, 'days', parts.weekRow(state.days, state));
    // The day itself offers Undo after a move. The line here has it after a change of the number of days.
    swap(section, 'change', changeLine(said, state.past.length > 0 && !state.moved)); if (said) tell(said);
    const goal = {pick: `[data-do="to"]`, stay: `[data-do="pick"][data-value="${from}"]`, to: `[data-do="undo"]`, undo: '[data-do="pick"]'}[action];
    if (goal && (action !== 'undo' || !section.contains(document.activeElement))) days.querySelector(goal)?.focus({preventScroll: true});
  }

  function record(section, content, state, action, value) {
    if (action !== 'view') return;
    state.view = Number(value); press(section, 'view', value);
    swap(section, 'chart', parts.chart(content.views[state.view]));
  }

  const run = {day, app, coach, week, record};
  root.addEventListener('click', event => {
    const control = event.target.closest('[data-do]'), section = control?.closest('[data-w]');
    if (!section || control.disabled) return;
    const topic = section.dataset.w;
    run[topic]?.(section, CONTENT[topic][variantOf(topic)], stateOf(topic), control.dataset.do, control.dataset.value);
    if (topic === 'day' || topic === 'app') share();
  });
  let across = innerWidth;
  addEventListener('resize', () => { if (innerWidth === across) return; across = innerWidth; root.querySelectorAll('.phone-screen').forEach(screen => { screen.style.minHeight = ''; }); });
  return {forget: topic => { states.delete(topic); if (topic === 'app' || topic === 'record') share(); }};
}
