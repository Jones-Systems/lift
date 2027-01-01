// Short sessions, put together for where someone is. About a set a minute, with a 30 second rest between.
import { movementById } from '../../../movements/data/movements';
import { soreSpots } from '../../core/care';
import { weekOf, TODAY } from '../../core/dates';
import { plannedFrom, sayAmount } from '../../core/facts';
import type { Facts, PlannedMove, Session } from '../../core/types';
import type { Keep, Minutes, Where } from './keep';
import { gentle, roomFor } from './week';

export const places: Record<Where, { label: string; at: string; /** Shown first, so the picture shows the place. */ list: string[] }> = {
  chair: { label: 'Chair', at: 'at a chair', list: ['sit-to-stand', 'calf-raise', 'side-leg-lift', 'standing-march', 'hip-hinge', 'split-squat'] },
  wall: { label: 'Wall', at: 'by a wall', list: ['wall-push-up', 'wall-sit', 'calf-raise', 'side-leg-lift', 'single-leg-calf-raise', 'hip-hinge'] },
  standing: { label: 'Standing', at: 'standing up', list: ['standing-march', 'bodyweight-squat', 'hip-hinge', 'calf-raise', 'side-leg-lift', 'split-squat'] },
  floor: { label: 'Floor', at: 'on the floor', list: ['glute-bridge', 'bird-dog', 'toe-taps', 'back-lift', 'dead-bug', 'bridge-march', 'knee-push-up', 'knee-plank'] },
};
export const wheres = (f: Pick<Facts, 'profile'>): Where[] => (['chair', 'wall', 'standing', 'floor'] as const).filter((w) => w !== 'floor' || !f.profile.limits.includes('floor'));
export const NUMBER: Record<Minutes, string> = { 2: 'Two', 3: 'Three', 5: 'Five' };
export type Short = { id: null; name: string; minutes: Minutes; moves: PlannedMove[]; snack: true };

/** A session for this place and length. Movements that help this week's emptiest body parts come forward. */
export function shortFor(f: Facts, { where, minutes, turn }: Pick<Keep, 'where' | 'minutes' | 'turn'>): Short | null {
  const { at, list } = places[where], fine = list.filter((id) => gentle(f, id) && (f.profile.limits.length === 0 || movementById[id].level < 3)); if (!fine.length) return null;
  const room = roomFor(f).slice(0, 4).map((p) => p.id), wanted = (id: string) => (movementById[id].main.some((m) => room.includes(m)) ? 0 : 1);
  const [lead, ...others] = fine, rest = [...others].sort((a, b) => wanted(a) - wanted(b)), many = Math.min(3, minutes, fine.length), from = rest.length ? (turn * (many - 1)) % rest.length : 0;
  const ids = [lead, ...[...rest.slice(from), ...rest.slice(0, from)].slice(0, many - 1)];
  const moves = ids.map((id, i) => { const m = plannedFrom(id), sets = Math.floor(minutes / ids.length) + (i < minutes % ids.length ? 1 : 0); return { ...m, key: `short-${id}`, sets: Array.from({ length: sets }, () => ({ ...m.sets[0] })) }; });
  return { id: null, name: `${NUMBER[minutes]} minutes ${at}`, minutes, moves, snack: true };
}
/** How many different sessions there are here, for "Something else". */
export const choicesFor = (f: Facts, where: Where) => places[where].list.filter((id) => gentle(f, id)).length;
/** "2 sets of 10 reps", "12 reps". */
export const sayShort = (m: PlannedMove) => `${m.sets.length > 1 ? `${m.sets.length} sets of ` : ''}${sayAmount(m.sets[0])}${movementById[m.id]?.perSide ? ' each side' : ''}`;
export const whyNone = (f: Pick<Facts, 'areas'>) => { const sore = soreSpots(f); return sore.length ? `Everything here uses your ${sore.join(' or ')}. Let it rest, or try another place.` : 'Try another place.'; };

/* ---------------- adding up ---------------- */

export const shortOnes = (f: Pick<Facts, 'sessions'>): Session[] => f.sessions.filter((s) => s.snack);
export const minutesOf = (list: readonly Session[]) => list.reduce((n, s) => n + s.minutes, 0);
export const thisWeek = (list: readonly Session[]) => { const week = weekOf(TODAY); return list.filter((s) => week.includes(s.date)); };
/** "45 min", "3 hours", "3 and a half hours". */
export function sayTime(minutes: number): string {
  if (minutes < 55) return `${Math.round(minutes)} min`;
  const halves = Math.max(2, Math.round(minutes / 30)), whole = Math.floor(halves / 2); return halves % 2 ? `${whole}½ hours` : `${whole} ${whole === 1 ? 'hour' : 'hours'}`;
}
export const ahead = (aWeek: number, minutes: number) => { const year = aWeek * minutes * 52; return { month: year / 12, half: year / 2, year }; };
