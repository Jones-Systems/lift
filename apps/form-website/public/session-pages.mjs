// Movement for the inner pages. The pages are complete without it: this only sets
// people walking, lets rows of plates knock into place and answers taps.
import {buildSession} from './session-model.mjs';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
// Each helper loads on its own, so a problem with one leaves the rest of the page working.
const optional = path => import(path).catch(() => ({}));

if (!calm.matches && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('sp-js');
  const seen = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('is-in'); seen.unobserve(entry.target); }
  }, {threshold: .35});
  all('[data-line]').forEach(row => seen.observe(row));
}

/** Runs `frame` once per painted frame, only while the element is near the screen and the page is moving. */
function whileMoving(element, frame) {
  let near = false, queued = 0;
  const run = time => { queued = 0; if (frame(time) && near) ask(); };
  const ask = () => { if (!queued) queued = requestAnimationFrame(run); };
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting; if (near) ask(); }, {rootMargin: '20% 0px'}).observe(element);
  addEventListener('scroll', () => { if (near) ask(); }, {passive: true});
  addEventListener('resize', () => { if (near) ask(); }, {passive: true});
  return ask;
}

// A small push from a neighbour, added on top of whatever the plate is already doing.
const knock = (element, x, delay = 0) => element?.animate([{transform: 'none'}, {transform: `translateX(${x}px)`, offset: .26}, {transform: `translateX(${-x * .3}px)`, offset: .62}, {transform: 'none'}], {duration: calm.matches ? 0 : 340, delay, easing: 'ease-out', composite: 'add'});

optional('./session-figure.mjs').then(({mountFigure, STRIDE = .54}) => {
  if (!mountFigure) return;
  people(mountFigure, STRIDE);
  walk(mountFigure, STRIDE);
});

// Someone carrying a weight walks in from the left; the legs follow the distance the CSS has covered.
function walkIn(holder, rig, stride) {
  const arriving = holder.getAnimations?.()[0];
  if (!arriving || calm.matches) return false;
  const step = () => {
    rig.pose(new DOMMatrix(getComputedStyle(holder).transform).m41 / (holder.offsetWidth * stride) + .15);
    if (arriving.playState === 'running') requestAnimationFrame(step);
  };
  step();
  return true;
}

function people(mountFigure, stride) {
  const reps = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { reps.unobserve(entry.target); entry.target.dispatchEvent(new CustomEvent('greet')); }
  }, {threshold: .6});
  all('[data-person]').forEach((holder, index) => {
    const svg = holder.querySelector('svg');
    if (!svg) return;
    const rig = mountFigure(svg), move = holder.dataset.person;
    const walking = move === 'carry' && walkIn(holder, rig, stride);
    const go = () => rig.rep(move === 'breathe' ? {ms: 2600} : move === 'carry' ? {ms: 1100, count: 1} : {ms: 1000});
    if (!walking) holder.addEventListener('greet', () => setTimeout(go, 420 + (index % 3) * 180), {once: true});
    reps.observe(holder);
    const home = holder.closest('a, article, .sp-use-top, section');
    home?.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') go(); });
    home?.addEventListener('focusin', go);
  });
}

