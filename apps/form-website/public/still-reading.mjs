// Still, the later half of the day: the working example (RIPPLE) and the reading (DRIFT).
// The page reads completely without this file. Everything here answers a tap or an arrival.
import {arrive, reduced} from './still-motion.mjs';

/* ---------- Small scenes ---------- */

// Drawn from pearls, paper and water. `m1` to `m3` are the pieces that drift when a card is touched.
const lines = (x, y, widths, step = 18, stroke = 'var(--st-sage)', width = 5) => `<path d="${widths.map((w, i) => `M${x} ${y + i * step}h${w}`).join('')}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" fill="none"/>`;
const hollow = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--st-glow)" stroke="var(--st-moss)" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`;
const sheet = (x, y, w, h, r = 22) => `<rect x="${x + 7}" y="${y + 12}" width="${w}" height="${h}" rx="${r}" fill="var(--st-ink)" opacity=".07"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="var(--st-glow)"/>`;
const drawings = {
  // A note that is signed and lit. The plan after it is still unwritten.
  'a-clearance-note-is-not-a-training-program': (lit, pale) => [640, 310, `
    <g class="m1"><g transform="rotate(-7 170 150)">${sheet(74, 30, 196, 236)}<path d="M104 74h92" stroke="var(--st-moss)" stroke-width="9" stroke-linecap="round"/>${lines(104, 112, [132, 118, 136, 84], 24)}</g>${lit(246, 226, 30)}<path d="m234 227 9 9 17-19" fill="none" stroke="var(--st-evergreen)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
    <path d="M296 226C330 170 372 178 408 214S500 262 580 178" fill="none" stroke="var(--st-moss)" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 13"/>
    <g class="m2">${hollow(342, 187, 15)}${hollow(418, 222, 20)}${hollow(500, 232, 26)}${hollow(580, 176, 34)}</g>
    <g class="m3"><g transform="rotate(-32 450 90)"><rect x="386" y="80" width="112" height="20" rx="10" fill="var(--st-apricot)"/><path d="M392 80h-6l-26 10 26 10h6z" fill="var(--st-gold-soft)"/><path d="m368 87-8 3 8 3z" fill="var(--st-evergreen)"/></g></g>`],
  // A full calendar, and movement slipping into the gaps.
  'a-movement-week-that-fits': (lit, pale) => {
    const busy = ['1101011', '0111010', '1010110'];
    const at = (column, row) => [66 + column * 31, 92 + row * 35];
    return [320, 220, `<g transform="rotate(-3 160 110)">${sheet(36, 32, 248, 164, 30)}<path d="M92 22v22M228 22v22" stroke="var(--st-moss)" stroke-width="8" stroke-linecap="round"/><path d="M62 62h34" stroke="var(--st-sage)" stroke-width="6" stroke-linecap="round"/>
      ${busy.flatMap((row, y) => [...row].map((on, x) => { const [cx, cy] = at(x, y); return `<circle cx="${cx}" cy="${cy}" r="${on === '1' ? 11 : 5}" fill="var(--st-${on === '1' ? 'water' : 'mist'})"/>`; })).join('')}</g>
      <g class="m1">${lit(125, 95, 15)}</g><g class="m2">${lit(222, 124, 15)}</g><g class="m3">${lit(100, 163, 15)}</g>`];
  },
  // A folded map with a route that wanders and comes back. No scale, no finish line.
  'a-routine-map-without-a-weight-promise': (lit, pale) => [320, 220, `
    <path d="M42 64 118 40v132l-76 22zM202 62l78-22v134l-78 24z" fill="var(--st-water-soft)" stroke="var(--st-water-soft)" stroke-width="14" stroke-linejoin="round"/><path d="m118 40 84 22v136l-84-26z" fill="var(--st-glow)" stroke="var(--st-glow)" stroke-width="14" stroke-linejoin="round"/>
    <g fill="none" stroke="var(--st-sage)" stroke-width="2"><ellipse cx="246" cy="112" rx="26" ry="34"/><ellipse cx="246" cy="112" rx="13" ry="19"/><path d="M48 92q30-26 62-14"/></g>
    <path d="M70 158C70 104 128 90 148 122s-10 58 26 58 34-62 14-84-6-40 26-38 52 30 32 54" fill="none" stroke="var(--st-moss)" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 10"/>
    <g class="m1">${lit(70, 160, 15)}</g><g class="m2">${pale(148, 124, 10)}${pale(190, 96, 10)}</g><g class="m3">${lit(246, 112, 11)}</g>`],
  // A wide door, light on the floor and a level way in.
  'ask-about-access-before-a-visit': (lit, pale) => [320, 220, `
    <path d="M92 186v-76a68 68 0 0 1 136 0v76z" fill="var(--st-water)"/><path d="M112 186v-74a48 48 0 0 1 96 0v74z" fill="var(--st-glow)"/><path d="M112 186h96l66 26H46z" fill="var(--st-gold-soft)"/>
    <g class="m2"><path d="M136 124q24-22 48 0" fill="none" stroke="var(--st-gold)" stroke-width="5" stroke-linecap="round"/><path d="M146 146h28" stroke="var(--st-sage)" stroke-width="5" stroke-linecap="round"/></g><g class="m1">${lit(74, 186, 20)}</g>`],
  // Questions first, then the weight.
  'before-your-first-strength-plan': (lit, pale) => [320, 220, `
    <g class="m2"><path d="M96 166h128" stroke="var(--st-moss)" stroke-width="13" stroke-linecap="round"/>${pale(92, 166, 32)}${pale(228, 166, 32)}</g>
    <g class="m1">${lit(160, 62, 34)}<text x="160" y="77" text-anchor="middle" font-family="var(--st-display)" font-size="46" font-style="italic" fill="var(--st-evergreen)">?</text></g><g class="m3">${hollow(84, 84, 19)}${hollow(238, 78, 23)}</g>`],
  // Small print, made large enough to read.
  'keep-your-discharge-instructions-readable': (lit, pale) => [320, 220, `
    <g transform="rotate(5 130 110)">${sheet(52, 22, 148, 176)}${lines(74, 52, [88, 100, 70, 96, 82, 100, 60], 19, 'var(--st-sage)', 3)}</g>
    <g class="m1"><path d="m232 160 34 34" stroke="var(--st-moss)" stroke-width="14" stroke-linecap="round"/><circle cx="194" cy="122" r="54" fill="var(--st-gold-soft)" stroke="var(--st-moss)" stroke-width="7"/>${lines(162, 108, [62, 46], 26, 'var(--st-evergreen)', 9)}</g>`],
  // Seven days, some lit, none of them in a chain.
  'review-your-week-without-chasing-a-streak': (lit, pale) => {
    const spot = i => [160 + 104 * Math.cos((i / 7 - .25) * 2 * Math.PI), 112 + 72 * Math.sin((i / 7 - .25) * 2 * Math.PI)].map(Math.round);
    const day = (i, on) => on ? lit(...spot(i), 20) : hollow(...spot(i), 16);
    return [320, 220, `<ellipse cx="160" cy="116" rx="62" ry="34" fill="var(--st-water)" opacity=".55"/><ellipse cx="160" cy="116" rx="34" ry="17" fill="var(--st-glow)"/><g class="m1">${day(0, 1)}${day(3, 1)}</g><g class="m2">${day(1, 0)}${day(4, 0)}${day(6, 0)}</g><g class="m3">${day(2, 1)}${day(5, 1)}</g>`];
  },
  // A session on a moving week: big parts, small parts, one that floats to another day.
  'everyday-strength': (lit, pale) => [320, 220, `
    <path d="M24 170c44-44 84-40 124-8s92 34 148-20" fill="none" stroke="var(--st-moss)" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 11"/><g class="m2">${pale(66, 122, 24)}${pale(214, 146, 28)}</g><g class="m1">${lit(134, 114, 42)}</g><g class="m3">${lit(264, 62, 20)}${hollow(272, 132, 14)}</g>`],
  // The same light over new ground.
  'movement-after-weight-loss': (lit, pale) => [320, 220, `
    <clipPath id="st-ground"><ellipse cx="160" cy="112" rx="138" ry="96"/></clipPath><g clip-path="url(#st-ground)"><path d="M0 0h320v220H0z" fill="var(--st-dawn)"/><g class="m1">${lit(206, 88, 32)}</g><path d="M0 150C70 84 130 96 190 122s90 14 130-8v106H0z" fill="var(--st-water)"/><g class="m2"><path d="M0 172c80-44 150-34 210-10s80 8 130-12v90H0z" fill="var(--st-sage)"/><path d="M118 214c-20-26 34-28 26-46s26-24 50-26" fill="none" stroke="var(--st-glow)" stroke-width="9" stroke-linecap="round"/></g></g>`],
  // Stones across still water, at whatever pace the day allows.
  'returning-to-movement': (lit, pale) => {
    const stones = [[52, 184, 20], [104, 162, 25], [160, 146, 30], [220, 122, 35]];
    return [320, 220, `${stones.map(([x, y, r]) => `<ellipse cx="${x}" cy="${y + 5}" rx="${r + 11}" ry="${(r + 11) * .4}" fill="none" stroke="var(--st-water)" stroke-width="2"/>`).join('')}${stones.map(([x, y, r], i) => `<ellipse class="${i % 2 ? 'm2' : 'm1'}" cx="${x}" cy="${y}" rx="${r}" ry="${r * .42}" fill="var(--st-${i % 2 ? 'sage' : 'moss'})"/>`).join('')}<g class="m3">${lit(262, 62, 28)}</g>`];
  }
};

