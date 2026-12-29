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
    knee: ['push-up', 'calf-raise', 'biceps-curl', 'lateral-raise'],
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
    if (!was[x.id]) rows[x.id] = stands[x.id] && was[stands[x.id]] ? `In for ${lower(MOVE[stands[x.id]].name)}` : 'New today';
    else if (stands[x.id] && was[stands[x.id]] && !after.items.some(y => y.id === stands[x.id])) rows[x.id] = `In for ${lower(MOVE[stands[x.id]].name)}`;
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
const sameList = (a, b) => JSON.stringify(a.items) === JSON.stringify(b.items), has = (plan, id) => plan.items.some(x => x.id === id);
/** True when the list is full before the time is: a small room, or a sore spot, leaves fewer movements to fill it with. */
const isFull = plan => plan.asked - plan.minutes > 1;
/** Why today looks the way it does, worded from what really changed between two plans. */
export function reasonFor(kind, plan, before) {
  const about = `about ${plan.minutes} minutes`;
  if (kind.includes('+')) return kind.split('+').map(k => k === 'minutes' ? (isFull(plan) ? `The list is full at ${about}.` : '') : reasonFor(k, plan, before)).filter(Boolean).join(' ');
  if (kind === 'sore') return plan.sore === 'none' ? 'Nothing has to be worked around now.' : before && sameList(before, plan) ? `This list already suits a sore ${SORE[plan.sore].name.toLowerCase()}.` : plan.place === 'gym' ? REASON[plan.sore] : `Kept to movements that ask little of a sore ${SORE[plan.sore].name.toLowerCase()}.`;
  if (kind === 'place') return plan.place === 'gym' ? 'The bar is back in.' : plan.place === 'home' ? 'Everything here works with a pair of dumbbells.' : `Body weight only${isFull(plan) ? `, ${about}` : ''}.${before && has(before, 'bent-over-row') ? ' The row moves to Thursday.' : ''}`;
  if (!before || sameList(before, plan)) return `The list is full at ${about}.`;
  const less = plan.sets < before.sets, full = isFull(plan) ? ` The list is full at ${about}.` : '';
  if (plan.items.length === before.items.length) return `${less ? 'The same movements, with fewer sets.' : 'The same movements, with more sets.'}${full}`;
  return less ? 'The first movements do the most, so they stay.' : `There is room for the smaller movements again.${full}`;
}

/* Words and numbers */
export const KG = 0.45359237;
/** A name inside a sentence, with its capital kept where it is one. */
export const lower = name => name.toLowerCase().replace('romanian', 'Romanian');
export const setWord = n => `${n} ${n === 1 ? 'set' : 'sets'}`;
export const clock = s => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
export const amount = (lb, units) => Math.round(units === 'kg' ? lb * KG : lb).toLocaleString('en-US');
export const load = (x, units) => x.lb === 0 ? 'body weight' : `${amount(x.lb, units)} ${units}${x.each ? ' each' : ''}`;
export const lifted = x => x.reps * x.lb * (x.each ? 2 : 1);

/* Twelve example weeks, from Sunday to Saturday, with three workouts planned in each. A travel week is in there on purpose: real weeks
   are not a straight line. The last week has only just begun: Sunday is done, today is Tuesday, and Thursday is next. */
export const WEEKS = [
  ['Oct 11', 14200, 60, 2], ['Oct 18', 15100, 62, 2], ['Oct 25', 17800, 88, 3], ['Nov 1', 16900, 70, 2], ['Nov 8', 19400, 95, 3], ['Nov 15', 6200, 45, 2],
  ['Nov 22', 18700, 90, 3], ['Nov 29', 21300, 98, 3], ['Dec 6', 22600, 104, 3], ['Dec 13', 21900, 100, 3], ['Dec 20', 24800, 105, 3], ['Dec 27', 8900, 36, 1],
].map(([week, weight, minutes, workouts]) => ({week, weight, minutes, workouts, travel: week === 'Nov 15'}));
export const PER_WEEK = 3;
export const MEASURES = {weight: 'Weight lifted', minutes: 'Minutes', workouts: 'Workouts'};
export const GROWN = [['back-squat', 60, 90], ['bent-over-row', 45, 65], ['bench-press', 50, 65]];
/** The example weeks, with whatever was logged in this visit added to the last one. Today counts as a workout once it is finished. */
export function weeksOf(state) {
  const all = [...state.earlier, ...state.session.logged], sum = all.reduce((n, x) => n + lifted(x), 0), done = state.earlier.length > 0 || isDone(state);
  return WEEKS.map((w, i) => i === WEEKS.length - 1 && all.length ? {...w, weight: w.weight + sum, minutes: w.minutes + minutesFor(all.length), workouts: w.workouts + (done ? 1 : 0), today: done ? 'done' : 'started'} : w);
}
/** A workout that was finished with something in it. */
export const isDone = s => s.session.phase === 'done' && s.session.logged.length > 0;
export const doneSets = (s, id) => s.session.logged.filter(x => x.id === id).length;

