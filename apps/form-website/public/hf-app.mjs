// Runs the example app on a page, and plays short demonstrations through its own controls. A demonstration taps the same buttons
// a visitor can tap, so stopping one at any moment leaves an ordinary, working app behind.
import {reduce, understand, initial, REST} from './hf-model.mjs';
import {screen, phone, esc} from './hf-screens.mjs';

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Changing only what is different ---------- */
const keyOf = n => n.nodeType === 1 ? n.dataset.key : undefined;
function patch(from, to) {
  if (from.nodeType === 3) { if (from.data !== to.data) from.data = to.data; return; }
  for (const {name} of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const {name, value} of [...to.attributes]) {
    if (name === 'class' && from.classList.contains('is-live')) { from.className = `${value} is-live`; continue; }
    if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  }
  // The 3D person's canvas lives in here and belongs to the figure, so only the picture under it is ours to change.
  if (from.hasAttribute('data-fig')) { const a = from.querySelector('.hf-poster'), b = to.querySelector('.hf-poster'); if (a && b) a.className = b.className; return; }
  children(from, to);
}
function children(from, to) {
  const kept = new Map(); for (const n of from.childNodes) if (keyOf(n)) kept.set(keyOf(n), n);
  let at = from.firstChild;
  for (const want of [...to.childNodes]) {
    const key = keyOf(want); let have = key ? kept.get(key) : at;
    if (!key) while (have && keyOf(have)) have = have.nextSibling;
    if (have && have.nodeName === want.nodeName && (key || !keyOf(have))) { if (have !== at) from.insertBefore(have, at); else at = at.nextSibling; patch(have, want); }
    else from.insertBefore(want, at);
  }
  while (at) { const next = at.nextSibling; at.remove(); at = next; }
}
export function morph(host, html) { const t = document.createElement('template'); t.innerHTML = html; children(host, t.content); }

/* ---------- The one shared 3D person ---------- */
let person = null, asked = null, stage = null;
export const figureReady = () => person;
/** Fetches the figure once the page is quiet. Until then, and if it never comes, the drawn-ahead picture stays. */
export function loadPerson() {
  return asked ??= import('./hf-figure.mjs').then(m => m.loadFigure()).then(f => { person = f; if (f && stage) stand(...stage); return f; }).catch(() => null);
}
export function stand(host, extra = {}) {
  stage = [host, extra]; if (!person || !host?.isConnected) return;
  person.attach(host, {muscles: false, focus: null, turnable: false, tone: 'light', bare: false, speed: 1, ...JSON.parse(host.dataset.fig), calm: calm.matches, ...(calm.matches ? {mode: JSON.parse(host.dataset.fig).mode === 'rest' ? 'rest' : 'still', at: 0.45} : {}), ...extra});
}
export const holdPerson = on => { if (person) on ? person.pause() : person.resume(); };

/* ---------- The app ---------- */
const THINKING = 950, BEAT = 0.25, SETTLE = 280;
/**
 * Makes one phone work. `onUse` hears about every real tap or key by the visitor before it takes effect.
 * `onChange(state, action)` hears about every change. `figure` holds extra choices for the 3D person, such as its look.
 */
