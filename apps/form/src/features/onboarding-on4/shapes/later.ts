// The stripe on the later screens: care, body details, look, plan and saving. Each screen's picture is laid out here
// once, in points, so the stripe and the things that sit on it always agree.
import type { Answers, Area, Step } from '../model';
import { startWeight, restFor, weightedMove } from '../plan';
import { size, type, type Role } from '../tokens';
import { goalColors, type BandShape, type Frame, type HeroHeight } from './shape';

const FOOT_ONE = 104, FOOT_TWO = 156;
/** What is left between the header and the buttons, so a picture can use the whole screen without scrolling. */
function room(f: Frame, foot: number): number { return f.height - f.safe - size.header - foot; }
/** Roughly how tall some words will be. Leans generous, so a wider typeface still fits. */
export function wordsHeight(text: string, role: Role, width: number, f: Frame): number {
  const [fs, lh, , , cap] = type[role];
  const k = Math.min(cap, f.scale) * (role === 'title' && f.width < 350 ? 0.88 : 1);
  const fit = Math.max(6, width / (fs * k * (role === 'title' ? 0.53 : 0.49)));
  let lines = 1, used = 0;
  for (const word of text.split(' ')) { if (used && used + word.length > fit) { lines += 1; used = 0; } used += word.length + 1; }
  return lines * lh * k;
}
const inside = (f: Frame) => Math.min(f.width, size.maxWidth) - size.gutter * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const contentLeft = (f: Frame) => Math.max(0, (f.width - size.maxWidth) / 2) + size.gutter;

/* ---------------- care: the figure, and where each area is on it ---------------- */

export const FRONT = { w: 240, h: 470, ground: 452 } as const;
/** Centre of each area on the front-facing figure, and which side its label sits. */
export const SPOTS: Record<Area, { y: number; xs: readonly number[]; side: 'left' | 'right'; label: number }> = {
  shoulders: { y: 146, xs: [80, 160], side: 'left', label: 132 },
  wrists: { y: 257, xs: [49, 191], side: 'left', label: 226 },
  knees: { y: 346, xs: [98, 142], side: 'left', label: 346 },
  back: { y: 216, xs: [120], side: 'right', label: 186 },
  hips: { y: 262, xs: [92, 148], side: 'right', label: 292 },
  balance: { y: 436, xs: [120], side: 'right', label: 430 },
};
export const CARE_TITLE = 'Anything to be gentle with?';
export type CareLayout = Readonly<{ hero: number; top: number; k: number; left: number; words: number }>;
export function careLayout(f: Frame): CareLayout {
  const words = Math.round(wordsHeight(CARE_TITLE, 'title', inside(f) - size.dot, f) + wordsHeight(f.short ? 'High-seat stand instead, for your knees.' : 'For your knees, dumbbell sit-to-stand becomes high-seat stand.', 'body', inside(f), f) + 12);
  // With very large words the labels leave the picture and wrap below it.
  const hero = f.large ? Math.round(words + 236) : Math.max(words + 210, room(f, FOOT_TWO));
  const figure = Math.min(hero - words, 480);
  const k = figure / FRONT.h;
  return { hero, top: words + (hero - words - figure) / 2, k, left: f.width / 2 - (FRONT.w * k) / 2, words };
}
function careShape(a: Answers, f: Frame): BandShape {
  const c = careLayout(f);
  const y = (area: Area) => (c.top + SPOTS[area].y * c.k) / c.hero;
  const ground = (c.top + (FRONT.ground - 2) * c.k) / c.hero;
  const colors = goalColors(a);
  const thick = Math.max(9, Math.min(17, 46 / colors.length) * Math.min(1, c.k * 1.15));
  const near = 58 / c.hero;
  const rows = [...new Set(a.care.map(y))].sort((p, q) => p - q).filter((v, i, all) => i === 0 || v - all[i - 1] >= 0.001);
  const kept: number[] = [];
  for (const v of rows) if (!kept.length || v - kept[kept.length - 1] >= near) kept.push(v);
  if (kept.length > 3) kept.splice(1, kept.length - 2, kept[Math.floor(kept.length / 2)]);
  if (!kept.length) return { colors, thick, points: [-0.12, ground + 0.03, 0.08, ground + 0.03, 0.28, ground + 0.008, 0.5, ground + 0.01, 0.72, ground + 0.008, 0.92, ground + 0.03, 1.12, ground + 0.02] };
  if (kept.length === 1) {
    const v = kept[0];
    return { colors, thick, points: [-0.12, Math.min(1.02, v + 0.2), 0.02, Math.min(1, v + 0.17), 0.16, v + 0.06, 0.32, v, 0.5, v, 0.68, v, 0.84, v - 0.05, 0.98, v - 0.13, 1.12, v - 0.16] };
  }
  // Two or more: the stripe folds back behind the figure at each one.
  const p: number[] = [-0.12, kept[0] + 0.02, 0.1, kept[0], 0.3, kept[0], 0.5, kept[0]];
  let right = true;
  for (let i = 1; i < kept.length; i += 1) {
    const a0 = kept[i - 1], b0 = kept[i], mid = (a0 + b0) / 2, r = Math.min(0.13, ((b0 - a0) * c.hero) / 2 / f.width);
    const edge = right ? 0.98 : 0.02, sign = right ? -1 : 1;
    p.push(edge + sign * (r + 0.08), a0, edge + sign * r * 0.3, a0 + (mid - a0) * 0.3, edge, mid, edge + sign * r * 0.3, b0 - (b0 - mid) * 0.3, edge + sign * (r + 0.08), b0, 0.5, b0);
    right = !right;
  }
  const last = kept[kept.length - 1];
  p.push(right ? 0.8 : 0.2, last, right ? 1.12 : -0.12, last + 0.03);
  return { colors, thick, points: p };
}