export const SECTIONS = {list: 'Today’s movements', week: 'This week', coach: 'A word from your coach'};
export const REST = 90;
const freshSession = plan => ({on: false, move: 0, set: 1, phase: 'set', logged: [], reps: plan.items[0].reps, lb: plan.items[0].lb, left: REST, total: REST, muscles: false});
export function initial(patch = {}) {
  const ask = {...BASE, ...patch.ask}, plan = buildPlan(ask);
  return {
    screen: 'today', ask, plan, panel: null, past: [], change: null, picked: 0, clock: '6:40', earlier: [],
    session: {...freshSession(plan), ...patch.session},
    chat: [], typing: false, move: 'back-squat', focus: null, turn: 0,
    measure: 'weight', week: WEEKS.length - 1, look: 'plain', size: 1, units: 'lb', order: ['list', 'week', 'coach'], hidden: [],
    ...Object.fromEntries(Object.entries(patch).filter(([k]) => !['ask', 'session'].includes(k))),
  };
}

/** The first set of a plan that has not been done yet, or null when all of them have. */
function toDo(plan, logged) {
  for (const [move, item] of plan.items.entries()) { const done = logged.filter(x => x.id === item.id).length; if (done < item.sets) return {move, set: done + 1}; }
  return null;
}
export const upNext = s => toDo(s.plan, s.session.logged);
/** Puts the next set in front of you, with the reps and weight you last used for that movement. */
function goTo(s, at) {
  const n = s.session, item = s.plan.items[at.move], last = n.logged.filter(x => x.id === item.id).at(-1) ?? item;
  return {...s, session: {...n, ...at, phase: 'set', reps: last.reps, lb: last.lb, left: REST, total: REST}};
}
/** A workout goes on under a changed plan: every logged set is kept, and it carries on at the first set not done yet. */
function carry(n, plan) {
  if (!n.logged.length) return {...freshSession(plan), on: n.on && n.phase !== 'done'};
  if (n.phase === 'done') return n;
  const at = toDo(plan, n.logged); if (!at) return {...n, phase: 'done'};
  return n.phase === 'rest' ? n : goTo({plan, session: n}, at).session;
}
/** Puts a new plan in place and remembers the old one, with the reason beside it. */
function replan(s, ask, kind) {
  const plan = buildPlan(ask), diff = compare(s.plan, plan), same = JSON.stringify(s.ask) === JSON.stringify(ask);
  if (same) return {...s, panel: null};
  return {...s, ask, plan, panel: null, picked: 0, past: [...s.past, {ask: s.ask, change: s.change}], change: {kind, text: reasonFor(kind, plan, s.plan), rows: diff.rows, out: diff.out}, session: carry(s.session, plan)};
}
function undo(s) {
  const last = s.past.at(-1); if (!last) return s; const plan = buildPlan(last.ask);
  return {...s, ask: last.ask, plan, past: s.past.slice(0, -1), change: {kind: 'undo', text: 'Back to how it was.', rows: {}, out: []}, panel: null, picked: 0, session: carry(s.session, plan)};
}
export const current = s => s.plan.items[Math.min(s.session.move, s.plan.items.length - 1)];

