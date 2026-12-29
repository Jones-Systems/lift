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
/** Something worth telling a coach at noon, whatever the plan is by then: what is written, how the day puts it, and what changes. */
const question = ask => ask.sore === 'none' ? {text: 'My shoulder is sore', title: 'Between meetings, a sore shoulder.', then: {sore: 'shoulder'}}
  : ask.minutes > 15 ? {text: 'I only have 15 minutes', title: 'Between meetings, less time.', then: {minutes: 15}} : {text: 'I have 45 minutes after all', title: 'Between meetings, more time.', then: {minutes: 45}};
/** What each moment leaves behind for the next one, unless the visitor chose something else. */
const AFTER = {morning: () => HOTEL, coach: ask => ({...ask, ...question(ask).then})};
const working = (ask, clock) => run(initial({ask, clock}), [{act: 'start'}]);
const finished = ask => { let s = working(ask, '8:15'); while (s.session.phase !== 'done') s = run(s, [{act: 'log'}, {act: 'next'}]); return {...s, screen: 'today', measure: 'minutes'}; };
/** The last letters of a message, then the tap that sends it. The answer has to come soon: nobody waits for someone else's typing. */
const write = text => [{call: {typed: text.slice(0, -2)}}, ...[1, 0].map(n => ({wait: 55, call: {typed: text.slice(0, text.length - n)}})), wait(90), {call: {send: 'reach'}}, wait(320), {call: {send: 'press'}}, wait(110), {call: {send: 'done'}}, {act: {act: 'say', v: text}}];
const DAY = {
  morning: () => ({start: () => initial({clock: '6:40'}), steps: [
    {still: 'The plan as it stood last night.', wait: 300}, {act: {act: 'panel', v: 'place'}}, wait(280), tap('place', 'hotel'), {still: 'In a hotel room: body weight only.', wait: 1900}, tap('panel', 'minutes'), wait(350), tap('minutes', 25), {still: 'And done in 25 minutes. Undo sits beside the change.', wait: 1600},
  ]}),
  coach: ask => { const {text} = question(ask); return {
    start: () => ({...(JSON.stringify(ask) === JSON.stringify(HOTEL) ? run(initial(), [{act: 'place', v: 'hotel'}, {act: 'minutes', v: 25}]) : initial({ask})), clock: '12:30', screen: 'coach'}),
    steps: [...write(text), {still: 'Say it in your own words.', wait: 480}, {act: {act: 'answer', v: understand(text)}}, {still: 'The answer is the changed plan itself.', wait: 2300}, tap('why-card', 1), {still: 'Ask why, or put it back.', wait: 1200}],
  }; },
  set: ask => ({start: () => working(ask, '5:40'), steps: [
    {still: 'One movement, one cue.', wait: 700}, tap('muscles'), {still: 'The muscles at work, when you want to see them.', wait: 3000}, tap('log'), {still: 'Logged, and the rest begins.', wait: 900},
  ]}),
  rest: ask => ({start: () => run(working(ask, '5:42'), [{act: 'muscles'}, {act: 'log'}, {act: 'tick', v: 12}]), steps: [
    {still: 'Rest starts by itself.', wait: 150}, {pass: 36, over: 2200}, tap('more-rest', 15), {still: 'Need longer? Add fifteen seconds.', wait: 400}, {pass: 63, over: 3400}, {still: 'Full light: ready when you are.', wait: 1000}, tap('next'), wait(600),
  ]}),
  evening: ask => ({start: () => finished(ask), steps: [
    {still: 'The workout is done, and today says so.', wait: 400}, tap('go', 'progress'), {still: 'This week, with today.', wait: 1700}, tap('week', 5), {still: 'The last travel week, for comparison.', wait: 1900}, tap('week', 11), wait(900),
  ]}),
};
/* A moment the visitor used is kept as they left it, and the plan they made is carried on through the rest of the day.
   Play or Replay brings the told story back. */
const kept = {}; let used = false, mine = false;
const askFor = id => { let ask = HOTEL; for (const k of ORDER.slice(0, ORDER.indexOf(id))) ask = kept[k]?.state.ask ?? AFTER[k]?.(ask) ?? ask; return ask; };
const sequence = id => ({id, ...DAY[id](askFor(id))});
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function keep() {
  if (!used || now < 0) return; const id = ORDER[now], changed = !same(app.state.ask, askFor(ORDER[now + 1] ?? id));
  kept[id] = {state: app.state, mine}; if (changed) for (const k of ORDER.slice(now + 1)) delete kept[k];
}

