// "What stays, what moves", and the walk through the chosen session, stone by stone.
// The build uses the same markup, so the page without scripts shows the usual day complete.
import {buildSession} from './session-model.mjs';
import {calm, onCalmChange, clamp, mix, tween, onArrive, follow, slideChoice, keepFocus} from './variant-guided-motion.mjs';

const tags = {shortened: 'Shorter', swapped: 'Swapped', added: 'Added'};
// "3 sets of 8" is three stones, "3 lengths" is three, anything else is one. A part that moved has none.
const sets = ({detail, minutes}) => { const [, count = 1, kind] = /^(\d+) (set|length)s/.exec(detail) ?? []; return {count: minutes ? Number(count) : 0, kind}; };
/** What the finish says before anything is marked. */
export const span = ({minutes}) => `${minutes} minutes, start to finish`;
export const stones = session => session.blocks.reduce((sum, block) => sum + sets(block).count, 0);

/** The answer in one line, for small screens: what stays and what moves, straight from the session. */
export function dayLine({mode, minutes, equipment, blocks}) {
  if (mode === 'calm') return 'Your slot in the day stays. Strength moves to Thursday.';
  const name = id => blocks.find(block => block.id === id).name, tools = {bodyweight: ', with no equipment', gym: ', at the gym'}[equipment] ?? '';
  if (minutes === 20) return `The three main lifts stay${tools}. The ${name('carry').toLowerCase()} moves to Friday.`;
  if (minutes === 50) return `The whole session stays${tools}. ${name('single')} and a mobility flow are added.`;
  return tools ? `The same length and order. Each lift becomes a ${equipment === 'gym' ? 'gym' : 'bodyweight'} version.` : 'The whole session stays, and so does the week.';
}

/** What the scene says around the app screen. The screen already names every lift, so the words need not. */
const whole = line => line.replace(/\w+-[\w-]+/g, '<span>$&</span>');
export function told({changed, kept, trimmed, why, equipment, mode, label}) {
  // Nothing changes on the usual day, so it looks ahead to what twenty minutes would do.
  if (!changed) {
    const [set, carry] = buildSession({mode, equipment, minutes: 20}).trimmed;
    trimmed = [carry.replace(', moved', ' would move'), set.replace(',', ' would go,')]; label = 'If you only had 20 minutes';
  } else if (label !== 'Added') label = 'Changes';
  return {
    kept: kept.map(line => whole(line.replace(/^(All three main lifts):.*/, '$1'))), trimmed: trimmed.map(whole),
    why: mode === 'strength' && equipment !== 'dumbbells' ? [why[0], why.at(-1)] : why.slice(0, 2),
    label
  };
}

const bell = '<svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 60C18 58 18 0 50 0S82 58 100 60Z"/></svg>';
// On the trail a hill also carries two fine contour lines, as on a walking map.
const mapped = bell.replace('</svg>', '<path class="guided-w-contour" d="M17 60C31 58 31 13 51 13S72 58 85 60M31 60C41 58 41 27 53 27S66 58 73 60"/></svg>');
/** Today's session as the app screen lists it. A part that moved to another day is not in it. */
export const rows = session => session.blocks.map((block, index) => block.minutes ? `<li data-tone="${index + 1}" style="--m:${block.minutes};--i:${index}">${bell}<span>${block.name}</span><b>${block.minutes} min</b></li>` : '').join('');

