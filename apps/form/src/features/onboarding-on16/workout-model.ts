// The first workout as data: what is planned, what was done, and one step back for every change.
// Pure functions. The clock lives apart, so a passing second never redraws the person.
import { buildPlan, checkFirst, list, loadText, type Answers, type Move, type WorkSet } from './model';

export type SetRow = Readonly<{ /** What the plan asked for. */ plan: WorkSet; amount: number; load: number | null; done: boolean; /** A held set that was done on one side only. */ oneSide?: boolean }>;
export type Part = Readonly<{ key: string; move: Move; sets: readonly SetRow[]; skipped: boolean }>;
export type Spot = Readonly<{ part: number; set: number }>;
export type Phase = 'set' | 'rest' | 'finished';
export type Session = Readonly<{
  parts: readonly Part[]; at: Spot; phase: Phase;
  /** The set that led into the latest rest. */ from: Spot | null;
  /** The latest change, in words, and the workout before it. */ note: Readonly<{ text: string; before: Session }> | null;
}>;

const fresh = (plan: WorkSet): SetRow => ({ plan, amount: plan.amount, load: plan.load, done: false });
const partOf = (move: Move): Part => ({ key: `${move.id}:${move.name}`, move, sets: move.sets.map(fresh), skipped: false });
export const newSession = (a: Answers): Session => ({ parts: buildPlan(a).map(partOf), at: { part: 0, set: 0 }, phase: 'set', from: null, note: null });

/** What a reviewer sees when a later moment is opened directly. */
export function sampleSession(a: Answers, start: 'rest' | 'finished'): Session {
  const s = newSession(a); if (start === 'rest') return change(s, { type: 'log' });
  return { ...s, parts: s.parts.map((p) => ({ ...p, sets: p.sets.map((x) => ({ ...x, done: true })) })), phase: 'finished', at: { part: s.parts.length - 1, set: 0 } };
}

export const rowAt = (s: Session, at: Spot = s.at): SetRow => s.parts[at.part].sets[at.set];
export const doneIn = (p: Part): number => p.sets.filter((x) => x.done).length;
export const setsDone = (s: Session): number => s.parts.reduce((n, p) => n + doneIn(p), 0);
export const setsPlanned = (s: Session): number => s.parts.reduce((n, p) => n + p.sets.length, 0);
const sameSpot = (a: Spot | null, b: Spot | null) => !!a && !!b && a.part === b.part && a.set === b.set;

/** The next set that is still open: first in this movement, then in the ones after it, then in any that were left behind. */
export function nextOpen(s: Session, from: Spot): Spot | null {
  const open = (p: number): Spot | null => { const part = s.parts[p]; if (part.skipped) return null; const i = part.sets.findIndex((x) => !x.done); return i < 0 ? null : { part: p, set: i }; };
  for (let k = 0; k < s.parts.length; k += 1) { const found = open((from.part + k) % s.parts.length); if (found) return found; }
  return null;
}
function stepBefore(s: Session): Spot | null {
  if (s.at.set > 0) return { part: s.at.part, set: s.at.set - 1 };
  return s.at.part > 0 ? { part: s.at.part - 1, set: s.parts[s.at.part - 1].sets.length - 1 } : null;
}

/* ---------------- weights ---------------- */

const LB = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100], KG = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 45], PER_KG = 0.45359237;
/** The next weight up or down that a dumbbell rack usually has. Below the lightest comes bodyweight. */
export function stepLoad(load: number | null, dir: 1 | -1, unit: Answers['unit']): number | null {
  const shown = load === null ? 0 : unit === 'lb' ? load : Math.max(1, Math.round(load * PER_KG)), rack = unit === 'lb' ? LB : KG;
  const to = dir > 0 ? rack.find((x) => x > shown) ?? shown : [...rack].reverse().find((x) => x < shown) ?? 0;
  return to === 0 ? null : unit === 'lb' ? to : to / PER_KG;
}
/** Whether a weight can be set for a movement, or the short reason why the plan keeps it without one. Null: weight has no place in it. */
export function weightRule(m: Move, a: Answers): 'open' | { why: string } | null {
  if (!['rise', 'hinge', 'row', 'curl', 'reach', 'carry'].includes(m.figure)) return null;
  if (checkFirst(a)) return { why: 'No weight until you’ve asked a clinician.' };
  if (a.areas.includes('back') && ['hinge', 'row', 'curl', 'carry'].includes(m.figure)) return { why: 'No added weight, because of your lower back.' };
  if (a.areas.includes('hips') && m.figure === 'hinge') return { why: 'No added weight, because of your hips.' };
  if (a.areas.includes('shoulders') && m.figure === 'reach') return { why: 'No added weight, because of your shoulders.' };
  return m.sets.some((x) => x.load !== null) || (a.kit.includes('dumbbells') && !m.easier) ? 'open' : null;
}
/** The other way of doing the same job, with the answers that lead to it. */
export function otherWay(m: Move, a: Answers): { move: Move; answers: Answers } | null {
  for (let i = 0; i < m.options; i += 1) { const answers = { ...a, swaps: { ...a.swaps, [m.id]: i } }, move = buildPlan(answers).find((x) => x.id === m.id); if (move && move.name !== m.name) return { move, answers }; }
  return null;
}

