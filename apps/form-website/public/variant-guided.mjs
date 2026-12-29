// Behaviour for the Guided home page. The shared example session (variation-interactions.mjs) owns the state and its
// undo history; this file shows each change where it happens. The page is complete and readable without it.
import {buildSession, normalize, sameState} from './session-model.mjs';
import {breathing, changeLine, detailOf, equipmentAnswer, lightFor, modeAnswer, nameOf, partInner, partWeight, patternName, placeOf, rail, reasonLine, setButtons, setsOf, timeOptions, walkParts, week} from './variant-guided-view.mjs';

const page = document.querySelector('.guided-page');
const $ = (selector, from = page) => from.querySelector(selector);
const $$ = (selector, from = page) => [...from.querySelectorAll(selector)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const read = () => normalize({mode: page.dataset.mode, minutes: page.dataset.minutes, equipment: page.dataset.equipment});
const setText = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };

/** Counts a number to its new value. The final value is set at once when motion is reduced. */
const counting = new WeakMap();
function count(node, to) {
  const from = Number(node.textContent) || 0;
  cancelAnimationFrame(counting.get(node));
  if (still.matches || from === to || document.hidden) { node.textContent = String(to); return; }
  const start = performance.now();
  const tick = now => {
    const t = Math.min(1, Math.max(0, (now - start) / 520));
    node.textContent = String(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
    if (t < 1) counting.set(node, requestAnimationFrame(tick));
  };
  counting.set(node, requestAnimationFrame(tick));
}

/* ---------- The three questions ---------- */
const questions = $('[data-questions]');
const order = ['mode', 'minutes', 'equipment'];
const applies = (id, state) => id !== 'equipment' || state.mode === 'strength';
function ask(id, focus = false) {
  for (const item of $$('.g-q', questions)) {
    const open = item.dataset.q === id;
    item.toggleAttribute('data-open', open);
    $('.g-q-head', item).setAttribute('aria-expanded', String(open));
    $('.g-q-body', item).inert = !open;
    if (open && focus) $('[aria-pressed="true"]', item)?.focus({preventScroll: true});
  }
  questions.toggleAttribute('data-done', !id);
}
questions.addEventListener('click', event => {
  const head = event.target.closest('[data-ask]');
  if (!head) return;
  const id = head.dataset.ask, open = head.getAttribute('aria-expanded') === 'true';
  if (!applies(id, read())) return;
  ask(open ? null : id);
});

/* ---------- The session, drawn by time ---------- */
const column = $('[data-column]');
function drawColumn(session) {
  const wanted = new Map(session.blocks.map(block => [block.id, block]));
  const nodes = new Map($$('li:not([data-leaving])', column).map(node => [node.dataset.part, node]));
  for (const [id, node] of nodes) if (!wanted.has(id)) {
    node.dataset.leaving = ''; node.setAttribute('aria-hidden', 'true');
    if (still.matches) node.remove(); else setTimeout(() => node.remove(), 520);
  }
  let after = null;
  for (const block of session.blocks) {
    let node = nodes.get(block.id);
    if (!node) {
      node = document.createElement('li');
      node.dataset.part = block.id; node.dataset.entering = '';
      if (after) after.after(node); else column.prepend(node);
    }
    const inner = partInner(block);
    const changed = node.innerHTML !== inner;
    node.dataset.weight = partWeight(block); node.dataset.change = block.change;
    if (changed) {
      node.innerHTML = inner;
      if (!('entering' in node.dataset)) { node.classList.remove('is-new'); void node.offsetWidth; node.classList.add('is-new'); }
    }
    if ('entering' in node.dataset) { void node.offsetHeight; delete node.dataset.entering; }
    node.style.setProperty('--m', String(block.minutes));
    after = node;
  }
}

/* ---------- One part at a time ---------- */
const walk = $('[data-walk]');
let at = 0, done = {}, marks = [], finished = false, breath = null;
const part = (name) => $(`[data-${name}]`, walk);
const minutesDone = list => Math.round(list.reduce((sum, block) => sum + block.minutes * Math.min(1, (done[block.id] ?? 0) / setsOf(block).count), 0));

function drawWalk({moved = false} = {}) {
  const session = buildSession(read()), list = walkParts(session);
  at = Math.min(at, list.length - 1);
  const block = list[at], {count: total, timed} = setsOf(block), marked = Math.min(total, done[block.id] ?? 0);
  const railNode = part('rail'), buttons = $$('[data-go]', railNode);
  if (buttons.length === list.length && buttons.every((button, index) => button.dataset.part === list[index].id)) {
    // Kept in place, so the line fills where the tap was and keyboard focus stays put.
    const next = document.createElement('ol'); next.innerHTML = rail(session, finished ? -1 : at, done);
    [...next.children].forEach((item, index) => {
      const fresh = $('button', item), old = buttons[index];
      old.parentElement.style.cssText = item.style.cssText;
      old.setAttribute('aria-label', fresh.getAttribute('aria-label'));
      if (fresh.hasAttribute('aria-current')) old.setAttribute('aria-current', 'step'); else old.removeAttribute('aria-current');
      $('.g-rail-fill', old).style.cssText = $('.g-rail-fill', fresh).style.cssText;
      setText($('.g-rail-name', old), $('.g-rail-name', fresh).textContent);
    });
  } else railNode.innerHTML = rail(session, finished ? -1 : at, done);
  setText(part('walk-total'), String(session.minutes));
  count(part('walk-minutes'), minutesDone(list));
  part('stage').toggleAttribute('data-finished', finished);
  const words = part('stage-words');
  if (moved && !still.matches) { words.classList.remove('is-moved'); void words.offsetWidth; words.classList.add('is-moved'); }
  const setNodes = part('sets'), next = part('walk-next'), back = part('walk-back');
  part('walk-undo').setAttribute('aria-disabled', String(!marks.length));
  if (finished) {
    const sum = list.reduce((all, item) => all + Math.min(setsOf(item).count, done[item.id] ?? 0), 0);
    setText(part('stage-role'), `${session.title}, ${session.minutes} minutes`);
    setText(part('stage-name'), 'That is the whole session');
    setText(part('stage-detail'), sum ? `You marked ${minutesDone(list)} of ${session.minutes} minutes. This example clears when the page reloads.` : 'You looked through every part. Go back whenever you like and mark what you would do.');
    setNodes.replaceChildren(); part('breath-box').hidden = true; stopBreath();
    next.textContent = 'Start again'; back.disabled = false;
    return;
  }
  setText(part('stage-role'), placeOf(block, at, list.length));
  setText(part('stage-name'), nameOf(block));
  setText(part('stage-detail'), detailOf(block));
  const key = `${block.id}-${total}-${block.detail}`;
  if (setNodes.dataset.key !== key) { setNodes.dataset.key = key; setNodes.innerHTML = setButtons(block, marked); }
  else {
    const fresh = document.createElement('div'); fresh.innerHTML = setButtons(block, marked);
    [...setNodes.children].forEach((button, index) => { button.setAttribute('aria-pressed', fresh.children[index].getAttribute('aria-pressed')); setText($('.g-set-each', button), $('.g-set-each', fresh.children[index]).textContent); });
  }
  if (part('breath-box').hidden !== !breathing(block)) { part('breath-box').hidden = !breathing(block); }
  if (!breathing(block)) stopBreath();
  back.disabled = at === 0;
  next.innerHTML = at === list.length - 1 ? 'Finish' : '<span>Next:</span> <span></span>';
  if (at < list.length - 1) next.lastElementChild.textContent = nameOf(list[at + 1]);
  next.toggleAttribute('data-ready', marked === total);
}
function say(text) { setText(part('walk-say'), text); }
function go(index, focus = false) {
  finished = false; at = index; stopBreath(); say('Tap when you have done it.'); delete part('sets').dataset.key;
  drawWalk({moved: true});
  if (focus) part('stage-name').focus({preventScroll: true});
}
walk.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control) return;
  const list = walkParts(buildSession(read())), block = list[at];
  if (control.dataset.go) return go(Number(control.dataset.go));
  if (control.dataset.set) {
    const {count: total, timed, each} = setsOf(block), before = Math.min(total, done[block.id] ?? 0), tapped = Number(control.dataset.set);
    const after = tapped === before ? tapped - 1 : tapped;
    marks.push({id: block.id, before}); done[block.id] = after;
    drawWalk();
    const unit = /length/.test(each) ? 'length' : 'set';
    if (after < before) say(timed ? `${nameOf(block)} is open again.` : `Set back to ${after} of ${total}.`);
    else say(after === total ? `${nameOf(block)} is done.` : `${after} ${unit}${after === 1 ? '' : 's'} done, ${total - after} to go. Rest as long as you need.`);
    return;
  }
  if (control.matches('[data-walk-undo]')) {
    const last = marks.pop();
    if (!last) return say('Nothing to undo yet.');
    done[last.id] = last.before;
    const index = list.findIndex(item => item.id === last.id);
    if (index >= 0 && (index !== at || finished)) go(index); else drawWalk();
    return say('Undone.');
  }
  if (control.matches('[data-walk-back]')) return finished ? go(list.length - 1) : go(Math.max(0, at - 1));
  if (control.matches('[data-walk-next]')) {
    if (finished) { done = {}; marks = []; return go(0, true); }
    if (at < list.length - 1) return go(at + 1);
    finished = true; say(''); drawWalk({moved: true}); return;
  }
  if (control.matches('[data-breathe]')) return breath ? stopBreath('Paused. Begin again whenever you like.') : startBreath();
});

