// Today's session as washing on a line. Each piece of cloth is one part of the session and its
// length is its minutes. The same layout and drawing make the still page and every moving frame.
import {BASE, buildSession} from './session-model.mjs';
import {gust, sail, watch, scatter, calm, clamp, lerp} from './second-wind-breeze.mjs';

const round = value => Math.round(value * 10) / 10;
const usual = new Map(buildSession(BASE).blocks.map(block => [block.id, block.minutes]));

/** The length a piece hangs at. A piece that moved to Friday keeps its own length there. */
export const lengthOf = block => block.minutes || usual.get(block.id) || 0;
/** One stripe at the hem for each set (or carry length). */
export const stripesOf = block => Number(/^(\d) (?:sets|lengths)/.exec(block.detail)?.[1] ?? 0);

/*
 * Layout. Three arrangements are worked out together and the stylesheet picks one:
 *   w  wide screens: one line for today and a short line of its own for Friday
 *   m  small laptops and tablets: one line, and Friday takes the last place when it is needed
 *   p  phones: three to a line, on two or three lines
 * Positions are shares of the line's width, so nothing has to be measured to place a piece.
 */
export const arrangements = ['w', 'm', 'p'];
const FRIDAY = 3;
const dip = t => 4 * t * (1 - t);
export function place(session) {
  const today = session.blocks.filter(block => block.change !== 'moved');
  const moved = session.blocks.filter(block => block.change === 'moved');
  const all = [...today, ...moved], away = moved.length > 0;
  const room = block => Math.max(lengthOf(block), usual.get(block.id) ?? 0);
  const none = {a: 0, b: 0, row: 0, up: 0, on: 0};
  const pieces = new Map(all.map(block => [block.id, {}]));
  const put = (key, block, x, rope, index) => { const t = (x - rope.a) / (rope.b - rope.a); pieces.get(block.id)[key] = {x, t, dip: dip(t), row: rope.row, up: rope.up, rope: index}; };
  const tallest = Math.max(...usual.values());

  const line = (key, start, end, slots, friday) => {
    const slot = (end - start) / slots, split = friday ? friday.a : end;
    const main = {a: 0, b: friday ? split : 100, row: 0, up: 0, on: 1};
    today.forEach((block, index) => put(key, block, start + slot * (index + .5), main, 0));
    if (friday) moved.forEach(block => put(key, block, friday.x, friday, FRIDAY));
    return {key, slot, tall: tallest, rows: 1, ropes: [main, none, none, friday ?? none], posts: [{x: 0, row: 0, up: 0, on: 1}, {x: split, row: 0, up: 0, on: friday ? 1 : 0}, {x: 100, row: 0, up: 0, on: 1}]};
  };
  const wide = line('w', 10.6, 80.8, today.length, {a: 82, b: 100, row: 0, up: 0, on: 1, x: 91.2});
  const slots = all.length, step = 87 / slots, split = 100 - step;
  const middle = line('m', 12.4, away ? split - .6 : 99.4, today.length, away ? {a: split, b: 100, row: 0, up: 0, on: 1, x: split + step / 2} : null);

  const lines = [];
  for (let index = 0; index < all.length; index += 3) lines.push(all.slice(index, index + 3));
  let up = 0;
  const ropes = [none, none, none, none], third = 100 / 3;
  lines.forEach((blocks, row) => {
    const last = row === lines.length - 1, cut = away && last ? third * (blocks.length - 1) : 100;
    ropes[row] = {a: 0, b: cut, row, up, on: 1};
    if (cut < 100) ropes[FRIDAY] = {a: cut, b: 100, row, up, on: 1};
    blocks.forEach((block, index) => { const friday = block.change === 'moved'; put('p', block, third * (index + .5), friday ? ropes[FRIDAY] : ropes[row], friday ? FRIDAY : row); });
    up += Math.max(...blocks.map(room));
  });
  const far = ropes[FRIDAY];
  const small = {key: 'p', slot: third, tall: up, rows: lines.length, ropes, posts: [{x: 0, row: 0, up: 0, on: 1}, {x: far.a, row: far.row, up: far.up, on: far.on}, {x: 100, row: 0, up: 0, on: 1}]};
  return {pieces, w: wide, m: middle, p: small};
}