/* ---------------- changes ---------------- */

export type Change =
  | { type: 'amount'; by: number } | { type: 'time'; seconds: number; oneSide: boolean } | { type: 'load'; dir: 1 | -1; unit: Answers['unit'] } | { type: 'log' } | { type: 'unlog' } | { type: 'undo' }
  | { type: 'go'; to: Spot } | { type: 'back' } | { type: 'on'; resting: boolean } | { type: 'rested' } | { type: 'swap'; answers: Answers } | { type: 'easier' } | { type: 'skip' } | { type: 'finish' } | { type: 'reopen' } | { type: 'reset'; to: Session };

const editRow = (s: Session, at: Spot, edit: (x: SetRow) => SetRow): Session => ({ ...s, parts: s.parts.map((p, i) => (i === at.part ? { ...p, sets: p.sets.map((x, j) => (j === at.set ? edit(x) : x)) } : p)) });
/** A movement can come back after a swap; its new part then needs a name of its own. */
const apart = (s: Session, p: Part): Part => (s.parts.some((x) => x.key === p.key) ? apart(s, { ...p, key: `${p.key}+` }) : p);
const noted = (before: Session, after: Session, text: string): Session => ({ ...after, note: { text, before: { ...before, note: null } } });

export function change(s: Session, c: Change): Session {
  const part = s.parts[s.at.part], row = rowAt(s);
  switch (c.type) {
    case 'amount': return editRow(s, s.at, (x) => ({ ...x, amount: Math.max(1, Math.min(200, x.amount + c.by)) }));
    case 'time': return editRow(s, s.at, (x) => ({ ...x, amount: Math.max(1, c.seconds), oneSide: c.oneSide }));
    case 'load': return editRow(s, s.at, (x) => ({ ...x, load: stepLoad(x.load, c.dir, c.unit) }));
    case 'log': {
      // A lighter weight or fewer repetitions carry over to the sets still to come; more repetitions do not.
      const done: Session = { ...s, parts: s.parts.map((p, i) => (i !== s.at.part ? p : { ...p, skipped: false, sets: p.sets.map((x, j) => (j === s.at.set ? { ...x, done: true } : x.done || j < s.at.set ? x : { ...x, load: row.load === row.plan.load ? x.load : row.load, amount: row.amount < row.plan.amount ? Math.min(x.amount, row.amount) : x.amount })) })) };
      const to = nextOpen(done, s.at), text = `Set ${s.at.set + 1} logged`;
      return noted(s, to ? { ...done, phase: 'rest', from: s.at, at: to } : { ...done, phase: 'finished', from: s.at }, text);
    }
    case 'unlog': return { ...editRow(s, s.at, (x) => ({ ...x, done: false })), phase: 'set', note: null };
    case 'undo': return s.note ? s.note.before : s;
    case 'go': return { ...s, at: c.to, phase: 'set', from: null, note: null };
    case 'back': {
      if (s.phase === 'rest') return { ...s, phase: 'set', at: s.from ?? s.at, note: null };
      if (s.from && !sameSpot(s.from, s.at)) return { ...s, phase: 'rest', note: null };
      const to = stepBefore(s); return to ? { ...s, at: to, from: null, note: null } : s;
    }
    case 'on': { const to = nextOpen(s, s.at); return !to ? { ...s, phase: 'finished', note: null } : { ...s, at: to, phase: c.resting && s.from ? 'rest' : 'set', note: null }; }
    case 'rested': return { ...s, phase: 'set', note: null };
    case 'swap': {
      const slot = buildPlan(c.answers).find((m) => m.id === part.move.id); if (!slot) return s;
      const left = part.sets.filter((x) => !x.done).length, made = apart(s, partOf({ ...slot, sets: slot.sets.slice(0, Math.max(1, left)) }));
      // Sets already done stay under the movement they were done with; the new one takes over the rest.
      const kept = part.sets.filter((x) => x.done), parts = kept.length ? [...s.parts.slice(0, s.at.part), { ...part, sets: kept }, made, ...s.parts.slice(s.at.part + 1)] : s.parts.map((p, i) => (i === s.at.part ? made : p));
      return noted(s, { ...s, parts, at: { part: s.at.part + (kept.length ? 1 : 0), set: 0 }, phase: 'set', from: null }, 'Movement swapped');
    }
    case 'easier': {
      const next = { ...s, phase: 'set' as const, parts: s.parts.map((p, i) => (i !== s.at.part ? p : { ...p, sets: p.sets.map((x) => (x.done ? x : { ...x, ...easierSet(x) })) })) };
      return noted(s, next, `Now ${amountText(rowAt(next), part.move)}`);
    }
    case 'skip': {
      const next: Session = { ...s, parts: s.parts.map((p, i) => (i === s.at.part ? { ...p, skipped: true } : p)), phase: 'set', from: null }, to = nextOpen(next, s.at);
      return noted(s, to ? { ...next, at: to } : { ...next, phase: 'finished' }, 'Left out for today');
    }
    case 'finish': return { ...s, phase: 'finished', note: null };
    case 'reopen': { const to = nextOpen(s, s.at); return { ...s, at: to ?? s.at, phase: 'set', from: null, note: null }; }
    case 'reset': return c.to;
  }
}
export const easierSet = (x: { amount: number; load: number | null }) => ({ amount: Math.max(1, Math.round(x.amount * 0.6)), load: x.load === null ? null : Math.max(1, Math.round(x.load * 0.7)) });

