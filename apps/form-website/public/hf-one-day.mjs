// One day with form: scrolling moves one app through a day. Each moment starts where the one before it ended.
import {createApp, createPlayer, calm, endOf, loadPerson, strip} from './hf-app.mjs';
import {MOVE, initial, isDone, run, understand, upNext} from './hf-model.mjs';
import {lightOf} from './hf-screens.mjs';

const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const day = $('[data-day]'), pin = $('[data-pin]'), moments = $$('[data-moment]'), lights = $$('.od-light i:not(.od-rise)'), jumps = $$('[data-jump]'), bar = $('[data-controls]'), tone = $('meta[name=theme-color]');
const ORDER = moments.map(m => m.dataset.moment), TONES = ['#dfe8ea', '#dcefef', '#f7e6c2', '#dfab8a', '#143a35'], LOOK = {look: 'ink'};

/* ---------- The day as the app lives it ---------- */
const tap = (act, v) => ({tap: {act, v}}), wait = ms => ({wait: ms});
/** Something worth telling a coach at noon, whatever the plan is by then: what is written, and how the day puts it. */
const question = ask => ask.sore === 'none' ? {text: 'My shoulder is sore', title: 'Between meetings, a sore shoulder.'}
  : ask.minutes > 15 ? {text: 'I only have 15 minutes', title: 'Between meetings, less time.'} : {text: 'I have 45 minutes after all', title: 'Between meetings, more time.'};
/** The same app, a few hours on. */
const later = (s, clock, screen) => ({...s, clock, screen, panel: null, change: null, picked: 0});
const working = s => { const x = run(later(s, '5:40'), [{act: 'start'}]); return x.session.phase === 'rest' ? run(x, [{act: 'next'}]) : x; };
/** The rest after the last set that was logged, or before the last one of all when the workout is already finished. */
function resting(s) {
  const n = s.session, again = [{act: 'undo-log'}, {act: 'log'}], x = run(s, !n.logged.length ? [{act: 'start'}, {act: 'log'}] : n.phase === 'rest' ? [] : upNext(s) || n.logged.length < 2 ? again : [{act: 'undo-log'}, ...again]);
  return {...later(x, '5:42', 'workout'), session: {...x.session, on: true, phase: 'rest', left: 78, total: 90}};
}
/** The workout carried through, with the sets, repetitions and weights that are already in it. */
function finished(s) { let x = isDone(s) ? s : working(s); while (x.session.phase !== 'done') x = run(x, [{act: 'log'}, {act: 'next'}]); return {...later(x, '8:15', 'today'), measure: 'minutes', week: 11}; }
/** The last letters of a message, then the tap that sends it. The answer has to come soon: nobody waits for someone else's typing. */
const write = text => [{call: {typed: text.slice(0, -2)}}, ...[1, 0].map(n => ({wait: 55, call: {typed: text.slice(0, text.length - n)}})), wait(90), {call: {send: 'reach'}}, wait(320), {call: {send: 'press'}}, wait(110), {call: {send: 'done'}}, {act: {act: 'say', v: text}}];
const DAY = {
  morning: () => ({start: () => initial({clock: '6:40'}), steps: [
    {still: 'The plan as it stood last night.', wait: 300}, {act: {act: 'panel', v: 'place'}}, wait(280), tap('place', 'hotel'), {still: 'In a hotel room: body weight only.', wait: 1900}, tap('panel', 'minutes'), wait(350), tap('minutes', 25), {still: 'And done in 25 minutes. Undo sits beside the change.', wait: 1600},
  ]}),
  coach: s => { const {text} = question(s.ask); return {
    start: () => ({...later(s, '12:30', 'coach'), chat: [], typing: false}),
    steps: [...write(text), {still: 'Say it in your own words.', wait: 480}, {act: {act: 'answer', v: understand(text)}}, {still: 'The answer is the changed plan itself.', wait: 2300}, tap('why-card', 1), {still: 'Ask why, or put it back.', wait: 1200}],
  }; },
  set: s => ({start: () => { const x = working(s); return {...x, session: {...x.session, muscles: false}}; }, steps: [
    {still: 'One movement, one cue.', wait: 550}, tap('muscles'), {still: 'The muscles at work, when you want to see them.', wait: 3000}, tap('log'), {still: 'Logged, and the rest begins.', wait: 900},
  ]}),
  rest: s => ({start: () => resting(s), steps: [
    {still: 'Rest starts by itself.', wait: 150}, {pass: 36, over: 2200}, tap('more-rest', 15), {still: 'Need longer? Add fifteen seconds.', wait: 400}, {pass: 63, over: 3400}, {still: 'Full light: ready when you are.', wait: 1000}, tap('next'), wait(600),
  ]}),
  evening: s => ({start: () => finished(s), steps: [
    {still: 'The workout is done, and today says so.', wait: 250}, tap('go', 'progress'), {still: 'This week, with today.', wait: 1700}, tap('week', 5), {still: 'The last travel week, for comparison.', wait: 1900}, tap('week', 11), wait(900),
  ]}),
};
/* A moment the visitor used is kept as they left it, and what they planned and logged is carried on through the rest of the day.
   It holds as long as the hours before it stay the same. Play or Replay brings the told story back. */
