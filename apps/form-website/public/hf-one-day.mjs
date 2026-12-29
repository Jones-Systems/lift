// One day with form: scrolling moves one app through a day. Each moment starts where the one before it ended.
import {createApp, createPlayer, calm, loadPerson, strip} from './hf-app.mjs';
import {MOVE, initial, run, understand} from './hf-model.mjs';
import {lightOf} from './hf-screens.mjs';

const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const day = $('[data-day]'), pin = $('[data-pin]'), moments = $$('[data-moment]'), lights = $$('.od-light i:not(.od-rise)'), jumps = $$('[data-jump]'), bar = $('[data-controls]'), tone = $('meta[name=theme-color]');
const ORDER = moments.map(m => m.dataset.moment), TONES = ['#dfe8ea', '#dcefef', '#f7e6c2', '#dfab8a', '#143a35'], LOOK = {look: 'ink'};

/* ---------- The day as the app lives it ---------- */
const tap = (act, v) => ({tap: {act, v}}), wait = ms => ({wait: ms});
const HOTEL = {minutes: 25, place: 'hotel', sore: 'none'};
/** What each moment leaves behind for the next one, unless the visitor chose something else. */
const AFTER = {morning: () => HOTEL, coach: ask => ({...ask, sore: ask.sore === 'none' ? 'shoulder' : 'none'})};
const working = (ask, clock) => run(initial({ask, clock}), [{act: 'start'}]);
const finished = ask => { let s = working(ask, '8:15'); while (s.session.phase !== 'done') s = run(s, [{act: 'log'}, {act: 'next'}]); return {...s, screen: 'today', measure: 'minutes'}; };
/** Words typed one letter at a time, then sent. */
const write = text => [...[...text].map((_, i) => ({call: {typed: text.slice(0, i + 1)}, wait: 48})), wait(260), {call: {send: 'reach'}}, wait(600), {call: {send: 'press'}}, wait(140), {call: {send: 'done'}}, {act: {act: 'say', v: text}}];
const DAY = {
  morning: () => ({start: () => initial({clock: '6:40'}), steps: [
    {still: 'The plan as it stood last night.', wait: 250}, tap('panel', 'place'), wait(260), tap('place', 'hotel'), {still: 'In a hotel room: body weight only.', wait: 1900}, tap('panel', 'minutes'), wait(350), tap('minutes', 25), {still: 'And done in 25 minutes. Undo sits beside the change.', wait: 1600},
  ]}),
  coach: ask => { const text = ask.sore === 'none' ? 'My shoulder is sore' : 'Nothing is sore now'; return {
    start: () => ({...(JSON.stringify(ask) === JSON.stringify(HOTEL) ? run(initial(), [{act: 'place', v: 'hotel'}, {act: 'minutes', v: 25}]) : initial({ask})), clock: '12:30', screen: 'coach'}),
    steps: [wait(500), ...write(text), {still: 'Say it in your own words.', wait: 1100}, {act: {act: 'answer', v: understand(text)}}, {still: 'The answer is the changed plan itself.', wait: 2300}, tap('why-card', 1), {still: 'Ask why, or put it back.', wait: 1200}],
  }; },
  set: ask => ({start: () => working(ask, '5:40'), steps: [
    {still: 'One movement, one cue.', wait: 2400}, tap('muscles'), {still: 'The muscles at work, when you want to see them.', wait: 2400}, tap('log'), {still: 'Logged, and the rest begins.', wait: 900},
  ]}),
  rest: ask => ({start: () => run(working(ask, '5:42'), [{act: 'muscles'}, {act: 'log'}]), steps: [
    {still: 'Rest starts by itself.', wait: 700}, {pass: 42, over: 2800}, tap('more-rest', 15), {still: 'Need longer? Add fifteen seconds.', wait: 400}, {pass: 63, over: 3400}, {still: 'Full light: ready when you are.', wait: 1000}, tap('next'), wait(600),
  ]}),
  evening: ask => ({start: () => finished(ask), steps: [
    {still: 'The workout is done, and already counted.', wait: 1000}, tap('go', 'progress'), {still: 'This week, with today.', wait: 1700}, tap('week', 5), {still: 'The last travel week, for comparison.', wait: 1900}, tap('week', 11), wait(900),
  ]}),
};
/* A plan the visitor made themselves is carried on through the rest of the day. */
const own = {}; let used = false;
const askFor = id => { let ask = HOTEL; for (const k of ORDER.slice(0, ORDER.indexOf(id))) ask = own[k] ?? AFTER[k]?.(ask) ?? ask; return ask; };
const sequence = id => ({id, ...DAY[id](askFor(id))});

