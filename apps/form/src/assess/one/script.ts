// A check as one take: every line the person leads with, how long it stays, and what they do meanwhile.
// The lines are the steps from `checks.ts`, cut down to what can be read from across a room. The times are a draft; nobody has been timed.
import { clipFor } from '../../movements/figure/clips';
import type { Facts } from '../../whole/core/types';
import { checkById, figureOf, standing, type Check, type CheckId, type Side } from '../checks';

export type Part = 'ready' | 'left' | 'change' | 'right' | 'go';
/** `starts` waits at the beginning of the movement, `plays` does it over and over, `holds` stays where it counts. */
export type Mode = 'starts' | 'plays' | 'holds';
export type Beat = {
  part: Part; say: string; more?: string; secs: number; mode: Mode; side?: Side;
  /** Very large digits instead of the line: seconds up, seconds left, or the person's own reps. */ count?: 'in' | 'up' | 'down' | 'reps';
  /** One big button that ends it. */ end?: string;
};
export const partName = (part: Part): string => (part === 'ready' ? 'Get ready' : part === 'change' ? 'Change sides' : part === 'go' ? 'Now you' : `${part === 'left' ? 'Left' : 'Right'} side`);
const loops = (figure: string, n: number) => (clipFor(figure).durationMs * n) / 1000;
const SIDES = ['left', 'right'] as const, otherOf = (side: Side): Side => (side === 'left' ? 'right' : 'left'), cap = (w: string) => w[0].toUpperCase() + w.slice(1);
const count = (part: Part, say: string, side?: Side): Beat => ({ part, side, say, secs: 3, mode: 'starts', count: 'in' });

