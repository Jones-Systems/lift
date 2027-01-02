// Anything that hurts always comes with a way to get help, in the middle of a workout too, where shared Coach first asks how bad it is.
import { HURTS, type Answer } from '../../whole/areas/people/coachTalk';

const FINE = /\b(no|not|nothing|doesn.?t|isn.?t|never) (any )?(hurts?|hurting|pain|sore)/i;
export function withHelp<T extends Pick<Answer, 'links' | 'change' | 'asks'>>(said: string, a: T): T {
  if (!(HURTS.test(said) || /\bsharp\b/i.test(said)) || FINE.test(said) || a.change || a.asks || a.links?.some((x) => x.stop)) return a;
  return { ...a, links: [...(a.links ?? []), { label: 'When to get help', to: ['get-help'], stop: true }] };
}
