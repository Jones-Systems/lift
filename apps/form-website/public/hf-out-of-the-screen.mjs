// Out of the screen: the important part of each feature leaves the phone, works at full size, and settles back.
// The large part and the phone are one app. Both are drawn from the same state with the same templates, so a tap on either changes both.
import {createApp, createPlayer, calm, figureReady, loadPerson, stand, strip, morph} from './hf-app.mjs';
import {MOVE, ASKS, initial, run, current, clock, suggestions} from './hf-model.mjs';
import {movesFigure, muscleList, changeCard, chart, measures, headline, lightOf, setLine, icon, esc} from './hf-screens.mjs';

const LOOK = {look: 'clay'}, FLIGHT = 720, wide = matchMedia('(min-width:1040px)');
const button = (act, v, label, attrs = '') => `<button type="button" data-act="${act}"${v === undefined ? '' : ` data-v="${esc(v)}"`} ${attrs}>${label}</button>`;
const large = inside => `<div class="a os-a" data-key="a">${inside}</div>`;
const tap = (act, v) => ({tap: {act, v}}), wait = ms => ({wait: ms}), lift = {call: 'lift'};
const lastCard = s => { const i = s.chat.length - 1; return s.chat[i]?.card ? i : -1; };

/* ---------- What each part looks like outside, and where it lives inside ---------- */
const SHORT_LIST = ['back-squat', 'bent-over-row', 'overhead-press', 'push-up', 'romanian-deadlift', 'calf-raise'];
const offered = s => SHORT_LIST.includes(s.move) ? SHORT_LIST : [...SHORT_LIST.slice(0, 5), s.move];
function restPart(s) {
  const n = s.session, item = current(s);
  if (n.phase === 'done') return large(`<p class="os-clock is-word" data-key="big">Done</p><p class="os-next" data-key="next">Every set is logged.</p><div class="os-two" data-key="two">${button('again', undefined, 'Rest once more', 'class="a-main"')}</div>`);
  if (n.phase === 'set') return large(`<p class="os-clock is-word" data-key="big">${esc(item.name)}</p><p class="os-next" data-key="next"><b>Set ${n.set} of ${item.sets}</b> ${esc(setLine({...item, reps: n.reps, lb: n.lb}, s.units))}</p><div class="os-two" data-key="two">${button('log', undefined, `Log set ${n.set}`, 'class="a-main"')}</div>`);
  const same = n.set < item.sets, next = same ? item : s.plan.items[n.move + 1], line = same ? setLine({...item, reps: n.reps, lb: n.lb}, s.units) : setLine(next, s.units);
  return large(`<p class="os-clock" data-key="big" role="timer" aria-label="${Math.ceil(n.left)} seconds of rest left">${clock(n.left)}</p>
    <p class="os-next" data-key="next" role="status"><b>${n.left <= 0 ? 'Ready when you are.' : 'Next'}</b> ${same ? `Set ${n.set + 1} of ${item.sets}` : esc(next.name)}, ${esc(line)}</p><div class="os-two" data-key="two">${button('more-rest', 15, '15 seconds more', 'class="a-quiet"')}${button('next', undefined, same ? `Start set ${n.set + 1}` : `Start ${esc(next.name.toLowerCase())}`, 'class="a-main"')}</div>`);
}
const resting = () => run(initial({clock: '6:55'}), [{act: 'start'}, {act: 'log'}]);
const SCENES = {
  person: {
    screen: 'moves', person: true, fit: 'feet', has: () => true,
    part: s => large(`${movesFigure(s)}<div class="a-turn" data-key="turn">${button('turn', -0.7, icon.turnL, 'class="a-icon" aria-label="Turn left"')}<p>Drag to turn</p>${button('turn', 0.7, icon.turnR, 'class="a-icon" aria-label="Turn right"')}</div>`),
    more: s => large(`${muscleList(s)}<div class="a-pick" data-key="pick" role="group" aria-label="Choose a movement">${offered(s).map(id => button('open-move', id, esc(MOVE[id].name), `class="a-chip" aria-pressed="${s.move === id}" data-key="m-${id}"`)).join('')}</div>`),
    from: g => g.querySelector('.a-moves .a-fig'), anchor: p => p.querySelector('.a-fig'),
    seq: {id: 'os-person', start: () => initial({screen: 'moves', move: 'back-squat', clock: '6:48'}), steps: [
      wait(300), {...lift, still: 'The working muscles, while they work.'}, wait(FLIGHT + 1700), tap('turn', 0.7), wait(650), tap('turn', 0.7), wait(1000), tap('focus', 'Glutes'), {still: 'Tap a name to see just that one.', wait: 2300}, tap('open-move', 'bent-over-row'), {still: 'Any movement, from any side.', wait: 2400},
    ]},
  },
  rest: {
    screen: 'workout', fit: 'text', has: () => true, part: restPart,
    from: g => g.querySelector('.a-rest .a-clock, .a-work h2, .a-done h2'), anchor: p => p.querySelector('.os-clock'), ready: resting,
    seq: {id: 'os-rest', start: resting, steps: [
      wait(400), {...lift, still: 'The rest starts by itself.'}, wait(FLIGHT + 500), {pass: 40, over: 3000}, tap('more-rest', 15), {still: 'Need longer? Add fifteen seconds.', wait: 500}, {pass: 65, over: 4400}, {still: 'Full light: ready when you are.', wait: 400},
    ]},
  },
  coach: {
    screen: 'coach', fit: 'width', has: s => lastCard(s) >= 0,
    part: s => { const i = lastCard(s); return i < 0 ? large('') : large(`<div class="a-coach" data-key="answer-${i}"><p>${esc(s.chat[i].text)}</p>${changeCard(s, s.chat[i], i)}</div>`); },
    more: s => large(`<p class="os-or">${s.chat.length ? 'Say something else' : 'Say it here, or in the phone'}</p><div class="a-chips" data-key="chips">${suggestions(s).map(id => button('ask', id, esc(ASKS[id]), `class="a-chip" data-key="ask-${id}"`)).join('')}</div>`),
    from: g => g.querySelector('.a-log > .a-coach:last-child'), anchor: p => p.querySelector('.a-coach'),
    ready: () => run(initial({screen: 'coach', clock: '6:41'}), [{act: 'ask', v: 'knee'}, {act: 'answer', v: 'knee'}, {act: 'go', v: 'today'}]),
    seq: {id: 'os-coach', start: () => initial({screen: 'coach', clock: '6:41'}), steps: [
      wait(700), tap('ask', 'knee'), {still: 'Say it in your own words.', wait: 1200}, {act: {act: 'answer', v: 'knee'}}, {still: 'The answer is the changed plan itself.', wait: FLIGHT + 2300}, tap('go', 'today'), {still: 'Today’s plan has changed with it.', wait: 1500}, tap('why-card', 1), wait(2200), tap('undo-card', 1), {still: 'Undo, and the plan is as it was.', wait: 900},
    ]},
  },
  chart: {
    screen: 'progress', fit: 'both', has: () => true,
    part: s => large(`${measures(s)}${headline(s)}${chart(s, {big: true})}`),
    from: g => g.querySelector('.a-progress .a-chart'), anchor: p => p.querySelector('.a-chart'),
    seq: {id: 'os-chart', start: () => initial({screen: 'progress', clock: '8:15'}), steps: [
      wait(500), {...lift, still: 'Twelve example weeks.'}, wait(FLIGHT + 900), tap('week', 5), {still: 'A travel week dips, and that is fine.', wait: 1900}, tap('week', 10), wait(1100), tap('measure', 'minutes'), {still: 'Weight, minutes or workouts.', wait: 800},
    ]},
  },
};
/** Where something in the phone will be once the phone stands at its own size again. */
function still(r, frame, up = 0) {
  const now = frame.getBoundingClientRect(), box = frame.offsetParent.getBoundingClientRect(), k = now.width / frame.offsetWidth || 1;
  return {left: box.left + frame.offsetLeft + (r.left - now.left) / k, top: box.top + frame.offsetTop + up + (r.top - now.top) / k, width: r.width / k, height: r.height / k};
}
const among = (box, {act, v}) => [...box.querySelectorAll(`[data-act="${act}"]`)].find(b => v === undefined || b.dataset.v === String(v));

