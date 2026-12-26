// Still: the line of four parts, and the example week.
// The two `week…` functions are plain text builders shared with the static build, so the page
// says the same thing with and without a script. Everything below them is an enhancement.
import {buildSession} from './session-model.mjs';
import {arrive, onSession, reduced} from './still-motion.mjs';

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const TODAY = 2;

// The same fictional session the sample workspace shows for Monday and Friday (public/variations.mjs).
const sample = {title: 'Full-body dumbbells', minutes: 30, rows: [['Goblet squat', '3 × 8–10'], ['Dumbbell floor press', '3 × 8–10'], ['One-arm row', '3 × 10 each side'], ['Dead bug', '3 × 8 each side']].map(([name, detail]) => ({name, detail, sets: 3}))};
const rows = session => session.blocks.map(({name, detail, minutes}) => ({name, detail, minutes}));

/**
 * What each day of the fictional week holds, given today's (Wednesday's) session. `what` sits under the day,
 * `say` is the full version for screen readers, and the rest fills the app screen.
 */
export function weekDays(session) {
  const calm = session.mode === 'calm', moved = session.blocks.find(block => block.change === 'moved');
  const strength = {kind: 'strength', what: 'Strength', say: '30 minutes of strength', ...sample};
  const open = (lead, next) => ({kind: 'open', what: 'Open', say: 'open', title: 'Open', lead, next});
  const today = {kind: calm ? 'calm' : 'strength', what: 'Today', say: `today, ${session.minutes} minutes of ${calm ? 'mobility and breath' : 'strength'}`, tag: 'Today', title: session.title, minutes: session.minutes, rows: rows(session)};
  const full = buildSession({...session, mode: 'strength', minutes: 35});
  const week = [strength, open('A quiet day between two sessions.', `Wednesday, ${session.title.toLowerCase()}`), today,
    calm ? {kind: 'strength', what: 'Strength', say: 'strength, moved from Wednesday', tag: 'From Wednesday', title: full.title, minutes: full.minutes, rows: rows(full)} : open('Room to spare, in case Wednesday needs it.', 'Friday, full-body dumbbells'),
    moved ? {...strength, what: 'Strength + carry', say: `30 minutes of strength, and the ${moved.name.toLowerCase()} from Wednesday`, rows: [...sample.rows, {name: moved.name, detail: 'From Wednesday', arrived: true}]} : strength,
    open('Nothing planned. Do as you please.', 'Monday, full-body dumbbells'), open('A slow end to the week.', 'Monday, full-body dumbbells')];
  return week.map((day, index) => ({name: WEEK[index], ...day}));
}

/** One day as it could look in the app. Markup shared by the static page (Wednesday) and the browser (any day). */
export const dayScreen = day => `<div class="st-day-sky">${day.minutes ? `<i class="st-day-moon" style="--s:${Math.sqrt(day.minutes / 50).toFixed(3)}" aria-hidden="true"></i>` : ''}<p class="st-day-name">${day.name}${day.tag ? ` <span>${day.tag}</span>` : ''}</p><h3>${day.title}</h3>${day.minutes ? `<p class="st-day-min"><strong>${day.minutes}</strong> min</p>` : ''}</div>
  ${day.rows ? `<ol class="st-day-list">${day.rows.map((row, index) => `<li style="--i:${index};--p:${Math.sqrt((row.minutes || 5) / 8).toFixed(2)}"${row.arrived ? ' data-arrived' : row.minutes === 0 ? ' data-gone' : ''}><i aria-hidden="true"></i><span><strong>${row.name}</strong> <span>${row.detail}</span></span>${row.minutes ? `<b>${row.minutes} min</b>` : row.sets ? '<b class="st-day-sets" aria-hidden="true"><i></i><i></i><i></i></b>' : ''}</li>`).join('')}</ol>` : `<div class="st-day-open"><p><span>${day.lead}</span></p><p>Next: ${day.next}</p></div>`}`;

/** Two short sentences: what today became, and what that did to the rest of the week. */
export function weekNote(session) {
  const {mode, minutes, equipment} = session;
  if (mode === 'calm') return [`Wednesday becomes ${minutes} minutes of mobility and breath.`, 'Strength moves to Thursday.'];
  const where = {gym: ' at the gym', bodyweight: ' with no equipment', dumbbells: ''}[equipment];
  const carry = session.blocks.find(block => block.change === 'moved');
  if (carry) return [`Wednesday is ${minutes} minutes${where}, main lifts kept.`, `The ${carry.name.toLowerCase()} moves to Friday.`];
  if (session.changed) return [minutes === 50 ? `Wednesday grows to 50 minutes${where}.` : `Wednesday stays at ${minutes} minutes, now${where}.`, 'Nothing else in the week moves.'];
  return ['Strength on Monday, Wednesday and Friday.', 'The days between stay open.'];
}

/** The same sentences as markup. The `<b>` only keeps a number and its unit on one line. */
export const noteLines = lines => lines.map(line => `<span>${line.replace(/\d+ minutes/, '<b>$&</b>')}</span>`).join(' ');

/** How far along the line (0 to 1 of the scroll) each stop is reached. Matches `st-line-travel` in the stylesheet. */
const STOPS = [.12, .37, .62, .9];
const TRAVEL_SECONDS = 6;