/* Five slow breaths. The light over the section rises for four seconds and falls for six. */
function startBreath() {
  let round = 0;
  const button = part('breathe');
  button.textContent = 'Stop'; button.setAttribute('aria-pressed', 'true');
  const step = () => {
    round += 1;
    if (round > 5) return stopBreath('Five breaths. Notice how you feel.');
    walk.dataset.breath = 'in'; setText(part('breath-say'), `Breathe in. ${round} of 5`);
    breath = setTimeout(() => { walk.dataset.breath = 'out'; setText(part('breath-say'), `Breathe out. ${round} of 5`); breath = setTimeout(step, 6000); }, 4000);
  };
  step();
}
function stopBreath(message = 'Five slow breaths. The light rises as you breathe in.') {
  clearTimeout(breath); breath = null; delete walk.dataset.breath;
  part('breathe').textContent = 'Breathe with the light'; part('breathe').setAttribute('aria-pressed', 'false');
  setText(part('breath-say'), message);
}

/* ---------- The week ---------- */
const chart = $('[data-week]');
let chosenDay = 'wed';
function drawWeek(state) {
  const list = week(state);
  for (const day of list) {
    let node = $(`[data-day-id="${day.id}"]`, chart);
    if ((node.tagName === 'BUTTON') !== day.minutes > 0) {
      const fresh = document.createElement(day.minutes ? 'button' : 'div');
      if (day.minutes) fresh.type = 'button';
      fresh.className = 'g-dayb'; fresh.dataset.dayId = day.id; fresh.append(...node.childNodes);
      fresh.style.setProperty('--m', '0'); node.replaceWith(fresh); node = fresh; void node.offsetHeight;
    }
    node.style.setProperty('--m', String(day.minutes));
    const number = $('.g-day-num', node);
    if (day.minutes) { count(number, day.minutes); node.setAttribute('aria-label', `${day.name}, ${day.minutes} minutes`); }
    else { cancelAnimationFrame(counting.get(number)); number.textContent = ''; }
  }
  if (!list.find(day => day.id === chosenDay)?.minutes) chosenDay = 'wed';
  chooseDay(list);
}
function chooseDay(list = week(read())) {
  const day = list.find(item => item.id === chosenDay), box = $('[data-day-text]');
  for (const button of $$('button[data-day-id]', chart)) button.setAttribute('aria-pressed', String(button.dataset.dayId === chosenDay));
  const strong = document.createElement('strong');
  strong.textContent = `${day.name}${day.today ? ', today' : ''}: ${day.title.charAt(0).toLowerCase()}${day.title.slice(1)}.`;
  box.replaceChildren(strong, ` ${day.text}`);
}
chart.addEventListener('click', event => { const day = event.target.closest('button[data-day-id]'); if (day) { chosenDay = day.dataset.dayId; chooseDay(); } });

