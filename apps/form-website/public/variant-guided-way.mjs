// The way below the walk: the visitor's scroll takes one ball along one path, hills rise as their
// ground comes into view, and the working example answers what is done in it.
import {calm, onCalmChange, clamp, mix, onArrive, follow, slideChoice} from './variant-guided-motion.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const make = (tag, name, html = '') => { const node = document.createElement(tag); node.className = name; node.setAttribute('aria-hidden', 'true'); node.innerHTML = html; return node; };
const waiting = 'guided-y-wait', wait = element => element.classList.add(waiting), show = element => element.classList.remove(waiting);

/** Points along a drawn shape, in pixels from the top left of `stage`. */
function trace(path, stage, count = 90) {
  const {a, d, e, f} = path.getCTM(), from = path.ownerSVGElement.getBoundingClientRect(), box = stage.getBoundingClientRect(), length = path.getTotalLength();
  return Array.from({length: count + 1}, (_, index) => { const {x, y} = path.getPointAtLength(length * index / count); return [x * a + e + from.left - box.left, y * d + f + from.top - box.top]; });
}
/** A round turn from one point to another, bulging out to `side`. */
const bend = ([x, y], [x2, y2], side) => Array.from({length: 41}, (_, index) => {
  const t = index / 40, u = 1 - t;
  return [u ** 3 * x + 3 * u * u * t * mix(x, side, 1.34) + 3 * u * t * t * mix(x2, side, 1.34) + t ** 3 * x2, mix(y, y2, t * t * (3 - 2 * t))];
});
/** Turns points into something a ball can be placed on. `across` is how much level ground costs next to a climb. */
function route(points, across) {
  const at = [0], pace = [0];
  points.slice(1).forEach(([x, y], index) => {
    const [px, py] = points[index];
    at.push(at[index] + Math.hypot(x - px, y - py)); pace.push(pace[index] + Math.abs(y - py) + Math.abs(x - px) * across);
  });
  return {at, spot(amount) {
    const goal = amount * pace.at(-1);
    let low = 0, high = points.length - 1;
    while (high - low > 1) { const middle = low + high >> 1; if (pace[middle] > goal) high = middle; else low = middle; }
    const part = clamp((goal - pace[low]) / (pace[high] - pace[low] || 1)), between = list => mix(list[low], list[high], part), [a, b] = [points[low], points[high]];
    return {length: between(at), x: mix(a[0], b[0], part), y: mix(a[1], b[1], part), flat: Math.abs(b[0] - a[0]) / (at[high] - at[low] || 1)};
  }};
}
/** Rounds off the joint where one stretch hands over to the next. */
const soften = (points, joint, reach = 13) => {
  for (let pass = 0; pass < 16; pass += 1) for (let index = Math.max(1, joint - reach); index < Math.min(points.length - 1, joint + reach); index += 1) {
    const [before, here, after] = [points[index - 1], points[index], points[index + 1]], give = Math.cos((index - joint) / reach * Math.PI / 2) ** 2 / 2;
    points[index] = [0, 1].map(axis => mix(here[axis], (before[axis] + after[axis]) / 2, give));
  }
};
const write = points => 'M' + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
/** Measures again when the size changes, and once more when the web fonts have moved the words. */
function remeasure(element, again) {
  let size = '';
  new ResizeObserver(() => { const now = `${element.clientWidth} ${element.clientHeight}`; if (now !== size) { size = now; again(); } }).observe(element);
  document.fonts?.ready.then(again);
}