export function createApp(glass, {state = initial(), onUse, onChange, figure = {}} = {}) {
  let s = state, live = false, thinking = 0, settling = 0, beat = 0, scripted = false; const listeners = new Set(onChange ? [onChange] : []);
  const body = glass.querySelector('.a') ? glass : (glass.innerHTML = screen(s), glass);
  glass.inert = false;
  const view = () => body.querySelector('[data-scroll]');
  const showPerson = () => { if (!live) return; const host = body.querySelector('[data-fig]'); if (host) stand(host, {...figure}); };
  /** Scrolls just far enough that what was chosen, the reason and the first changed row are in view together. */
  function follow(v) {
    const top = v.getBoundingClientRect().top, k = v.getBoundingClientRect().height / v.offsetHeight || 1, y = n => (n.getBoundingClientRect().top - top) / k + v.scrollTop;
    const say = v.querySelector('.a-say'); if (!say) return; const from = y(say) - 46, last = v.querySelector('.a-panel') ?? v.querySelector('.a-row.is-changed') ?? v.querySelector('.a-changed'); if (!last) return;
    const need = y(last) + last.offsetHeight + v.querySelector('.a-foot').offsetHeight - v.clientHeight;
    v.scrollTo({top: Math.max(0, Math.min(from, Math.max(need, s.panel ? Math.min(v.scrollTop, from) : 0))), behavior: calm.matches ? 'auto' : 'smooth'});
  }
  function draw(action) {
    const had = body.contains(document.activeElement) && document.activeElement !== document.body ? document.activeElement : null;
    morph(body, screen(s)); const v = view();
    if (had && !had.isConnected) (body.querySelector('.a-foot .a-main') ?? body.querySelector('.a-view button'))?.focus({preventScroll: true});
    if (v && s.screen === 'coach' && s.chat.length) v.scrollTo({top: v.scrollHeight, behavior: calm.matches || !action ? 'auto' : 'smooth'});
    if (v && s.screen === 'today' && ['minutes', 'place', 'sore', 'undo', 'panel'].includes(action?.act)) { clearTimeout(settling); if (action.act === 'panel' || calm.matches) follow(v); else settling = setTimeout(() => v.isConnected && follow(v), SETTLE); }
    if (action?.act === 'turn') person?.turn?.(Number(action.v)); else showPerson();
  }
  function dispatch(action) {
    const next = reduce(s, action); if (next === s) return s; s = next; draw(action); listeners.forEach(f => f(s, action));
    if (s.typing && !scripted) { clearTimeout(thinking); const text = s.chat.at(-1).text, id = action.act === 'ask' ? action.v : understand(text); thinking = setTimeout(() => dispatch({act: 'answer', v: id}), calm.matches ? 60 : THINKING); }
    return s;
  }
  // Scrolling the page past the phone is not using it: a wheel turn or the start of a swipe does not count, a tap, a key or a sideways drag does.
  let down = null;
  const used = e => { if (!e.isTrusted) return; glass.classList.remove('is-shown'); onUse?.(e); };
  glass.addEventListener('pointerdown', e => { down = e.pointerType === 'mouse' ? null : e.clientX; if (e.pointerType === 'mouse') used(e); });
  glass.addEventListener('pointermove', e => { if (down !== null && Math.abs(e.clientX - down) > 12) { down = null; if (e.target.closest('.a-fig')) used(e); } });
  glass.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; used(e); dispatch({act: b.dataset.act, v: b.dataset.v}); });
  glass.addEventListener('submit', e => { e.preventDefault(); const input = e.target.elements.say, text = input.value.trim(); if (!text) { input.focus(); return; } used(e); input.value = ''; dispatch({act: 'say', v: text}); });
  glass.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && lastKey) used(e); });
  glass.addEventListener('keydown', e => {
    used(e); const group = e.target.closest('[data-rove]'), step = {ArrowRight: 1, ArrowLeft: -1}[e.key];
    if (group && step) { const all = [...group.querySelectorAll('button')], to = all[all.indexOf(e.target) + step]; if (to) { e.preventDefault(); dispatch({act: to.dataset.act, v: to.dataset.v}); to.focus({preventScroll: true}); } }
  });
  // Hovering a bar reads it out, as a chart should; leaving keeps the last one.
  glass.addEventListener('pointerover', e => { const b = e.pointerType === 'mouse' && e.isTrusted && !scripted && e.target.closest('.a-chart button'); if (b && s.week !== Number(b.dataset.v)) dispatch({act: 'week', v: b.dataset.v}); });
  // Counts real time, so a busy or sleeping page never stretches a rest.
  const pulse = () => { clearInterval(beat); if (!live) return; let was = performance.now(); beat = setInterval(() => { const now = performance.now(), gone = (now - was) / 1000; was = now; if (!scripted && s.session.phase === 'rest' && s.session.left > 0) dispatch({act: 'tick', v: gone}); }, BEAT * 1000); };
  const app = {
    glass, get state() { return s; }, get scripted() { return scripted; }, set scripted(on) { scripted = on; if (on) glass.classList.add('is-shown'); }, dispatch, showPerson,
    /** Puts the app in a whole new state at once. Whatever was going on before is over. */
    set(next) { clearTimeout(thinking); clearTimeout(settling); s = next; draw(); if (view() && s.screen !== 'coach') view().scrollTop = 0; listeners.forEach(f => f(s, null)); },
    listen(f) { listeners.add(f); return () => listeners.delete(f); },
    /** Only the phone in view has the 3D person and running clocks. */
    get live() { return live; }, set live(on) { if (live === on) return; live = on; pulse(); showPerson(); },
    find: ({act, v}) => [...body.querySelectorAll(`[data-act="${act}"]`)].find(b => v === undefined || b.dataset.v === String(v)),
  };
  return app;
}
let lastKey = false; addEventListener('keydown', () => { lastKey = true; }, true); addEventListener('pointerdown', () => { lastKey = false; }, true);

