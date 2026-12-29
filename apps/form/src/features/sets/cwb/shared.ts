// One invented training log, the reports read from it, and the rules every version shares: what fits on a page, what a
// change does, and how it is undone. All numbers are samples. Nothing here is sent or kept.
export type What = 'lifted' | 'minutes' | 'sets' | 'alignment' | 'strength';
export type Focus = 'all' | 'press' | 'pull' | 'legs';
export type Span = 4 | 12 | 26;
export type Report = Readonly<{ what: What; focus: Focus; span: Span }>;
export type PieceId = 'next' | 'week' | 'coach' | `r:${What}:${Focus}:${Span}`;
export type TabId = 'start' | 'plan' | 'progress' | 'coach' | 'body' | 'learn' | 'community';
export type Where = 'web' | 'phone' | 'both';

/* ---------------- the sample log: 26 weeks, Monday to Sunday, up to Sunday, December 27 ---------------- */

type Week = Readonly<{ sessions: number; minutes: number; lifted: number; alignment: number }>;
const w = (sessions: number, minutes: number, lifted: number, alignment: number): Week => ({ sessions, minutes, lifted, alignment });
export const WEEKS: readonly Week[] = [
  w(2, 68, 7200, 1), w(3, 104, 10900, 2), w(3, 110, 11400, 2), w(2, 72, 7800, 1), w(3, 112, 11900, 3), w(3, 118, 12300, 3),
  w(0, 0, 0, 0), w(2, 70, 7600, 1), w(3, 115, 12100, 2), w(3, 120, 12800, 3), w(3, 122, 13100, 3), w(2, 80, 8900, 2),
  w(3, 124, 13400, 3), w(3, 121, 13300, 4), w(3, 126, 13900, 3), w(2, 82, 9300, 2), w(3, 125, 14100, 4), w(3, 128, 14300, 3),
  w(3, 124, 14000, 4), w(3, 130, 14800, 4), w(2, 84, 9900, 3), w(1, 40, 4700, 1), w(3, 127, 14600, 4), w(3, 131, 15200, 4),
  w(3, 129, 15000, 5), w(3, 118, 14200, 3),
];
const FIRST_MONDAY = Date.UTC(2026, 5, 29), DAY = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS: Record<string, string> = { Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
const short = (time: number) => { const d = new Date(time); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; };
/** The Monday a week starts on, such as "Dec 21". */
export const weekLabel = (index: number) => short(FIRST_MONDAY + index * 7 * DAY);

export type Lift = 'bench' | 'overhead' | 'row' | 'squat' | 'deadlift';
export const LIFT_NAMES: Record<Lift, string> = {
  bench: 'Bench press', overhead: 'Overhead press', row: 'Bent-over row', squat: 'Back squat', deadlift: 'Deadlift',
};
export const LIFT_MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
/** The heaviest set of 8 logged in each month, and on how many days the lift was logged. */
export const LIFTS: Record<Lift, { best: readonly number[]; days: readonly number[] }> = {
  bench: { best: [75, 75, 80, 85, 85, 90], days: [6, 4, 6, 6, 5, 8] },
  overhead: { best: [45, 45, 45, 50, 50, 50], days: [3, 2, 3, 3, 1, 4] },
  row: { best: [70, 75, 75, 80, 85, 85], days: [6, 4, 6, 6, 5, 8] },
  squat: { best: [95, 95, 105, 110, 115, 120], days: [6, 4, 6, 6, 5, 8] },
  deadlift: { best: [125, 125, 135, 145, 145, 155], days: [3, 2, 3, 3, 2, 4] },
};
const LIFTS_FOR: Record<Focus, readonly Lift[]> = { all: ['squat', 'bench'], press: ['bench', 'overhead'], pull: ['row'], legs: ['squat', 'deadlift'] };
const SHARE: Record<Focus, number> = { all: 1, press: 0.28, pull: 0.27, legs: 0.45 };

/** Sets per session of each muscle, averaged over the sample week's three sessions. */
const MUSCLES: readonly (readonly [string, number])[] = [
  ['Legs', 3.7], ['Back', 2.8], ['Chest', 2], ['Hips', 1.7], ['Shoulders', 1.5], ['Arms', 1.3], ['Trunk', 1.1],
];
const FOCUS_MUSCLES: Record<Focus, readonly string[]> = {
  all: MUSCLES.map(([name]) => name), press: ['Chest', 'Shoulders', 'Arms'], pull: ['Back', 'Arms'], legs: ['Legs', 'Hips'],
};

const last = <T,>(items: readonly T[], count: number) => items.slice(items.length - count);
const sum = (items: readonly number[]) => items.reduce((total, item) => total + item, 0);
export const fmt = (value: number) => Math.round(value).toLocaleString('en-US');

/* ---------------- sessions, always adding up to their week ---------------- */

export type Session = Readonly<{ id: string; week: number; title: string; date: string; day: string; minutes: number; lifted: number }>;
const SPLITS: Record<number, readonly { title: string; offset: number; minutes: number; lifted: number }[]> = {
  0: [],
  1: [{ title: 'Whole body', offset: 1, minutes: 1, lifted: 1 }],
  2: [{ title: 'Upper body', offset: 0, minutes: 0.48, lifted: 0.45 }, { title: 'Lower body', offset: 2, minutes: 0.52, lifted: 0.55 }],
  3: [{ title: 'Upper body', offset: 0, minutes: 0.34, lifted: 0.33 }, { title: 'Lower body', offset: 2, minutes: 0.36, lifted: 0.41 },
    { title: 'Whole body', offset: 5, minutes: 0.3, lifted: 0.26 }],
};
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export function sessionsOf(index: number): Session[] {
  const week = WEEKS[index], plan = SPLITS[week.sessions];
  let minutes = week.minutes, lifted = week.lifted;
  return plan.map((part, at) => {
    const final = at === plan.length - 1;
    const mins = final ? minutes : Math.round(week.minutes * part.minutes), load = final ? lifted : Math.round((week.lifted * part.lifted) / 100) * 100;
    minutes -= mins; lifted -= load;
    return { id: `${index}-${at}`, week: index, title: part.title, day: DAY_NAMES[part.offset], date: short(FIRST_MONDAY + (index * 7 + part.offset) * DAY), minutes: mins, lifted: load };
  });
}
export const LAST_SESSION = sessionsOf(25)[2];
export const LAST_MOVES = [
  { name: 'Back squat', done: '3 sets of 8 at 115 lb', before: 'same as last Saturday' },
  { name: 'Bench press', done: '3 sets of 8 at 90 lb', before: '5 lb more than last Saturday' },
  { name: 'Bent-over row', done: '3 sets of 8 at 85 lb', before: 'same as last Saturday' },
] as const;
export const NEXT = {
  day: 'Tomorrow', date: 'Monday, December 28', title: 'Upper body', minutes: 42,
  moves: ['Bench press', 'Bent-over row', 'Overhead press', 'Biceps curl'],
  sets: ['3 sets of 8 at 90 lb', '3 sets of 8 at 85 lb', '3 sets of 8 at 50 lb', '2 sets of 12 at 20 lb'],
} as const;
export const COMING = [
  { day: 'Mon', date: '28', title: 'Upper body', minutes: 42, kind: 'train' }, { day: 'Tue', date: '29', title: 'Alignment', minutes: 10, kind: 'align' },
  { day: 'Wed', date: '30', title: 'Lower body', minutes: 45, kind: 'train' }, { day: 'Thu', date: '31', title: 'Alignment', minutes: 10, kind: 'align' },
  { day: 'Fri', date: '1', title: 'Free', minutes: 0, kind: 'free' }, { day: 'Sat', date: '2', title: 'Whole body', minutes: 36, kind: 'train' },
  { day: 'Sun', date: '3', title: 'Alignment', minutes: 10, kind: 'align' },
] as const;

/* ---------------- reports ---------------- */

export const reportId = (r: Report): PieceId => `r:${r.what}:${r.focus}:${r.span}`;
export function reportOf(id: PieceId): Report | null {
  if (!id.startsWith('r:')) return null;
  const [, what, focus, span] = id.split(':');
  return { what: what as What, focus: focus as Focus, span: Number(span) as Span };
}
export const WHAT_NAMES: Record<What, string> = {
  lifted: 'Weight lifted', minutes: 'Minutes', sets: 'Sets by muscle', alignment: 'Alignment work', strength: 'Steady strength',
};
export const FOCUS_NAMES: Record<Focus, string> = { all: 'everything', press: 'pressing', pull: 'pulling', legs: 'legs' };
export const SPAN_NAMES: Record<Span, string> = { 4: 'the last 4 weeks', 12: 'the last 12 weeks', 26: 'the last 6 months' };
/** Minutes and alignment work are not logged by movement, so they cannot be narrowed to pressing or legs. */
export const canFocus = (what: What) => what === 'lifted' || what === 'sets' || what === 'strength';
export const tidyReport = (r: Report): Report => ({ ...r, focus: canFocus(r.what) ? r.focus : 'all', span: r.what === 'strength' ? 26 : r.span });

export type Plot =
  | { form: 'bars'; labels: string[]; values: number[]; unit: string; first: number }
  | { form: 'rows'; items: { name: string; value: number }[]; unit: string }
  | { form: 'dots'; labels: string[]; values: number[]; of: number; unit: string }
  | { form: 'lines'; labels: readonly string[]; unit: string; series: { name: string; values: readonly number[]; days: readonly number[] }[] };

export function plotOf(r: Report): Plot {
  const first = WEEKS.length - r.span, weeks = last(WEEKS, r.span), labels = weeks.map((_, i) => weekLabel(first + i));
  if (r.what === 'lifted') return { form: 'bars', labels, first, unit: 'lb', values: weeks.map((week) => Math.round((week.lifted * SHARE[r.focus]) / 100) * 100) };
  if (r.what === 'minutes') return { form: 'bars', labels, first, unit: 'min', values: weeks.map((week) => week.minutes) };
  if (r.what === 'alignment') return { form: 'dots', labels, of: 7, unit: 'days', values: weeks.map((week) => week.alignment) };
  if (r.what === 'sets') {
    const sessions = sum(weeks.map((week) => week.sessions));
    return { form: 'rows', unit: 'sets', items: MUSCLES.filter(([name]) => FOCUS_MUSCLES[r.focus].includes(name)).map(([name, each]) => ({ name, value: Math.round(each * sessions) })) };
  }
  return { form: 'lines', labels: LIFT_MONTHS, unit: 'lb', series: LIFTS_FOR[r.focus].map((lift) => ({ name: LIFT_NAMES[lift], values: LIFTS[lift].best, days: LIFTS[lift].days })) };
}

/** Keeps a weight and its unit on one line. */
const tie = (text: string) => text.replace(/ lb/g, '\u00a0lb');
export type Told = Readonly<{ title: string; big: string; bigNote: string; say: string; care?: string }>;
/** Says only what the log holds: totals, highs and lows, and first against last. Never a forecast or a verdict. */
export function tell(r: Report): Told {
  const plot = plotOf(r), about = r.focus === 'all' ? '' : `, ${FOCUS_NAMES[r.focus]}`, title = `${WHAT_NAMES[r.what]}${about}`;
  if (plot.form === 'lines') {
    const said = plot.series.map((s) => (s.values[0] === s.values[5] ? `${s.name} stayed at ${s.values[5]} lb.` : `${s.name} went from ${s.values[0]} lb in July to ${s.values[5]} lb in December.`));
    const thin = plot.series.flatMap((s) => s.days.map((days, i) => ({ days, name: s.name, month: LIFT_MONTHS[i] }))).find((m) => m.days < 2);
    return { title, big: `${plot.series[0].values[5]} lb`, bigNote: `${plot.series[0].name.toLowerCase()}, 8 reps`, say: tie(`${said.join(' ')} These are your heaviest sets of 8 each month.`),
      ...(thin ? { care: `${thin.name} was logged on only one day in ${LONG_MONTHS[thin.month]}, so read that month lightly.` } : {}) };
  }
  if (plot.form === 'rows') {
    const sorted = [...plot.items].sort((a, b) => b.value - a.value), most = sorted[0], least = sorted[sorted.length - 1];
    return { title, big: `${sum(plot.items.map((item) => item.value))}`, bigNote: `sets in ${SPAN_NAMES[r.span]}`, say: `${most.name} had the most sets, ${most.value}. ${least.name} had the fewest, ${least.value}.` };
  }
  const total = sum(plot.values), lastValue = plot.values[plot.values.length - 1];
  if (plot.form === 'dots') return { title, big: `${total}`, bigNote: `days in ${SPAN_NAMES[r.span]}`, say: `You did alignment work on ${total} days in ${SPAN_NAMES[r.span]}, ${lastValue} of them this week.` };
  const top = Math.max(...plot.values), at = plot.labels[plot.values.indexOf(top)];
  if (r.what === 'lifted') return { title, big: `${fmt(lastValue)} lb`, bigNote: 'this week', say: tie(`${fmt(lastValue)} lb this week. The most in ${SPAN_NAMES[r.span]} was ${fmt(top)} lb, the week of ${at}.`) };
  return { title, big: `${lastValue}`, bigNote: 'minutes this week', say: `${fmt(total)} minutes in ${SPAN_NAMES[r.span]}, about ${Math.round(total / r.span)} a week.` };
}

/* ---------------- questions ---------------- */

export type Asked =
  | { kind: 'report'; report: Report }
  | { kind: 'tabs' }
  | { kind: 'care' }
  | { kind: 'unknown'; about: string };

const CARE = /\b(pain|painful|hurt|hurts|hurting|ache|aches|aching|dizzy|numb|numbness|chest tight|injur\w*|swollen|swelling)\b/;
const NOT_KEPT: readonly (readonly [RegExp, string])[] = [
  [/\b(sleep|slept|sleeping)\b/, 'sleep'], [/\b(weigh|bodyweight|body weight|scale)\b/, 'body weight'], [/\b(eat|food|protein|calorie\w*)\b/, 'food'],
  [/\b(heart|pulse)\b/, 'heart rate'], [/\b(step|steps|walk\w*)\b/, 'steps'],
];
/** Reads a typed question. It answers from the log, sends pain to a person, or says plainly what it cannot answer. */
export function ask(text: string): Asked {
  const q = text.toLowerCase().trim();
  if (CARE.test(q)) return { kind: 'care' };
  if (/\btabs?\b/.test(q)) return { kind: 'tabs' };
  for (const [pattern, about] of NOT_KEPT) if (pattern.test(q)) return { kind: 'unknown', about };
  const focus: Focus = /\b(press\w*|bench|push\w*|chest|overhead)\b/.test(q) ? 'press' : /\b(pull\w*|row\w*|back)\b/.test(q) ? 'pull' : /\b(leg|legs|squat\w*|deadlift\w*|hip|hips|knee|knees)\b/.test(q) ? 'legs' : 'all';
  const span: Span = /\b(year|six months|6 months|half|months)\b/.test(q) ? 26 : /\b(month|four weeks|4 weeks|recent\w*)\b/.test(q) ? 4 : 12;
  const make = (what: What, over: Span = span): Asked => ({ kind: 'report', report: tidyReport({ what, focus, span: over }) });
  if (/\b(align\w*|posture|mobility|stretch\w*)\b/.test(q)) return make('alignment');
  if (/\b(strong\w*|strength|steady|heavier|progress\w*)\b/.test(q)) return make('strength');
  if (/\b(muscle\w*|sets?|neglect\w*|balance\w*|enough|least|missing)\b/.test(q)) return make('sets', 4);
  if (/\b(minutes?|time|long|hours?|often|busy)\b/.test(q)) return make('minutes');
  if (/\b(lift\w*|weight|pounds|lb|total|much)\b/.test(q)) return make('lifted');
  return focus === 'all' ? { kind: 'unknown', about: '' } : make('strength');
}
export const QUESTIONS = [
  'Am I getting stronger at pressing?', 'Which muscles get the fewest sets?', 'How many minutes do I train?', 'Am I keeping up my alignment work?', 'How much do I lift in a week?',
] as const;
/** The question a report answers, for places that name a report by it. */
export function questionFor(r: Report): string {
  const f = r.focus === 'all' ? '' : r.focus === 'legs' ? ' with my legs' : ` at ${FOCUS_NAMES[r.focus]}`;
  if (r.what === 'strength') return `Am I getting stronger${f}?`;
  if (r.what === 'sets') return r.focus === 'all' ? 'Which muscles get the fewest sets?' : `How many sets go to ${FOCUS_NAMES[r.focus]}?`;
  if (r.what === 'minutes') return 'How many minutes do I train?';
  if (r.what === 'alignment') return 'Am I keeping up my alignment work?';
  return r.focus === 'all' ? 'How much do I lift in a week?' : `How much do I lift in a week${f}?`;
}

/* ---------------- a page, its limits, and undo ---------------- */

export type Page = Readonly<{ pieces: readonly PieceId[]; tabs: readonly TabId[]; where: Where }>;
export const TAB_NAMES: Record<TabId, string> = {
  start: 'Today', plan: 'Plan', progress: 'Progress', coach: 'Coach', body: 'Body', learn: 'Learn', community: 'Community',
};
export const ALL_TABS: readonly TabId[] = ['start', 'plan', 'progress', 'coach', 'body', 'learn', 'community'];
export const R = {
  lifted: 'r:lifted:all:12', minutes: 'r:minutes:all:12', sets: 'r:sets:all:4', alignment: 'r:alignment:all:12', strength: 'r:strength:all:26',
  pressing: 'r:strength:press:26', legs: 'r:strength:legs:26', pulling: 'r:strength:pull:26',
} as const satisfies Record<string, PieceId>;
export const NORMAL: Page = { pieces: ['next', R.lifted, R.sets, R.alignment], tabs: ['start', 'plan', 'progress', 'coach'], where: 'web' };
export const CROWDED: Page = { ...NORMAL, pieces: ['next', R.lifted, R.minutes, R.sets, R.alignment, R.strength, R.pressing, R.legs, 'coach', 'week'] };
export const CATALOG: readonly PieceId[] = ['next', 'week', R.lifted, R.minutes, R.sets, R.alignment, R.strength, R.pressing, 'coach'];
export const PIECE_NAMES: Record<'next' | 'week' | 'coach', string> = { next: 'Next session', week: 'The week ahead', coach: 'A word from Coach' };
export function nameOf(id: PieceId): string {
  const report = reportOf(id);
  return report ? tell(report).title : PIECE_NAMES[id as 'next'];
}
export const WHERE_SAYS: Record<Where, string> = {
  web: 'Changes show on this website. Your phone stays as it is.', phone: 'Changes show on your phone. This website stays as it is.', both: 'Changes show on this website and on your phone.',
};

export const without = <T,>(items: readonly T[], item: T) => items.filter((each) => each !== item);
export function moved<T>(items: readonly T[], item: T, by: number): T[] {
  const from = items.indexOf(item), next = [...items];
  if (from < 0) return next;
  const to = Math.max(0, Math.min(items.length - 1, from + by));
  next.splice(from, 1); next.splice(to, 0, item);
  return next;
}
export function placed<T>(items: readonly T[], item: T, before: T | null): T[] {
  const rest = without(items, item), at = before === null ? -1 : rest.indexOf(before);
  return at < 0 ? [...rest, item] : [...rest.slice(0, at), item, ...rest.slice(at)];
}

/** A front page: one lead, up to two beside it, and the rest as single lines. */
export type Front = Readonly<{ lead: PieceId; beside: readonly PieceId[]; lines: readonly PieceId[]; away: readonly PieceId[]; tabs: readonly TabId[]; where: Where }>;
/** One size up: a line moves beside the lead, and what is beside the lead becomes it. What it replaces steps down one. */
export function bigger(front: Front, id: PieceId): Front {
  if (front.beside.includes(id)) return { ...front, lead: id, beside: front.beside.map((other) => (other === id ? front.lead : other)) };
  const beside = [id, ...front.beside], down = beside.slice(2);
  return { ...front, beside: beside.slice(0, 2), lines: [...down, ...without(front.lines, id)] };
}
export function smaller(front: Front, id: PieceId): Front {
  if (front.lead === id) return front.beside.length ? { ...front, lead: front.beside[0], beside: [id, ...front.beside.slice(1)] } : front;
  return { ...front, beside: without(front.beside, id), lines: [id, ...front.lines] };
}
export type Change = Readonly<{ at: string; say: string }>;
export type Trail<T> = Readonly<{ now: T; past: readonly { was: T; change: Change }[]; flash: (Change & { undone?: boolean }) | null }>;
export type TrailAction<T> = { type: 'do'; next: T; change: Change } | { type: 'undo' } | { type: 'undo-to'; index: number } | { type: 'quiet' };
/** Every change keeps what was there before it, so Undo never has to guess. */
export function trail<T>(state: Trail<T>, action: TrailAction<T>): Trail<T> {
  switch (action.type) {
    case 'do': return { now: action.next, past: [...state.past, { was: state.now, change: action.change }], flash: action.change };
    case 'undo': case 'undo-to': {
      const index = action.type === 'undo' ? state.past.length - 1 : action.index, step = state.past[index];
      if (!step) return state;
      return { now: step.was, past: state.past.slice(0, index), flash: { at: step.change.at, say: 'Put back as it was.', undone: true } };
    }
    case 'quiet': return state.flash ? { ...state, flash: null } : state;
  }
}

/* ---------------- the address ---------------- */

export const STATES = ['', 'change', 'report', 'empty', 'many', 'later'] as const;
export type StateName = (typeof STATES)[number];
export type VersionProps = Readonly<{ state: StateName }>;
export const VERSION_TITLES = [
  '1. Standard: one lead, two beside it, the rest in a line', '2. Standard: ask, and keep the answer', '3. Standard: a page for each moment of the week',
  '4. Standard: borrow a finished page for a week', '5. Refined: write your page', '6. Refined: this one, or this one?',
  '7. Refined: one sheet, for you or someone who helps you', '8. Clinical: website and phone side by side',
  '9. Clinical: look closer and keep the view', '10. Clinical: Form suggests, you decide',
] as const;
