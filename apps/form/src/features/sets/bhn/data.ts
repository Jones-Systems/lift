// Health numbers you choose to keep: the sample data and the rules all ten versions share. Plain TypeScript, no React,
// so tests/data.test.cjs can run it. Everything here is invented; nothing is read from or sent anywhere.
//
// Form records. It never grades a reading, says why one changed or suggests treatment.
//
// Blood pressure wording follows the American Heart Association (pages reviewed Aug 14, 2025, read Dec 29, 2026).
// A clinician must review every sentence about blood pressure before this ships.
//   Categories and very high readings:
//     https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings
//   When to call 911:
//     https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/when-to-call-911-for-high-blood-pressure
//   Measuring at home (page, and the 2025 handout that says "wait a few minutes" before repeating a very high one):
//     https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/monitoring-your-blood-pressure-at-home
//     https://www.heart.org/-/media/GRFW-Files/Know-Your-Risk/measuring-your-blood-pressure-at-home-English.pdf
// The web pages say to wait at least one minute, the handout a few minutes: "a few minutes" satisfies both.
//   Pregnancy (handout "Blood Pressure Categories for Individuals who are Pregnant", August 2025, read Dec 29, 2026):
//     https://www.heart.org/-/media/GRFW-Files/Know-Your-Risk/Maternal-Health/Pregnancy_Blood_Pressure_Categories.pdf?sc_lang=en
// That handout calls 160 or higher, or 110 or higher, severe: call at once without symptoms, 911 with them. It gives no
// length of time after a birth, and its 911 note already starts at 140 or 90. For the clinician to settle: "six weeks",
// and whether the line below should start at 140 or 90.

export type Kind = 'bp' | 'rhr' | 'weight' | 'waist' | 'lab' | 'grip' | 'balance';
export type OtherKind = Exclude<Kind, 'bp'>;
export type How = 'hand' | 'camera' | 'health' | 'paper';
export type Arm = 'left' | 'right';
export type Reading = { up: number; low: number };
/** One sitting: usually two readings a minute apart. `aside` keeps it but leaves it out of the range, and says why. */
export type Sit = { id: string; at: number; arm: Arm; how: How; r: Reading[]; pulse?: number; note?: string; aside?: string };
export type Point = { id: string; at: number; value: number; side?: Arm; how: How; note?: string };
export type Db = {
  kept: Kind[]; hidden: Kind[]; sits: Sit[]; points: Record<OtherKind, Point[]>;
  questions: string[]; said: string; visit: number | null; remind: string;
};

export const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
/** Times are wall-clock times kept in UTC, so the sample reads the same in every time zone. */
export const at = (month: number, day: number, hour = 8, minute = 0, year = 2026) => Date.UTC(year, month - 1, day, hour, minute);
/** The sample's present: Tuesday, December 29, 2026, 8:10 in the morning. */
export const NOW = at(12, 29, 8, 10);
export const VISIT = at(1, 7, 10, 30, 2027);

export const KINDS: Record<Kind, { name: string; short: string; unit: string; about: string }> = {
  bp: { name: 'Blood pressure', short: 'Blood pressure', unit: 'mm Hg', about: 'From your own cuff' },
  rhr: { name: 'Resting heart rate', short: 'Resting heart rate', unit: 'beats a minute', about: 'From Apple Health or typed' },
  weight: { name: 'Weight', short: 'Weight', unit: 'kg', about: 'Only if you want it' },
  waist: { name: 'Waist', short: 'Waist', unit: 'cm', about: 'A tape at the navel' },
  lab: { name: 'LDL cholesterol', short: 'Blood test', unit: 'mg/dL', about: 'A result from your lab' },
  grip: { name: 'Grip strength', short: 'Grip', unit: 'kg', about: 'If you have a grip meter' },
  balance: { name: 'Balance on one leg', short: 'Balance', unit: 'seconds', about: 'Near a wall, timed here' },
};
export const ALL: Kind[] = ['bp', 'rhr', 'weight', 'waist', 'lab', 'grip', 'balance'];
export const OTHERS = ALL.filter((k): k is OtherKind => k !== 'bp');

export const HOW: Record<How, string> = { hand: 'Typed by hand', camera: 'Copied from the cuff', health: 'Apple Health', paper: 'From a lab paper' };
/** The same, inside a sentence. */
export const HOW_IN: Record<How, string> = { hand: 'typed by hand', camera: 'copied from the cuff', health: 'from Apple Health', paper: 'from a lab paper' };
/** The range printed on the sample's lab paper. It belongs to the lab, not to Form. */
export const LAB_RANGE = 'The lab’s own printed range: below 130';

