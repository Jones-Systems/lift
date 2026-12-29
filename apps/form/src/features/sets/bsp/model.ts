// One invented person's notes, shared by all ten versions, and the rules every version keeps:
// warning signs come before anything else, nothing is named or explained as a cause, counts come only from the notes, and
// every change can be undone. No screen code here.
export type Fn = 'usual' | 'careful' | 'avoided';
/** 0 not noticed, 1 noticed, 2 got in the way. */
export type Level = 0 | 1 | 2;
export type FollowId = 'stairs' | 'side' | 'kneel';
export type Day = { level: Level | null; follow: Partial<Record<FollowId, Fn>>; words?: string };
export type Spot = {
  id: string; name: string; /** The place on the body, see `PLACES`. */ place: string; kind: 'now' | 'settled' | 'always';
  feel: string; stops: string; since: string; /** Index of the first day noted. */ from: number; quietSince?: string; days: Day[]; words: string;
};
export type Change = { id: string; move: string; now: string; was: string; date: string; why: string; spot: string; state: 'on' | 'proposed' | 'undone'; group: 'eased' | 'out' };
export type Question = { id: string; text: string; asked: boolean };
/** A place in a movement where something was felt: `at` is how much of the way, 100 the far end. */
export type Moment = { id: string; move: string; day: number; at: number; feel: 'noticed' | 'stopped' | 'nothing' };
export type Data = { /** Only the version that marks movements fills this. */ moments: Moment[]; spots: Spot[]; changes: Change[]; questions: Question[]; leftOut: string[]; advice: string | null; /** A warning sign that was kept and not yet looked at by anyone. */ waiting: SignId | null };

const DAY = 86_400_000, FIRST = Date.UTC(2026, 11, 8);
/** Day 0 is Tuesday 8 December 2026. Today is day 21, Tuesday 29 December. */
export const TODAY = 21;
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function dateOf(day: number): { weekday: string; day: number; month: string; short: string; long: string } {
  const d = new Date(FIRST + day * DAY), weekday = WEEK[d.getUTCDay()], n = d.getUTCDate(), month = MONTH[d.getUTCMonth()];
  return { weekday, day: n, month, short: `${n} ${month.slice(0, 3)}`, long: `${weekday} ${n} ${month}` };
}

const LEVELS: Level[] = [2, 2, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 2, 1, 0, 1, 0, 1, 0, 0, 0];
const fn = (s: string): Fn[] => [...s].map((c) => (c === 'U' ? 'usual' : c === 'C' ? 'careful' : 'avoided'));
const STAIRS = fn('AACCCACCACCCCCUCUCUUU'), SIDE = fn('AAACCACCCCUCCUUUUUUUU'), KNEEL = fn('AAAAAAAAACCACCCACCCCU');
const WORDS: Record<number, string> = {
  0: 'Sore going down to the kitchen. Fine once I got moving.', 5: 'Back again, first thing. Took the stairs one at a time.', 8: 'Caught me on the way down.',
  12: 'Same as last week, the morning after.', 14: 'Forgot about it until lunchtime.', 17: 'Stiff after the long drive.', 20: 'Knelt to do the laundry. Fine.',
};

export const FOLLOW: Record<FollowId, { title: string; ask: string; does: string; words: Record<Fn, string> }> = {
  stairs: { title: 'Going down stairs', ask: 'How were the stairs today?', does: 'go down stairs', words: { usual: 'As usual', careful: 'Carefully', avoided: 'Avoided them' } },
  side: { title: 'Sleeping on my left side', ask: 'Could you sleep on your left side?', does: 'sleep on my left side', words: { usual: 'As usual', careful: 'For a while', avoided: 'Not at all' } },
  kneel: { title: 'Kneeling on the floor', ask: 'How was kneeling today?', does: 'kneel on the floor', words: { usual: 'As usual', careful: 'With a cushion', avoided: 'Avoided it' } },
};
export const FOLLOWS: readonly FollowId[] = ['stairs', 'side', 'kneel'];

