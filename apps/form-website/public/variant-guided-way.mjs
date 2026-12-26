// The way below the walk: the visitor's scroll rolls one ball along one path, hills spring up as
// it reaches them, and the working example answers what is done in it.
import {calm, onCalmChange, clamp, mix, onArrive, follow, slideChoice} from './variant-guided-motion.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const make = (tag, name, html = '') => { const node = document.createElement(tag); node.className = name; node.setAttribute('aria-hidden', 'true'); node.innerHTML = html; return node; };
const spring = 'cubic-bezier(.3,1.5,.5,1)', waiting = 'guided-y-wait';
const play = (node, frames, duration, easing = spring) => calm() || node?.animate(frames, {duration, easing});
const hop = (node, height) => play(node, [{transform: 'none'}, {transform: 'scale(1.12,.86)', offset: .14}, {transform: `translateY(${-height}px) scale(.95,1.06)`, offset: .5, easing: 'cubic-bezier(.5,0,.9,.5)'}, {transform: 'scale(1.14,.84)', offset: .84}, {transform: 'none'}], 420, 'cubic-bezier(.2,.6,.4,1)');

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
  const at = [0], pace = [0], turn = [0];
  points.slice(1).forEach(([x, y], index) => {
    const [px, py] = points[index];
    at.push(at[index] + Math.hypot(x - px, y - py)); pace.push(pace[index] + Math.abs(y - py) + Math.abs(x - px) * across); turn.push(turn[index] + x - px);
  });
  return {at, spot(amount) {
    const goal = amount * pace.at(-1);
    let low = 0, high = points.length - 1;
    while (high - low > 1) { const middle = low + high >> 1; if (pace[middle] > goal) high = middle; else low = middle; }
    const part = clamp((goal - pace[low]) / (pace[high] - pace[low] || 1)), between = list => mix(list[low], list[high], part), [a, b] = [points[low], points[high]];
    return {length: between(at), rolled: between(turn), x: mix(a[0], b[0], part), y: mix(a[1], b[1], part), flat: Math.abs(b[0] - a[0]) / (at[high] - at[low] || 1)};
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
  const crests = $$('[data-crest]', stage), thread = $('[data-thread]', stage), stand = $('.demo-panel', stage);
  if (crests.length < 3 || !thread || !stand) return null;
  const trail = make('div', 'guided-y-trail', `<svg><path class="guided-y-trail-ahead"/>${'<path class="guided-y-trail-done"/>'.repeat(3)}</svg><div class="guided-y-you"><i></i></div>`);
  stage.append(trail);
  const [ahead, ...done] = $$('path', trail), ball = $('.guided-y-you', trail), body = ball.firstChild;
  // What the ball sets off as it gets there, land by land.
  const scenes = $$('.guided-y-land', stage).flatMap((land, run) => $$('[data-spring]', land).map(element => ({element, run, at: Infinity, reached: false})));
  const wake = scene => { scene.reached = true; scene.element.classList.remove(waiting); };
  let line, find, starts, long, radius, first, last;

  function measure() {
    const width = stage.clientWidth, box = stage.getBoundingClientRect(), phone = width < 900;
    const inset = phone ? 17 : Math.max(34, (width - 1640) / 2), round = phone ? 46 : 110, left = inset + round, right = width - left;
    radius = phone ? 14 : 19;
    trail.style.setProperty('--you', `${radius * 2}px`);
    const [one, two, three] = crests.map(crest => trace(crest, stage)), panel = stand.getBoundingClientRect(), top = panel.top - box.top, edge = panel.right - box.left;
    // The thread leaves the ground where its first arc rises out of it, and comes back the same way.
    const ground = x => (three.find(point => point[0] >= x) ?? three.at(-1))[1];
    const hops = trace(thread, stage, 110).filter(([x, y]) => y < ground(x) - 1);
    if (!hops.length) return;
    const near = three.filter(([x]) => x > left && x < hops[0][0]), runs = [
      [[-40, one[0][1]], ...one.filter(([x]) => x < right)],
      two.filter(([x]) => x > left && x < right).reverse(),
      [...near, ...hops, ...three.filter(([x]) => x > hops.at(-1)[0] && x < right)]
    ];
    const joints = [near.length, near.length + hops.length];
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
    for (const scene of scenes) {
      const place = scene.element.getBoundingClientRect(), middle = place.left + place.width / 2 - box.left, early = place.width * .24 + 30;
      const index = runs[scene.run].findIndex(([x]) => scene.run === 1 ? x < middle + early : x > middle - early);
      scene.at = at[begins[scene.run] + Math.max(0, index)];
    }
  }
  function draw(amount, asleep) {
    const {length, x, y, rolled, flat} = find(amount);
    done.forEach((path, index) => { path.style.strokeDashoffset = Math.max(0, long[index] - Math.max(0, length - starts[index])); });
    ball.style.translate = `${x.toFixed(1)}px ${(y - (radius + 1) * flat).toFixed(1)}px`;
    body.style.rotate = `${(rolled / radius).toFixed(3)}rad`;
    if (!asleep) for (const scene of scenes) if (!scene.reached && length >= scene.at) { wake(scene); if (scene.element.matches('.guided-y-scene')) hop(ball, radius * 1.5); }
  }
  measure();
  if (!find) return trail.remove();
  stage.classList.add('is-live');
  // Until the visitor comes near, the path lies there finished.
  let near = false;
  const rest = () => near || draw(1, true);
  rest();
  for (const scene of scenes) onArrive([scene.element], (_, moving) => { if (!moving) wake(scene); }, element => { if (!scene.reached) element.classList.add(waiting); });
  line = follow(stage, amount => { near = true; draw(amount); }, {settle: 130, measure: (rect, height) => calm() ? 1 : (height * .74 - rect.top - first) / (last - first + height * .08)});
  remeasure(stage, () => { measure(); rest(); line.refresh(); });
  onCalmChange(() => calm() && scenes.forEach(wake));
  return () => hop(ball, 34);
}

function example(panel, cheer) {
  const list = $('[data-demo-exercises]', panel), summary = $('.demo-summary', panel), plan = $('[data-demo-plan-list]', panel), length = $('[data-demo-duration-select]', panel), answer = $('[data-demo-response]', panel), table = $('.demo-table', panel);
  if ($('.demo-tabs', panel)) slideChoice($('.demo-tabs', panel), '[aria-selected=true]');
  // A sign changes the screen beside it. It presses the tab itself, so nothing scrolls and the keyboard stays on the sign.
  $('.guided-y-signpost')?.addEventListener('click', event => {
    const name = event.target.closest('[data-demo-jump]')?.dataset.demoJump, tab = name && $(`[data-demo-tab="${name}"]`, panel);
    if (tab) { event.stopPropagation(); tab.click(); }
  }, true);
  if (list && summary) {
    const tally = make('div', 'guided-y-tally');
    summary.before(tally);
    let before = [], held = -1;
    list.addEventListener('focusin', event => { held = [...list.children].findIndex(row => row.contains(event.target)); });
    list.addEventListener('focusout', event => { if (event.relatedTarget) held = -1; });
    // The shared script rebuilds every row, so read what the rows say rather than counting presses.
    const paint = () => {
      const rows = [...list.children], now = rows.map(row => Number(/(\d) of 3/.exec($('button', row)?.getAttribute('aria-label'))?.[1] ?? 0));
      if (tally.children.length !== now.length) tally.innerHTML = '<b><i></i><i></i><i></i></b>'.repeat(now.length);
      now.forEach((count, index) => {
        [...tally.children[index].children].forEach((mound, set) => mound.classList.toggle('is-on', set < count));
        if (before.length !== now.length || count <= before[index]) return;
        rows[index].classList.add('is-fresh'); cheer();
        play($('strong', summary), [{transform: 'none'}, {transform: 'scale(1.35)', offset: .35}, {transform: 'none'}], 480);
      });
      before = now;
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
      // The week on the board below is the same example, so it follows.
      const movements = $('[data-demo-movements]', panel)?.textContent;
      for (const mark of $$('[data-week-minutes]')) { mark.textContent = minutes; mark.closest('li').style.setProperty('--v', minutes / 45); }
      if (movements) $$('[data-week-movements]').forEach(mark => { mark.textContent = movements; });
      clearTimeout(timer); timer = setTimeout(() => plan.style.removeProperty('--m0'), 1200);
    }).observe(plan, {childList: true});
  }
  if (answer) new MutationObserver(() => play(answer, [{transform: 'rotate(-2.4deg) scale(.97)'}, {transform: 'none'}], 460)).observe(answer, {childList: true});
  if (table?.tBodies[0]) {
    // The table stays for screen readers. The same three numbers stand here as hills.
    const weeks = make('div', 'guided-y-weeks'), rows = [...table.tBodies[0].rows].map(row => [...row.cells].map(cell => cell.textContent)), most = Math.max(1, ...rows.map(row => Number(row[1])));
    weeks.innerHTML = '<p></p><ol class="guided-y-hills"></ol>';
    weeks.firstChild.textContent = table.caption?.textContent ?? '';
    rows.forEach(([name, count], index) => {
      const week = document.createElement('li');
      week.innerHTML = '<b></b><i></i><span></span>'; week.firstChild.textContent = count; week.lastChild.textContent = name;
      week.style.cssText = `--v:${count / most};--d:${index * .11}s;--hue:var(--g-${['green', 'lake', 'coral'][index % 3]})`;
      weeks.lastChild.append(week);
    });
    table.before(weeks); table.classList.add('guided-y-sr');
  }
}

