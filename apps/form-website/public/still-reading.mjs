// Still, the later half of the day: the working example (RIPPLE) and the reading (DRIFT).
// The page reads completely without this file. Everything here answers a tap or an arrival.
import {arrive, reduced} from './still-motion.mjs';

/* ---------- Small scenes ---------- */

// Plates from a plant book: one ink, and one flat wash printed a little off its lines.
// `m1` to `m3` are the plants that sway when a card is touched. `st-plate-fine` marks lines too close for a small print.
const at = value => Math.round(value * 10) / 10;
const line = (points, close = '') => `M${points.map(([x, y]) => `${at(x)} ${at(y)}`).join('L')}${close}`;
const ink = (d, fine) => `<path${fine ? ' class="st-plate-fine"' : ''} d="${d}"/>`;
const washed = (d, x = 4, y = 5, turn = '') => `<path class="st-wash" transform="translate(${at(x)} ${at(y)})${turn}" d="${d}"/>`;
const many = (count, draw) => Array.from({length: count}, (_, i) => draw(i, count > 1 ? i / (count - 1) : 0)).join('');
const sway = (n, body) => `<g class="m${n}">${body}</g>`;

/** A leaf from its stalk to its tip. `wide` is its half width as a share of its length. */
function leaf(x, y, length, angle, wide = .2, veins = 0) {
  const w = length * wide, L = length, turn = ` rotate(${at(angle)})`, shape = `M0 0C${at(L * .18)} ${at(-w * 1.5)} ${at(L * .66)} ${at(-w * 1.06)} ${at(L)} 0C${at(L * .66)} ${at(w * 1.06)} ${at(L * .18)} ${at(w * 1.5)} 0 0Z`;
  // Each vein stops just short of the edge, wherever the edge is at that point.
  const edge = share => { let t = 0; while (3 * (1 - t) ** 2 * t * .18 + 3 * (1 - t) * t * t * .66 + t ** 3 < share) t += .02; return w * (4.5 * (1 - t) ** 2 * t + 3.18 * (1 - t) * t * t); };
  const ribs = many(veins, i => { const from = .1 + i * .7 / veins, to = from + .16, reach = edge(to) * .9; return [-1, 1].map(side => `M${at(L * from)} 0Q${at(L * (from + .09))} ${at(side * reach * .42)} ${at(L * to)} ${at(side * reach)}`).join(''); });
  return `${washed(shape, x + 3, y + 4, turn)}<g transform="translate(${at(x)} ${at(y)})${turn}">${ink(shape)}${ink(`M0 0H${at(L * .88)}`, length < 40)}${veins ? ink(ribs, true) : ''}</g>`;
}

/** Points along a curve with one bend, with the direction it is heading in at each. */
const bend = ([x0, y0], [x1, y1], [x2, y2]) => t => {
  const u = 1 - t, dx = 2 * u * (x1 - x0) + 2 * t * (x2 - x1), dy = 2 * u * (y1 - y0) + 2 * t * (y2 - y1);
  return [u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2, Math.atan2(dy, dx) * 180 / Math.PI];
};
const stem = (a, b, c) => ink(`M${a.join(' ')}Q${b.join(' ')} ${c.join(' ')}`);
const soil = (x, y, width) => ink(many(4, i => `M${at(x + i * width * .07)} ${y + i * 6}h${at(width * (1 - i * .24))}`));

