// The opening scene: a session drawn as hills, and one amber ball that is you.
// The geometry is shared with the static build, so the scene is complete before this script runs.
import {buildSession} from './session-model.mjs';
import {calm as still, onCalmChange, clamp, mix} from './variant-guided-motion.mjs';

export const GROUND = 15, LEFT = 1.5, SPAN = 86.5;
export const BELL = 'M-.68 0C-.48 0-.5-1 0-1S.48 0 .68 0Z';
const slots = [['warmup', 'settle'], ['squat', 'spine'], ['pull', 'hips'], ['push', 'shoulders'], ['single'], ['carry'], ['mobility'], ['cooldown', 'rest']];

/** One hill for each part of the day, in percentages of the scene. Empty hills keep their place in the row. */
export function landscape(session) {
  const soft = session.mode === 'calm', scale = Math.max(35, session.minutes);
  let edge = LEFT;
  const hills = slots.map(ids => {
    const block = session.blocks.find(item => ids.includes(item.id)), m = block?.minutes ?? 0, w = m / scale * SPAN;
    const name = m ? (soft ? block.role : block.name) : '';
    edge += w;
    return {m, name, x: edge - w / 2, w, h: m ? (soft ? 9 + m * 2.5 : m * 7.1) : 0, k: soft ? 1.3 : 1, need: soft ? name.length * .36 : Math.max(name.length / 2 + .5, ...name.split(/ |(?<=-)/).map(word => word.length)) * .54};
  });
  // The flag stands where the last slope meets the ground, so the ball never leans on a hill.
  const last = hills.at(-1), room = 35 - session.minutes, sign = room < 10 ? null : soft ? ['Strength', 'Thursday'] : ['Carry', 'Friday'];
  return {hills, end: edge + last.w * (last.k * .68 - .5), total: session.minutes, soft, scale, back: soft ? 0 : Math.max(0, room), sign};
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
export const describe = session => `${session.title}, ${session.minutes} minutes, drawn as a row of hills: ${session.blocks.filter(block => block.minutes).map(block => `${block.name} ${block.minutes}`).join(', ')}.`;
const dayOf = ({mode, minutes, equipment}) => mode === 'calm' ? 'calm' : equipment === 'dumbbells' && minutes === 35 ? 'usual' : equipment === 'dumbbells' && minutes === 20 ? 'short' : equipment === 'bodyweight' && minutes === 35 ? 'free' : 'own';

function start(page) {
  const scope = page.querySelector('[data-session-scope]'), scene = page.querySelector('.guided-start-land'), stop = page.querySelector('.guided-start-stop'), ball = page.querySelector('.guided-start-ball');
  if (!scope || !scene || !stop || !ball) return;
  const find = selector => scene.querySelector(selector), all = selector => [...scene.querySelectorAll(selector)];
  const shapes = all('.guided-start-hill'), parts = all('.guided-start-part'), nums = parts.map(part => part.querySelector('b')), names = parts.map(part => part.querySelector('i'));
  const flag = find('.guided-start-flag'), sum = flag.querySelector('b'), given = find('.guided-start-back b'), sign = all('.guided-start-sign span');
  const read = () => ({mode: scope.dataset.mode, minutes: Number(scope.dataset.minutes), equipment: scope.dataset.equipment});
  const usual = () => page.dataset.day === 'usual';

  // Every number that can move is a small spring: x, width, height, softness and minutes per hill, then the end and the total.
  const flat = land => [...land.hills.flatMap(hill => [hill.x, hill.w, hill.h, hill.k, hill.m]), land.end, land.total];
  let goal = landscape(buildSession(read())), target = flat(goal), from = [...target], value = [...target];
  const speed = target.map(() => 0), wait = target.map(() => 0), sums = target.length - 1;
  const standing = () => goal.hills.map((_, i) => ({x: value[i * 5], w: Math.max(0, value[i * 5 + 1]), h: Math.max(0, value[i * 5 + 2]), k: value[i * 5 + 3]}));
  // Counts grow with their hill but never past the true number.
  const count = (el, i) => { const text = String(Math.round(clamp(value[i], Math.min(from[i], target[i]), Math.max(from[i], target[i]))) || ''); if (el.textContent !== text) el.textContent = text; };
  let hills = standing(), visible = true, raf = 0, last = 0;

  const box = {w: 1, h: 1, r: 14, small: 1, home: {x: 0, y: 0}};
  const you = {x: 0, y: 0, turn: 0, size: 1, squash: 0, bounce: 0, plan: [], away: false};
  function measure() {
    const land = scene.getBoundingClientRect(), dot = stop.getBoundingClientRect();
    box.w = land.width || 1; box.h = land.height || 1; box.r = (parseFloat(getComputedStyle(scene).getPropertyValue('--ball')) || 28) / 2;
    box.small = dot.width / (box.r * 2) || 1; box.home = {x: dot.left + dot.width / 2 - land.left, y: dot.top + dot.height / 2 - land.top};
  }
  /** Where the middle of the ball sits when it touches the land at x, in pixels from the top left of the scene. */
  function resting(x, on = hills) {
    let top = 0;
    for (let i = -4; i <= 4; i += 1) { const dx = i / 4.4 * box.r; top = Math.max(top, (GROUND + ridge(on, (x + dx) / box.w * 100)) / 100 * box.h + Math.sqrt(box.r ** 2 - dx * dx)); }
    return box.h - top;
  }
  const finish = () => goal.end / 100 * box.w + box.r;

  function draw() {
    hills.forEach((hill, i) => {
      shapes[i].setAttribute('transform', stand(hill));
      // Numbers hop out of the way when the ball comes over.
      const crest = box.h * (1 - (GROUND + hill.h) / 100), aside = Math.abs(hill.x / 100 * box.w - you.x);
      const near = you.away ? clamp(1 - (aside - box.r) / (box.r * 1.9)) * clamp((you.y - crest + box.r * 5) / (box.r * 3)) : 0;
      const pose = {x: hill.x, w: hill.w, h: hill.h, s: clamp(hill.h / 7), lift: near * near * (3 - 2 * near) * (box.r * 2 + 4)};
      for (const key in pose) parts[i].style.setProperty(`--${key}`, pose[key].toFixed(2));
      count(nums[i], i * 5 + 4);
    });
    flag.style.setProperty('--end', value[sums - 1].toFixed(2)); count(sum, sums);
    const squash = clamp(you.squash, -.3, .42), grow = you.size / box.small;
    ball.style.transform = you.away ? `translate(${(you.x - box.home.x).toFixed(2)}px,${(you.y - box.home.y + squash * box.r * you.size).toFixed(2)}px) scale(${((1 + squash * .7) * grow).toFixed(4)},${((1 - squash) * grow).toFixed(4)})` : '';
    ball.firstElementChild.style.transform = you.away ? `rotate(${you.turn.toFixed(1)}deg)` : '';
    page.classList.toggle('guided-start-away', you.away);
  }

  // The ball follows a short plan of hops and rolls. Each step starts from wherever the ball is now.
  const hop = (to, time, lift, home) => {
    let t = -.07, begin;
    return dt => {
      begin ??= {...you}; t += dt;
      if (t < 0) { you.squash = .3 * (1 + t / .07); return false; }
      const s = Math.min(1, t / time), end = to(), drop = end.y - begin.y, a = Math.sqrt(Math.max(lift, lift - drop)), b = Math.sqrt(a * a + drop), before = you.x;
      you.x = mix(begin.x, end.x, s); you.y = begin.y - 2 * a * (a + b) * s + (a + b) ** 2 * s * s;
      you.turn += (you.x - before) / box.r * 40; you.size = mix(begin.size, home ? box.small : 1, s); you.squash = -.16 * Math.sin(Math.PI * s);
      if (s < 1) return false;
      you.bounce = 6.5; if (!home) hills.forEach((hill, i) => { if (Math.abs(hill.x / 100 * box.w - you.x) < 3) speed[i * 5 + 2] -= hill.h * 4.6; });
      return true;
    };
  };
  const roll = time => {
    let k = 0, x0, x1, high;
    // Slow over the top, quick through the dips, gentle at both ends.
    const pace = x => Math.sqrt(Math.max(high * .06, high - (box.h - resting(x)))) * Math.min(1, .45 + (x - x0) / (box.w * .1), Math.sqrt(Math.max(0, x1 - x) / (box.w * .13)) + .05);
    return dt => {
      if (!k) {
        x0 = you.x; x1 = finish();
        const now = hills, steps = 90, step = (x1 - x0) / steps; hills = goal.hills;
        const tops = Array.from({length: steps}, (_, i) => box.h - resting(x0 + step * i)), top = Math.max(...tops);
        high = top + (top - box.r - GROUND / 100 * box.h) * .3 + 12;
        for (let i = 0; i < steps; i += 1) k += step / pace(x0 + step * (i + .5));
        k /= time * Math.max(.55, (x1 - x0) / box.w); hills = now;
      }
      const before = you.x;
      you.x = Math.min(x1, you.x + pace(you.x) * k * dt); you.y = resting(you.x); you.turn += (you.x - before) / box.r * 57.3;
      // Each hill gives a little as the ball goes over.
      hills.forEach((hill, i) => { const crest = hill.x / 100 * box.w; if (hill.h > 2 && before < crest && you.x >= crest) speed[i * 5 + 2] -= hill.h * 1.7; });
      if (x1 - you.x > .4) return false;
      you.x = x1; flag.animate?.({rotate: ['0deg', '4deg', '-3deg', '1.5deg', '0deg']}, {duration: 620, easing: 'ease-out'});
      return true;
    };
  };

  function frame(now) {
    const dt = clamp((now - last) / 1000, .001, .034), [stiff, damp] = goal.soft ? [95, 13.5] : [190, 17.5];
    let busy = false; last = now;
    for (let i = 0; i < value.length; i += 1) {
      if ((wait[i] -= dt) > 0) { busy = true; continue; }
      for (let n = 0; n < 4; n += 1) { speed[i] += ((target[i] - value[i]) * stiff - speed[i] * damp) * dt / 4; value[i] += speed[i] * dt / 4; }
      if (Math.abs(target[i] - value[i]) < .02 && Math.abs(speed[i]) < .05) { value[i] = target[i]; speed[i] = 0; } else busy = true;
    }
    hills = standing();
    if (you.plan.length) { busy = true; if (you.plan[0](dt)) you.plan.shift(); }
    else if (you.away && !usual()) you.y = resting(you.x);
    for (let n = 0; n < 4; n += 1) { you.bounce -= (you.squash * 420 + you.bounce * 17) * dt / 4; you.squash += you.bounce * dt / 4; }
    if (Math.abs(you.squash) > .003 || Math.abs(you.bounce) > .06) busy = true;
    else { you.squash = you.bounce = 0; if (usual() && !you.plan.length) you.away = false; }
    draw();
    raf = busy ? requestAnimationFrame(frame) : 0;
  }
  /** Everything in its final place at once: reduced motion, out of sight, printing and resizing. */
  function settle() {
    cancelAnimationFrame(raf); raf = 0; you.plan = []; you.squash = you.bounce = 0; you.size = 1; speed.fill(0); wait.fill(0); value = [...target]; from = [...target]; hills = standing();
    measure(); you.away = !usual();
    if (you.away) { you.x = finish(); you.y = resting(you.x); }
    draw();
  }
  const tint = () => document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(page).getPropertyValue('--sky').trim());
  function rename() {
    goal.hills.forEach((hill, i) => {
      const card = names[i], text = card.firstElementChild, old = text.textContent;
      if (!hill.name || old === hill.name) return;
      parts[i].style.setProperty('--need', hill.need); text.textContent = hill.name;
      if (!visible || still() || !card.animate) return;
      if (Math.abs(target[i * 5 + 2] - value[i * 5 + 2]) < 1) speed[i * 5 + 2] = hill.h * 3.4;
      card.getAnimations().forEach(item => item.cancel()); card.dataset.old = old;
      card.animate({transform: [180, -24, 8, 0].map(turn => `perspective(300px) rotateX(${turn}deg)`), offset: [0, .62, .82]}, {duration: 620, delay: i * 55, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'backwards'}).onfinish = () => delete card.dataset.old;
    });
  }
  function change() {
    const session = buildSession(read()), key = JSON.stringify([session.mode, session.minutes, session.equipment]);
    if (key === scene.dataset.key) return;
    scene.dataset.key = key; goal = landscape(session); from = [...value]; target = flat(goal);
    page.dataset.day = dayOf(session);
    scene.setAttribute('aria-label', describe(session));
    Object.assign(scene.dataset, {back: goal.back, sign: Boolean(goal.sign), scale: goal.scale});
    if (goal.back) given.textContent = `${goal.back} min`;
    const signed = sign[1].textContent;
    goal.sign?.forEach((line, i) => { sign[i].textContent = line; });
    if (goal.sign && goal.sign[1] !== signed && visible && !still()) sign[0].closest('div').animate?.({transform: ['rotate(-70deg) scale(.2)', 'rotate(7deg)', 'rotate(-3deg)', 'none']}, {duration: 640, delay: 180, easing: 'ease-out', fill: 'backwards'});
    tint(); rename();
    if (!visible || still()) return settle();
    wait.forEach((_, i) => { wait[i] = Math.floor(i / 5) * .028; });
    measure();
    const away = you.away;
    if (!away) Object.assign(you, box.home, {size: box.small, turn: 0});
    you.away = away || !usual();
    const first = () => { const x = goal.hills[0].x / 100 * box.w; return {x, y: resting(x)}; }, near = you.x;
    const between = () => { const x = clamp((near + box.home.x) / 2, box.w * .1, box.w * .9); return {x, y: resting(x)}; };
    if (!usual()) you.plan = [hop(first, clamp(.5 + Math.abs(first().x - you.x) / 4200, .55, .85), clamp(box.w * .06, 34, 80)), roll(1.55)];
    else if (away) you.plan = [hop(between, .42, box.h * .22), hop(() => box.home, .62, 26, true)];
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  measure(); tint(); change();
  new MutationObserver(change).observe(scope, {attributes: true, attributeFilter: ['data-mode', 'data-minutes', 'data-equipment']});
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible && raf) settle(); }).observe(scene.closest('.guided-start'));
  let size = '';
  new ResizeObserver(() => { const now = `${scene.clientWidth} ${scene.clientHeight}`; if (size && size !== now) settle(); size = now; }).observe(scene);
  onCalmChange(() => { if (raf) settle(); });
  // The way back disappears once it is used, so the keyboard moves on to the link beside it.
  page.querySelector('.guided-start-home')?.addEventListener('click', event => { if (!event.detail) page.querySelector('.guided-start-go').focus({preventScroll: true}); });
  addEventListener('beforeprint', settle);
  document.fonts?.ready.then(() => { if (you.away && !raf) settle(); });
}

const page = globalThis.document?.querySelector('.guided-page');
if (page) start(page);
