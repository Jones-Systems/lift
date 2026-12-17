import type { Setup } from '../port';

/** The short first-visit line always has a matching explanation and source. */
export function reasonFor({ minutes, aim }: Pick<Setup, 'minutes' | 'aim'>) {
  if (minutes === 5 || aim === 'consistency') return {
    title: 'Small blocks add up',
    line: 'You can spread strength work across the week. Every set you save goes into the same record.',
    article: 2,
  };
  if (aim === 'movement') return {
    title: 'Make everyday moves feel familiar',
    line: 'A squat starts with a familiar motion, sitting down. Practise at your pace with one cue at a time.',
    article: 4,
  };
  if (aim === 'muscle') return {
    title: 'Muscle can grow later in life',
    line: 'Even people in their eighties have built muscle through strength training. Start where you are.',
    article: 0,
  };
  return {
    title: 'Strength can grow with you',
    line: 'You can build strength well into older adulthood. Start with a few moves you’ll get to know.',
    article: 0,
  };
}