/** A fern frond: pairs of leaflets that shorten towards the tip. */
function frond(a, b, c, pairs, reach, from = .16, to = .97) {
  const along = bend(a, b, c);
  return stem(a, b, c) + many(pairs, (i, k) => { const t = from + (to - from) * k, [x, y, heading] = along(t), length = reach * (1 - k * .86) * (k < .14 ? .74 : 1); return leaf(x, y, length, heading - 64 + k * 22, .15) + leaf(x, y, length, heading + 64 - k * 22, .15); });
}
/** A fern still curled: a stalk that thins as it winds in on itself. */
function curl(x, y, height, radius, turns = 1.9) {
  const edge = side => Array.from({length: 47}, (_, i) => {
    const k = i / 46, thick = side * (6.2 - 4.6 * k) * radius / 34;
    if (k < .3) { const u = k / .3; return [x - Math.sin(u * Math.PI) * 7 + thick, y - height * u]; }
    const u = (k - .3) / .7, turn = Math.PI + u * turns * 2 * Math.PI, r = radius * (1 - .84 * u);
    return [x + radius + (r - thick) * Math.cos(turn), y - height + (r - thick) * Math.sin(turn)];
  });
  const outer = edge(-1), inner = edge(1), shape = line([...outer, ...inner.reverse()], 'Z');
  inner.reverse();
  return `${washed(shape)}${ink(shape)}${ink(outer.map((p, i) => i % 2 || i < 14 ? '' : line([p, inner[i]])).join(''), true)}`;
}
/** A closed, slightly uneven ring, as on a walking map. */
const contour = (x, y, rx, ry, wobble) => line(Array.from({length: 56}, (_, i) => { const a = i / 56 * 2 * Math.PI, r = 1 + .13 * Math.sin(a * 2 + wobble) + .07 * Math.sin(a * 3 - wobble * 1.7); return [x + rx * r * Math.cos(a), y + ry * r * Math.sin(a)]; }), 'Z');
/** A blossom from the side, half open. */
const blossom = (x, y, size, angle) => leaf(x, y, size * .92, angle - 34, .27) + leaf(x, y, size * .92, angle + 34, .27) + leaf(x, y, size, angle, .3);

