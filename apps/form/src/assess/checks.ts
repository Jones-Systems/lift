// The seven checks of the first assessment: what each is for, how it goes, what it asks, and who should leave it out.
// Design draft: a physical therapist has not read these words, and the times have not been tried with people.
import { avoids, leans, limits, soreSpots, yourPlace, type LimitId, type Place } from '../whole/core/care';
import type { Facts } from '../whole/core/types';

export type CheckId = 'shoulders' | 'hips' | 'ankles' | 'balance' | 'chair' | 'pushup' | 'side';
export type Side = 'left' | 'right';
export const SIDES: readonly Side[] = ['left', 'right'];
/** An answer someone picks for one side, the furthest first. */
export type Choice = { id: string; label: string; /** As a result: "touched the wall". */ said: string };
export type Check = {
  id: CheckId; name: string; kind: 'moving' | 'balance' | 'strength';
  /** What it is for, said on the screen before it starts. */ why: string; /** What the answer can change in the plan. */ changes: string; /** Something ordinary that asks the same of them. Never a promise. */ life: string;
  /** What has to be nearby. */ need: string; minutes: number;
  steps: readonly string[]; cues: readonly string[];
  /** The question after it. `@` is the side. */ ask: string;
  /** Picked from a few answers, or counted. */ choices?: readonly Choice[]; count?: { unit: 'reps' | 'sec'; max: number; /** What the counter starts on. */ from: number };
  /** Done once for each side. */ sided: boolean; /** Also asks whether hands helped. */ hands?: boolean; /** Also asks how many more they could have done. */ effort?: boolean;
  /** When to stop. */ stop: string; /** An easier way to do the same check. */ easier: string;
  /** Someone who said this is hard for them isn't asked to do it. */ limits: readonly LimitId[]; /** Parts that work here. If one hurts, it is left out. */ uses: readonly Place[];
};
export const checks: readonly Check[] = [
  { id: 'shoulders', name: 'Arms overhead', kind: 'moving', why: 'Shows how high your arms go today.', changes: 'Whether your first presses go overhead or start lower.', life: 'Reaching a high shelf', need: 'A wall', minutes: 1,
    steps: ['Stand with your back to a wall, heels a small step in front of it.', 'Raise both arms in front of you with your thumbs leading.', 'Go as high as is comfortable. See where each thumb gets to.'], cues: ['Keep your lower back where it is.', 'Breathe out as your arms go up.'],
    ask: 'Where did your @ thumb get to?', choices: [{ id: 'touch', label: 'It touched the wall', said: 'touched the wall' }, { id: 'near', label: 'A few fingers away', said: 'a few fingers from the wall' }, { id: 'far', label: 'Further than that', said: 'further from the wall' }],
    sided: true, stop: 'Stop where it stops being comfortable.', easier: 'Do one arm at a time.', limits: ['overhead'], uses: ['shoulders', 'neck', 'upper-back'] },
  { id: 'hips', name: 'Knee up', kind: 'moving', why: 'Shows how high each knee lifts today.', changes: 'How high your first step is.', life: 'Stepping up onto a bus', need: 'A counter', minutes: 1,
    steps: ['Stand tall beside a counter with one hand on it.', 'Lift one knee as high as is comfortable.', 'Look down. See where it stops, next to your hip.'], cues: ['Stand tall. Don’t lean back.', 'Keep your hand on the counter.'],
    ask: 'How high did your @ knee get?', choices: [{ id: 'above', label: 'Above my hip', said: 'above your hip' }, { id: 'level', label: 'Level with my hip', said: 'level with your hip' }, { id: 'below', label: 'Below my hip', said: 'below your hip' }],
    sided: true, stop: 'Stop if it pinches or hurts.', easier: 'Lift each knee a little at a time.', limits: [], uses: ['hip', 'front-thighs'] },
  { id: 'ankles', name: 'Knee to the wall', kind: 'moving', why: 'Shows how far your knee travels over your toes.', changes: 'Whether your first squats go to a chair.', life: 'Going down stairs', need: 'A wall', minutes: 2,
    steps: ['Face a wall with one foot forward and your hands on the wall.', 'Keep that heel down and bend your knee until it touches the wall.', 'Move the foot back a little and try again. Stop at the last place your knee still touches.'], cues: ['Keep your heel down.', 'Point your knee over your toes.'],
    ask: 'How far were your @ toes from the wall?', choices: [{ id: 'fist', label: 'A fist or more', said: 'a fist or more from the wall' }, { id: 'fingers', label: 'A few fingers', said: 'a few fingers from the wall' }, { id: 'close', label: 'Right at the wall', said: 'right at the wall' }],
    sided: true, stop: 'Stop if your knee or ankle hurts.', easier: 'Start with your toes right at the wall.', limits: [], uses: ['ankle', 'knee', 'calves'] },
  { id: 'balance', name: 'Stand on one leg', kind: 'balance', why: 'Shows how long you can stand on each leg today.', changes: 'Whether you do your first steps beside a counter.', life: 'Putting on your socks standing up', need: 'A counter', minutes: 1,
    steps: ['Stand beside a counter with one hand just above it.', 'Lift one foot off the floor.', 'Stay up to ten seconds. Touch the counter or put your foot down whenever you need to.'], cues: ['Look at one spot ahead of you.', 'Touching the counter is fine. The time ends there.'],
    ask: 'How long did you stand on your @ leg?', count: { unit: 'sec', max: 10, from: 5 }, sided: true, stop: 'Put your foot down whenever you need to.', easier: 'Keep two fingers on the counter.', limits: ['balance'], uses: ['ankle', 'knee', 'hip'] },
  { id: 'chair', name: 'Up from a chair', kind: 'strength', why: 'Shows what getting up asks of your legs today.', changes: 'How your first leg sets go, and how many.', life: 'Getting up from the sofa', need: 'A sturdy chair', minutes: 2,
    steps: ['Sit near the front of a sturdy chair that can’t slide, feet flat.', 'Stand up and sit down at your own pace. Use your hands if you’d like.', 'Stop while you could still do about three more.'], cues: ['Lean forward before you rise.', 'Sit down softly.'],
    ask: 'How many times did you stand up?', count: { unit: 'reps', max: 15, from: 8 }, sided: false, hands: true, effort: true, stop: 'Stop while you could still do a few more.', easier: 'Push off with your hands.', limits: [], uses: ['knee', 'hip', 'front-thighs', 'glutes'] },
  { id: 'pushup', name: 'Push-up at a counter', kind: 'strength', why: 'Shows how much your arms and chest push today.', changes: 'How high your hands are for your first push-ups.', life: 'Pushing a heavy door', need: 'A counter', minutes: 1,
    steps: ['Put your hands on a counter that can’t move, a little wider than your shoulders.', 'Step back until your body is one straight line.', 'Bring your chest toward the edge, then push away. Up to ten.'], cues: ['Move as one piece.', 'Breathe out as you push.'],
    ask: 'How many push-ups did you do?', count: { unit: 'reps', max: 10, from: 5 }, sided: false, effort: true, stop: 'Stop while you could still do a few more.', easier: 'Use a wall.', limits: [], uses: ['shoulders', 'elbow', 'wrist', 'chest', 'back-arms'] },
  { id: 'side', name: 'Side hold', kind: 'strength', why: 'Shows how long your middle holds you up on each side.', changes: 'How long your first holds are.', life: 'Carrying a bag in one hand', need: 'A mat or carpet', minutes: 2,
    steps: ['Lie on one side with your elbow under your shoulder and your knees bent.', 'Lift your hips until shoulders, hips and knees make one line.', 'Hold up to 20 seconds and keep breathing. Come down when it gets hard to keep the line.'], cues: ['Push the floor away with your elbow.', 'Keep breathing.'],
    ask: 'How long did you hold on your @ side?', count: { unit: 'sec', max: 20, from: 10 }, sided: true, stop: 'Come down if your shoulder or back hurts.', easier: 'Do it standing, with your forearm on a wall.', limits: [], uses: ['shoulders', 'lower-back', 'middle', 'elbow'] },
];
export const checkById = Object.fromEntries(checks.map((c) => [c.id, c])) as Record<CheckId, Check>;
export const kindName = { moving: 'How you move', balance: 'Balance', strength: 'Strength' } as const;
export const askOf = (c: Check, side?: Side) => c.ask.replace('@', side ?? '').replace('  ', ' ');

