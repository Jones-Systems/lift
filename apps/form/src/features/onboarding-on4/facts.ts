// Every health statement ON4 makes, with its source beside it. Modest on purpose; none of them is a Form result.
import type { Goal } from './model';
import type { Still } from './plan';
export type Fact = Readonly<{ text: string; source: string; url: string }>;
const doi = (id: string) => `https://doi.org/${id}`;
const WHO = { source: 'World Health Organization guideline, 2020', url: doi('10.1136/bjsports-2020-102955') };
export const FACTS = {
  chair: { text: 'Across 121 trials with older adults, strength training helped with everyday things such as getting up from a chair and climbing stairs.', source: 'Cochrane review, 2009', url: doi('10.1002/14651858.CD002759.pub2') },
  fifty: { text: 'In pooled studies, adults of 50 and over got about a quarter to a third stronger. Most trained with a coach.', source: 'Peterson and others, 2010', url: doi('10.1016/j.arr.2010.03.004') },
  overview: { text: 'Across 137 reviews, strength training improved strength, power, balance and walking speed in healthy adults.', source: 'Currier and others, 2026', url: doi('10.1249/MSS.0000000000003897') },
  steady: { text: 'For adults of 65 and over, balance and strength work on three or more days a week is advised to help prevent falls.', ...WHO },
  joints: { text: 'Major guidelines name exercise as a first-line treatment for knee and hip arthritis.', source: 'NICE guideline NG226, 2022', url: 'https://www.nice.org.uk/guidance/ng226' },
  bones: { text: 'Staying active, strength work included, helps slow the loss of bone health as we age.', ...WHO },
  pause: { text: 'After ten weeks off, people in one trial regained their strength quickly. They were around 32; longer breaks can take longer.', source: 'Halonen and others, 2024', url: doi('10.1111/sms.14739') },
  twoDays: { text: 'Strength work on two or more days a week is the advice for all adults.', ...WHO },
  pushUp: { text: 'A floor push-up moves about 64% of your body weight. Hands on a raised surface make it much less.', source: 'Ebben and others, 2011', url: 'https://pubmed.ncbi.nlm.nih.gov/21873902/' },
} as const satisfies Record<string, Fact>;
/** What each goal opens: why strength helps, and a movement from the plan that trains exactly that. */
export const GOAL_FACTS: Record<Goal, { fact: Fact; still: Still; doing: string }> = {
  everyday: { fact: FACTS.chair, still: 'sit-to-stand', doing: 'Sit-to-stands train getting up from a chair.' },
  stronger: { fact: FACTS.fifty, still: 'dumbbell-row', doing: 'Rows and squats get a little harder as you get stronger.' },
  active: { fact: FACTS.overview, still: 'step-up', doing: 'Step-ups train hills, trails and stairs.' },
  balance: { fact: FACTS.steady, still: 'one-leg', doing: 'Standing on one leg, with something solid to hold, trains steadiness.' },
  joints: { fact: FACTS.joints, still: 'hip-hinge', doing: 'Slow, controlled movements strengthen what supports your joints.' },
  bones: { fact: FACTS.bones, still: 'dumbbell-squat', doing: 'Squats put useful load through your hips and legs.' },
  comeback: { fact: FACTS.pause, still: 'counter-push-up', doing: 'You start easier than you remember, and build from there.' },
};
