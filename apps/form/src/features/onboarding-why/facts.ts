// The book of why: every explanation the flow can show, and where it comes from.
//
// Three honest kinds, always labelled on screen:
//  - 'works'    plain mechanics a person can check with their own hands or stairs. No health claim.
//  - 'plans'    how Form builds the plan. A product decision, not advice.
//  - 'guidance' a health statement. It must carry a source that is already in this repository, and keep that
//               source's limits. SOURCES records where in the repository each one is held.
export type SourceId = 'cdcAdults' | 'cdcConditions' | 'cdcPain' | 'who' | 'nice' | 'cochrane' | 'hayden' | 'nhlbi' | 'niddk' | 'falls';

export const SOURCES: Readonly<Record<SourceId, { label: string; url: string; heldIn: string }>> = {
  cdcAdults: { label: 'CDC, Adult Activity: An Overview', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html', heldIn: 'apps/form-website/content/editorial-sites.json' },
  cdcConditions: { label: 'CDC, Chronic Conditions & Disabilities Activity', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/chronic-health-conditions-and-disabilities.html', heldIn: 'apps/form-website/content/editorial-sites.json' },
  cdcPain: { label: 'CDC NCHS Data Brief 518: Chronic Pain in U.S. Adults, 2023', url: 'https://www.cdc.gov/nchs/products/databriefs/db518.htm', heldIn: 'apps/form/src/features/onboarding/OnboardingFlow.tsx' },
  who: { label: 'WHO guideline, chronic primary low back pain in adults (2023)', url: 'https://iris.who.int/items/a7238f6b-e9f8-4d15-9ead-0f8769610e6d', heldIn: 'apps/form/src/features/onboarding/OnboardingFlow.tsx' },
  nice: { label: 'NICE NG226: Osteoarthritis in over 16s (2022)', url: 'https://www.nice.org.uk/guidance/ng226/chapter/recommendations', heldIn: 'apps/form/src/features/onboarding/OnboardingFlow.tsx' },
  cochrane: { label: 'Hayden et al., Cochrane 2021: Exercise therapy for chronic low back pain', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8477273', heldIn: 'apps/form/src/features/onboarding/OnboardingFlow.tsx' },
  hayden: { label: 'Hayden et al., Annals of Internal Medicine 2005', url: 'https://pubmed.ncbi.nlm.nih.gov/15867410/', heldIn: 'apps/form/src/features/onboarding/OnboardingFlow.tsx' },
  nhlbi: { label: 'NHLBI, NIH: Healthy Sleep Habits', url: 'https://www.nhlbi.nih.gov/health/sleep-deprivation/healthy-sleep-habits', heldIn: 'apps/form-website/content/editorial-sites.json' },
  niddk: { label: 'NIDDK, NIH: Changing Your Habits for Better Health', url: 'https://www.niddk.nih.gov/health-information/diet-nutrition/changing-habits-better-health', heldIn: 'apps/form-website/content/editorial-sites.json' },
  falls: { label: 'NHS: Falls', url: 'https://www.nhs.uk/conditions/falls/', heldIn: 'services/api/src/planning/adaptive/conversation.ts' },
};

export type WhyKind = 'works' | 'plans' | 'guidance';
export const KIND_LABEL: Readonly<Record<WhyKind, string>> = { works: 'How it works', plans: 'How form plans', guidance: 'What the guidance says' };

export type WhyCard = Readonly<{
  id: string;
  kind: WhyKind;
  title: string;
  body: string;
  sources?: readonly SourceId[];
  /** Where the scene's mechanism moves while this card is open (0 to 1), so the picture answers the words. */
  pose?: number;
}>;

export type Topic = Readonly<{ caption: string; ask: string; cards: readonly WhyCard[] }>;
export type TopicId =
  | 'welcome' | 'goal' | 'stairs' | 'bags' | 'chair' | 'steady' | 'people' | 'stronger'
  | 'experience' | 'you' | 'gear' | 'week' | 'time' | 'careful' | 'look' | 'plan' | 'save' | 'first';

const TWO_DAYS: WhyCard = {
  id: 'two-days', kind: 'guidance', title: 'Two strength days is the general target',
  body: 'For adults in general, the CDC describes 150 minutes of moderate activity a week, plus muscle-strengthening on at least two days. It isn’t where you have to begin.',
  sources: ['cdcAdults'],
};

export const TOPICS: Readonly<Record<TopicId, Topic>> = {
  welcome: {
    caption: 'Strong is for everyday things.', ask: 'How this works',
    cards: [
      { id: 'book', kind: 'plans', title: 'One question, one reason', body: 'Each page asks one thing and shows why it matters. Pull the tab to move the picture. Tap a question mark for more, or just answer and carry on.', pose: 1 },
      { id: 'labels', kind: 'plans', title: 'You’ll always know who’s talking', body: '“How it works” is something you can check yourself. “How form plans” is our choice. “What the guidance says” always names its source.' },
    ],
  },
  goal: {
    caption: 'Tap one and see how it works.', ask: 'Why we ask',
    cards: [{ id: 'goal-why', kind: 'plans', title: 'Your reasons pick the movements', body: 'Stairs bring in step-ups. Shopping brings in carries. Whatever you choose goes to the front of your first plan, and you can change it any time.' }],
  },
  stairs: {
    caption: 'On every stair, one leg lifts all of you.', ask: 'Why stairs?',
    cards: [
      { id: 'one-leg', kind: 'works', title: 'A stair is a one-leg lift', body: 'Each step has a moment when one leg does the whole job while the other moves up. Pull the tab and watch the shoes take turns.', pose: 1 },
      { id: 'same-push', kind: 'plans', title: 'We practise the same push', body: 'Sit to stand and step-ups use that push too, slowly, with something to hold. In your plan stairs are a movement, never a test.', pose: 0.5 },
      TWO_DAYS,
    ],
  },
  bags: {
    caption: 'One heavy bag tips you. Two light ones sit level.', ask: 'Why carrying?',
    cards: [
      { id: 'one-side', kind: 'works', title: 'A load on one side pulls that way', body: 'Your middle has to work to keep you upright. Share the shopping between two hands and the pull evens out. Pull the tab to share it.', pose: 1 },
      { id: 'carry', kind: 'plans', title: 'Carrying is an exercise', body: 'Pick up, stand tall, walk, set down gently. We start from what you already carry comfortably and add a little at a time.', pose: 0 },
      TWO_DAYS,
    ],
  },
  chair: {
    caption: 'Every time you stand up, that’s one squat.', ask: 'Why chairs?',
    cards: [
      { id: 'already', kind: 'works', title: 'You already do this one', body: 'Chair, sofa, car, bed. The seat changes but the movement doesn’t: lean forward, push the floor away, stand.', pose: 1 },
      { id: 'higher', kind: 'works', title: 'A higher seat is a shorter climb', body: 'A cushion makes it easier; a low sofa makes it harder. That’s how we adjust it without any weights.', pose: 0.4 },
      TWO_DAYS,
    ],
  },
  steady: {
    caption: 'A wide base is a steady base.', ask: 'Why balance?',
    cards: [
      { id: 'one-foot', kind: 'works', title: 'Walking is one foot, then the other', body: 'For a moment in every step you’re standing on one foot. Balance practice is that same moment, made a little longer.', pose: 0 },
      { id: 'counter', kind: 'plans', title: 'We practise beside something solid', body: 'A kitchen counter is perfect. Whole hand first, then fingertips. Holding on counts.', pose: 1 },
      { id: 'fall', kind: 'guidance', title: 'If you’ve had a fall', body: 'If you’ve fallen and feel unsteady, talk to a healthcare professional before you train. You can ask for a falls and balance assessment.', sources: ['falls'] },
    ],
  },
  people: {
    caption: 'Good days out are part walk, part lift.', ask: 'Why both?',
    cards: [
      { ...TWO_DAYS, id: 'two-halves', title: 'The guidance has two halves', pose: 1 },
      { id: 'leave-some', kind: 'plans', title: 'Room for the rest of life', body: 'Strength days get a gap between them when your week allows it, so you have energy left for the people and places you train for.', pose: 0.5 },
    ],
  },
  stronger: {
    caption: 'Strong shows up in small turns.', ask: 'Why strength?',
    cards: [
      { id: 'jar', kind: 'works', title: 'A stuck jar is a strength test', body: 'You hold, you twist, and you don’t let go too early. Rows and carries practise the holding part. Pull the tab to open it.', pose: 1 },
      { id: 'little', kind: 'plans', title: 'We add the smallest step', body: 'When a set feels comfortable we suggest one more rep, or the next small weight. You always decide.', pose: 0.4 },
      TWO_DAYS,
    ],
  },
  experience: {
    caption: 'Start light. Add one thin book at a time.', ask: 'Why start light?',
    cards: [
      { id: 'lighter', kind: 'plans', title: 'Lighter than you could, on purpose', body: 'The first few workouts are for learning each movement. Extra weight can wait; a good habit is easier to add to.', pose: 1 },
      { id: 'no-rush', kind: 'guidance', title: 'You don’t have to start at the target', body: 'The CDC’s 150 minutes and two strength days are general guidance for adults. They aren’t a rule about your first week.', sources: ['cdcAdults'], pose: 0.3 },
      { id: 'made-for-you', kind: 'guidance', title: 'Plans designed for one person', body: 'A systematic review of trials in long-lasting back pain found that exercise programs designed for each person eased pain a little more than home exercises done alone. Clinicians ran those programs. form isn’t a clinical service.', sources: ['hayden'] },
    ],
  },
  you: {
    caption: 'Your arms can’t read labels. Weight is weight.', ask: 'Why we ask this',
    cards: [
      { id: 'kettle', kind: 'works', title: 'A kettle is a kind of dumbbell', body: 'A litre and a half of water weighs a kilo and a half, before you count the kettle. If you lift one easily, you already know a starting weight.', pose: 1 },
      { id: 'first-weight', kind: 'plans', title: 'It sets your very first weight', body: 'Nothing else. It’s a starting guess you can change with one tap, and every set after that follows what you actually do.', pose: 0.5 },
    ],
  },
  gear: {
    caption: 'You may already own a gym.', ask: 'What counts?',
    cards: [
      { id: 'flaps', kind: 'works', title: 'Look again at the kitchen', body: 'A counter is a push-up. A sturdy chair is a squat. The bottom stair is a step-up. Lift the flaps to see.', pose: 1 },
      { id: 'only-yours', kind: 'plans', title: 'We only plan with what you have', body: 'Choose “Just my body” and every movement has a version without weights. Buy nothing to begin.', pose: 0.5 },
    ],
  },
  week: {
    caption: 'Rest has a place in the week too.', ask: 'Why rest days?',
    cards: [
      { id: 'sleep', kind: 'guidance', title: 'Make room for sleep first', body: 'The NHLBI’s sleep guidance is to make time for sleep and keep to regular routines. So we fit strength around your nights, not on top of them.', sources: ['nhlbi'], pose: 1 },
      { id: 'gap', kind: 'plans', title: 'A gap between strength days', body: 'We leave a day between when your week allows it. If two land together, the second one is lighter.', pose: 0 },
      TWO_DAYS,
    ],
  },
  time: {
    caption: 'Big things first. Even a small bag holds them.', ask: 'Is short enough?',
    cards: [
      { id: 'pack', kind: 'plans', title: 'We pack the big movements first', body: 'Standing up, picking up, pushing and pulling go in before anything else. Less time means fewer extras, not a worse workout.', pose: 1 },
      { id: 'busy', kind: 'guidance', title: 'Plan for the busy week too', body: 'The NIDDK’s habit guidance suggests thinking ahead about what might get in the way, and coming back to your plan. You can pick a shorter workout on those days.', sources: ['niddk'], pose: 0.3 },
    ],
  },
  careful: {
    caption: 'Same box, held close: much easier.', ask: 'Why we ask this',
    cards: [
      { id: 'why-ask', kind: 'plans', title: 'So we can change the movement', body: 'Your answer swaps or softens the movements that use that area. This isn’t a diagnosis, and you can skip it. Only you and your coach see it.', pose: 0 },
      { id: 'close', kind: 'works', title: 'Close is light, far is heavy', body: 'Hold a box at arm’s length, then hug it. The box hasn’t changed; the distance has. Often we change the distance instead of leaving a movement out.', pose: 1 },
      { id: 'common', kind: 'guidance', title: 'Many adults live with pain', body: 'In a 2023 national health survey, about 1 in 4 U.S. adults had pain on most days or every day. For many long-lasting back, hip and knee problems, clinical guidelines recommend exercise.', sources: ['cdcPain', 'who', 'nice', 'cochrane'] },
      { id: 'ask-first', kind: 'guidance', title: 'If you live with a condition', body: 'The CDC suggests talking with a healthcare professional or activity specialist about the types and amounts of activity that suit you.', sources: ['cdcConditions'] },
    ],
  },
  look: {
    caption: 'Twice as far away looks half as big.', ask: 'Why this matters',
    cards: [
      { id: 'far', kind: 'works', title: 'Your phone won’t be in your hand', body: 'Mid-workout it’s on the floor or across the room. Letters that look fine up close shrink with every step back. Pull the tab to try.', pose: 1 },
      { id: 'anytime', kind: 'plans', title: 'Change it whenever you like', body: 'The Aa button at the top switches the look on any page. Your phone’s own text size works as well.', pose: 0 },
    ],
  },
  plan: {
    caption: 'Your answers, folded into a plan.', ask: 'Why this plan?',
    cards: [
      { id: 'from-you', kind: 'plans', title: 'Every line comes from an answer', body: 'What you chose decides which movements come first. What you have decides how you do them. What needs care decides what we change. Tap any row to see its reason.' },
      TWO_DAYS,
    ],
  },
  save: {
    caption: 'Keep your place.', ask: 'What gets saved?',
    cards: [{ id: 'saved', kind: 'plans', title: 'Your answers and your plan', body: 'Until you save, everything stays on this phone. An account lets your plan and history follow you to another one.' }],
  },
  first: {
    caption: 'Nothing has started. Take your time.', ask: 'What happens next?',
    cards: [{ id: 'gentle', kind: 'plans', title: 'You press start, always', body: 'Opening a workout only opens it. You’ll see what’s in it first, and it begins when you say so.' }],
  },
};