/* ---------------- who does which ---------------- */

type Who = Pick<Facts, 'areas' | 'profile'>;
/** Someone who can't get down to the floor or onto their knees does the side hold standing at a wall. */
export const standing = (f: Who) => avoids(f, 'floor') || avoids(f, 'kneel') || avoids(f, 'lie');
/** The moving person that shows a check. A sided check needs the side. */
export function figureOf(f: Who, id: CheckId, side: Side = 'left'): string {
  if (id === 'shoulders') return 'check-shoulders'; if (id === 'chair') return 'sit-to-stand'; if (id === 'pushup') return 'check-pushup';
  return id === 'side' ? `${standing(f) ? 'check-lean' : 'check-side'}-${side}` : `check-${id}-${side}`;
}
/** The check as this person does it: the side hold changes when the floor is hard for them. */
export const forPerson = (f: Who, id: CheckId): Check => (id === 'side' && standing(f) ? { ...checkById.side, need: 'A wall', easier: 'Stand closer to the wall.', steps: ['Stand with one side to a wall and your forearm on it.', 'Move your feet away from the wall until your body leans in one straight line.', 'Hold up to 20 seconds and keep breathing. Step in when you have had enough.'], cues: ['Stay long, from your ear to your ankle.', 'Keep breathing.'] } : checkById[id]);
/** Why a check is left out for this person, in a few words. Null when it is fine. */
export function leftOut(f: Who, id: CheckId, hurts: readonly Place[] = []): string | null {
  const c = checkById[id], limit = c.limits.find((x) => avoids(f, x)); if (limit) return `You told us ${limits[limit].said} is hard for you`;
  const spot = soreSpots(f).find((x) => x.feel !== 'sore' && c.uses.includes(x.place)); if (spot) return `It works ${yourPlace(spot)}`;
  const now = hurts.find((x) => c.uses.includes(x) || leans(figureOf(f, id), x) === 2); return now ? `It works ${yourPlace({ place: now })}` : null;
}
