// Out of the screen: the important part of each feature leaves the phone, works at full size, and settles back.
// The large part and the phone are one app. Both are drawn from the same state with the same templates, so a tap on either changes both.
import {createApp, createPlayer, calm, figureReady, loadPerson, stand, strip, morph} from './hf-app.mjs';
import {MOVE, ASKS, initial, run, current, upNext, lower, setWord, clock, suggestions} from './hf-model.mjs';
import {movesFigure, muscleList, changeCard, chart, measures, headline, lightOf, setLine, icon, esc} from './hf-screens.mjs';

const LOOK = {look: 'clay'}, FLIGHT = 720, wide = matchMedia('(min-width:1000px)');
const button = (act, v, label, attrs = '') => `<button type="button" data-act="${act}"${v === undefined ? '' : ` data-v="${esc(v)}"`} ${attrs}>${label}</button>`;
const large = inside => `<div class="a os-a" data-key="a">${inside}</div>`;
const tap = (act, v) => ({tap: {act, v}}), wait = ms => ({wait: ms}), lift = {call: 'lift'};
/* A demonstration ends by showing the way back. After a breath the part comes out once more, so the large place is not left empty. */
const thereAndBack = [{call: 'land'}, wait(FLIGHT + 1150), lift, wait(FLIGHT + 100)];
/** The coach's latest answer, with or without a changed plan. */
const lastAnswer = s => { const i = s.chat.length - 1; return s.chat[i]?.who === 'coach' ? i : -1; };

