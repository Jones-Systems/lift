// Browser behaviour for the website previews: a shared fictional session per scope, an
// undoable adaptation ledger, written quick replies, a breathing pacer and a set wheel.
// Nothing is stored or sent. Reloading the page clears every interaction.
import {BASE, MINUTES, normalize, sameState, buildSession, createSessionStore, quickReplies, applyReply, barSegments, views} from './session-model.mjs';

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const describe = state => state.mode === 'calm' ? `${state.minutes} minutes of mobility and breath` : `${state.minutes} minutes of strength, ${{gym: 'gym', dumbbells: 'dumbbells', bodyweight: 'no equipment'}[state.equipment]}`;

function sessionScope(scope) {
  const store = createSessionStore({mode: scope.dataset.mode ?? BASE.mode, minutes: scope.dataset.minutes ?? BASE.minutes, equipment: scope.dataset.equipment ?? BASE.equipment});
  let lastWhy = null;
  const all = selector => [...scope.querySelectorAll(selector)];
  const say = message => all('[data-status]').forEach(el => { el.textContent = message; });
  const log = scope.querySelector('[data-transcript-log]');

  // With motion allowed, Form's reply follows a short typing pause; a new tap settles it at once.
  let typing = null;
  function settleTyping() {
    if (!typing) return;
    const {node, text, timer} = typing;
    typing = null; clearTimeout(timer); node.remove(); place('coach', text);
  }
  function bubble(role, text) {
    if (!log) return;
    settleTyping();
    if (role !== 'coach' || reducedMotion()) return place(role, text);
    const node = document.createElement('li');
    node.className = 'bubble bubble-coach bubble-typing';
    node.setAttribute('aria-hidden', 'true');
    const dots = document.createElement('p');
    dots.append(...[0, 1, 2].map(() => document.createElement('i')));
    node.append(dots); log.append(node); log.scrollTop = log.scrollHeight;
    typing = {node, text, timer: setTimeout(settleTyping, 700)};
  }
  function place(role, text) {
    const item = document.createElement('li');
    item.className = `bubble bubble-${role}`;
    const who = document.createElement('span');
    who.className = 'bubble-who';
    who.textContent = role === 'coach' ? 'Form' : 'You';
    const body = document.createElement('p');
    body.textContent = text;
    item.append(who, body);
    log.append(item);
    log.scrollTop = log.scrollHeight;
  }

  function render() {
    const state = store.state, session = buildSession(state);
    scope.dataset.mode = state.mode; scope.dataset.minutes = String(state.minutes); scope.dataset.equipment = state.equipment;
    scope.dataset.changed = String(session.changed); scope.dataset.label = session.label.toLowerCase();
    const text = {total: String(session.minutes), title: session.title, day: session.day, 'trimmed-label': session.label, summary: describe(state)};
    for (const el of all('[data-view]')) {
      const view = el.dataset.view;
      if (view in text) el.textContent = text[view];
      else if (view === 'blocks') el.innerHTML = views.blocks(session);
      else if (view === 'kept' || view === 'trimmed' || view === 'why') el.innerHTML = views.list(session[view]);
      else if (view === 'minute-options') {
        // Rebuilt only when the choices themselves change, so a pressed button keeps its focus.
        const options = MINUTES[state.mode];
        if (el.children.length !== options.length || options.some((minutes, index) => Number(el.children[index].dataset.setMinutes) !== minutes)) el.innerHTML = views.minuteOptions(state);
      }
      else if (view === 'replies') el.innerHTML = views.replies(quickReplies(state, {canUndo: store.canUndo}));
      else if (view === 'bar') {
        const segments = barSegments(session), nodes = [...el.children];
        if (nodes.length !== segments.length || nodes.some((node, index) => node.dataset.id !== segments[index].id)) el.innerHTML = views.bar(session);
        else segments.forEach((segment, index) => { nodes[index].style.flexGrow = String(segment.minutes); nodes[index].dataset.change = segment.change; if (segment.label) nodes[index].title = segment.label; else nodes[index].removeAttribute('title'); });
      }
    }
    for (const el of all('[data-set-minutes]')) el.setAttribute('aria-pressed', String(Number(el.dataset.setMinutes) === state.minutes && (!el.dataset.setMode || el.dataset.setMode === state.mode)));
    for (const el of all('[data-set-equipment]')) { el.setAttribute('aria-pressed', String(el.dataset.setEquipment === state.equipment)); el.setAttribute('aria-disabled', String(state.mode === 'calm')); }
    for (const el of all('[data-set-mode]:not([data-set-minutes])')) el.setAttribute('aria-pressed', String(el.dataset.setMode === state.mode));
    for (const el of all('[data-preset]')) el.setAttribute('aria-pressed', String(sameState(normalize(JSON.parse(el.dataset.preset)), state)));
    for (const el of all('[data-undo]')) el.setAttribute('aria-disabled', String(!store.canUndo));
    for (const el of all('[data-shortcut]')) el.hidden = state.minutes === Number(el.dataset.shortcut) && state.mode === 'strength';
  }

  function move(next, message, why) {
    if (!store.move(next)) return false;
    lastWhy = why ?? buildSession(store.state).why[0];
    scope.dataset.live = 'true'; render(); say(message ?? `Example updated: ${describe(store.state)}. Nothing was saved.`);
    return true;
  }

  function undo() {
    if (!store.undo()) { say('Nothing to undo yet. Change the time or equipment first.'); return false; }
    lastWhy = null; scope.dataset.live = 'true'; render();
    say(`Undone. Back to ${describe(store.state)}.`);
    return true;
  }

  function reply(id, label) {
    bubble('you', label);
    if (id === 'undo') { bubble('coach', undo() ? `Done. Back to ${describe(store.state)}.` : 'There is nothing to undo yet.'); return; }
    if (id === 'why') { bubble('coach', lastWhy ?? buildSession(store.state).why[0]); render(); return; }
    const result = applyReply(id, store.state);
    if (move(result.state, undefined, result.session.why[0])) bubble('coach', result.coach);
  }

  scope.addEventListener('click', event => {
    const control = event.target.closest('[data-set-minutes],[data-set-equipment],[data-set-mode],[data-preset],[data-reply],[data-undo],[data-reset],[data-shortcut]');
    if (!control || !scope.contains(control)) return;
    if (control.matches('[data-reply]')) return reply(control.dataset.reply, control.textContent.trim());
    if (control.matches('[data-undo]')) return void undo();
    if (control.matches('[data-reset]')) { store.reset(); lastWhy = null; render(); if (typing) { clearTimeout(typing.timer); typing = null; } if (log) log.replaceChildren(...[...log.children].slice(0, 1)); return say('Example reset. Nothing was saved.'); }
    if (control.dataset.preset) return void move(JSON.parse(control.dataset.preset));
    if (control.getAttribute('aria-disabled') === 'true') return say('Equipment does not change a mobility session. Nothing here needs any.');
    const state = store.state, next = {...state};
    if (control.dataset.setMode) next.mode = control.dataset.setMode;
    if (control.dataset.setMinutes) next.minutes = Number(control.dataset.setMinutes);
    else if (control.dataset.setMode && control.dataset.setMode !== state.mode) next.minutes = control.dataset.setMode === 'calm' ? (state.minutes === 50 ? 30 : 20) : (state.minutes === 30 ? 50 : state.minutes === 10 ? 20 : 35);
    if (control.dataset.shortcut) next.minutes = Number(control.dataset.shortcut);
    if (control.dataset.setEquipment) next.equipment = control.dataset.setEquipment;
    move(next);
  });
  render();
}