const kept = {}; let used = false, mine = false, given = initial();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), key = s => JSON.stringify([s.ask, s.session.logged, isDone(s), s.earlier, s.units, s.size, s.look, s.order, s.hidden]);
const left = (id, s) => kept[id]?.given === key(s) ? kept[id] : null;
/** The app as the day has left it when a moment begins. */
const before = id => ORDER.slice(0, ORDER.indexOf(id)).reduce((s, k) => left(k, s)?.state ?? endOf(DAY[k](s)), initial());
const TOLD = Object.fromEntries(ORDER.map(id => [id, key(before(id))])), own = id => key(given) !== TOLD[id];
function keep() {
  if (!used || now < 0) return; const s = app.state;
  kept[ORDER[now]] = {given: key(given), mine, state: s.typing ? run(s, [{act: 'answer', v: understand(s.chat.at(-1).text)}]) : s};
}

/* ---------- The words ---------- */
/* The told story stays true only for its own plan, so the words follow what the phone really shows. */
const spoken = m => [m.querySelector('h2'), m.querySelector('.od-line')], story = Object.fromEntries(moments.map(m => [m.dataset.moment, spoken(m).map(e => e.textContent)]));
const ROOM = {hotel: 'Back in the room', home: 'Back home', gym: 'At the gym'};
const OWN = {
  day: ['Now it is your day.', 'Change the place, the time or what is sore, and the whole day follows.'], change: 'Between meetings, a change of plan.',
  word: ['Between meetings, your coach.', 'Write it the way you would say it. The coach knows today’s plan and answers from it.'],
  set: 'Your own plan, set by set. One cue, one button, the muscles a tap away.', last: 'It rises as you recover. This is the rest before your last set.',
  over: 'Your sets are counted already. Undo the last one if a number is wrong.',
  counted: 'Nothing to fill in. Your plan and your sets are in it. Tap any week to compare.',
};
const WORDS = {
  morning: told => mine ? OWN.day : told,
  coach: ([, line], s) => {
    const {text, title} = question(given.ask), spoke = used && s.chat.some(c => c.who === 'you' && c.text !== text);
    return !spoke ? [title, line] : same(s.ask, given.ask) ? OWN.word : [OWN.change, line];
  },
  set: ([, line], s) => {
    const room = ROOM[s.ask.place], {logged, phase} = s.session;
    return isDone(s) ? [`${room.replaceAll(' ', '\u00a0')}, finished.`, OWN.over] : [`${room}, ${logged.length > (phase === 'rest' ? 1 : 0) ? 'the next set' : 'the first set'}.`, own('set') ? OWN.set : line];
  },
  rest: ([title, line]) => [title, isDone(given) && !upNext(given) ? OWN.last : line],
  evening: ([title, line]) => [title, own('evening') ? OWN.counted : line],
};
/** Room for the longest of the words a moment can say, so nothing beside them moves when they change. */
function reserve() {
  const all = {morning: [OWN.day], coach: [[OWN.change], OWN.word], set: [['Back in the room, the next set.', OWN.set], ['', OWN.over]], rest: [['', OWN.last]], evening: [['', OWN.counted]]};
  for (const [id, more] of Object.entries(all)) spoken(moments[ORDER.indexOf(id)]).forEach((e, i) => {
    const is = e.textContent; e.style.minHeight = ''; let most = 0;
    for (const text of new Set([story[id][i], is, ...more.map(w => w[i]).filter(Boolean)])) { e.textContent = text; most = Math.max(most, e.offsetHeight); }
    e.textContent = is; e.style.minHeight = `${most}px`;
  });
}
function speak(fresh) {
  const id = ORDER[now]; if (!id) return; const to = WORDS[id](story[id], app.state);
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
let ticking = 0, arriving = 0;
const spell = t => { const h = Math.floor(t / 60); return [`${h % 12 || 12}:${String(Math.floor(t % 60)).padStart(2, '0')}`, h < 12 ? 'AM' : 'PM']; };
/** Where the phone changes places, it moves first. The time and the words arrive once it stands. */
const roomy = matchMedia('(min-width:1100px) and (min-height:501px)');
/** The clock runs from the time that was to the time that is. */
function runClock(m, from) {
  cancelAnimationFrame(ticking); clearTimeout(arriving); const digits = m.querySelector('[data-clock]'), half = m.querySelector('[data-half]'), to = minutes(m), show = t => { [digits.textContent, half.textContent] = spell(t); };
  if (from === null || from === to) { show(to); return; }
  const go = () => {
    const span = Math.min(1100, 500 + Math.abs(to - from) * 2.4), began = performance.now();
    const step = t => { const k = Math.min(1, Math.max(0, t - began) / span), e = 1 - (1 - k) ** 3; show(Math.round(from + (to - from) * e)); if (k < 1) ticking = requestAnimationFrame(step); };
    ticking = requestAnimationFrame(step);
  };
  show(from); if (roomy.matches) arriving = setTimeout(go, 460); else go();
}
function mark(id) { for (const b of jumps) b.dataset.jump === id ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); }
function show(i) {
  if (i === now) return; const id = ORDER[i], from = now < 0 ? null : minutes(moments[now]);
  keep(); tidy(); now = i; day.dataset.now = i; pin.style.setProperty('--rise', 0);
  moments.forEach((m, k) => m.classList.toggle('is-now', k === i)); lights.forEach((l, k) => l.classList.toggle('is-on', k <= i)); mark(id); tone.content = day.style.backgroundColor = TONES[i];
  runClock(moments[i], from); begin(id, {after: from !== null && roomy.matches ? 320 : 0});
}
/** Tells the moment, or puts it back the way the visitor left it. */
function begin(id, {again = false, after = 0} = {}) {
  if (again) delete kept[id]; given = before(id); const back = left(id, given); if (!back) delete kept[id];
  tidy(); hold(!!back); mine = !!back?.mine;
  if (back) { player.release(); app.set(back.state); return; }
  const told = DAY[id](given); player.play({id, start: told.start, steps: after ? [wait(after), ...told.steps] : told.steps});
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
  if (i >= 0) { held = i; if (i === now) { keep(); begin(id); } else show(i); pin.style.setProperty('--drift', 0); clearTimeout(letGo); letGo = setTimeout(() => { held = null; }, 1600); }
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
/* The ending shows the phone as the visitor left it, or the untouched morning plan. Tapping it goes back there. */
const ending = ['h2', '.hf-lead', '.hf-button'].map(q => $(`.hf-end ${q}`)), ENDING = ending.map(e => e.textContent), picture = $('.od-again');
const latest = () => { if (calm.matches) return null; keep(); return ORDER.findLast(id => left(id, before(id))) ?? null; };
for (const b of $$('[data-try]')) b.addEventListener('click', e => {
  e.preventDefault(); const id = latest(); if (id) { jumpTo(id); return; }
  if (!calm.matches) { held = 0; show(0); clearTimeout(letGo); letGo = setTimeout(() => { held = null; }, 1600); player.release(); app.set(initial()); mine = true; speak(true); }
  hold(true); scrollTo({top: 0, behavior: calm.matches ? 'instant' : 'smooth'}); app.find({act: 'panel', v: 'minutes'})?.focus({preventScroll: true});
});
let drawn = ''; picture.hidden = false;
new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return; const id = latest(), s = id ? kept[id].state : calm.matches ? app.state : initial(), is = JSON.stringify(s);
  (id ? ['Pick up where you left off.', 'The phone is as you left it. Change the plan again, and the rest of the day follows.', 'Back to the phone'] : ENDING).forEach((text, i) => { ending[i].textContent = text; });
  if (is === drawn) return; drawn = is; strip(picture, {start: () => s, steps: [{still: ' '}]}, {look: LOOK});
}, {rootMargin: '500px'}).observe($('.hf-end'));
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
  ENDING[1] = ending[1].textContent = 'The phone at the top of this page works. Change the plan, log a set, write to the coach.'; // Still pictures do not follow the visitor's plan.
  for (const m of moments) { const host = m.querySelector('[data-strip]'); host.hidden = false; strip(host, DAY[m.dataset.moment](before(m.dataset.moment)), {look: LOOK}); }
  if (wanted) $(`#${CSS.escape(wanted)}`)?.scrollIntoView();
} else {
  day.classList.add('is-pinned'); document.body.classList.add('is-pinned-page'); bar.hidden = false; measure(); reserve();
  if (ORDER.includes(wanted) || wanted === 'later') { history.scrollRestoration = 'manual'; if (wanted === 'later') show(ORDER.length - 1); jumpTo(wanted, false); } else follow();
  addEventListener('scroll', soon, {passive: true}); const settle = () => { measure(); reserve(); soon(); }; addEventListener('resize', settle); document.fonts?.ready.then(settle);
}
requestAnimationFrame(() => setTimeout(() => loadPerson()));