/* ---------- What each part looks like outside, and where it lives inside ---------- */
const SHORT_LIST = ['back-squat', 'bent-over-row', 'overhead-press', 'push-up', 'romanian-deadlift', 'calf-raise'];
const offered = s => SHORT_LIST.includes(s.move) ? SHORT_LIST : [...SHORT_LIST.slice(0, 5), s.move];
function restPart(s) {
  const n = s.session, item = current(s);
  if (n.phase === 'done') return large(`<p class="os-clock is-word" data-key="big">Done</p><p class="os-next" data-key="next">Every set is logged.</p><div class="os-two" data-key="two">${button('again', undefined, 'Rest once more', 'class="a-main"')}</div>`);
  if (n.phase === 'set') return large(`<p class="os-clock is-word" data-key="big">${esc(item.name)}</p><p class="os-next" data-key="next"><b>Set ${n.set} of ${item.sets}</b> ${esc(setLine({...item, reps: n.reps, lb: n.lb}, s.units))}</p><div class="os-two" data-key="two">${button('log', undefined, `Log set ${n.set}`, 'class="a-main"')}</div>`);
  /* The next set comes from the plan as it is now, exactly as in the phone. */
  const at = upNext(s), to = at && s.plan.items[at.move], last = to && n.logged.filter(x => x.id === to.id).at(-1);
  const next = !at ? 'Every set is done.' : `${last ? `${to.id === n.logged.at(-1).id ? 'Set' : `${esc(to.name)}, set`} ${at.set} of ${to.sets}` : `${esc(to.name)}, ${setWord(to.sets)}`}, ${esc(setLine(last ? {...to, reps: last.reps, lb: last.lb} : to, s.units))}`;
  return large(`<p class="os-clock" data-key="big" role="timer" aria-label="${Math.ceil(n.left)} seconds of rest left">${clock(n.left)}</p>
    <p class="os-next" data-key="next" role="status"><b>${n.left <= 0 ? 'Ready when you are.' : at ? 'Next' : ''}</b> ${next}</p><div class="os-two" data-key="two">${button('more-rest', 15, '15 seconds more', 'class="a-quiet"')}${button('next', undefined, !at ? 'Finish' : last ? `Start set ${at.set}` : `Start ${esc(lower(to.name))}`, 'class="a-main"')}</div>`);
}
const resting = () => run(initial({clock: '6:55'}), [{act: 'start'}, {act: 'log'}]);
const SCENES = {
  person: {
    screen: 'moves', person: true, fit: 'feet', has: () => true,
    part: s => large(`${movesFigure(s)}<div class="a-turn" data-key="turn">${button('turn', -0.7, icon.turnL, 'class="a-icon" aria-label="Turn left"')}<p>Drag to turn</p>${button('turn', 0.7, icon.turnR, 'class="a-icon" aria-label="Turn right"')}</div>`),
    more: s => large(`${muscleList(s)}<div class="a-pick" data-key="pick" role="group" aria-label="Choose a movement">${offered(s).map(id => button('open-move', id, esc(MOVE[id].name), `class="a-chip" aria-pressed="${s.move === id}" data-key="m-${id}"`)).join('')}</div>`),
    from: g => g.querySelector('.a-moves .a-fig'), anchor: p => p.querySelector('.a-fig'),
    seq: {id: 'os-person', start: () => initial({screen: 'moves', move: 'back-squat', clock: '6:48'}), steps: [
      wait(200), {...lift, still: 'The working muscles, while they work.'}, wait(FLIGHT + 1700), tap('turn', 0.7), wait(650), tap('turn', 0.7), wait(1000), tap('focus', 'Glutes'), {still: 'Tap a name to see just that one.', wait: 2300}, tap('open-move', 'bent-over-row'), {still: 'Any movement, from any side.', wait: 2400},
    ]},
  },
  rest: {
    screen: 'workout', fit: 'text', has: () => true, part: restPart,
    from: g => g.querySelector('.a-rest .a-clock, .a-work h2, .a-done h2'), anchor: p => p.querySelector('.os-clock'), ready: resting,
    seq: {id: 'os-rest', start: resting, steps: [
      wait(200), {...lift, still: 'The rest starts by itself.'}, wait(FLIGHT + 500), {pass: 40, over: 3000}, tap('more-rest', 15), {still: 'Need longer? Add fifteen seconds.', wait: 500}, {pass: 65, over: 4400}, {still: 'Full light: ready when you are.', wait: 1500}, ...thereAndBack,
    ]},
  },
  coach: {
    screen: 'coach', fit: 'width', has: s => lastAnswer(s) >= 0,
    part: s => { const i = lastAnswer(s); return i < 0 ? large('') : large(`<div class="a-coach" data-key="answer-${i}"><p>${esc(s.chat[i].text)}</p>${s.chat[i].card ? changeCard(s, s.chat[i], i) : ''}</div>`); },
    more: s => large(`<p class="os-or">${s.chat.length ? 'Say something else' : 'Say it here, or in the phone'}</p><form class="a-write" data-key="write"><label class="hf-sr" for="os-say">Write to your coach</label><input id="os-say" name="say" type="text" autocomplete="off" maxlength="120" placeholder="Write here"><button type="submit" class="a-icon a-send" aria-label="Send">${icon.send}</button></form><div class="a-chips" data-key="chips">${suggestions(s).map(id => button('ask', id, esc(ASKS[id]), `class="a-chip" data-key="ask-${id}"`)).join('')}</div>`),
    from: g => g.querySelector('.a-log > .a-coach:last-child'), anchor: p => p.querySelector('.a-coach'),
    ready: () => run(initial({screen: 'coach', clock: '6:41'}), [{act: 'ask', v: 'knee'}, {act: 'answer', v: 'knee'}, {act: 'go', v: 'today'}]),
    seq: {id: 'os-coach', start: () => initial({screen: 'coach', clock: '6:41'}), steps: [
      wait(100), tap('ask', 'knee'), {still: 'Say it in your own words.', wait: 350}, {act: {act: 'answer', v: 'knee'}}, {still: 'The answer is the changed plan itself.', wait: FLIGHT + 2300}, tap('go', 'today'), {still: 'Today’s plan has changed with it.', wait: 1700}, ...(wide.matches ? [tap('why-card', 1), wait(2400)] : []), tap('undo-card', 1), {still: 'Undo, and the plan is as it was.', wait: 1600}, {call: 'land'}, wait(FLIGHT + 700), tap('ask', 'short'), wait(350), {act: {act: 'answer', v: 'short'}}, {still: 'Short of time? The plan fits that too.', wait: FLIGHT + 300},
    ]},
  },
  chart: {
    screen: 'progress', fit: 'both', has: () => true,
    part: s => large(`${measures(s)}${headline(s)}${chart(s, {big: true})}`),
    from: g => g.querySelector('.a-progress .a-chart'), anchor: p => p.querySelector('.a-chart'),
    seq: {id: 'os-chart', start: () => initial({screen: 'progress', clock: '8:15'}), steps: [
      wait(200), {...lift, still: 'Twelve example weeks.'}, wait(FLIGHT + 900), tap('week', 5), {still: 'A travel week dips, and that is fine.', wait: 1900}, tap('week', 10), wait(1100), tap('measure', 'minutes'), {still: 'Weight, minutes or workouts.', wait: 1900}, ...thereAndBack,
    ]},
  },
};
/** How much smaller a person with a bar has to be drawn, so that the whole bar stays in the picture from every side. */
const rooms = new Map();
function barRoom(f, o, yaw, W, H) {
  const track = f.track(o); if (!track.bar || o.bare || !W || !H) return 1;
  const key = `${track.id} ${yaw.toFixed(3)} ${W} ${H}`, known = rooms.get(key); if (known) return known;
  const [front, high, near] = f.view(o), now = f.fit(track, o.bare, yaw, high, W, H), size = Math.min(now.scale, f.fit(track, o.bare, front, high, W, H).scale * 1.12) * near;
  const {balls, c} = f.reach(track, o.bare), cy = Math.cos(yaw), sy = Math.sin(yaw), far = 3.68 * H / size, middle = (now.box[0] + now.box[1]) / 2; let need = 1;
  for (const [bx, , bz, r, wide] of balls) {
    if (!wide) continue; const at = x => { const z = bz - c[2]; return ((x - c[0]) * cy - z * sy) * far / (far - (x - c[0]) * sy - z * cy); };
    need = Math.max(need, (Math.abs(at(bx) - middle) + r * Math.abs(sy) + 0.04) * size / (W * 0.43), Math.abs(at(Math.sign(bx) * 0.8) - middle) * size / (W * 0.475));
  }
  if (rooms.size > 800) rooms.clear(); rooms.set(key, 1 / need); return 1 / need;
}
/** Where something in the phone will be once the phone stands at its own size again. */
function still(r, frame, up = 0) {
  const now = frame.getBoundingClientRect(), box = frame.offsetParent.getBoundingClientRect(), k = now.width / frame.offsetWidth || 1;
  return {left: box.left + frame.offsetLeft + (r.left - now.left) / k, top: box.top + frame.offsetTop + up + (r.top - now.top) / k, width: r.width / k, height: r.height / k};
}
const among = (box, {act, v}) => [...box.querySelectorAll(`[data-act="${act}"]`)].find(b => v === undefined || b.dataset.v === String(v));