const drawings = {
  // Curled, opening, open. A fern is not hurried by being allowed to grow.
  'a-clearance-note-is-not-a-training-program': () => [640, 300, 'sage', `
    ${soil(62, 272, 236)}${soil(372, 276, 220)}${sway(1, curl(112, 272, 88, 25))}${sway(2, curl(236, 272, 140, 34, 1.6) + many(4, i => leaf(229 + (i % 2) * 9, 246 - i * 25, 26 - i * 2, i % 2 ? -24 : 204, .2)))}
    ${sway(3, frond([452, 276], [452, 130], [566, 30], 14, 92, .15))}`],
  // Seven days along one branch. Three of them flower.
  'a-movement-week-that-fits': () => {
    const along = bend([14, 180], [150, 162], [306, 74]);
    return [320, 220, 'apricot', `${stem([14, 180], [150, 162], [306, 74])}${many(7, i => { const [x, y, heading] = along(.08 + i * .14), up = i % 2; return up ? sway(i % 3 + 1, stem([x, y], [x - 5, y - 18], [x + 3, y - 34]) + blossom(x + 3, y - 34, 40, -80)) : leaf(x, y, 54 - i * 2, heading + 58, .24, 4); })}${leaf(306, 74, 26, -36, .22)}`];
  },
  // High ground, low ground and a way round that suits the day.
  'a-routine-map-without-a-weight-promise': () => [320, 220, 'water', `
    ${washed(contour(106, 100, 40, 28, .6))}${washed(contour(238, 124, 26, 20, 2.2))}${sway(1, many(4, i => ink(contour(106 + i * 2, 100 + i * 2, 20 + i * 17, 13 + i * 13, .6 + i * .1), i % 2)))}${sway(2, many(3, i => ink(contour(238, 124, 12 + i * 13, 9 + i * 11, 2.2 + i * .1), i % 2)))}${ink(contour(166, 112, 142, 86, 1.1))}
    <path class="st-route" d="M22 206C66 196 58 148 96 146S150 176 176 164S178 104 204 78S270 70 298 18"/><circle class="st-paper-dot" cx="22" cy="206" r="5"/><circle class="st-paper-dot" cx="298" cy="18" r="5"/>`],
  // A wide garden arch and a level way in.
  'ask-about-access-before-a-visit': () => {
    const arch = r => `M${160 - r} 184V104a${r} ${r} 0 0 1 ${2 * r} 0V184`;
    const ivy = many(9, i => { const a = Math.PI * (i - 3.4) * .115, [x, y, out] = i < 4 ? [82, 170 - i * 23, 180] : [160 - 78 * Math.cos(a), 104 - 78 * Math.sin(a), 180 + a * 180 / Math.PI]; return leaf(x, y, 25 - Math.max(0, i - 4) * 1.6, out + (i < 4 ? 32 : i % 2 ? 62 : -8), .3); });
    return [320, 220, 'sage', `<path class="st-wash" d="M106 184V104a54 54 0 0 1 108 0V184l42 26H64z"/>${ink(arch(78) + arch(64) + 'M18 184H96M224 184H302')}${ink(arch(59), true)}${ink('M106 184 58 214M214 184l48 30')}${ink('M126 192h68M108 202h104M92 212h136', true)}${sway(1, ivy)}`];
  },
  // A seed: roots first, then leaves.
  'before-your-first-strength-plan': () => [320, 220, 'gold', `
    ${ink('M44 118H146M176 118H276M62 125H140M184 125H252')}<path class="st-wash" transform="translate(4 5) rotate(-24 160 150)" d="M126 150a34 22 0 1 0 68 0a34 22 0 1 0 -68 0z"/><g transform="rotate(-24 160 150)">${ink('M126 150a34 22 0 1 0 68 0a34 22 0 1 0 -68 0z')}${ink(many(5, i => `M${134 + i * 3} ${140 + i * 6.4}Q160 ${136 + i * 7} ${186 - i * 3} ${140 + i * 6}`), true)}</g>${ink('M150 171C146 186 152 196 146 216M150 178C140 186 134 188 126 202M150 182C160 190 164 196 168 208')}
    ${sway(1, stem([166, 129], [158, 98], [162, 66]) + leaf(161, 78, 76, -158, .24, 5) + leaf(162, 72, 78, -20, .24, 5) + leaf(162, 66, 34, -84, .24, 3))}`],
  // One leaf, large enough to read every line of it.
  'keep-your-discharge-instructions-readable': () => [320, 220, 'gold', `${sway(1, stem([26, 200], [50, 186], [70, 166]) + leaf(70, 166, 236, -32, .23, 10))}`],
  // Seven stems, some in seed and some not. All of them are standing.
  'review-your-week-without-chasing-a-streak': () => {
    const stems = [[52, 88, 1], [88, 118, 0], [124, 50, 1], [160, 106, 0], [196, 64, 1], [232, 94, 1], [266, 128, 0]];
    return [320, 220, 'water', `${soil(26, 196, 268)}${stems.map(([x, top, seed], i) => { const lean = (i - 3) * 4; return sway(i % 3 + 1, stem([x, 196], [x - lean * .2, (196 + top) / 2], [x + lean, top]) + (seed ? many(5, n => leaf(x + lean * (1 - n * .12), top + n * 9 + 6, 17, -118 + lean, .26) + leaf(x + lean * (1 - n * .12), top + n * 9 + 6, 17, -62 + lean, .26)) + leaf(x + lean, top + 4, 17, -90 + lean, .26) : leaf(x + lean * .4, (196 + top) / 2 + 14, 44, i % 2 ? -58 : -124, .12))); }).join('')}`];
  },
  // Bamboo: strong because it gives.
  'everyday-strength': () => {
    const culm = (x, lean, height, joints, w) => many(joints, i => { const px = n => x + lean * (n / joints) ** 2, py = n => 208 - n * height / joints, a = px(i), b = px(i + 1), top = py(i + 1) + 2.5, m = (a + b) / 2, mid = (py(i) + top) / 2, thin = w * (1 - i * .09), d = `M${at(a - thin)} ${at(py(i))}Q${at(m - thin + 1.5)} ${at(mid)} ${at(b - thin)} ${at(top)}H${at(b + thin)}Q${at(m + thin - 1.5)} ${at(mid)} ${at(a + thin)} ${at(py(i))}Z`; return washed(d, 3, 3) + ink(d) + ink(`M${at(a - thin * .4)} ${at(py(i) - 6)}L${at(b - thin * .4)} ${at(top + 8)}`, true); });
    return [320, 220, 'sage', `${soil(60, 208, 190)}${sway(1, culm(112, 22, 150, 4, 7) + leaf(134, 58, 60, -150, .12) + leaf(134, 58, 66, -112, .12) + leaf(134, 58, 56, -72, .12) + leaf(118, 132, 54, 168, .12) + leaf(118, 132, 44, -164, .12))}${sway(2, culm(166, 58, 186, 5, 8) + leaf(224, 22, 64, 8, .12) + leaf(224, 22, 60, 38, .12) + leaf(203, 59, 72, 18, .12) + leaf(203, 59, 62, -10, .12) + leaf(187, 96, 60, 28, .12))}`];
  },
  // The same sun over new ground.
  'movement-after-weight-loss': () => {
    const ridge = (y, high, phase) => x => y - high * Math.sin(x / 320 * Math.PI * 1.5 + phase) - high * .25 * Math.sin(x / 47 + phase);
    const hill = f => line(Array.from({length: 33}, (_, i) => [i * 10, f(i * 10)]));
    const back = ridge(104, 18, .4), mid = ridge(136, 16, 2.4), near = ridge(172, 13, .2);
    const hatch = (f, below, step) => many(Math.floor(320 / step), i => { const x = i * step + 5; const y = f(x) + 5, end = Math.min(below(x) - 4, y + 24); return end - y > 7 ? `M${at(x)} ${at(y)}q-2 ${at((end - y) / 2)} -7 ${at(end - y)}` : ''; });
    return [320, 220, 'apricot', `${sway(1, '<circle class="st-wash" cx="214" cy="70" r="35"/><circle cx="209" cy="65" r="35"/>')}<path class="st-paper-fill" d="${hill(back)}V220H0Z"/>${ink(hill(back))}${ink(hatch(back, mid, 9), true)}<path class="st-paper-fill" d="${hill(mid)}V220H0Z"/>${ink(hill(mid))}${ink(hatch(mid, near, 11), true)}<path class="st-paper-fill" d="${hill(near)}V220H0Z"/>${ink(hill(near))}${many(3, i => leaf(66 + i * 15, mid(66 + i * 15) + 4, 34 + (i % 2) * 14, -90, .17, 3))}${ink('M36 190h70M150 196h96M64 206h130M226 208h44', true)}`];
  },
  // A winter branch with new growth on it.
  'returning-to-movement': () => {
    const bough = 'M8 176C70 168 112 150 172 140C214 133 236 136 262 126L268 142C240 152 216 150 178 158C120 170 76 188 12 198Z';
    return [320, 220, 'sage', `${washed(bough)}${ink(bough)}<ellipse class="st-paper-dot" cx="265" cy="134" rx="4.5" ry="8.5" transform="rotate(-20 265 134)"/>${ink('M30 182Q90 172 132 158M52 188Q110 174 160 158M150 150Q200 140 236 140M186 152Q214 146 244 144M96 166q8 -5 16 -2t14 -5', true)}
      ${sway(1, stem([150, 144], [140, 96], [164, 44]) + leaf(147, 118, 44, -158, .25, 4) + leaf(147, 100, 50, -28, .25, 4) + leaf(153, 74, 38, -146, .25, 3) + leaf(158, 58, 36, -34, .25, 3) + leaf(164, 44, 28, -72, .25, 2))}${sway(2, stem([222, 134], [220, 118], [230, 104]) + leaf(230, 104, 22, -58, .26) + leaf(224, 118, 18, -150, .26))}`];
  }
};