function way(stage) {
  const crests = $$('[data-crest]', stage), thread = $('[data-thread]', stage), stops = $$('[data-stop]', stage), stand = $('.demo-panel', stage);
  if (crests.length < 3 || !thread || !stand) return;
  const trail = make('div', 'guided-y-trail', `<svg><path class="guided-y-trail-ahead"/>${'<path class="guided-y-trail-done"/>'.repeat(3)}${'<circle class="guided-y-mark" r="8"/>'.repeat(stops.length)}</svg><div class="guided-y-you"></div>`);
  stage.append(trail);
  const [ahead, ...done] = $$('path', trail), marks = $$('circle', trail).map(node => ({node, at: 0})), ball = $('.guided-y-you', trail);
  let find, starts, long, radius, first, last;

  function measure() {
    const width = stage.clientWidth, box = stage.getBoundingClientRect(), phone = width < 900;
    const inset = phone ? 15 : Math.max(18, (width - 1460) / 2), round = phone ? 40 : 96, left = inset + round, right = width - left;
    radius = phone ? 11 : 15;
    trail.style.setProperty('--you', `${radius * 2}px`);
    const [one, two, three] = crests.map(crest => trace(crest, stage)), panel = stand.getBoundingClientRect(), top = panel.top - box.top, edge = panel.right - box.left;
    // The path leaves the ground where the ridge rises out of it, and comes back the same way.
    const ground = x => (three.find(point => point[0] >= x) ?? three.at(-1))[1];
    const ridge = trace(thread, stage, 130).filter(([x, y]) => y < ground(x) - 1);
    if (!ridge.length) return;
    const near = three.filter(([x]) => x > left && x < ridge[0][0]), beyond = three.filter(([x]) => x > ridge.at(-1)[0] && x < right), runs = [
      [[-40, one[0][1]], ...one.filter(([x]) => x < right)],
      two.filter(([x]) => x > left && x < right).reverse(),
      [...near, ...ridge, ...beyond]
    ];
    const joints = [near.length, near.length + ridge.length];
    const lead = (run, to, side) => { joints[run + 2] = runs[run].length; runs[run].push(...bend(runs[run].at(-1), to, side)); };
    lead(0, runs[1][0], width - inset); lead(1, runs[2][0], inset); lead(2, [edge - (phone ? 76 : 120), top], width - inset);
    runs[2].push([edge - panel.width * (phone ? .5 : .34), top]);
    joints.forEach((joint, index) => soften(runs[[2, 2, 0, 1, 2][index]], joint));
    const all = runs.flat(), begins = [0, runs[0].length, runs[0].length + runs[1].length], {at, spot} = route(all, .36);
    find = spot; first = all[0][1]; last = top;
    starts = begins.map(index => at[Math.max(0, index - 1)]);
    // Ahead of the ball only the open turns are dotted in, so no line crosses a scene before its time.
    ahead.setAttribute('d', runs.map((run, index) => write(run.slice(joints[index + 2]))).join(''));
    long = done.map((path, index) => {
      path.setAttribute('d', write(index ? [all[begins[index] - 1], ...runs[index]] : runs[0]));
      const length = path.getTotalLength(); path.style.strokeDasharray = `${length} 99999`; return length;
    });
    // The weeks sit on the path, above its line, and fill in as the ball goes by.
    const {a, d, e, f} = thread.getCTM(), from = thread.ownerSVGElement.getBoundingClientRect();
    stops.forEach((stop, index) => {
      const x = stop.getAttribute('cx') * a + e + from.left - box.left;
      marks[index].node.setAttribute('cx', x); marks[index].node.setAttribute('cy', stop.getAttribute('cy') * d + f + from.top - box.top);
      marks[index].at = at[Math.max(begins[2], all.findIndex((point, order) => order >= begins[2] && point[0] >= x))];
    });
  }
  function draw(amount) {
    const {length, x, y, flat} = find(amount);
    done.forEach((path, index) => { path.style.strokeDashoffset = Math.max(0, long[index] - Math.max(0, length - starts[index])); });
    marks.forEach(({node, at}) => node.classList.toggle('is-on', length >= at));
    ball.style.translate = `${x.toFixed(1)}px ${(y - radius * flat).toFixed(1)}px`;
  }
  measure();
  if (!find) { trail.remove(); return; }
  // A picture starts as soon as the ground it stands on comes into view.
  for (const land of $$('.guided-y-land', stage)) {
    const scenes = $$('[data-spring]', land);
    onArrive([$('.guided-y-crest', land)], () => scenes.forEach(show), () => scenes.forEach(wait));
  }
  const line = follow(stage, amount => { stage.classList.add('is-live'); draw(amount); }, {settle: 130, measure: (rect, height) => calm() ? 1 : (height * .74 - rect.top - first) / (last - first + height * .08)});
  remeasure(stage, () => { measure(); line.refresh(); });
}

