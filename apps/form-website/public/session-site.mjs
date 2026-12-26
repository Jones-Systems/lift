// Home page behaviour for Your Session. The page reads and works without this file: it only
// moves the people, loads the plates and keeps the session clock. Nothing is stored or sent.
import {buildSession} from './session-model.mjs';
import {mountFigure, STRIDE} from './session-figure.mjs';
import {mountBar, mountPegs, mountSetBar} from './session-bar.mjs';
import {keepFocus, mountWheel, slideChoice} from './session-wheel.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function whenSeen(element, run, margin = '0px 0px -12% 0px') {
  if (!element) return;
  if (!('IntersectionObserver' in window)) return run();
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect(); run();
  }, {rootMargin: margin});
  observer.observe(element);
}

/** Tags and shelf plates slide the last stretch as they come up over the edge, knock and settle. */
function arrive(element, index) {
  if (calm.matches) return;
  const from = (element.dataset.arrive === 'left' ? -1 : 1) * (innerWidth < 700 ? 26 : 90);
  element.animate([
    {transform: `translateX(${from}px)`, easing: 'cubic-bezier(.3,.1,.6,1)'},
    {transform: `translateX(${from * -.1}px)`, offset: .52, easing: 'ease-out'},
    {transform: `translateX(${from * .03}px)`, offset: .76, easing: 'ease-in-out'},
    {transform: 'none'}
  ], {duration: 520, delay: index * 70, fill: 'backwards'});
}
// Set off at the very first pixel, so nothing is seen in place and then moved away.
$$('.sx-asks,.sx-says,.sx-shelf').forEach(group => whenSeen(group, () => $$('[data-arrive]', group).forEach(arrive), '0px'));

/** Plays a short demonstration once, only while it is on screen. The first touch or key ends it for good. */
function showOnce(area, steps, {every, wait = 1500, touch = area, finish}) {
  if (calm.matches || !('IntersectionObserver' in window)) return;
  let timer = 0, at = 0, ended = false;
  const end = event => {
    if (ended) return;
    ended = true; clearTimeout(timer); observer.disconnect(); finish?.(Boolean(event));
  };
  const next = () => {
    if (ended) return;
    if (at >= steps.length) return end();
    steps[at++](); timer = setTimeout(next, every);
  };
  const observer = new IntersectionObserver(entries => {
    clearTimeout(timer);
    if (entries.at(-1).isIntersecting) timer = setTimeout(next, at ? every : wait);
    else if (at) end();
  }, {threshold: .35});
  observer.observe(area);
  for (const type of ['pointerdown', 'keydown', 'focusin']) touch.addEventListener(type, end, {capture: true, once: true});
}

// Hero: pick any plate, or any line of the workout, and the person and the app screen change with it.
const hero = $('.sx-hero'), heroBar = mountBar($('.sx-hero-stage [data-sbar]'));
const people = Object.fromEntries($$('[data-person]', hero).map(element => [element.dataset.person, {element, figure: mountFigure($('.fig', element))}]));
let shownMove = 'squat';
function showMove(id) {
  const changed = id !== shownMove;
  shownMove = id;
  for (const [key, {element}] of Object.entries(people)) element.hidden = key !== id;
  for (const scene of $$('[data-scene]', hero)) scene.hidden = scene.dataset.scene !== id;
  for (const row of $$('[data-row]', hero)) row.setAttribute('aria-pressed', String(row.dataset.row === id));
  heroBar.select(id);
  people[id].figure.rep(id === 'cooldown' ? {ms: 1500} : id === 'carry' ? {ms: 1000, count: 2} : {ms: 1100});
  if (changed && !calm.matches) $(`[data-scene="${id}"]`, hero).animate([{transform: 'translateX(34px)'}, {transform: 'translateX(-4px)', offset: .6}, {transform: 'none'}], {duration: 360, easing: 'ease-out'});
}
heroBar.onSelect(showMove);
for (const row of $$('[data-row]', hero)) row.addEventListener('click', () => { showMove(row.dataset.row); heroBar.knock(row.dataset.row); });
people.squat.figure.rep({ms: 1100, count: 2});
showOnce(hero, ['pull', 'push', 'carry', 'cooldown', 'warmup', 'squat'].map(id => () => { showMove(id); heroBar.knock(id); }), {every: 1700, wait: 2400});

