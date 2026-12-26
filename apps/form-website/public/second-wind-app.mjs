// The Form app on a phone, drawn from the app's own Today, Plan, Workout and Progress screens.
// The same functions make the page on the server and every change in the browser. All data is the
// site's one fictional example. Nothing is saved or sent.
import {buildSession, EQUIPMENT} from './session-model.mjs';
import {figure, play} from './second-wind-figure.mjs';
import {calm} from './second-wind-breeze.mjs';

const esc = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
const glyphs = {
  today: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  plan: 'M5 6h14v14H5zM5 10h14M9 3.5V7M15 3.5V7',
  workout: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10',
  progress: 'M5 20v-6M10 20V9M15 20v-8M20 20V5',
  coach: 'M5 5h14v11h-8l-4 4v-4H5z'
};
const tabs = [['today', 'Today'], ['plan', 'Plan'], ['workout', 'Workout'], ['coach', 'Coach'], ['progress', 'Progress']];
const tabbar = current => `<div class="sw-app-tabs" aria-hidden="true">${tabs.map(([id, name]) => `<span${id === current ? ' class="is-on"' : ''}><svg viewBox="0 0 24 24"><path d="${glyphs[id]}"/></svg>${name}</span>`).join('')}</div>`;
const screen = (id, title, aside, body) => `<div class="sw-app sw-app-${id}"><div class="sw-app-body"><p class="sw-app-bar"><strong>${esc(title)}</strong><span>${esc(aside)}</span></p>${body}</div>${tabbar(id)}</div>`;

const moveOf = {squat: 'squat', pull: 'row', push: 'press', carry: 'carry'};
const lifts = session => session.blocks.filter(block => block.minutes && (moveOf[block.id] || block.id === 'single'));
const facts = session => session.mode === 'calm' ? `${session.minutes} minutes · ${session.blocks.length} parts · nothing needed` : `${session.minutes} minutes · ${lifts(session).length} movements · ${EQUIPMENT[session.equipment].label.toLowerCase()}`;
const DAYS = [['mon', 'M', 'Monday'], ['tue', 'T', 'Tuesday'], ['wed', 'W', 'Wednesday'], ['thu', 'T', 'Thursday'], ['fri', 'F', 'Friday'], ['sat', 'S', 'Saturday'], ['sun', 'S', 'Sunday']];
/** Which days hold strength in the example week. On a calmer Wednesday, strength moves to Thursday. */
export const weekFor = state => ({mon: 'done', wed: state.mode === 'calm' ? 'calm' : 'strength', ...(state.mode === 'calm' ? {thu: 'strength'} : {}), fri: 'strength'});
const strip = (state, day) => { const week = weekFor(state); return `<div class="sw-app-week" aria-hidden="true">${DAYS.map(([id, letter]) => `<span class="${[week[id] ? `is-${week[id]}` : '', id === day ? 'is-on' : ''].join(' ').trim()}"><b>${letter}</b><i></i></span>`).join('')}</div>`; };
const pieces = session => { const longest = Math.max(...session.blocks.map(block => block.minutes)); return `<ul class="sw-app-pieces${session.blocks.length > 6 ? ' is-long' : ''}">${session.blocks.map(block => `<li data-id="${block.id}" class="${block.minutes ? '' : 'is-moved'}" style="--long:${block.minutes / longest}"><i></i><b>${block.minutes || '→'}</b><span>${esc(block.name)}<small>${esc(block.detail)}</small></span></li>`).join('')}</ul>`; };

