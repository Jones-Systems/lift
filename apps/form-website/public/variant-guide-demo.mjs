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
  drop: {box: '0 0 60 120', d: 'M46 4C58 44 44 84 20 112M23 94 20 112 37 106'},
  back: {box: '0 0 70 44', d: 'M66 12C46 5 24 13 8 30M12 13 8 30 25 26'},
  up: {box: '0 0 40 46', d: 'M36 42C22 39 14 27 12 6M5 19 12 6 21 17'},
  sweep: {box: '0 0 130 340', d: 'M112 4C122 100 98 226 12 316M36 296 9 319l35 7'},
  right: {box: '0 0 60 40', d: 'M4 10C16 28 32 30 54 22M42 11l14 11-15 11'},
  line: {box: '0 0 600 14', d: 'M4 8C90 2 170 11 262 6s200-3 334 2'}
};
/** One pen mark, drawn by default. */
export const mark = (kind, className = '') => `<svg class="demo-ink demo-ink-${kind} ${className}" viewBox="${shapes[kind].box}"${['loop', 'ring', 'line', 'sweep', 'drop'].includes(kind) ? ' preserveAspectRatio="none"' : ''} aria-hidden="true" focusable="false"><path pathLength="1" d="${shapes[kind].d}"/></svg>`;

const upright = (x, i, h) => `M${x + [1, -1, 2, 0][i % 4]} ${[5, 8, 4, 7][i % 4]}C${x + [3, 1, -1, 2][i % 4]} ${h * .4} ${x - [2, 0, 3, 1][i % 4]} ${h * .7} ${x + [0, 2, 1, -1][i % 4]} ${h - [5, 3, 6, 4][i % 4]}`;
const pair = d => `<path class="is-pencil" d="${d}"/><path class="is-ink" pathLength="1" d="${d}"/>`;
/** Three small strokes for one movement. */
export const strokes = () => `<svg class="demo-strokes" viewBox="0 0 62 48" aria-hidden="true" focusable="false">${[0, 1, 2].map(i => pair(upright(12 + i * 19, i, 48))).join('')}</svg>`;
/** Where a tally stroke begins and ends, so the pen can follow it. Every fifth one crosses the gate. */
const along = n => {
  const x = Math.floor(n / 5) * 104, i = n % 5, k = (i + n) % 4, u = x + 14 + i * 19;
  return i === 4 ? [[x + 86, 15], [x + 2, 57]] : [[u + [1, -1, 2, 0][k], [5, 8, 4, 7][k]], [u + [0, 2, 1, -1][k], 74 - [5, 3, 6, 4][k]]];
};
/** Near the edge of the sheet the pen is held a little steeper, so it stays on the paper. */
const upend = n => n > 9 ? 20 : 0;
/** The pen waits just off the next stroke. Once every set is in, it is laid down under the tally. */
const waiting = (n, sets) => n >= sets ? [12, 87, -40] : [...along(n)[0].map((v, axis) => v + [5, -3][axis]), upend(n)];
const moved = ([x, y, turn = 0]) => `translate(${x}px,${y}px) rotate(${turn}deg)`;
/** The running tally: gates of five, twelve strokes at most, and the pen that draws them. */
export const gates = () => `<svg class="demo-gates" viewBox="0 0 262 74" aria-hidden="true" focusable="false">${Array.from({length: 12}, (_, n) => {
  const x = Math.floor(n / 5) * 104, i = n % 5;
  return pair(i === 4 ? `M${x + 86} 15C${x + 56} 30 ${x + 30} 46 ${x + 2} 57` : upright(x + 14 + i * 19, i + n, 74));
}).join('')}<g class="demo-pen" style="transform:${moved(waiting(0, 12))}"><g transform="rotate(41)"><path class="demo-pen-tip" d="M0 0 8-2.2 8 2.2Z"/><path class="demo-pen-metal" d="M8-2.2 15-2.8 15 2.8 8 2.2Z"/><path class="demo-pen-barrel" d="M15-2.8 61-3.1 61 3.1 15 2.8Z"/><path class="demo-pen-metal" d="M61-3.1 63.5-3.1 63.5 3.1 61 3.1Z"/><path class="demo-pen-barrel" d="M63.5-3.1 76-2.8 76 2.8 63.5 3.1Z"/><path class="demo-pen-metal" d="M76-1.4 80-1.4 80 1.4 76 1.4Z"/><path class="demo-pen-clip" d="M74-3.1C74-4.9 72-4.7 70-4.7L51-4.2"/></g></g></svg>`;
/** Everything a movement's panel holds beside the words and the button. */
export const dressing = move => `<div class="demo-art" aria-hidden="true">${figure(move.art, {equipment: 'dumbbells'})}</div>${strokes()}${mark('ring', 'demo-ring')}`;

/** One day of the plan as a folded strip: a face for each movement, as long as the session. */
const place = (length, count, index) => index < count
  ? {x: index * length / count * 400, scale: length / count * 4}
  : {x: length * 400, scale: 0};
