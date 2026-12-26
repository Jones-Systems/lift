// The way below the walk: the visitor's scroll rolls one ball along one path, hills spring up as
// it reaches them, and the working example answers what is done in it.
import {calm, onCalmChange, clamp, mix, tween, onArrive, follow, slideChoice} from './variant-guided-motion.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const spring = 'cubic-bezier(.3,1.5,.5,1)';
const hop = (element, height = 20, duration = 420) => calm() || element?.animate([{transform: 'none'}, {transform: 'scale(1.12,.86)', offset: .14}, {transform: `translateY(${-height}px) scale(.95,1.06)`, offset: .5, easing: 'cubic-bezier(.5,0,.9,.5)'}, {transform: 'scale(1.14,.84)', offset: .84}, {transform: 'none'}], {duration, easing: 'cubic-bezier(.2,.6,.4,1)'});

/** Points along a drawn shape, in pixels from the top left of `stage`. */
function trace(path, stage, count = 40) {
  const matrix = path.getScreenCTM(), box = stage.getBoundingClientRect(), length = path.getTotalLength();
  return Array.from({length: count + 1}, (_, index) => {
    const {x, y} = path.getPointAtLength(length * index / count);
    return [x * matrix.a + matrix.e - box.left, y * matrix.d + matrix.f - box.top];
  });
}
/** A round turn from one point to another, bulging out to `side`. */
const bend = ([x, y], [x2, y2], side) => Array.from({length: 25}, (_, index) => {
  const t = index / 24, u = 1 - t, a = x + (side - x) * 1.34, b = x2 + (side - x2) * 1.34;
  return [u ** 3 * x + 3 * u * u * t * a + 3 * u * t * t * b + t ** 3 * x2, mix(y, y2, t * t * (3 - 2 * t))];
});

/** Turns points into something a ball can be placed on. `weight` slows it where it climbs or falls. */
function route(points, across) {
  const at = [], pace = [], turn = [];
  points.forEach(([x, y], index) => {
    const [px, py] = points[index - 1] ?? [x, y];
    at.push((at[index - 1] ?? 0) + Math.hypot(x - px, y - py));
    pace.push((pace[index - 1] ?? 0) + Math.abs(y - py) + Math.abs(x - px) * across);
    turn.push((turn[index - 1] ?? 0) + x - px);
  });
  const total = pace.at(-1);
  return amount => {
    const goal = amount * total;
    let low = 0, high = points.length - 1;
    while (high - low > 1) { const middle = low + high >> 1; if (pace[middle] > goal) high = middle; else low = middle; }
    const part = clamp((goal - pace[low]) / (pace[high] - pace[low] || 1)), step = at[high] - at[low] || 1;
    return {length: mix(at[low], at[high], part), x: mix(points[low][0], points[high][0], part), y: mix(points[low][1], points[high][1], part), rolled: mix(turn[low], turn[high], part), flat: Math.abs(points[high][0] - points[low][0]) / step, lengths: at};
  };
}
const write = points => 'M' + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');

