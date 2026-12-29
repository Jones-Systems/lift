// The ten takes in order. The first state of each is where someone meets the feature. No imports from the screens, so the
// test and the gallery page read one list.
import type { LookId } from './tokens';

export type Version = Readonly<{ n: number; look: LookId; title: string; idea: string; states: readonly string[] }>;
export const versions: readonly Version[] = [
  { n: 1, look: 'standard', title: '1. Standard: say what bothers you', idea: 'No setup: during a set you tap “too fast” or “too much” and the same cue is read again the new way.', states: ['set', 'rest', 'out', 'silent', 'later'] },
  { n: 2, look: 'standard', title: '2. Standard: a player for your cues', idea: 'Your cues are a queue in a small player on every page, with speed, quiet and repeats where a podcast player has them.', states: ['today', 'player', 'set', 'rest', 'out', 'silent', 'later'] },
  { n: 3, look: 'standard', title: '3. Standard: tap your own pace', idea: 'Tap at the bottom of three reps and the cues land on your reps, one going down and one coming up.', states: ['find', 'tap', 'uneven', 'placed', 'set', 'out', 'silent', 'later'] },
  { n: 4, look: 'standard', title: '4. Standard: silent until you ask', idea: 'The top of the screen is one large button that reads the next cue, and nothing is read without it.', states: ['find', 'off', 'set', 'rest', 'out', 'silent', 'later'] },
  { n: 5, look: 'refined', title: '5. Refined: a little or a lot', idea: 'Three named ways, from a word at the start to all the way through, and one question after each set.', states: ['find', 'choose', 'set', 'rest', 'out', 'silent', 'later'] },
  { n: 6, look: 'refined', title: '6. Refined: one sentence', idea: 'How cues are read is one sentence, and each underlined part changes where it stands.', states: ['find', 'sentence', 'exception', 'set', 'rest', 'out', 'silent', 'later'] },
  { n: 7, look: 'refined', title: '7. Refined: before, during, last two', idea: 'It reads a line and waits while you get into place, keeps quiet while you lift, and speaks up on your last two reps.', states: ['find', 'plan', 'set', 'rest', 'out', 'silent', 'later'] },
  { n: 8, look: 'clinical', title: '8. Clinical: says less as you learn', idea: 'Skip a cue twice and it goes quiet, ask again and it comes first, add weight and it returns.', states: ['find', 'set', 'rest', 'empty', 'out', 'silent', 'later'] },
  { n: 9, look: 'clinical', title: '9. Clinical: tune the set you just did', idea: 'While you rest, three sliders move the cues along a strip of your last set.', states: ['find', 'set', 'rest', 'over', 'out', 'silent', 'later'] },
  { n: 10, look: 'clinical', title: '10. Clinical: rep by rep', idea: 'A pad for every rep: choose which ones have a cue, and leave the others quiet or counted.', states: ['find', 'pads', 'set', 'rest', 'out', 'silent', 'later'] },
];
