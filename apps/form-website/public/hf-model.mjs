// The example app behind the hero demonstrations: one plan, one workout, one conversation and one history, as pure functions.
// Taps, scripted demonstrations and still pictures all go through `reduce`, so what plays by itself is what a visitor can do.
// Everything here is a fictional example. Nothing is stored or sent.

export const MOVE = {
  'back-squat': {name: 'Back squat', cue: 'Sit down between your feet.', main: ['Quads', 'Glutes'], help: ['Inner thighs'], reps: 10, lb: 90},
  'bench-press': {name: 'Bench press', cue: 'Lower the bar with control.', main: ['Chest', 'Triceps'], help: ['Front shoulders'], reps: 10, lb: 65},
  'bent-over-row': {name: 'Bent-over row', cue: 'Pull toward your belly.', main: ['Lats', 'Mid back'], help: ['Rear shoulders', 'Biceps'], reps: 12, lb: 65},
  'romanian-deadlift': {name: 'Romanian deadlift', cue: 'Send your hips back.', main: ['Hamstrings', 'Glutes'], help: ['Lower back'], reps: 10, lb: 95},
  'calf-raise': {name: 'Calf raise', cue: 'Rise, pause, then lower.', main: ['Calves'], help: [], reps: 12, lb: 15, each: true},
  'reverse-lunge': {name: 'Reverse lunge', cue: 'Drop straight down.', main: ['Quads', 'Glutes'], help: ['Hamstrings'], reps: 8, lb: 15, each: true},
  'push-up': {name: 'Push-up', cue: 'Keep one long line.', main: ['Chest', 'Triceps'], help: ['Front shoulders'], reps: 10, lb: 0},
  'biceps-curl': {name: 'Biceps curl', cue: 'Lower slower than you lift.', main: ['Biceps'], help: ['Forearms'], reps: 10, lb: 15, each: true},
  'lateral-raise': {name: 'Lateral raise', cue: 'Stop at shoulder height.', main: ['Side shoulders'], help: ['Upper traps'], reps: 12, lb: 8, each: true},
  'overhead-press': {name: 'Overhead press', cue: 'Ribs down, legs still.', main: ['Front shoulders', 'Triceps'], help: ['Upper traps'], reps: 8, lb: 45},
};
export const MOVE_IDS = Object.keys(MOVE);
export const TIMES = [15, 25, 35, 45];
export const PLACES = {gym: {name: 'Gym', at: 'at the gym'}, home: {name: 'Home, dumbbells', at: 'at home'}, hotel: {name: 'Hotel room', at: 'in a hotel room'}};
export const SORE = {none: {name: 'Nothing', says: 'nothing sore'}, knee: {name: 'Knee', says: 'sore knee'}, shoulder: {name: 'Shoulder', says: 'sore shoulder'}, back: {name: 'Back', says: 'sore back'}};

const LISTS = {
  gym: {
    none: ['back-squat', 'bench-press', 'bent-over-row', 'romanian-deadlift', 'calf-raise'],
    knee: ['romanian-deadlift', 'bench-press', 'bent-over-row', 'lateral-raise', 'calf-raise'],
    shoulder: ['reverse-lunge', 'biceps-curl', 'bent-over-row', 'romanian-deadlift', 'calf-raise'],
    back: ['reverse-lunge', 'bench-press', 'biceps-curl', 'lateral-raise', 'calf-raise'],
  },
  home: {
    none: ['reverse-lunge', 'push-up', 'biceps-curl', 'lateral-raise', 'calf-raise'],
    knee: ['calf-raise', 'push-up', 'biceps-curl', 'lateral-raise'],
    shoulder: ['reverse-lunge', 'biceps-curl', 'calf-raise'],
    back: ['reverse-lunge', 'push-up', 'biceps-curl', 'lateral-raise', 'calf-raise'],
  },
  hotel: {none: ['reverse-lunge', 'push-up', 'calf-raise'], knee: ['push-up', 'calf-raise'], shoulder: ['reverse-lunge', 'calf-raise'], back: ['reverse-lunge', 'push-up', 'calf-raise']},
};
/** Which movement steps in for which, so a change can be read as a swap. */
const STANDS_IN = {
  'gym>knee': {'romanian-deadlift': 'back-squat'},
  'gym>shoulder': {'reverse-lunge': 'back-squat', 'biceps-curl': 'bench-press'},
  'gym>back': {'reverse-lunge': 'back-squat', 'biceps-curl': 'bent-over-row'},
};
const MOST_SETS = 4, WARM_UP = 3, PER_SET = 2.5;
/** Three minutes to warm up, then two and a half for each set with its rest. */
export const minutesFor = sets => Math.floor(WARM_UP + PER_SET * sets);
const setsIn = minutes => Math.ceil((minutes - WARM_UP) / PER_SET - 0.001);

