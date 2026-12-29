// Log something you did elsewhere: the invented data and every rule the ten takes share. Kept in memory, nothing is sent.
// The rules: Form never fills in how hard something felt, marks its own guesses, changes the plan only with a one-sentence
// reason, counts a thing once when Apple Health has it too, and never plans around pain.
export type Part = 'legs' | 'calves' | 'hips' | 'back' | 'upper' | 'shoulders' | 'chest' | 'arms' | 'core' | 'hands';
export type Effort = 'easy' | 'medium' | 'hard';
/** Who a detail came from. `guess` is Form's own and always says so. */
export type Source = 'you' | 'health' | 'timed' | 'guess' | 'none';
export type Kind = { id: string; name: string; /** After "you": "played tennis". */ did: string; /** At the start of a sentence, where the name alone reads oddly. */ as?: string; words: RegExp; minutes: number; parts: Part[]; health?: 'walk' | 'tennis' | 'yoga'; tag: string };
export type Entry = {
  id: string; kind: string | null; name: string; did: string; day: number; minutes: number | null; effort: Effort | null; parts: Part[];
  src: { minutes: Source; effort: Source; parts: Source }; pain: boolean; painAt: Part[]; note: string; weekly: boolean; /** Start of the day in hours, when known. */ at: number | null; health: string | null;
};
export type Arrival = { id: string; kind: 'walk' | 'tennis' | 'yoga'; name: string; day: number; at: number; minutes: number; state: 'new' | 'counted' | 'same' | 'out' };
export type Move = { name: string; sets: number; reps: number; parts: Part[] };
export type WorkoutId = 'mon' | 'wed' | 'fri' | 'sun';
export type Workout = { id: WorkoutId; day: number; name: string; minutes: number; moves: Move[]; done?: boolean };
export type How = 'lighter' | 'later' | 'skip';
export type Change = { previous?: Change; how: How; by: string; sets: number[]; day: number };
export type Regular = { id: string; kind: string | null; name: string; weekday: number; minutes: number; effort: Effort; parts: Part[]; /** Days it was different. */ odd: Record<number, 'missed' | 'more' | 'less'> };
export type State = {
  today: number; entries: Entry[]; arrivals: Arrival[]; changes: Partial<Record<WorkoutId, Change>>; /** Suggestions that were answered with "as planned". */ kept: string[];
  regulars: Regular[]; health: boolean; skipShort: boolean; order: Partial<Record<WorkoutId, number>>; n: number; undo: { label: string; where: string; prev: State } | null;
};