/** An inline scene for an article or a use case, or an empty string when there is none. */
export function scene(slug) {
  if (!Object.hasOwn(drawings, slug)) return '';
  const id = `st-art-${slug.slice(0, 12)}`;
  const bead = tone => (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}-${tone})"/>`;
  const [width, height, body] = drawings[slug](bead('lit'), bead('pale'));
  const wash = (tone, stops) => `<radialGradient id="${id}-${tone}" cx=".36" cy=".3" r=".82">${stops.map(([at, colour]) => `<stop offset="${at}" stop-color="var(--st-${colour})"/>`).join('')}</radialGradient>`;
  return `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false"><defs>${wash('lit', [[0, 'glow'], [.42, 'gold'], [1, 'apricot']])}${wash('pale', [[0, 'glow'], [.5, 'sage-soft'], [1, 'sage']])}</defs>${body.replace(/\s*\n\s*/g, '')}</svg>`;
}

/* ---------- The working example ---------- */

const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
const hidden = node => { node.setAttribute('aria-hidden', 'true'); return node; };
const swell = 'cubic-bezier(.3,1.35,.5,1)', settle = 'cubic-bezier(.22,.8,.25,1)';
/** Motion is the follow-through only: the state underneath has already changed. */
const move = (node, frames, options) => { if (node && !reduced()) return node.animate(frames, {duration: 600, easing: settle, ...options}); };

