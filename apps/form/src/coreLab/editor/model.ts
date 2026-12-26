import { displayLoad, formatNumber, kgFromDisplay } from '../../features/training/model';
import type { Move, Plan, Profile } from '../contract';

/** The most an exercise and a workout can hold. The least is one of each. */
export const limits = { sets: 6, reps: 50, kg: 500, moves: 8 } as const;

/** Settings that decide which workout is planned. Each of them keeps its own edited version, so nothing is lost by looking around. */
export const planKey = ({ goal, equipment, experience, minutes, avoid }: Profile) =>
  [goal, equipment, experience, minutes, avoid].join(' ');

// Seconds: about four a rep, a rest after each set and time to set up each exercise.
const work = (moves: readonly Move[]) => moves.reduce((sum, move) => sum + 120 + move.sets * (move.reps * 4 + 90), 0);

/** The same workout with other exercises in it. The total and the time follow from what is in it. */
export function withMoves(original: Plan, moves: Move[]): Plan {
  return {
    ...original, moves, total: moves.reduce((sum, move) => sum + move.sets, 0),
    minutes: Math.max(1, Math.round(original.minutes * work(moves) / work(original.moves))),
  };
}

/** True when both would be done the same way: the same exercises, order, sets, reps and weights. */
export function sameMoves(left: readonly Move[], right: readonly Move[]) {
  return left.length === right.length && left.every((move, i) => {
    const other = right[i];
    return move.id === other.id && move.sets === other.sets && move.reps === other.reps && move.kg === other.kg;
  });
}

/** An exercise that takes the place of another keeps its sets and reps, and brings its own weight. */
export const inPlaceOf = (old: Move, next: Move): Move => ({ ...next, sets: old.sets, reps: old.reps });

const within = (value: number, most: number) => Number.isInteger(value) && value >= 1 && value <= most;

/** What can be saved: at least one exercise, each only once, with whole sets and reps and a real weight. */
export function isValid(moves: readonly Move[]) {
  return moves.length >= 1 && moves.length <= limits.moves && new Set(moves.map(move => move.id)).size === moves.length
    && moves.every(move => within(move.sets, limits.sets) && within(move.reps, limits.reps)
      && Number.isFinite(move.kg) && move.kg >= 0 && move.kg <= limits.kg && (move.weighted || move.kg === 0));
}

const stepOf = { lb: 2.5, kg: 1 };

/** The next weight up or down in the unit on screen. A weight between two steps goes to the nearest one that way. */
export function stepLoad(kg: number, unit: Profile['unit'], up: boolean) {
  const step = stepOf[unit], shown = displayLoad(kg, unit);
  const next = up ? (Math.floor(shown / step) + 1) * step : (Math.ceil(shown / step) - 1) * step;
  return Math.min(limits.kg, kgFromDisplay(Math.max(0, next), unit));
}

export const loadNumber = (kg: number, unit: Profile['unit']) => formatNumber(displayLoad(kg, unit));
