// The opening scene: a session drawn as hills, and one amber ball that is you.
// The geometry is shared with the static build, so the scene is complete before this script runs.
import {buildSession} from './session-model.mjs';
import {calm as still, onCalmChange, clamp, mix} from './variant-guided-motion.mjs';

export const GROUND = 15, LEFT = 3, SPAN = 85;
export const BELL = 'M-.68 0C-.48 0-.5-1 0-1S.48 0 .68 0Z';
const slots = [['warmup', 'settle'], ['squat', 'spine'], ['pull', 'hips'], ['push', 'shoulders'], ['single'], ['carry'], ['mobility'], ['cooldown', 'rest']];

/** Stands the hills side by side from the left, and finds where the last slope meets the ground. */
function row(hills) {
  let edge = LEFT;
  for (const hill of hills) { hill.x = edge + hill.w / 2; edge += hill.w; }
  const last = hills.at(-1);
  return {hills, end: edge + last.w * (last.k * .68 - .5)};
}

/** One hill for each part of the day, in percentages of the scene. Empty hills keep their place in the row. */
export function landscape(session) {
  const soft = session.mode === 'calm', scale = Math.max(35, session.minutes), room = 35 - session.minutes, moved = session.blocks.find(block => block.change === 'moved');
  const land = row(slots.map(ids => {
    const block = session.blocks.find(item => ids.includes(item.id)), m = block?.minutes ?? 0;
    const name = m ? (soft ? block.role : block.name) : '', words = name.split(' ');
    // A name needs its longest line, over two lines at most, to fit inside its own hill.
    const need = Math.min(...words.map((_, i) => Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length))) * .6;
    return {m, name, need, w: m / scale * SPAN, h: m ? (soft ? 9 + m * 2.5 : m * 7.1) : 0, k: soft ? 1.3 : 1};
  }));
  return {...land, total: session.minutes, soft, scale, free: soft ? 0 : Math.max(0, room), sign: moved ? [moved.name, 'moved to Friday'] : soft && room > 9 ? ['Strength', 'moved to Thursday'] : null};
}

/** Height of the unit hill, 0 to 1, at a distance from its middle. Follows the BELL path exactly. */
export function bell(distance) {
  const x = -Math.abs(distance);
  if (x <= -.68) return 0;
  let low = 0, high = 1, t = .5;
  for (let i = 0; i < 12; i += 1) {
    t = (low + high) / 2; const u = 1 - t;
    if (-.68 * u * u * u - 1.44 * u * u * t - 1.5 * u * t * t < x) low = t; else high = t;
  }
  return t * t * (3 - 2 * t);
}
export const ridge = (hills, x) => hills.reduce((top, hill) => hill.w > .05 ? Math.max(top, hill.h * bell((x - hill.x) / (hill.w * hill.k))) : top, 0);
/** The transform that turns the unit hill into this one, in a 1000 by 400 drawing. */
export const stand = hill => `translate(${(hill.x * 10).toFixed(2)} 340) scale(${(hill.w * hill.k * 10).toFixed(2)} ${(hill.h * 4).toFixed(2)})`;
/** Keeps a word like One-arm on one line. */
export const label = name => name.replaceAll('-', '-\u2060');
export const list = land => land.hills.filter(hill => hill.m).map((hill, i) => i ? hill.name.toLowerCase() : hill.name).join(', ');
export const describe = session => `${session.title}, ${session.minutes} minutes, drawn as a row of hills: ${session.blocks.filter(block => block.minutes).map(block => `${block.name} ${block.minutes}`).join(', ')}.`;
const dayOf = ({mode, minutes, equipment}) => mode === 'calm' ? 'calm' : equipment === 'dumbbells' && minutes === 35 ? 'usual' : equipment === 'dumbbells' && minutes === 20 ? 'short' : equipment === 'bodyweight' && minutes === 35 ? 'free' : 'own';

