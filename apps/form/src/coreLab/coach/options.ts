import { loadLabel } from '../../features/training/model';
import type { Move, Plan, Profile } from '../contract';
import { makePlan } from '../demoStore';

export type Reason = 'time' | 'sets' | 'equipment' | 'weights' | 'area';
export type Facts = Pick<Profile, 'minutes' | 'equipment' | 'avoid'>;

export const reply = {
  time: 'My time changed',
  equipment: 'I have different equipment',
  area: 'It’s just a preference',
  sets: 'There were too many sets',
  weights: 'The weights felt heavy',
};

export const question = {
  time: 'How much time fits?',
  equipment: 'What can you use?',
  area: 'What should we work around?',
  sets: 'Would fewer sets help?',
  weights: 'Try it without weights?',
};

const equipmentLabel = {
  bodyweight: 'Body weight only',
  dumbbells: 'Dumbbells',
  gym: 'Full gym',
};

const preferenceLabel = {
  none: 'No preference',
  back: 'My back',
  knees: 'My knees',
  shoulders: 'My shoulders',
  pause: 'Training paused',
};

export function facts({ minutes, equipment, avoid }: Facts): Facts {
  return { minutes, equipment, avoid };
}

export function sameFacts(left: Facts, right: Facts) {
  return left.minutes === right.minutes && left.equipment === right.equipment && left.avoid === right.avoid;
}

export function value(reason: Reason, profile: Facts) {
  if (reason === 'time' || reason === 'sets') return `${profile.minutes} minutes`;
  if (reason === 'area') return preferenceLabel[profile.avoid];
  return equipmentLabel[profile.equipment];
}

export function summary(profile: Facts) {
  const text = `${profile.minutes} min · ${equipmentLabel[profile.equipment]}`;
  if (profile.avoid === 'none') return text;
  if (profile.avoid === 'pause') return 'Training paused';
  return `${text} · Working around your ${profile.avoid}`;
}

export function setCount(total: number) {
  return `${total} ${total === 1 ? 'set' : 'sets'}`;
}

export function target(move: Move, unit: Profile['unit']) {
  const reps = `${move.reps} ${move.reps === 1 ? 'rep' : 'reps'}`;
  const load = move.weighted && move.kg > 0 ? ` at ${loadLabel(move.kg, unit)}` : '';
  return `${setCount(move.sets)} of ${reps}${load}`;
}

export function optionsFor(reason: Reason, profile: Profile, plan: Plan, planFor = makePlan) {
  const current = facts(profile);
  const preview = (change: Partial<Facts>) => {
    const next = { ...current, ...change };
    const selected = sameFacts(current, next);
    return {
      next, label: value(reason, next), current: selected,
      plan: selected ? plan : planFor({ ...profile, ...next }),
    };
  };
  if (reason === 'area') {
    return (['none', 'knees', 'back', 'shoulders'] as const).map(avoid => preview({ avoid }));
  }
  if (reason === 'equipment') {
    return (['bodyweight', 'dumbbells', 'gym'] as const).map(equipment => preview({ equipment }));
  }
  if (reason === 'weights') {
    const option = preview({ equipment: 'bodyweight' });
    return !option.current && !option.plan.moves.some(move => move.weighted) ? [option] : [];
  }
  const durations = ([10, 20, 35] as const).map(minutes => preview({ minutes }));
  if (reason === 'time') return durations;
  return durations.filter(option => option.next.minutes < profile.minutes && option.plan.total < plan.total).reverse();
}

export function proposalTitle(reason: Reason, next: Facts) {
  if (reason === 'time' || reason === 'sets') return `Plan for ${next.minutes} minutes`;
  if (reason === 'area') return next.avoid === 'none' ? 'Remove the movement preference' : `Work around your ${next.avoid}`;
  switch (next.equipment) {
    case 'bodyweight': return 'Switch to body weight';
    case 'dumbbells': return 'Plan with dumbbells';
    case 'gym': return 'Plan for a full gym';
  }
}

export function comparePlans(current: Plan, proposed: Plan) {
  const added = proposed.moves.filter(move => !current.moves.some(before => before.id === move.id));
  const removed = current.moves.filter(move => !proposed.moves.some(after => after.id === move.id));
  if (added.length === 1 && removed.length === 1) {
    return `Swap ${removed[0].name} for ${added[0].name}.`;
  }
  if (added.length || removed.length) {
    return [
      removed.length ? `Leave out ${removed.map(move => move.name).join(', ')}.` : '',
      added.length ? `Add ${added.map(move => move.name).join(', ')}.` : '',
    ].filter(Boolean).join(' ');
  }
  const difference = proposed.total - current.total;
  if (difference < 0) return `Keep the same movements with ${-difference} fewer ${difference === -1 ? 'set' : 'sets'}.`;
  if (difference > 0) return `Keep the same movements and add ${setCount(difference)}.`;
  return 'The movements and total number of sets stay the same.';
}
