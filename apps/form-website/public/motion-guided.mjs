// Start Where You Are: one unhurried line runs through the page and the marker on it is you.
// It moves only as far as you have read, and a choice sends it on to its result.
import {calm, follow, onArrive, travel, tween} from './motion.mjs';
import {BASE, buildSession, barSegments} from './session-model.mjs';

const $ = selector => document.querySelector(selector), $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* Puts a marker a share of the way along a path and inks the path behind it. */
function walker(path, marker) {
  const length = path.getTotalLength();
  return share => {
    const point = path.getPointAtLength(length * share);
    path.setAttribute('stroke-dasharray', `${share.toFixed(4)} 2`);
    marker.setAttribute('transform', `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);
  };
}

const route = $('[data-route]');
if (route) {
  const walk = walker(route.querySelector('[data-route-walked]'), route.querySelector('[data-route-you]'));
  const stops = $$('[data-route-stop]', route), labels = $$('.guided-route-labels li');
  const start = scrollY + route.getBoundingClientRect().top;
  follow(route, share => {
    walk(share);
    const reached = share > .985 ? 2 : share > .5 ? 1 : 0;
    stops.forEach((stop, index) => stop.classList.toggle('is-reached', index < reached));
    labels.forEach((label, index) => label.classList.toggle('is-here', index === reached));
  }, {measure: rect => { const from = Math.min(start, innerHeight * .72); return (from - rect.top) / (from - innerHeight * .12); }, settle: 160});
}

/* Each thread is walked on the way to its step, and the step lights up when you get there. */
const threads = $$('[data-thread]').map(svg => {
  const marker = svg.querySelector('[data-thread-you]'), step = svg.nextElementSibling.querySelector('.guided-step');
  marker.removeAttribute('cx'); marker.removeAttribute('cy');
  const walk = walker(svg.querySelector('[data-thread-walked]'), marker);
  const state = {walk, share: 0, busy: false, step};
  const show = share => { state.share = share; if (state.busy) return; walk(share); step.classList.toggle('is-reached', share > .97); };
  follow(svg, show, {measure: (rect, height) => travel(rect, height, {enter: .94, leave: .62}), settle: 140});
  state.show = show;
  return state;
});

/* A choice runs down the line to the result it changes. */
const result = $('.guided-result'), next = threads[1];
let stop = () => {};
for (const choice of $$('.guided-choice')) choice.addEventListener('click', () => {
  if (calm() || !next) return;
  stop(); next.busy = true; next.step.classList.remove('is-reached');
  stop = tween(620, share => next.walk(share), {done: () => {
    next.busy = false; next.walk(1); next.step.classList.add('is-reached');
    result.animate([{transform: 'none'}, {transform: 'translateY(7px)', offset: .3}, {transform: 'none'}], {duration: 420, easing: 'cubic-bezier(.3,1.3,.5,1)'});
  }});
});

/* The amber edge moves from the old card to the new one. */
const cards = $('.guided-choices');
if (cards) {
  const edge = document.createElement('span'); edge.className = 'guided-edge'; edge.setAttribute('aria-hidden', 'true');
  const place = () => { const on = cards.querySelector('[aria-pressed=true]'); edge.hidden = !on; if (on) { edge.style.height = `${on.offsetHeight - 36}px`; edge.style.transform = `translateY(${on.offsetTop + 18}px)`; } };
  cards.append(edge); cards.classList.add('has-edge'); place();
  new MutationObserver(place).observe(cards, {subtree: true, attributes: true, attributeFilter: ['aria-pressed']});
  new ResizeObserver(place).observe(cards);
}

/* "Here is what would change": the bar arrives as the full plan and reshapes into the choice. */
const full = Object.fromEntries(barSegments(buildSession(BASE)).map(segment => [segment.id, segment.minutes]));
onArrive($$('.guided-result .k-bar'), (bar, play) => {
  if (!play) return;
  const segments = [...bar.children], own = segments.map(segment => segment.style.flexGrow);
  segments.forEach(segment => { segment.style.transition = 'none'; segment.style.flexGrow = full[segment.dataset.id] ?? 0; });
  bar.getBoundingClientRect();
  setTimeout(() => segments.forEach((segment, index) => { if (!segment.isConnected) return; segment.style.transition = ''; if (segment.style.flexGrow === String(full[segment.dataset.id] ?? 0)) segment.style.flexGrow = own[index]; }), 420);
});

/* The last three ideas hang on one thread. */
const process = $('[data-process]');
if (process) {
  const items = $$('li', process);
  follow(process, share => {
    process.style.setProperty('--p', share.toFixed(4));
    items.forEach((item, index) => item.classList.toggle('is-reached', share >= index / (items.length - 1) - .02));
  }, {measure: (rect, height) => (height * .72 - rect.top) / Math.max(1, rect.height - 60)});
}