export const PARTS: readonly { id: Part; name: string; groups: readonly string[] }[] = [
  { id: 'legs', name: 'legs', groups: ['quads', 'hams', 'adductors'] },
  { id: 'calves', name: 'calves', groups: ['calves', 'shin'] },
  { id: 'hips', name: 'hips', groups: ['gluteMax', 'gluteMed', 'hipflex'] },
  { id: 'back', name: 'lower back', groups: ['erectors'] },
  { id: 'upper', name: 'upper back', groups: ['lats', 'trapLower', 'trapMid', 'rhomboids'] },
  { id: 'shoulders', name: 'shoulders', groups: ['deltFront', 'deltSide', 'deltRear', 'trapUpper', 'cuff'] },
  { id: 'chest', name: 'chest', groups: ['pecs', 'serratus'] },
  { id: 'arms', name: 'arms', groups: ['biceps', 'triceps'] },
  { id: 'core', name: 'core', groups: ['abs', 'obliques'] },
  { id: 'hands', name: 'forearms', groups: ['forearm'] },
];
export const partName = (p: Part): string => PARTS.find((x) => x.id === p)!.name;
export const KINDS: readonly Kind[] = [
  { id: 'boxes', name: 'Moving boxes', did: 'moved boxes', words: /\b(mov\w+|carr\w+|lift\w+|haul\w+|pack\w+)( \w+){0,3} (box\w*|furniture|house|home|flat)\b|\bbox(es)?\b/i, minutes: 240, parts: ['legs', 'back', 'hands'], tag: 'Around the house' },
  { id: 'walk', name: 'Long walk', as: 'The long walk', did: 'went for a long walk', words: /\b(walk\w*|hik\w+|strolled|stroll)\b/i, minutes: 90, parts: ['legs', 'calves'], health: 'walk', tag: 'Out and about' },
  { id: 'tennis', name: 'Tennis', did: 'played tennis', words: /\btennis\b/i, minutes: 75, parts: ['legs', 'shoulders', 'arms'], health: 'tennis', tag: 'Sport' },
  { id: 'yoga', name: 'Yoga class', as: 'The yoga class', did: 'went to a yoga class', words: /\byoga\b/i, minutes: 60, parts: ['hips', 'core', 'shoulders'], health: 'yoga', tag: 'Sport' },
  { id: 'garden', name: 'Gardening', did: 'worked in the garden', words: /\b(garden\w*|digging|dug|raking|raked|weeding|mow\w*|hedge)\b/i, minutes: 120, parts: ['legs', 'back', 'hands'], tag: 'Around the house' },
  { id: 'physio', name: 'Physio exercises', as: 'Your physio exercises', did: 'did your physio exercises', words: /\b(physio\w*|rehab\w*)\b/i, minutes: 15, parts: ['hips', 'core'], tag: 'Care' },
  { id: 'child', name: 'Looking after a small child', did: 'looked after a small child', words: /\b(grand\w+|toddler|baby|small child|kids?)\b/i, minutes: 180, parts: ['back', 'arms'], tag: 'Care' },
  { id: 'clean', name: 'Cleaning the house', did: 'cleaned the house', words: /\b(clean\w*|hoover\w*|vacuum\w*|scrub\w*|housework)\b/i, minutes: 90, parts: ['shoulders', 'arms', 'back'], tag: 'Around the house' },
  { id: 'swim', name: 'Swimming', did: 'went swimming', words: /\b(swim\w*|swam)\b/i, minutes: 45, parts: ['shoulders', 'upper', 'arms'], tag: 'Sport' },
  { id: 'cycle', name: 'Cycling', did: 'went cycling', words: /\b(cycl\w+|bike\w*|biking)\b/i, minutes: 60, parts: ['legs', 'hips'], tag: 'Sport' },
];
export const kindOf = (id: string | null): Kind | null => KINDS.find((k) => k.id === id) ?? null;

/* ---- the plan ---- */
export const WORKOUTS: readonly Workout[] = [
  { id: 'mon', day: -1, name: 'Upper body', minutes: 30, done: true, moves: [{ name: 'Push-up', sets: 3, reps: 8, parts: ['chest', 'arms'] }, { name: 'Bent-over row', sets: 3, reps: 8, parts: ['upper', 'arms'] }] },
  { id: 'wed', day: 1, name: 'Legs and hips', minutes: 35, moves: [
    { name: 'Squat', sets: 3, reps: 8, parts: ['legs', 'hips'] }, { name: 'Romanian deadlift', sets: 3, reps: 8, parts: ['back', 'hips', 'legs'] },
    { name: 'Reverse lunge', sets: 3, reps: 8, parts: ['legs', 'hips'] }, { name: 'Calf raise', sets: 2, reps: 12, parts: ['calves'] }] },
  { id: 'fri', day: 3, name: 'Chest and back', minutes: 30, moves: [
    { name: 'Bench press', sets: 3, reps: 8, parts: ['chest', 'arms'] }, { name: 'Bent-over row', sets: 3, reps: 8, parts: ['upper', 'arms'] },
    { name: 'Overhead press', sets: 2, reps: 8, parts: ['shoulders', 'arms'] }, { name: 'Biceps curl', sets: 2, reps: 10, parts: ['arms'] }] },
  { id: 'sun', day: 5, name: 'Whole body', minutes: 35, moves: [
    { name: 'Back squat', sets: 2, reps: 8, parts: ['legs', 'hips'] }, { name: 'Push-up', sets: 2, reps: 8, parts: ['chest', 'arms'] },
    { name: 'Deadlift', sets: 2, reps: 6, parts: ['back', 'hips', 'hands'] }, { name: 'Lateral raise', sets: 2, reps: 10, parts: ['shoulders'] }] },
];
const baseWorkout = (id: WorkoutId): Workout => WORKOUTS.find((w) => w.id === id)!;
export type PlannedWorkout = Workout & { change: Change | null; was: { sets: number; day: number } };
export const total = (w: { moves: readonly Move[] }): number => w.moves.reduce((n, m) => n + m.sets, 0);
/** The plan as it stands now, with every accepted change in it. */
export function planNow(s: State): PlannedWorkout[] {
  return WORKOUTS.map((w) => {
    const change = s.changes[w.id] ?? null, day = s.order[w.id] ?? w.day;
    const moves = change && change.how !== 'skip' ? w.moves.map((m, i) => ({ ...m, sets: change.sets[i] ?? m.sets })) : w.moves;
    return { ...w, moves, day: change?.day ?? day, change, was: { sets: total(w), day } };
  }).filter((w) => w.change?.how !== 'skip').sort((a, b) => a.day - b.day);
}
export const workoutNow = (s: State, id: WorkoutId): PlannedWorkout | undefined => planNow(s).find((w) => w.id === id);

