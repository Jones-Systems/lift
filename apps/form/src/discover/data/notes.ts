import type { Route } from '../contract';

/** The little "?" notes. Two short sentences, then a way to read or see more. */
export type Note = { title: string; text: string; link?: { label: string; route: Route } };
const article = (label: string, id: string): Note['link'] => ({ label, route: { screen: 'article', id } });
const movement = (label: string, id: string): Note['link'] => ({ label, route: { screen: 'movement', id } });

export const notes = {
  set: { title: 'What is a set?', text: 'A set is a group of repeats done together, then a rest. “2 sets · 8 reps” means 8, a breather, then 8 more.',
    link: article('Questions worth asking first', 'before-your-first-strength-plan') },
  weight: { title: 'How heavy should it be?', text: 'Pick a weight you can move smoothly for every rep. If the last few get wobbly, go lighter. It’s your call each time.',
    link: movement('See a goblet squat', 'goblet-squat') },
  rest: { title: 'Why the rest?', text: 'A short rest lets your muscles get ready to go again. Take longer whenever you want to.',
    link: article('Review your week, no streaks', 'review-your-week-without-chasing-a-streak') },
  plan: { title: 'Where does this plan come from?', text: 'It’s built from the days, time and equipment you told us about. Swap or move anything that doesn’t suit your day.',
    link: article('Plan around your real calendar', 'a-movement-week-that-fits') },
  total: { title: 'What is total weight?', text: 'Every rep times the weight you held, added up. Bodyweight moves don’t add pounds here, but their minutes still count.',
    link: movement('See a dumbbell deadlift', 'dumbbell-hinge') },
  minutes: { title: 'Do short sessions count?', text: 'Yes. A five-minute snack goes into your minutes just like a long workout does.',
    link: article('A week that fits you', 'a-movement-week-that-fits') },
  group: { title: 'Who can see this?', text: 'Your group sees that you moved, never your weights or your body measurements.' },
  level: { title: 'Gentle, steady, strong', text: 'This compares movements with each other, not people. Start wherever feels comfortable, and step either way on any day.',
    link: { label: 'Browse gentle movements', route: { screen: 'library' } } },
} satisfies Record<string, Note>;
export type Topic = keyof typeof notes;