export const BASE = {minutes: 35, place: 'gym', sore: 'none'};
export function buildPlan({minutes, place, sore}) {
  const list = LISTS[place][sore], keep = list.slice(0, minutes <= 25 ? 3 : 5), total = Math.min(setsIn(minutes), keep.length * MOST_SETS);
  const items = keep.map((id, i) => ({id, ...MOVE[id], lb: place === 'hotel' ? 0 : MOVE[id].lb, sets: Math.floor(total / keep.length) + (i < total % keep.length ? 1 : 0)}));
  return {minutes: minutesFor(total), asked: minutes, place, sore, items, sets: total, title: keep.length < 3 ? 'A short one today' : 'Full-body strength'};
}
/** What is different between two plans, movement by movement, so each change can be shown where it happened. */
export function compare(before, after) {
  const was = Object.fromEntries(before.items.map(x => [x.id, x])), stands = STANDS_IN[`${after.place}>${after.sore}`] ?? {}, rows = {};
  for (const x of after.items) {
    if (!was[x.id]) rows[x.id] = stands[x.id] && was[stands[x.id]] ? `In for ${MOVE[stands[x.id]].name.toLowerCase()}` : 'New today';
    else if (stands[x.id] && was[stands[x.id]] && !after.items.some(y => y.id === stands[x.id])) rows[x.id] = `In for ${MOVE[stands[x.id]].name.toLowerCase()}`;
    else if (was[x.id].sets !== x.sets) rows[x.id] = `${setWord(x.sets)}, was ${was[x.id].sets}`;
    else if (was[x.id].lb !== x.lb) rows[x.id] = x.lb ? 'With weights again' : 'Body weight today';
  }
  return {rows, out: before.items.filter(x => !after.items.some(y => y.id === x.id)).map(x => x.name)};
}
const REASON = {
  knee: 'Squats bend the knee most. A hip hinge works the same legs with far less knee bend.',
  shoulder: 'Pressing waits for another day. Rows and curls stay below shoulder height.',
  back: 'Nothing today has you leaning forward with a weight.',
};
export function reasonFor(kind, plan) {
  if (kind === 'sore') return plan.sore === 'none' ? 'Everything is back in.' : plan.place === 'gym' ? REASON[plan.sore] : `Kept to movements that ask little of a sore ${SORE[plan.sore].name.toLowerCase()}.`;
  if (kind === 'place') return {gym: 'The bar and the bench are back in.', home: 'Everything here works with a pair of dumbbells.', hotel: 'Body weight only. The row moves to Thursday.'}[plan.place];
  return plan.minutes <= 25 ? 'The first movements do the most, so they stay.' : 'There is room for the smaller movements again.';
}

/* Words and numbers */
export const KG = 0.45359237;
export const setWord = n => `${n} ${n === 1 ? 'set' : 'sets'}`;
export const clock = s => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
export const amount = (lb, units) => Math.round(units === 'kg' ? lb * KG : lb).toLocaleString('en-US');
export const load = (x, units) => x.lb === 0 ? 'body weight' : `${amount(x.lb, units)} ${units}${x.each ? ' each' : ''}`;
export const lifted = x => x.reps * x.lb * (x.each ? 2 : 1);