function start(page) {
  const scope = page.querySelector('[data-session-scope]'), scene = page.querySelector('.guided-start-land'), stop = page.querySelector('.guided-start-stop'), ball = page.querySelector('.guided-start-ball');
  if (!scope || !scene || !stop || !ball) return;
  const find = selector => scene.querySelector(selector), all = selector => [...scene.querySelectorAll(selector)];
  const shapes = all('.guided-start-hill'), parts = all('.guided-start-part'), nums = parts.map(part => part.querySelector('b')), names = parts.map(part => part.querySelector('.guided-start-name'));
  const shade = find('.guided-start-shade'), flag = find('.guided-start-flag'), sum = flag.querySelector('b'), free = find('.guided-start-free'), sign = all('.guided-start-sign span'), line = page.querySelector('.guided-start-list');
  const read = () => ({mode: scope.dataset.mode, minutes: Number(scope.dataset.minutes), equipment: scope.dataset.equipment});
  const usual = () => page.dataset.day === 'usual';

  // Every number that can move is a small spring: width, height, softness and minutes for each hill, then the total.
  // Places in the row follow from the widths, so the hills stay side by side however fast the days change.
  const flat = land => [...land.hills.flatMap(hill => [hill.w, hill.h, hill.k, hill.m]), land.total];
  let goal = landscape(buildSession(read())), target = flat(goal), from = [...target], value = [...target];
  const speed = target.map(() => 0), wait = target.map(() => 0), sums = target.length - 1;
  const standing = () => row(goal.hills.map((_, i) => ({w: Math.max(0, value[i * 4]), h: Math.max(0, value[i * 4 + 1]), k: value[i * 4 + 2]})));
  // Counts grow with their hill but never past the true number.
  const count = (el, i) => { const text = String(Math.round(clamp(value[i], Math.min(from[i], target[i]), Math.max(from[i], target[i]))) || ''); if (el.textContent !== text) el.textContent = text; };
  let now = standing(), visible = true, raf = 0, last = 0;

  const box = {w: 1, h: 1, r: 14, small: 1, home: {x: 0, y: 0}};
  const you = {x: 0, y: 0, size: 1, plan: [], away: false};
  function measure() {
    const land = scene.getBoundingClientRect(), dot = stop.getBoundingClientRect();
    box.w = land.width || 1; box.h = land.height || 1; box.r = (parseFloat(getComputedStyle(scene).getPropertyValue('--ball')) || 28) / 2;
    box.small = dot.width / (box.r * 2) || 1; box.home = {x: dot.left + dot.width / 2 - land.left, y: dot.top + dot.height / 2 - land.top};
  }
  const ground = (x, hills = now.hills) => (1 - (GROUND + ridge(hills, x / box.w * 100)) / 100) * box.h;
  /** Where the middle of the ball sits when it touches the land at x, in pixels from the top left of the scene. */
  const resting = (x, hills) => Math.min(...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => { const dx = i / 4.4 * box.r; return ground(x + dx, hills) - Math.sqrt(box.r ** 2 - dx * dx); }));
  const finish = () => goal.end / 100 * box.w + box.r;

  function draw() {
    now.hills.forEach((hill, i) => {
      shapes[i].setAttribute('transform', stand(hill));
      // Numbers rise to let the ball pass under them.
      const crest = box.h * (1 - (GROUND + hill.h) / 100), aside = Math.abs(hill.x / 100 * box.w - you.x);
      const near = you.away ? clamp(1 - (aside - box.r) / (box.r * 2.4)) * clamp((you.y - crest + box.r * 5) / (box.r * 3)) : 0;
      const pose = {x: hill.x, w: hill.w, h: hill.h, s: clamp(hill.h / 6 - 1), lift: near * near * (3 - 2 * near) * (box.r * 2 + 3)};
      for (const key in pose) parts[i].style.setProperty(`--${key}`, pose[key].toFixed(2));
      count(nums[i], i * 4 + 3);
    });
    flag.style.setProperty('--end', now.end.toFixed(2)); count(sum, sums);
    ball.style.transform = you.away ? `translate(${(you.x - box.home.x).toFixed(2)}px,${(you.y - box.home.y).toFixed(2)}px) scale(${(you.size / box.small).toFixed(4)})` : '';
    // The shadow lies on the land under the ball and gathers as the ball comes down.
    const lean = Math.atan2(ground(you.x + box.r / 2) - ground(you.x - box.r / 2), box.r), under = you.x - box.r * Math.sin(lean), high = clamp((ground(under) - you.y - box.r) / (box.r * 7));
    shade.style.transform = `translate(${under.toFixed(2)}px,${ground(under).toFixed(2)}px) rotate(${lean.toFixed(3)}rad) scale(${(1 + high * .6).toFixed(3)})`;
    shade.style.opacity = you.away ? (1 - high).toFixed(3) : 0;
  }

  // The ball follows a short plan of hops and rolls. Each step starts from wherever the ball is now.
  const hop = (to, time, lift, home) => {
    let t = 0, begin;
    return dt => {
      begin ??= {...you}; t += dt;
      const s = Math.min(1, t / time), end = to(), drop = end.y - begin.y, a = Math.sqrt(Math.max(lift, lift - drop)), b = Math.sqrt(a * a + drop);
      you.x = mix(begin.x, end.x, s); you.y = begin.y - 2 * a * (a + b) * s + (a + b) ** 2 * s * s; you.size = mix(begin.size, home ? box.small : 1, s);
      return s === 1;
    };
  };
  const roll = time => {
    let k = 0, x0, x1, high;
    // Slower over the top, quicker through the dips, gentle at both ends.
    const pace = x => Math.sqrt(Math.max(high * .06, high - box.h + resting(x))) * Math.min(1, .3 + (x - x0) / (box.w * .1), Math.sqrt(Math.max(0, x1 - x) / (box.w * .13)) + .05);
    return dt => {
      if (!k) {
        x0 = you.x; x1 = finish();
        const steps = 90, step = (x1 - x0) / steps, tops = Array.from({length: steps}, (_, i) => box.h - resting(x0 + step * i, goal.hills)), top = Math.max(...tops);
        high = top + (top - box.r - GROUND / 100 * box.h) * .5 + 12;
        for (let i = 0; i < steps; i += 1) k += step / pace(x0 + step * (i + .5));
        k /= time * Math.max(.55, (x1 - x0) / box.w);
      }
      you.x = Math.min(x1, you.x + pace(you.x) * k * dt); you.y = resting(you.x);
      if (x1 - you.x > .4) return false;
      you.x = x1;
      return true;
    };
  };

  function frame(time) {
    const dt = clamp((time - last) / 1000, .001, .034), [stiff, damp] = goal.soft ? [90, 17] : [150, 20.5];
    let busy = false; last = time;
    for (let i = 0; i < value.length; i += 1) {
      if ((wait[i] -= dt) > 0) { busy = true; continue; }
      for (let n = 0; n < 4; n += 1) { speed[i] += ((target[i] - value[i]) * stiff - speed[i] * damp) * dt / 4; value[i] += speed[i] * dt / 4; }
      if (Math.abs(target[i] - value[i]) < .02 && Math.abs(speed[i]) < .05) { value[i] = target[i]; speed[i] = 0; } else busy = true;
    }
    now = standing();
    if (you.plan.length) { busy = true; if (you.plan[0](dt)) you.plan.shift(); }
    else if (you.away && !usual()) you.y = resting(you.x);
    if (usual() && !you.plan.length) you.away = false;
    draw();
    raf = busy ? requestAnimationFrame(frame) : 0;
  }
  /** Everything in its final place at once: reduced motion, out of sight, printing and resizing. */
  function settle() {
    cancelAnimationFrame(raf); raf = 0; you.plan = []; you.size = 1; speed.fill(0); wait.fill(0); value = [...target]; from = [...target]; now = standing();
    measure(); you.away = !usual();
    if (you.away) { you.x = finish(); you.y = resting(you.x); }
    draw();
  }
  const tint = () => document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(page).getPropertyValue('--sky').trim());
  function rename() {
    goal.hills.forEach((hill, i) => {
      const card = names[i], text = card.firstElementChild;
      if (!hill.name || text.textContent === label(hill.name)) return;
      text.textContent = label(hill.name); parts[i].style.setProperty('--need', hill.need.toFixed(2));
      if (visible && !still()) text.animate?.({transform: ['perspective(300px) rotateX(80deg)', 'none']}, {duration: 420, delay: i * 34, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards'});
    });
    if (line) line.textContent = `${label(list(goal))}.`;
  }
  function change() {
    const session = buildSession(read()), key = JSON.stringify([session.mode, session.minutes, session.equipment]);
    if (key === scene.dataset.key) return;
    scene.dataset.key = key; goal = landscape(session); from = [...value]; target = flat(goal);
    page.dataset.day = dayOf(session);
    scene.setAttribute('aria-label', describe(session));
    Object.assign(scene.dataset, {free: goal.free, sign: Boolean(goal.sign), scale: goal.scale});
    if (goal.free) free.textContent = `${goal.free} minutes free`;
    goal.sign?.forEach((words, i) => { sign[i].textContent = words; });
    rename();
    if (!visible || still()) { settle(); return tint(); }
    wait.forEach((_, i) => { wait[i] = Math.floor(i / 4) * .024; });
    const away = you.away;
    if (!away) Object.assign(you, box.home, {size: box.small});
    you.away = away || !usual();
    const first = () => { const x = goal.hills[0].x / 100 * box.w; return {x, y: resting(x)}; }, lift = clamp(box.w * .04, 26, 56);
    if (!usual()) you.plan = [hop(first, clamp(.55 + Math.abs(first().x - you.x) / 3600, .6, .95), lift), roll(1.6)];
    else if (away) you.plan = [hop(() => box.home, .85, lift, true)];
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    // Reading the new sky colour waits for the next frame, so the tap itself never waits for the page.
    requestAnimationFrame(tint);
  }

  measure(); tint(); change();
  // Colours may ease from now on. Before this they would fade in from nothing while the page loads.
  requestAnimationFrame(() => requestAnimationFrame(() => page.classList.add('guided-start-ready')));
  new MutationObserver(change).observe(scope, {attributes: true, attributeFilter: ['data-mode', 'data-minutes', 'data-equipment']});
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible && raf) settle(); }).observe(scene.closest('.guided-start'));
  // Places are measured once, and again only when the headline, the choices or the land change size.
  const open = page.querySelector('.guided-start-open'), extent = () => [scene.clientWidth, scene.clientHeight, open.offsetHeight].join(), resized = new ResizeObserver(() => { const fresh = extent(); if (size !== fresh) settle(); size = fresh; });
  let size = extent();
  resized.observe(scene); resized.observe(open);
  onCalmChange(() => { if (raf) settle(); });
  // The way back disappears once it is used, so the keyboard moves on to the link beside it.
  page.querySelector('.guided-start-home')?.addEventListener('click', event => { if (!event.detail) page.querySelector('.guided-start-go').focus({preventScroll: true}); });
  addEventListener('beforeprint', settle);
  document.fonts?.ready.then(() => { if (!raf) settle(); });
}

const page = globalThis.document?.querySelector('.guided-page');
if (page) start(page);