/* ---------------- sample ---------------- */

const S = (month: number, day: number, hour: number, minute: number, arm: Arm, a: [number, number], b: [number, number], pulse: number, how: How, note?: string): Sit =>
  ({ id: `s${month}-${day}`, at: at(month, day, hour, minute), arm, how, r: [{ up: a[0], low: a[1] }, { up: b[0], low: b[1] }], pulse, note });

/** Ten sittings, eight weeks of nothing, then eight more. */
export const SITS: Sit[] = [
  S(9, 8, 7, 35, 'left', [134, 86], [130, 84], 66, 'health'),
  S(9, 11, 7, 20, 'left', [128, 82], [126, 80], 64, 'health'),
  S(9, 15, 7, 40, 'left', [131, 85], [127, 83], 65, 'health'),
  S(9, 19, 20, 15, 'right', [136, 84], [132, 82], 68, 'health'),
  S(9, 24, 7, 30, 'left', [126, 81], [124, 79], 63, 'health'),
  S(9, 29, 20, 5, 'left', [133, 86], [129, 84], 67, 'health'),
  S(10, 3, 7, 45, 'left', [130, 83], [126, 81], 64, 'health'),
  S(10, 8, 7, 25, 'right', [128, 80], [124, 78], 62, 'health'),
  S(10, 13, 20, 20, 'left', [135, 85], [131, 83], 66, 'health'),
  S(10, 17, 7, 50, 'left', [131, 84], [127, 82], 65, 'health'),
  S(12, 14, 7, 30, 'left', [137, 87], [133, 85], 67, 'hand', 'First one in a while'),
  S(12, 16, 7, 40, 'left', [132, 85], [128, 83], 65, 'hand'),
  S(12, 18, 7, 35, 'right', [133, 84], [131, 82], 64, 'camera'),
  S(12, 20, 20, 10, 'left', [130, 83], [126, 81], 66, 'camera'),
  S(12, 22, 7, 30, 'left', [127, 81], [125, 79], 63, 'camera', 'Slept badly'),
  S(12, 24, 7, 55, 'left', [133, 84], [129, 82], 65, 'camera'),
  S(12, 26, 7, 40, 'left', [125, 80], [123, 78], 62, 'camera'),
  S(12, 28, 20, 5, 'left', [130, 83], [128, 81], 64, 'camera'),
];

const P = (month: number, day: number, value: number, how: How, side?: Arm, note?: string): Point =>
  ({ id: `p${month}-${day}-${side ?? ''}`, at: at(month, day, 7, 0), value, how, side, note });
export const POINTS: Record<OtherKind, Point[]> = {
  rhr: [P(12, 20, 63, 'health'), P(12, 21, 62, 'health'), P(12, 22, 64, 'health'), P(12, 23, 61, 'health'), P(12, 24, 63, 'health'), P(12, 25, 65, 'health'), P(12, 26, 62, 'health'), P(12, 27, 61, 'health'), P(12, 28, 63, 'health')],
  weight: [P(9, 12, 81.4, 'hand'), P(10, 10, 81.9, 'hand'), P(12, 19, 81.6, 'hand')],
  waist: [P(9, 12, 94, 'hand'), P(12, 19, 93, 'hand')],
  lab: [P(12, 3, 112, 'paper')],
  grip: [P(10, 3, 37, 'hand', 'left'), P(10, 3, 40, 'hand', 'right'), P(12, 5, 38, 'hand', 'left'), P(12, 5, 40, 'hand', 'right')],
  balance: [P(10, 3, 22, 'hand', 'left'), P(10, 3, 30, 'hand', 'right'), P(12, 5, 26, 'hand', 'left'), P(12, 5, 28, 'hand', 'right')],
};
const NONE: Record<OtherKind, Point[]> = { rhr: [], weight: [], waist: [], lab: [], grip: [], balance: [] };

/** Nothing is on by default: a new person starts here. */
export const emptyDb = (): Db => ({ kept: [], hidden: [], sits: [], points: { ...NONE }, questions: [], said: '', visit: null, remind: 'Never' });
export const livedInDb = (kept: Kind[] = ['bp', 'rhr']): Db => ({
  ...emptyDb(), kept, sits: SITS.slice(), points: { ...POINTS },
  questions: ['Is the bruise from the cuff normal?', 'Which arm should I use from now on?'], visit: VISIT,
});