export const screens = {
  today(state) {
    const session = buildSession(state);
    return screen('today', 'form', session.day, `<p class="sw-app-big">Let’s make room to move.</p>${figure(session.mode === 'calm' ? 'stand' : 'squat', {bare: state.equipment === 'bodyweight'})}<div class="sw-app-card"><strong>${esc(session.title)}</strong><span>${esc(facts(session))}</span></div><p class="sw-app-go">Start ${session.minutes}-minute workout</p><p class="sw-app-sub"><strong>This week</strong><span>1 of 3 workouts recorded</span></p>${strip(state, 'wed')}`);
  },
  plan(state, {day = 'wed'} = {}) {
    const week = weekFor(state), kind = week[day], name = DAYS.find(([id]) => id === day)[2];
    // Only the changed day follows the visitor's choice. The other training days keep the full session.
    const own = day === 'wed' || (kind === 'strength' && state.equipment !== 'dumbbells');
    const session = buildSession(day === 'wed' ? state : {mode: 'strength', minutes: 35, equipment: state.equipment});
    const next = DAYS.slice(DAYS.findIndex(([id]) => id === day) + 1).find(([id]) => week[id]);
    const carried = day === 'fri' && state.mode !== 'calm' && Number(state.minutes) === 20;
    const body = !kind
      ? `<div class="sw-app-rest">${figure('stand')}<p class="sw-app-mid">${name} is a rest day.</p><p>${next ? `Your next session is ${next[2]}.` : 'A new week starts on Monday.'}</p></div>`
      : `<p class="sw-app-mid">${esc(session.title)}</p><p class="sw-app-meta">${kind === 'done' ? 'Recorded. ' : ''}${esc(facts(session))}</p>${carried ? '<p class="sw-app-note">Wednesday’s carry lands here too.</p>' : ''}${own && day === 'wed' && session.changed ? `<p class="sw-app-note">${esc(session.why.find(line => state.equipment !== 'dumbbells' && Number(state.minutes) === 35 && /^With /.test(line)) ?? session.why[0])}</p>` : ''}${pieces(session)}`;
    return screen('plan', 'Plan', name, `${strip(state, day)}${body}`);
  },
  workout(state, {move = 'squat', done = 1, live = false} = {}) {
    // A movement that was moved to Friday is shown there, in its full version.
    const today = buildSession({...state, mode: 'strength'}), moved = today.blocks.some(item => item.id === move && !item.minutes);
    const session = moved ? buildSession({...state, mode: 'strength', minutes: 35}) : today, block = session.blocks.find(item => item.id === move && item.minutes) ?? session.blocks.find(item => item.id === 'squat');
    const sets = Math.min(3, Number(block.detail.match(/^(\d+)/)?.[1] ?? 3)), reps = block.detail.match(/of (\d+)/)?.[1], logged = Math.min(done, sets);
    const chips = Array.from({length: sets}, (_, index) => `<span class="${index < logged ? 'is-done' : index === logged ? 'is-next' : ''}"><em>${index + 1}</em></span>`).join('');
    const loaded = state.equipment !== 'bodyweight';
    return screen('workout', 'Workout', moved ? 'Friday' : `${session.minutes} minutes`, `<p class="sw-app-mid">${esc(block.name)}</p><p class="sw-app-meta">${esc(block.role)} · ${esc(block.detail)}</p>${figure(moveOf[block.id], {bare: state.equipment === 'bodyweight'})}<div class="sw-app-chips"><small>Sets</small>${chips}</div><div class="sw-app-fields">${reps ? `<p><small>Reps</small><b>${reps}</b></p>` : '<p><small>Lengths</small><b>1</b></p>'}${loaded ? '<p><small>Weight, kg</small><b>12</b></p>' : '<p><small>Weight</small><b class="is-word">Yours</b></p>'}</div>${live ? '<button type="button" class="sw-app-go" data-app-set>' : '<p class="sw-app-go">'}${logged === sets ? 'Next movement' : `Confirm set ${logged + 1}`}${live ? '</button>' : '</p>'}`);
  },
  progress({weeks = [2, 3, 2]} = {}) {
    const most = Math.max(...weeks);
    return screen('progress', 'Progress', 'Example', `<p class="sw-app-big">Look what adds up.</p><p class="sw-app-stat"><b>${weeks.reduce((sum, value) => sum + value, 0)}</b> sessions in ${weeks.length} weeks</p><div class="sw-app-chart">${weeks.map((value, index) => `<p style="--tall:${value / most}"><b>${value}</b><i></i><small>Week ${index + 1}</small></p>`).join('')}</div><div class="sw-app-card"><strong>Full-body strength</strong><span>Monday · recorded</span></div>`);
  },
  note({title, lines = []}) {
    return screen('plan', 'Plan', 'Example', `<div class="sw-app-letter"><p class="sw-app-mid">${esc(title)}</p>${lines.map(line => `<p>${esc(line)}</p>`).join('')}</div>${figure('stand')}`);
  }
};

/** A phone holding one screen. The label says what the picture shows; it is a picture, so nothing in it takes focus. */
export const phone = (html, {label = 'Example app screen'} = {}) => `<div class="sw-phone" role="group" aria-label="${esc(label)}"><div class="sw-phone-glass" data-sw-glass>${html}</div></div>`;

/**
 * Makes the live "Confirm set" button of a workout screen work: the next mark fills and the person
 * does one repetition. Calls set(done, all) after each one and next() when the movement is finished.
 */
export function confirming(device, {set = () => {}, next = () => {}} = {}) {
  device.addEventListener('click', event => {
    const button = event.target.closest('[data-app-set]');
    if (!button) return;
    const screen = button.closest('.sw-app'), marks = [...screen.querySelectorAll('.sw-app-chips span')], filled = marks.filter(mark => mark.classList.contains('is-done')).length;
    if (filled === marks.length) { next(); return; }
    marks[filled].className = 'is-done is-just';
    if (marks[filled + 1]) marks[filled + 1].className = 'is-next';
    button.textContent = filled + 1 === marks.length ? 'Next movement' : `Confirm set ${filled + 2}`;
    play(screen.querySelector('.sw-figure'), 1);
    set(filled + 1, marks.length);
  });
}

/** Puts a new screen on a phone at once. The old one is blown off to the right like a sheet of paper. */
export function show(device, html, {move = true} = {}) {
  const glass = device.querySelector('[data-sw-glass]');
  for (const old of glass.querySelectorAll('.is-leaving')) old.remove();
  const before = glass.firstElementChild;
  const holder = document.createElement('div');
  holder.innerHTML = html; // Built by screens above from fixed, escaped example data.
  const after = holder.firstElementChild;
  glass.append(after);
  if (calm() || !move || !before || !before.animate) before?.remove();
  else {
    before.classList.add('is-leaving');
    before.setAttribute('aria-hidden', 'true');
    before.animate([{transform: 'none'}, {transform: 'translate(112%,-9%) rotate(9deg)'}], {duration: 460, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards'}).finished.then(() => before.remove(), () => before.remove());
    after.classList.add('is-fresh');
  }
  const person = after.querySelector('.sw-figure');
  if (person && move) play(person, 2);
  return after;
}
