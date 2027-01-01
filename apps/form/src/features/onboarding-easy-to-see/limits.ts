// Movements that can be hard, and what someone told us about each. What they can't do, or would rather not, never
// appears in a plan. What they can do with help stays possible, comes after anything easier, and says what helps.
import type { PoseId } from './model';

export type LimitId = 'floor' | 'kneeling' | 'lying' | 'overhead' | 'bend' | 'grip' | 'standing' | 'balance';
export type Need = LimitId;
export type Level = 'cannot' | 'help' | 'rather';
export type Limits = Readonly<Partial<Record<Need, Level>>>;

export const LEVELS: readonly { id: Level; label: string }[] = [{ id: 'cannot', label: 'I can’t' }, { id: 'help', label: 'With help' }, { id: 'rather', label: 'I’d rather not' }];

export const LIMITS: readonly { id: LimitId; title: string; short: string; pose: PoseId; start?: true }[] = [
  { id: 'floor', title: 'Getting down to the floor and back up', short: 'getting down to the floor', pose: 'reverse-lunge' },
  { id: 'kneeling', title: 'Kneeling', short: 'kneeling', pose: 'bird-dog', start: true },
  { id: 'lying', title: 'Lying down', short: 'lying down', pose: 'glute-bridge', start: true },
  { id: 'overhead', title: 'Reaching overhead', short: 'reaching overhead', pose: 'overhead-press' },
  { id: 'bend', title: 'Bending forward', short: 'bending forward', pose: 'hip-hinge' },
  { id: 'grip', title: 'Gripping and holding a weight', short: 'gripping', pose: 'bicep-curl', start: true },
  { id: 'standing', title: 'Standing for a long time', short: 'standing for long', pose: 'bodyweight-squat', start: true },
  { id: 'balance', title: 'Balancing on one leg', short: 'balancing', pose: 'standing-march' },
];

export const limitOf = (limits: Limits, need: Need): Level | undefined => limits[need] ?? (need === 'kneeling' && avoids(limits, 'floor') ? 'cannot' : undefined);
/** True when nothing that needs this may be offered. Standing for long is eased by sitting between sets rather than ruled out. */
export function avoids(limits: Limits, need: Need): boolean {
  const level = limits[need];
  return need !== 'standing' && (level === 'cannot' || level === 'rather');
}

/** Movements named in someone's own words, such as "nothing overhead after my shoulder surgery". */
const WORDS: readonly [LimitId, RegExp][] = [
  ['floor', /\b(floor|ground|get(ting)? (down|up)|up and down)\b/], ['kneeling', /\bkneel|\bknees? on\b|\bon my knees\b/], ['lying', /\b(lying|lie|laying|lay) (down|flat|on)|\blying\b|\bflat on my back\b/], ['overhead', /\boverhead|above my (head|shoulders?)|arms? up\b|raise my arms?/],
  ['bend', /\bbend|\bstoop|\btwist/], ['grip', /\bgrip|\bhold(ing)?\b(?! on)|\bgrasp|hands? (are|is) weak/], ['standing', /\bstand(ing)?\b(?=.*\b(long|while|time|minutes)\b)|\bon my feet\b/], ['balance', /\bbalanc|\bone leg|\bunsteady|\bfall(ing|s)?\b/],
];
export function limitsIn(text: string): LimitId[] {
  const said = text.toLowerCase();
  return WORDS.filter(([, pattern]) => pattern.test(said)).map(([id]) => id);
}
export function levelIn(text: string): Level {
  const said = text.toLowerCase();
  if (/\b(help|support|slowly|holding on|with a chair|if i hold)\b/.test(said)) return 'help';
  if (/\b(rather not|don.?t like|don.?t want|prefer not|hate)\b/.test(said)) return 'rather';
  return 'cannot';
}