/* ---------- Demonstrations ---------- */
const REACH = 620, PRESS = 150, LINGER = 260, TICKS = 12;
/** Turns a sequence into moments on one line of time. */
function plot(seq) {
  const line = []; let t = 0; const at = (ms, f) => line.push({t: ms, f});
  for (const x of seq.steps) {
    if (x.wait) t += x.wait;
    if (x.tap) { const a = x.tap; at(t, p => p.reach(a)); at(t + REACH, p => p.press()); at(t + REACH + PRESS, p => { p.lift(); p.app.dispatch(a); }); at(t + REACH + PRESS + LINGER, p => p.away()); t += REACH + PRESS + LINGER; }
    if (x.act) { const a = x.act; at(t, p => p.app.dispatch(a)); }
    if (x.pass) { const n = Math.max(1, Math.round(x.over / 1000 * TICKS)); for (let i = 1; i <= n; i += 1) at(t + x.over * i / n, p => p.app.dispatch({act: 'tick', v: x.pass / n})); t += x.over; }
    if (x.call) { const f = x.call; at(t, p => p.onCall?.(f)); }
  }
  return {line, end: t};
}
const FORWARD = {tap: x => [x.tap], act: x => [x.act], pass: x => [{act: 'tick', v: x.pass}]};
/** The finished steps of a sequence, for people who asked for less motion. */
export function stepsOf(seq) {
  let s = seq.start(); const out = [];
  for (const x of seq.steps) { for (const k of Object.keys(FORWARD)) if (x[k]) s = FORWARD[k](x).reduce(reduce, s); if (x.still) out.push({state: s, says: x.still}); }
  return out;
}
export const endOf = seq => { let s = seq.start(); for (const x of seq.steps) for (const k of Object.keys(FORWARD)) if (x[k]) s = FORWARD[k](x).reduce(reduce, s); return s; };