/** Lets a mark act out its word once. The mark's drawn state is always its finished state. */
function act(part) {
  if (reduced()) return;
  part.classList.remove('is-moving'); void part.getBoundingClientRect(); part.classList.add('is-moving');
}

function line() {
  const stage = document.querySelector('[data-line]');
  if (!stage) return;
  const parts = [...stage.querySelectorAll('[data-part]')];
  const reach = part => { if (!('waiting' in part.dataset)) return; delete part.dataset.waiting; act(part); };
  for (const part of parts) part.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !('waiting' in part.dataset)) act(part); });
  if (reduced() || !('IntersectionObserver' in globalThis) || stage.getBoundingClientRect().top < innerHeight * .6) return;
  for (const part of parts) part.dataset.waiting = '';
  if (globalThis.CSS?.supports('animation-timeline: view()')) {
    // The light follows the scroll in CSS. This watches the same invisible line at 64% of the screen, so a
    // mark moves just as the light gets to it. The root reaches far above the screen: only that line counts.
    new IntersectionObserver(([entry]) => {
      parts.forEach((part, index) => { if (entry.intersectionRatio >= STOPS[index] - .005) reach(part); });
    }, {rootMargin: '99999px 0px -36% 0px', threshold: STOPS}).observe(stage);
  } else {
    arrive(stage, () => parts.forEach((part, index) => setTimeout(reach, STOPS[index] * TRAVEL_SECONDS * 1000, part)));
  }
}

function week() {
  const section = document.querySelector('[data-week]');
  if (!section) return;
  const arc = section.querySelector('.st-week-arc'), screen = section.querySelector('[data-week-screen]'), note = section.querySelector('[data-week-note]');
  const tabs = [...section.querySelectorAll('[role=tab]')];
  let days, shown = TODAY, stroll = [];

  function show(index, {live = true} = {}) {
    shown = index;
    tabs.forEach((tab, at) => { tab.setAttribute('aria-selected', String(at === index)); tab.tabIndex = at === index ? 0 : -1; });
    screen.setAttribute('aria-labelledby', tabs[index].id);
    arc.style.setProperty('--pick', index - 3);
    screen.dataset.kind = days[index].kind;
    if (live) screen.dataset.live = '';
    screen.innerHTML = dayScreen(days[index]);
  }
  // The first touch, key or change ends the stroll for good.
  const rest = () => { stroll?.forEach(clearTimeout); stroll = null; };

  onSession((session, {first}) => {
    days = weekDays(session);
    note.innerHTML = noteLines(weekNote(session));
    days.forEach((day, index) => { tabs[index].dataset.kind = day.kind; tabs[index].querySelector('.st-week-day-what').textContent = day.what; tabs[index].querySelector('.st-sr').textContent = `${day.name}: ${day.say}`; });
    if (first) return;
    rest(); show(TODAY); // every control changes Wednesday, so Wednesday is what the screen answers with
  });
  tabs.forEach((tab, index) => {
    const choose = () => { rest(); if (shown !== index) show(index); };
    tab.addEventListener('click', choose); tab.addEventListener('focus', choose);
    tab.addEventListener('keydown', event => {
      const to = {ArrowRight: (index + 1) % 7, ArrowLeft: (index + 6) % 7, Home: 0, End: 6}[event.key];
      if (to === undefined) return;
      event.preventDefault(); tabs[to].focus();
    });
  });
  // The page already announces session changes above, so the week only speaks when it is the part being used.
  section.addEventListener('focusin', () => note.setAttribute('aria-live', 'polite'));
  section.addEventListener('focusout', () => note.removeAttribute('aria-live'));
  // The shared script rebuilds the minute buttons after a tap; hand keyboard focus to the new one.
  section.addEventListener('click', event => {
    const minutes = event.target.closest('[data-set-minutes]')?.dataset.setMinutes;
    if (minutes) setTimeout(() => section.querySelector(`[data-set-minutes="${minutes}"]`)?.focus({preventScroll: true}));
  });
  // Changing Wednesday can change the height of the section above. Most browsers keep the page still by themselves;
  // this does it for the rest, so the moons stay where they were tapped.
  const above = section.previousElementSibling;
  if (above && 'ResizeObserver' in globalThis && !globalThis.CSS?.supports('overflow-anchor', 'auto')) {
    let height = above.offsetHeight, until = 0;
    section.addEventListener('click', event => { if (event.target.closest('[data-set-mode],[data-set-minutes]')) until = performance.now() + 1500; }, true);
    new ResizeObserver(() => {
      const change = above.offsetHeight - height;
      height += change;
      if (change && performance.now() < until) scrollBy({top: change, behavior: 'instant'});
    }).observe(above);
  }
  arrive(arc, undefined, {amount: .55});
  // Once, as the screen comes into view, the week walks from Monday up to today and stays there. On phones the
  // screen sits below the choices, so the sentence just above it gives the sign: the moons are still in view then.
  if (!reduced() && screen.getBoundingClientRect().top > innerHeight) {
    show(0, {live: false});
    section.addEventListener('pointerdown', rest, {once: true});
    const phone = matchMedia('(max-width:699px)').matches;
    arrive(phone ? note : screen, () => { if (stroll) stroll = [1, 2].map(step => setTimeout(() => stroll && show(step), step === 1 ? 1500 : 2700)); }, {amount: phone ? .9 : .4});
  }
}

export function start() { line(); week(); }