const resting = ({x, scale}) => `translateX(${x}%) scaleX(${scale})`;
const timeAt = length => `calc((100% - 84px) * ${length})`;
const faces = (length, count) => `<div class="demo-strip" aria-hidden="true">${MOVES.map((item, i) => `<i data-tone="${item.tone}" style="transform:${resting(place(length, count, i))}"></i>`).join('')}</div>`;
export const planRow = (day, minutes = 30, count = 4) => `<div class="demo-plan-row"><strong>${day}</strong><span>${count} movements</span><div class="demo-track">${faces(minutes / LONGEST, count)}<b class="demo-time" style="left:${timeAt(minutes / LONGEST)}">${minutes} min</b></div></div>`;

const fragment = (document, html) => { const template = document.createElement('template'); template.innerHTML = html; return template.content; };
const spring = 'cubic-bezier(.25,1.12,.4,1)', out = 'cubic-bezier(.2,.75,.25,1)';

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
      button.setAttribute('aria-label', count === 3 ? `All 3 done, ${item.name}` : `Log set ${count + 1} of 3, ${item.name}`);
      if (count === 3) button.prepend(fragment(document, mark('tick')));
    });
    for (const item of kept.values()) if (!item.seen) item.count = 0;
    for (const line of all('[data-key]')) {
      const {count, seen} = kept.get(line.dataset.key);
      line.querySelectorAll('.is-ink').forEach((path, i) => path.classList.toggle('on', i < count));
      line.querySelector('[data-key-count]').textContent = `${count} of 3`;
      line.querySelector('.demo-key-target').textContent = seen ? kept.get(line.dataset.key).target : 'Left out at 20 min';
      line.classList.toggle('is-out', !seen);
    }
    const sets = rows.length * 3, finished = total === sets;
    panel.dataset.moves = String(rows.length);
    // The chosen day in the small week colours in as its sets are logged.
    minis.forEach((face, i) => face.style.setProperty('--fill', String((kept.get(MOVES[i % 4].name).count) / 3)));
    if (total === 0) rows[0].append(invite); else invite.remove();
    tally.querySelectorAll('.demo-gates > path').forEach((path, i) => { const n = i >> 1; path.classList.toggle('off', n >= sets); path.classList.toggle('on', i % 2 === 1 && n < total); });
    const rest = moved(waiting(total, sets)), last = biro.style.transform;
    biro.style.transform = rest;
    panel.toggleAttribute('data-done', finished);
    one('[data-demo-left]').textContent = finished ? 'All sets done.' : `${sets - total} to go`;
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
    const [from, to] = along(total - 1), turn = upend(total - 1);
    draw(tally.querySelectorAll('.demo-gates .is-ink')[total - 1], 0, 230);
    biro.getAnimations?.().forEach(running => running.cancel());
    move(biro, [
      {transform: moved([...from, turn]), easing: 'cubic-bezier(.4,.1,.3,1)'}, {transform: moved([...to, turn]), offset: .44},
      {transform: moved([to[0] + 7, to[1] - 12, turn]), offset: .58, easing: out}, {transform: rest}
    ], {duration: 520});
    move(button, [{transform: 'translateY(3px)'}, {transform: 'none'}], {duration: 260, easing: out});
    move(one('.demo-number'), [{transform: 'none'}, {transform: 'translateY(-7%)', offset: .35}, {transform: 'none'}], {duration: 420, easing: 'ease-in-out'});
    if (count === 3) draw(ring.firstChild, 120, 620);
    if (!finished) return;
    // The finish: the pen rings the total and underlines the last line, and the day's strip folds shut.
    draw(one('.demo-tally .demo-ink-loop path'), 380, 620);
    draw(one('.demo-left .demo-ink path'), 760, 460);
    draw(one('.is-day .demo-mini-done path'), 700, 300);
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
      words.textContent = `${count} movements`;
      row.append(track); track.append(strip, time);
      [...strip.children].forEach((face, i) => {
        const to = place(length, count, i);
        face.style.transform = resting(to);
        if (!drawn || drawn.length === length) return;
        const from = place(drawn.length, drawn.count, i), lean = (i % 2 ? 5 : -5);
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
  const response = one('[data-demo-response]');
  function answered() {
    const chosen = select.selectedOptions[0];
    if (asked.textContent !== chosen.textContent) asked.textContent = chosen.textContent;
    if (response.textContent !== chosen.dataset.answer) response.textContent = chosen.dataset.answer;
  }
  slips.addEventListener('change', event => {
    select.value = event.target.value;
    select.dispatchEvent(new Event('change', {bubbles: true}));
    answered();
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

  /* The shared script reports each change; say the same thing in this page's words. */
  const status = one('[data-demo-status]');
  function report() {
    const said = status.textContent, logged = said.match(/^Sample (.+) set (\d) complete/), minutes = said.match(/changed to (\d+) minutes/), day = said.match(/^(\w+) sample selected/);
    const plain = logged ? `${logged[1]}, set ${logged[2]} of 3 logged.${panel.hasAttribute('data-done') ? ' All sets done.' : ''} Nothing is saved.`
      : minutes ? `Each session is now ${minutes[1]} minutes. Nothing is saved.`
        : day ? `${day[1]} is open.` : said.startsWith('Demo reset') ? 'Started over. Nothing was saved.' : said;
    if (plain !== said) status.textContent = plain;
  }

  new MutationObserver(dress).observe(list, {childList: true});
  new MutationObserver(lay).observe(plan, {childList: true});
  new MutationObserver(report).observe(status, {childList: true});
  new MutationObserver(answered).observe(response, {childList: true});
  dress(); lay(); answered();
  root.dataset.ready = '';
}