function walk(mountFigure, stride) {
  const section = document.querySelector('[data-walk]');
  if (!section) return;
  const stage = section.querySelector('.sp-walk-stage'), walker = section.querySelector('[data-walker]');
  const plates = all('[data-plate-for]', section), links = all('.sp-stop', section);
  const rig = mountFigure(walker.querySelector('svg'));
  let x = null, last = 0, wanted = null, passed = -1;
  const room = () => stage.clientWidth - walker.offsetWidth * .8;
  const beside = index => plates[index].offsetLeft + plates[index].parentElement.offsetLeft + plates[index].firstElementChild.offsetWidth - walker.offsetWidth * .28;
  const ask = whileMoving(section, time => {
    const box = stage.getBoundingClientRect(), top = box.top + scrollY, screen = innerHeight;
    const from = Math.max(0, top - screen * .72), to = Math.max(from + 260, top + box.height - screen * .34);
    const home = beside(0);
    const goal = wanted ?? home + (Math.min(beside(4), room()) - home) * clamp((scrollY - from) / (to - from), 0, 1);
    if (x === null) x = calm.matches ? goal : new DOMMatrix(getComputedStyle(walker).transform).m41;
    const gone = Math.min(48, time - last || 16); last = time;
    const away = goal - x, speed = Math.max(90, stage.clientWidth * .55) * gone / 1000;
    x = calm.matches ? goal : x + clamp(away * .14, -speed, speed);
    if (Math.abs(goal - x) < .4) x = goal;
    walker.style.transform = `translateX(${x}px)`;
    rig.pose(x / (walker.offsetWidth * stride) + .15);
    const now = plates.reduce((found, plate, index) => x + walker.offsetWidth * .5 > plate.offsetLeft + plate.parentElement.offsetLeft ? index : found, -1);
    if (now !== passed) {
      // While the plates are still sliding on, passing one must not disturb it.
      if (!calm.matches && time > 1500) hop(plates[Math.max(now, passed)]);
      passed = now;
    }
    return x !== goal;
  });
  const hop = plate => plate?.firstElementChild.animate([{transform: 'none'}, {transform: 'translateY(-14px) rotate(-2deg)', offset: .32, easing: 'ease-in'}, {transform: 'translateY(0)', offset: .62}, {transform: 'translateY(-3px)', offset: .78}, {transform: 'none'}], {duration: 460, easing: 'ease-out'});
  addEventListener('scroll', () => { wanted = null; }, {passive: true});
  plates.forEach((plate, index) => plate.addEventListener('click', () => { hop(plate); links[index].click(); }));
  links.forEach((link, index) => {
    const visit = () => { wanted = beside(index); hop(plates[index]); ask(); };
    link.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') visit(); });
    link.addEventListener('focus', visit);
  });
}

const lengths = document.querySelector('[data-lengths]');
if (lengths) optional('./session-bar.mjs').then(({mountBar}) => {
  const bar = mountBar?.(lengths.querySelector('[data-sbar]')), why = lengths.querySelector('[data-length-why]'), change = lengths.querySelector('[data-length-change]');
  const buttons = all('[data-length]', lengths);
  buttons.forEach(button => button.addEventListener('click', () => {
    const session = buildSession({mode: 'strength', equipment: 'dumbbells', minutes: Number(button.dataset.length)});
    buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    const label = document.createElement('strong');
    label.textContent = `${session.label}:`;
    change.replaceChildren(label, ` ${session.trimmed.join('. ')}`);
    why.textContent = session.why[0];
    bar?.update(session);
  }));
  if (!bar || calm.matches) return;
  new IntersectionObserver((entries, watch) => { if (entries.some(entry => entry.isIntersecting)) { watch.disconnect(); bar.load(); } }, {threshold: .3}).observe(lengths.querySelector('[data-sbar]'));
});

