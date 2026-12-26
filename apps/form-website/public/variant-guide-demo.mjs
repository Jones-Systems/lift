// The Field Guide's hands-on sample: an opened paper sheet that keeps count in blue pen.
// variations.mjs owns the data and re-renders the rows; this file dresses each fresh row,
// keeps the keyboard where it was, and answers every change with ink or a fold.
import {figure, playFigure} from './variant-guide-figures.mjs';
import {calm} from './variant-guide-pen.mjs';

export const MOVES = [
  {name: 'Goblet squat', target: '3 × 8–10', art: 'squat', tone: 'amber'},
  {name: 'Dumbbell floor press', target: '3 × 8–10', art: 'push', tone: 'sky'},
  {name: 'One-arm row', target: '3 × 10 each side', art: 'pull', tone: 'coral'},
  {name: 'Dead bug', target: '3 × 8 each side', art: 'deadbug', tone: 'leaf'}
];
export const DAYS = ['Monday', 'Wednesday', 'Friday'];
export const LONGEST = 45;

const shapes = {
  loop: {box: '0 0 200 80', d: 'M54 8C104 1 174 5 190 31c13 27-42 43-99 43C40 75 6 62 8 38 11 15 62 5 116 7c24 1 44 5 56 12'},
  ring: {box: '0 0 200 240', d: 'M66 9C110 3 158 4 178 16C198 30 195 84 193 128C192 176 196 214 172 229C146 240 60 238 28 229C5 219 7 172 7 122C7 72 4 30 26 15C48 3 104 6 146 18'},
  tick: {box: '0 0 40 32', d: 'M4 18c4 3 7 7 9 11C18 17 26 8 37 3'},
  bend: {box: '0 0 120 130', d: 'M108 6C116 62 84 104 12 112M38 88 10 113l32 12'},
  down: {box: '0 0 60 90', d: 'M44 4C52 34 44 58 22 82M20 58l1 26 25-9'},
  sweep: {box: '0 0 130 340', d: 'M112 4C122 100 98 226 12 316M36 296 9 319l35 7'},
  right: {box: '0 0 60 40', d: 'M4 10C16 28 32 30 54 22M42 11l14 11-15 11'},
  line: {box: '0 0 600 14', d: 'M4 8C90 2 170 11 262 6s200-3 334 2'}
};
/** One pen mark, drawn by default. */
export const mark = (kind, className = '') => `<svg class="demo-ink demo-ink-${kind} ${className}" viewBox="${shapes[kind].box}"${['loop', 'ring', 'line'].includes(kind) ? ' preserveAspectRatio="none"' : ''} aria-hidden="true" focusable="false"><path pathLength="1" d="${shapes[kind].d}"/></svg>`;

const upright = (x, i, h) => `M${x + [1, -1, 2, 0][i % 4]} ${[5, 8, 4, 7][i % 4]}C${x + [3, 1, -1, 2][i % 4]} ${h * .4} ${x - [2, 0, 3, 1][i % 4]} ${h * .7} ${x + [0, 2, 1, -1][i % 4]} ${h - [5, 3, 6, 4][i % 4]}`;
const pair = d => `<path class="is-pencil" d="${d}"/><path class="is-ink" pathLength="1" d="${d}"/>`;
/** Three small strokes for one movement. */
export const strokes = () => `<svg class="demo-strokes" viewBox="0 0 62 48" aria-hidden="true" focusable="false">${[0, 1, 2].map(i => pair(upright(12 + i * 19, i, 48))).join('')}</svg>`;
/** Where a tally stroke begins and ends, so the pen can follow it. Every fifth one crosses the gate. */
const along = n => {
  const x = Math.floor(n / 5) * 104, i = n % 5, k = (i + n) % 4, u = x + 14 + i * 19;
  return i === 4 ? [[x + 86, 15], [x + 2, 57]] : [[u + [1, -1, 2, 0][k], [5, 8, 4, 7][k]], [u + [0, 2, 1, -1][k], 74 - [5, 3, 6, 4][k]]];
};
/** The pen waits just off the next stroke, or beside the tally once every set is in. */
const waiting = (n, sets) => n >= sets ? [250, 22] : along(n)[0].map((v, axis) => v + [5, -3][axis]);
const moved = ([x, y]) => `translate(${x}px,${y}px)`;
/** The running tally: gates of five, twelve strokes at most, and the pen that draws them. */
export const gates = () => `<svg class="demo-gates" viewBox="0 0 262 74" aria-hidden="true" focusable="false">${Array.from({length: 12}, (_, n) => {
  const x = Math.floor(n / 5) * 104, i = n % 5;
  return pair(i === 4 ? `M${x + 86} 15C${x + 56} 30 ${x + 30} 46 ${x + 2} 57` : upright(x + 14 + i * 19, i + n, 74));
}).join('')}<g class="demo-pen" style="transform:${moved(waiting(0, 12))}"><g transform="rotate(41)"><path class="demo-pen-nib" d="M0 0 11-4.6 11 4.6Z"/><path class="demo-pen-grip" d="M11-4.6 25-6.2 25 6.2 11 4.6Z"/><path class="demo-pen-barrel" d="M25-6.2 66-6.2C70-6.2 71-4 71 0 71 4 70 6.2 66 6.2L25 6.2Z"/><path class="demo-pen-shine" d="M31-2.6 58-2.6"/><path class="demo-pen-end" d="M71-3 77-3 77 3 71 3Z"/></g></g></svg>`;
/** Everything a movement's panel holds beside the words and the button. */
export const dressing = move => `<div class="demo-art" aria-hidden="true">${figure(move.art, {equipment: 'dumbbells'})}</div>${strokes()}${mark('ring', 'demo-ring')}`;

