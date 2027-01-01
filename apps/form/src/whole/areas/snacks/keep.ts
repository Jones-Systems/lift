// What only this area keeps: how someone likes a short session, their reminders, their goals for the week.
import type { Muscle } from '../../../movements/contract';
import type { DayId, Facts } from '../../core/types';

export type Where = 'chair' | 'wall' | 'standing' | 'floor';
export type Minutes = 2 | 3 | 5;
export type Pace = 'light' | 'steady' | 'more';
export type Keep = {
  where: Where; minutes: Minutes; /** Which of the next choices is showing. */ turn: number; /** Short sessions a week in "They add up". */ pace: number;
  workout: boolean; workoutAt: number; snack: boolean; snackAt: number; /** Reminders in a week, at most. */ most: number; quiet: DayId[]; /** The phone itself holds reminders back. */ blocked: boolean;
  aim: Pace; /** Goals someone set by hand, in sets a week. */ goals: Partial<Record<Muscle, number>>; /** Parts someone chose to leave out. */ leave: Muscle[]; /** The day someone is taking off. */ restOn: string | null;
  /** What a locked phone may show. */ open: boolean; show: 'home' | 'lock' | 'live';
};
export const first: Keep = {
  where: 'chair', minutes: 3, turn: 0, pace: 4,
  workout: false, workoutAt: 420, snack: false, snackAt: 750, most: 3, quiet: [], blocked: false,
  aim: 'steady', goals: {}, leave: [], restOn: null, open: true, show: 'home',
};
export const keepOf = (f: Pick<Facts, 'areas'>): Keep => ({ ...first, ...(f.areas.snacks as Partial<Keep> | undefined) });
export const withKeep = (f: Facts, patch: Partial<Keep>): Facts => ({ ...f, areas: { ...f.areas, snacks: { ...f.areas.snacks, ...patch } } });