/* ---------- The words ---------- */
/* The told story stays true only for its own plan, so the words follow what the phone really shows. */
const spoken = m => [m.querySelector('h2'), m.querySelector('.od-line')], story = Object.fromEntries(moments.map(m => [m.dataset.moment, spoken(m).map(e => e.textContent)]));
const FIRST_SET = {hotel: story.set[0], home: 'Back home, the first set.', gym: 'At the gym, the first set.'};
const OWN_DAY = ['Now it is your day.', 'Change the place, the time or what is sore, and the whole day follows.'], OWN_CHANGE = 'Between meetings, a change of plan.', OWN_WORD = ['Between meetings, your coach.', 'Write it the way you would say it. The coach knows today’s plan and answers from it.'], OWN_SET = 'Your own plan, set by set. One cue, one button, the muscles a tap away.';
const WORDS = {
  morning: told => mine ? OWN_DAY : told,
  coach: ([, line], s, ask) => {
    const {text, title} = question(ask), own = used && s.chat.some(c => c.who === 'you' && c.text !== text);
    return !own ? [title, line] : same(s.ask, ask) ? OWN_WORD : [OWN_CHANGE, line];
  },
  set: ([, line], s, ask) => [FIRST_SET[s.ask.place], same(ask, AFTER.coach(HOTEL)) ? line : OWN_SET],
};
/** Room for the longest of the words a moment can say, so nothing beside them moves when they change. */
function reserve() {
  const all = {morning: [OWN_DAY], coach: [[OWN_CHANGE], OWN_WORD], set: [[FIRST_SET.home, OWN_SET], [FIRST_SET.gym]]};
  for (const [id, more] of Object.entries(all)) spoken(moments[ORDER.indexOf(id)]).forEach((e, i) => {
    const is = e.textContent; e.style.minHeight = ''; let most = 0;
    for (const text of new Set([story[id][i], is, ...more.map(w => w[i]).filter(Boolean)])) { e.textContent = text; most = Math.max(most, e.offsetHeight); }
    e.textContent = is; e.style.minHeight = `${most}px`;
  });
}
function speak(fresh) {
  const id = ORDER[now]; if (!id) return; const to = WORDS[id]?.(story[id], app.state, askFor(id)) ?? story[id];
  spoken(moments[now]).forEach((e, i) => { if (e.textContent === to[i]) return; e.textContent = to[i]; if (!fresh && !calm.matches) e.animate([{opacity: 0}, {opacity: 1}], {duration: 320, easing: 'ease-out'}); });
}

/* ---------- The phone ---------- */
const app = createApp($('[data-app]'), {state: initial(), figure: LOOK, onUse: () => { hold(true); tidy(); player.release(); }});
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
app.listen((s, action) => { if (used && ['place', 'minutes', 'sore'].includes(action?.act)) mine = true; speak(!action); });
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
function show(i) {
  if (i === now) return; const id = ORDER[i], from = now < 0 ? null : minutes(moments[now]);
  keep(); tidy(); now = i; day.dataset.now = i; pin.style.setProperty('--rise', 0);
  moments.forEach((m, k) => m.classList.toggle('is-now', k === i)); lights.forEach((l, k) => l.classList.toggle('is-on', k <= i)); mark(id); tone.content = TONES[i];
  runClock(moments[i], from); begin(id);
}
/** Tells the moment, or puts it back the way the visitor left it. */
function begin(id, {again = false} = {}) {
  if (again) delete kept[id]; const left = kept[id]; tidy(); hold(!!left); mine = !!left?.mine;
  if (left) { player.release(); app.set(left.state); } else player.play(sequence(id));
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
  if (i >= 0) { held = i; if (i === now) begin(id); else show(i); pin.style.setProperty('--drift', 0); clearTimeout(letGo); letGo = setTimeout(() => { held = null; }, 1600); }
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
  if (what === 'toggle' && player.status === 'playing') player.pause(); else if (what === 'toggle' && player.status === 'paused') player.resume(); else begin(ORDER[now], {again: true});
});
$('[data-try]').addEventListener('click', e => {
  e.preventDefault(); if (!calm.matches) { held = 0; show(0); clearTimeout(letGo); letGo = setTimeout(() => { held = null; }, 1600); player.release(); }
  hold(true); mine = true; app.set(initial()); scrollTo({top: 0, behavior: calm.matches ? 'instant' : 'smooth'}); app.find({act: 'panel', v: 'minutes'})?.focus({preventScroll: true});
});
new IntersectionObserver(([e]) => { app.live = e.isIntersecting; player.visible = e.isIntersecting; }, {threshold: 0.05}).observe($('[data-phone]'));
/* Two people, two places, one hour. The one in the hotel room is the person the day has followed. */
const together = $('[data-together]'); together.hidden = false;
const TOGETHER = [{where: 'At home', look: 'stone', move: 'biceps-curl', at: 0.5}, {where: 'In a hotel room', look: 'ink', move: 'reverse-lunge', at: 0.5, bare: true}];
new IntersectionObserver(([e], me) => {
  if (!e.isIntersecting) return; me.disconnect();
  loadPerson().then(f => {
    if (!f?.snapshot) { together.hidden = true; return; }
    for (const {where, ...who} of TOGETHER) {
      const box = document.createElement('figure'), words = document.createElement('figcaption'), place = document.createElement('b'); place.textContent = where; words.append(place, MOVE[who.move].name);
      box.append(f.snapshot({...who, mode: 'still', tone: 'deep'}, 290, 500, 2), words); together.append(box);
    }
  });
}, {rootMargin: '600px'}).observe(together);
calm.addEventListener('change', () => location.reload());

if (calm.matches) {
  day.classList.add('is-calm');
  $('.hf-end .hf-lead').textContent = 'The phone at the top of this page works. Change the plan, log a set, write to the coach.'; // Still pictures do not follow the visitor's plan.
  for (const m of moments) { const host = m.querySelector('[data-strip]'); host.hidden = false; strip(host, sequence(m.dataset.moment), {look: LOOK}); }
  if (wanted) $(`#${CSS.escape(wanted)}`)?.scrollIntoView();
} else {
  day.classList.add('is-pinned'); document.body.classList.add('is-pinned-page'); bar.hidden = false; measure(); reserve();
  if (ORDER.includes(wanted) || wanted === 'later') { history.scrollRestoration = 'manual'; if (wanted === 'later') show(ORDER.length - 1); jumpTo(wanted, false); } else follow();
  addEventListener('scroll', soon, {passive: true}); const settle = () => { measure(); reserve(); soon(); }; addEventListener('resize', settle); document.fonts?.ready.then(settle);
}
requestAnimationFrame(() => setTimeout(() => loadPerson()));