/* ---------- One scene: a phone, its large part, and the way between them ---------- */
function createScene(root) {
  const id = root.dataset.scene, is = SCENES[id], q = x => root.querySelector(x), stage = q('[data-stage]'), slot = q('.os-slot'), part = q('[data-part]'), more = q('[data-more]'), bar = q('[data-controls]'), say = q('[data-say]'), liftButton = q('[data-lift]');
  let where = 'in', landing = 0, active = false, mine = false, kept = false;
  const app = createApp(q('[data-app]'), {state: is.seq.start(), figure: LOOK, onUse: () => take()});
  const outside = () => where === 'leaving' || where === 'out';

  /** The demonstration taps whichever of the two is really there: the part outside if it is out, otherwise the phone. */
  const shared = Object.create(app, {glass: {value: stage}, find: {value: a => (where !== 'in' && among(part, a)) || (where !== 'in' && more && among(more, a)) || among(app.glass, a)}});
  const player = createPlayer(shared, {onState: status => { bar.dataset.status = status; words(status); }, onCall: () => liftOut()});
  function words(status) {
    const showing = status === 'playing' || status === 'paused', n = app.state.session;
    say.textContent = id === 'rest' ? (showing ? 'Shown faster than real time.' : n.phase === 'rest' && n.left > 0 ? 'Now in real time.' : 'Start the set when you like.') : status === 'playing' ? 'Showing how it works. Tap anything to take over.' : status === 'paused' ? 'Paused. Everything still works.' : 'Yours to try, here or in the phone.';
  }
  /** A real tap or key: the demonstration stops where it is, and everything keeps working. */
  function take() { mine = true; player.release(); words(player.status); }

  function show(s, action) {
    const had = document.activeElement !== document.body && (part.contains(document.activeElement) || more?.contains(document.activeElement)) ? document.activeElement : null;
    if (!is.has(s) && where !== 'in') land(true);
    morph(part, is.part(s)); if (more) morph(more, is.more(s));
    if (had && !had.isConnected) (part.querySelector('.a-main') ?? part.querySelector('button') ?? liftButton).focus({preventScroll: true});
    if (id === 'rest') { root.style.setProperty('--light', s.session.phase === 'rest' ? lightOf(s.session).toFixed(3) : '1'); if (player.status !== 'playing') words(player.status); }
    if (is.person && outside() && action?.act !== 'turn') figureOut();
    liftButton.hidden = !is.has(s);
    if (id === 'coach' && action?.act === 'answer' && is.has(s) && active) liftOut();
  }
  const figureOut = () => { if (active) carry(() => stand(part.querySelector('[data-fig]'), LOOK)); };
  /** One person, not two: the pose and the side you turned them to go along from one place to the other. */
  function carry(move) { const f = figureReady(), was = f?.host, {t, yaw} = was ?? {}; move(); if (was && f.host && f.host !== was && f.host.o.move === was.o.move && f.host.o.mode === was.o.mode) { f.host.t = t; f.host.yaw = yaw; f.paint?.(); } }

  /** On a narrow screen the rest and the chart have the phone below them. It stands higher while it is whole. */
  const sinks = () => !wide.matches && (id === 'rest' || id === 'chart');
  function room() {
    if (!sinks()) return; const phone = q('.os-phone'), row = q('.os-bar'), up = phone.offsetTop - slot.offsetTop;
    root.style.setProperty('--rise', up); root.style.setProperty('--drop', slot.offsetTop + phone.offsetHeight + 12 - row.offsetTop);
  }
  /** Where the large part would have to be, and how small, to sit exactly on its place in the phone, once the phone stands in its own place again. */
  function home() {
    const from = is.from(app.glass) ?? app.glass, words = document.createRange(); words.selectNodeContents(from);
    const r = still((is.fit === 'text' ? words : from).getBoundingClientRect(), q('.hf-phone'), sinks() ? slot.offsetTop - q('.os-phone').offsetTop : 0), base = slot.getBoundingClientRect(), a = is.anchor(part); if (!a || !r.width) return 'translate(0px,0px) scale(.6)';
    let x = 0, y = 0; for (let n = a; n && n !== part; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    const w = a.offsetWidth, h = a.offsetHeight, feet = is.fit === 'feet', k = feet ? Math.min(r.width / w, r.height / h) : r.width / w;
    const left = feet ? r.left + r.width / 2 - k * (x + w / 2) : r.left - k * x, top = feet ? r.top + r.height - k * (y + h) : is.fit === 'text' ? r.top + r.height / 2 - k * (y + h / 2) : r.top - (is.fit === 'both' ? r.height / h : k) * y;
    return `translate(${(left - base.left).toFixed(1)}px,${(top - base.top).toFixed(1)}px) scale(${k.toFixed(4)}, ${(is.fit === 'both' ? r.height / h : k).toFixed(4)})`;
  }
  const at = to => { where = to; root.dataset.where = to; slot.inert = to === 'in'; };
  const atHome = () => { if (app.state.screen !== is.screen) app.dispatch({act: 'go', v: is.screen}); };
  function liftOut(now = calm.matches) {
    if (outside() || !is.has(app.state)) return; clearTimeout(landing);
    if (where === 'in') { atHome(); room(); part.style.transition = 'none'; part.style.transform = home(); part.getBoundingClientRect(); part.style.transition = ''; }
    at(now ? 'out' : 'leaving'); if (is.person) { app.live = false; figureOut(); }
    part.style.transform = now ? '' : 'translate(0px,0px) scale(1, 1)';
    if (!now) landing = setTimeout(() => { at('out'); part.style.transform = ''; }, FLIGHT + 40);
  }
  function land(now = calm.matches) {
    if (where === 'in' || (where === 'returning' && !now)) return; clearTimeout(landing);
    if (slot.contains(document.activeElement)) liftButton.focus({preventScroll: true});
    const done = () => { at('in'); part.style.transform = ''; carry(() => { app.live = active; if (active) app.showPerson(); }); };
    if (now) { done(); return; }
    atHome(); at('returning'); part.style.transform = home(); landing = setTimeout(done, FLIGHT + 40);
  }

  /* Taps, keys and pointing at the large part go to the same app as the phone. */
  function use(b) {
    const {act, v} = b.dataset; if (act === 'again') { app.set(is.ready()); return; }
    if (act === 'ask') { land(true); atHome(); }
    app.dispatch({act, v}); if (act === 'undo-card' && app.state.screen !== 'today') app.dispatch({act: 'go', v: 'today'});
  }
  for (const box of [slot, more]) box?.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; if (e.isTrusted) take(); use(b); });
  slot.addEventListener('keydown', e => {
    const group = e.target.closest('[data-rove]'), step = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (!step) return;
    if (group) { const all = [...group.querySelectorAll('button')], to = all[all.indexOf(e.target) + step]; if (to) { e.preventDefault(); take(); use(to); to.focus({preventScroll: true}); } }
    else if (is.person) { e.preventDefault(); take(); app.dispatch({act: 'turn', v: step * 0.35}); }
  });
  let grabbed = null;
  slot.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') take(); else grabbed = e.clientX; });
  slot.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') { if (grabbed !== null && Math.abs(e.clientX - grabbed) > 8 && e.target.closest('[data-fig]')) { grabbed = null; take(); } return; }
    const b = e.target.closest('.a-chart button'); if (b && (e.movementX || e.movementY) && app.state.week !== Number(b.dataset.v)) { take(); use(b); }
  });
  liftButton.addEventListener('click', () => { player.release(); kept = outside(); if (kept) land(); else liftOut(); });
  bar.addEventListener('click', e => {
    const what = e.target.closest('[data-ctl]')?.dataset.ctl; if (!what) return;
    if (what === 'toggle' && player.status === 'playing') player.pause(); else if (what === 'toggle' && player.status === 'paused') player.resume(); else { mine = false; kept = false; player.play(is.seq); }
  });

  app.listen(show); show(app.state, null); room(); addEventListener('resize', room); document.fonts?.ready.then(room); words('idle'); bar.hidden = false; slot.inert = true;
  if (calm.matches) { bar.hidden = true; app.set((is.ready ?? is.seq.start)()); liftOut(true); if (id === 'coach') app.dispatch({act: 'go', v: 'today'}); const pictures = q('[data-strip]'); pictures.hidden = false; strip(pictures, is.seq, {look: LOOK}); }
  return {
    root, stage, id, app, get where() { return where; },
    /** The scene is well in view: its part comes out, and shows itself once unless the visitor has already used it. */
    enter() {
      active = true; player.visible = true; kept = false;
      if (is.person && outside()) figureOut(); else app.live = true;
      if (calm.matches) return;
      if (mine) liftOut(); else player.play(is.seq);
    },
    /** The scene leaves: whatever was going on ends, and the part goes home. */
    leave() { active = false; player.release(); app.live = false; if (!calm.matches) land(); },
    /** The keyboard came in. If nothing is on its way out already, bring the part out. */
    bring() { if (where === 'in' && !kept && player.status !== 'playing' && player.status !== 'paused') liftOut(); },
  };
}