/** One day of the plan as a folded strip: a face for each movement, as long as the session. */
const place = (length, count, index) => index < count
  ? {x: index * length / count * 400, scale: length / count * 4}
  : {x: length * 400, scale: 0};
const resting = ({x, scale}) => `translateX(${x}%) scaleX(${scale})`;
const timeAt = length => `calc((100% - 84px) * ${length})`;
const faces = (length, count) => `<div class="demo-strip" aria-hidden="true">${MOVES.map((item, i) => `<i data-tone="${item.tone}" style="transform:${resting(place(length, count, i))}"></i>`).join('')}</div>`;
export const planRow = (day, minutes = 30, count = 4) => `<div class="demo-plan-row"><strong>${day}</strong><span>${count} sample movements</span><div class="demo-track">${faces(minutes / LONGEST, count)}<b class="demo-time" style="left:${timeAt(minutes / LONGEST)}">${minutes} min</b></div></div>`;

const fragment = (document, html) => { const template = document.createElement('template'); template.innerHTML = html; return template.content; };
const spring = 'cubic-bezier(.3,1.5,.5,1)', out = 'cubic-bezier(.2,.75,.25,1)';

export function start(document) {
  const root = document.querySelector('.g-demo'), panel = root?.querySelector('.demo-panel');
  if (!panel) return;
  const one = selector => panel.querySelector(selector), all = selector => [...panel.querySelectorAll(selector)];
  const list = one('[data-demo-exercises]'), biro = one('.demo-pen'), plan = one('[data-demo-plan-list]'), tally = one('.demo-tally');
  const move = (element, frames, options) => calm() || !element ? null : element.animate(frames, options);
  const draw = (path, delay = 0, duration = 240) => move(path, [{strokeDashoffset: 1.05}, {strokeDashoffset: 0}], {duration, delay, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'backwards'});

  /* The workout. Art and ink are kept and moved into each fresh row, so quick taps never reset them. */
  const kept = new Map(MOVES.map(item => [item.name, {...item, count: 0, stop: null, parts: [...fragment(document, dressing(item)).children]}]));
  const invite = fragment(document, mark('loop', 'demo-invite')).firstChild;
  const minis = all('.demo-mini-week i');
  let pressed = null, total = 0;
  const played = item => { item.stop?.(); item.stop = playFigure(item.parts[0].querySelector('svg'), {reps: 1}) ?? null; };

  list.addEventListener('click', event => {
    const button = event.target.closest('.demo-log');
    if (button) pressed = {index: [...list.children].indexOf(button.closest('.demo-exercise')), focused: document.activeElement === button, keyboard: event.detail === 0};
  }, true);

  function dress() {
    const rows = [...list.children].filter(row => row.querySelector('.demo-log'));
    if (!rows.length) return;
    let logged = null;
    const before = total;
    total = 0;
    for (const item of kept.values()) item.seen = false;
    rows.forEach(row => {
      const button = row.querySelector('.demo-log'), item = kept.get(row.querySelector('strong').textContent);
      if (!item) return;
      const count = Number(button.textContent.match(/(\d) \/ 3/)?.[1] ?? 0);
      if (count === item.count + 1) logged = {item, row, button, count};
      item.count = count; item.seen = true; total += count;
      row.dataset.tone = item.tone; row.dataset.count = String(count);
      const [art, small, ring] = item.parts;
      row.prepend(art); button.before(small); row.append(ring);
      small.querySelectorAll('.is-ink').forEach((path, i) => path.classList.toggle('on', i < count));
      button.textContent = count === 3 ? 'All 3 done' : `Log set ${count + 1}`;
      button.setAttribute('aria-label', count === 3 ? `All 3 done, sample ${item.name}` : `Log set ${count + 1} of 3, sample ${item.name}`);
      if (count === 3) button.prepend(fragment(document, mark('tick')));
    });
    for (const item of kept.values()) if (!item.seen) item.count = 0;
    const sets = rows.length * 3, finished = total === sets;
    panel.dataset.moves = String(rows.length);
    // The chosen day in the small week colours in as its sets are logged.
    minis.forEach((face, i) => face.style.setProperty('--fill', String((kept.get(MOVES[i % 4].name).count) / 3)));
    if (total === 0) rows[0].append(invite); else invite.remove();
    tally.querySelectorAll('.demo-gates > path').forEach((path, i) => { const n = i >> 1; path.classList.toggle('off', n >= sets); path.classList.toggle('on', i % 2 === 1 && n < total); });
    const rest = moved(waiting(total, sets)), last = biro.style.transform;
    biro.style.transform = rest;
    panel.toggleAttribute('data-done', finished);
    one('[data-demo-left]').textContent = finished ? 'All sample sets done.' : `${sets - total} to go`;
    if (!logged || total !== before + 1) {
      if (last !== rest) move(biro, [{transform: last}, {transform: rest}], {duration: 360, easing: out});
      pressed = null; return;
    }
    react(logged, finished, rest);
    if (pressed?.focused) {
      const order = [...rows.slice(pressed.index), ...rows.slice(0, pressed.index)];
      const next = order.map(row => row.querySelector('.demo-log')).find(button => !button.disabled) ?? one('[data-demo-open-progress]');
      next.focus({preventScroll: true, focusVisible: pressed.keyboard});
    }
    pressed = null;
  }

  function react({item, button, count}, finished, rest) {
    const [, small, ring] = item.parts;
    played(item);
    draw(small.querySelectorAll('.is-ink')[count - 1]);
    // The pen draws the stroke, lifts, and hops to where the next one starts.
    const [from, to] = along(total - 1);
    draw(tally.querySelectorAll('.demo-gates .is-ink')[total - 1], 0, 230);
    biro.getAnimations?.().forEach(running => running.cancel());
    move(biro, [
      {transform: moved(from), easing: 'cubic-bezier(.4,.1,.3,1)'}, {transform: moved(to), offset: .44},
      {transform: moved([to[0] + 7, to[1] - 12]), offset: .58, easing: out}, {transform: rest}
    ], {duration: 520});
    move(button, [{transform: 'translateY(3px) scale(.95)'}, {transform: 'none'}], {duration: 320, easing: spring});
    move(one('.demo-number'), [{transform: 'translateY(-14%) rotate(-7deg) scale(1.18)'}, {transform: 'translateY(2%) rotate(2deg) scale(.96)', offset: .5}, {transform: 'none'}], {duration: 460, easing: 'ease-out'});
    if (count === 3) draw(ring.firstChild, 120, 620);
    if (!finished) return;
    const status = one('[data-demo-status]');
    queueMicrotask(() => { status.textContent = `${status.textContent} All sample sets done.`; });
    draw(one('.demo-tally .demo-ink-loop path'), 260, 700);
    move(one('.demo-left-swipe'), [{transform: 'scaleX(0)'}, {transform: 'none'}], {duration: 460, delay: 200, easing: out, fill: 'backwards'});
    for (const other of kept.values()) if (other !== item && other.count === 3) played(other);
    scatter(button);
  }

  /** A pinch of folded paper from the last button pressed. Transform only, then gone. */
  function scatter(from) {
    if (calm()) return;
    const box = panel.getBoundingClientRect(), at = from.getBoundingClientRect(), wide = Math.min(box.width * .36, 300);
    const holder = document.createElement('div');
    holder.className = 'demo-scatter'; holder.setAttribute('aria-hidden', 'true');
    holder.style.left = `${at.left - box.left + at.width / 2}px`; holder.style.top = `${at.top - box.top + at.height / 2}px`;
    const tones = ['amber', 'sky', 'coral', 'leaf', 'pink', 'lilac'];
    for (let i = 0; i < 16; i += 1) {
      const piece = document.createElement('i'), side = (i / 15 - .5) * 2, x = side * wide * (.55 + (i * 7 % 5) / 9), y = -(120 + (i * 13 % 7) * 22) * (1 - Math.abs(side) * .3), turn = side * 220 + (i % 2 ? 90 : -60);
      piece.style.setProperty('--tone', `var(--g-${tones[i % 6]})`);
      holder.append(piece);
      piece.animate([
        {transform: 'translate(-50%,-50%) scale(.3)', easing: 'cubic-bezier(.1,.7,.4,1)'},
        {transform: `translate(${x * .8}px,${y}px) rotate(${turn * .5}deg) rotateY(25deg) scale(1)`, offset: .42, easing: 'cubic-bezier(.5,0,.8,.6)'},
        {transform: `translate(${x}px,${y + 190}px) rotate(${turn}deg) rotateY(200deg) scale(0)`}
      ], {duration: 1050 + (i * 5 % 4) * 60, fill: 'both'});
    }
    panel.append(holder);
    setTimeout(() => holder.remove(), 1350);
  }

  /* The plan. Each day's strip folds to the length that was picked. */
  const strips = new Map(DAYS.map(day => [day, fragment(document, faces(30 / LONGEST, 4)).firstChild]));
  let drawn = null;
  function lay() {
    const minutes = Number(one('[data-demo-duration]').textContent), count = Number(one('[data-demo-movements]').textContent), length = minutes / LONGEST;
    const rows = [...plan.children];
    rows.forEach((row, line) => {
      const strip = strips.get(row.querySelector('strong').textContent), words = row.querySelector('span');
      if (!strip) return;
      const time = document.createElement('b'); time.className = 'demo-time'; time.textContent = `${minutes} min`;
      const track = document.createElement('div'); track.className = 'demo-track';
      time.style.left = timeAt(length);
      words.textContent = `${count} sample movements`;
      row.append(track); track.append(strip, time);
      [...strip.children].forEach((face, i) => {
        const to = place(length, count, i);
        face.style.transform = resting(to);
        if (!drawn || drawn.length === length) return;
        const from = place(drawn.length, drawn.count, i), lean = (i % 2 ? 9 : -9);
        move(face, [
          {transform: `translateX(${from.x}%) scaleX(${from.scale}) skewY(0deg)`},
          {transform: `translateX(${from.x + (to.x - from.x) * .55}%) scaleX(${from.scale + (to.scale - from.scale) * .55}) skewY(${lean}deg)`, offset: .45},
          {transform: `translateX(${to.x}%) scaleX(${to.scale}) skewY(0deg)`}
        ], {duration: 460, delay: line * 55, easing: out, fill: 'backwards'});
      });
      if (drawn && drawn.length !== length) move(time, [{transform: `translateX(${(drawn.length - length) * (track.clientWidth - 84)}px)`}, {transform: 'none'}], {duration: 460, delay: line * 55, easing: out, fill: 'backwards'});
    });
    drawn = {length, count};
    panel.style.setProperty('--length', String(length));
    const today = one('[data-demo-day][aria-pressed="true"]').dataset.demoDay;
    for (const day of all('[data-mini-day]')) day.classList.toggle('is-day', day.dataset.miniDay === today);
    for (const radio of all('[data-demo-duration-select] input')) radio.checked = Number(radio.value) === minutes;
  }

  /* Questions and answers. The written select stays the source; three paper slips drive it. */
  const select = one('[data-demo-question]'), slips = one('[data-demo-slips]'), answer = one('.demo-answer'), asked = one('.demo-asked');
  select.closest('label').hidden = true;
  slips.append(...[...select.options].map(option => {
    const label = document.createElement('label'), input = document.createElement('input'), words = document.createElement('span');
    input.type = 'radio'; input.name = 'demo-slip'; input.value = option.value; input.checked = option.selected;
    words.textContent = option.textContent; words.append(fragment(document, mark('tick') + mark('right')));
    label.append(input, words);
    return label;
  }));
  slips.hidden = false;
  slips.addEventListener('change', event => {
    select.value = event.target.value;
    asked.textContent = select.selectedOptions[0].textContent;
    select.dispatchEvent(new Event('change', {bubbles: true}));
    move(answer, [{transform: 'perspective(900px) rotateX(-24deg)'}, {transform: 'none'}], {duration: 300, easing: out});
    draw(answer.querySelector('.demo-ink-line path'), 60, 420);
  });

  /* The day. Its leaf turns over from the top, like a wall calendar. */
  for (const day of all('[data-demo-day]')) day.addEventListener('click', () => move(one('.demo-session'), [{transform: 'perspective(1100px) rotateX(-38deg)'}, {transform: 'none'}], {duration: 320, easing: out}));

  /* Tabs. The page folds in from the side you are heading for. */
  const tabs = all('[data-demo-tab]'), current = () => tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
  let open = current();
  new MutationObserver(() => {
    const now = current();
    if (now === open) return;
    panel.dataset.turn = now > open ? 'on' : 'back'; open = now;
    move(one('.demo-view:not([hidden]) .demo-page'), [{opacity: 1}, {opacity: 0}], {duration: 340, easing: 'ease-out', pseudoElement: '::after'}); // the shade in the fold
  }).observe(one('.demo-tabs'), {subtree: true, attributeFilter: ['aria-selected']});
  one('[data-demo-reset]').addEventListener('click', () => { const home = one(`[data-demo-tab="${root.dataset.open}"]`); if (home.getAttribute('aria-selected') !== 'true') home.click(); });

  new MutationObserver(dress).observe(list, {childList: true});
  new MutationObserver(lay).observe(plan, {childList: true});
  dress(); lay();
  root.dataset.ready = '';
}