/* ---- words ---- */
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July'] as const;
/** Day 0 is an invented Tuesday, 12 May. */
export const weekdayOf = (day: number): number => (((day + 1) % 7) + 7) % 7;
export const weekdayName = (weekday: number): string => WEEK[weekday];
export const dayName = (day: number): string => WEEK[weekdayOf(day)];
export const dateOf = (day: number): string => { const d = new Date(Date.UTC(2026, 4, 12 + day)); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const when = (day: number, today: number): string => (day === today ? 'today' : day === today - 1 ? 'yesterday' : day === today + 1 ? 'tomorrow' : Math.abs(day - today) < 7 ? dayName(day) : `${dayName(day)} ${dateOf(day)}`);
export const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
export const list = (items: readonly string[]): string => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
export const partList = (parts: readonly Part[]): string => list(PARTS.filter((p) => parts.includes(p.id)).map((p) => p.name));
export function long(minutes: number | null): string {
  if (minutes === null) return 'no length given';
  if (minutes >= 330) return 'most of the day';
  if (minutes === 240) return 'half a day';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60), m = minutes % 60;
  if (m === 0) return h === 1 ? '1 hour' : `${h} hours`;
  if (m === 30) return h === 1 ? '1½ hours' : `${h}½ hours`;
  return `${h} h ${m} min`;
}
export const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240, 360] as const;
export const EFFORTS: readonly { id: Effort; name: string }[] = [{ id: 'easy', name: 'Easy' }, { id: 'medium', name: 'Medium' }, { id: 'hard', name: 'Hard' }];
export const clock = (at: number): string => `${Math.floor(at)}:${String(Math.round((at % 1) * 60)).padStart(2, '0')}`;

/** One honest line about where the details came from. */
export function sources(e: Entry): string {
  const words = { minutes: 'how long', effort: 'how hard', parts: 'the parts of the body' } as const;
  const who = (x: Source) => (['minutes', 'effort', 'parts'] as const).filter((k) => e.src[k] === x).map((k) => words[k]);
  const health = who('health'), timed = who('timed'), guess = e.parts.length && !e.pain ? who('guess') : [];
  return [`You said ${list(['what it was', ...who('you')])}.`, health.length ? `Apple Health gave ${list(health)}.` : '', timed.length ? `Form timed ${list(timed)}.` : '', guess.length ? `${cap(list(guess))} ${guess.length > 1 || guess[0] === words.parts ? 'are' : 'is'} Form’s guess.` : ''].filter(Boolean).join(' ');
}

