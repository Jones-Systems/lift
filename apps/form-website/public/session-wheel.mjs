// Touch for the set wheel and the choice pills on this design: a wheel turns under a finger,
// coasts and settles on a number, and the selected choice slides instead of blinking across.
const ROW = 44;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function tween(duration, step, done) {
  let frame = 0, start = null;
  const tick = now => {
    start ??= now;
    const raw = clamp((now - start) / duration, 0, 1);
    step(1 - (1 - raw) ** 3);
    if (raw < 1) frame = requestAnimationFrame(tick); else done?.();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

function turnable(column) {
  const face = column.querySelector('.k-wheel-window'), track = column.querySelector('[data-wheel-track]');
  const up = column.querySelector('[data-wheel-up]'), down = column.querySelector('[data-wheel-down]');
  let offset = 0, last = 0, speed = 0, then = 0, stop = () => {};
  const place = () => { track.style.transform = offset ? `translateY(${offset.toFixed(1)}px)` : ''; };
  const shift = by => {
    offset += by;
    while (Math.abs(offset) > ROW / 2) {
      const before = face.getAttribute('aria-valuenow');
      (offset < 0 ? up : down).click();
      if (face.getAttribute('aria-valuenow') === before) { offset = clamp(offset, -ROW / 2, ROW / 2); speed = 0; break; }
      offset += offset < 0 ? ROW : -ROW;
    }
    place();
  };
  face.addEventListener('pointerdown', event => {
    if (event.button) return;
    stop(); face.setPointerCapture(event.pointerId); face.classList.add('is-turning');
    last = event.clientY; then = event.timeStamp; speed = 0;
  });
  face.addEventListener('pointermove', event => {
    if (!face.hasPointerCapture(event.pointerId)) return;
    const by = event.clientY - last, elapsed = Math.max(1, event.timeStamp - then);
    speed = speed * .6 + by / elapsed * .4; last = event.clientY; then = event.timeStamp; shift(by);
  });
  const release = () => {
    if (!face.classList.contains('is-turning')) return;
    const finish = () => face.classList.remove('is-turning');
    if (calm.matches) { offset = 0; place(); return finish(); }
    const rest = () => { const from = offset; stop = tween(180, amount => { offset = from * (1 - amount); place(); }, finish); };
    if (Math.abs(speed) < .25) return rest();
    const push = clamp(speed, -2.2, 2.2) * 144; let previous = 0;
    stop = tween(620, amount => { shift((amount - previous) * push); previous = amount; }, rest);
  };
  face.addEventListener('pointerup', release);
  face.addEventListener('pointercancel', release);
  // Only a focused wheel takes the scroll, so the page keeps moving under a passing pointer.
  column.addEventListener('wheel', event => { if (document.activeElement !== face) event.stopPropagation(); }, {capture: true, passive: true});
}

/** On arrival each wheel rolls down to its number, as if someone had just let go. */
function rollIn(column, delay) {
  const track = column.querySelector('[data-wheel-track]'), rows = 5;
  const value = Number(column.dataset.value), step = Number(column.dataset.step), min = Number(column.dataset.min);
  const ghost = track.cloneNode(false);
  ghost.removeAttribute('data-wheel-track');
  Object.assign(ghost.style, {gridTemplateRows: `repeat(${rows + 5},${ROW}px)`, bottom: 'auto'});
  for (let index = -2 - rows; index <= 2; index++) {
    const cell = document.createElement('li'), number = value + index * step;
    cell.textContent = number < min ? '' : String(number);
    if (!index) cell.setAttribute('aria-current', 'true');
    ghost.append(cell);
  }
  track.after(ghost); track.style.visibility = 'hidden';
  const end = () => { ghost.remove(); track.style.visibility = ''; };
  const roll = ghost.animate([
    {transform: 'none'},
    {transform: `translateY(${-rows * ROW - 7}px)`, offset: .82},
    {transform: `translateY(${-rows * ROW}px)`}
  ], {duration: 900, delay, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'both'});
  roll.onfinish = end; roll.oncancel = end;
  for (const type of ['pointerdown', 'keydown']) column.addEventListener(type, () => roll.cancel(), {once: true, capture: true});
}

export function mountWheel(root) {
  const columns = [...root.querySelectorAll('[data-wheel-col]')];
  columns.forEach(turnable);
  return {roll() { if (!calm.matches) columns.forEach((column, index) => rollIn(column, index * 140)); }};
}

/** The dark mark slides from the old choice to the new one. The choice itself changes at once. */
export function slideChoice(group) {
  const place = () => {
    const on = group.querySelector('[aria-pressed=true],[aria-selected=true]');
    return on?.offsetWidth ? {on, key: on.textContent, left: on.offsetLeft, top: on.offsetTop, width: on.offsetWidth, height: on.offsetHeight} : null;
  };
  let last = place(), mark = null;
  new MutationObserver(records => {
    if (records.every(record => [...record.addedNodes, ...record.removedNodes].some(node => node.className === 'slide-mark'))) return;
    const next = place(), from = last;
    last = next ?? last;
    if (!next || !from || next.key === from.key || calm.matches) return;
    mark?.remove();
    const piece = mark = document.createElement('span');
    piece.className = 'slide-mark'; piece.setAttribute('aria-hidden', 'true');
    Object.assign(piece.style, {left: `${next.left}px`, top: `${next.top}px`, width: `${next.width}px`, height: `${next.height}px`, borderRadius: getComputedStyle(next.on).borderRadius});
    group.append(piece);
    const travel = piece.animate([{transform: `translate(${from.left - next.left}px,${from.top - next.top}px) scaleX(${from.width / next.width})`}, {transform: 'none'}], {duration: 300, easing: 'cubic-bezier(.3,1.25,.5,1)'});
    travel.onfinish = () => piece.remove();
  }).observe(group, {subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected']});
}

/** The shared example rebuilds the minutes buttons on every change; put keyboard focus back on the same choice. */
export function keepFocus(group) {
  group.addEventListener('click', event => {
    const chosen = event.target.closest('[data-set-minutes]')?.dataset.setMinutes;
    if (chosen) setTimeout(() => {
      if (!group.contains(document.activeElement)) group.querySelector(`[data-set-minutes="${chosen}"]`)?.focus({preventScroll: true});
    });
  }, {capture: true});
}