const list = entries => entries.map(([name, value]) => `--${name}:${Math.round(value * 1000) / 1000}`).join(';');
const each = make => list(arrangements.flatMap(make));
export const styles = {
  line: plan => each(key => [[`${key}-slot`, plan[key].slot], [`${key}-tall`, plan[key].tall], [`${key}-rows`, plan[key].rows]]),
  piece: (spot, length) => `--m:${length};${each(key => [[`${key}-x`, spot[key].x], [`${key}-dip`, spot[key].dip], [`${key}-row`, spot[key].row], [`${key}-up`, spot[key].up]])}`,
  rope: (plan, index) => each(key => { const {a, b, row, up, on} = plan[key].ropes[index]; return [[`${key}-a`, a], [`${key}-b`, b], [`${key}-row`, row], [`${key}-up`, up], [`${key}-on`, on]]; }),
  post: (plan, index) => each(key => { const {x, row, up, on} = plan[key].posts[index]; return [[`${key}-x`, x], [`${key}-row`, row], [`${key}-up`, up], [`${key}-on`, on]]; })
};

// Cloth. Striped cream for the easy parts, whole colours for the lifts.
export const cloths = {
  warmup: {base: '#fffdf8', fold: '#f3dfc0', band: '#dcb06a', light: true},
  squat: {base: '#4a1f3f', fold: '#582a4c', band: '#e0a33b'},
  pull: {base: '#7a4069', fold: '#6d365d', band: '#f8e7c4'},
  push: {base: '#e6ad4b', fold: '#e0a33b', band: '#5b2a4e', light: true},
  single: {base: '#f1e2eb', fold: '#e7d1de', band: '#7a4069', light: true},
  carry: {base: '#2f5547', fold: '#3b6354', band: '#f0c777'},
  mobility: {base: '#dde9e2', fold: '#c3d5cb', band: '#7f9a8c', light: true},
  cooldown: {base: '#fffdf8', fold: '#f8e0ae', band: '#e0a33b', light: true}
};
const COLUMNS = 8, ROWS = 6;
const trace = points => points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L');
/**
 * One piece of cloth hanging from two pegs. `lean` is how far the wind carries it, `stir` how much
 * it ripples. Both are 0 when the air is calm. Stripes stay below `clear`, where the words end.
 */
