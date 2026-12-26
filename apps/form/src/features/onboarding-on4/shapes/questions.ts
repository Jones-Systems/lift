// The stripe on the first questions, and the places on it where things stand. Each question bends it in its own way:
// goals weave it, experience lifts it into terraces, the week raises hills and the kit turns it into a shelf.
// Layouts are worked out in points here and shared with the screens, so art and stripe always meet.
import { DAY_KEYS, type DayKey } from '../../shared/controls/model';
import { KITS, STARTS, type Answers, type Goal, type Kit, type Minutes, type Start, type Step } from '../model';
import { makePlan, type PlanDay } from '../plan';
import { pointAt } from './curve';
import { bandsAcross, goalColors, line, type BandShape, type Frame, type HeroHeight, type StripeColor } from './shape';

const HEADER = 56, FOOTER = 84;
/** Very large words, or larger ones on a shorter phone: the picture gets smaller and the answers stand below it. */
export const stacks = (f: Frame) => f.large || (f.height < 800 && f.scale > 1.1);
/** The height of the picture then. */
const LARGE = { want: 110, before: 232, week: 250, kit: 170 };
/** Free height between the header and the main button. */
const room = (f: Frame) => f.height - f.safe - HEADER - FOOTER;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
/** Bands get narrower as more join, so one goal still reads as bold and three never crowd. */
const band = (count: number, whole: number) => Math.round((whole * (0.76 + 0.08 * Math.min(3, count))) / Math.max(1, count));
/** How wide the whole bundle is on this screen, in points. */
export const bundle = (a: Answers, f: Frame, whole: number) => { const n = goalColors(a).length; return band(n, whole) * n * (f.short ? 0.72 : 1); };

/** Where one colour's band lies across the bundle on this screen, and how wide it is, in points. */
export function ownBand(a: Answers, f: Frame, whole: number, color: StripeColor): { at: number; wide: number } {
  return bandsAcross(a, bundle(a, f, whole) / goalColors(a).length).find((b) => b.color === color) ?? { at: 0, wide: 0 };
}

/* ---------------- what it is all for: a ribbon woven around five answers ---------------- */

export const WANT_WHOLE = 48;
export function wantLayout(f: Frame) {
  const wide = Math.min(f.width - 76, 560);
  if (stacks(f)) return { height: LARGE.want, top: 0, pitch: 0, wide, turn: 0 };
  const top = (f.short ? 42 : 104) * f.scale;
  const height = Math.max(top + 5 * (f.short ? 74 : 92) * Math.max(1, f.scale * 0.92), room(f) - 22);
  // The ribbon turns right beside the end of each answer, touching it.
  const turn = (14 + wide + 18 * (f.short ? 0.72 : 1)) / f.width - 0.5;
  return { height, top, pitch: (height - top) / 5, wide, turn };
}
/** The ribbon runs from below the last answer up past the first one: measured in rows, as one number. */
const RUN = { from: -0.5, length: 5.5 };
/** Where answer `i` sits, as a share of the ribbon's whole length. */
export const wantAt = (i: number) => 1 - (i - RUN.from) / RUN.length;
const ORDER: readonly Goal[] = ['everyday', 'joints', 'keepUp', 'muscle', 'comeback'];
export function wantPoints(f: Frame, goals: readonly Goal[]): number[] {
  if (stacks(f)) return line(-0.1, 0.5, 0.05, 0.62, 0.2, 0.4, 0.36, 0.24, 0.52, 0.4, 0.66, 0.62, 0.8, 0.42, 0.94, 0.26, 1.1, 0.4);
  const { height, top, pitch, turn } = wantLayout(f);
  return Array.from({ length: 33 }, (_, n) => {
    const row = RUN.from + (1 - n / 32) * RUN.length;
    const y = (top + pitch * (row + 0.5)) / height;
    const near = clamp(Math.round(row), 0, 4), off = Math.abs(row - near);
    const lean = goals.includes(ORDER[near]) && off < 0.5 ? 0.03 * Math.cos(Math.PI * off) ** 2 : 0;
    if (row < 0.5) {
      // Comes in from beyond the right edge in one easy sweep.
      const k = row + 0.5, k2 = k * k, k3 = k2 * k, pace = -4.3 * turn;
      return [(2 * k3 - 3 * k2 + 1) * (0.5 + turn * 2.06) + (k3 - 2 * k2 + k) * pace + (3 * k2 - 2 * k3) * 0.5 + (k3 - k2) * pace - lean, y];
    }
    if (row > 4) return [0.5 + turn - lean - (0.86 + turn) * (row - 4) ** 1.7, y - ((row - 4) ** 2 * pitch * 0.12) / height];
    // Full, round turns beside each answer, leaning in a little to the ones that are picked.
    const swing = Math.cos(Math.PI * row);
    return [0.5 + (turn - lean) * (0.35 * swing + 0.65 * Math.sin((Math.PI / 2) * swing)), y];
  }).flat();
}