// Logging a set: the person does it, and a plate goes on the bar. Three sets make a session for the week.
const wheel = $('[data-wheel]'), logButton = $('[data-wheel-add]', wheel), logList = $('[data-wheel-log]', wheel);
const lifter = mountFigure($('.sx-log-person .fig')), sets = mountSetBar($('[data-setbar]')), history = mountPegs($('.sx-cool-weeks [data-pegs]'));
const reading = unit => Number($(`[data-unit="${unit}"] [role=spinbutton]`, wheel).getAttribute('aria-valuenow'));
const summary = $('[data-summary]'), untouched = [...summary.childNodes].map(node => node.cloneNode(true));
let logged = [], counted = false;
const wheels = mountWheel(wheel);
whenSeen(wheel, () => wheels.roll(), '0px 0px -25% 0px');
logButton.addEventListener('click', () => {
  // The shared wheel has already handled this tap, so its list says what happened.
  if (!logList.children.length) {
    logged = []; sets.clear();
    if (counted) { counted = false; history.remove(); }
    summary.replaceChildren(...untouched.map(node => node.cloneNode(true)));
    return;
  }
  const set = {reps: reading('reps'), kg: reading('kg')};
  logged.push(set); sets.add(set); lifter.rep({ms: 760, count: logged.length === 3 ? 2 : 1});
  if (logged.length < 3) logButton.textContent = `Log set ${logged.length + 1}`;
  const strong = document.createElement('strong');
  strong.textContent = `${logged.length} ${logged.length === 1 ? 'set' : 'sets'} of goblet squats`;
  summary.replaceChildren('You logged ', strong, `: ${logged.map(entry => `${entry.reps} at ${entry.kg} kg`).join(', ')}. Nice work.`);
  if (logged.length === 3 && !counted) { counted = true; history.add(); }
});
new MutationObserver(() => lifter.setWeight(reading('kg'))).observe($('[data-unit="kg"] [role=spinbutton]', wheel), {attributeFilter: ['aria-valuenow']});

// Adapting: one sample session feeds the bar, the app screen, the clock and everything further down the page.
const scope = $('[data-session-scope]'), planBar = mountBar($('.sx-adapt-bar [data-sbar]')), clockBar = mountBar($('.sx-clock [data-sbar]'));
const backNote = $('[data-back]'), carrySection = $('.sx-carry'), friday = $('[data-friday]'), fridayPlate = $('i', friday);
const carryTitle = $('[data-carry-title]'), carryText = $('[data-carry-text]'), carryCopy = [carryTitle.textContent, carryText.textContent];
const parts = $$('[data-from]').map(element => ({element, id: element.dataset.block, time: $('.sx-time strong', element), from: 0, to: 0, name: ''}));
function keepTime(session) {
  let minute = 0;
  for (const item of session.blocks) {
    const part = parts.find(entry => entry.id === item.id), from = minute;
    minute += item.minutes;
    if (!part) continue;
    Object.assign(part, {from, to: minute, name: item.name});
    if (item.minutes) part.time.textContent = String(item.minutes);
  }
  $('[data-clock-total]').textContent = String(session.minutes);
}
keepTime(buildSession());
new MutationObserver(() => {
  const session = buildSession({mode: 'strength', minutes: scope.dataset.minutes, equipment: scope.dataset.equipment});
  planBar.update(session); clockBar.update(session); keepTime(session);
  const back = 35 - session.minutes, wasHidden = backNote.hidden;
  backNote.hidden = back <= 0;
  if (back > 0) backNote.textContent = `${back} min given back`;
  if (back > 0 && wasHidden && !calm.matches) backNote.animate([{transform: 'translateX(70px)'}, {transform: 'translateX(-7px)', offset: .6}, {transform: 'none'}], {duration: 420, easing: 'ease-out'});
  const carry = session.blocks.find(item => item.id === 'carry'), moved = carry.change === 'moved', unloaded = session.equipment === 'bodyweight';
  friday.hidden = !moved;
  carrySection.classList.toggle('is-moved', moved);
  carrySection.classList.toggle('is-unloaded', unloaded);
  carryTitle.textContent = moved ? 'See you Friday.' : unloaded ? 'Last one. Just you and the stairs.' : carryCopy[0];
  carryText.textContent = moved ? `You cut today to 20 minutes, so the ${carry.name.toLowerCase()} is waiting on Friday.` : carry.change === 'swapped' ? `${carry.name}, ${carry.detail}. A swap that keeps the same purpose.` : carryCopy[1];
  queue();
}).observe(scope, {attributeFilter: ['data-minutes', 'data-equipment']});
$$('.k-seg,.demo-tabs').forEach(slideChoice);
keepFocus($('[data-view=minute-options]', scope));
whenSeen($('.sx-cool-weeks [data-pegs]'), () => history.load());

