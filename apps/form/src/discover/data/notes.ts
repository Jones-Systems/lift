import type { Route } from '../contract';

/** The little "?" notes. Two short sentences, then a way to read or see more. */
export type Note = { title: string; text: string; link?: { label: string; route: Route } };
const article = (label: string, id: string): Note['link'] => ({ label, route: { screen: 'article', id } });
const movement = (label: string, id: string): Note['link'] => ({ label, route: { screen: 'movement', id } });
const quick = (label: string): Note['link'] => ({ label, route: { screen: 'learn', id: 'quick', note: label } });

export const notes = {
  set: { title: 'Sets and reps', text: 'A rep is doing the movement once. A set is a group of reps, then a rest. “2 sets · 8 reps” means 8, a breather, then 8 more.',
    link: movement('Watch a set in motion', 'goblet-squat') },
  weight: { title: 'How heavy should it be?', text: 'Pick a weight you can move smoothly for every rep. If you start to lose control, go lighter. It’s your call each time.',
    link: quick('Learn the movement first') },
  rest: { title: 'Why the rest?', text: 'A short rest lets your muscles get ready to go again. Take longer whenever you want to. You can change the length in Settings.' },
  plan: { title: 'Where does this plan come from?', text: 'It’s built from the days, time and equipment you told us about. Swap or move anything that doesn’t suit your day.',
    link: article('Plan around your real calendar', 'a-movement-week-that-fits') },
  total: { title: 'What is total weight?', text: 'Every rep times the weight you held, added up, with both hands and both sides counted. Bodyweight movements don’t add weight here, but their minutes still count.' },
  minutes: { title: 'Do short sessions count?', text: 'Yes. A five-minute session goes into your minutes just like a long workout does.',
    link: quick('Short sessions still count') },
  group: { title: 'Who can see this?', text: 'Your group sees that you moved, never your weights or your body measurements.' },
  level: { title: 'Gentle, steady, challenging', text: 'This compares movements with each other, not people. Start wherever feels comfortable, and step either way on any day.',
    link: { label: 'Browse gentle movements', route: { screen: 'library', level: 1 } } },
} satisfies Record<string, Note>;
export type Topic = keyof typeof notes;
