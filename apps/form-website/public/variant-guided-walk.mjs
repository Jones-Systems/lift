// "What stays, what moves", and the walk through the chosen session, stone by stone.
// The build uses the same markup, so the page without scripts shows the usual day complete.
import {buildSession} from './session-model.mjs';
import {calm, onCalmChange, clamp, mix, onArrive, follow, slideChoice, keepFocus} from './variant-guided-motion.mjs';

const tags = {shortened: 'Shorter', swapped: 'Swapped', added: 'Added', moved: 'Moved'};
const tree = '<svg class="guided-w-tree" viewBox="0 0 30 44" aria-hidden="true" focusable="false"><path d="M15 43V20"/><path d="M15 2C24 4 29 12 26 20 24 28 18 30 15 30S6 28 4 20C1 12 6 4 15 2Z"/></svg>';
// "3 sets of 8" is three stones, "3 lengths" is three, anything else is one. A part that moved has none.
const sets = ({detail, minutes}) => { const [, count = 1, kind] = /^(\d+) (set|length)s/.exec(detail) ?? []; return {count: minutes ? Number(count) : 0, kind}; };
export const stones = session => session.blocks.reduce((sum, block) => sum + sets(block).count, 0);

/** One plain sentence about how this day compares with the usual one. */
export function dayLine({mode, minutes, equipment}) {
  if (mode === 'calm') return 'Strength steps aside for mobility and breath.';
  const tools = {bodyweight: ', with no equipment', gym: ', at the gym'}[equipment] ?? '';
  if (minutes === 35) return tools ? `The same session${tools}.` : 'On the usual day, the whole session stays. <span class="guided-w-live">Change something and watch what moves.</span>';
  return `The same day, fifteen minutes ${minutes < 35 ? 'shorter' : 'longer'}${tools}.`;
}

/** What the scene says around the app screen. The screen already names every lift, so the words need not. */
const whole = line => line.replace(/\w+-[\w-]+/g, '<span>$&</span>');
export const told = ({kept, trimmed, why, equipment, mode, label}) => ({
  kept: kept.map(line => whole(line.replace(/^(All three main lifts):.*/, '$1'))), trimmed: trimmed.map(whole),
  why: mode === 'strength' && equipment !== 'dumbbells' ? [why[0], why.at(-1)] : why.slice(0, 2),
  label: label === 'Added' ? label : 'Changes'
});

const bell = '<svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 60C18 58 18 0 50 0S82 58 100 60Z"/></svg>';
/** Today's session as the app screen lists it. A part that moved to another day is not in it. */
export const rows = session => session.blocks.map((block, index) => block.minutes ? `<li data-tone="${index + 1}" style="--m:${block.minutes};--i:${index}">${bell}<span>${block.name}</span><b>${block.minutes} min</b></li>` : '').join('');

export const stops = session => session.blocks.map((block, index) => {
  const {count, kind} = sets(block), {name, minutes} = block;
  const list = Array.from({length: count}, (_, set) => `<button type="button" disabled aria-pressed="false" data-mark data-stone="${block.id}${set}" aria-label="${name}, ${kind ? `${kind} ${set + 1} of ${count}` : 'done'}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5.5 12.8 4.3 4.2 8.7-9.6"/></svg><span aria-hidden="true">${kind ? set + 1 : ''}</span></button>`).join('');
  const hill = count ? `<div class="guided-w-mound"><p><b aria-hidden="true"></b><span>${minutes} min</span></p><div class="guided-w-hill">${bell}</div>${tree.repeat(count)}</div>` : '';
  return `<li class="guided-w-stop" data-tone="${index + 1}" style="--m:${minutes};--k:0"><div class="guided-w-stop-text"><strong>${name.replace(/\S+-\S+/g, '<span>$&</span>')}</strong><p>${name.includes(block.role) ? '' : `<b>${block.role}</b> `}${block.detail}</p>${tags[block.change] ? `<em>${tags[block.change]}</em>` : ''}</div><div class="guided-w-spot">${hill}<div class="guided-w-stones">${list || '<i data-mark></i>'}</div></div></li>`;
}).join('');

const curve = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
const seat = ({x, y}, lift) => `translate(${x.toFixed(1)}px,${(y - lift).toFixed(1)}px)`;