export const stops = session => { const most = Math.max(...session.blocks.map(block => block.minutes)); return session.blocks.map((block, index) => {
  const {count, kind} = sets(block), {name, minutes} = block;
  const list = Array.from({length: count}, (_, set) => `<button type="button" disabled aria-pressed="false" data-mark data-stone="${block.id}${set}" data-set="${name} ${set + 1}" aria-label="${name}, ${kind ? `${kind} ${set + 1} of ${count}` : 'done'}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5.5 12.8 4.3 4.2 8.7-9.6"/></svg><span aria-hidden="true">${kind ? set + 1 : ''}</span></button>`).join('');
  const hill = count ? `<div class="guided-w-mound"><p><b aria-hidden="true"></b><span>${minutes} min</span></p><div class="guided-w-hill">${mapped}</div></div>` : '';
  return `<li class="guided-w-stop" data-tone="${index + 1}" style="--m:${minutes};--most:${most};--k:0"><div class="guided-w-stop-text"><strong>${name.replace(/\S+-\S+/g, '<span>$&</span>')}</strong><p>${name.toLowerCase().includes(block.role.toLowerCase()) ? '' : `<b>${block.role}</b> `}${block.detail}</p>${tags[block.change] ? `<em>${tags[block.change]}</em>` : ''}</div><div class="guided-w-spot">${hill}<div class="guided-w-stones">${list || '<i data-mark></i>'}</div></div></li>`;
}).join(''); };

const curve = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
// How far out a bend reaches, to whichever side it swings.
const bend = (a, b, c, d) => { const seen = [.2, .3, .4, .5, .6, .7].map(t => curve(a, b, c, d, t)); return b > a ? Math.max(...seen) : Math.min(...seen); };
const seat = ({x, y}, lift) => `translate(${x.toFixed(1)}px,${(y - lift).toFixed(1)}px)`;