/* ---------------- the quick check and the pause ---------------- */

export const CHECK_TITLE = 'Is any of it new, severe or getting worse?';
export const PAUSE_TITLE = 'Let’s get that checked first.';
export function checkHero(f: Frame): number { return Math.round(clamp(room(f, FOOT_ONE) - wordsHeight(CHECK_TITLE, 'title', inside(f), f) - wordsHeight('About your lower back. If it is, we’ll suggest getting it checked first.', 'lead', inside(f), f) - (f.width < 350 ? 164 : 150) * Math.max(1, f.scale * 0.9) - 18, 92, 400)); }
export function pauseHero(f: Frame): number { return Math.round(clamp(room(f, FOOT_ONE) - wordsHeight(PAUSE_TITLE, 'title', inside(f), f) - wordsHeight(`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your lower back.`, 'body', inside(f), f) - wordsHeight('We’ve left those out of your plan. You can change this any time.', 'strong', inside(f), f) - 108, 100, 400)); }
function checkShape(a: Answers): BandShape {
  // Level when it has been like this a while; a soft hollow to rest in when it needs a look.
  const dip = a.worsening === 'no' ? 0 : a.worsening ? 0.26 : 0.1;
  return { colors: goalColors(a), thick: 17, points: [-0.12, 0.5 - dip * 0.6, 0.08, 0.5 - dip * 0.5, 0.28, 0.5 + dip * 0.7, 0.5, 0.5 + dip, 0.72, 0.5 + dip * 0.7, 0.92, 0.5 - dip * 0.5, 1.12, 0.5 - dip * 0.6] };
}
/** A round arch to sit under. */
function pauseShape(a: Answers, f: Frame): BandShape {
  const h = pauseHero(f);
  const colors = goalColors(a);
  const r = Math.min(f.width * 0.37, h * 0.8), ry = Math.min(h * 0.8, r * 1.5);
  const cy = h * 0.9 / h;
  const x = (deg: number) => 0.5 + (Math.cos((deg * Math.PI) / 180) * r) / f.width;
  const y = (deg: number) => cy - (Math.sin((deg * Math.PI) / 180) * ry) / h;
  return { colors, thick: Math.min(18, (h * 0.18) / colors.length + 6), points: [-0.14, cy + 0.02, x(180) - 0.09, cy + 0.02, x(172), y(172) - 0.02, ...[150, 120, 90, 60, 30].flatMap((d) => [x(d), y(d)]), x(8), y(8) - 0.02, x(0) + 0.09, cy + 0.02, 1.14, cy + 0.02] };
}

/* ---------------- body details: a rest bubble and a first weight, both resting on the stripe ---------------- */