export function sheet({width, height, box = width, lean = 0, stir = 0, time = 0, phase = 0, stripes = 0, slim = false, clear = 0}) {
  const left = (box - width) / 2;
  const at = (u, v) => {
    const slack = Math.max(-1.6, 5.5 * (1 - ((u - .5) / .34) ** 2)) * (1 - v) ** 2;
    const hem = v ** 5 * (2.8 * Math.sin(u * 8.5 + phase) - 8 * Math.abs(2 * u - 1) ** 9);
    return [
      left + width * u + 1.8 * v * Math.sin(v * 5 + phase + u * 3) + lean * height * .4 * v ** 1.55 * (.84 + .32 * u) + stir * 10 * v * Math.sin(v * 5.6 - time * 7.2 + u * 2.4 + phase),
      v * height + slack + hem - Math.abs(lean) * height * .15 * v ** 2 * (.8 + .4 * (lean < 0 ? 1 - u : u)) + stir * 7 * v ** 1.4 * Math.sin(time * 6 + u * 5.2 + phase)
    ];
  };
  const down = u => Array.from({length: ROWS + 1}, (_, row) => at(u, row / ROWS));
  const across = v => Array.from({length: COLUMNS + 1}, (_, column) => at(column / COLUMNS, v));
  const edge = [...across(0), ...down(1).slice(1), ...across(1).reverse().slice(1), ...down(0).reverse().slice(1, -1)];
  const strips = [];
  for (let column = 1; column < COLUMNS; column += 2) strips.push(`M${trace(down(column / COLUMNS))}L${trace(down((column + 1) / COLUMNS).reverse())}Z`);
  const thick = slim ? 3 : 6, pace = slim ? 6.4 : 12, bands = [];
  for (let index = 0; index < stripes; index += 1) {
    const low = 1 - ((slim ? 4.5 : 10) + index * pace) / height;
    if (low * height - thick < clear) break;
    bands.push(`M${trace(across(low - thick / height))}L${trace(across(low).reverse())}Z`);
  }
  // Pieces without sets end in a fringe instead.
  if (!stripes) for (let index = 0; index < 15; index += 1) {
    const [x, y] = at((index + .5) / 15, 1), long = (slim ? 5 : 8) + index % 3, lag = lean * 5 + stir * 3 * Math.sin(time * 9 + index);
    bands.push(`M${round(x - 1.5)} ${round(y - 2)}h3L${round(x + 1.2 + lag)} ${round(y + long)}h-2.4Z`);
  }
  const drift = 6 + Math.abs(lean) * 10;
  return {shade: `M${trace(edge.map(([x, y]) => [x + drift, y + 7]))}Z`, body: `M${trace(edge)}Z`, folds: strips.join(''), bands: bands.join('')};
}
/** Where the hem of a shortened piece used to be. It stays still so the difference can be read. */
export const oldHem = (box, height) => `M3 ${round(height - 5)}q${round(box * .13)} 9 ${round(box * .27)} 3t${round(box * .27)} 1t${round(box * .27)} 1t${round(box * .19 - 6)}-3`;

/** A rope from post to post, in a box 100 wide. `drawn` runs it out from the left. */
export function rope({sag, lift = 0, stir = 0, time = 0, bounce = 0, drawn = 1}) {
  const points = Array.from({length: 25}, (_, index) => { const t = index / 24 * drawn; return [t * 100, sag * dip(t) + swing(t, {lift, stir, time, bounce})]; });
  return `M${trace(points)}`;
}
/** How far the rope is from rest at one place along it. Pegged cloth rides on the same movement. */
const swing = (t, {lift, stir, time, bounce}) => Math.sin(Math.PI * t) * (bounce - lift * 5 + stir * 5 * Math.sin(time * 5 - t * 6.5));

const shorter = block => block.minutes > 0 && block.minutes < usual.get(block.id);
/** A name that only breaks between words, never at its hyphen. */
export const nameOf = block => block.name.replaceAll('-', '\u2060-\u2060');
/** The small note beside the minutes: what the piece was before, or that it is new. */
export const noteOf = block => shorter(block) ? `was ${usual.get(block.id)}` : usual.has(block.id) ? '' : 'new';
/** The same for a screen reader, which always gets the true minutes even while the numbers count. */
export const toldOf = block => block.minutes ? `${block.minutes} minutes${noteOf(block) && `, ${noteOf(block)}`}: ` : '';

// From here on: the browser.

const SPRING = {slide: [70, 13], drop: [95, 11.5], fly: [30, 9.2], rise: [42, 9.5], lean: [52, 5.2], twang: [190, 8]};
const pull = (value, speed, target, [stiff, damp], dt) => { const next = speed + ((target - value) * stiff - speed * damp) * dt; return [value + next * dt, next]; };

