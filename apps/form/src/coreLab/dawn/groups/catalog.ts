// The exercises a person can log from a group. `body` is set when the 3D body can show that exact movement.
import type { FigureMovement } from '../../../features/shared/illustration';
import type { BodyMove } from './figure';

export type Exercise = {
  id: string; name: string; movement: FigureMovement; reps: number; cue: string; area: 'Legs' | 'Push' | 'Pull' | 'Core';
  start?: { kg: number; lb: number }; body?: BodyMove;
};
export const areas = ['Legs', 'Push', 'Pull', 'Core'] as const;
export const exercises: readonly Exercise[] = [
  { id: 'back-squat', name: 'Back squat', movement: 'squat', area: 'Legs', reps: 8, start: { kg: 20, lb: 45 }, body: 'back-squat', cue: 'Sit down between your hips and keep your whole foot on the floor.' },
  { id: 'deadlift', name: 'Deadlift', movement: 'hinge', area: 'Legs', reps: 6, start: { kg: 30, lb: 65 }, body: 'deadlift', cue: 'Push the floor away and keep the bar close to your legs.' },
  { id: 'push-up', name: 'Push-up', movement: 'push', area: 'Push', reps: 8, body: 'push-up', cue: 'Move your shoulders and hips together.' },
  { id: 'bent-over-row', name: 'Bent-over row', movement: 'row', area: 'Pull', reps: 8, start: { kg: 20, lb: 45 }, body: 'bent-over-row', cue: 'Draw your elbows toward your hips.' },
  { id: 'reverse-lunge', name: 'Reverse lunge', movement: 'split', area: 'Legs', reps: 8, start: { kg: 5, lb: 10 }, body: 'reverse-lunge', cue: 'Step back softly and keep your weight over the front foot.' },
  { id: 'overhead-press', name: 'Overhead press', movement: 'overhead', area: 'Push', reps: 6, start: { kg: 15, lb: 35 }, body: 'overhead-press', cue: 'Press up and let your head come through at the top.' },
  { id: 'biceps-curl', name: 'Biceps curl', movement: 'curl', area: 'Pull', reps: 10, start: { kg: 5, lb: 10 }, body: 'biceps-curl', cue: 'Keep your elbows by your sides.' },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', movement: 'hinge', area: 'Legs', reps: 8, start: { kg: 20, lb: 45 }, body: 'romanian-deadlift', cue: 'Send your hips back and keep a soft bend in your knees.' },
  { id: 'bench-press', name: 'Bench press', movement: 'press', area: 'Push', reps: 8, start: { kg: 20, lb: 45 }, body: 'bench-press', cue: 'Lower with control and press up over your shoulders.' },
  { id: 'calf-raise', name: 'Calf raise', movement: 'calf', area: 'Legs', reps: 12, start: { kg: 5, lb: 10 }, body: 'calf-raise', cue: 'Rise for two counts and lower for three.' },
  { id: 'lateral-raise', name: 'Lateral raise', movement: 'side', area: 'Push', reps: 10, start: { kg: 2.5, lb: 5 }, body: 'lateral-raise', cue: 'Lift to shoulder height and lower slowly.' },
  { id: 'pull-up', name: 'Pull-up', movement: 'overhead', area: 'Pull', reps: 4, body: 'pull-up', cue: 'Start from straight arms and lead with your chest.' },
  { id: 'bridge', name: 'Glute bridge', movement: 'bridge', area: 'Core', reps: 10, cue: 'Press through your heels and lower slowly.' },
  { id: 'core', name: 'Dead bug', movement: 'deadbug', area: 'Core', reps: 6, cue: 'Move your opposite arm and leg slowly.' },
  { id: 'push', name: 'Wall push-up', movement: 'wallpush', area: 'Push', reps: 8, cue: 'Let your elbows soften as you come toward the wall.' },
  { id: 'squat', name: 'Squat', movement: 'squat', area: 'Legs', reps: 8, cue: 'Let your hips move back as you bend.' },
];
export const bodyFor = (name: string): BodyMove | undefined => exercises.find(item => item.name === name)?.body;