function breathPacer(root) {
  const toggle = root.querySelector('[data-breath-toggle]'), phase = root.querySelector('[data-breath-phase]'), count = root.querySelector('[data-breath-count]');
  if (!toggle || !phase) return;
  const inhale = 4000, exhale = 6000, total = 5;
  let timer = null, breath = 0;
  const stop = message => { clearTimeout(timer); timer = null; root.dataset.phase = 'rest'; if (breath > total) root.dataset.count = String(total); toggle.textContent = 'Begin five slow breaths'; toggle.setAttribute('aria-pressed', 'false'); phase.textContent = message; if (count) count.textContent = ''; };
  function cycle() {
    breath += 1;
    if (breath > total) return stop('Five breaths. Notice how you feel.');
    root.dataset.phase = 'in'; root.dataset.count = String(breath); phase.textContent = 'Breathe in'; if (count) count.textContent = `Breath ${breath} of ${total}`;
    timer = setTimeout(() => { root.dataset.phase = 'out'; phase.textContent = 'Breathe out'; timer = setTimeout(cycle, exhale); }, inhale);
  }
  toggle.addEventListener('click', () => {
    if (timer) return stop('Paused. Begin again whenever you like.');
    breath = 0; toggle.textContent = 'Pause'; toggle.setAttribute('aria-pressed', 'true'); cycle();
  });
  root.dataset.motion = reducedMotion() ? 'reduced' : 'full';
}

