import {createApp, createPlayer, calm, loadPerson, strip} from './hf-app.mjs';
import {SEQUENCES} from './hf-sequences.mjs';
import {initial} from './hf-model.mjs';

const $ = q => document.querySelector(q), stage = $('.op-stage'), rail = $('[data-notes]'), buttons = [...rail.querySelectorAll('[data-note]')], bar = $('[data-controls]'), say = $('[data-say]'), pictures = $('[data-strip]');
const order = buttons.map(b => b.dataset.note), wide = matchMedia('(min-width:960px)');
/* Once the visitor has used the phone, only a click or a tap on a note may start it over: a passing mouse must not undo their work. */
let mine = false, byItself = !calm.matches, resting = 0, swiping = false, touching = false;

const app = createApp($('[data-app]'), {state: initial(), figure: {look: 'stone'}, onUse: () => { mine = true; byItself = false; clearTimeout(resting); player.release(); }});
const player = createPlayer(app, {
  onProgress: (seq, share) => buttons.find(b => b.dataset.note === seq.id)?.style.setProperty('--done', share.toFixed(3)),
  onState: (status) => { bar.dataset.status = status; say.textContent = status === 'released' ? 'The phone is yours. Choose a note to watch again.' : status === 'paused' ? 'Paused. The phone still works.' : 'Choose a note, or use the phone yourself.'; },
  onEnd: seq => { if (byItself) resting = setTimeout(() => byItself && show(order[(order.indexOf(seq.id) + 1) % order.length], true), 1100); },
});

/** Somewhere new each time, never far. */
function moveLight() { const r = (a, b) => (a + Math.random() * (b - a)).toFixed(1); stage.style.setProperty('--lx', `${r(-16, 16)}vw`); stage.style.setProperty('--ly', `${r(-18, 12)}vh`); stage.style.setProperty('--ls', r(0.8, 1.2)); }
function show(id, gentle = false) {
  clearTimeout(resting); mine = false; if (!gentle) byItself = false;
  for (const b of buttons) { b.setAttribute('aria-pressed', b.dataset.note === id); b.style.setProperty('--done', 0); }
  moveLight(); player.play(SEQUENCES[id]);
  if (calm.matches) { pictures.hidden = false; strip(pictures, SEQUENCES[id]); }
  if (!swiping) touching = false;
  if (!wide.matches && !swiping) { const li = buttons.find(b => b.dataset.note === id).parentElement; rail.scrollTo({left: li.offsetLeft - (rail.clientWidth - li.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth'}); }
}
const showing = () => buttons.find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.note;

/* Pointing at, tapping or moving to a note plays it. */
let intent = 0;
for (const b of buttons) {
  const id = b.dataset.note;
  b.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse' || mine) return; clearTimeout(intent); intent = setTimeout(() => { if (mine) return; if (showing() !== id || player.status === 'released') show(id); else byItself = false; }, 130); });
  b.addEventListener('pointerleave', () => clearTimeout(intent));
  b.addEventListener('focus', () => { if (!mine && b.matches(':focus-visible') && showing() !== id) show(id); });
  b.addEventListener('click', () => { clearTimeout(intent); if (showing() !== id || player.status !== 'playing') show(id); });
  b.addEventListener('keydown', e => { const step = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[e.key]; if (step) { e.preventDefault(); buttons[(buttons.indexOf(b) + step + buttons.length) % buttons.length].focus(); } });
}
/* On a phone, the note swiped to the middle is the one that plays. */
let settled = 0;
rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touching = true; });
rail.addEventListener('scroll', () => { if (wide.matches || !touching) return; clearTimeout(settled); settled = setTimeout(() => { const mid = rail.scrollLeft + rail.clientWidth / 2, near = buttons.reduce((a, b) => Math.abs(b.parentElement.offsetLeft + b.parentElement.offsetWidth / 2 - mid) < Math.abs(a.parentElement.offsetLeft + a.parentElement.offsetWidth / 2 - mid) ? b : a); if (near.dataset.note !== showing()) { swiping = true; show(near.dataset.note); swiping = false; } }, 140); }, {passive: true});

bar.addEventListener('click', e => {
  const what = e.target.closest('[data-ctl]')?.dataset.ctl; if (!what) return; clearTimeout(resting);
  if (what === 'replay' || !['playing', 'paused'].includes(player.status)) { show(showing()); return; }
  if (player.status === 'playing') { byItself = false; player.pause(); } else player.resume();
});
$('[data-try]').addEventListener('click', e => { e.preventDefault(); mine = true; byItself = false; clearTimeout(resting); player.release(); app.set(initial()); scrollTo({top: 0, behavior: calm.matches ? 'auto' : 'smooth'}); app.find({act: 'panel', v: 'sore'})?.focus({preventScroll: true}); });

/* The ending: a line you might say goes straight to the coach, on a fresh plan. */
for (const b of document.querySelectorAll('[data-ask]')) b.addEventListener('click', () => {
  mine = true; byItself = false; clearTimeout(resting); player.release(); app.set({...initial(), screen: 'coach'});
  scrollTo({top: 0, behavior: calm.matches ? 'auto' : 'smooth'});
  setTimeout(() => { app.dispatch({act: 'say', v: b.textContent}); app.find({act: 'why-card'})?.focus({preventScroll: true}); }, calm.matches ? 0 : 650);
});

bar.hidden = false; app.live = true; $('[data-plain]').hidden = true; $('[data-live]').hidden = false;
new IntersectionObserver(([e]) => { app.live = e.isIntersecting; player.visible = e.isIntersecting; }, {threshold: 0.15}).observe($('.hf-phone'));
/* `?show=coach` opens that feature directly. */
const first = new URLSearchParams(location.search).get('show');
if (order.includes(first)) show(first); else show(order[0], true);
(globalThis.requestIdleCallback ?? setTimeout)(() => loadPerson());
