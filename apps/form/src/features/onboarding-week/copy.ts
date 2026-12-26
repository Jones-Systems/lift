// Short explanations behind the question-marks. Statements about health keep the wording and the sources already
// used by the first onboarding (features/onboarding/OnboardingFlow.tsx); everything else says how this plan works.
import type { StepId } from './model';

export type Source = Readonly<{ text: string; url: string }>;
export type Note = Readonly<{ ask: string; title: string; body: readonly string[]; sources?: readonly Source[]; qualifier?: string }>;

export const NOTES = {
  movement: {
    ask: 'Why movement matters', title: 'Why movement matters',
    body: [
      'For many long-lasting back, hip and knee problems, guidelines recommend exercise. Strength around a sore spot can help you do more of what you want.',
      'About 1 in 4 U.S. adults have pain on most days, so if that’s you, you’re in good company. Our aim is less pain getting in your way, built up at your pace.',
    ],
    sources: [
      { text: 'CDC, National Health Interview Survey 2023: 24.3% of adults had pain most days or every day', url: 'https://www.cdc.gov/nchs/products/databriefs/db518.htm' },
      { text: 'WHO guideline for chronic primary low back pain in adults (2023)', url: 'https://iris.who.int/items/a7238f6b-e9f8-4d15-9ead-0f8769610e6d' },
      { text: 'NICE NG226: Osteoarthritis in over 16s (2022)', url: 'https://www.nice.org.uk/guidance/ng226/chapter/recommendations' },
    ],
    qualifier: 'General information, not medical advice.',
  },
  goals: {
    ask: 'What this changes', title: 'What your pick changes',
    body: ['The first one you pick leads. It decides which movements come early in each session, while you’re fresh.', 'The others add to it. You can change your mind at any time.'],
  },
  week: {
    ask: 'Why rest days count', title: 'Rest is part of the plan',
    body: ['Two or three sessions a week is a strong start. The days in between leave room to recover, so they’re part of your week too.', 'You can turn any quiet day into an easy walk. It never counts against you if you skip it.'],
  },
  start: {
    ask: 'What this changes', title: 'Where you start',
    body: ['This sets how many sets you do, and how light the first one is. A set is one short round of a movement.', 'Every plan starts lighter than you might think. You can add more after your first session.'],
  },
  place: {
    ask: 'What this changes', title: 'Use what you have',
    body: ['We only choose movements you can do with what’s here. No weights is fine: your own body is plenty to begin with.', 'A bag of shopping or two water bottles can stand in for light dumbbells.'],
  },
  gentle: {
    ask: 'Why we ask', title: 'Why we ask',
    body: ['Only to choose kinder versions of movements. This isn’t a diagnosis, and you can skip it.', 'Your answer stays on this phone unless you choose to save your week.'],
  },
  you: {
    ask: 'Why we ask', title: 'What your age is used for',
    body: ['Two things: how long your warm-up suggestion is, and how long you rest between sets. You can change the warm-up yourself, with or without telling us.', 'We don’t ask for your height or weight, because this plan doesn’t use them.'],
  },
  look: {
    ask: 'What this changes', title: 'Easier to see',
    body: ['Larger words, stronger contrast, bolder shapes and a plain background. Everything else stays the same.', 'Switch at any time with the Aa button at the top.'],
  },
  plan: {
    ask: 'How to change it', title: 'It’s still yours to move',
    body: ['Slide a session sideways to another day. Pull it up for longer, or down for shorter. The Move button does the same.', 'Tap a movement to see how it goes, or to swap it. The marks on the hills are what’s inside:'],
  },
} as const satisfies Record<string, Note>;
export type NoteId = keyof typeof NOTES;

export const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

/** Names a reviewer's frame shows for each step. */
export const SCREEN_NAMES: Record<StepId, string> = {
  welcome: 'Welcome', goals: 'What you want', week: 'Your days', start: 'Where you start', place: 'Place and equipment', gentle: 'Go easy on',
  'gentle-check': 'Go easy on: a check', 'gentle-pause': 'Go easy on: get it checked', you: 'About you', look: 'How it looks', plan: 'Your week',
  first: 'Try one movement', nudge: 'Reminders', save: 'Keep your week', done: 'Ready',
};