/** Plays sequences on one app. Playing another starts clean at once, whatever the last one was doing. */
export function createPlayer(app, {onProgress, onState, onEnd, onCall} = {}) {
  const dot = document.createElement('div'); dot.className = 'hf-touch'; dot.setAttribute('aria-hidden', 'true'); app.glass.append(dot);
  let seq = null, line = [], end = 1, next = 0, spent = 0, last = 0, raf = 0, status = 'idle', shown = true;
  const p = {
    app, onCall,
    reach(a) { const b = app.find(a); if (!b) return; bring(b); const g = app.glass.getBoundingClientRect(), r = b.getBoundingClientRect(), k = g.width / app.glass.offsetWidth || 1, wide = r.width > 200 * k; dot.style.setProperty('--x', `${(r.left - g.left + r.width * (wide && a.act !== 'log' && a.act !== 'start' && a.act !== 'next' ? 0.3 : 0.5)) / k}px`); dot.style.setProperty('--y', `${(r.top - g.top + r.height / 2) / k}px`); app.glass.append(dot); requestAnimationFrame(() => dot.classList.add('is-near')); },
    press() { dot.classList.add('is-down'); }, lift() { dot.classList.remove('is-down'); }, away() { dot.classList.remove('is-near', 'is-down'); },
  };
  /** Scrolls inside the app only. The page itself never moves by itself. */
  function bring(b) { for (const [box, axis] of [[b.closest('.a-ask .a-chips, .a-pick'), 'x'], [b.closest('[data-scroll]'), 'y']]) { if (!box) continue; const o = box.getBoundingClientRect(), r = b.getBoundingClientRect(), k = app.glass.getBoundingClientRect().width / app.glass.offsetWidth || 1; if (axis === 'x') { if (r.right > o.right - 8 || r.left < o.left) box.scrollLeft += (r.left - o.left) / k - 24; } else if (!b.closest('.a-foot')) { const foot = box.querySelector('.a-foot')?.getBoundingClientRect().height ?? 0; if (r.bottom > o.bottom - foot || r.top < o.top) box.scrollTop += (r.top - o.top) / k - 90; } } }
  const tell = to => { if (status === to) return; status = to; app.scripted = to === 'playing' || to === 'paused'; onState?.(to, seq); };
  function frame(now) {
    raf = 0; if (status !== 'playing' || !shown || document.hidden) return;
    spent += Math.min(100, last ? now - last : 16); last = now;
    while (next < line.length && line[next].t <= spent) { const f = line[next].f; next += 1; f(p); if (status !== 'playing') return; }
    onProgress?.(seq, Math.min(1, spent / end));
    if (spent >= end) { const was = seq; tell('ended'); onEnd?.(was); return; }
    raf = requestAnimationFrame(frame);
  }
  const go = () => { cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && status === 'playing') go(); });
  const player = {
    get status() { return status; }, get sequence() { return seq; },
    play(to) {
      cancelAnimationFrame(raf); p.away(); seq = to; app.scripted = true; holdPerson(false);
      if (calm.matches) { app.set(endOf(to)); status = 'playing'; tell('ended'); onProgress?.(to, 1); return; }
      ({line, end} = to.plotted ??= plot(to)); next = 0; spent = 0; app.set(to.start()); status = 'idle'; tell('playing'); go();
    },
    pause() { if (status !== 'playing') return; cancelAnimationFrame(raf); tell('paused'); holdPerson(true); },
    resume() { if (status !== 'paused') return; holdPerson(false); tell('playing'); go(); },
    replay() { if (seq) player.play(seq); },
    /** The visitor takes over: the app stays exactly as it is and answers to them. */
    release() { if (status !== 'playing' && status !== 'paused') return; cancelAnimationFrame(raf); p.away(); holdPerson(false); tell('released'); app.glass.classList.remove('is-shown'); if (app.state.typing) { const text = app.state.chat.at(-1).text; app.dispatch({act: 'answer', v: understand(text)}); } },
    /** Out of sight, nothing runs. */
    set visible(on) { if (shown === on) return; shown = on; if (on && status === 'playing') go(); },
  };
  return player;
}

/** Finished steps as still pictures, with one line of words each. */
export function strip(host, seq, {look = {}} = {}) {
  const steps = stepsOf(seq); host.innerHTML = steps.map(({state, says}, i) => `<figure class="hf-step"><div class="hf-step-phone">${phone(state, {still: true})}</div><figcaption><b>${i + 1}</b> ${esc(says)}</figcaption></figure>`).join('');
  loadPerson().then(f => { if (!f?.snapshot) return; for (const box of host.querySelectorAll('[data-fig]')) { const o = JSON.parse(box.dataset.fig), w = box.clientWidth, h = box.clientHeight; if (!w || !h) continue; try { const c = f.snapshot({...o, ...look, mode: o.mode === 'rest' ? 'rest' : 'still', at: 0.45}, w, h, 2); if (c) { box.classList.add('is-live'); box.append(c); } } catch { /* The drawn-ahead picture stays. */ } } });
}
export {REST};