/* ---------------- how much before: three terraces ---------------- */

export const BEFORE_WHOLE = 50;
export function beforeLayout(f: Frame, start: Start | null) {
  const height = stacks(f) ? LARGE.before : Math.max(f.short ? 330 : 430, room(f) - (f.short ? 48 : 52) * Math.min(1.35, f.scale) - 20);
  // The person is as large as the picture allows, and each terrace is one unhurried pair of steps from the next.
  const person = stacks(f) ? 92 : f.short ? 108 : clamp(Math.min(f.width / 1.8, height * 0.37), 150, 220);
  const leap = stacks(f) ? 14 : f.short ? 10 : 18;
  const low = stacks(f) ? 190 : height - (f.short ? 128 : 184);
  const high = stacks(f) ? 152 : Math.max(low - 2 * 46, 48 + person * 0.95 + leap + (f.short ? 18 : 25));
  const y = STARTS.map((s, i) => low + ((high - low) * i) / 2 - (s.id === start ? leap : 0));
  return { height, person, y };
}

/* ---------------- the week: a hill for every chosen day, lower where the plan is lighter ---------------- */

export const WEEK_WHOLE = 32;
const HILL: Record<Minutes, number> = { 10: 0.4, 20: 0.6, 30: 0.8, 45: 1 };
export function weekLayout(f: Frame, minutes: Minutes) {
  const height = stacks(f) ? LARGE.week : Math.max(f.short ? 280 : 380, room(f) - (f.short ? 108 : 134) * Math.min(1.35, Math.max(1, f.scale)));
  const top = stacks(f) ? 62 : (f.short ? 122 : 172) * Math.max(1, f.scale);
  const base = height - (stacks(f) ? 78 : f.short ? 92 : 100);
  return { height, base, peak: base - HILL[minutes] * Math.min(330, base - top) };
}

/* ---------------- place and kit: the stripe is a shelf that turns back on itself ---------------- */

export const KIT_WHOLE = 40;
export const SLOTS: readonly number[] = [0.16, 0.44, 0.72];
/** How far each thing presses the shelf down, in points. */
const PRESS: Record<Kit, number> = { chair: 7, dumbbells: 9, bands: 3, kettlebell: 12, machines: 14 };
export function kitLayout(f: Frame) {
  if (stacks(f)) return { height: LARGE.kit, top: 0, shelf: [128, 128] as const, item: 76 };
  const height = Math.max(f.short ? 340 : 440, room(f) - (f.short ? 78 : f.height < 780 ? 156 : 148) * Math.min(1.25, f.scale));
  const top = f.short ? 98 : 104;
  const tier = (height - top) / 2;
  const under = f.short ? 56 : f.height < 780 ? 74 : 80;
  return { height, top, shelf: [top + tier - under, top + 2 * tier - under] as const, item: clamp(tier - under - (f.short ? 20 : 24), 48, Math.min(128, f.width * 0.27)) };
}
export const pressOf = (a: Answers, kit: Kit | undefined, f: Frame) => (kit && a.kit.includes(kit) ? PRESS[kit] * (f.short ? 0.6 : 1) : 0);
function kitPoints(a: Answers, f: Frame): number[] {
  const { height, shelf } = kitLayout(f);
  if (stacks(f)) {
    const y = (k?: Kit) => (shelf[0] + pressOf(a, k, f)) / height;
    return [-0.1, y(), ...KITS.flatMap((k, i) => [(i + 0.5) / KITS.length, y(k.id)]), 1.1, y()];
  }
  const at = (row: number, i: number) => (shelf[row] + pressOf(a, KITS[row * 3 + i]?.id, f)) / height;
  const turn = (shelf[1] - shelf[0]) / height;
  return [
    -0.12, at(0, 0), SLOTS[0], at(0, 0), SLOTS[1], at(0, 1), SLOTS[2], at(0, 2), 0.87, shelf[0] / height + turn * 0.08,
    0.955, shelf[0] / height + turn * 0.5,
    0.87, shelf[1] / height - turn * 0.08, SLOTS[2], at(1, 2), SLOTS[1], at(1, 1), SLOTS[0], at(1, 0), -0.12, at(1, 0),
  ];
}