/** What else happened, by day. Each is something the app already knows or the person noted; -1 is Monday 7 December. */
export type EventId = 'lunges' | 'drives' | 'nights';
export const EVENTS: Record<EventId, { title: string; one: string; after: string; days: readonly number[] }> = {
  lunges: { title: 'Lunges', one: 'lunges', after: 'the morning after lunges', days: [-1, 4, 7, 11] },
  drives: { title: 'Long drives', one: 'a long drive', after: 'the day after a long drive', days: [10, 16] },
  nights: { title: 'Short nights', one: 'a night under six hours', after: 'the day after a short night', days: [3, 9, 14] },
};
/** Training days in the same weeks. */
export const WORKOUTS: Record<number, string> = { [-1]: 'Legs, with lunges', 2: 'Upper body', 4: 'Legs, with lunges', 7: 'Legs, with lunges', 9: 'Upper body', 11: 'Legs, with lunges', 14: 'Legs, no lunges', 18: 'Upper body', 20: 'Legs, no lunges' };

export function initialData(): Data {
  const days: Day[] = LEVELS.map((level, i) => ({ level, follow: { stairs: STAIRS[i], side: SIDE[i], kneel: KNEEL[i] }, words: WORDS[i] }));
  days.push({ level: null, follow: {} });
  return {
    spots: [
      { id: 'knee', name: 'Left knee', place: 'kneeL', kind: 'now', feel: 'aches', stops: 'going down stairs', since: '8 December', from: 0, days, words: 'Front of the knee, below the kneecap.' },
      { id: 'back', name: 'Lower back', place: 'lowBack', kind: 'settled', feel: 'was stiff', stops: 'getting out of bed', since: '24 November', from: -14, quietSince: '12 December', days: [], words: 'Stiff first thing for about two weeks.' },
      { id: 'shoulder', name: 'Right shoulder', place: 'shoulderR', kind: 'always', feel: 'operated on', stops: 'heavy lifting overhead', since: 'March 2014', from: -999, days: [], words: 'Operation in March 2014. I keep overhead lifting light.' },
    ],
    changes: [
      { id: 'lunge', move: 'Reverse lunge', now: 'Left out', was: '3 sets of 10', date: '20 December', why: 'You asked for a break from them.', spot: 'knee', state: 'on', group: 'out' },
      { id: 'squat', move: 'Back squat', now: '30 kg, a little higher', was: '40 kg, full depth', date: '16 December', why: 'You said the bottom was uncomfortable.', spot: 'knee', state: 'on', group: 'eased' },
      { id: 'press', move: 'Overhead press', now: 'Never above 15 kg', was: 'Your own rule', date: 'Always', why: 'Right shoulder, operation in 2014.', spot: 'shoulder', state: 'on', group: 'eased' },
      { id: 'row', move: 'Kneeling row', now: 'Bent-over row', was: 'Kneeling row', date: 'From Thursday', why: 'You are careful with kneeling.', spot: 'knee', state: 'proposed', group: 'eased' },
    ],
    questions: [
      { id: 'q1', text: 'What should I leave alone for now?', asked: true },
      { id: 'q2', text: 'What would tell us it is getting better?', asked: true },
      { id: 'q3', text: 'When could I try lunges again?', asked: true },
      { id: 'q4', text: 'What would make you want to see me sooner?', asked: false },
      { id: 'q5', text: 'Is there anything I should stop worrying about?', asked: false },
    ],
    moments: [], leftOut: [], advice: null, waiting: null,
  };
}
/** Movements in the plan. Counts on screen come from here and from the changes. */
export const MOVES: readonly string[] = ['Back squat', 'Reverse lunge', 'Romanian deadlift', 'Deadlift', 'Calf raise', 'Bench press', 'Push-up', 'Overhead press', 'Lateral raise', 'Kneeling row', 'Pull-up', 'Biceps curl', 'Side plank', 'Farmer carry'];
export function planCount(changes: readonly Change[]): { all: number; usual: number; eased: number; out: number } {
  const on = changes.filter((c) => c.state === 'on'), out = on.filter((c) => c.group === 'out').length, eased = on.length - out;
  return { all: MOVES.length, usual: MOVES.length - on.length, eased, out };
}