/* ---- reading a sentence ---- */
export type Reading = { kind: string | null; name: string; did: string; day: number; minutes: number | null; effort: Effort | null; parts: Part[]; pain: boolean; painAt: Part[]; weekly: boolean; saidDay: boolean };
const NUMBER: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, couple: 2, few: 3 };
const PART_WORDS: readonly [RegExp, Part][] = [
  [/\b(legs?|thighs?|knees?|hamstrings?|quads?)\b/i, 'legs'], [/\b(calf|calves|ankles?|feet|foot)\b/i, 'calves'], [/\b(hips?|glutes?)\b/i, 'hips'], [/\bupper back\b/i, 'upper'], [/\b(lower back|back(?!\s*(from|home|at|in|to)\b))\b/i, 'back'],
  [/\b(shoulders?|neck)\b/i, 'shoulders'], [/\bchest\b/i, 'chest'], [/\b(arms?|elbows?)\b/i, 'arms'], [/\b(stomach|core|belly|middle)\b/i, 'core'], [/\b(hands?|wrists?|forearms?|grip)\b/i, 'hands'],
];
const PAIN = /\b(pain\w*|hurt\w*|sharp|twinge\w*|injur\w+|stabbing|numb\w*|dizzy|swollen)\b/i;
const TIME = /\b(?:(an?|one|two|three|four|five|six|\d+)\s+and\s+a\s+half|(\d+(?:[.,]\d+)?|an?|one|two|three|four|five|six|(?:a\s+)?couple(?:\s+of)?|(?:a\s+)?few))\s*(hours?|hrs?|h|minutes?|mins?)\b(\s+and\s+a\s+half)?|\bhalf\s+an\s+hour\b|\b(all|the whole|whole|most of the) (day|morning|afternoon|evening)\b/i;
function minutesIn(text: string): number | null {
  const m = TIME.exec(text); if (!m) return null;
  if (/half\s+an\s+hour/i.test(m[0])) return 30;
  if (m[6]) return m[6].toLowerCase() === 'day' ? 360 : 180;
  const word = (m[1] ?? m[2] ?? '').toLowerCase().replace(/^a\s+/, '').replace(/\s+of$/, ''), n = NUMBER[word] ?? Number(word.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  return Math.round(/^h/i.test(m[3]) ? (n + (m[1] || m[4] ? 0.5 : 0)) * 60 : n);
}
const FILLER = /\b(yesterday|today|this (morning|afternoon|evening)|last night|just now|tonight|every \w+|on (mon|tues|wednes|thurs|fri|satur|sun)day|for|i|we|about|around|quite|very|really|pretty)\b/gi;
export function read(text: string, today: number): Reading {
  const kind = KINDS.find((k) => k.words.test(text)) ?? null, painful = PAIN.test(text);
  let day = today, saidDay = false;
  if (/\b(yesterday|last night)\b/i.test(text)) { day = today - 1; saidDay = true; } else if (/\b(today|this (morning|afternoon|evening)|just now|tonight)\b/i.test(text)) saidDay = true;
  const every = /\b(every|each) (week|day|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\bweekly\b/i.test(text);
  const named = WEEK.findIndex((d) => new RegExp(`\\b${d}s?\\b`, 'i').test(text));
  if (named >= 0) { day = today - ((((weekdayOf(today) - named) % 7) + 7) % 7); saidDay = true; }
  const felt: Effort | null = /\b(easy|easily|gentle|gently|light|relaxed|slow|restful)\b/i.test(text) ? 'easy' : /\b(hard|tough|exhaust\w*|heavy|shattered|knackered|worn out|tiring|tired|intense)\b/i.test(text) ? 'hard' : /\b(medium|moderate|steady|okay|fine)\b/i.test(text) ? 'medium' : null;
  const parts = PART_WORDS.filter(([w]) => w.test(text)).map(([, p]) => p).filter((p, _, all) => !(p === 'back' && all.includes('upper') && !/lower back/i.test(text)));
  const rest = text.replace(TIME, ' ').replace(FILLER, ' ').split(/[,.;]| (?:felt|and my|my|it was|was) /i)[0].replace(/\b(hard|easy|tough|gentle)\b/gi, '').replace(/\s+/g, ' ').trim();
  const name = kind ? kind.name : cap(rest.slice(0, 40).trim());
  return { kind: kind?.id ?? null, name, did: kind ? kind.did : name ? `did this: ${name.toLowerCase()}` : '', day, minutes: minutesIn(text), effort: felt, parts: painful ? [] : parts, pain: painful, painAt: painful ? parts : [], weekly: every, saidDay };
}

/* ---- entries ---- */
export type Draft = Partial<Omit<Entry, 'id' | 'src'>> & { name: string; src?: Partial<Entry['src']> };
/** Fills in what a known activity usually works, and marks that as Form's guess. It never fills in how hard it felt. */
export function entryFrom(d: Draft, id: string, today: number): Entry {
  const k = kindOf(d.kind ?? null), own = d.parts && d.parts.length > 0;
  return {
    id, kind: d.kind ?? null, name: d.name, did: d.did ?? k?.did ?? `did this: ${d.name.toLowerCase()}`, day: d.day ?? today, minutes: d.minutes ?? null, effort: d.effort ?? null, parts: own ? d.parts! : k?.parts ?? [],
    src: { minutes: d.src?.minutes ?? (d.minutes ? 'you' : 'none'), effort: d.src?.effort ?? (d.effort ? 'you' : 'none'), parts: d.src?.parts ?? (own ? 'you' : k ? 'guess' : 'none') },
    pain: !!d.pain, painAt: d.painAt ?? [], note: d.note ?? '', weekly: !!d.weekly, at: d.at ?? null, health: d.health ?? null,
  };
}
export const entryOfReading = (r: Reading, id: string, today: number, note = ''): Entry => entryFrom({ kind: r.kind, name: r.name || 'Something else', did: r.did || undefined, day: r.day, minutes: r.minutes, effort: r.effort, parts: r.parts, pain: r.pain, painAt: r.painAt, weekly: r.weekly, note }, id, today);

/* ---- what it changes ---- */
export type Suggestion = { kind: 'change'; workout: PlannedWorkout; sets: number[]; from: number; to: number; laterDay: number | null; shared: Part[]; why: string };
export type Answer = Suggestion | { kind: 'none'; why: string } | { kind: 'pain'; why: string };
export const PAIN_LINE = 'Form won’t plan around pain. Please have a doctor or physiotherapist look at it before you train that part.';
/** What an entry means for the coming days. Only the next workout within two days is looked at, and only for shared parts. */
export function answer(s: State, e: Pick<Entry, 'day' | 'effort' | 'parts' | 'minutes' | 'pain' | 'name' | 'kind'> & { id?: string }): Answer {
  if (e.pain) return { kind: 'pain', why: PAIN_LINE };
  // Reconsider this entry against the plan it saw, including earlier adjustments.
  const plan = planNow(e.id ? withoutChange(s, e.id) : s);
  const next = plan.find((w) => !w.done && w.day > e.day && w.day >= s.today && w.day - e.day <= 2);
  if (!next) return { kind: 'none', why: 'There’s no workout in the two days after it, so nothing changes.' };
  const at = when(next.day, s.today), whose = at === 'tomorrow' ? 'tomorrow’s' : at === 'today' ? 'today’s' : `${dayName(next.day)}’s`;
  if (!e.effort) return { kind: 'none', why: 'You didn’t say how hard it felt, so the plan stays as it is.' };
  if (e.effort === 'easy') return { kind: 'none', why: `It felt easy, so ${whose} workout stays as planned.` };
  const uses = next.moves.map((m) => m.parts.some((p) => e.parts.includes(p)));
  if (!uses.some(Boolean)) return { kind: 'none', why: e.parts.length ? `${cap(whose)} workout uses other parts of the body, so it stays as planned.` : 'You didn’t say which parts it worked, so the plan stays as it is.' };
  if (e.effort === 'medium' && (e.minutes ?? 60) < 45) return { kind: 'none', why: `It was short, so ${whose} workout stays as planned.` };
  const big = e.effort === 'hard' && (e.minutes ?? 0) >= 180, sets = next.moves.map((m, i) => Math.max(1, m.sets - (uses[i] ? (big ? 2 : 1) : 0)));
  const shared = PARTS.filter((p) => e.parts.includes(p.id) && next.moves.some((m) => m.parts.includes(p.id))).map((p) => p.id);
  const busy = plan.some((w) => weekdayOf(w.day) === weekdayOf(next.day + 1)), ahead = e.day > s.today;
  return { kind: 'change', workout: next, sets, from: total(next), to: sets.reduce((a, b) => a + b, 0), laterDay: busy ? null : next.day + 1, shared, why: `${kindOf(e.kind)?.as ?? e.name} ${ahead ? `on ${dayName(e.day)} works` : 'worked'} your ${partList(shared)}${ahead ? '' : ` ${when(e.day, s.today)}`}, and ${whose} workout uses the same.` };
}

/** What an accepted change did, in a few words. */
export const changeLine = (w: PlannedWorkout): string => (!w.change ? 'As planned' : w.change.how === 'later' ? `Moved from ${dayName(w.was.day)} to ${dayName(w.day)}` : `${total(w)} sets instead of ${w.was.sets}`);

/* ---- Apple Health ---- */
/** Something from Apple Health on the same day that looks like the same thing. */
export const twinOf = (s: State, e: Entry): Arrival | null => (s.health ? s.arrivals.find((a) => a.id === e.health || (!e.health && a.state === 'new' && a.day === e.day && a.kind === kindOf(e.kind)?.health)) ?? null : null);

/* ---- changing things. Each takes the state and gives the next one. ---- */
function withoutChange(s: State, id: string): State {
  const changes = { ...s.changes };
  for (const key of Object.keys(changes) as WorkoutId[]) {
    const change = changes[key];
    if (change?.by !== id) continue;
    if (change.previous) changes[key] = change.previous;
    else delete changes[key];
  }
  return { ...s, changes };
}

/** A change made for an entry follows it: gone when the reason is gone, worked out again when the entry changes. */
const settle = (s: State, id: string): State => {
  const changes = { ...s.changes }, e = s.entries.find((x) => x.id === id);
  for (const key of Object.keys(changes) as WorkoutId[]) if (changes[key]!.by === id) {
    const now = e ? answer(s, e) : null;
    if (!now || now.kind !== 'change' || now.workout.id !== key) return withoutChange(s, id);
    return accept(s, id, changes[key]!.how);
  }
  return { ...s, changes };
};
export const addEntry = (s: State, e: Entry): State => ({ ...s, n: s.n + 1, entries: [...s.entries.filter((x) => x.id !== e.id), e] });
export const editEntry = (s: State, id: string, patch: Partial<Entry>): State => {
  const mine = (key: 'minutes' | 'effort' | 'parts', was: Source): Source => (patch[key] !== undefined ? 'you' : was);
  const entries = s.entries.map((e) => (e.id !== id ? e : { ...e, ...patch, src: { minutes: mine('minutes', e.src.minutes), effort: mine('effort', e.src.effort), parts: mine('parts', e.src.parts), ...patch.src } }));
  return settle({ ...s, entries, kept: s.kept.filter((k) => k !== id) }, id);
};
export const removeEntry = (s: State, id: string): State => {
  const gone = s.entries.find((e) => e.id === id);
  return settle({ ...s, entries: s.entries.filter((e) => e.id !== id), arrivals: s.arrivals.map((a) => (a.id === gone?.health ? { ...a, state: 'new' } : a)) }, id);
};
export function accept(s: State, entryId: string, how: How): State {
  const e = s.entries.find((x) => x.id === entryId), a = e && answer(s, e);
  if (!a || a.kind !== 'change') return s;
  const change: Change = {
    how, by: entryId, previous: a.workout.change ?? undefined,
    sets: how === 'lighter' ? a.sets : a.workout.moves.map((m) => m.sets),
    day: how === 'later' ? a.laterDay ?? a.workout.day : a.workout.day,
  };
  return { ...s, kept: s.kept.filter((k) => k !== entryId), changes: { ...s.changes, [a.workout.id]: change } };
}
export const keepPlan = (s: State, entryId: string): State => {
  return { ...withoutChange(s, entryId), kept: [...s.kept.filter((k) => k !== entryId), entryId] };
};
export const changeBy = (s: State, entryId: string): Change | null => Object.values(s.changes).find((c) => c?.by === entryId) ?? null;
/** Mine and Apple Health's are one thing. The person's own words stay; only the length may be taken over. */
export const sameThing = (s: State, entryId: string, arrivalId: string, useLength: boolean): State => {
  const a = s.arrivals.find((x) => x.id === arrivalId)!;
  const entries = s.entries.map((e) => (e.id !== entryId ? e : { ...e, health: arrivalId, at: e.at ?? a.at, ...(useLength || e.minutes === null ? { minutes: a.minutes, src: { ...e.src, minutes: 'health' as const } } : {}) }));
  return settle({ ...s, entries, arrivals: s.arrivals.map((x) => (x.id === arrivalId ? { ...x, state: 'same' } : x)) }, entryId);
};
export const notSame = (s: State, entryId: string): State => {
  const link = s.entries.find((e) => e.id === entryId)?.health;
  return { ...s, entries: s.entries.map((e) => (e.id === entryId ? { ...e, health: null } : e)), arrivals: s.arrivals.map((x) => (x.id === link ? { ...x, state: 'new' } : x)) };
};
export const countArrival = (s: State, id: string, effort: Effort | null): State => {
  const a = s.arrivals.find((x) => x.id === id)!, k = KINDS.find((x) => x.health === a.kind)!;
  const e = entryFrom({ kind: k.id, name: a.name, did: k.did, day: a.day, minutes: a.minutes, effort, at: a.at, health: a.id, src: { minutes: 'health' } }, `e${s.n + 1}`, s.today);
  return { ...addEntry(s, e), arrivals: s.arrivals.map((x) => (x.id === id ? { ...x, state: 'counted' } : x)) };
};
export const leaveOut = (s: State, id: string): State => ({ ...s, arrivals: s.arrivals.map((x) => (x.id === id ? { ...x, state: 'out' } : x)) });

/* ---- the week round a regular thing ---- */
const usesOf = (w: Workout): Set<Part> => new Set(w.moves.flatMap((m) => m.parts));
/** How much a thing and a workout ask of the same parts. Legs and lower back need the space most. */
const WEIGHT: Partial<Record<Part, number>> = { legs: 3, back: 2 };
export const clash = (parts: readonly Part[], w: Workout): number => { const u = usesOf(w); return parts.filter((p) => u.has(p)).reduce((n, p) => n + (WEIGHT[p] ?? 0.5), 0); };
const IDS: readonly WorkoutId[] = ['mon', 'wed', 'fri', 'sun'];
/** What the coming Monday-to-Sunday uses for each workout. Monday's is the one that repeats. */
export const homeWeek = (): Record<WorkoutId, number> => ({ mon: 0, wed: 2, fri: 4, sun: 6 });
/** Keeps the same four workouts and finds days that give the shared parts a day's space, moving as little as possible. */
export function weekAround(regulars: readonly Pick<Regular, 'weekday' | 'parts' | 'effort'>[]): Record<WorkoutId, number> {
  const start = homeWeek(), home = IDS.map((id) => start[id]); let best = home, low = Infinity;
  const heavy = regulars.filter((r) => r.effort !== 'easy'), apart = (a: number, b: number) => { const d = Math.abs(a - b); return Math.min(d, 7 - d); };
  const cost = (days: number[]): number => {
    let c = 0;
    days.forEach((d, i) => { if (d !== home[i]) c += 0.8 + apart(d, home[i]) * 0.05; for (const r of heavy) { const n = clash(r.parts, baseWorkout(IDS[i])); if (d === r.weekday) c += 3 + n; else if (apart(d, r.weekday) === 1) c += n; } });
    for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) if (apart(days[i], days[j]) === 1) c += 0.4 + clash([...usesOf(baseWorkout(IDS[i]))], baseWorkout(IDS[j])) * 0.4;
    return c - (home.every((d, i) => d === days[i]) ? 0.01 : 0);
  };
  const go = (days: number[]) => { if (days.length === 4) { const c = heavy.length ? cost(days) : days.every((d, i) => d === home[i]) ? -1 : 0; if (c < low - 1e-9) { low = c; best = days; } return; } for (let d = 0; d < 7; d += 1) if (!days.includes(d)) go([...days, d]); };
  go([]);
  return { mon: best[0], wed: best[1], fri: best[2], sun: best[3] };
}

/* ---- starting points ---- */
const old = (id: string, kind: string, day: number, minutes: number, effort: Effort, at: number): Entry => entryFrom({ kind, name: kindOf(kind)!.name, day, minutes, effort, at }, id, 0);
export const ARRIVALS: readonly Arrival[] = [
  { id: 'h-walk', kind: 'walk', name: 'Outdoor walk', day: -1, at: 10.2, minutes: 84, state: 'new' },
  { id: 'h-tennis', kind: 'tennis', name: 'Tennis', day: 0, at: 9.5, minutes: 72, state: 'new' },
];
export const START: State = {
  today: 0, entries: [old('p1', 'garden', -3, 120, 'medium', 14), old('p2', 'tennis', -7, 75, 'hard', 9.5), old('p3', 'yoga', -6, 60, 'easy', 18), old('p4', 'tennis', -14, 75, 'hard', 9.5)],
  arrivals: [...ARRIVALS], changes: {}, kept: [], regulars: [], health: true, skipShort: false, order: {}, n: 10, undo: null,
};
export const EMPTY: State = { ...START, entries: [], arrivals: [], health: false };
/** Runs changes one after another, for a named starting point and for tests. */
export const after = (s: State, ...steps: ((s: State) => State)[]): State => steps.reduce((x, f) => f(x), s);
export const boxes = (id = 'e1'): Entry => entryFrom({ kind: 'boxes', name: 'Moving boxes', day: -1, minutes: 360, effort: 'hard', at: 9 }, id, 0);