function way(stage) {
  const crests = $$('[data-crest]', stage), thread = $('[data-thread]', stage), stand = $('.demo-panel', stage);
  if (crests.length < 3 || !thread || !stand) return null;
  const trail = document.createElement('div');
  trail.className = 'guided-y-trail'; trail.setAttribute('aria-hidden', 'true');
  trail.innerHTML = `<svg><path class="guided-y-trail-ahead"/>${'<path class="guided-y-trail-done"/>'.repeat(3)}</svg><div class="guided-y-you"><i></i></div>`;
  stage.append(trail);
  const [ahead, ...done] = $$('path', trail), ball = $('.guided-y-you', trail), body = ball.firstChild;
  // What the ball sets off, in the order it gets there.
  const scenes = [[$('.guided-y-scene-day', stage), 0], [$('.guided-y-scene-change', stage), 1], ...$$('[data-spring]', stage).map(item => [item, 2])].map(([element, run]) => ({element, run, at: Infinity, reached: false}));
  const wake = scene => { scene.reached = true; scene.element.classList.remove('guided-y-wait'); };
  let find = null, starts = [], radius = 17, first = 0, last = 1;

  function measure() {
    const width = stage.clientWidth, box = stage.getBoundingClientRect(), phone = width < 900;
    radius = phone ? 14 : 19;
    trail.style.setProperty('--you', `${radius * 2}px`);
    const inset = phone ? 17 : Math.max(34, (width - 1420) / 2), round = phone ? 46 : 110;
    const [one, two, three] = crests.map(line => trace(line, stage)), hops = trace(thread, stage, 90), panel = stand.getBoundingClientRect();
    const top = panel.top - box.top, right = panel.right - box.left;
    const runs = [
      one.filter(([x]) => x < width - inset - round),
      two.filter(([x]) => x > inset + round && x < width - inset - round).reverse(),
      [...three.filter(([x]) => x > inset + round && x < hops[0][0]), ...hops, ...three.filter(([x]) => x > hops.at(-1)[0] && x < width - inset - round)]
    ];
    runs[0].unshift([-40, runs[0][0][1]]);
    runs[0].push(...bend(runs[0].at(-1), runs[1][0], width - inset));
    runs[1].push(...bend(runs[1].at(-1), runs[2][0], inset));
    const land = [right - (phone ? 76 : 120), top];
    runs[2].push(...bend(runs[2].at(-1), land, width - inset), [right - panel.width * (phone ? .5 : .34), top]);
    const all = runs.flat();
    find = route(all, .36);
    const {lengths} = find(0);
    let count = 0;
    starts = runs.map((run, index) => { const from = lengths[count]; done[index].setAttribute('d', write(index ? [all[count - 1], ...run] : run)); count += run.length; return from; });
    ahead.setAttribute('d', write(all));
    done.forEach((path, index) => { path.dataset.long = path.getTotalLength(); path.style.strokeDasharray = `${path.dataset.long} 99999`; });
    for (const scene of scenes) {
      const place = scene.element.getBoundingClientRect(), middle = place.left + place.width / 2 - box.left;
      const from = runs.slice(0, scene.run).reduce((sum, run) => sum + run.length, 0);
      const index = runs[scene.run].findIndex(([x]) => scene.run === 1 ? x < middle + place.width * .3 : x > middle - place.width * (scene.run ? .55 : .3));
      scene.at = lengths[from + Math.max(0, index)];
    }
    first = all[0][1]; last = top;
  }
  function draw(amount) {
    const spot = find(amount);
    done.forEach((path, index) => { path.style.strokeDashoffset = Math.max(0, path.dataset.long - Math.max(0, spot.length - starts[index])); });
    ball.style.transform = `translate(${spot.x.toFixed(1)}px,${(spot.y - (radius + 1) * spot.flat).toFixed(1)}px)`;
    body.style.rotate = `${(spot.rolled / radius).toFixed(3)}rad`;
    for (const scene of scenes) if (!scene.reached && spot.length >= scene.at) wake(scene);
  }
  measure();
  stage.classList.add('is-live');
  for (const scene of scenes) onArrive([scene.element], (_, play) => { if (!play) wake(scene); }, element => { if (!scene.reached) element.classList.add('guided-y-wait'); });
  const line = follow(stage, draw, {settle: 130, measure: (rect, height) => calm() ? 1 : (height * .74 - rect.top - first) / (last - first + height * .08)});
  let wide = 0;
  new ResizeObserver(() => { const size = stage.clientWidth + stage.clientHeight; if (size === wide) return; wide = size; measure(); line.refresh(); }).observe(stage);
  onCalmChange(() => calm() && scenes.forEach(wake));
  return () => hop(ball.firstChild, 34);
}