/** The ball comes over the last hill and stops as the full stop of the last heading. Where there is
    no room beside the heading it is already there, and gives one hop. */
function closing(section) {
  const stop = $('[data-stop]', section), slope = $('[data-crest]', section);
  if (!stop || !slope) return;
  const body = stop.firstElementChild;
  let find, end, all, radius, wide;
  function measure() {
    stop.style.transform = '';
    wide = section.clientWidth >= 900;
    if (!wide) { find = () => ({x: 0, y: 0, rolled: 0}); all = 0; radius = 1; end = .45; return; }
    const box = section.getBoundingClientRect(), place = stop.getBoundingClientRect(), size = place.width, home = [place.left - box.left + size / 2, place.top - box.top + size / 2], room = box.width - home[0];
    const points = trace(slope, section, 50).filter(([x]) => x < box.width + 60).reverse().map(([x, y]) => [x, y - size / 2]);
    const jump = (x, high) => { const from = points.at(-1); for (let index = 1; index <= 24; index += 1) { const t = index / 24; points.push([mix(from[0], x, t), mix(from[1], home[1], t) - high * 4 * t * (1 - t)]); } };
    jump(home[0] + room * .22, 120); jump(home[0] + size * 1.4, 46);
    find = route([...points, home].map(([x, y]) => [x - home[0], y - home[1]]), 1).spot;
    all = find(1).rolled; radius = size / 2;
    // Arrive while there is still page left to scroll, however tall the window is.
    end = clamp((box.top - document.documentElement.scrollHeight + scrollY + innerHeight) / innerHeight + .06, .45, .7);
  }
  measure();
  const line = follow(section, amount => {
    const {x, y, rolled} = find(amount), home = amount === 1;
    stop.style.transform = home ? '' : `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    body.style.rotate = home ? '' : `${((rolled - all) / radius).toFixed(3)}rad`;
  }, {settle: 150, measure: (rect, height) => calm() ? 1 : (height * .88 - rect.top) / (height * (.88 - end))});
  remeasure(section, () => { measure(); line.refresh(); });
  onArrive([stop], (_, moving) => { if (moving && !wide) hop(stop, 26); });
}

const stage = $('[data-way]'), panel = $('.guided-page .demo-panel'), last = $('.guided-y-close');
const cheer = stage && way(stage);
if (panel) example(panel, () => cheer?.());
if (last) closing(last);
onArrive($$('.guided-y-board,.guided-y-board .guided-y-hills,.guided-y-card,.guided-y-dusk'), element => element.classList.remove(waiting), element => element.classList.add(waiting));