type Who = Pick<Facts, 'areas' | 'profile'>;
/** Who leads: the easier way is shown by someone doing just that. */
export const leadOf = (f: Who, id: CheckId, side: Side, easy?: boolean) => (easy && id === 'side' ? `check-lean-${side}` : easy && id === 'pushup' ? 'wall-push-up' : figureOf(f, id, side));
/** Done the easier way, these say nothing about the check itself, so nothing is asked and the plan starts easy. */
export const noAnswer = (id: CheckId, easy: boolean) => easy && (id === 'balance' || id === 'pushup' || id === 'side');
export function takeFor(f: Who, id: CheckId, easy?: boolean): Beat[] {
  const fig = (side: Side = 'left') => leadOf(f, id, side, easy), lean = id === 'side' && (!!easy || standing(f));
  switch (id) {
    case 'shoulders': return [
      { part: 'ready', say: 'Back to the wall', more: 'Heels a small step in front of it.', secs: 8, mode: 'starts' },
      { part: 'go', say: 'Raise both arms', more: 'Thumbs lead. Breathe out as they go up.', secs: loops(fig(), 2), mode: 'plays' },
      ...SIDES.map((side): Beat => ({ part: side, side, say: `${side === 'left' ? 'See' : 'Now'} your ${side} thumb`, more: 'How close is it to the wall?', secs: 6, mode: 'holds' })),
    ];
    case 'hips': return [
      { part: 'ready', say: 'Stand beside a counter', more: 'One hand on it. Stand tall.', secs: 8, mode: 'starts' },
      ...SIDES.flatMap((side): Beat[] => [
        ...(side === 'right' ? [{ part: 'change', side, say: 'Turn around', more: 'Your other hand on the counter.', secs: 7, mode: 'starts' } as const] : []),
        { part: side, side, say: `${cap(side)} knee up`, more: 'As high as is comfortable.', secs: loops(fig(side), 2), mode: 'plays' },
        { part: side, side, say: 'See where it stops', more: 'Above your hip, level, or below?', secs: 5, mode: 'holds' },
      ]),
    ];
    case 'ankles': return [
      { part: 'ready', say: 'Face the wall', more: 'Left foot forward, hands on the wall.', secs: 9, mode: 'starts' },
      ...SIDES.flatMap((side): Beat[] => [
        ...(side === 'right' ? [{ part: 'change', side, say: 'Swap feet', more: 'Right foot forward.', secs: 7, mode: 'starts' } as const] : []),
        { part: side, side, say: 'Knee to the wall', more: 'Keep your heel down.', secs: loops(fig(side), 2), mode: 'plays' },
        { part: side, side, say: 'Foot back a little', more: 'Stop at the last place your knee still touches.', secs: loops(fig(side), 2), mode: 'plays' },
        { part: side, side, say: 'See the gap', more: `From your ${side} toes to the wall.`, secs: 6, mode: 'holds' },
      ]),
    ];
    case 'balance': return [
      { part: 'ready', say: 'Stand beside a counter', more: easy ? 'Two fingers on it. Look at one spot.' : 'One hand just above it. Look at one spot.', secs: 9, mode: 'starts' },
      ...SIDES.flatMap((side): Beat[] => [
        ...(side === 'right' ? [{ part: 'change', side, say: 'Foot down. Turn around.', more: 'Your right leg is next.', secs: 9, mode: 'starts' } as const] : []),
        count(side, `Lift your ${otherOf(side)} foot in`, side),
        { part: side, side, say: `On your ${side} leg`, secs: checkById.balance.count!.max, mode: 'holds', count: 'up', end: 'Foot down' },
      ]),
    ];
    case 'chair': return [
      { part: 'ready', say: 'Sit near the front', more: 'A sturdy chair that can’t slide. Feet flat.', secs: 9, mode: 'starts' },
      { part: 'go', say: 'Five slow ones', more: 'Use your hands if you’d like.', secs: loops(fig(), 5), mode: 'plays' },
      { part: 'ready', say: 'Sit a moment', more: 'Next, your own steady pace for up to 30 seconds. Count your stands.', secs: 9, mode: 'starts' },
      count('go', 'Begin in'),
      { part: 'go', say: 'Count your stands', secs: 30, mode: 'plays', count: 'down', end: 'I’m done' },
    ];
    case 'pushup': return [
      { part: 'ready', say: easy ? 'Hands on a wall' : 'Hands on a counter', more: `${easy ? '' : 'One that can’t move. '}A little wider than your shoulders.`, secs: 9, mode: 'starts' },
      { part: 'ready', say: 'Step back', more: 'Your body in one straight line.', secs: 7, mode: 'starts' },
      count('go', 'Begin in'),
      { part: 'go', say: 'Up to ten. Stop any time.', secs: loops(fig(), checkById.pushup.count!.max), mode: 'plays', count: 'reps', end: 'I’m done' },
    ];
    case 'side': return [
      lean ? { part: 'ready', say: 'Left side to the wall', more: 'Forearm on it. Feet out until you lean in one line.', secs: 11, mode: 'starts' } : { part: 'ready', say: 'Lie on your left side', more: 'Elbow under your shoulder, knees bent.', secs: 12, mode: 'starts' },
      ...SIDES.flatMap((side): Beat[] => [
        ...(side === 'right' ? [{ part: 'change', side, say: lean ? 'Step in. Turn around.' : 'Come down. Roll over.', more: 'Your right side is next.', secs: 12, mode: 'starts' } as const] : []),
        count(side, lean ? 'Lean in' : 'Lift your hips in', side),
        { part: side, side, say: 'Keep breathing', secs: checkById.side.count!.max, mode: 'holds', count: 'up', end: lean ? 'I stepped in' : 'I came down' },
      ]),
    ];
  }
}
/** What is asked after a take, one tap each. */
export type Ask = 'left' | 'right' | 'count' | 'hands' | 'effort';
export const asksFor = (c: Check): Ask[] => (c.sided ? ['left', 'right'] : ['count', ...(c.hands ? ['hands' as const] : []), ...(c.effort ? ['effort' as const] : [])]);
/** Where a part of the take begins, for an address. */
export const beatAt = (take: readonly Beat[], step?: string, side?: string): number => {
  const i = step === 'hold' ? take.findIndex((b) => !!b.end && (!side || !b.side || b.side === side)) : step === 'count' ? take.findIndex((b) => b.count === 'in' && (!side || !b.side || b.side === side)) : take.findIndex((b) => b.part === step && (!side || !b.side || b.side === side)); return i;
};