function example(panel, cheer) {
  const tabs = $('.demo-tabs', panel), list = $('[data-demo-exercises]', panel), summary = $('.demo-summary', panel), plan = $('[data-demo-plan-list]', panel), length = $('[data-demo-duration-select]', panel), answer = $('[data-demo-response]', panel), table = $('.demo-table', panel);
  if (tabs) slideChoice(tabs, '[aria-selected=true]');
  if (list && summary) {
    const tally = document.createElement('div');
    tally.className = 'guided-y-tally'; tally.setAttribute('aria-hidden', 'true');
    summary.before(tally);
    let before = [], held = -1;
    list.addEventListener('focusin', event => { held = [...list.children].findIndex(row => row.contains(event.target)); });
    list.addEventListener('focusout', event => { if (event.relatedTarget) held = -1; });
    const paint = () => {
      // The shared script rebuilds every row, so read what the rows say rather than counting clicks.
      const rows = [...list.children], now = rows.map(row => Number(/(\d) of 3/.exec($('button', row)?.getAttribute('aria-label') ?? '')?.[1] ?? 0));
      if (tally.children.length !== now.length) tally.innerHTML = now.map(() => `<b>${'<i></i>'.repeat(3)}</b>`).join('');
      now.forEach((count, index) => {
        [...tally.children[index].children].forEach((mound, set) => mound.classList.toggle('is-on', set < count));
        if (before.length === now.length && count > before[index]) {
          rows[index].classList.add('is-fresh'); cheer?.();
          if (!calm()) $('strong', summary)?.animate([{transform: 'none'}, {transform: 'scale(1.35)', offset: .35}, {transform: 'none'}], {duration: 480, easing: spring});
        }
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
      clearTimeout(timer); timer = setTimeout(() => plan.style.removeProperty('--m0'), 1200);
    }).observe(plan, {childList: true});
  }
  if (answer) new MutationObserver(() => calm() || answer.animate([{transform: 'scale(.93,.8) rotate(-2deg)'}, {transform: 'none'}], {duration: 460, easing: spring})).observe(answer, {childList: true});
  if (table) {
    const weeks = document.createElement('div');
    weeks.className = 'guided-y-weeks'; weeks.setAttribute('aria-hidden', 'true');
    const title = document.createElement('p'), hills = document.createElement('div');
    title.textContent = table.caption?.textContent ?? '';
    hills.append(...[...table.tBodies[0].rows].map((row, index) => {
      const week = document.createElement('div'), number = document.createElement('b'), mound = document.createElement('i'), name = document.createElement('span');
      number.textContent = row.cells[1].textContent; name.textContent = row.cells[0].textContent;
      week.style.cssText = `--n:${Number(number.textContent) || 0};--d:${index * .11}s;--hue:var(--g-${['teal', 'coral', 'lake'][index % 3]})`;
      week.append(number, mound, name); return week;
    }));
    weeks.append(title, hills); table.before(weeks); table.classList.add('guided-y-sr');
  }
}

function closing(section) {
  const stop = $('[data-stop]', section), slope = $('[data-crest]', section);
  if (!stop || !slope) return;
  const body = stop.firstElementChild;
  let find = null, end = 0;
  function measure() {
    stop.style.transform = '';
    const box = section.getBoundingClientRect(), place = stop.getBoundingClientRect(), size = place.width, home = [place.left - box.left + size / 2, place.top - box.top + size / 2], width = box.width;
    const down = trace(slope, section, 30).filter(([x]) => x < width + 60).reverse(), points = [];
    const jump = (from, to, high, steps = 18) => { for (let index = 1; index <= steps; index += 1) { const t = index / steps; points.push([mix(from[0], to[0], t), mix(from[1], to[1], t) - high * 4 * t * (1 - t)]); } };
    const room = width - home[0];
    if (width >= 900 && down.length > 3) { points.push(...down.map(([x, y]) => [x, y - size / 2])); jump(points.at(-1), [home[0] + room * .22, home[1]], 120); jump(points.at(-1), [home[0] + size * 1.4, home[1]], 46, 12); }
    else { points.push([width + 40, home[1] - 60]); jump(points[0], [home[0] + room * .5, home[1]], 30); jump(points.at(-1), [home[0] + size * 1.4, home[1]], 34, 12); }
    points.push(home);
    find = route(points.map(([x, y]) => [x - home[0], y - home[1]]), 1);
    // Arrive while there is still page left to scroll, however tall the window is.
    end = document.documentElement.scrollHeight - scrollY - innerHeight;
    end = Math.max(box.top - end, 0) / innerHeight;
    body.dataset.size = size;
  }
  measure();
  const line = follow(section, amount => {
    const spot = find(amount);
    stop.style.transform = amount === 1 ? '' : `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px)`;
    body.style.rotate = amount === 1 ? '' : `${((spot.rolled - find(1).rolled) / (body.dataset.size / 2)).toFixed(3)}rad`;
  }, {settle: 150, measure: (rect, height) => calm() ? 1 : clamp((height * .8 - rect.top) / (height * (.8 - Math.max(.3, Math.min(.7, end + .06)))))});
  let wide = 0;
  new ResizeObserver(() => { if (section.clientWidth === wide) return; wide = section.clientWidth; measure(); line.refresh(); }).observe(section);
}

const stage = $('[data-way]'), panel = $('.guided-page .demo-panel'), last = $('.guided-y-close');
let cheer = null;
if (stage) cheer = way(stage);
if (panel) example(panel, () => cheer?.());
if (last) closing(last);
onArrive([...$$('.guided-y-card'), ...$$('.guided-y-dusk')], element => element.classList.remove('guided-y-wait'), element => element.classList.add('guided-y-wait'));
// Web fonts can move the words after the first measure.
document.fonts?.ready.then(() => { dispatchEvent(new Event('resize')); });
