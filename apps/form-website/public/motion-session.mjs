// Your Session: things here have weight. Wheels turn under a finger, plates load onto a
// dumbbell, a logged set lifts it once, and one plate rolls to the last button.
import {calm, clamp, follow, onArrive, tween} from './motion.mjs';

const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const ROW = 44, NS = 'http://www.w3.org/2000/svg';
const settle = 'cubic-bezier(.25,1.35,.45,1)';

/* What sits on each side once the 2 kg handle is counted, largest plate first. */
export function platesFor(kilograms) {
  let left = Math.max(0, (kilograms - 2) / 2); const plates = [];
  for (const size of [5, 2, 1]) while (left >= size) { plates.push(size); left -= size; }
  return plates;
}
const shape = {5: [20, 92, '#e3a03a'], 2: [15, 66, '#15171a'], 1: [11, 46, '#8a5300']};

function dumbbell(svg, wheel) {
  const spin = wheel.querySelector('[data-unit=kg] [role=spinbutton]'), body = svg.querySelector('[data-bell-body]');
  const sides = $$('[data-bell-side]', svg);
  let shown = platesFor(Number(spin.getAttribute('aria-valuenow')));
  const draw = next => {
    for (const side of sides) {
      const way = side.dataset.bellSide === 'left' ? -1 : 1; let edge = way < 0 ? 102 : 258;
      side.replaceChildren(...next.map((size, index) => {
        const [width, height, fill] = shape[size], plate = document.createElementNS(NS, 'rect');
        Object.entries({x: way < 0 ? edge - width : edge, y: 56 - height / 2, width, height, rx: 7, fill}).forEach(([name, value]) => plate.setAttribute(name, value));
        edge += way * (width + 2);
        // Only a plate that was not there before slides on.
        if (shown[index] !== size && !calm()) plate.animate([{transform: `translateX(${way * 58}px)`, opacity: 0}, {transform: `translateX(${way * -2}px)`, opacity: 1, offset: .72}, {transform: 'none'}], {duration: 300, easing: 'ease-out'});
        return plate;
      }));
    }
    shown = next;
  };
  draw(shown);
  new MutationObserver(() => { const next = platesFor(Number(spin.getAttribute('aria-valuenow'))); if (next.join() !== shown.join()) draw(next); }).observe(spin, {attributes: true, attributeFilter: ['aria-valuenow']});
  // Logging a set is one repetition.
  wheel.querySelector('[data-wheel-add]').addEventListener('click', () => { if (!calm() && wheel.querySelector('[data-wheel-log]').childElementCount) body.animate([{transform: 'none'}, {transform: 'translateY(-11px)', offset: .38, easing: 'ease-in'}, {transform: 'translateY(1.5px)', offset: .8}, {transform: 'none'}], {duration: 620, easing: 'cubic-bezier(.3,.7,.3,1)'}); });
}

/* A wheel follows the finger row by row and settles on the nearest number. */
function turnable(column) {
  const window = column.querySelector('.k-wheel-window'), track = column.querySelector('[data-wheel-track]'), spin = column.querySelector('[role=spinbutton]');
  const up = column.querySelector('[data-wheel-up]'), down = column.querySelector('[data-wheel-down]');
  let offset = 0, last = 0, speed = 0, then = 0, stop = () => {};
  const place = () => { track.style.transform = offset ? `translateY(${offset.toFixed(1)}px)` : ''; };
  const shift = by => {
    offset += by;
    while (Math.abs(offset) > ROW / 2) {
      const before = spin.getAttribute('aria-valuenow'); (offset < 0 ? up : down).click();
      if (spin.getAttribute('aria-valuenow') === before) { offset = clamp(offset, -ROW / 2, ROW / 2); speed = 0; break; }
      offset += offset < 0 ? ROW : -ROW;
    }
    place();
  };
  window.addEventListener('pointerdown', event => { if (event.button) return; stop(); window.setPointerCapture(event.pointerId); window.classList.add('is-turning'); last = event.clientY; then = event.timeStamp; speed = 0; });
  window.addEventListener('pointermove', event => {
    if (!window.classList.contains('is-turning') || !window.hasPointerCapture(event.pointerId)) return;
    const by = event.clientY - last, elapsed = Math.max(1, event.timeStamp - then);
    speed = speed * .6 + by / elapsed * .4; last = event.clientY; then = event.timeStamp; shift(by);
  });
  const release = () => {
    if (!window.classList.contains('is-turning')) return;
    const rest = () => { const from = offset; stop = tween(180, amount => { offset = from * (1 - amount); place(); }, {done: () => window.classList.remove('is-turning')}); };
    if (calm() || Math.abs(speed) < .25) return rest();
    const push = clamp(speed, -2.2, 2.2) * 16; let previous = 0;
    stop = tween(620, amount => { shift((amount - previous) * push * 9); previous = amount; }, {done: rest});
  };
  window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release);
  window.classList.add('is-turnable');
}