/* ---------- The phone ---------- */
const app = createApp($('[data-app]'), {state: initial(), figure: LOOK, onUse: e => {
  // Scrolling the day with the pointer or a thumb on the phone is still scrolling the day. A tap, a click or a key is what takes over.
  if (!used && (e.type === 'wheel' || (e.type === 'pointerdown' && e.pointerType !== 'mouse'))) return;
  hold(true); tidy(); player.release();
}});
/** Once the phone is the visitor's, its screens scroll by themselves too. Until then every scroll belongs to the page. */
function hold(on) { used = on; day.classList.toggle('is-theirs', on); }
const field = () => app.glass.querySelector('[name=say]');
let typed = '';
/** Nothing half written by the demonstration is left in the visitor's way. */
function tidy() { const f = field(); if (f && typed && f.value === typed) f.value = ''; typed = ''; }
const player = createPlayer(app, {
  onState: status => { bar.dataset.status = status; },
  onCall: x => {
    const f = field(), send = app.glass.querySelector('.a-send'); if (!f || !send) return;
    if (x.typed) { f.value = typed = x.typed; return; }
    if (x.send === 'reach') { const g = app.glass.getBoundingClientRect(), r = send.getBoundingClientRect(), k = g.width / app.glass.offsetWidth || 1; dot.style.setProperty('--x', `${(r.left - g.left + r.width / 2) / k}px`); dot.style.setProperty('--y', `${(r.top - g.top + r.height / 2) / k}px`); app.glass.append(dot); requestAnimationFrame(() => dot.classList.add('is-near')); }
    if (x.send === 'press') dot.classList.add('is-down');
    if (x.send === 'done') { dot.classList.remove('is-near', 'is-down'); tidy(); }
  },
});
const dot = app.glass.querySelector('.hf-touch');
// The room follows the rest: as the light comes up in the app, it comes up on the page.
app.listen(s => { if (ORDER[now] === 'rest') pin.style.setProperty('--rise', s.screen === 'workout' && s.session.phase === 'rest' ? lightOf(s.session).toFixed(3) : 1); });

/* ---------- Which moment it is ---------- */
let now = -1, held = null;
const minutes = m => { const [h, x] = m.querySelector('[data-clock]').dataset.clock.split(':').map(Number); return (h % 12 + (m.querySelector('[data-half]').dataset.half === 'PM' ? 12 : 0)) * 60 + x; };
let ticking = 0;
/** The clock runs from the time that was to the time that is. */
function runClock(m, from) {
  cancelAnimationFrame(ticking); const digits = m.querySelector('[data-clock]'), half = m.querySelector('[data-half]'), to = minutes(m), show = t => { const h = Math.floor(t / 60); digits.textContent = `${h % 12 || 12}:${String(Math.floor(t % 60)).padStart(2, '0')}`; half.textContent = h < 12 ? 'AM' : 'PM'; };
  if (from === null || from === to) { show(to); return; }
  const span = Math.min(1300, 500 + Math.abs(to - from) * 2.4), began = performance.now();
  const step = t => { const k = Math.min(1, (t - began) / span), e = 1 - (1 - k) ** 3; show(Math.round(from + (to - from) * e)); if (k < 1) ticking = requestAnimationFrame(step); };
  show(from); ticking = requestAnimationFrame(step);
}
function mark(id) { for (const b of jumps) b.dataset.jump === id ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); }
function show(i, {play = true} = {}) {
  if (i === now) return; const id = ORDER[i], from = now < 0 ? null : minutes(moments[now]);
  if (used && now >= 0) own[ORDER[now]] = {...app.state.ask}; hold(false); delete own[id]; tidy();
  now = i; day.dataset.now = i; pin.style.setProperty('--rise', 0);
  moments.forEach((m, k) => m.classList.toggle('is-now', k === i)); lights.forEach((l, k) => l.classList.toggle('is-on', k <= i)); mark(id); tone.content = TONES[i];
  runClock(moments[i], from);
  if (play) player.play(sequence(id)); else { player.release(); app.set(sequence(id).start()); }
}