/** A drawing for an article or a use case, or an empty string when there is none. */
export function scene(slug) {
  if (!Object.hasOwn(drawings, slug)) return '';
  const [width, height, tone, body] = drawings[slug]();
  return `<svg class="st-plate" data-wash="${tone}" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">${body.replace(/\s*\n\s*/g, '')}</svg>`;
}

/* ---------- The working example ---------- */

/** A thin dial. Its arc is `part` of `whole`: minutes of an hour, or sets of a session. */
export const dial = (part, whole) => `<svg class="st-dial" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle class="st-dial-track" cx="32" cy="32" r="29"/><circle class="st-dial-arc" cx="32" cy="32" r="29" pathLength="${whole}" stroke-dasharray="${whole} ${whole}" stroke-dashoffset="${whole - part}" transform="rotate(-90 32 32)"/></svg>`;
const setDial = (svg, part, whole) => {
  const arc = svg.querySelector('.st-dial-arc');
  for (const [key, value] of Object.entries({pathLength: whole, 'stroke-dasharray': `${whole} ${whole}`})) arc.setAttribute(key, value);
  arc.style.strokeDashoffset = whole - part;
};

const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
const drawn = html => { const box = document.createElement('template'); box.innerHTML = html; return box.content.firstElementChild; };
const hidden = node => { node.setAttribute('aria-hidden', 'true'); return node; };
const settle = 'cubic-bezier(.22,.8,.25,1)', spread = 'cubic-bezier(.15,.6,.35,1)';
const inWords = {9: 'nine', 12: 'twelve'};
/** Motion is the follow-through only: the state underneath has already changed. */
const move = (node, frames, options) => { if (node && !reduced()) return node.animate(frames, {duration: 700, easing: settle, ...options}); };

