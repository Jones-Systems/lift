// What first launch hands to the app: the person, their week, a workout for each place, and the look they chose.
import { movementById } from '../../movements/data/movements';
import type { FirstMove, FirstResult } from '../../whole/core/types';
import { avoids, LIMITS } from './limits';
import { buildPlan, DAY_KEYS, doctorLimits, waiting, type Answers, type InjuryArea, type Place } from './model';
import { APP_PALETTE, APP_TEXT } from './tokens';

/** Sore spots as Body and health names them. An unnamed one has no name there either. */
const SORE: Readonly<Partial<Record<InjuryArea, string>>> = { knee: 'knee', hip: 'hip', 'lower-back': 'lower back', shoulder: 'shoulder', 'elbow-wrist': 'wrist', neck: 'neck', 'upper-back': 'upper back', 'ankle-foot': 'ankle' };
const NAMES: Readonly<Record<Place, string>> = { home: 'Home workout', gym: 'Gym workout', outdoors: 'Outdoor workout' };

function turn(a: Answers, place: Place, planName: string): { planName: string; minutes: number; moves: FirstMove[] } {
  const plan = buildPlan(a, place);
  return {
    planName, minutes: plan.minutes,
    moves: plan.moves.map((move) => {
      const change = plan.changes.find((item) => item.slot === move.slot && item.to === move.name);
      const instead = change && Object.values(movementById).find((item) => item.name === change.from)?.id;
      return { id: move.pose, name: move.name, sets: move.sets.length, amount: move.sets[0], amounts: [...move.sets], unit: move.unit === 'seconds' ? 'seconds' as const : 'reps' as const, why: change?.why ?? move.care ?? move.help ?? undefined, instead };
    }),
  };
}

export function firstResult(a: Answers): FirstResult {
  const places: readonly Place[] = a.places.length ? a.places : ['home'];
  const turns = places.map((place) => turn(a, place, places.length > 1 ? NAMES[place] : 'Full body'));
  const told = doctorLimits(a), sore = a.areas.flatMap((area) => SORE[area] ?? []);
  return {
    name: a.name.trim(), ...turns[0], turns, days: DAY_KEYS.filter((day) => a.days.includes(day)), units: a.unit,
    // Nothing that loads an unchecked sore area is in the plan. When that leaves nothing at all, the app waits too.
    onHold: waiting(a),
    limits: LIMITS.map((item) => item.id).filter((id) => avoids(a.limits, id) || told.includes(id)),
    textSize: APP_TEXT[a.size], palette: APP_PALETTE[a.light], calm: !a.moving, sore, ...(!waiting(a) && a.remind === 'yes' && a.remindAt !== null ? { remindAt: a.remindAt } : null),
  };
}