/* Twelve example weeks. A travel week is in there on purpose: real weeks are not a straight line. */
export const WEEKS = [
  ['Oct 5', 14200, 60, 2], ['Oct 12', 15100, 62, 2], ['Oct 19', 17800, 88, 3], ['Oct 26', 16900, 70, 2], ['Nov 2', 19400, 95, 3], ['Nov 9', 6200, 45, 2],
  ['Nov 16', 18700, 90, 3], ['Nov 23', 21300, 98, 3], ['Nov 30', 22600, 104, 3], ['Dec 7', 21900, 100, 3], ['Dec 14', 24800, 105, 3], ['Dec 21', 19200, 70, 2],
].map(([week, weight, minutes, workouts]) => ({week, weight, minutes, workouts}));
export const MEASURES = {weight: 'Weight lifted', minutes: 'Minutes', workouts: 'Workouts'};
export const GROWN = [['back-squat', 60, 90], ['bent-over-row', 45, 65], ['bench-press', 50, 65]];
/** The example weeks, with whatever was logged in this visit added to the last one. */
export function weeksOf(state) {
  const sum = state.session.logged.reduce((n, x) => n + lifted(x), 0), sets = state.session.logged.length;
  return WEEKS.map((w, i) => i === WEEKS.length - 1 && sets ? {...w, weight: w.weight + sum, minutes: w.minutes + minutesFor(sets), workouts: w.workouts + 1, today: true} : w);
}

export const SECTIONS = {list: 'Today’s movements', week: 'This week', coach: 'A word from your coach'};
export const REST = 90;
const freshSession = plan => ({on: false, move: 0, set: 1, phase: 'set', logged: [], reps: plan.items[0].reps, lb: plan.items[0].lb, left: REST, total: REST, muscles: false});
export function initial(patch = {}) {
  const ask = {...BASE, ...patch.ask}, plan = buildPlan(ask);
  return {
    screen: 'today', ask, plan, panel: null, past: [], change: null, picked: 0, clock: '6:40',
    session: {...freshSession(plan), ...patch.session},
    chat: [], typing: false, move: 'back-squat', focus: null, turn: 0,
    measure: 'weight', week: WEEKS.length - 1, look: 'plain', size: 1, units: 'lb', order: ['list', 'week', 'coach'], hidden: [],
    ...Object.fromEntries(Object.entries(patch).filter(([k]) => !['ask', 'session'].includes(k))),
  };
}

/** Puts a new plan in place and remembers the old one, with the reason beside it. */
function replan(s, ask, kind) {
  const plan = buildPlan(ask), diff = compare(s.plan, plan), same = JSON.stringify(s.ask) === JSON.stringify(ask);
  if (same) return {...s, panel: null};
  return {...s, ask, plan, panel: null, picked: 0, past: [...s.past, {ask: s.ask, change: s.change}], change: {kind, text: reasonFor(kind, plan), rows: diff.rows, out: diff.out}, session: {...freshSession(plan), logged: s.session.logged}};
}
function undo(s) {
  const last = s.past.at(-1); if (!last) return s; const plan = buildPlan(last.ask);
  return {...s, ask: last.ask, plan, past: s.past.slice(0, -1), change: {kind: 'undo', text: 'Back to how it was.', rows: {}, out: []}, panel: null, picked: 0, session: {...freshSession(plan), logged: s.session.logged}};
}
export const current = s => s.plan.items[Math.min(s.session.move, s.plan.items.length - 1)];
function advance(s) {
  const n = s.session, item = current(s);
  if (n.set < item.sets) return {...s, session: {...n, set: n.set + 1, phase: 'set', left: REST, total: REST}};
  const next = s.plan.items[n.move + 1];
  return next ? {...s, session: {...n, move: n.move + 1, set: 1, phase: 'set', reps: next.reps, lb: next.lb, left: REST, total: REST}} : {...s, session: {...n, phase: 'done'}};
}
const isLast = s => s.session.set >= current(s).sets && s.session.move >= s.plan.items.length - 1;