function start(section) {
  const scope = section.closest('[data-session-scope]');
  const [field, list, ball, path, total, clear, finish, day] = ['field', 'stops', 'ball', 'path', 'total', 'clear', 'finish', 'day'].map(name => section.querySelector(`[data-walk-${name}]`));
  if (!scope || !list) return;
  const session = () => buildSession({...scope.dataset});
  const all = () => [...list.querySelectorAll('button')];
  const ready = () => all().filter(stone => stone.getAttribute('aria-pressed') === 'true');
  const over = () => all().every(stone => stone.getAttribute('aria-pressed') === 'true');

  // The trail runs through the middle of every stone, so it fits any day and any screen.
  let route = [], marks = [];
  function measure() {
    const edge = Math.min(field.offsetLeft, 52), points = [];
    for (const element of list.querySelectorAll('[data-mark]')) {
      const stop = element.closest('li');
      let x = element.offsetWidth / 2, y = element.offsetHeight / 2;
      for (let node = element; node && node !== field; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
      points.push({x, y, element, stop, way: Number(getComputedStyle(stop).getPropertyValue('--way'))});
    }
    const {way} = points.at(-1);
    finish.dataset.from = way > 0 ? 'right' : 'left';
    points.push({x: finish.offsetLeft + finish.offsetWidth / 2 + way * 28, y: finish.offsetTop + 4});
    let a = {x: -field.offsetLeft - 40, y: points[0].y + 34}, d = `M${a.x} ${a.y}`, s = 0;
    route = [{...a, s}]; marks = [];
    for (const b of points) {
      let ax = (a.x + b.x) / 2, bx = ax;
      if (a.stop && b.stop !== a.stop && b.y - a.y > 90) {
        // A new row: swing round the outside and come back the other way.
        const reach = Math.max(60, (b.y - a.y) * (b.stop ? .55 : 1.1));
        ax = a.way > 0 ? Math.min(Math.max(a.x, b.x) + reach, field.clientWidth + edge * 1.25) : Math.max(Math.min(a.x, b.x) - reach, -edge * 1.25);
        bx = b.stop ? ax : mix(ax, b.x, .55);
      }
      d += `C${ax} ${a.y} ${bx} ${b.y} ${b.x} ${b.y}`;
      for (let step = 1; step <= 18; step += 1) {
        const last = route.at(-1), x = curve(a.x, ax, bx, b.x, step / 18), y = curve(a.y, a.y, b.y, b.y, step / 18);
        route.push({x, y, s: s += Math.hypot(x - last.x, y - last.y)});
      }
      marks.push({s, element: b.element, lift: b.element?.matches('button') ? b.element.offsetHeight / 2 + 12 : 14});
      a = b;
    }
    for (const line of path.children) line.setAttribute('d', d);
    ball.hidden = false;
    rest(home());
  }
  const at = s => { const next = Math.max(1, route.findIndex(point => point.s >= s)), a = route[next - 1], b = route[next]; return {x: mix(a.x, b.x, (s - a.s) / (b.s - a.s || 1)), y: mix(a.y, b.y, (s - a.s) / (b.s - a.s || 1))}; };

  // One ball, and it is you: on the last stone touched, or waiting just before the first one.
  let last = null, here = null, moving = null;
  const home = () => over() ? marks.at(-1) : marks.find(mark => last && mark.element === last) ?? {s: marks[0].s - 62, lift: 14};
  function rest(mark) { moving?.cancel(); moving = null; here = mark; ball.style.transform = seat(at(mark.s), mark.lift); }
  function go(goals, landed) {
    const from = moving && new DOMMatrix(getComputedStyle(ball).transform), origin = at(here.s), frames = [], hops = [];
    for (const goal of goals) {
      const before = hops.at(-1) ?? here, back = goal.s < before.s, passed = marks.filter(({s}) => back ? s < before.s && s > goal.s : s > before.s && s < goal.s);
      if (back) passed.reverse();
      hops.push(...passed.length > 3 ? [passed[0], passed[passed.length >> 1], passed.at(-1)] : passed, goal);
    }
    let a = here;
    rest(goals.at(-1));
    if (calm()) return;
    hops.forEach((b, hop) => {
      const height = clamp(Math.abs(b.s - a.s) * .34, 16, 62);
      for (let u = 0; u <= 1; u += .125) {
        // Caught in mid-air by a quick second tap, it carries on from where it is.
        const spot = at(mix(a.s, b.s, u)), drift = from && !hop ? 1 - u : 0;
        if (drift) { spot.x += (from.e - origin.x) * drift; spot.y += (from.f - origin.y + a.lift) * drift; }
        frames.push({transform: seat(spot, mix(a.lift, b.lift, u) + height * 4 * u * (1 - u))});
      }
      a = b;
    });
    moving = ball.animate(frames, {duration: 250 + 130 * hops.length});
    moving.onfinish = () => {
      moving = null;
      ball.firstElementChild.animate([{transform: 'scale(1.25,.72)'}, {transform: 'scale(.92,1.1)'}, {transform: 'none'}], {duration: 260, easing: 'ease-out'});
      landed?.();
    };
  }

  // One ring and a few pebbles jump out, and are gone in half a second.
  function cheer(mark, amount) {
    if (calm()) return;
    const bits = document.createElement('span'), far = 30 + amount * 3.4;
    bits.className = 'guided-w-cheer'; bits.setAttribute('aria-hidden', 'true');
    bits.style.cssText = `transform:${seat(at(mark.s), 0)};--ring:${1.4 + amount / 10}`;
    bits.innerHTML = `<b></b>${Array.from({length: amount}, (_, index) => { const angle = Math.PI * (1.08 + .84 * (index + .5) / amount), reach = far * (.75 + index * 7 % 5 / 8); return `<i style="--x:${Math.cos(angle) * reach}px;--y:${Math.sin(angle) * reach}px"></i>`; }).join('')}`;
    field.append(bits);
    setTimeout(() => bits.remove(), 700);
  }

  const [count, note] = total.children, quiet = note.textContent;
  function tally() {
    const done = ready().length, whole = over();
    field.dataset.over = String(whole); clear.setAttribute('aria-disabled', String(!done));
    count.textContent = whole ? `All ${done} done.` : `${done} of ${all().length} done.`;
    note.textContent = whole ? 'This was only an example, so nothing was saved.' : done ? 'Tap a stone again to take it back.' : quiet;
  }
  /** One step up for every set: the hill, its count and a tree. Returns whether the part is finished. */
  function grow(stop) {
    const sum = stop.querySelectorAll('button').length, done = stop.querySelectorAll('[aria-pressed=true]').length;
    if (!sum) return false;
    stop.style.setProperty('--k', String(done / sum));
    stop.querySelectorAll('.guided-w-tree').forEach((plant, index) => plant.classList.toggle('is-up', index < done));
    stop.querySelector('b').textContent = !done ? '' : done < sum ? `${done} of ${sum}` : sum > 1 ? `All ${sum}` : 'Done';
    return done === sum;
  }
  clear.addEventListener('click', () => {
    if (!ready().length) return;
    for (const stone of ready()) stone.setAttribute('aria-pressed', 'false');
    [...list.children].forEach(grow);
    last = null; tally(); go([home()]);
  });
  list.addEventListener('click', event => {
    const stone = event.target.closest('button');
    if (!stone) return;
    const on = stone.getAttribute('aria-pressed') !== 'true';
    stone.setAttribute('aria-pressed', String(on));
    const whole = grow(stone.closest('li'));
    tally();
    last = on ? stone : ready().at(-1);
    if (!on) return go([home()]);
    const mark = marks.find(({element}) => element === stone);
    cheer(mark, whole ? 9 : 5);
    if (over()) go([mark, home()], () => cheer(marks.at(-1), 16)); else go([mark]);
  });

  // A stop lies flat until it is reached. Then its hill swells and its stones pop up.
  const wait = element => element.classList.add('is-waiting'), arrive = (element, play) => {
    element.classList.remove('is-waiting');
    // The first time round, the ball gives one little hop: this is where you start.
    if (play && element === list.firstElementChild && !last) ball.firstElementChild.animate([{transform: 'scale(1.2,.75)'}, {transform: 'translateY(-34px) scale(.94,1.08)', easing: 'ease-in'}, {transform: 'scale(1.22,.76)', offset: .72}, {transform: 'none'}], {duration: 620, delay: 380, easing: 'ease-out'});
  };
  const wake = () => all().forEach(stone => { stone.disabled = false; });
  function rebuild() {
    last = null; list.innerHTML = stops(session());
    wake(); tally(); measure();
    const fresh = [...list.children];
    fresh.forEach((stop, index) => { stop.style.setProperty('--i', index); if (!calm()) wait(stop); });
    onArrive(fresh, arrive, wait);
  }

  // The app screen answers a choice first: rows pop up, and what leaves today hops to its new day.
  const read = () => JSON.stringify([scope.dataset.mode, scope.dataset.minutes, scope.dataset.equipment]);
  const part = name => section.querySelector(`[data-walk-part=${name}]`), shapes = ['kept', 'trimmed', 'why'].map(part);
  const hop = (name, high) => { if (!calm()) part(name).animate([{transform: 'none', easing: 'ease-out'}, {transform: `translateY(${-high}px) scale(.94,1.08)`, easing: 'ease-in'}, {transform: 'scale(1.1,.86)', offset: .8}, {transform: 'none'}], {duration: 560}); };
  const where = ({mode, minutes}) => ({calm: mode === 'calm', short: mode !== 'calm' && minutes === 20});
  let shown = read(), was = where(session());
  function react(now) {
    const after = where(now), app = part('rows'), before = [...app.children].map(row => row.textContent);
    app.innerHTML = rows(now);
    for (const row of app.children) row.classList.toggle('is-new', !before.includes(row.textContent));
    if (after.calm !== was.calm) hop('strength', 30);
    if (after.short !== was.short) hop('carry', 46);
    was = after; day.innerHTML = dayLine(now);
  }
  // The shared script writes the full lists. Keep the lines this scene needs, whichever script ran first.
  function tell(now, changed) {
    const words = told(now);
    for (const shape of shapes) {
      const lines = words[shape.dataset.walkPart].map(line => `<li>${line}</li>`).join(''), before = shape.dataset.said;
      shape.querySelector('ul').innerHTML = lines; shape.dataset.said = lines;
      shape.classList.remove('is-popping');
      if (changed && before !== lines) { void shape.offsetWidth; shape.classList.add('is-popping'); }
    }
    shapes[1].querySelector('h3').textContent = words.label;
  }
  new MutationObserver(() => {
    const next = read(), now = session(), changed = next !== shown;
    tell(now, changed);
    if (changed) { shown = next; react(now); rebuild(); }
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