/* ---------- One scene: a phone, its large part, and the way between them ---------- */
function createScene(root) {
  const id = root.dataset.scene, is = SCENES[id], q = x => root.querySelector(x), stage = q('[data-stage]'), slot = q('.os-slot'), part = q('[data-part]'), more = q('[data-more]'), bar = q('[data-controls]'), say = q('[data-say]'), liftButton = q('[data-lift]');
  let where = 'in', landing = 0, turn = 0, active = false, mine = false, kept = false;
  const app = createApp(q('[data-app]'), {state: is.seq.start(), figure: LOOK, onUse: () => take()});
  const outside = () => where === 'leaving' || where === 'out';

  /** The demonstration taps whichever of the two is really there: the part outside if it is out, otherwise the phone. */
  const shared = Object.create(app, {glass: {value: stage}, find: {value: a => (where !== 'in' && among(part, a)) || (where !== 'in' && more && among(more, a)) || among(app.glass, a)}});
  const player = createPlayer(shared, {onState: status => { bar.dataset.status = status; words(status); }, onCall: way => way === 'land' ? land() : liftOut()});
  function words(status) {
    const showing = status === 'playing' || status === 'paused', n = app.state.session;
    say.textContent = id === 'rest' ? (showing ? 'Shown faster than real time.' : n.phase === 'set' ? 'Log the set when it is done.' : n.phase === 'done' ? 'Replay shows the rest again.' : n.left > 0 ? 'Now in real time.' : 'Start the set when you like.') : status === 'playing' ? 'Showing how it works. Tap anything to take over.' : status === 'paused' ? 'Paused. Everything still works.' : 'Yours to try, here or in the phone.';
  }
  /** A real tap or key: the demonstration stops where it is, and everything keeps working. */
  function take() { mine = true; player.release(); words(player.status); }

  function show(s, action) {
    const had = document.activeElement !== document.body && (part.contains(document.activeElement) || more?.contains(document.activeElement)) ? document.activeElement : null;
    if (!is.has(s) && where !== 'in') land(true);
    morph(part, is.part(s)); if (more) morph(more, is.more(s));
    if (had && !had.isConnected) (part.querySelector('.a-main') ?? part.querySelector('button') ?? liftButton).focus({preventScroll: true});
    if (id === 'rest') { root.style.setProperty('--light', s.session.phase === 'rest' ? lightOf(s.session).toFixed(3) : '1'); if (player.status !== 'playing') words(player.status); }
    if (is.person && where !== 'in' && !app.live && action?.act !== 'turn') figureOut();
    liftButton.hidden = !is.has(s);
    if (id === 'coach' && action?.act === 'answer' && is.has(s) && active) liftOut();
  }
  const figureOut = () => { if (active) carry(() => stand(part.querySelector('[data-fig]'), LOOK)); };
  /** One person, not two: the pose and the side you turned them to go along from one place to the other. */
  function carry(move) { const f = figureReady(), was = f?.host, {t, yaw, goal, swing, spin} = was ?? {}; move(); if (was && f.host && f.host !== was && f.host.o.move === was.o.move && f.host.o.mode === was.o.mode) { Object.assign(f.host, {t, yaw, goal, swing, spin}); f.paint?.(); } }
  /** Goes on once the person is really drawn in the new place. Until then the old place stays in view, so there is never a gap and never a second person. */
  function drawn(host, then) {
    const mark = ++turn; let frames = 0;
    const look = () => { if (mark !== turn) return; if (figureReady()?.host?.el === host && (!host.classList.contains('is-live') || host.querySelector(':scope > .hf-fig-still')) && (frames += 1) < 40) { requestAnimationFrame(look); return; } then(); };
    look();
  }
  const clearFigure = host => { host.querySelector(':scope > .hf-fig-still')?.remove(); host.classList.remove('is-live'); };
  /** How large the person is drawn in a box, and how high the middle of the movement stands in it. */
  function framing(el) {
    const f = figureReady(); if (!f?.host) return null;
    try {
      const o = f.host.o, W = el.offsetWidth, H = el.offsetHeight, track = f.track(o), [front, high, near] = f.view(o), now = f.fit(track, o.bare, f.host.yaw, high, W, H), size = Math.min(now.scale, f.fit(track, o.bare, front, high, W, H).scale * 1.12), tall = (now.box[3] - now.box[2]) * size;
      return {size: size * near * barRoom(f, o, f.host.yaw, W, H), middle: H * 0.032 + Math.max(0, H - tall - H * 0.055) * 0.26 + tall / 2};
    } catch { return null; }
  }

  /** On a narrow screen the rest and the chart have the phone below them. It stands higher while it is whole. */
  const sinks = () => !wide.matches && (id === 'rest' || id === 'chart');
  /** On a tablet it stands in the middle of the space that came free, not at its top. */
  const rise = () => sinks() ? Math.round((q('.os-phone').offsetTop - slot.offsetTop) * (innerWidth < 600 ? 1 : 0.55)) : 0;
  function room() {
    if (sinks()) root.style.setProperty('--rise', rise());
  }
  /** Where the large part would have to be, and how small, to sit exactly on its place in the phone, once the phone stands in its own place again. */
  function home() {
    const from = is.from(app.glass) ?? app.glass, words = document.createRange(); words.selectNodeContents(from);
    const r = still((is.fit === 'text' ? words : from).getBoundingClientRect(), q('.hf-phone'), -rise()), base = slot.getBoundingClientRect(), a = is.anchor(part); if (!a || !r.width) return 'translate(0px,0px) scale(.6)';
    let x = 0, y = 0; for (let n = a; n && n !== part; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    const w = a.offsetWidth, h = a.offsetHeight, feet = is.fit === 'feet', inside = feet && framing(from), out = inside && framing(a), k = out ? inside.size / out.size : feet ? r.height / h : r.width / w;
    const left = feet ? r.left + r.width / 2 - k * (x + w / 2) : r.left - k * x, top = feet ? r.top + r.height - (out ? inside.middle : 0) - k * (y + h - (out ? out.middle : 0)) : is.fit === 'text' ? r.top + r.height / 2 - k * (y + h / 2) : r.top - (is.fit === 'both' ? r.height / h : k) * y;
    return `translate(${(left - base.left).toFixed(1)}px,${(top - base.top).toFixed(1)}px) scale(${k.toFixed(4)}, ${(is.fit === 'both' ? r.height / h : k).toFixed(4)})`;
  }
  const at = to => { where = to; root.dataset.where = to; slot.inert = to === 'in'; }, shown = () => root.dataset.where;
  const atHome = () => { if (app.state.screen !== is.screen) app.dispatch({act: 'go', v: is.screen}); };
  function liftOut(now = calm.matches) {
    if (outside() || !is.has(app.state)) return; clearTimeout(landing); turn += 1;
    const go = () => { at('leaving'); part.style.transform = 'translate(0px,0px) scale(1, 1)'; landing = setTimeout(() => { at('out'); part.style.transform = ''; }, FLIGHT + 40); };
    if (where === 'in') { atHome(); room(); part.style.transition = 'none'; part.style.transform = now ? '' : home(); part.getBoundingClientRect(); part.style.transition = ''; }
    where = now ? 'out' : 'leaving'; if (is.person) { app.live = false; figureOut(); }
    if (now) { at('out'); part.style.transform = ''; } else if (is.person && shown() === 'in') drawn(part.querySelector('[data-fig]'), go); else go();
  }
  function land(now = calm.matches) {
    if (where === 'in' || (where === 'returning' && !now)) return; clearTimeout(landing); turn += 1;
    if (slot.contains(document.activeElement)) liftButton.focus({preventScroll: true});
    const settled = () => { at('in'); part.style.transform = ''; app.live = active; };
    const done = () => {
      const f = is.person && figureReady(), place = f && is.from(app.glass); if (!place || (!active && f.host?.el !== part.querySelector('[data-fig]'))) { settled(); return; }
      if (f.host?.el !== place) clearFigure(place); carry(() => { app.live = true; }); drawn(place, settled);
    };
    if (now || shown() === 'in') { done(); return; }
    atHome(); at('returning'); part.style.transform = home(); landing = setTimeout(done, FLIGHT + 40);
  }

  /* Taps, keys and pointing at the large part go to the same app as the phone. */
  function use(b) {
    const {act, v} = b.dataset; if (act === 'again') { app.set(is.ready()); return; }
    if (act === 'ask') { talk({act, v}); return; }
    app.dispatch({act, v}); if (act === 'undo-card' && app.state.screen !== 'today') app.dispatch({act: 'go', v: 'today'});
  }
  /** Something new to the coach: the old answer goes back, and the new one comes out of the phone. */
  function talk(action) { land(true); atHome(); app.dispatch(action); }
  more?.addEventListener('submit', e => { e.preventDefault(); const input = e.target.elements.say, v = input.value.trim(); if (!v) { input.focus(); return; } take(); input.value = ''; if (!wide.matches) input.blur(); talk({act: 'say', v}); });
  more?.addEventListener('input', () => take());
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
for (const x of document.querySelectorAll('[data-plain]')) x.hidden = true;
for (const x of document.querySelectorAll('[data-live]')) x.hidden = false;
document.querySelector('[data-again]').addEventListener('click', e => { e.preventDefault(); scrollTo({top: 0, behavior: calm.matches ? 'auto' : 'smooth'}); });
/* The still picture shows the lowest point of the movement, in ordinary clothes. The live person takes over from there, and the muscles color in. */
loadPerson().then(f => {
  if (f) { const paint = f.paint.bind(f); f.paint = full => { const h = f.host; if (h?.el.closest('#person')) h.o.zoom = h.o.mode === 'rest' ? 1 : barRoom(f, h.o, h.yaw, h.el.offsetWidth, h.el.offsetHeight); return paint(full); }; }
  const h = f?.host; if (!h || calm.matches || h.o.mode !== 'play') return; h.t = 0.42; if (h.o.muscles) h.show = 0; f.paint();
});