/* On arrival each wheel rolls down to its number, as if someone had just let go. */
function rollIn(column, delay) {
  const track = column.querySelector('[data-wheel-track]'), value = Number(column.dataset.value), step = Number(column.dataset.step), min = Number(column.dataset.min), rows = 5;
  const ghost = track.cloneNode(false); ghost.removeAttribute('data-wheel-track');
  ghost.style.gridTemplateRows = `repeat(${rows + 5},${ROW}px)`; ghost.style.bottom = 'auto';
  for (let index = -2 - rows; index <= 2; index++) { const cell = document.createElement('li'), number = value + index * step; cell.textContent = number < min ? '' : String(number); if (!index) cell.setAttribute('aria-current', 'true'); ghost.append(cell); }
  track.after(ghost); track.style.visibility = 'hidden';
  const end = () => { ghost.remove(); track.style.visibility = ''; };
  const roll = ghost.animate([{transform: 'none'}, {transform: `translateY(${-rows * ROW - 7}px)`, offset: .82}, {transform: `translateY(${-rows * ROW}px)`}], {duration: 900, delay, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'both'});
  roll.onfinish = end; roll.oncancel = end;
  column.addEventListener('pointerdown', () => roll.cancel(), {once: true}); column.addEventListener('keydown', () => roll.cancel(), {once: true});
}

for (const wheel of $$('[data-wheel]')) {
  const columns = $$('[data-wheel-col]', wheel), bell = wheel.parentElement.querySelector('[data-bell]');
  columns.forEach(turnable); if (bell) dumbbell(bell, wheel);
  onArrive([wheel], (_, play) => { if (play) columns.forEach((column, index) => rollIn(column, index * 140)); });
  // The numbers you logged travel from the wheels to their line.
  wheel.querySelector('[data-wheel-add]').addEventListener('click', () => {
    const row = wheel.querySelector('[data-wheel-log]').lastElementChild?.querySelector('strong');
    if (!row || calm()) return;
    const from = columns[0].querySelector('.k-wheel-window').getBoundingClientRect(), to = row.getBoundingClientRect();
    row.animate([{transform: `translate(${from.left - to.left}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(1.7)`, opacity: .3}, {transform: 'none', opacity: 1}], {duration: 460, easing: settle});
  });
}

/* Step 02 answers when the plan below it changes. */
const scope = document.querySelector('.session-adapt'), second = document.querySelector('.session-steps li:nth-child(2)');
if (scope && second) new MutationObserver(() => { second.classList.toggle('is-live', scope.dataset.changed === 'true'); }).observe(scope, {attributes: true, attributeFilter: ['data-changed']});

onArrive($$('.session-adapt .k-timeline, [data-mini]'));

/* One plate rolls along the last rule, exactly as far as it turns. */
const closing = document.querySelector('[data-roll]');
if (closing) {
  const disc = closing.querySelector('.session-plate');
  follow(closing, p => { const run = (closing.offsetWidth - disc.offsetWidth) * p; disc.style.transform = `translateX(${run.toFixed(1)}px) rotate(${(run / (disc.offsetWidth / 2) * 180 / Math.PI).toFixed(1)}deg)`; }, {measure: (rect, height) => (height * 1.02 - rect.top) / (rect.height + 130), settle: 150});
}
