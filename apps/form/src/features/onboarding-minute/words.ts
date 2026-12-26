// The short explanations behind each question mark, and the safety wording carried over from the current flow.
import type { Field } from './model';
import type { Explain } from './ui';

export const WHY: Record<Field | 'check', Explain> = {
  goal: { title: 'Why we start here', body: ['What you want decides which moves come first, while you’re fresh.', 'It also fills in our guesses for the next questions, so there’s less to tap.'] },
  experience: { title: 'Why your experience matters', body: ['If this is new, we ask for 8 repetitions, show you each move first, and mostly leave the weights for later.', 'On and off: 10, with a light weight. Most weeks: 12, usually with weights where you have them.'] },
  minutes: { title: 'How we use your time', body: ['We allow three easy minutes to warm up, then about two minutes for each set, with its rest.', 'Ten minutes counts. Pick what you’d still do on a busy day.'] },
  days: { title: 'How many days?', body: ['We leave a day off between workouts wherever the week allows, so there’s room to rest.', 'Our guess is only a starting point. Fewer days you keep beats more days you skip.'] },
  place: { title: 'Why we ask where', body: ['It tells us what’s likely to be around you, like a counter to lean on or a bench.', 'We don’t use your location.'] },
  kit: { title: 'Only what you own', body: ['We only choose moves you can do with what’s ticked here. A sturdy chair goes a long way.', 'Nothing to hand? That’s a real workout too.'] },
  ease: { title: 'Why we ask about sore spots', body: ['So we can pick kinder versions, like sitting instead of standing, or a wall instead of the floor.', 'You can skip this. It isn’t a diagnosis, and it’s only used to choose your moves.'] },
  check: { title: 'Why this second question', body: ['New, severe or worsening pain should be checked by a clinician before you train it.', 'If that’s you, we leave out the moves that load it until you’ve been seen.'] },
};

export const REPS: Explain = {
  title: 'Why this many?',
  body: ['National guidelines describe 8 to 12 repetitions for each strength exercise. We begin at 8 if it’s new, 10 if you’re on and off, and 12 if you train most weeks.', 'If the last two feel easy next time, add a little.'],
  source: 'Repetition range: Physical Activity Guidelines for Americans, 2nd edition, page 61. General information, not medical advice.',
};
export const GUESSES: Explain = {
  title: 'What the dashes mean',
  body: ['A dashed word is our guess. A solid word is something you told us.', 'Tap any of them, here or later, and the plan changes straight away.'],
};

export const CARE = {
  title: 'Let’s get that checked first.',
  body: (area: string) => `New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${area || 'sore area'}.`,
  after: 'We’ve left those moves out of your plan, and any weights too. Change this answer once you’ve been seen.',
  allTitle: 'Your plan can wait.',
  all: 'With everything you’ve told us, there’s nothing we’d suggest training yet. Your answers are kept, and the plan is ready to build as soon as you’ve been seen.',
};
export const URGENT = {
  title: 'Get help now',
  lead: 'Stop exercising and call 911 or go to an emergency department if you have any one of these:',
  flags: [
    'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
    'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
    'New numbness around your groin or buttocks, or new bladder or bowel problems',
    'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
    'A limb that looks deformed, or is cold, pale or numb',
  ],
  end: 'Form can’t assess symptoms. If you’re unsure, contact a clinician.',
};