/* ---------------- words for dates ---------------- */

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const d = (t: number) => new Date(t);
export const dayName = (t: number) => DAYS[d(t).getUTCDay()];
export const day3 = (t: number) => dayName(t).slice(0, 3);
export const dateNumber = (t: number) => d(t).getUTCDate();
export const monthDay = (t: number) => `${MONTHS[d(t).getUTCMonth()]} ${dateNumber(t)}`;
export const longDate = (t: number) => `${dayName(t)}, ${LONG[d(t).getUTCMonth()]} ${dateNumber(t)}`;
export const shortDate = (t: number) => `${day3(t)}, ${monthDay(t)}`;
export const clock = (t: number) => { const h = d(t).getUTCHours(), m = d(t).getUTCMinutes(); return `${h % 12 || 12}:${String(m).padStart(2, '0')}`; };
export const clockLong = (t: number) => `${clock(t)} ${d(t).getUTCHours() < 12 ? 'am' : 'pm'}`;
export const isMorning = (t: number) => d(t).getUTCHours() < 12;
export const partOfDay = (t: number) => (isMorning(t) ? 'morning' : 'evening');
export const startOfDay = (t: number) => t - (t % DAY);
export const daysBetween = (a: number, b: number) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);
export function ago(t: number, now = NOW): string {
  const n = daysBetween(t, now);
  return n <= 0 ? `today, ${clockLong(t)}` : n === 1 ? `yesterday ${isMorning(t) ? 'morning' : 'evening'}` : n < 7 ? dayName(t) : monthDay(t);
}
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const SMALL = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
export const word = (n: number) => SMALL[n] ?? String(n);

/* ---------------- averages and the usual range ---------------- */

const mean = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
export const average = (r: readonly Reading[]): Reading => ({ up: mean(r.map((x) => x.up)), low: mean(r.map((x) => x.low)) });
export const averageOf = (sits: readonly Sit[]): Reading | null => (sits.length ? average(sits.map((s) => average(s.r))) : null);
export const show = (r: Reading) => `${r.up}/${r.low}`;
export const say = (r: Reading) => `${r.up} over ${r.low}`;

export type Usual = { up: [number, number]; low: [number, number]; from: number };
export const ENOUGH = 5;
/** The middle of the readings: one in ten is left out at each end, so a single odd one doesn't move it. */
function middle(values: number[]): [number, number] {
  const v = values.slice().sort((a, b) => a - b), cut = v.length >= 7 ? Math.max(1, Math.floor(v.length / 10)) : 0;
  return [v[cut], v[v.length - 1 - cut]];
}
/** Your own usual range, from the last `last` sittings. Null until there are five: too few would only mislead. */
export function usual(sits: readonly Sit[], last = 12): Usual | null {
  const use = sits.filter((s) => !s.aside).sort((a, b) => a.at - b.at).slice(-last);
  if (use.length < ENOUGH) return null;
  const a = use.map((s) => average(s.r));
  return { up: middle(a.map((r) => r.up)), low: middle(a.map((r) => r.low)), from: use.length };
}
export const usualWords = (u: Usual) => `${u.up[0]} to ${u.up[1]} over ${u.low[0]} to ${u.low[1]}`;
/** The same range for headings: it may break after "Usually" but never inside a pair of numbers. */
export const usualShort = (u: Usual) => `${u.up.join('\u2060–\u2060')} over\u00a0${u.low.join('\u2060–\u2060')}`;
/** Where a reading sits beside the person's own range. Words only: no color, no grade. */
export function beside(r: Reading, u: Usual | null): string {
  if (!u) return 'Your usual range shows after five sittings.';
  if (r.up > u.up[1] + 20 || r.low > u.low[1] + 14) return 'Well above where you usually are.';
  if (r.up > u.up[1] || r.low > u.low[1]) return 'A little above where you usually are. One reading says little by itself.';
  if (r.up < u.up[0] || r.low < u.low[0]) return 'A little below where you usually are. One reading says little by itself.';
  return 'About where you usually are.';
}
/** Gaps longer than three weeks, so a history can say so instead of drawing across them. */
export function gaps(sits: readonly Sit[]): { from: number; to: number }[] {
  const s = sits.slice().sort((a, b) => a.at - b.at);
  return s.slice(1).flatMap((x, i) => (daysBetween(s[i].at, x.at) > 21 ? [{ from: s[i].at, to: x.at }] : []));
}
export function pointRange(points: readonly Point[]): string {
  const v = points.map((p) => p.value), a = Math.min(...v), b = Math.max(...v);
  return a === b ? String(a) : `${a} to ${b}`;
}

/* ---------------- checking what was typed ---------------- */

