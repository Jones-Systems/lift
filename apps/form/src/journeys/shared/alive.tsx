import type { CSSAnimationProperties } from 'react-native-reanimated';
import { ease } from './alive.tokens';

type Rule = CSSAnimationProperties['animationName'];
type Options = { ease?: CSSAnimationProperties['animationTimingFunction']; quiet?: boolean };
/** Style for one keyframe animation. Every animation ends on the element's own resting style. */
export function play(rule: object, duration: number, { ease: curve = ease.harbor, quiet }: Options = {}) {
  if (quiet) return undefined;
  return { animationName: rule as Rule, animationDuration: duration, animationTimingFunction: curve, animationFillMode: 'both' } as const;
}