/* ---------- The same movement in three places ---------- */
$('[data-patterns]').addEventListener('click', event => {
  const tab = event.target.closest('[data-pattern]');
  if (!tab) return;
  for (const button of $$('[data-pattern]')) button.setAttribute('aria-pressed', String(button === tab));
  $$('[data-version]').forEach((name, index) => {
    name.textContent = patternName(tab.dataset.pattern, name.dataset.version);
    if (!still.matches) name.animate([{transform: 'translateX(18px)', opacity: .35}, {transform: 'none', opacity: 1}], {duration: 380, delay: index * 50, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards'});
  });
});

/* ---------- Everything follows the example session ---------- */
let shown = read();
function draw(state) {
  const session = buildSession(state);
  page.dataset.light = lightFor(state); document.documentElement.dataset.light = lightFor(state);
  const total = $('[data-total]'); count(total, session.minutes);
  for (const line of $$('[data-change-line]')) setText(line, changeLine(state));
  setText($('[data-reason]'), reasonLine(state));
  timeOptions(state).forEach((minutes, index) => { const button = $$('.g-options-minutes [data-set-minutes]')[index]; button.dataset.setMinutes = String(minutes); button.setAttribute('aria-pressed', String(minutes === state.minutes)); setText($('strong', button), String(minutes)); });
  setText($('[data-answer="mode"]'), modeAnswer[state.mode]);
  setText($('[data-answer="minutes"]'), `${state.minutes} minutes`);
  setText($('[data-answer="equipment"]'), state.mode === 'calm' ? 'Nothing needed' : equipmentAnswer[state.equipment]);
  $('[data-ask="equipment"]').setAttribute('aria-disabled', String(state.mode === 'calm'));
  drawColumn(session);
  finished = false; delete part('sets').dataset.key; drawWalk();
  drawWeek(state);
}
new MutationObserver(() => {
  const state = read();
  if (sameState(state, shown)) return;
  if (state.mode !== shown.mode) { at = 0; done = {}; marks = []; say('Tap when you have done it.'); }
  else marks = marks.filter(mark => walkParts(buildSession(state)).some(block => block.id === mark.id));
  shown = state; draw(state);
}).observe(page, {attributes: true, attributeFilter: ['data-mode', 'data-minutes', 'data-equipment']});

for (const button of $$('[data-day-state]')) button.dataset.preset = button.dataset.dayState;
// Runs after the shared example has taken the answer, so the next question already knows it.
document.addEventListener('click', event => {
  const answer = event.target.closest('.g-options button');
  if (answer) {
    const id = answer.closest('.g-q').dataset.q, state = read();
    const next = order.slice(order.indexOf(id) + 1).find(item => applies(item, state));
    ask(next ?? null, event.detail === 0 && Boolean(next));
    if (!next && event.detail === 0) $('.g-sheet .g-main').focus({preventScroll: true});
  }
  const shortcut = event.target.closest('.g-shortcuts button');
  if (shortcut) ask(shortcut.matches('[data-reset]') ? 'mode' : null, shortcut.matches('[data-reset]'));
});
/* ---------- Arrivals, once each ---------- */
if (!still.matches && 'IntersectionObserver' in window) {
  const arriving = [chart, ...$$('.g-version, .g-article, .g-side')].filter(node => node.getBoundingClientRect().top > innerHeight);
  const watcher = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) if (isIntersecting) {
      watcher.unobserve(target); delete target.dataset.wait;
      if (target === chart) for (const number of $$('.g-day-num', chart)) if (number.textContent) { const to = Number(number.textContent); number.textContent = '0'; count(number, to); }
    }
  }, {rootMargin: '0px 0px -12% 0px'});
  for (const node of arriving) { node.dataset.wait = ''; watcher.observe(node); }
}

document.documentElement.classList.add('g-live');
ask('mode');
draw(shown);
