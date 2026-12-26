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

/** Speech and shelf plates travel in along a line, knock a little past their place and settle. */
function arrive(element, index) {
  if (calm.matches) return;
  const from = element.dataset.arrive === 'left' ? -1 : 1;
  element.animate([
    {transform: `translateX(${from * 90}px)`, easing: 'cubic-bezier(.3,.1,.6,1)'},
    {transform: `translateX(${from * -9}px)`, offset: .52, easing: 'ease-out'},
    {transform: `translateX(${from * 3}px)`, offset: .76, easing: 'ease-in-out'},
    {transform: 'none'}
  ], {duration: 520, delay: index * 70, fill: 'backwards'});
}
$$('.sx-asks,.sx-says,.sx-shelf').forEach(group => whenSeen(group, () => $$('[data-arrive]', group).forEach(arrive)));

// Hero: the whole session loads onto the bar, then every plate can be tapped.
const heroBar = mountBar($('.sx-hero-stage [data-sbar]')), pick = $('[data-pick]'), heroPerson = mountFigure($('.sx-hero-person .fig'));
heroPerson.rep({ms: 1100, count: 2});
const places = {warmup: 'session-start', squat: 'session-wheel', pull: 'session-row', push: 'session-press', carry: 'session-carry', cooldown: 'session-cool'};
heroBar.onSelect(id => {
  const item = buildSession().blocks.find(entry => entry.id === id);
  if (!item) return;
  const name = document.createElement('strong'), link = document.createElement('a');
  name.textContent = item.name;
  link.href = `#${places[id]}`; link.textContent = 'Go there';
  pick.replaceChildren(name, `, ${item.minutes} minutes. ${item.detail}. `, link);
  heroBar.knock(id); heroPerson.rep({ms: 700});
});

// Logging a set: the person does it, and a plate goes on the bar.
const wheel = $('[data-wheel]'), logButton = $('[data-wheel-add]', wheel), logList = $('[data-wheel-log]', wheel);
const lifter = mountFigure($('.sx-log-person .fig')), sets = mountSetBar($('[data-setbar]')), history = mountPegs($('.sx-cool-weeks [data-pegs]'));
const reading = unit => Number($(`[data-unit="${unit}"] [role=spinbutton]`, wheel).getAttribute('aria-valuenow'));
const summary = $('[data-summary]'), untouched = [...summary.childNodes].map(node => node.cloneNode(true));
let logged = [], counted = false;
const wheels = mountWheel(wheel);
whenSeen(wheel, () => wheels.roll(), '0px 0px -25% 0px');
logButton.addEventListener('click', () => {
  // The shared wheel has already handled this tap, so its list says what happened.
  if (!logList.children.length) { logged = []; sets.clear(); summary.replaceChildren(...untouched.map(node => node.cloneNode(true))); return; }
  const set = {reps: reading('reps'), kg: reading('kg')};
  logged.push(set); sets.add(set); lifter.rep({ms: 760, count: logged.length === 3 ? 2 : 1});
  if (logged.length < 3) logButton.textContent = `Log set ${logged.length + 1}`;
  const strong = document.createElement('strong');
  strong.textContent = `${logged.length} ${logged.length === 1 ? 'set' : 'sets'} of goblet squats`;
  summary.replaceChildren('You logged ', strong, `: ${logged.map(entry => `${entry.reps} at ${entry.kg} kg`).join(', ')}. Nice work.`);
  if (!counted) { counted = true; history.add(); }
});
new MutationObserver(() => lifter.setWeight(reading('kg'))).observe($('[data-unit="kg"] [role=spinbutton]', wheel), {attributeFilter: ['aria-valuenow']});

// Adapting: the same bar makes room whenever the shared sample session changes.
const scope = $('[data-session-scope]'), planBar = mountBar($('.sx-adapt-bar [data-sbar]'));
const backNote = $('[data-back]');
const carryTitle = $('[data-carry-title]'), carryText = $('[data-carry-text]'), carryCopy = [carryTitle.textContent, carryText.textContent];
new MutationObserver(() => {
  const session = buildSession({mode: 'strength', minutes: scope.dataset.minutes, equipment: scope.dataset.equipment});
  planBar.update(session);
  const back = 35 - session.minutes, wasHidden = backNote.hidden;
  backNote.hidden = back <= 0;
  if (back > 0) backNote.textContent = `${back} min given back`;
  if (back > 0 && wasHidden && !calm.matches) backNote.animate([{transform: 'translateX(70px)'}, {transform: 'translateX(-7px)', offset: .6}, {transform: 'none'}], {duration: 420, easing: 'ease-out'});
  const carry = session.blocks.find(item => item.id === 'carry'), moved = carry.change === 'moved';
  carryTitle.textContent = moved ? 'See you Friday.' : carryCopy[0];
  carryText.textContent = moved ? `You cut today to 20 minutes, so the ${carry.name.toLowerCase()} moved. Nothing lost.` : carry.change === 'swapped' ? `${carry.name}, ${carry.detail}. A swap that keeps the same purpose.` : carryCopy[1];
}).observe(scope, {attributeFilter: ['data-minutes', 'data-equipment']});
$$('.k-seg,.demo-tabs').forEach(slideChoice);
keepFocus($('[data-view=minute-options]', scope));
whenSeen($('.sx-adapt-bar'), () => planBar.load());
whenSeen($('.sx-cool-weeks [data-pegs]'), () => history.load());

// People move with the visitor's own scroll, and only while they are on screen.
// The clock steps aside whenever something you can press would sit under it.
const clockPill = $('.sx-clock'), pressable = $$('[data-wheel-add],.k-wheel-cols,.sx-says,.sx-adapt-tools');
const clockBar = mountBar($('.sx-clock [data-sbar]')), clockName = $('[data-clock-name]'), clockMinutes = $('[data-clock-minutes]');
const parts = $$('[data-from]').map(element => ({element, from: Number(element.dataset.from), to: Number(element.dataset.to), id: element.dataset.block}));
const names = Object.fromEntries(buildSession().blocks.map(item => [item.id, item.name]));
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
  const under = height - 72;
  clockPill.classList.toggle('is-aside', pressable.some(element => { const rect = element.getBoundingClientRect(); return rect.bottom > under && rect.top < height; }));
  const shown = `${now.id}${Math.round(minute)}`;
  if (shown !== clockShown) { clockShown = shown; clockName.textContent = names[now.id]; clockMinutes.textContent = String(Math.round(minute)); }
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
  }
  const end = close.getBoundingClientRect();
  if (end.top < height && end.bottom > 0) {
    // The last plate rolls exactly as far as it turns, and stops under the button.
    const run = -(1 - clamp((height - end.top) / Math.min(end.height, height * .95))) * close.clientWidth * .62;
    roller.style.transform = `translateX(${run}px) rotate(${run / (roller.offsetWidth / 2)}rad)`;
  }
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
addEventListener('scroll', queue, {passive: true});
addEventListener('resize', queue);
follow();

// The last person breathes slowly for a few breaths, then rests.
const sitter = mountFigure($('.sx-cool-person .fig'));
whenSeen($('.sx-cool-person'), () => sitter.rep({ms: 5200, count: 3}));