function example(panel) {
  const list = $('[data-demo-exercises]', panel), summary = $('.demo-summary', panel), plan = $('[data-demo-plan-list]', panel), length = $('[data-demo-duration-select]', panel), table = $('.demo-table', panel);
  if ($('.demo-tabs', panel)) slideChoice($('.demo-tabs', panel), '[aria-selected=true]');
  if (list && summary) {
    // Marking a set does one thing: the hill for that set rises.
    const tally = make('div', 'guided-y-tally');
    summary.before(tally);
    let held = -1;
    list.addEventListener('focusin', event => { held = [...list.children].findIndex(row => row.contains(event.target)); });
    list.addEventListener('focusout', event => { if (event.relatedTarget) held = -1; });
    // The shared script rebuilds every row, so read what the rows say rather than counting presses.
    const paint = () => {
      const rows = [...list.children], now = rows.map(row => Number(/(\d) of 3/.exec($('button', row)?.getAttribute('aria-label'))?.[1] ?? 0));
      if (tally.children.length !== now.length) tally.innerHTML = '<b><i></i><i></i><i></i></b>'.repeat(now.length);
      now.forEach((count, index) => [...tally.children[index].children].forEach((mound, set) => mound.classList.toggle('is-on', set < count)));
      // Keep the keyboard on the row it was using, or the next one that still has a set left.
      if (held > -1 && document.activeElement === document.body) (rows.slice(held).concat(rows).map(row => $('button:not(:disabled)', row)).find(Boolean) ?? $('[data-demo-open-progress]', panel))?.focus({preventScroll: true});
    };
    new MutationObserver(paint).observe(list, {childList: true});
    paint();
  }
  if (plan && length) {
    let minutes = length.value, timer = 0;
    plan.style.setProperty('--m', minutes);
    new MutationObserver(() => {
      if (length.value === minutes) return;
      plan.style.setProperty('--m0', minutes); minutes = length.value; plan.style.setProperty('--m', minutes);
      // The plan beside it is the same example, so it follows.
      for (const mark of $$('[data-week-minutes]')) { mark.textContent = minutes; mark.closest('li').style.setProperty('--v', minutes / 45); }
      clearTimeout(timer); timer = setTimeout(() => plan.style.removeProperty('--m0'), 1200);
    }).observe(plan, {childList: true});
  }
  if (table?.tBodies[0]) {
    // The table stays for screen readers. The same three numbers stand here as hills.
    const weeks = make('div', 'guided-y-weeks'), rows = [...table.tBodies[0].rows].map(row => [...row.cells].map(cell => cell.textContent)), most = Math.max(1, ...rows.map(row => Number(row[1])));
    weeks.innerHTML = '<p></p><ol class="guided-y-hills guided-y-hills-back"></ol>';
    weeks.firstChild.textContent = table.caption?.textContent ?? '';
    rows.forEach(([name, count], index) => {
      const week = document.createElement('li');
      week.innerHTML = '<b></b><i></i><span></span>'; week.firstChild.textContent = count; week.lastChild.textContent = name;
      week.style.cssText = `--v:${count / most};--d:${index * .08}s`;
      weeks.lastChild.append(week);
    });
    table.before(weeks); table.classList.add('guided-y-sr');
  }
}

/** The path comes down the last ridge and runs up to the last heading, where the ball stops as its
    full stop. Where there is no room beside the heading the ball is simply there. */
function closing(section) {
  const stop = $('.guided-y-close-end .guided-y-you', section), slope = $('[data-slope]', section);
  if (!stop || !slope) return;
  const trail = make('div', 'guided-y-trail', '<svg><path class="guided-y-trail-done"/></svg>'), path = $('path', trail);
  section.append(trail);
  let find, end, long;
  function measure() {
    stop.style.translate = '';
    const box = section.getBoundingClientRect(), place = stop.getBoundingClientRect(), size = place.width, home = [place.left - box.left + size / 2, place.top - box.top + size / 2];
    const down = section.clientWidth < 900 ? [] : trace(slope, section, 60).reverse().map(([x, y]) => [x, y - size / 2]).filter(([, y]) => y < home[1]);
    // Without a slope that starts above the heading's own line there is nothing to come down.
    if (down.length < 8 || down.at(-1)[0] < home[0] + size * 3) { find = () => ({x: 0, y: 0, length: 0}); end = .3; long = 0; path.setAttribute('d', ''); return; }
    const joint = down.length, from = down.at(-1)[0], points = [...down, ...Array.from({length: 40}, (_, index) => [mix(from, home[0], (index + 1) / 40), home[1]])];
    soften(points, joint, 12);
    find = route(points.map(([x, y]) => [x - home[0], y - home[1]]), 1).spot;
    path.setAttribute('d', write(points.map(([x, y]) => [x, y + size / 2])));
    long = path.getTotalLength(); path.style.strokeDasharray = `${long} 99999`;
    // Arrive while there is still page left to scroll, however tall the window is.
    end = clamp((box.top - document.documentElement.scrollHeight + scrollY + innerHeight) / innerHeight + .06, .3, .6);
  }
  measure();
  const line = follow(section, amount => {
    const {x, y, length} = find(amount);
    path.style.strokeDashoffset = Math.max(0, long - length);
    stop.style.translate = amount === 1 ? '' : `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  }, {settle: 150, measure: (rect, height) => calm() ? 1 : (height * .72 - rect.top) / (height * (.72 - end))});
  remeasure(section, () => { measure(); line.refresh(); });
}

const stage = $('[data-way]'), panel = $('.guided-page .demo-panel'), last = $('.guided-y-close');
if (stage) way(stage);
if (panel) example(panel);
if (last) closing(last);
const drawn = $$('.guided-y-glance .guided-y-hills,.guided-y-cover,.guided-y-dusk');
onArrive(drawn, show, wait);
onCalmChange(() => calm() && $$(`.${waiting}`).forEach(show));