/** A ring of water that spreads from a point in the panel and is gone. */
function ripple(layer, x, y, {size = 320, rings = 1, tone = ''} = {}) {
  if (reduced() || !layer) return;
  for (let i = 0; i < rings; i++) {
    const ring = make('i', `st-demo-ring ${tone}`);
    Object.assign(ring.style, {left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`});
    layer.append(ring);
    ring.animate([{transform: 'translate(-50%,-50%) scale(.06)', opacity: .8}, {opacity: .5, offset: .4}, {transform: 'translate(-50%,-50%) scale(1)', opacity: 0}], {duration: 1300 + i * 300, delay: i * 180, easing: spread, fill: 'backwards'}).onfinish = () => ring.remove();
  }
}

const dots = (total, lit) => { const row = hidden(make('span', 'st-demo-dots')); for (let n = 0; n < total; n++) { const dot = make('i'); if (n < lit) dot.dataset.lit = ''; row.append(dot); } return row; };
const watch = (node, callback) => { callback(); new MutationObserver(callback).observe(node, {childList: true}); };

function example(panel) {
  const find = selector => panel.querySelector(selector), all = selector => [...panel.querySelectorAll(selector)];
  const water = hidden(make('span', 'st-demo-water'));
  panel.prepend(water);
  const inPanel = (node, options) => { const box = panel.getBoundingClientRect(), spot = node.getBoundingClientRect(); ripple(water, spot.left - box.left + spot.width / 2, spot.top - box.top + spot.height / 2, options); };

  // Home opens on the workout, so the sets are there at first glance.
  const pond = lights(panel);
  if (pond && find('[data-demo-tab="today"]').getAttribute('aria-selected') === 'true') find('[data-demo-tab="workout"]').click();

  // Every tap touches the water, exactly where the finger landed.
  let pressed = null;
  panel.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.matches('.demo-log')) { pressed = {index: all('.demo-log').indexOf(control), focused: document.activeElement === control}; return; }
    const box = panel.getBoundingClientRect(), spot = control.getBoundingClientRect();
    ripple(water, (event.clientX || spot.left + spot.width / 2) - box.left, (event.clientY || spot.top + spot.height / 2) - box.top, {size: 240});
  }, true);

  // The sample progress shows the sets marked here as one dial, filled by hand.
  const stat = find('.demo-progress-stat strong'), today = drawn(dial(0, 12)), glimpse = document.querySelector('.st-glimpse-progress');
  if (stat) { const face = make('span', 'st-demo-face'); stat.before(face); face.append(today, stat); }

  // Workout. The shared example draws these rows again after every tap, so they are dressed again each time.
  const list = find('[data-demo-exercises]');
  let counts = [];
  watch(list, () => {
    const rows = [...list.children], before = counts;
    counts = rows.map(row => Number(row.querySelector('button').textContent.match(/(\d)\s*\/\s*3/)?.[1] ?? 0));
    const total = counts.reduce((sum, n) => sum + n, 0), goal = counts.length * 3, whole = total === goal;
    let fresh = null;
    rows.forEach((row, index) => {
      const button = row.querySelector('button'), string = dots(3, counts[index]);
      button.replaceChildren(string, make('span', 'st-demo-log-words', button.textContent));
      row.toggleAttribute('data-done', counts[index] === 3);
      if (before.length === counts.length && counts[index] > before[index]) fresh = {row, index, dot: string.children[counts[index] - 1]};
    });
    pond?.show(counts, fresh && [fresh.index, counts[fresh.index] - 1]);
    // In the progress: an arc for the sets so far, and one more session once they are all done.
    for (const face of [today, glimpse?.querySelector('.st-dial')]) if (face) setDial(face, total, goal);
    find('.demo-progress-stat')?.toggleAttribute('data-whole', whole);
    if (glimpse) {
      glimpse.toggleAttribute('data-whole', whole);
      glimpse.querySelector('[data-glimpse-today]').textContent = whole ? '1' : '0';
      glimpse.querySelector('[data-glimpse-note]').textContent = whole ? `All ${inWords[goal]} sets done today` : total ? `${total} of ${goal} sets so far today` : 'Made-up weeks, then today';
    }
    if (pressed?.focused) (rows[pressed.index]?.querySelector('button:not(:disabled)') ?? rows.slice(pressed.index).concat(rows).map(row => row.querySelector('button:not(:disabled)')).find(Boolean) ?? find('[data-demo-open-progress]')).focus({preventScroll: true});
    pressed = null;
    if (!fresh) return;
    move(fresh.dot, [{transform: 'scale(.3)'}, {transform: 'none'}], {duration: 620});
    inPanel(fresh.dot, {size: counts[fresh.index] === 3 ? 460 : 260, rings: counts[fresh.index] === 3 ? 2 : 1, tone: 'st-demo-ring-warm'});
    if (counts[fresh.index] === 3) move(fresh.row, [{transform: 'scaleX(.5)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 1000, pseudoElement: '::before'});
  });

  // Plan. Each day is a dial of the hour, and its arc is the minutes. The glimpse beside the panel turns with it.
  const plan = find('[data-demo-plan-list]'), faces = ['Monday', 'Wednesday', 'Friday'].map(() => drawn(dial(30, 60)));
  watch(plan, () => {
    let minutes = 0;
    [...plan.children].forEach((row, index) => {
      const [time, ...rest] = row.lastElementChild.textContent.split(' · '), face = make('span', 'st-demo-face');
      minutes = parseInt(time, 10);
      const words = make('span', 'st-demo-min'); words.append(make('b', '', String(minutes)), ' min');
      face.append(faces[index], words);
      row.replaceChildren(face, row.firstElementChild, make('span', 'st-demo-note', rest.join(' · ')));
    });
    // The dials are kept from one drawing to the next, so an arc can travel from its old minutes to its new ones.
    const turn = () => [...faces, ...document.querySelectorAll('.st-glimpse-plan .st-dial')].forEach(face => setDial(face, minutes, 60));
    if (reduced()) turn(); else requestAnimationFrame(turn);
    for (const label of document.querySelectorAll('[data-glimpse-minutes]')) label.textContent = String(minutes);
  });

  // Coach. A new answer slides into its place.
  const answer = find('[data-demo-response]');
  find('[data-demo-question]').addEventListener('change', () => move(answer, [{transform: 'translateX(14px)'}, {transform: 'none'}]));

  // Progress. The table stays for anyone who listens to the page; the discs are its picture.
  const table = find('.demo-table');
  if (table) {
    const figure = make('div', 'st-demo-weeks'), columns = hidden(make('div', 'st-demo-chart'));
    for (const row of table.tBodies[0].rows) {
      const column = make('div', 'st-demo-week'), value = Number(row.cells[1].textContent), stack = make('span', 'st-stack');
      for (let n = 0; n < value; n++) stack.append(make('i'));
      column.append(make('strong', '', String(value)), stack, make('span', '', row.cells[0].textContent));
      columns.append(column);
    }
    const listen = make('div', 'st-sr');
    figure.append(make('p', 'st-demo-weeks-title', 'Sample sessions each week, fictional'), columns);
    table.before(figure, listen); listen.append(table);
  }
  const grow = () => all('.st-demo-week').forEach((column, c) => {
    const discs = [...column.querySelectorAll('i')].reverse();
    discs.forEach((disc, n) => move(disc, [{transform: 'scale(0)'}, {transform: 'none'}], {duration: 520, delay: c * 130 + n * 150, fill: 'backwards'}));
    move(column.firstElementChild, [{transform: `translateY(${discs.length * 32}px)`}, {transform: 'none'}], {duration: 260 + discs.length * 150, delay: c * 130, fill: 'backwards', easing: 'cubic-bezier(.35,.1,.3,1)'});
  });

  // A change of tab slips sideways, from the side you came from. The words are there at once.
  const tabs = all('[data-demo-tab]').map(tab => tab.dataset.demoTab), shown = () => tabs.findIndex(name => !find(`#sample-${name}`).hidden);
  let open = shown();
  new MutationObserver(() => {
    const next = shown();
    if (next === open) return;
    move(find(`#sample-${tabs[next]}`), [{transform: `translateX(${next > open ? 22 : -22}px)`}, {transform: 'none'}], {duration: 560});
    open = next; mark();
    if (tabs[next] === 'progress') grow();
  }).observe(panel, {attributes: true, attributeFilter: ['hidden'], subtree: true});

  // A choice outside the panel turns the panel, and the ring shows where to look.
  for (const jump of document.querySelectorAll('[data-demo-jump]')) jump.addEventListener('click', () => inPanel(find(`[data-demo-tab="${jump.dataset.demoJump}"]`), {size: 380}));

  // On the "How it works" page the five steps are the same five tabs, so each step opens its own.
  const steps = [...document.querySelectorAll('.v-how-copy ol > li')].filter(step => step.querySelector('strong'));
  const nameOf = step => step.querySelector('strong').textContent.replace(':', '').trim().toLowerCase();
  for (const step of steps) {
    const tab = find(`[data-demo-tab="${nameOf(step)}"]`);
    if (!tab) continue;
    const button = make('button', 'st-demo-step');
    button.type = 'button'; button.setAttribute('aria-label', `Show ${tab.textContent} in the example`);
    button.addEventListener('click', () => { tab.click(); inPanel(tab, {size: 380}); });
    step.prepend(button);
  }
  function mark() { for (const step of steps) step.toggleAttribute('data-open', nameOf(step) === tabs[open]); }
  mark();
}

/** The pond on the home page: still water with one small light for each set you mark. */
function lights(panel) {
  const pond = document.querySelector('[data-pond]');
  if (!pond) return null;
  const place = pond.parentElement, number = pond.querySelector('[data-pond-count]'), words = pond.querySelector('[data-pond-words]'), hint = place.querySelector('[data-pond-hint]');
  const button = make('button', 'v-button st-pond-next'), space = 'http://www.w3.org/2000/svg';
  button.type = 'button';
  hint.before(button);

  // On a narrow screen the pond sits in the workout itself, so a set marked in a row lights up in view.
  const home = document.createComment('pond'), narrow = matchMedia('(max-width:900px)'), workout = panel.querySelector('[data-demo-exercises]');
  place.before(home);
  const settleIn = () => narrow.matches ? workout.before(place) : home.after(place);
  narrow.addEventListener('change', settleIn); settleIn();

  // The button and the water do the same thing. Once every set is done, neither does anything more.
  let whole = false;
  const next = () => {
    if (whole) return;
    const tab = panel.querySelector('[data-demo-tab="workout"]');
    if (tab.getAttribute('aria-selected') !== 'true') tab.click();
    panel.querySelector('.demo-log:not(:disabled)')?.click();
  };
  button.addEventListener('click', next); pond.addEventListener('click', next);

  function ring(lamp, size, delay = 0) {
    if (reduced()) return;
    const {e, f} = lamp.transform.baseVal.consolidate().matrix, wave = document.createElementNS(space, 'ellipse');
    for (const [key, value] of Object.entries({cx: e, cy: f, rx: size, ry: size * .5, class: 'st-pond-ring'})) wave.setAttribute(key, value);
    pond.querySelector('[data-rings]').append(wave);
    wave.animate([{transform: 'scale(.1)', opacity: .9}, {transform: 'none', opacity: 0}], {duration: 1900, delay, easing: spread, fill: 'backwards'}).onfinish = () => wave.remove();
  }
  return {show(counts, fresh) {
    const total = counts.reduce((sum, n) => sum + n, 0), goal = counts.length * 3, row = counts.findIndex(count => count < 3);
    const rows = [...pond.querySelectorAll('[data-orbit]')].map(orbit => ({orbit, lamps: [...orbit.querySelectorAll('.st-pond-lamp')]}));
    whole = total === goal;
    number.textContent = String(total); words.textContent = whole ? 'sets, all done' : `of ${goal} sets`;
    pond.toggleAttribute('data-whole', whole);
    rows.forEach(({orbit, lamps}, r) => {
      orbit.toggleAttribute('data-away', r >= counts.length); orbit.toggleAttribute('data-done', counts[r] === 3);
      lamps.forEach((lamp, n) => { lamp.toggleAttribute('data-lit', n < (counts[r] ?? 0)); lamp.toggleAttribute('data-next', r === row && n === counts[r]); });
    });
    const name = panel.querySelectorAll('.demo-exercise strong')[row]?.textContent;
    button.textContent = whole ? `All ${inWords[goal]} sets done` : 'Mark the next set';
    button.toggleAttribute('data-done', whole); button.setAttribute('aria-disabled', String(whole));
    hint.textContent = whole ? 'Reset, in the example, starts it again.' : `${name}, set ${counts[row] + 1} of 3`;
    if (!fresh) return;
    const lamp = rows[fresh[0]].lamps[fresh[1]];
    ring(lamp, 74); if (counts[fresh[0]] === 3) ring(lamp, 110, 260);
    // All done: the lights answer one another, from the middle of the pond outwards.
    if (whole) rows.slice(0, counts.length).forEach(({lamps}, r) => lamps.forEach((each, n) => ring(each, 46, 420 + r * 240 + n * 70)));
  }};
}

/* ---------- Arrivals ---------- */

/** Cards on the inner pages come from shared markup, so their scenes are added here. */
function dressCards() {
  for (const card of document.querySelectorAll('.v-detail-card')) {
    // A hyphenated word in a title stays in one piece.
    const title = card.querySelector('h2 a');
    title?.replaceChildren(...title.textContent.split(/(\S+-\S+)/).map(part => part.includes('-') ? make('span', 'st-whole', part) : part));
    const slug = card.querySelector('a[href]')?.getAttribute('href').split('/').filter(Boolean).at(-1) ?? '', art = scene(slug);
    if (!art) continue;
    const frame = hidden(make('span', 'st-card-art'));
    frame.innerHTML = art; card.prepend(frame);
  }
  // A use case keeps its drawing on its own page, in the space under the words.
  const copy = document.querySelector('.v-how-copy'), art = scene(location.pathname.split('/').filter(Boolean).at(-1) ?? '');
  if (copy && art) { const frame = hidden(make('span', 'st-how-art')); frame.innerHTML = art; copy.append(frame); }
}

export function start() {
  dressCards();
  const panel = document.querySelector('.demo-panel');
  if (panel) example(panel);
  arrive('[data-pond], .st-glimpse', () => {}, {amount: .3});
  arrive('.st-paper, .v-detail-card', () => {}, {amount: .15});
}