/** American Heart Association: higher than 180 and/or higher than 120. Exactly 180 or 120 is not. */
export const veryHigh = (r: Reading) => r.up > 180 || r.low > 120;
export const SIGNS = 'chest pain, shortness of breath, back pain, numbness, weakness, a change in vision, or difficulty speaking';

/** Severe in pregnancy and the weeks after a birth, and not already in the very high steps. */
export const severeIfPregnant = (r: Reading) => !veryHigh(r) && (r.up >= 160 || r.low >= 110);
/** Form doesn't know who is pregnant, so everyone sees the line. Any one reading of a sitting is enough, not the average. */
export const needsLine = (readings: readonly Reading[]) => !readings.some(veryHigh) && readings.some(severeIfPregnant);
const PREGNANT = 'Pregnant, or gave birth in the last six weeks?';
export const PREGNANT_LINE = `${PREGNANT} Call your care team about this reading now. With a severe headache, a change in vision, belly pain, chest pain, marked swelling or trouble breathing, call 911.`;
/** Inside the very high steps: the extra signs, and not waiting for a second reading. */
export const PREGNANT_SIGNS = `${PREGNANT} A severe headache, belly pain or marked swelling counts too.`;
export const PREGNANT_CALL = `${PREGNANT} Call your care team now, whatever the second reading says.`;

/** After a very high reading, what the second one leads to. Only below 140 and below 90 may it sound settled. */
export function afterSecond(first: Reading, second: Reading): { step: 'still' | 'high' | 'lower'; title: string } {
  if (veryHigh(second)) return { step: 'still', title: 'Still very high. Call your doctor now.' };
  if (second.up < 140 && second.low < 90) return { step: 'lower', title: 'Lower the second time.' };
  return { step: 'high', title: second.up <= first.up && second.low <= first.low ? 'Lower, but still high.' : 'Still high.' };
}

export type Check =
  | { kind: 'ok' } | { kind: 'missing' }
  | { kind: 'swap'; ask: string; fix: Reading }
  | { kind: 'odd'; ask: string; field: 'up' | 'low' }
  | { kind: 'veryHigh' }
  | { kind: 'far'; ask: string };

/** Mistakes are asked about, never corrected silently. A very high reading is never held back by a question. */
export function check(up: number, low: number, u: Usual | null): Check {
  if (!up || !low) return { kind: 'missing' };
  if (up < low) return { kind: 'swap', ask: `The top number is usually the larger one. Did you mean ${low} over ${up}?`, fix: { up: low, low: up } };
  if (up < 60 || up > 280) return { kind: 'odd', field: 'up', ask: `${up} looks like a slip in the top number. What does the cuff show?` };
  if (low < 30 || low > 180 || low === up) return { kind: 'odd', field: 'low', ask: `${low} looks like a slip in the bottom number. What does the cuff show?` };
  if (veryHigh({ up, low })) return { kind: 'veryHigh' };
  if (u && (up > u.up[1] + 20 || up < u.up[0] - 25 || low > u.low[1] + 14 || low < u.low[0] - 20)) {
    return { kind: 'far', ask: `${up} over ${low} is a good way from your usual. Is that what the cuff shows?` };
  }
  return { kind: 'ok' };
}

/* ---------------- one line of writing (version 3) ---------------- */

export const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export type Written = { kind: Kind; up?: number; low?: number; value?: number; arm?: Arm; rest: string };
/** Reads one plain sentence. It takes only what it is sure of; the rest stays as the person's own words. */
export function readLine(text: string): Written | null {
  const t = text.toLowerCase(), arm: Arm | undefined = /\bright\b/.test(t) ? 'right' : /\bleft\b/.test(t) ? 'left' : undefined;
  const bp = /(\d{1,4})\s*(?:\/|over|on)\s*(\d{1,4})/.exec(t);
  const tidy = (cut: RegExp) => text.replace(cut, '').replace(/\b(left|right)\b\s*(arm|leg|hand)?/i, '').replace(/^[\s,.;:]+|[\s,.;:]+$/g, '').replace(/\s*,\s*,\s*/g, ', ').replace(/^blood pressure\s*/i, '');
  if (bp) return { kind: 'bp', up: Number(bp[1]), low: Number(bp[2]), arm, rest: capital(tidy(/(\d{1,4})\s*(?:\/|over|on)\s*(\d{1,4})/i)) };
  const n = /(\d{1,3}(?:[.,]\d)?)/.exec(t);
  if (!n) return null;
  const value = Number(n[1].replace(',', '.'));
  const kind: OtherKind | null = /weigh|\bkg\b/.test(t) && !/grip/.test(t) ? 'weight' : /waist|\bcm\b/.test(t) ? 'waist' : /grip/.test(t) ? 'grip'
    : /balanc|one leg|stood/.test(t) ? 'balance' : /ldl|cholest/.test(t) ? 'lab' : /heart rate|pulse|resting/.test(t) ? 'rhr' : null;
  return kind ? { kind, value, arm, rest: '' } : null;
}