/** A ring of water that spreads from a point and is gone. */
function ripple(layer, x, y, {size = 320, rings = 2, tone = ''} = {}) {
  if (reduced() || !layer) return;
  for (let i = 0; i < rings; i++) {
    const ring = make('i', `st-demo-ring ${tone}`);
    Object.assign(ring.style, {left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`});
    layer.append(ring);
    ring.animate([{transform: 'translate(-50%,-50%) scale(.06)', opacity: .9}, {opacity: .55, offset: .4}, {transform: 'translate(-50%,-50%) scale(1)', opacity: 0}], {duration: 1100 + i * 260, delay: i * 150, easing: 'cubic-bezier(.15,.6,.35,1)', fill: 'backwards'}).onfinish = () => ring.remove();
  }
}

const pearls = (total, lit) => { const row = hidden(make('span', 'st-demo-pearls')); for (let n = 0; n < total; n++) { const pearl = make('i'); if (n < lit) pearl.dataset.lit = ''; row.append(pearl); } return row; };
const watch = (node, callback, options = {childList: true}) => { callback(true); new MutationObserver(() => callback(false)).observe(node, options); };

function example(panel) {
  const find = selector => panel.querySelector(selector), all = selector => [...panel.querySelectorAll(selector)];
  const water = hidden(make('span', 'st-demo-water'));
  panel.prepend(water);
  const inPanel = (node, options) => { const box = panel.getBoundingClientRect(), at = node.getBoundingClientRect(); ripple(water, at.left - box.left + at.width / 2, at.top - box.top + at.height / 2, options); };

  // Home opens on the workout, so the pleasure of marking a set is there at first glance.
  const pond = lights(panel);
  if (pond && find('[data-demo-tab="today"]').getAttribute('aria-selected') === 'true') find('[data-demo-tab="workout"]').click();

  // Every tap touches the water, exactly where the finger landed.
  let pressed = null;
  panel.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.matches('.demo-log')) { pressed = {index: all('.demo-log').indexOf(control), focused: document.activeElement === control}; return; }
    const box = panel.getBoundingClientRect(), at = control.getBoundingClientRect();
    ripple(water, (event.clientX || at.left + at.width / 2) - box.left, (event.clientY || at.top + at.height / 2) - box.top, {size: 260, rings: 1});
  }, true);

  // Workout. The shared example draws these rows again after every tap, so they are dressed again each time.
  const list = find('[data-demo-exercises]');
  let counts = [];
  watch(list, () => {
    const rows = [...list.children], before = counts;
    counts = rows.map(row => Number(row.querySelector('button').textContent.match(/(\d)\s*\/\s*3/)?.[1] ?? 0));
    const same = before.length === counts.length, total = counts.reduce((sum, n) => sum + n, 0);
    let fresh = null;
    rows.forEach((row, index) => {
      const button = row.querySelector('button'), string = pearls(3, counts[index]);
      button.replaceChildren(string, make('span', 'st-demo-log-words', button.textContent));
      row.toggleAttribute('data-done', counts[index] === 3);
      if (same && counts[index] > before[index]) fresh = {row, index, pearl: string.children[counts[index] - 1], string};
    });
    const whole = total === counts.length * 3;
    panel.toggleAttribute('data-whole', whole);
    pond?.show(counts, fresh && [fresh.index, counts[fresh.index] - 1]);
    if (pressed?.focused) (rows[pressed.index]?.querySelector('button:not(:disabled)') ?? rows.slice(pressed.index).concat(rows).map(row => row.querySelector('button:not(:disabled)')).find(Boolean) ?? find('[data-demo-open-progress]')).focus({preventScroll: true});
    pressed = null;
    tally(total, Boolean(fresh));
    if (!fresh) return;
    move(fresh.pearl, [{transform: 'scale(.35)'}, {transform: 'scale(1.32)', offset: .45}, {transform: 'scale(1)'}], {duration: 720, easing: settle});
    inPanel(fresh.pearl, {size: whole ? 900 : counts[fresh.index] === 3 ? 520 : 300, rings: whole ? 4 : counts[fresh.index] === 3 ? 3 : 2, tone: 'st-demo-ring-warm'});
    if (counts[fresh.index] === 3) {
      [...fresh.string.children].forEach((pearl, i) => i < 2 && move(pearl, [{transform: 'none'}, {transform: 'translateY(-7px)', offset: .4}, {transform: 'none'}], {duration: 700, delay: 120 + i * 90}));
      move(fresh.row, [{transform: 'scaleX(.55)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 900, pseudoElement: '::before'});
      move(fresh.row.querySelector('.demo-log'), [{transform: 'scale(1)'}, {transform: 'scale(1.045)', offset: .35}, {transform: 'scale(1)'}], {duration: 800});
    }
    if (whole) all('.st-demo-pearls i').forEach((pearl, i) => move(pearl, [{transform: 'none'}, {transform: 'translateY(-9px) scale(1.12)', offset: .4}, {transform: 'none'}], {duration: 900, delay: 260 + i * 60}));
  });

  // The count, under the workout, beside the sample progress and in the glimpse on the left.
  function tally(total, grew) {
    const today = document.querySelector('[data-glimpse-sets]');
    if (today) { today.textContent = `${total} ${total === 1 ? 'set' : 'sets'} marked`; if (grew) move(today, [{transform: 'none'}, {transform: 'translateY(-4px) scale(1.08)', offset: .35}, {transform: 'none'}], {duration: 700}); }
    for (const count of all('.demo-summary strong, .demo-progress-stat strong')) if (grew) move(count, [{transform: 'scale(1)'}, {transform: 'scale(1.28)', offset: .35}, {transform: 'scale(1)'}], {duration: 620, easing: swell});
    const stat = find('.demo-progress-stat');
    stat?.querySelector('.st-demo-strand')?.remove();
    const strand = hidden(make('span', 'st-demo-strand'));
    counts.forEach(count => strand.append(pearls(3, count)));
    stat?.append(strand);
  }

  // Plan. Each day is a pearl whose area is its minutes.
  const plan = find('[data-demo-plan-list]');
  let minutes = 0;
  watch(plan, () => {
    const was = minutes;
    [...plan.children].forEach((row, index) => {
      const [time, ...rest] = row.lastElementChild.textContent.split(' · ');
      minutes = parseInt(time, 10);
      const pearl = hidden(make('i', 'st-demo-pearl')), size = Math.sqrt(minutes / 45);
      row.replaceChildren(make('span', 'st-demo-min', time), pearl, row.firstElementChild, make('span', 'st-demo-note', rest.join(' · ')));
      swellTo(pearl, was, index);
      if (was && was !== minutes) move(row.firstElementChild, [{transform: `translateY(${(size - Math.sqrt(was / 45)) * 100}px)`}, {transform: 'none'}], {duration: 700, delay: index * 90, fill: 'backwards'});
    });
    if (was && was !== minutes && !find('#sample-plan').hidden) inPanel(plan, {size: 620, rings: 2});
    for (const label of document.querySelectorAll('[data-glimpse-minutes]')) label.textContent = String(minutes);
    document.querySelectorAll('.st-glimpse-plan i').forEach((pearl, index) => swellTo(pearl, was, index));
  });

  /** Sets a plan pearl to its minutes, and lets it swell or shrink there from the minutes it had. */
  function swellTo(pearl, was, index) {
    const size = Math.sqrt(minutes / 45), from = Math.sqrt(was / 45) / size;
    pearl.style.setProperty('--size', size.toFixed(3));
    if (was && was !== minutes) move(pearl, [{transform: `scale(${from})`}, {transform: `scale(${1 + (1 - from) * .14})`, offset: .55}, {transform: 'scale(1)'}], {duration: 900, delay: index * 90, fill: 'backwards'});
  }

  // Coach. A new answer lands like a drop.
  const answer = find('[data-demo-response]');
  find('[data-demo-question]').addEventListener('change', () => { move(answer, [{transform: 'translateX(14px) scale(.985)'}, {transform: 'none'}], {duration: 620}); inPanel(answer, {size: 560}); });

  // Progress. The table stays for anyone who listens to the page; the pearls are its picture.
  const table = find('.demo-table');
  if (table) {
    const figure = make('div', 'st-demo-weeks'), columns = hidden(make('div', 'st-demo-chart'));
    for (const row of table.tBodies[0].rows) {
      const column = make('div', 'st-demo-week'), value = Number(row.cells[1].textContent), stack = make('span', 'st-demo-stack');
      for (let n = 0; n < value; n++) stack.append(make('i'));
      column.append(make('strong', '', String(value)), stack, make('span', '', row.cells[0].textContent));
      columns.append(column);
    }
    const listen = make('div', 'st-sr');
    figure.append(make('p', 'st-demo-weeks-title', 'Sample sessions each week, fictional'), columns);
    table.before(figure, listen); listen.append(table);
  }
  const grow = () => all('.st-demo-week').forEach((column, c) => {
    const beads = [...column.querySelectorAll('i')].reverse();
    beads.forEach((bead, n) => move(bead, [{transform: 'scale(0)'}, {transform: 'scale(1.16)', offset: .6}, {transform: 'scale(1)'}], {duration: 560, delay: c * 130 + n * 150, fill: 'backwards'}));
    move(column.firstElementChild, [{transform: `translateY(${beads.length * 44}px)`}, {transform: 'none'}], {duration: 260 + beads.length * 150, delay: c * 130, fill: 'backwards', easing: 'cubic-bezier(.35,.1,.3,1)'});
  });

  // A change of tab slips sideways, from the side you came from. The words are there at once.
  const tabs = all('[data-demo-tab]').map(tab => tab.dataset.demoTab);
  let open = tabs.findIndex(name => !find(`#sample-${name}`).hidden);
  new MutationObserver(() => {
    const next = tabs.findIndex(name => !find(`#sample-${name}`).hidden);
    if (next === open) return;
    move(find(`#sample-${tabs[next]}`), [{transform: `translateX(${next > open ? 26 : -26}px)`}, {transform: 'none'}], {duration: 520});
    open = next; mark();
    if (tabs[next] === 'progress') grow();
    if (tabs[next] === 'plan') all('.st-demo-pearl').forEach((pearl, i) => move(pearl, [{transform: 'scale(.7)'}, {transform: 'scale(1.05)', offset: .6}, {transform: 'scale(1)'}], {duration: 760, delay: i * 90, fill: 'backwards'}));
  }).observe(panel, {attributes: true, attributeFilter: ['hidden'], subtree: true});

  // A choice outside the panel turns the panel, and the ring shows where to look.
  for (const jump of document.querySelectorAll('[data-demo-jump]')) jump.addEventListener('click', () => inPanel(find(`[data-demo-tab="${jump.dataset.demoJump}"]`), {size: 460}));

  // On the "How it works" page the five steps are the same five tabs, so each pearl opens its own.
  const steps = [...document.querySelectorAll('.v-how-copy ol > li')].filter(step => step.querySelector('strong'));
  const nameOf = step => step.querySelector('strong').textContent.replace(':', '').trim().toLowerCase();
  for (const step of steps) {
    const tab = find(`[data-demo-tab="${nameOf(step)}"]`);
    if (!tab) continue;
    const bead = make('button', 'st-demo-step');
    bead.type = 'button'; bead.setAttribute('aria-label', `Show ${tab.textContent} in the example`);
    bead.addEventListener('click', () => { tab.click(); inPanel(tab, {size: 420}); });
    step.prepend(bead);
  }
  function mark() { for (const step of steps) step.toggleAttribute('data-open', nameOf(step) === tabs[open]); }
  mark();
}

/** The pond beside the example on the home page: one light for each sample set. */
function lights(panel) {
  const pond = document.querySelector('[data-pond]');
  if (!pond) return null;
  const svg = pond.querySelector('svg'), number = pond.querySelector('[data-pond-count]'), words = pond.querySelector('[data-pond-words]'), hint = document.querySelector('[data-pond-hint]');
  const tap = make('button', 'st-pond-tap'), space = 'http://www.w3.org/2000/svg';
  tap.type = 'button';
  pond.append(tap);
  let whole = false;
  tap.addEventListener('click', () => {
    const workout = panel.querySelector('[data-demo-tab="workout"]');
    if (whole) panel.querySelector('[data-demo-reset]').click();
    if (workout.getAttribute('aria-selected') !== 'true') workout.click();
    if (!whole) panel.querySelector('.demo-log:not(:disabled)')?.click();
    else tap.focus({preventScroll: true});
  });
  function ring(lamp, scale, delay = 0) {
    if (reduced()) return;
    const {e, f} = lamp.transform.baseVal.consolidate().matrix, wave = document.createElementNS(space, 'ellipse');
    for (const [key, value] of Object.entries({cx: e, cy: f + 6, rx: scale, ry: scale * .6, class: 'st-pond-ring'})) wave.setAttribute(key, value);
    svg.querySelector('[data-rings]').append(wave);
    wave.animate([{transform: 'scale(.08)', opacity: 1}, {transform: 'scale(1)', opacity: 0}], {duration: 1700, delay, easing: 'cubic-bezier(.15,.6,.35,1)', fill: 'backwards'}).onfinish = () => wave.remove();
  }
  return {show(counts, fresh) {
    const total = counts.reduce((sum, n) => sum + n, 0), goal = counts.length * 3;
    whole = total === goal;
    number.textContent = String(total); words.textContent = `of ${goal} sample sets`;
    pond.toggleAttribute('data-whole', whole);
    for (const orbit of pond.querySelectorAll('[data-orbit]')) {
      const row = Number(orbit.dataset.orbit);
      orbit.toggleAttribute('data-away', row >= counts.length); orbit.toggleAttribute('data-done', counts[row] === 3);
      orbit.querySelectorAll('.st-pond-lamp').forEach((lamp, n) => lamp.toggleAttribute('data-lit', n < (counts[row] ?? 0)));
    }
    const next = counts.findIndex(count => count < 3), waiting = next < 0 ? null : pond.querySelector(`[data-orbit="${next}"]`).querySelectorAll('.st-pond-lamp')[counts[next]];
    for (const lamp of pond.querySelectorAll('.st-pond-lamp')) lamp.toggleAttribute('data-next', lamp === waiting);
    const name = panel.querySelectorAll('.demo-exercise strong')[next]?.textContent;
    hint.textContent = whole ? 'Every light is lit. Tap the water to start again.' : `Tap the water. Next is ${name?.toLowerCase()}, set ${counts[next] + 1} of 3.`;
    tap.setAttribute('aria-label', whole ? 'Start the sample session again' : `Mark the next sample set: ${name}, set ${counts[next] + 1} of 3`);
    if (!fresh) return;
    const lamp = pond.querySelector(`[data-orbit="${fresh[0]}"]`).querySelectorAll('.st-pond-lamp')[fresh[1]];
    move(number, [{transform: 'scale(1)'}, {transform: 'scale(1.16)', offset: .35}, {transform: 'scale(1)'}], {duration: 700});
    ring(lamp, 120); ring(lamp, 170, 200);
    if (counts[fresh[0]] === 3) ring(lamp, 320, 380);
    if (whole) pond.querySelectorAll('[data-orbit]:not([data-away]) .st-pond-lamp').forEach((each, i) => { ring(each, 90, 500 + i * 90); move(each.firstElementChild, [{transform: 'none'}, {transform: 'translateY(-10px)', offset: .4}, {transform: 'none'}], {duration: 1100, delay: 500 + i * 90}); });
  }};
}

/* ---------- Arrivals ---------- */

/** Cards on the inner pages come from shared markup, so their scenes are added here. */
function dressCards() {
  for (const card of document.querySelectorAll('.v-detail-card')) {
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