/* The coach answers from the same plan. Written examples, matched on a few words. */
export const ASKS = {
  knee: 'My knee is sore today', short: 'I only have 15 minutes', hotel: 'I’m in a hotel this week', shoulder: 'My shoulder is sore', why: 'Why this order?', gym: 'I’m back at the gym', better: 'Nothing is sore now',
};
const NUMBER = {ten: 10, fifteen: 15, twenty: 20, 'twenty-five': 25, thirty: 30, 'thirty-five': 35, forty: 40, 'forty-five': 45, fifty: 50, sixty: 60}, SAID = Object.keys(NUMBER).sort((a, b) => b.length - a.length).join('|');
const inWords = n => { const w = Object.keys(NUMBER).find(k => NUMBER[k] === n); return w ? w[0].toUpperCase() + w.slice(1) : String(n); };
/** Reads a time out of a sentence, in minutes. A number counts only beside "minutes", or when it is all that was said. */
function timeIn(t) {
  const at = new RegExp(`\\b(\\d{1,3}|${SAID.replaceAll('-', '[- ]')})[\\s-]*(?:min|mins|minutes?)\\b`).exec(t) ?? new RegExp(`^(?:i )?(?:only |just )?(?:have |got )?(?:about )?(\\d{2}|${SAID.replaceAll('-', '[- ]')})(?: today| now)?$`).exec(t.trim());
  if (at) return Number(at[1]) || NUMBER[at[1].replace(' ', '-')];
  return /half an hour/.test(t) ? 30 : /three.quarters of an hour/.test(t) ? 45 : /quarter of an hour/.test(t) ? 15 : /\b(an|one|1) hour\b/.test(t) ? 60 : null;
}
const SERIOUS = /chest.*(pain|hurt|tight|pressure|heavy|ach|sore|burn)|(pain|pressure|tight|ach|burn)\w*.*chest|breathless|(short|out|trouble|difficult|hard|struggl|can't|cannot|can not).*breath|faint|dizz|light.?headed|\bnumb(ness)?\b|palpitation|heart.*(rac|pound|hurt|pain|attack|flutter)|collaps|pass(ed|ing) out|stroke|slurr|seizure|bleeding|blurr|double vision/;
const CRISIS = /suicid|kill myself|end my life|want to die|(want|going) to hurt myself|harm myself/;
const PART = {knee: /knee/, shoulder: /shoulder/, back: /\b(my|the|lower|upper|bad|sore|stiff) back\b|\bback (is|are|feels|pain|hurts|aches?|ache|went|problem|trouble)|backache|spine/};
const PAIN = /sore|ach(e|es|y|ing)\b|hurt|pain|sprain|strain|spasm|swollen|injur|twinge|cramp/, TROUBLE = /stiff|tight|tweak|\bbad\b|bother|weak|acting up|problem|trouble|worse|surgery|operat|replace|\bnot (any )?(better|good|great|fine|ok|right)|isn't|\bno better/;
const WELL = /\b(better|healed|recovered)\b|\b(is|are|feels?|feeling|'s) (all )?(fine|good|great|ok|okay|gone)\b|no longer|not sore|n't (hurt|sore|ach)|\b(no|without|zero) (more )?(\w+ )?(pain|ache|soreness)|pain.?free|(nothing|none).*(sore|hurt)/;
/** Where somebody says they are: a place, 'where' when it is not clear, or null when they did not say. */
function placeIn(t) {
  const places = [['hotel', /hotel|travell?ing|\btrip\b/], ['home', /\bhome\b|dumbbell/], ['gym', /\bgym\b/]].filter(([, r]) => r.test(t)).map(([id]) => id); if (!places.length) return null;
  const from = /from (?:the |a |my )?(hotel|gym|trip|home)/.exec(t)?.[1]?.replace('trip', 'hotel'), left = /(back|home|return\w*) from|leaving|\bleft (the|my|home)\b|\bnot (at|in)\b|no longer|n't (at|in|get to|go)/.test(t), now = places.filter(id => id !== from);
  return left ? (from && now.length === 1 ? now[0] : 'where') : places.length === 1 ? places[0] : 'where';
}
/** What a sentence asks for. Anything that sounds serious comes first, each part of a sentence is read by itself, and what is not clear is asked, not guessed. */
export function understand(text) {
  const t = text.toLowerCase().replace(/’/g, "'").trim();
  if (CRISIS.test(t)) return 'crisis'; if (SERIOUS.test(t)) return 'stop';
  if (/undo|put it back|as it was|change it back|never ?mind/.test(t)) return 'undo';
  let better = null, named = null, hurts = false; const spots = [];
  for (const said of t.split(/[.,;!?]+|\b(?:but|and|though|although|however)\b/)) {
    const part = said.replace(/\bnot (my|the) (left |right |lower |upper )?(knees?|shoulders?|back)\b/g, ' '), bad = /\bnot (any )?(better|good|great|fine|ok|right)|isn't (better|good|fine)|\bno better/.test(part);
    const where = Object.keys(PART).filter(k => PART[k].test(part));
    if (WELL.test(part) && !bad) better ??= where.length ? `better-${where[0]}` : 'better';
    else if (where.length && (PAIN.test(part) || TROUBLE.test(part) || part.trim().split(/\s+/).length < 4)) spots.push(...where);
    else if (where.length) named ??= where[0]; else if (PAIN.test(part)) hurts = true;
  }
  const sore = [...new Set(spots)]; if (sore.length > 1) return `both-${sore[0]}-${sore[1]}`;
  if (hurts && !sore.length) return 'elsewhere';
  const place = placeIn(t), minutes = timeIn(t); if (place === 'where') return 'where';
  const time = minutes !== null ? `time-${Math.min(60, Math.max(10, minutes))}` : /in a hurry|quick|short on time|shorter|less time|no time|not much time|busy|\brush/.test(t) ? 'short' : /more time|longer than|extra time/.test(t) ? 'long' : null;
  const all = [sore[0] ?? better, time, place, hurts ? 'elsewhere' : null].filter(Boolean); if (all.length) return all.join('+');
  if (named) return `ask-${named}`;
  if (/tired|exhausted|slept (bad|poor|little)|bad(ly)? (night|slept)|no energy|worn out/.test(t)) return 'tired';
  if (/\bwhy\b|\border\b|reason/.test(t)) return 'why';
  if (/\bfell\b|\bfall(en)?\b/.test(t)) return 'fall';
  if (/how long|how many minutes/.test(t)) return 'length';
  if (/what.*(today|do i do|should i|plan)|show me/.test(t)) return 'today';
  return 'unknown';
}
const TURN = {knee: ['sore', 'knee'], shoulder: ['sore', 'shoulder'], back: ['sore', 'back'], better: ['sore', 'none'], hotel: ['place', 'hotel'], home: ['place', 'home'], gym: ['place', 'gym'], short: ['minutes', 15], long: ['minutes', 45]};
const COUNT = ['', 'one', 'two', 'three', 'four', 'five'];
/** What the coach says, worded from the plan that came out of it. */
function reply(id, plan, before) {
  if (id === 'knee') return has(plan, 'romanian-deadlift') ? 'Then we leave the squats out and hinge at the hips instead.' : 'Then we leave out whatever bends the knee most.';
  if (id === 'shoulder') return 'Then nothing goes overhead and nothing is pressed today.';
  if (id === 'back') return 'Then nothing today bends you forward with a weight.';
  if (id === 'better') return 'Good to hear. We no longer work around it.';
  if (id === 'hotel') return 'Then today needs no equipment at all.';
  if (id === 'home') return 'A pair of dumbbells covers it.';
  if (id === 'gym') return 'Good, the bar is back in.';
  if (plan.sets < before.sets) return `${id === 'tired' ? 'Then a shorter day is enough.' : `${inWords(plan.asked)} minutes still counts.`} ${plan.items.length < before.items.length ? `I kept the ${COUNT[plan.items.length]} that matter most.` : 'Same movements, fewer sets.'}`;
  return plan.items.length > before.items.length ? 'Good, then the smaller movements fit in too.' : 'Good, then there is room for more sets.';
}
const PIECE = {minutes: p => isFull(p) ? `about ${p.minutes} minutes` : `${p.asked} minutes`, place: p => PLACES[p.place].at, sore: p => p.sore === 'none' ? 'with nothing to work around' : `easy on your ${p.sore}`};
export function answer(s, said) {
  const more = said.includes('+elsewhere') ? ' This example cannot count the other place that hurts, so leave out whatever bothers it.' : '';
  const say = (text, extra) => ({...s, ...extra, chat: [...s.chat, {who: 'coach', text: text + more}]});
  const ids = said.split('+').map(id => id === `better-${s.ask.sore}` ? 'better' : id), id = ids[0];
  const turns = ids.map(x => x === 'better' && s.ask.sore === 'none' ? null : TURN[x] ?? (x === 'tired' ? ['minutes', s.ask.minutes > 25 ? 25 : 15] : /^time-\d+$/.test(x) ? ['minutes', Number(x.slice(5))] : null)).filter(Boolean);
  if (turns.length) {
    const kinds = turns.map(([kind]) => kind), next = replan(s, {...s.ask, ...Object.fromEntries(turns)}, kinds.join('+'));
    if (next.ask === s.ask) return say('Today is already set up that way.');
    if (sameList(s.plan, next.plan)) return {...next, chat: [...s.chat, {who: 'coach', text: (kinds.includes('minutes') ? `${next.change.text} No need to add more.` : 'Nothing has to change for that. Today already suits it.') + more}]};
    const text = (kinds.length > 1 ? `Then today is ${['minutes', 'place', 'sore'].filter(k => kinds.includes(k)).map(k => PIECE[k](next.plan)).join(', ')}.` : reply(turns[0] === TURN[id] || id === 'tired' ? id : 'time', next.plan, s.plan)) + more;
    return {...next, chat: [...s.chat, {who: 'coach', text, card: {after: next.plan, rows: next.change.rows, out: next.change.out, why: next.change.text, depth: next.past.length}}]};
  }
  if (id.startsWith('both-')) { const [, a, b] = id.split('-'), other = [a, b].find(x => x !== s.ask.sore); return say([a, b].includes(s.ask.sore) ? `Today looks after your ${s.ask.sore}. This example can only work around one spot at a time, so your ${other} is not counted. Say “my ${other} is sore” to switch.` : `This example can only work around one spot at a time. Which matters more today, your ${a} or your ${b}? Nothing has changed yet.`); }
  if (id === 'undo') return s.past.length ? {...undo(s), chat: [...s.chat, {who: 'coach', text: 'Done. Today is back to how it was.'}]} : say('Nothing has been changed yet.');
  if (id === 'why') return say(`${s.plan.items[0].name} comes first because it asks the most of you. The rest follows when you are warm.`);
  if (id === 'stop') return say('Please stop for today. Chest pain, trouble breathing or feeling faint needs medical help now. Your plan can wait.');
  if (id === 'length') return say(`About ${s.plan.minutes} minutes, with ${setWord(s.plan.sets)} and the rest between them. Tell me how long you have and I will fit it.`);
  if (id === 'today') return say(`Today is ${s.plan.items.map(x => lower(x.name)).join(', ').replace(/, ([^,]*)$/, ' and $1')}. About ${s.plan.minutes} minutes.`);
  if (id === 'fall') return say('After a fall, please have it checked before you train if anything hurts or feels different. Your plan can wait.');
  if (id === 'crisis') return say('This is more important than any workout. Please call your local emergency number now, or 988 in the United States, and talk to someone.');
  if (id.startsWith('ask-')) return say(`Is your ${id.slice(4)} sore today? If it is, say so and I will work around it. Nothing has changed yet.`);
  if (id === 'where') return say('Where will you train today? Say gym, home or hotel. Nothing has changed yet.');
  if (id.startsWith('better')) return say(s.ask.sore === 'none' ? 'Good to hear. Today was not working around anything, so it stays as it is.' : `Good to hear. Today still looks after your ${s.ask.sore}.`);
  if (id === 'elsewhere') return say('This example only knows sore knees, shoulders and backs. If something hurts while you train, stop and rest it.');
  return say('I did not follow that, so nothing has changed. This example understands minutes, places, and a sore knee, shoulder or back.');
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
    case 'start': return {...s, screen: 'workout', panel: null, change: null, ...(n.on && n.phase !== 'done' ? {} : {earlier: [...s.earlier, ...n.logged], session: {...freshSession(s.plan), on: true}})};
    case 'reps': return {...s, session: {...n, reps: within(n.reps + Number(v), 1, 30)}};
    case 'lb': return {...s, session: {...n, lb: s.units === 'kg' ? within(Math.round(n.lb * KG) + Math.sign(v) * (Math.abs(v) < 5 ? 1 : 2), 0, 180) / KG : within(Math.round(n.lb * 2) / 2 + Number(v), 0, 400)}};
    case 'muscles': return {...s, session: {...n, muscles: !n.muscles}};
    case 'log': {
      if (n.phase !== 'set') return s; const item = current(s), logged = [...n.logged, {id: item.id, name: item.name, set: n.set, of: item.sets, reps: n.reps, lb: n.lb, each: item.each}];
      return {...s, session: {...n, on: true, logged, phase: toDo(s.plan, logged) ? 'rest' : 'done', left: REST, total: REST}};
    }
    case 'undo-log': {
      const last = n.logged.at(-1); if (!last) return s; const logged = n.logged.slice(0, -1), move = s.plan.items.findIndex(x => x.id === last.id), back = {...s, session: {...n, logged}};
      return move < 0 ? goTo(back, toDo(s.plan, logged) ?? {move: 0, set: 1}) : {...s, session: {...n, logged, phase: 'set', move, set: logged.filter(x => x.id === last.id).length + 1, reps: last.reps, lb: last.lb, left: REST, total: REST}};
    }
    case 'tick': return n.phase !== 'rest' ? s : n.left - Number(v) <= 0 ? {...s, session: {...n, left: 0}} : {...s, session: {...n, left: n.left - Number(v)}};
    case 'more-rest': return n.phase !== 'rest' ? s : {...s, session: {...n, left: within(n.left + Number(v), 0, 300), total: Math.max(n.total, n.left + Number(v))}};
    case 'next': { const at = upNext(s); return n.phase !== 'rest' ? s : at ? goTo(s, at) : {...s, session: {...n, phase: 'done'}}; }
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