export function start() {
  const scope = document.querySelector('.sw-adapt'), line = scope.querySelector('.sw-line'), cloth = line.querySelector('.sw-l-cloths');
  const yard = scope.querySelector('.sw-l-yard'), total = line.querySelector('[data-view=total]'), giveback = scope.querySelector('[data-giveback]');
  const undo = scope.querySelector('[data-undo]'), shortcut = scope.querySelector('[data-shortcut]');
  const ropes = [...line.querySelectorAll('.sw-l-rope')].map(el => ({el, path: el.querySelector('path'), bounce: 0, speed: 0}));
  const posts = [...line.querySelectorAll('.sw-l-post')], grasses = [...scope.querySelectorAll('[data-sway]')], winds = [...scope.querySelectorAll('.sw-l-breath path')];
  const pattern = cloth.firstElementChild.cloneNode(true);
  const pieces = new Map(), air = [];
  let mode = 'w', scale = 1, sag = 0, session = read(), plan = place(session), drawn = 1, waiting = false;
  let changed = false, shown = session.minutes, power = 0, frame = 0, last = 0, seen = lines(), pressed = false;

  function read() { return buildSession({mode: 'strength', minutes: scope.dataset.minutes, equipment: scope.dataset.equipment}); }
  function lines() { return new Set([...scope.querySelectorAll('.sw-l-answer li')].map(item => item.textContent)); }

  function adopt(el, block) {
    const part = name => el.querySelector(`.${name}`);
    const piece = {id: block.id, el, sheet: part('sw-l-sheet'), hang: part('sw-l-hang'), text: part('sw-l-words'), pegs: part('sw-l-pegs'), count: part('sw-l-count'), minutes: part('sw-l-min'), told: part('sw-l-told'), was: part('sw-l-was'), name: part('sw-l-name'), detail: part('sw-l-detail'), svg: el.querySelector('svg'), paths: Object.fromEntries([...el.querySelectorAll('[data-part]')].map(path => [path.dataset.part, path])),
      block, m: lengthOf(block), mv: 0, x: 0, xv: 0, y: 0, yv: 0, lean: 0, leanV: 0, wide: 0, wideV: 0, wait: 0, turn: 1, size: 1, sizeV: 0, flying: false, leaving: 0, force: 0, box: 0, tall: 0};
    piece.phase = [...block.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 6;
    pieces.set(block.id, piece);
    return piece;
  }
  const words = (piece, block) => { piece.name.textContent = nameOf(block); piece.detail.textContent = block.detail; };

  function measure() {
    const style = getComputedStyle(line);
    mode = style.getPropertyValue('--mode').trim() || 'w';
    sag = parseFloat(style.getPropertyValue('--sag')) || 0;
    for (const piece of pieces.values()) {
      if (piece.leaving) continue;
      piece.left = piece.el.offsetLeft; piece.top = piece.el.offsetTop;
      piece.box = piece.sheet.offsetWidth; piece.tall = piece.sheet.offsetHeight; piece.middle = piece.text.offsetHeight / 2;
      piece.svg.setAttribute('viewBox', `0 0 ${piece.box} ${piece.tall}`);
      scale = piece.tall / lengthOf(piece.block);
      const hem = shorter(piece.block) ? oldHem(piece.box, usual.get(piece.id) * scale) : '';
      piece.paths.mark.setAttribute('d', hem);
      piece.paths.was.setAttribute('d', hem && `${hem}V8H3Z`);
    }
  }

  /** Force where a piece hangs: the same gust, felt a little later further along the line. */
  function felt(now, lag) {
    for (let index = air.length - 1; index >= 0; index -= 1) if (air[index][0] <= now - lag) return air[index][1];
    return 0;
  }

  function draw(piece, force, time) {
    const {block, paths} = piece, spot = plan.pieces.get(piece.id)?.[mode] ?? piece.spot, line = ropes[spot.rope];
    const airborne = piece.leaving ? 1 : piece.flying ? clamp((Math.abs(piece.x) + Math.abs(piece.y)) / 60) : 0;
    const lean = piece.lean, stir = Math.min(1.4, force + Math.abs(piece.leanV) * .07 + airborne * .7);
    const height = Math.max(30, piece.m * scale), width = piece.box + piece.wide;
    const shape = sheet({width, height, box: piece.box, lean, stir, time, phase: piece.phase, stripes: stripesOf(block), slim: mode === 'p', clear: piece.middle * 2 - 4});
    paths.shade.setAttribute('d', shape.shade); paths.body.setAttribute('d', shape.body); paths.folds.setAttribute('d', shape.folds); paths.bands.setAttribute('d', shape.bands);
    // The words ride on the cloth: same sideways carry and slope as the fabric behind them.
    const depth = Math.min(.95, piece.middle / height), slope = lean * .62 * depth ** .55;
    piece.text.style.transform = lean ? `translate(${round(lean * height * .4 * depth ** 1.55 - slope * piece.middle)}px,${round(-Math.abs(lean) * height * .15 * depth ** 2)}px) skewX(${round(Math.atan(slope) * 57.3)}deg)` : '';
    const ride = (1 - airborne) * swing(spot.t, {lift: force, stir: force, time, bounce: line.bounce});
    piece.el.style.translate = `${round(piece.x)}px ${round(piece.y + ride)}px`;
    piece.el.style.rotate = airborne ? `${round(clamp(piece.xv / 70, -14, 14) * airborne + 5 * airborne * Math.sin(time * 8 + piece.phase))}deg` : '';
    piece.el.style.scale = piece.size === 1 ? '' : String(round(piece.size * 100) / 100);
    piece.el.style.zIndex = airborne ? '3' : '';
    piece.pegs.style.translate = airborne ? `0 ${round(-16 * airborne)}px` : '';
    piece.pegs.style.opacity = airborne ? String(round(1 - airborne)) : '';
    piece.hang.style.transform = piece.turn < 1 ? `scaleX(${round(Math.max(.04, Math.abs(Math.cos(Math.PI * piece.turn))) * 100) / 100})` : '';
    if (piece.leaving) piece.el.style.opacity = String(round(clamp(2.4 - piece.leaving * 2)));
    // While the cloths first unroll, the minutes already read true. They only count when the plan changes.
    const minutes = String(waiting || !changed ? piece.block.minutes : Math.round(clamp(piece.m, Math.min(piece.from ?? piece.m, piece.block.minutes), Math.max(piece.from ?? piece.m, piece.block.minutes))));
    if (piece.block.minutes && piece.count.textContent !== minutes) piece.count.textContent = minutes;
  }

  function drawAll(time) {
    for (const piece of pieces.values()) draw(piece, piece.force, time);
    for (const {path, bounce} of ropes) path.setAttribute('d', rope({sag, lift: power, stir: power, time, bounce, drawn}));
    for (const grass of grasses) { const sway = Number(grass.dataset.sway); grass.style.transform = power ? `rotate(${round(power * (sway + 2.4 * Math.sin(time * 6 + sway * 9)))}deg)` : ''; }
  }

  /** Puts everything straight where it belongs: at rest, after a resize, or with reduced motion. */
  function settle() {
    for (const piece of [...pieces.values()]) {
      if (piece.leaving) { piece.el.remove(); pieces.delete(piece.id); continue; }
      Object.assign(piece, {m: lengthOf(piece.block), mv: 0, x: 0, xv: 0, y: 0, yv: 0, lean: 0, leanV: 0, wide: 0, wideV: 0, wait: 0, size: 1, sizeV: 0, force: 0, flying: false, turn: 1, from: undefined});
      words(piece, piece.block);
    }
    for (const line of ropes) { line.bounce = 0; line.speed = 0; }
    drawn = 1; power = 0; shown = session.minutes; total.textContent = String(shown);
    drawAll(0);
  }

  /** Before the line is seen: the cloth is gathered up to its words, so nothing readable is hidden. */
  function gather() {
    drawn = 0;
    for (const piece of pieces.values()) piece.m = piece.from = Math.min(lengthOf(piece.block), (piece.middle * 2 + 10) / scale);
    drawAll(0);
  }

  function step(dt, now) {
    let busy = false;
    if (drawn < 1 && !waiting) { drawn = Math.min(1, drawn + dt * 1.7); busy = true; }
    for (const piece of [...pieces.values()]) {
      const force = felt(now, (piece.left ?? 0) / line.offsetWidth * 420);
      piece.force = force;
      [piece.lean, piece.leanV] = pull(piece.lean, piece.leanV, force * (mode === 'p' ? .4 : .52) - clamp(piece.xv / 1500, -.5, .35), SPRING.lean, dt);
      if (piece.leaving) {
        piece.leaving += dt; piece.xv += 1500 * dt; piece.yv -= 130 * dt; piece.x += piece.xv * dt; piece.y += piece.yv * dt; busy = true;
        if (piece.leaving > 1.3) { piece.el.remove(); pieces.delete(piece.id); }
        continue;
      }
      if (waiting) continue;
      if (piece.wait > 0) { piece.wait -= dt; busy = true; continue; }
      const target = lengthOf(piece.block);
      [piece.m, piece.mv] = pull(piece.m, piece.mv, target, SPRING.drop, dt);
      [piece.x, piece.xv] = pull(piece.x, piece.xv, 0, piece.flying ? SPRING.fly : SPRING.slide, dt);
      [piece.y, piece.yv] = pull(piece.y, piece.yv, 0, piece.flying ? SPRING.rise : SPRING.slide, dt);
      [piece.wide, piece.wideV] = pull(piece.wide, piece.wideV, 0, SPRING.slide, dt);
      [piece.size, piece.sizeV] = pull(piece.size, piece.sizeV, 1, SPRING.slide, dt);
      if (piece.turn < 1) {
        const before = piece.turn; piece.turn = Math.min(1, piece.turn + dt * 2.6); busy = true;
        if (before < .5 && piece.turn >= .5) words(piece, piece.block);
      }
      if (piece.flying && Math.hypot(piece.x, piece.y) < 9 && Math.hypot(piece.xv, piece.yv) < 240) {
        piece.flying = false; ropes[plan.pieces.get(piece.id)[mode].rope].speed += 210;
      }
      if (Math.abs(piece.m - target) > .01 || Math.abs(piece.mv) > .05 || Math.abs(piece.x) + Math.abs(piece.y) + Math.abs(piece.wide) > .2 || Math.abs(piece.size - 1) > .004 || Math.abs(piece.xv) + Math.abs(piece.yv) > 2 || Math.abs(piece.lean) + Math.abs(piece.leanV) > .008) busy = true;
    }
    for (const line of ropes) {
      [line.bounce, line.speed] = pull(line.bounce, line.speed, 0, SPRING.twang, dt);
      if (Math.abs(line.bounce) > .1 || Math.abs(line.speed) > 1) busy = true;
    }
    if (shown !== session.minutes) { shown = lerp(shown, session.minutes, 1 - Math.exp(-dt * 5)); if (Math.abs(shown - session.minutes) < .3) shown = session.minutes; busy = true; }
    return busy;
  }

  function tick(now) {
    const dt = clamp((now - last) / 1000, .001, .05); last = now;
    const parts = Math.ceil(dt / .009);
    let busy = false;
    for (let index = 0; index < parts; index += 1) busy = step(dt / parts, now);
    if (!busy && !power) { frame = 0; air.length = 0; if (waiting) gather(); else settle(); return; }
    drawAll(now / 1000);
    const minutes = String(Math.round(shown));
    if (total.textContent !== minutes) total.textContent = minutes;
    frame = requestAnimationFrame(tick);
  }
  function wake() { if (!frame && !calm()) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  /** The breeze itself, drawn as loose honey lines that run across the yard and are gone. */
  function breathe() {
    if (calm() || !Element.prototype.animate) return;
    winds.forEach((path, index) => path.animate([{strokeDashoffset: .42, opacity: 1}, {strokeDashoffset: -1.02, opacity: 1}], {duration: 1150 + index * 260, delay: index * 110, easing: 'cubic-bezier(.3,.1,.35,1)'}));
  }

  function change() {
    const next = read();
    if (next.minutes === session.minutes && next.equipment === session.equipment) return;
    const before = new Map([...pieces].map(([id, piece]) => [id, {left: piece.left + piece.x, top: piece.top + piece.y, box: piece.box + piece.wide, row: plan.pieces.get(id)?.[mode].row, rope: plan.pieces.get(id)?.[mode].rope}]));
    session = next; plan = place(session); waiting = false; changed = true;
    // The body section further down shows the same example, so it hears about the change.
    document.dispatchEvent(new CustomEvent('sw:session', {detail: {mode: 'strength', minutes: session.minutes, equipment: session.equipment}}));
    line.setAttribute('style', styles.line(plan));
    ropes.forEach(({el}, index) => el.setAttribute('style', styles.rope(plan, index)));
    posts.forEach((el, index) => el.setAttribute('style', styles.post(plan, index)));
    const still = calm(), fresh = new Set();
    for (const [id, piece] of pieces) {
      if (session.blocks.some(block => block.id === id) || piece.leaving) continue;
      if (still) { piece.el.remove(); pieces.delete(id); continue; }
      // Taken off the line: it keeps its place in the air while the rest move, then blows away.
      piece.spot = {t: 0, rope: 0}; piece.leaving = .001; piece.xv = 260; piece.yv = -250;
      piece.el.setAttribute('aria-hidden', 'true'); piece.el.classList.add('is-loose');
    }
    session.blocks.forEach((block, index) => {
      let piece = pieces.get(block.id);
      if (!piece) {
        piece = adopt(pattern.cloneNode(true), block); fresh.add(block.id);
        piece.el.dataset.id = block.id;
        for (const [name, colour] of [['body', 'base'], ['folds', 'fold'], ['bands', 'band']]) piece.paths[name].setAttribute('fill', cloths[block.id][colour]);
      }
      if (piece.leaving) { piece.leaving = 0; piece.el.style.opacity = ''; piece.el.removeAttribute('aria-hidden'); piece.el.classList.remove('is-loose'); }
      const renamed = piece.block.name !== block.name && !still;
      piece.block = block;
      piece.el.dataset.change = block.change; piece.el.classList.toggle('is-light', Boolean(cloths[block.id].light));
      piece.el.setAttribute('style', styles.piece(plan.pieces.get(block.id), lengthOf(block)));
      piece.minutes.hidden = !block.minutes; piece.was.textContent = noteOf(block); piece.told.textContent = toldOf(block);
      if (renamed) piece.turn = piece.turn < .5 ? piece.turn : piece.turn < 1 ? 1 - piece.turn : 0;
      else if (piece.turn >= .5) words(piece, block); else piece.detail.textContent = block.detail;
      if (cloth.children[index] !== piece.el) cloth.insertBefore(piece.el, cloth.children[index] ?? null);
    });
    measure();
    arriveLines();
    // The button that was pressed gives way to the sentence it said, so keyboard focus moves on to Undo.
    const short = session.minutes === 20;
    if (shortcut.hidden && pressed) undo.focus({preventScroll: true});
    pressed = false;
    if (still) { settle(); return; }

    const home = line.getBoundingClientRect(), basket = line.querySelector('.sw-l-basket').getBoundingClientRect(), width = line.offsetWidth;
    for (const piece of pieces.values()) {
      if (piece.leaving) continue;
      const old = before.get(piece.id), spot = plan.pieces.get(piece.id)[mode];
      piece.wait = Math.max(0, piece.left / width) * .3;
      if (fresh.has(piece.id)) {
        // New pieces are lifted out of the basket by the wind.
        piece.x = basket.left - home.left + basket.width / 2 - piece.left - piece.box / 2; piece.y = basket.top - home.top - piece.top; piece.m = lengthOf(piece.block) * .6; piece.size = .2;
        piece.flying = true; piece.wait = .06 + piece.left / width * .22; piece.yv = -620; piece.xv = 200;
      } else {
        piece.x = old.left - piece.left; piece.y = old.top - piece.top; piece.wide = old.box - piece.box;
        const jump = old.row === undefined || old.row !== spot.row || old.rope !== spot.rope;
        if (jump && !piece.flying) {
          piece.flying = true; piece.wait = .08;
          const far = Math.hypot(piece.x, piece.y);
          piece.yv = -Math.min(1450, 400 + far * 2.2); piece.xv = 0;
          if (old.rope !== undefined) ropes[old.rope].speed -= 170;
        }
      }
      piece.from = piece.m;
    }
    breathe(); gust(1.1);
    // Loose leaves are kept for the one big change: the day that got short.
    if (!short) return wake();
    const [x, y] = [cloth.offsetLeft + width * .1, line.offsetTop + line.offsetHeight * .5];
    scatter(x, y, {count: mode === 'p' ? 4 : 6, reach: Math.min(700, width * .7), host: yard});
    wake();
  }

  /** Lines of the answer that changed are carried in by the same gust. They are readable all the way. */
  function arriveLines() {
    const items = [...scope.querySelectorAll('.sw-l-answer li')], fresh = items.filter(item => !seen.has(item.textContent));
    seen = lines();
    if (giveback) giveback.textContent = {20: '15 min given back', 35: 'The whole 35 minutes', 50: '15 min more'}[session.minutes];
    if (calm() || !Element.prototype.animate) return;
    fresh.forEach((item, index) => item.animate([{translate: '-34px 6px', rotate: '-1.4deg'}, {translate: '7px -2px', rotate: '.5deg', offset: .55}, {translate: '0 0', rotate: '0deg'}], {duration: 760, delay: Math.min(index * 60, 300), easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards'}));
    for (const mark of scope.querySelectorAll('.sw-l-mark path')) if (fresh.some(item => mark.closest('section').contains(item))) mark.animate([{strokeDashoffset: 1}, {strokeDashoffset: 0}], {duration: 620, easing: 'cubic-bezier(.4,0,.2,1)'});
  }

  [...cloth.children].forEach((el, index) => adopt(el, session.blocks[index]));
  measure(); settle();
  shortcut.addEventListener('click', () => { pressed = document.activeElement === shortcut; });
  new MutationObserver(change).observe(scope, {attributes: true, attributeFilter: ['data-minutes', 'data-equipment']});
  new ResizeObserver(() => { measure(); if (waiting) gather(); else if (!frame) settle(); }).observe(line);
  sail(line, force => {
    if (!force && !frame) { power = 0; return; }
    power = force; air.push([performance.now(), force]); if (air.length > 120) air.shift();
    wake();
  });

  // A pointer brushing past a piece sets it swinging.
  cloth.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || calm()) return;
    const piece = pieces.get(event.target.closest('.sw-l-cloth')?.dataset.id);
    if (piece && !piece.flying) { piece.leanV = clamp(piece.leanV + event.movementX * .06, -2.6, 2.6); wake(); }
  });

  // Arriving: the rope runs out from the left post, then each piece unrolls as the gust reaches it.
  if (calm() || line.getBoundingClientRect().top < document.documentElement.clientHeight) return;
  waiting = true; gather();
  watch(line, () => {
    waiting = false;
    const width = line.offsetWidth;
    if (drawn < 1) for (const piece of pieces.values()) { piece.wait = .16 + piece.left / width * .75; piece.x = (-26 - piece.left / width * 40) * (mode === 'p' ? .5 : 1); piece.leanV = 1.2; }
    breathe(); gust(1.15); wake();
  }, {margin: '0px 0px -28% 0px'});
}