/* ---------------- counting, never explaining ---------------- */

export const noted = (days: readonly Day[], from: number, to: number): Day[] => days.slice(Math.max(0, from), to + 1).filter((d) => d.level !== null);
/** Days noticed and days it got in the way, out of the days with a note. */
export function countLevels(days: readonly Day[], from: number, to: number): { of: number; noticed: number; inWay: number } {
  const list = noted(days, from, to);
  return { of: list.length, noticed: list.filter((d) => d.level! > 0).length, inWay: list.filter((d) => d.level === 2).length };
}
export function countFollow(days: readonly Day[], id: FollowId, from: number, to: number): Record<Fn, number> & { of: number } {
  const out = { usual: 0, careful: 0, avoided: 0, of: 0 };
  for (const d of days.slice(Math.max(0, from), to + 1)) { const f = d.follow[id]; if (f) { out[f] += 1; out.of += 1; } }
  return out;
}
/** Fewer than this many happenings says nothing, and the app says that instead of a count. */
export const ENOUGH = 3;
export type Overlap = { hits: number; of: number; otherHits: number; otherOf: number; enough: boolean };
/** How often it got in the way on the day after something, and on all the other days. */
export function sameDays(days: readonly Day[], event: EventId): Overlap {
  const after = new Set(EVENTS[event].days.map((d) => d + 1)); let hits = 0, of = 0, otherHits = 0, otherOf = 0;
  days.forEach((d, i) => { if (d.level === null) return; const on = after.has(i), hit = d.level === 2; if (on) { of += 1; if (hit) hits += 1; } else { otherOf += 1; if (hit) otherHits += 1; } });
  return { hits, of, otherHits, otherOf, enough: of >= ENOUGH };
}
export function sameDaysLine(days: readonly Day[], event: EventId): string {
  const o = sameDays(days, event), e = EVENTS[event];
  if (!o.of) return `No notes yet for ${e.after.replace(/^the/, 'any')}.`;
  if (!o.enough) return `Only ${o.of} ${e.title.toLowerCase()} so far. Too few to say anything.`;
  return `It got in the way on ${o.hits} of ${o.of} days that came after ${e.one}, and on ${o.otherHits} of ${o.otherOf} other days.`;
}
export const NOT_A_CAUSE = 'These happened on the same days. That doesn’t show one caused the other.';

/** Three notes in a row that never ease and end worse than they began: time to ask someone, whatever the plan says. */
export function gettingWorse(days: readonly Day[]): boolean {
  const l = days.filter((d) => d.level !== null).slice(-3).map((d) => d.level!);
  return l.length === 3 && l[2] === 2 && l[1] >= l[0] && l[2] > l[0];
}
/** Quiet days up to and including the last note. */
export function quietRun(days: readonly Day[]): number {
  let n = 0; const list = days.filter((d) => d.level !== null);
  for (let i = list.length - 1; i >= 0 && list[i].level === 0; i -= 1) n += 1;
  return n;
}

/** Each time it started to get in the way, how long that lasted, and what the days after were like, up to the next time. */
export type BadSpell = { start: number; lasted: number; after: (Level | null)[] };
export function badSpells(days: readonly Day[]): BadSpell[] {
  const starts = days.flatMap((d, i) => (d.level === 2 && days[i - 1]?.level !== 2 ? [i] : []));
  return starts.map((start, k) => { let lasted = 0; while (days[start + lasted]?.level === 2) lasted += 1; return { start, lasted, after: days.slice(start, starts[k + 1] ?? days.length).map((d) => d.level) }; });
}

/* ---------------- warning signs ---------------- */