/* ---------------- words ---------------- */

export const unitText = (n: number, unit: WorkSet['unit']): string => (unit === 'sec' ? (n === 1 ? 'second' : 'seconds') : n === 1 ? 'rep' : 'reps');
export const amountUnit = (x: Pick<SetRow, 'amount' | 'plan' | 'oneSide'>, m: Move): string => `${unitText(x.amount, x.plan.unit)}${x.oneSide ? ' on one side' : m.each ? ` ${m.each}` : ''}`;
export const amountText = (x: Pick<SetRow, 'amount' | 'plan' | 'oneSide'>, m: Move): string => `${x.amount} ${amountUnit(x, m)}`;
export const rowText = (x: SetRow, m: Move, unit: Answers['unit']): string => `${amountText(x, m)} · ${loadText(x.load, unit)}`;
export const clockText = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export type Totals = Readonly<{ sets: number; reps: number; minutes: number; /** Pounds or kilograms, or 0 when every set was bodyweight. */ lifted: number }>;
/** Repetitions times the weight held. If the person gave their weight, which is kept in pounds, rising from a chair lifts that too. */
export function totalsOf(s: Session, seconds: number, a: Answers): Totals {
  let sets = 0, reps = 0, lifted = 0;
  for (const p of s.parts) for (const x of p.sets) if (x.done) {
    sets += 1; if (x.plan.unit === 'sec') continue;
    const held = x.load === null ? 0 : a.unit === 'lb' ? x.load : Math.max(1, Math.round(x.load * PER_KG)); reps += x.amount; lifted += x.amount * (held + (p.move.figure === 'rise' && a.weight ? a.weight * (a.unit === 'kg' ? PER_KG : 1) : 0));
  }
  return { sets, reps, minutes: Math.max(1, Math.round(seconds / 60)), lifted: Math.round(lifted) };
}

/** One sentence that ties the work to what the person came for. It describes today and promises nothing. */
export function aimLine(s: Session, a: Answers): string {
  const did = (figure: string) => s.parts.some((p) => p.move.figure === figure && doneIn(p) > 0), names = s.parts.filter((p) => doneIn(p) > 0).map((p) => p.move.figure);
  if (!names.length) return 'Nothing was logged today, and that is fine. The workout will wait for you.';
  switch (a.aim) {
    case 'steady': return did('balance') || did('stand') ? 'You wanted to be steadier on your feet. Part of today went to exactly that, beside something solid.' : 'You wanted to be steadier on your feet. Standing on one leg is there again next time.';
    case 'strong': return 'You wanted to get stronger. Next time starts from these numbers, and they are yours.';
    case 'active': return 'You wanted to keep doing what you love. This is the short part of the week that sits beside it.';
    case 'return': return 'You wanted to come back. Next time starts from what you did today, not from what you remember.';
    default: { const day = [did('rise') && 'rising from a chair', s.parts.some((p) => p.move.figure === 'carry' && p.sets.some((x) => x.done && x.load !== null)) && 'carrying', did('row') && 'lifting a bag', did('hinge') && 'picking things up', did('press') && 'pushing a heavy door', did('balance') && 'standing on one leg'].filter((x): x is string => !!x).slice(0, 3); return day.length ? `You wanted everyday things to take less effort. Today you practiced ${list(day)}.` : 'You wanted everyday things to take less effort. Today was practice for that.'; }
  }
}
