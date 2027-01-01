// The question each page asks, in one place: the page shows it, and talking mode repeats it.
import { SLOTS, soreWords, type Answers, type StepId } from './model';
import type { Explain } from './parts';

export function questionOf(step: StepId, a: Answers): string {
  switch (step) {
    case 'hello': return 'What size words are easy to read?';
    case 'light': return 'Which page is easiest on your eyes?';
    case 'name': return a.signedIn ? 'Is this what we should call you?' : 'What should we call you?';
    case 'goal': return 'What would you like strength to do for you?';
    case 'start': return 'How much strength training have you done?';
    case 'health': return 'May we fill in your weight, height and age from Apple Health?';
    case 'weight': return 'What do you weigh?';
    case 'tall': return 'How tall are you?';
    case 'age': return 'How old are you?';
    case 'details': return 'Are these right?';
    case 'care': return 'Is anything sore or injured?';
    case 'care-check': return 'Is any of it new, severe or getting worse?';
    case 'care-pause': return 'Let’s get that checked first.';
    case 'limits': return 'Are any of these hard for you, or not possible?';
    case 'doctor': return 'Has a doctor told you to avoid anything?';
    case 'week': return 'Which days suit you?';
    case 'time': return 'How long should a workout be?';
    case 'place': return 'Where would you like to train?';
    case 'kit-home': return 'What do you have at home?';
    case 'kit-gym': return 'What does your gym have?';
    case 'kit-outdoors': return 'What can you use outdoors?';
    case 'plan': return a.name.trim() ? `${a.name.trim()}, here is your first workout.` : 'Here is your first workout.';
    case 'remind': return 'Would you like a reminder on workout days?';
    case 'save': return a.signedIn ? 'You’re all set.' : 'Where should we keep your plan?';
  }
}

export const CDC = { text: 'CDC, Adult Activity: An Overview', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' } as const;

/** Passing a question is always possible, and always says what gets less accurate. */
export function ratherNot(item: 'name' | 'weight' | 'height' | 'age', onPass: () => void): Explain {
  const words = {
    name: { title: 'Go on without a name?', body: ['That’s fine. We’ll say “you”, and your plan will work just the same. You can add a name any time in your profile.'], close: 'Add my name', label: 'Go on without a name' },
    weight: { title: 'You’d rather not say?', body: ['That’s fine. Moves like squats and push-ups lift your own weight, so we won’t be able to count how much you lifted in them, and your totals will be less accurate.', 'You can add it any time in your profile.'], close: 'Enter my weight', label: 'Go on without it' },
    height: { title: 'You’d rather not say?', body: ['That’s fine. We won’t be able to suggest a seat height when you practice standing up, so you’ll find it by trying.', 'You can add it any time in your profile.'], close: 'Enter my height', label: 'Go on without it' },
    age: { title: 'You’d rather not say?', body: ['That’s fine. We won’t know whether to bring balance work forward, which helps most from 65. You can still add it to your plan yourself.', 'You can add your age any time in your profile.'], close: 'Enter my age', label: 'Go on without it' },
  }[item];
  return { title: words.title, body: words.body, close: words.close, other: { label: words.label, onPress: onPass, testID: 'ets-pass' } };
}

export const ENOUGH: Explain = {
  title: 'How much is enough?',
  body: [
    'Two days a week, working all the big muscles, is the general target for adults. Two or three is a good, steady start.',
    'Rest days are part of the plan. Your muscles repair and grow stronger between workouts, so we suggest at least two a week.',
    'General information, not medical advice.',
  ],
  source: CDC,
};
export const TOO_LATE: Explain = {
  title: 'Is it too late to start?',
  body: ['No. Muscle answers strength training at every age, including in people who begin in their seventies and eighties.', 'It starts small: a few moves, done slowly, at a level that suits you today.', 'General information, not medical advice.'],
  source: { text: 'National Institute on Aging, How can strength training build healthier bodies as we age?', url: 'https://www.nia.nih.gov/news/how-can-strength-training-build-healthier-bodies-we-age' },
};
export const WHAT_COUNTS: Explain = {
  title: 'What counts as strength training?',
  body: ['Anything that makes your muscles push or pull against something: weights, bands, machines, or your own body, as in a push-up.', 'Walking, cycling and swimming are good for your heart. They count as experience with exercise, but not as strength training.'],
};
export const TWENTY: Explain = {
  title: 'Is 20 minutes worth it?',
  body: ['Yes. Four moves that work your legs, a push, a pull and your hips cover the big muscles, and doing it every week matters more than doing it for long.', 'You can choose a shorter or longer one on any day.'],
};
export const DIFFERS: Explain = {
  title: 'What if it changes from day to day?',
  body: ['Choose what is true on a harder day. Your plan will fit every day, and you can swap a move whenever you feel able to do more.', 'You can change these answers any time, and your plan changes with them.'],
};
export const NO_KIT: Explain = {
  title: 'Can I do it without equipment?',
  body: ['Yes. Small squats, wall push-ups, hip hinges and heel raises need nothing but a wall and some floor.', 'When you get something new, add it here and the plan will use it.'],
};
export const WHO_SEES: Explain = {
  title: 'Who can see this?',
  body: ['Only you. Your answers stay on this phone unless you save your plan to an account.', 'This isn’t a diagnosis, and this app can’t assess symptoms. You can change or remove an answer any time.'],
};
export const SIGN_IN_GETS: Explain = {
  title: 'What do they share with us?',
  body: ['Your name and email address, so you can get back to your plan. Nothing from Form is posted or sent to them.', 'With Apple you can also hide your email address.'],
};

export const checkedFirst = (phrase: string) => `New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase || 'sore area'}.`;
export const partNames = (slots: readonly (keyof typeof SLOTS)[]) => slots.map((slot) => SLOTS[slot].plain.toLowerCase());
export { soreWords };