export type SignId = 'chest' | 'severe' | 'numb' | 'swelling' | 'fall' | 'spreading';
export type Sign = { id: SignId; label: string; urgency: 'now' | 'today'; title: string; body: string };
export const SIGNS: readonly Sign[] = [
  { id: 'chest', label: 'Chest pain, or trouble breathing', urgency: 'now', title: 'Call for emergency help now', body: 'Chest pain, chest pressure or trouble breathing needs help straight away. Stop what you’re doing. Don’t drive yourself.' },
  { id: 'severe', label: 'Sudden or severe pain', urgency: 'now', title: 'Get medical help now', body: 'Pain that is severe or came on suddenly needs to be looked at right away. If you can’t get there safely, call for emergency help.' },
  { id: 'numb', label: 'Numbness or weakness', urgency: 'now', title: 'Get medical help now', body: 'Call for emergency help if it came on suddenly, is on one side, affects your face or speech, or comes with trouble controlling your bladder or bowels. Otherwise speak to a doctor today.' },
  { id: 'fall', label: 'A fall, a knock or a twist', urgency: 'today', title: 'See someone today', body: 'Have it looked at before you train on it. If you can’t put weight on it, you hit your head, or it looks out of shape, get emergency help.' },
  { id: 'swelling', label: 'Swelling, heat or redness', urgency: 'today', title: 'See someone today', body: 'Speak to a doctor today. If you also feel feverish or unwell, or your calf is swollen and painful, get help right away.' },
  { id: 'spreading', label: 'Spreading or getting worse', urgency: 'today', title: 'Time to see someone', body: 'Pain that spreads, keeps getting worse or wakes you at night is a reason to speak to a doctor or physio soon, not to wait and see.' },
];
export const signOf = (id: SignId): Sign => SIGNS.find((s) => s.id === id)!;
const TELLS: readonly [SignId, RegExp][] = [
  ['chest', /\bchest\b|breath|heart (attack|racing)/i],
  ['numb', /\bnumb|\bweak(ness)?\b|pins and needles|tingl|can.?t (feel|move)|bladder|bowel|face droop|slurr/i],
  ['severe', /\bsevere|\bunbearable|\bexcruciat|\bagony|worst pain|sudden(ly)?\b/i],
  ['fall', /\bfell\b|\bfall(en)?\b|\btripped\b|\bslipped\b|\btwisted\b|\bknocked\b|heard a (pop|snap|crack)|can.?t put weight/i],
  ['swelling', /\bswoll?en|\bswell|\bhot to|\bred and\b|\bfever/i],
  ['spreading', /\bspread|\bworse\b|\bworsening|wakes? me|woke me|shoot(s|ing) down/i],
];
const NEGATED = /\b(no|not|without|isn.?t|wasn.?t|never|didn.?t|hasn.?t)\b[^.,;]{0,18}$/i;
/** Warning signs in someone's own words, most urgent first. A plain "no swelling" does not count; anything unclear does. */
export function signsIn(text: string): SignId[] {
  return TELLS.filter(([, r]) => { const m = r.exec(text); return !!m && !NEGATED.test(text.slice(0, m.index)); }).map(([id]) => id);
}

/* ---------------- the page for an appointment ---------------- */