/* ---------- Scrolling ---------- */
const REST_AT_END = 0.6;
const step = () => (day.offsetHeight - pin.offsetHeight) / (ORDER.length - 1 + REST_AT_END), top = () => day.getBoundingClientRect().top + scrollY;
const here = $('.od-here'); let places = [];
const measure = () => { places = jumps.map(b => [b.offsetLeft + (b.offsetParent === here.offsetParent ? 0 : b.parentElement.offsetLeft), b.offsetWidth]); };
/** The marker in the row of times moves with every bit of scrolling, so the page answers before the next moment begins. */
function glide(at) {
  const last = ORDER.length - 1, far = at <= last ? Math.max(0, at) : last + Math.min(1, Math.max(0, at - last - REST_AT_END) / 0.8), i = Math.min(places.length - 2, Math.floor(far)), k = far - i, e = k * k * (3 - 2 * k), [a, b] = [places[i], places[i + 1]];
  here.style.setProperty('--x', `${(a[0] + (b[0] - a[0]) * e).toFixed(1)}px`); here.style.setProperty('--w', `${(a[1] + (b[1] - a[1]) * e).toFixed(1)}px`);
}
function follow() {
  const at = (scrollY - top()) / step(), i = now >= 0 && Math.abs(at - now) < 0.54 ? now : Math.min(ORDER.length - 1, Math.max(0, Math.round(at)));
  glide(at);
  if (held !== null) { if (Math.abs(at - held) < 0.06) held = null; else return; }
  show(i); pin.style.setProperty('--drift', Math.max(-0.5, Math.min(0.5, at - i)).toFixed(3));
  if (at > ORDER.length - 1 + REST_AT_END + 0.55) mark('later'); else mark(ORDER[now]);
}
let waiting = 0; const soon = () => { waiting ||= requestAnimationFrame(() => { waiting = 0; follow(); }); };
let letGo = 0;
function jumpTo(id, smooth = !calm.matches) {
  const i = ORDER.indexOf(id), to = i < 0 ? $(`#${id}`).getBoundingClientRect().top + scrollY : top() + i * step();
  if (i >= 0) { held = i; if (i === now) { hold(false); player.play(sequence(id)); } else show(i); pin.style.setProperty('--drift', 0); clearTimeout(letGo); letGo = setTimeout(() => { held = null; }, 1600); }
  scrollTo({top: to, behavior: smooth ? 'smooth' : 'instant'});
}
for (const type of ['wheel', 'touchmove']) addEventListener(type, () => { held = null; }, {passive: true});
addEventListener('keydown', e => { if (['PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp', ' '].includes(e.key) && !e.target.closest?.('button,a,input')) held = null; });

/* ---------- Setting up ---------- */
const wanted = new URLSearchParams(location.search).get('show');
document.body.classList.add('is-awake'); $('[data-bar]').hidden = false;
for (const b of jumps) b.addEventListener('click', () => { if (calm.matches) $(`#${b.dataset.jump}`).scrollIntoView(); else jumpTo(b.dataset.jump); });
$('.od-index').addEventListener('keydown', e => { const by = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (by) { e.preventDefault(); jumps[(jumps.indexOf(document.activeElement) + by + jumps.length) % jumps.length].focus(); } });
bar.addEventListener('click', e => {
  const what = e.target.closest('[data-ctl]')?.dataset.ctl; if (!what) return;
  if (what === 'toggle' && player.status === 'playing') player.pause(); else if (what === 'toggle' && player.status === 'paused') player.resume(); else { hold(false); tidy(); player.play(sequence(ORDER[now])); }
});
$('[data-try]').addEventListener('click', e => {
  e.preventDefault(); if (!calm.matches) { held = 0; show(0, {play: false}); clearTimeout(letGo); letGo = setTimeout(() => { held = null; }, 1600); }
  hold(true); app.set(initial()); scrollTo({top: 0, behavior: calm.matches ? 'instant' : 'smooth'}); app.find({act: 'panel', v: 'minutes'})?.focus({preventScroll: true});
});
new IntersectionObserver(([e]) => { app.live = e.isIntersecting; player.visible = e.isIntersecting; }, {threshold: 0.05}).observe($('[data-phone]'));
/* Three people, three movements, one hour: still pictures of the same 3D person's three looks. */
const together = $('[data-together]'); together.hidden = false;
const TOGETHER = [['stone', 'biceps-curl', 0.5], ['clay', 'reverse-lunge', 0.5], ['ink', 'calf-raise', 0.5]];
new IntersectionObserver(([e], me) => {
  if (!e.isIntersecting) return; me.disconnect();
  loadPerson().then(f => { if (!f?.snapshot) { together.hidden = true; return; } for (const [look, move, at] of TOGETHER) { const c = f.snapshot({look, move, at, mode: 'still', tone: 'deep', bare: move !== 'biceps-curl'}, 240, 480, 2), box = document.createElement('figure'), name = document.createElement('figcaption'); name.textContent = MOVE[move].name; box.append(c, name); together.append(box); } });
}, {rootMargin: '600px'}).observe(together);
calm.addEventListener('change', () => location.reload());

if (calm.matches) {
  day.classList.add('is-calm');
  for (const m of moments) { const host = m.querySelector('[data-strip]'); host.hidden = false; strip(host, sequence(m.dataset.moment), {look: LOOK}); }
  if (wanted) $(`#${CSS.escape(wanted)}`)?.scrollIntoView();
} else {
  day.classList.add('is-pinned'); document.body.classList.add('is-pinned-page'); bar.hidden = false; measure();
  if (ORDER.includes(wanted) || wanted === 'later') { history.scrollRestoration = 'manual'; if (wanted === 'later') show(ORDER.length - 1); jumpTo(wanted, false); } else follow();
  addEventListener('scroll', soon, {passive: true}); addEventListener('resize', () => { measure(); soon(); }); document.fonts?.ready.then(() => { measure(); soon(); });
}
(globalThis.requestIdleCallback ?? setTimeout)(() => loadPerson());