function start(section) {
  const scope = section.closest('[data-session-scope]');
  const [field, list, ball, path, total, note, clear, finish, day] = ['field', 'stops', 'ball', 'path', 'total', 'note', 'clear', 'finish', 'day'].map(name => section.querySelector(`[data-walk-${name}]`));
  if (!scope || !list) return;
  const session = () => buildSession({...scope.dataset});
  const all = () => [...list.querySelectorAll('button')];
  const ready = () => all().filter(stone => stone.getAttribute('aria-pressed') === 'true');
  const over = () => all().every(stone => stone.getAttribute('aria-pressed') === 'true');

  // The trail runs through the middle of every stone, so it fits any day and any screen.
  let route = [], marks = [];
  function measure() {
    const edge = Math.min(field.offsetLeft, 52), points = [];
    // Stones always read 1, 2, 3 from the left, so on a row that runs left the trail meets the last one first.
    const way = stop => Number(getComputedStyle(stop).getPropertyValue('--way'));
    const order = [...list.children].flatMap(stop => { const own = [...stop.querySelectorAll('[data-mark]')]; return way(stop) < 0 ? own.reverse() : own; });
    for (const element of order) {
      const stop = element.closest('li');
      let x = element.offsetWidth / 2, y = element.offsetHeight / 2;
      for (let node = element; node && node !== field; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
      points.push({x, y, element, stop, way: way(stop)});
    }
    const last = points.at(-1).way;
    finish.dataset.from = last > 0 ? 'right' : 'left';
    points.push({x: finish.offsetLeft + finish.offsetWidth / 2 + last * 28, y: finish.offsetTop + 8});
    let a = {x: -field.offsetLeft - 40, y: points[0].y + 34}, d = `M${a.x} ${a.y}`, s = 0;
    route = [{...a, s}]; marks = [];
    for (const b of points) {
      let ax = (a.x + b.x) / 2, bx = ax;
      if (a.stop && b.stop !== a.stop && b.y - a.y > 90) {
        // A new row: swing round the outside and come back the other way.
        const far = a.way > 0 ? field.clientWidth + edge * .55 : -edge * .55;
        const pull = b.stop ? 0 : .55;
        ax = far;
        // Three small corrections bring the bend just inside the edge.
        for (let go = 0; go < 3; go += 1) ax += (far - bend(a.x, ax, mix(ax, b.x, pull), b.x)) / .6;
        bx = mix(ax, b.x, pull);
      }
      d += `C${ax} ${a.y} ${bx} ${b.y} ${b.x} ${b.y}`;
      for (let step = 1; step <= 18; step += 1) {
        const last = route.at(-1), x = curve(a.x, ax, bx, b.x, step / 18), y = curve(a.y, a.y, b.y, b.y, step / 18);
        route.push({x, y, s: s += Math.hypot(x - last.x, y - last.y)});
      }
      const half = (b.element?.offsetHeight ?? 4) / 2;
      marks.push({s, element: b.element, from: s - half - 26, to: s + half + 26, top: half + 11});
      a = b;
    }
    for (const line of path.children) line.setAttribute('d', d);
    ball.hidden = false;
    if (!stopRolling) place(home().s);
  }
  const at = s => { const next = Math.max(1, route.findIndex(point => point.s >= s)), a = route[next - 1], b = route[next]; return {x: mix(a.x, b.x, (s - a.s) / (b.s - a.s || 1)), y: mix(a.y, b.y, (s - a.s) / (b.s - a.s || 1))}; };

  // One ball, and it is you. It rolls along the trail and up over the stones, and rests on the last
  // one touched, or just before the first.
  const marked = new Set();
  let last = null, spot = 0, stopRolling = null;
  const smooth = amount => amount * amount * (3 - 2 * amount);
  const lift = s => marks.reduce((high, {from, to, top}) => Math.max(high, 8 + (top - 8) * smooth(clamp(Math.min(s - from, to - s) / 26))), 8);
  const home = () => over() ? marks.at(-1) : marks.find(mark => last && mark.element === last) ?? {s: marks[0].s - 70};
  const place = s => { spot = s; ball.style.transform = seat(at(s), lift(s)); };
  function roll({s: goal}, landed) {
    stopRolling?.(); stopRolling = null;
    if (calm()) return place(goal);
    const from = spot;
    // A quick second tap simply sends it on from where it is.
    stopRolling = tween(clamp(420 + Math.abs(goal - from) * .6, 420, 1100), amount => place(mix(from, goal, amount)), {ease: smooth, done() { stopRolling = null; place(home().s); landed?.(); }});
  }

  // One soft ring spreads from the stone, once.
  function ring(mark) {
    if (calm()) return;
    const wave = document.createElement('span');
    wave.className = 'guided-w-ring'; wave.setAttribute('aria-hidden', 'true');
    wave.style.transform = seat(at(mark.s), 0); wave.append(document.createElement('i'));
    field.append(wave);
    setTimeout(() => wave.remove(), 900);
  }

  function tally() {
    const done = ready().length, whole = over();
    field.dataset.over = String(whole); clear.setAttribute('aria-disabled', String(!done));
    total.firstElementChild.textContent = whole ? `All ${done} done` : done ? `${done} of ${all().length} done` : span(session());
    note.textContent = whole ? `${session().minutes} minutes, start to finish.` : done ? 'Tap a set again to take it back.' : '';
  }
  /** One step up for every set, with the count above the hill. */
  function grow(stop) {
    const sum = stop.querySelectorAll('button').length, done = stop.querySelectorAll('[aria-pressed=true]').length;
    if (!sum) return;
    stop.style.setProperty('--k', String(done / sum));
    stop.querySelector('.guided-w-mound b').textContent = !done ? '' : done < sum ? `${done} of ${sum}` : sum > 1 ? `All ${sum}` : 'Done';
  }
  clear.addEventListener('click', () => {
    if (!ready().length) return;
    marked.clear();
    for (const stone of ready()) stone.setAttribute('aria-pressed', 'false');
    [...list.children].forEach(grow);
    last = null; tally(); roll(home());
  });
  list.addEventListener('click', event => {
    const stone = event.target.closest('button');
    if (!stone) return;
    const on = stone.getAttribute('aria-pressed') !== 'true';
    stone.setAttribute('aria-pressed', String(on)); marked[on ? 'add' : 'delete'](stone.dataset.set);
    grow(stone.closest('li')); tally();
    last = on ? stone : ready().at(-1);
    if (on) ring(marks.find(({element}) => element === stone));
    roll(home(), on && over() ? () => ring(marks.at(-1)) : undefined);
  });

  // Out of sight, a hill waits at half its height. It rises as it is reached, and the ball rolls in with the first.
  const wait = element => element.classList.add('is-waiting'), arrive = (element, play) => {
    element.classList.remove('is-waiting');
    if (play && element === list.firstElementChild && !last) { place(0); roll(home()); }
  };
  const wake = () => all().forEach(stone => { stone.disabled = false; });
  function rebuild() {
    stopRolling?.(); stopRolling = null; list.innerHTML = stops(session());
    // A set that is still in the session keeps its mark, and Undo brings back the ones that left.
    for (const stone of all()) if (marked.has(stone.dataset.set)) stone.setAttribute('aria-pressed', 'true');
    last = ready().at(-1) ?? null; [...list.children].forEach(grow);
    wake(); tally(); measure();
    const fresh = [...list.children];
    fresh.forEach((stop, index) => { stop.style.setProperty('--i', index); if (!calm()) wait(stop); });
    onArrive(fresh, arrive, wait);
  }

  // The app screen answers a choice first: new rows settle in, and what leaves today lifts over to its new day.
  const read = () => JSON.stringify([scope.dataset.mode, scope.dataset.minutes, scope.dataset.equipment]);
  const week = section.querySelector('.guided-w-week'), part = name => section.querySelector(`[data-walk-part=${name}]`), shapes = ['kept', 'trimmed', 'why'].map(part);
  const carryOver = (name, high) => { if (!calm()) part(name).animate([{transform: 'none', easing: 'ease-out'}, {transform: `translateY(${-high}px)`, easing: 'ease-in'}, {transform: 'none'}], {duration: 620}); };
  const where = ({mode, minutes}) => ({calm: mode === 'calm', short: mode !== 'calm' && minutes === 20});
  let shown = read(), was = where(session());
  function react(now) {
    const after = where(now), app = part('rows'), before = [...app.children].map(row => row.textContent);
    app.innerHTML = rows(now); week.style.setProperty('--today', now.minutes);
    for (const row of app.children) row.classList.toggle('is-new', !before.includes(row.textContent));
    if (after.calm !== was.calm) carryOver('strength', 20);
    if (after.short !== was.short) carryOver('carry', 30);
    was = after; day.textContent = dayLine(now);
  }
  // The shared script writes the full lists. Keep the lines this scene needs, whichever script ran first.
  function tell(now, changed) {
    const words = told(now);
    for (const shape of shapes) {
      const lines = words[shape.dataset.walkPart].map(line => `<li>${line}</li>`).join(''), before = shape.dataset.said;
      shape.querySelector('ul').innerHTML = lines; shape.dataset.said = lines;
      shape.classList.remove('is-popping');
      if (changed && before !== lines) requestAnimationFrame(() => shape.classList.add('is-popping'));
    }
    shapes[1].querySelector('h3').textContent = words.label;
  }
  let later = 0;
  new MutationObserver(() => {
    const next = read(), now = session(), changed = next !== shown;
    tell(now, changed);
    if (!changed) return;
    // The words change at once. The pictures follow one frame later, so a tap never waits for them.
    shown = next; cancelAnimationFrame(later);
    later = requestAnimationFrame(() => { react(session()); rebuild(); });
  }).observe(scope, {attributes: true, attributeFilter: ['data-mode', 'data-minutes', 'data-equipment']});
  tell(session());

  const minutes = section.querySelector('[data-view=minute-options]');
  keepFocus(minutes, 'data-set-minutes'); keepFocus(list, 'data-stone');
  for (const group of [minutes, section.querySelector('[data-set-equipment]').parentElement]) slideChoice(group, '[aria-pressed=true]');

  wake(); measure();
  new ResizeObserver(measure).observe(field);
  onArrive([part('app'), ...shapes, ...list.children, finish], arrive, wait);
  onCalmChange(() => section.querySelectorAll('.is-waiting').forEach(element => arrive(element)));
  follow(field, amount => { path.lastElementChild.style.strokeDashoffset = String(1 - (calm() ? 1 : amount)); }, {measure: (rect, height) => (height * .86 - rect.top) / (rect.height * (rect.height > height * 1.2 ? .96 : .82))});
}

if (typeof document !== 'undefined') { const section = document.getElementById('guided-walk'); if (section) start(section); }