// The situations play through once, so the plan is seen changing before anyone has to try it.
const begin = $('.sx-say-begin'), planStatus = $('[data-status]', scope), firstStatus = planStatus.textContent;
begin.setAttribute('aria-pressed', 'false');
begin.addEventListener('click', () => {
  begin.setAttribute('aria-pressed', 'true');
  planStatus.textContent = 'The whole sample session: 35 minutes, in order.';
  planBar.load();
});
let playing = false;
showOnce($('.sx-adapt-stage'), [
  () => { playing = true; planStatus.setAttribute('aria-live', 'off'); $('.sx-say-less').click(); },
  () => $('.sx-say-home').click()
], {every: 3000, touch: scope, finish(taken) {
  if (!playing) return;
  // A visitor who joins in carries on from what they see: resetting now would pull the button from under their tap.
  if (!taken) { $('[data-reset]', scope).click(); begin.setAttribute('aria-pressed', 'false'); planStatus.textContent = firstStatus; }
  planStatus.setAttribute('aria-live', 'polite');
}});

// The clock shows itself while you scroll, then drops out of the way of the words.
const clockPill = $('.sx-clock'), clockName = $('[data-clock-name]'), clockMinutes = $('[data-clock-minutes]'), walk = $('.sx-walk');
const pressable = $$('[data-wheel-add],.k-wheel-cols,.sx-says,.sx-adapt-tools');
let clockTimer = 0, scrolling = false;
clockPill.classList.add('is-aside');
addEventListener('scroll', () => {
  scrolling = true; clearTimeout(clockTimer);
  clockTimer = setTimeout(() => { scrolling = false; clockPill.classList.add('is-aside'); }, 900);
}, {passive: true});

// People move with the visitor's own scroll, and only while they are on screen.
const scrubbed = $$('[data-scrub]').map(element => ({element, figure: mountFigure($('.fig', element)), reps: element.dataset.scrub === 'hinge' ? 2 : 2.5}));
const lane = $('[data-carry]'), walker = $('.sx-carry-person', lane), walking = mountFigure($('.fig', walker));
const close = $('.sx-close'), roller = $('.sx-close-bar i');
let queued = false, clockShown = '';
function follow() {
  queued = false;
  const height = innerHeight, middle = height * .55;
  let now = parts[0];
  for (const part of parts) if (part.element.getBoundingClientRect().top <= middle) now = part;
  const box = now.element.getBoundingClientRect(), minute = now.from + (now.to - now.from) * clamp((middle - box.top) / box.height);
  clockBar.progress(minute);
  const under = height - 72, stretch = walk.getBoundingClientRect();
  clockPill.classList.toggle('is-aside', !scrolling || stretch.top > height * .5 || stretch.bottom < height || pressable.some(element => { const rect = element.getBoundingClientRect(); return rect.bottom > under && rect.top < height; }));
  const shown = `${now.name}${Math.round(minute)}`;
  if (shown !== clockShown) { clockShown = shown; clockName.textContent = now.name; clockMinutes.textContent = String(Math.round(minute)); }
  if (calm.matches) return;
  for (const {element, figure, reps} of scrubbed) {
    const rect = element.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > height) continue;
    const travel = clamp((height - rect.top) / (height + rect.height));
    figure.pose((1 - Math.cos(travel * reps * Math.PI * 2)) / 2);
  }
  const rect = lane.getBoundingClientRect();
  if (rect.bottom > 0 && rect.top < height) {
    const travel = clamp((height - rect.top) / (height + rect.height)), width = lane.clientWidth, person = walker.clientWidth;
    const x = -person * .4 + travel * (width - person * .2);
    walker.style.transform = `translateX(${x}px)`;
    walking.pose(x / (person * STRIDE));
    if (!friday.hidden) {
      // The plate that moved rolls over to wait by its sign.
      const run = -(1 - clamp(travel * 1.7)) * width * .7;
      fridayPlate.style.transform = `translateX(${run}px) rotate(${run / (fridayPlate.offsetWidth / 2)}rad)`;
    }
  }
  const end = close.getBoundingClientRect();
  if (end.top < height && end.bottom > 0) {
    // The last plate rolls exactly as far as it turns, and stops under the button.
    const run = -(1 - clamp((height - end.top) / Math.min(end.height, height * .95))) * close.clientWidth * .62;
    roller.style.transform = `translateX(${run}px) rotate(${run / (roller.offsetWidth / 2)}rad)`;
  }
}
function queue() { if (!queued) { queued = true; requestAnimationFrame(follow); } }
addEventListener('scroll', queue, {passive: true});
addEventListener('resize', queue);
follow();

// The last person breathes slowly for a few breaths, then rests.
const sitter = mountFigure($('.sx-cool-person .fig'));
whenSeen($('.sx-cool-person'), () => sitter.rep({ms: 5200, count: 3}));