/* The coach answers from the same plan. Written examples, matched on a few words. */
export const ASKS = {
  knee: 'My knee is sore today', short: 'I only have 15 minutes', hotel: 'I’m in a hotel this week', shoulder: 'My shoulder is sore', why: 'Why this order?', gym: 'I’m back at the gym', better: 'Nothing is sore now',
};
export function understand(text) {
  const t = text.toLowerCase();
  if (/chest pain|faint|dizzy|can.?t breathe|numb/.test(t)) return 'stop';
  if (/undo|go back|put it back|as it was/.test(t)) return 'undo';
  if (/knee/.test(t)) return 'knee'; if (/shoulder/.test(t)) return 'shoulder'; if (/back.*(sore|ache|hurt|stiff)|(sore|ache|stiff).*back/.test(t)) return 'back';
  if (/hotel|travel|away|trip/.test(t)) return 'hotel'; if (/home|dumbbell/.test(t)) return 'home'; if (/gym/.test(t)) return 'gym';
  if (/15|fifteen|quick|short|less time|no time|busy/.test(t)) return 'short'; if (/45|more time|longer/.test(t)) return 'long'; if (/better|fine now|nothing.*sore|not sore/.test(t)) return 'better';
  if (/why|order|reason/.test(t)) return 'why';
  return 'unknown';
}
const TURN = {knee: ['sore', {sore: 'knee'}], shoulder: ['sore', {sore: 'shoulder'}], back: ['sore', {sore: 'back'}], better: ['sore', {sore: 'none'}], hotel: ['place', {place: 'hotel'}], home: ['place', {place: 'home'}], gym: ['place', {place: 'gym'}], short: ['minutes', {minutes: 15}], long: ['minutes', {minutes: 45}]};
const OPENING = {knee: 'Then we leave the squats out and hinge at the hips instead.', shoulder: 'Then nothing goes overhead and nothing is pressed today.', back: 'Then nothing today bends you forward with a weight.', better: 'Good to hear. The full plan is back.', hotel: 'Your body weight is enough for this week.', home: 'A pair of dumbbells covers it.', gym: 'Back to the bar and the bench.', short: 'Fifteen minutes still counts. I kept the three that matter most.', long: 'There is room for one more round of the main movements.'};
export function answer(s, id) {
  if (TURN[id]) {
    const [kind, part] = TURN[id], next = replan(s, {...s.ask, ...part}, kind);
    if (next.ask === s.ask) return {...s, chat: [...s.chat, {who: 'coach', text: 'Today is already set up that way.'}]};
    return {...next, chat: [...s.chat, {who: 'coach', text: OPENING[id], card: {after: next.plan, rows: next.change.rows, out: next.change.out, why: next.change.text, depth: next.past.length}}]};
  }
  const say = (text, extra) => ({...s, ...extra, chat: [...s.chat, {who: 'coach', text}]});
  if (id === 'undo') return s.past.length ? {...undo(s), chat: [...s.chat, {who: 'coach', text: 'Done. Today is back to how it was.'}]} : say('Nothing has been changed yet.');
  if (id === 'why') return say(`${s.plan.items[0].name} comes first because it asks the most of you. The smaller movements come after, when you are warm.`);
  if (id === 'stop') return say('Please stop for today and get medical help now if it does not pass. Your plan can wait.');
  return say('This example understands time, place and sore spots. Try one of the lines below.');
}
export const suggestions = s => [s.ask.sore === 'none' ? 'knee' : 'better', s.ask.minutes > 15 ? 'short' : 'why', s.ask.place === 'hotel' ? 'gym' : 'hotel', 'why'].filter((x, i, l) => l.indexOf(x) === i).slice(0, 3);

