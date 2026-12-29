// The working examples inside the sections. Each one keeps its own state in memory and shows a change where it happens.
import {CONTENT} from './content.mjs';
import {DAYS, moveDay, sessionAt, weekOf} from './model.mjs';
import {changeLine, parts, startState} from './views.mjs';

export function mountDemos(root, variantOf) {
  const states = new Map();
  const stateOf = topic => { if (!states.has(topic)) states.set(topic, startState[topic](variantOf(topic))); return states.get(topic); };
  let lastUse = 0;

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
    [...rows.children].forEach((row, index) => { if (was.rows[index]?.minutes !== now.rows[index].minutes) row.classList.add('is-fresh'); });
    swap(section, 'change', state.past.length ? changeLine(`Today is now ${state.minutes} minutes, not ${state.past.at(-1)}.`) : changeLine('Back to 35 minutes.', false));
    if (action === 'undo' && !state.past.length) section.querySelector(`[data-do="minutes"][data-value="${state.minutes}"]`).focus({preventScroll: true});
  }

  function app(section, content, state, action, value) {
    if (action === 'tab') state.tab = value;
    else if (action === 'step') { const [what, by] = value.split(':'); if (what === 'load') state.load = Math.max(0, state.load + Number(by) * content.inc); else state.reps = Math.min(30, Math.max(1, state.reps + Number(by))); }
    else if (action === 'record' && state.sets.length < content.sets) state.sets.push({reps: state.reps, load: state.load});
    else if (action === 'undo') { const set = state.sets.pop(); if (set) { state.reps = set.reps; state.load = set.load; } }
    else return;
    swap(section, 'tabs', parts.appTabs(state.tab));
    const body = swap(section, 'app', parts.appBody(content, state));
    if (action === 'record') body.querySelectorAll('.p-sets li')[state.sets.length - 1]?.classList.add('is-fresh');
  }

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
    const keep = {count: state.count, days: state.days, moved: state.moved};
    if (action === 'count') { if (Number(value) === state.count) return; state.past.push(keep); state.count = Number(value); state.days = weekOf(content, state.count); state.moved = null; said = `The week now has ${['', '', 'two', 'three', 'four'][state.count]} sessions.`; }
    else if (action === 'move') {
      const moved = moveDay(state.days, Number(value));
      if (!moved) return;
      state.past.push(keep); state.days = moved.days; state.moved = moved;
      said = `${moved.days[moved.to]} moved from ${DAYS[moved.from]} to ${DAYS[moved.to]}. The other days stay.`;
    } else if (action === 'undo' && state.past.length) { Object.assign(state, state.past.pop()); said = 'Put back as it was.'; }
    else return;
    press(section, 'count', state.count);
    const days = swap(section, 'days', parts.weekRow(state.days, action === 'undo' ? null : state.moved));
    swap(section, 'change', changeLine(said, state.past.length > 0));
    if (action === 'move') days.querySelector(`[data-value="${state.moved.to}"]`)?.focus({preventScroll: true});
    if (action === 'undo' && !section.contains(document.activeElement)) section.querySelector(`[data-do="count"][data-value="${state.count}"]`).focus({preventScroll: true});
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
    lastUse = performance.now();
    run[topic]?.(section, CONTENT[topic][variantOf(topic)], stateOf(topic), control.dataset.do, control.dataset.value);
  });
  return {forget: topic => states.delete(topic), get sinceUse() { return performance.now() - lastUse; }};
}