function setWheel(root) {
  const columns = [...root.querySelectorAll('[data-wheel-col]')].map(column => ({
    column, track: column.querySelector('[data-wheel-track]'), spin: column.querySelector('[role="spinbutton"]'),
    min: Number(column.dataset.min), max: Number(column.dataset.max), step: Number(column.dataset.step), unit: column.dataset.unit, value: Number(column.dataset.value), start: Number(column.dataset.value)
  }));
  const logList = root.querySelector('[data-wheel-log]'), logButton = root.querySelector('[data-wheel-add]'), status = root.querySelector('[data-wheel-status]');
  const format = (value, unit) => unit === 'kg' ? `${value} kg` : `${value} reps`;
  function paint(item, direction = 0) {
    const cells = [-2, -1, 0, 1, 2].map(offset => {
      const value = item.value + offset * item.step, cell = document.createElement('li');
      cell.textContent = value < item.min || value > item.max ? '' : String(value);
      if (offset === 0) cell.setAttribute('aria-current', 'true');
      return cell;
    });
    item.track.replaceChildren(...cells);
    item.spin.setAttribute('aria-valuenow', String(item.value)); item.spin.setAttribute('aria-valuetext', format(item.value, item.unit));
    if (direction && !reducedMotion()) { item.track.classList.remove('tick-up', 'tick-down'); void item.track.offsetWidth; item.track.classList.add(direction > 0 ? 'tick-up' : 'tick-down'); }
  }
  function change(item, direction) {
    const next = Math.min(item.max, Math.max(item.min, item.value + direction * item.step));
    if (next === item.value) return;
    item.value = next; paint(item, direction);
  }
  for (const item of columns) {
    item.column.querySelector('[data-wheel-up]').addEventListener('click', () => change(item, 1));
    item.column.querySelector('[data-wheel-down]').addEventListener('click', () => change(item, -1));
    item.spin.addEventListener('keydown', event => {
      const direction = {ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1}[event.key];
      if (!direction) return;
      event.preventDefault(); change(item, direction);
    });
    // Only a focused wheel takes the scroll. Otherwise the page keeps moving under the pointer.
    item.spin.addEventListener('wheel', event => { if (document.activeElement !== item.spin) return; event.preventDefault(); change(item, event.deltaY < 0 ? 1 : -1); }, {passive: false});
    paint(item);
  }
  let sets = 0;
  logButton?.addEventListener('click', () => {
    if (sets >= 3) { sets = 0; logList.replaceChildren(); logButton.textContent = 'Log this set'; for (const item of columns) { item.value = item.start; paint(item); } status.textContent = 'Example cleared. Nothing was saved.'; return; }
    sets += 1;
    const row = document.createElement('li'), index = document.createElement('span'), detail = document.createElement('strong');
    index.textContent = `Set ${sets}`; detail.textContent = columns.map(item => format(item.value, item.unit)).join(' at ');
    row.append(index, detail); logList.append(row);
    status.textContent = sets === 3 ? 'Three example sets logged. This is demo data only.' : `Example set ${sets} logged. Nothing was saved.`;
    if (sets === 3) logButton.textContent = 'Clear the example';
  });
}

export function startInteractions(root = document) {
  root.querySelectorAll('[data-session-scope]').forEach(sessionScope);
  root.querySelectorAll('[data-breath]').forEach(breathPacer);
  root.querySelectorAll('[data-wheel]').forEach(setWheel);
  root.documentElement?.classList.add('has-interactions');
}

if (typeof document !== 'undefined') startInteractions(document);