const within = (x, a, b) => Math.min(b, Math.max(a, x));
/** Every change the app can make. Returns the same object when nothing changes. */
export function reduce(s, {act, v}) {
  const n = s.session;
  switch (act) {
    case 'go': return {...s, screen: v, panel: null};
    case 'panel': return {...s, panel: s.panel === v ? null : v};
    case 'minutes': return replan(s, {...s.ask, minutes: Number(v)}, 'minutes');
    case 'place': return replan(s, {...s.ask, place: v}, 'place');
    case 'sore': return replan(s, {...s.ask, sore: v}, 'sore');
    case 'undo': return undo(s);
    case 'keep': return {...s, change: null};
    case 'pick': return {...s, picked: Number(v)};
    case 'open-move': return {...s, screen: 'moves', move: v, focus: null, turn: 0};
    case 'start': return {...s, screen: 'workout', panel: null, change: null, session: n.on && n.phase !== 'done' ? n : {...freshSession(s.plan), on: true}};
    case 'reps': return {...s, session: {...n, reps: within(n.reps + Number(v), 1, 30)}};
    case 'lb': return {...s, session: {...n, lb: within(n.lb + Number(v), 0, 400)}};
    case 'muscles': return {...s, session: {...n, muscles: !n.muscles}};
    case 'log': {
      if (n.phase !== 'set') return s; const item = current(s), logged = [...n.logged, {id: item.id, name: item.name, set: n.set, of: item.sets, reps: n.reps, lb: n.lb, each: item.each}];
      return {...s, session: {...n, logged, phase: isLast(s) ? 'done' : 'rest', left: REST, total: REST}};
    }
    case 'undo-log': {
      const last = n.logged.at(-1); if (!last) return s; const move = Math.max(0, s.plan.items.findIndex(x => x.id === last.id));
      return {...s, session: {...n, logged: n.logged.slice(0, -1), phase: 'set', move, set: last.set, reps: last.reps, lb: last.lb, left: REST, total: REST}};
    }
    case 'tick': return n.phase !== 'rest' ? s : n.left - Number(v) <= 0 ? {...s, session: {...n, left: 0}} : {...s, session: {...n, left: n.left - Number(v)}};
    case 'more-rest': return n.phase !== 'rest' ? s : {...s, session: {...n, left: within(n.left + Number(v), 0, 300), total: Math.max(n.total, n.left + Number(v))}};
    case 'next': return n.phase === 'rest' ? advance(s) : s;
    case 'finish': return {...s, session: {...n, phase: 'done'}};
    case 'say': return {...s, chat: [...s.chat, {who: 'you', text: v}], typing: true};
    case 'ask': return {...s, chat: [...s.chat, {who: 'you', text: ASKS[v]}], typing: true};
    case 'answer': return {...answer(s, v), typing: false};
    case 'undo-card': return s.past.length ? {...undo(s), chat: s.chat.map((c, i) => i === Number(v) ? {...c, undone: true} : c)} : s;
    case 'why-card': return {...s, chat: s.chat.map((c, i) => i === Number(v) ? {...c, why: !c.why} : c)};
    case 'focus': return {...s, focus: s.focus === v ? null : v};
    case 'turn': return {...s, turn: s.turn + Number(v)};
    case 'measure': return {...s, measure: v};
    case 'week': return {...s, week: Number(v)};
    case 'look': return {...s, look: v};
    case 'size': return {...s, size: Number(v)};
    case 'units': return {...s, units: v};
    case 'up': { const o = [...s.order], i = o.indexOf(v); if (i < 1) return s; [o[i - 1], o[i]] = [o[i], o[i - 1]]; return {...s, order: o}; }
    case 'down': { const o = [...s.order], i = o.indexOf(v); if (i < 0 || i > o.length - 2) return s; [o[i + 1], o[i]] = [o[i], o[i + 1]]; return {...s, order: o}; }
    case 'show': return {...s, hidden: s.hidden.includes(v) ? s.hidden.filter(x => x !== v) : [...s.hidden, v]};
    case 'clock': return {...s, clock: v};
    default: return s;
  }
}
export const run = (state, actions) => actions.reduce(reduce, state);
