// The flow's longer words: the short explanations behind each question mark, the safety wording and its sources.
// Health statements and citations are the ones the current onboarding already carries; nothing new is claimed.
import type { GoalKey, Place, Experience, GearId } from './model';

export type InfoId = 'movement' | 'light' | 'hopes' | 'trail' | 'week' | 'gear' | 'gentle' | 'you' | 'keep' | 'urgent';

export const INFO: Readonly<Record<InfoId, { title: string; body: readonly string[]; bullets?: readonly string[]; sources?: true; foot?: string }>> = {
  movement: {
    title: 'Why movement matters',
    body: [
      'For many long-lasting back, hip and knee problems, guidelines recommend exercise.',
      'Strength around a sore spot can help you do more of what you want. Our aim is less pain getting in your way, built up at your pace.',
    ],
    sources: true, foot: 'General information, not medical advice.',
  },
  light: {
    title: 'Two ways to see it',
    body: ['Standard uses softer color. Easier to see has larger text, stronger contrast and a quieter picture.', 'Tap the sun at the top to switch, any time. Your phone’s own text size works with both.'],
  },
  hopes: { title: 'Why we ask', body: ['Your first pick decides what your workout starts with. The others shape the rest of it.', 'You can change these at any time.'] },
  trail: { title: 'Why we ask', body: ['It sets how many sets you start with, how light the first weights are, and which version of each movement you see first.', 'We start a little lighter than you may need, on purpose.'] },
  week: { title: 'How many days?', body: ['Two or three is a good start. We leave a day between them whenever the week allows it.', 'You can move days around later. Missing one is fine.'] },
  gear: { title: 'What it changes', body: ['We only plan movements you can do with what’s there. Choose “No equipment” and everything uses your own body weight.', 'Buy nothing for this. You can add things later.'] },
  gentle: {
    title: 'Why we ask',
    body: ['We use this to choose movements that go easy on those areas. It isn’t a diagnosis, and you can skip it.', 'It stays with your answers on this phone unless you choose to save your plan.'],
  },
  you: {
    title: 'What these change',
    body: ['Age sets how long you rest between sets and how long the warm-up is. Weight sets how light your first weights are, so we ask it only when your plan uses some.', 'We don’t ask your height, because nothing in your plan uses it.', 'Leave either one blank and we’ll use a middle setting.'],
  },
  keep: { title: 'What saving does', body: ['Saving makes an account. Your answers and your plan go with it, so they’re there on your next phone too.', 'Until then your answers stay on this phone. You can save later in Settings.'] },
  urgent: {
    title: 'Get help now',
    body: ['Stop exercising and call 911 or go to an emergency department if you have any one of these:'],
    bullets: [
      'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
      'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
      'New numbness around your groin or buttocks, or new bladder or bowel problems',
      'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
      'A limb that looks deformed, or is cold, pale or numb',
    ],
    foot: 'Form can’t assess symptoms. If you’re unsure, contact a clinician.',
  },
};

export const SOURCES = [
  { text: 'WHO guideline for non-surgical management of chronic primary low back pain in adults (2023)', url: 'https://iris.who.int/items/a7238f6b-e9f8-4d15-9ead-0f8769610e6d' },
  { text: 'NICE NG226: Osteoarthritis in over 16s (2022)', url: 'https://www.nice.org.uk/guidance/ng226/chapter/recommendations' },
  { text: 'Hayden et al., Cochrane 2021: Exercise therapy for chronic low back pain', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8477273' },
] as const;

/** Experience, in plain words. */
export const TRAIL_DETAIL: Readonly<Record<Experience, string>> = {
  new: 'Little or none so far', returning: 'Comfortable with a few movements', regular: 'Ready for a bit more',
};

/** What each answer does to the plan, said as it is chosen. */
export const HOPE_REPLY: Readonly<Record<GoalKey, string>> = {
  'less-pain': 'We’ll begin with easier versions.',
  stronger: 'Leg work will come early in your plan.',
  'keep-up-family': 'We’ll plan for getting down and back up.',
  independent: 'Leg strength will come early in your plan.',
  'build-muscle': 'Pushing work will come early in your plan.',
};
export const TRAIL_REPLY: Readonly<Record<Experience, string>> = {
  new: 'We’ll start with the basics, two sets of each.',
  returning: 'We’ll start lighter than you may remember.',
  regular: 'We’ll plan three sets of most movements.',
};
export const PLACE_REPLY: Readonly<Record<Place, string>> = {
  home: 'We’ll plan for the space you have at home.', outside: 'We’ll plan for open ground.', gym: 'We’ll plan around the equipment you like.',
};
export const GEAR_REPLY: Readonly<Record<GearId, string>> = {
  chair: 'A sturdy chair, for sitting, standing and support.', bench: 'A bench, for step-ups and support.', bands: 'Bands, for pulling work.', dumbbells: 'Dumbbells. The first weights will be light.',
  kettlebell: 'A kettlebell. The first weight will be light.', barbell: 'A barbell, for squats and hip hinges.', machines: 'A cable machine, for rows.',
};