export const BODY_TITLE = ['Just one number?', 'A number or two?'] as const;
export const BODY_NOTE = ['Optional. See what it changes.', 'Optional. See what each changes.'] as const;
export type BodyLayout = Readonly<{ hero: number; words: number; stage: number; dial: number; gap: number; bubble: number; bubbleX: number; ageY: number; weightY: number; weightX: number }>;
export function bodyLayout(f: Frame, weights: boolean): BodyLayout {
  const words = Math.round(wordsHeight(BODY_TITLE[weights ? 1 : 0], 'title', inside(f) - size.dot, f) + (f.short ? 0 : wordsHeight(BODY_NOTE[weights ? 1 : 0], 'body', inside(f), f)) + 6);
  const dial = 60, gap = f.short ? 6 : 12;
  const rows = weights ? 2 : 1;
  const least = f.large ? 196 : 84 * f.scale;
  const stage = Math.round(clamp((room(f, FOOT_TWO) - words - rows * (dial + gap * 2)) / rows, least, weights ? 204 : 400));
  const hero = words + rows * (stage + dial + gap * 2);
  const bubble = Math.min(stage - 2, f.width * (weights ? 0.44 : 0.56));
  return { hero, words, stage, dial, gap, bubble, bubbleX: f.width - size.gutter - bubble / 2 - (weights ? 6 : 0), ageY: words + stage / 2, weightY: words + stage + dial + gap * 2 + stage / 2, weightX: size.gutter + f.width * (f.large ? 0.15 : 0.22) };
}
/** 0–1: how heavy the first weight is, for its size and how far the stripe gives under it. */
export function heft(a: Answers): number {
  const n = Number(startWeight(a).split(' ')[0]) * (a.unit === 'kg' ? 2.2 : 1);
  return clamp(n / 25, 0.04, 1);
}
/** 0–1: how long the rest is. */
export function restSize(a: Answers): number { return clamp((restFor(a) - 60) / 60, 0, 1); }
function bodyShape(a: Answers, f: Frame): BandShape {
  const weights = weightedMove(a) !== null;
  const b = bodyLayout(f, weights);
  const hero = bodyLayout(f, true).hero;
  const x = (v: number) => v / f.width, y = (v: number) => v / hero;
  const bx = x(b.bubbleX), give = (0.1 + restSize(a) * 0.2) * b.stage;
  const age = b.ageY + b.stage * 0.16 + give * 0.4;
  if (!weights) return { colors: goalColors(a), thick: 20, points: [1.12, y(age - b.stage * 0.5), bx + 0.16, y(age - b.stage * 0.16), bx, y(age + 8), bx - 0.2, y(age + b.stage * 0.2), 0.3, y(age + b.stage * 0.42), 0.12, y(age + b.stage * 0.5), -0.12, y(age + b.stage * 0.44)] };
  const sag = b.weightY + b.stage * (0.1 + heft(a) * 0.24);
  return { colors: goalColors(a), thick: 19, points: [
    1.12, y(age - b.stage * 0.42), bx + 0.14, y(age - b.stage * 0.12), bx - 0.02, y(age), 0.5, y(age + b.stage * 0.3), 0.34, y((age + sag) / 2 + 8),
    x(b.weightX) + 0.06, y(sag - b.stage * 0.22), x(b.weightX), y(sag), x(b.weightX) - 0.2, y(sag - b.stage * 0.02), -0.14, y(sag - b.stage * 0.2)] };
}

/* ---------------- look: one stripe running through both previews ---------------- */

export const LOOK_TITLE = 'Which is nicer?';
export function lookHero(f: Frame): number { return f.large ? lookTop(f) + 812 : Math.max(300, Math.round(room(f, FOOT_ONE) - 28 * f.scale)); }
export function lookTop(f: Frame): number { return Math.round(wordsHeight(LOOK_TITLE, 'title', inside(f), f)) + 12; }
const LOOK_LINE: readonly number[] = [-0.12, 0.2, 0.06, 0.1, 0.22, 0.17, 0.36, 0.33, 0.5, 0.35, 0.64, 0.22, 0.8, 0.13, 0.94, 0.24, 1.12, 0.4];
/** The line through both previews, always below the question however many lines that takes. */
export function lookLine(f: Frame): number[] {
  // Stacked windows are wide and short, so there the line keeps to the top of the first one.
  const top = lookTop(f) / lookHero(f), deep = f.large ? 0.3 : 1;
  return LOOK_LINE.map((v, i) => (i % 2 ? top + v * deep * (1 - top) : v));
}