/* ---------------- one run of digits (version 8) ---------------- */

const upLength = (digits: string) => (/^[4-9]/.test(digits) ? 2 : 3);
export function splitDigits(digits: string): { up: string; low: string } {
  const n = upLength(digits); return { up: digits.slice(0, n), low: digits.slice(n) };
}
let runs: string[] | null = null;
/** Every pair a home cuff could show, as one run of digits. Very high ones are allowed: they must be easy to enter. */
function allRuns(): string[] {
  if (runs) return runs;
  runs = [];
  for (let up = 70; up <= 259; up += 1) for (let low = 40; low <= 159 && low < up; low += 1) runs.push(`${up}${low}`);
  return runs;
}
/** The keys that can still come next. The others go quiet, so most slips can't be typed at all. */
export function nextKeys(digits: string): Set<string> {
  const next = new Set<string>();
  for (const run of allRuns()) if (run.startsWith(digits) && run.length > digits.length) next.add(run[digits.length]);
  return next;
}
export function wholeRun(digits: string): Reading | null {
  const { up, low } = splitDigits(digits);
  return allRuns().includes(digits) && low.length >= (low.startsWith('1') ? 3 : 2) ? { up: Number(up), low: Number(low) } : null;
}

/* ---------------- changes ---------------- */

/** The readings a change just added or corrected. */
export const justSaved = (before: Db, after: Db): Reading[] => after.sits.filter((s) => !before.sits.includes(s)).flatMap((s) => s.r);

let made = 0;
export const newId = () => `n${(made += 1)}`;
export const addSit = (db: Db, sit: Omit<Sit, 'id'>): Db => ({ ...db, kept: db.kept.includes('bp') ? db.kept : [...db.kept, 'bp'], sits: [...db.sits, { ...sit, id: newId() }] });
export const addPoint = (db: Db, kind: OtherKind, p: Omit<Point, 'id'>): Db => ({ ...db, kept: db.kept.includes(kind) ? db.kept : [...db.kept, kind], points: { ...db.points, [kind]: [...db.points[kind], { ...p, id: newId() }] } });
export const keep = (db: Db, kind: Kind): Db => ({ ...db, kept: db.kept.includes(kind) ? db.kept : [...db.kept, kind], hidden: db.hidden.filter((k) => k !== kind) });
/** Out of sight, still kept. */
export const hide = (db: Db, kind: Kind): Db => ({ ...db, kept: db.kept.filter((k) => k !== kind), hidden: [...db.hidden.filter((k) => k !== kind), kind] });
/** Gone for good, with everything entered under it. Never touches Apple Health. */
export const forget = (db: Db, kind: Kind): Db => ({
  ...db, kept: db.kept.filter((k) => k !== kind), hidden: db.hidden.filter((k) => k !== kind),
  ...(kind === 'bp' ? { sits: [] } : { points: { ...db.points, [kind]: [] } }),
});
export const entries = (db: Db, kind: Kind) => (kind === 'bp' ? db.sits.length : db.points[kind].length);
export function lastLine(db: Db, kind: Kind): { text: string; at: number; how: How } | null {
  if (kind === 'bp') { const s = db.sits.slice().sort((a, b) => a.at - b.at).at(-1); return s ? { text: show(average(s.r)), at: s.at, how: s.how } : null; }
  const p = db.points[kind], last = p.at(-1);
  if (!last) return null;
  const pair = last.side ? p.filter((x) => x.at === last.at) : [last];
  return { text: last.side ? pair.map((x) => `${x.value} ${x.side}`).join(', ') : `${last.value}`, at: last.at, how: last.how };
}

/** The American Heart Association's own categories, for people who ask. Form never puts a reading in one. */
export const CATEGORIES = [
  ['Normal', 'below 120 and below 80'], ['Elevated', '120 to 129 and below 80'], ['Stage 1 hypertension', '130 to 139, or 80 to 89'],
  ['Stage 2 hypertension', '140 or higher, or 90 or higher'], ['Severe hypertension', 'higher than 180, or higher than 120'],
] as const;