/* ---------- Which scene is live: the one most in view, or the one the keyboard is in ---------- */
document.body.classList.add('is-ready');
const scenes = [...document.querySelectorAll('[data-scene]')].map(createScene), seen = new Map();
let now = null, coming = 0;
function choose() {
  clearTimeout(coming);
  const at = document.activeElement?.matches(':focus-visible') ? scenes.find(x => x.root.contains(document.activeElement)) : null, tall = innerHeight, of = x => seen.get(x) ?? {height: 0, share: 0};
  const best = at && of(at).share > 0.12 ? at : scenes.reduce((a, b) => of(b).height > of(a).height ? b : a), view = of(best);
  const well = at === best || view.height > tall * 0.78 || view.share > 0.86, enough = well || view.height > tall * 0.5 || view.share > 0.6;
  if (now && now !== best && (enough || of(now).share < 0.2) || now && of(now).share < 0.08) { now.leave(); now = null; }
  if (now === best || !enough) return;
  coming = setTimeout(() => { if (scenes.some(x => x.where === 'returning')) { coming = setTimeout(choose, 160); return; } now = best; best.enter(); }, at === best ? 60 : well ? 260 : 800);
}
/* The address can open the page at one scene: ?show=person, rest, coach or chart. */
const wanted = scenes.find(x => x.id === new URLSearchParams(location.search).get('show'));
if (wanted) wanted.root.scrollIntoView({behavior: 'instant', block: 'start'});
const watch = new IntersectionObserver(list => { for (const e of list) seen.set(scenes.find(x => x.stage === e.target), {height: e.intersectionRect.height, share: e.intersectionRatio}); choose(); }, {threshold: Array.from({length: 41}, (_, i) => i / 40)});
for (const x of scenes) { watch.observe(x.stage); x.root.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; if (now === x) x.bring(); else choose(); }); }
document.querySelector('[data-again]').addEventListener('click', e => { e.preventDefault(); scrollTo({top: 0, behavior: calm.matches ? 'auto' : 'smooth'}); });
/* The still picture shows the lowest point of the movement, in ordinary clothes. The live person takes over from there, and the muscles color in. */
loadPerson().then(f => { const h = f?.host; if (!h || calm.matches || h.o.mode !== 'play') return; h.t = 0.42; if (h.o.muscles) h.show = 0; f.paint(); });