// Logging a sample set throws a plate on a small bar above the total. It reads the sample's own
// buttons, so the two can never disagree, and it goes when the sample resets.
const sample = document.querySelector('[data-demo-exercises]');
if (sample) {
  const bar = document.createElement('div'), rod = document.createElement('b');
  bar.className = 'sp-tally'; rod.className = 'sp-rod'; bar.setAttribute('aria-hidden', 'true'); bar.append(rod);
  sample.after(bar);
  let on = [];
  const puff = x => [[-15, -17], [2, -25], [17, -14], [-9, 15]].forEach(([dx, dy], index) => {
    const dust = document.createElement('i');
    dust.className = 'sp-puff'; bar.append(dust);
    dust.animate([{transform: `translate(${x}px,-6px) scale(.4)`, opacity: .95}, {transform: `translate(${x + dx}px,${dy}px) scale(${1.3 + index * .2})`, opacity: 0}], {duration: 460, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both'}).finished.finally(() => dust.remove());
  });
  const load = movement => {
    const plate = document.createElement('i'), place = on.length;
    plate.className = `sp-plate sp-${['red', 'amber', 'blue', 'green'][movement % 4]}`;
    plate.style.setProperty('--n', place);
    bar.append(plate);
    const step = plate.offsetWidth + 5;
    on.push({movement, plate});
    if (calm.matches) return;
    plate.animate([{transform: `translateX(${bar.clientWidth - place * step}px)`, easing: 'cubic-bezier(.3,.35,.6,1)'}, {transform: 'none', offset: .62}, {transform: 'translateX(3px)', offset: .78}, {transform: 'none'}], {duration: 380});
    on.slice(0, -1).reverse().forEach((entry, index) => knock(entry.plate, -5 / (index + 1), 230 + index * 18));
    setTimeout(() => puff(place * step), 230);
  };
  const clear = () => on.splice(0).reverse().forEach(({plate}, index) => {
    if (calm.matches) return plate.remove();
    plate.animate([{transform: 'none'}, {transform: `translateX(${bar.clientWidth}px)`}], {duration: 380, delay: index * 30, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both'}).finished.finally(() => plate.remove());
  });
  const read = () => {
    const sets = [...sample.children].map(row => Number(/(\d+) of 3/.exec(row.querySelector('button')?.getAttribute('aria-label') ?? '')?.[1] ?? 0));
    if (sets.reduce((sum, count) => sum + count, 0) < on.length) clear();
    sets.forEach((count, movement) => { for (let have = on.filter(entry => entry.movement === movement).length; have < count; have++) load(movement); });
  };
  new MutationObserver(read).observe(sample, {childList: true});
}

// Reading slides one plate per part of the article along the bar until it sits beside the last.
const progress = document.querySelector('[data-progress]');
if (progress) {
  document.documentElement.classList.add('sp-js');
  const article = document.querySelector('.sp-article-body'), parts = all('section', article).slice(0, progress.querySelectorAll('.sp-plate').length);
  const plates = all('.sp-plate', progress), contents = all('nav a', article), seated = plates.map(() => false);
  whileMoving(article, () => {
    const line = innerHeight * .72, width = progress.clientWidth;
    progress.classList.toggle('is-on', article.getBoundingClientRect().top < innerHeight * .4 && article.getBoundingClientRect().bottom > innerHeight * .3);
    let current = 0;
    parts.forEach((part, index) => {
      const box = part.getBoundingClientRect(), read = clamp((line - box.top) / box.height, 0, 1);
      if (box.top < innerHeight * .45) current = index;
      const slot = 26 + index * 19;
      plates[index].style.translate = `${slot + (width - slot) * (1 - read)}px 0`;
      if (read === 1 && !seated[index]) { knock(plates[index], 3); knock(plates[index - 1], -4); }
      seated[index] = read === 1;
    });
    contents.forEach((link, index) => { if (index === Math.min(current, contents.length - 1)) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); });
    return false;
  });
}

// The lead article's week: one session hops over to the next day, and the week still stands.
const week = document.querySelector('[data-week]');
if (week && !calm.matches) {
  const moving = week.querySelector('[data-week-move]');
  let day = 0, flying = null;
  const hop = () => {
    if (flying?.playState === 'running') return;
    const from = day * 62, to = (day = 1 - day) * 62, at = (x, y) => `translate(${x}px,${y}px)`;
    flying = moving.animate([{transform: at(from, 0)}, {transform: at(from, -104), offset: .34, easing: 'ease-in-out'}, {transform: at(to, -104), offset: .6, easing: 'cubic-bezier(.6,0,1,.7)'}, {transform: at(to, 0), offset: .84, easing: 'ease-out'}, {transform: at(to, -7), offset: .92, easing: 'ease-in'}, {transform: at(to, 0)}], {duration: 1100, easing: 'ease-out', fill: 'forwards'});
  };
  new IntersectionObserver((entries, watch) => { if (entries.some(entry => entry.isIntersecting)) { watch.disconnect(); setTimeout(hop, 700); } }, {threshold: .7}).observe(week);
  week.closest('article').addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') hop(); });
}

const forget = document.querySelector('[data-forget]');
if (forget) {
  const button = forget.querySelector('[data-forget-toggle]'), status = forget.querySelector('[data-forget-status]'), plates = all('li', forget);
  let there = true;
  button.hidden = false;
  button.addEventListener('click', () => {
    there = !there;
    const far = innerWidth, order = there ? plates : [...plates].reverse();
    order.forEach((plate, index) => {
      const slide = there
        ? [{transform: `translateX(${far}px)`, easing: 'cubic-bezier(.3,.35,.6,1)'}, {transform: 'none', offset: .72}, {transform: 'translateX(6px)', offset: .84}, {transform: 'none'}]
        : [{transform: 'none', easing: 'cubic-bezier(.5,0,.9,.6)'}, {transform: `translateX(${far}px)`}];
      plate.getAnimations().forEach(animation => animation.cancel());
      plate.animate(slide, {duration: calm.matches ? 0 : 560, delay: calm.matches ? 0 : index * 90, fill: 'both'});
      if (there && index && !calm.matches) knock(order[index - 1], -6, index * 90 + 400);
    });
    button.textContent = there ? 'Show me a reload' : 'Put them back';
    status.textContent = there ? 'All three are back on the bar.' : 'The bar is empty. Nothing was kept.';
  });
}