export type Part = { id: string; title: string; text: string };
export function summary(data: Data): Part[] {
  const knee = data.spots.find((s) => s.id === 'knee'); if (!knee) return [];
  const w1 = countLevels(knee.days, 0, 6), w3 = countLevels(knee.days, 14, 20), all = countLevels(knee.days, 0, TODAY), o = sameDays(knee.days, 'lunges');
  const st = countFollow(knee.days, 'stairs', 14, 20), kn = countFollow(knee.days, 'kneel', 14, 20);
  const on = data.changes.filter((c) => c.state === 'on' && c.spot === 'knee').map((c) => `${c.move}: ${c.now.toLowerCase()} since ${c.date}`), always = data.spots.filter((s) => s.kind === 'always'), old = data.spots.filter((s) => s.kind === 'settled');
  const parts: Part[] = [
    { id: 'what', title: 'What it is like', text: `${knee.name}, since ${knee.since}. It ${knee.feel} ${knee.stops}. ${knee.words}` },
    { id: 'change', title: 'How it has changed', text: `First week: noticed on ${w1.noticed} of ${w1.of} days, in the way on ${w1.inWay}. Last week: noticed on ${w3.noticed} of ${w3.of}, in the way on ${w3.inWay}.` },
    { id: 'can', title: 'What I can do', text: `Stairs as usual on ${st.usual} of the last ${st.of} days. Kneeling as usual on ${kn.usual} of ${kn.of}. Sleeping on that side is fine again.` },
    { id: 'around', title: 'What was going on', text: `It got in the way on ${all.inWay} days. ${o.hits} of them came the day after lunges.` },
    { id: 'plan', title: 'What I changed', text: on.length ? `${on.join('. ')}.` : 'Nothing in my training.' },
    { id: 'always', title: 'Worth knowing', text: [...always.map((s) => `${s.name}: ${s.words}`), ...old.map((s) => `${s.name}: quiet since ${s.quietSince}.`)].join(' ') },
  ];
  if (data.moments.length) {
    const say = (id: string, name: string, way: string) => { const l = data.moments.filter((m) => m.move === id && m.feel !== 'nothing').sort((a, b) => a.day - b.day), a = l[0], b = l[l.length - 1]; return !a ? '' : `${name}: felt ${a.at}% of the way ${way} on ${dateOf(a.day).day} ${dateOf(a.day).month}${a === b ? '' : `, ${b.at}% on ${dateOf(b.day).day} ${dateOf(b.day).month}`}.`; };
    parts.splice(2, 0, { id: 'moves', title: 'Where in a movement', text: [say('back-squat', 'Back squat', 'down'), say('reverse-lunge', 'Reverse lunge', 'down')].filter(Boolean).join(' ') });
  }
  return parts.filter((p) => p.text.trim());
}

/* ---------------- places on the body ---------------- */

export type Place = { id: string; name: string; view: 'front' | 'back' };
const pair = (id: string, name: string, view: Place['view']): Place[] => [{ id: `${id}L`, name: `Left ${name}`, view }, { id: `${id}R`, name: `Right ${name}`, view }];
export const PLACES: readonly Place[] = [
  ...pair('knee', 'knee', 'front'), ...pair('hip', 'hip', 'front'), ...pair('shoulder', 'shoulder', 'front'), ...pair('elbow', 'elbow', 'front'), ...pair('wrist', 'wrist or hand', 'front'),
  ...pair('thigh', 'thigh', 'front'), ...pair('shin', 'shin', 'front'), ...pair('ankle', 'ankle or foot', 'front'), ...pair('upperArm', 'upper arm', 'front'), ...pair('forearm', 'forearm', 'front'),
  { id: 'chest', name: 'Chest', view: 'front' }, { id: 'belly', name: 'Belly', view: 'front' }, { id: 'neck', name: 'Neck', view: 'back' }, { id: 'head', name: 'Head', view: 'front' },
  { id: 'upperBack', name: 'Upper back', view: 'back' }, { id: 'lowBack', name: 'Lower back', view: 'back' }, ...pair('buttock', 'buttock', 'back'), ...pair('hamstring', 'back of the thigh', 'back'), ...pair('backKnee', 'back of the knee', 'back'), ...pair('calf', 'calf', 'back'),
];
export const placeOf = (id: string): Place => PLACES.find((p) => p.id === id) ?? { id, name: 'Somewhere else', view: 'front' };
export const COMMON_PLACES: readonly string[] = ['kneeL', 'kneeR', 'hipL', 'hipR', 'lowBack', 'neck', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'ankleL', 'ankleR', 'wristL', 'wristR'];
export const FEELS: readonly string[] = ['aches', 'is stiff', 'is sharp', 'burns', 'catches', 'is tender'];
export const STOPS: readonly string[] = ['going down stairs', 'kneeling', 'sleeping on it', 'getting up', 'reaching up', 'walking far', 'nothing much'];

export function newSpot(id: string, place: string, feel: string, stops: string): Spot {
  const days: Day[] = Array.from({ length: TODAY + 1 }, () => ({ level: null, follow: {} })); days[TODAY] = { level: stops === 'nothing much' ? 1 : 2, follow: {} };
  return { id, name: placeOf(place).name, place, kind: 'now', feel, stops, since: `${dateOf(TODAY).day} ${dateOf(TODAY).month}`, from: TODAY, days, words: '' };
}
