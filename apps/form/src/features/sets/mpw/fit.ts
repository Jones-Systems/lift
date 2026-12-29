// Whether a membership fits how someone trains. It only advises paying when the free limits are really in the way.
import { FREE_QUESTIONS } from './data';

export type Use = { /** Coach questions in four weeks. */ questions: number; /** Weights changed by hand. */ byHand: number; /** Sets someone filmed, or would film. */ films: number };
/** Changing a weight about once a week is part of training. More than that is work the plan could do. */
const BY_HAND_OK = 4;

export function fitFor(use: Use): { member: boolean; title: string; why: string } {
  const reasons: string[] = [];
  if (use.questions >= FREE_QUESTIONS) reasons.push(use.questions === FREE_QUESTIONS ? 'you used every free question' : `you would run out of questions after ${FREE_QUESTIONS}`);
  if (use.byHand > BY_HAND_OK) reasons.push(`you set weights by hand ${use.byHand} times`);
  if (use.films > 0) reasons.push('you want to see your own sets');
  if (!reasons.length) return { member: false, title: 'Free is enough for you.', why: 'You stay inside everything free gives you. Paying would add little right now.' };
  const last = reasons.pop()!, said = reasons.length ? `${reasons.join(', ')} and ${last}` : last;
  return reasons.length === 0 && use.films === 0
    ? { member: true, title: 'It could fit you.', why: `One thing speaks for it: ${said}. Free also works.` }
    : { member: true, title: 'A membership fits you.', why: `${said.charAt(0).toUpperCase()}${said.slice(1)}.` };
}