/* ---------------- plan: the stripe turns the corner and comes down the page ---------------- */

export type PlanLayout = Readonly<{ hero: number; mark: number; x: number; topY: number; thick: number }>;
export function planLayout(f: Frame, colors: number): PlanLayout {
  const mark = f.width < 350 ? 64 : 76;
  const thick = Math.min(18, 48 / colors);
  return { hero: f.short ? 58 : 76, mark, x: contentLeft(f) + mark / 2, topY: f.short ? 28 : 34, thick };
}
function planShape(a: Answers, f: Frame): BandShape {
  const colors = goalColors(a);
  const p = planLayout(f, colors.length);
  const r = f.short ? 50 : 62;
  const x = (v: number) => v / f.width, y = (v: number) => v / p.hero;
  const end = f.height - size.header + 40;
  const turn = p.topY + r;
  const down = [0.1, 0.24, 0.42, 0.62, 0.82, 1].flatMap((k) => [x(p.x), y(turn + (end - turn) * k)]);
  const w = f.width;
  return { colors, thick: p.thick, points: [1.12, y(p.topY - 6), x(w * 0.86), y(p.topY + 3), x(w * 0.62), y(p.topY), x(p.x + r + 40), y(p.topY), x(p.x + r), y(p.topY), x(p.x + r * 0.29), y(p.topY + r * 0.29), x(p.x), y(turn), ...down] };
}

/* ---------------- save: the stripe as the ribbon a badge hangs from ---------------- */

export const SAVE_TITLE = 'Want to keep it?';
export const SAVE_NOTE = 'Save it with an account. Until then, your answers stay on this phone.';
export function saveBadge(f: Frame): { hero: number; badge: number; y: number } {
  const words = wordsHeight(SAVE_TITLE, 'title', inside(f) - size.dot, f) + wordsHeight(SAVE_NOTE, 'body', inside(f), f) + 108 * f.scale;
  const least = 118 * Math.min(1.6, f.scale);
  const badge = Math.min(Math.max(least, (room(f, f.short && !f.large ? 160 : 228) - words) * 0.72), f.width * 0.64);
  const hero = Math.round(badge * (f.short || f.large ? 1.2 : 1.36));
  return { hero, badge, y: hero - badge / 2 - 4 };
}
function saveShape(a: Answers, f: Frame): BandShape {
  const s = saveBadge(f);
  const y = s.y / s.hero, colors = goalColors(a);
  // The ribbon leans towards the time of day the person picked.
  const lean = a.reminder === 'morning' ? -0.03 : a.reminder === 'evening' ? 0.03 : 0;
  const top = -(size.header + 40) / s.hero;
  return { colors, thick: Math.min(20, 54 / colors.length), points: [0.22 + lean, top, 0.28 + lean, y * 0.1, 0.37 + lean * 0.5, y * 0.56, 0.455, y * 0.88, 0.5, y, 0.545, y * 0.88, 0.63 + lean * 0.5, y * 0.56, 0.72 + lean, y * 0.1, 0.78 + lean, top] };
}

/** Height of the picture area on each later screen. */
export const laterHero: Partial<Record<Step, HeroHeight>> = {
  care: (f) => careLayout(f).hero, 'care-check': checkHero, 'care-pause': pauseHero, look: lookHero, plan: (f) => planLayout(f, 2).hero, save: (f) => saveBadge(f).hero,
  // Both rows are laid out from this height; without a weighted movement the screen uses its own, shorter one.
  body: (f) => bodyLayout(f, true).hero,
};

export function laterShape(step: Step, a: Answers, f: Frame): BandShape | null {
  switch (step) {
    case 'care': return careShape(a, f);
    case 'care-check': return checkShape(a);
    case 'care-pause': return pauseShape(a, f);
    case 'body': return bodyShape(a, f);
    case 'look': return { colors: goalColors(a), thick: 18, points: lookLine(f) };
    case 'plan': return planShape(a, f);
    case 'save': return saveShape(a, f);
    default: return null;
  }
}