/** The week as the plan has it. A full day lasts what was asked for; straight after one comes a shorter, lighter day. */
export function weekDays(a: Answers): Partial<Record<DayKey, PlanDay>> {
  return Object.fromEntries(makePlan(a).week.map((d) => [d.day, d.light ? d : { ...d, minutes: a.minutes }]));
}
/** How high a day's hill stands, as a share of a full day's: lower when lighter, and never so low that it looks like rest. */
export const riseOf = (day: PlanDay | undefined, full: Minutes) => (day ? Math.min(1, 0.25 + (0.75 * day.minutes) / full) : 0);

/** Height of the picture area. Most of these screens are the picture, so it takes what the phone gives. */
export const questionsHero: Partial<Record<Step, HeroHeight>> = {
  want: (f) => wantLayout(f).height, before: (f) => beforeLayout(f, null).height, week: (f) => weekLayout(f, 20).height, kit: (f) => kitLayout(f).height,
};

export function questionsShape(step: Step, a: Answers, f: Frame): BandShape | null {
  const colors = goalColors(a);
  switch (step) {
    case 'want':
      // The bands from the minute, or one sunny ribbon that waits for its colours when the minute was skipped.
      return a.goals.length || a.reps ? { colors, thick: band(colors.length, WANT_WHOLE), points: wantPoints(f, a.goals) } : { colors: ['gold'], thick: 34, points: wantPoints(f, a.goals) };
    case 'before': {
      const { height, y } = beforeLayout(f, a.start);
      return { colors, thick: band(colors.length, BEFORE_WHOLE), points: terraces(y.map((v) => v / height)) };
    }
    case 'week': {
      const { height, base, peak } = weekLayout(f, a.minutes), days = weekDays(a);
      return { colors, thick: band(colors.length, WEEK_WHOLE), points: hills(DAY_KEYS.map((d) => riseOf(days[d], a.minutes)), base / height, (base - peak) / height, base - peak) };
    }
    case 'kit':
      return { colors, thick: band(colors.length, KIT_WHOLE), points: kitPoints(a, f) };
    default: return null;
  }
}

/** Where the terraces start and how far they run, as shares of the width; the nodes between are evenly spread. */
const SPAN = { from: -0.14, length: 1.28 } as const;
/** Height of a terrace line at `x`, both as shares, read from its nodes as they are drawn now. */
export function groundAt(nodes: readonly number[], x: number): number {
  'worklet';
  return pointAt(nodes, Math.max(0, Math.min(1, (x - SPAN.from) / SPAN.length)))[1];
}
/** Level under each answer, with one easy slope between them. */
function terraces(y: readonly number[]): number[] {
  return Array.from({ length: 33 }, (_, i) => {
    const x = SPAN.from + (i / 32) * SPAN.length, at = clamp(x * 3 - 0.5, 0, 2), k = Math.min(1, Math.floor(at));
    const t = clamp((at - k - 0.18) / 0.64, 0, 1);
    return [x, y[k] + (y[k + 1] - y[k]) * t * t * (3 - 2 * t)];
  }).flat();
}

/** Four nodes to a day, 33 in all. Sides stand steep and tops stay round; neighbours share a gentle saddle. */
function hills(rise: readonly number[], foot: number, tall: number, px: number): number[] {
  const round = Math.min(0.15, 22 / px);
  const points: number[] = [];
  for (let i = 0; i < 33; i += 1) {
    const q = i - 4, part = ((q % 4) + 4) % 4, left = Math.floor(q / 4);
    const l = rise[left] ?? 0, r = rise[left + 1] ?? 0, both = l > 0 && r > 0, side = l > 0 !== r > 0;
    const high = Math.max(l, r), low = Math.min(l, r), step = high - low;
    let y = 0, push = 0;
    if (part === 0) y = l || (!rise[left - 1] !== !rise[left + 1] ? 0.05 : 0);
    else if (part === 2) y = both ? (step ? low + step * 0.4 : high - 6 / px) : side ? high * 0.5 : 0;
    else {
      const near = part === 1 ? l : r;
      // From a full day down to a lighter one it is a shoulder, not a dip.
      // Coming down to a longer rest, the hill runs out softly instead of turning a corner.
      const long = side && !near && (part === 1 ? !rise[left - 1] : !rise[left + 2]);
      y = both ? (step ? low + step * (near === high ? 0.86 : 0.08) : high - 1.5 / px) : side ? high * (near ? 1 - round : long ? 0.2 : round) : 0;
      push = both && step && near === high ? (part === 1 ? 0.03 : -0.03) : side && !long && round < 0.14 ? (part === 1 ? 0.05 : -0.05) : 0;
    }
    points.push((q / 4 + 0.5 + push) / 7, foot - y * tall);
  }
  return points;
}
