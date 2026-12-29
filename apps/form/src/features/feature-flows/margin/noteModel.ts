// What a problem report holds, and the words the flow offers. No drawing here. The sample problem and screen are invented.

/** The parts of the screen a person can point at, top to bottom as they appear on it. */
export const PARTS = [
  { id: 'timer', name: 'Rest timer', phrases: ['won’t stop', 'won’t start', 'shows the wrong time'] },
  { id: 'figure', name: 'Moving figure', phrases: ['is stuck', 'shows the wrong exercise', 'is hard to see'] },
  { id: 'sets', name: 'Sets', phrases: ['are out of order', 'didn’t save', 'are hard to tap'] },
  { id: 'weight', name: 'Weight and reps', phrases: ['are wrong', 'won’t change', 'didn’t save'] },
  { id: 'button', name: 'Done button', phrases: ['does nothing', 'went to the wrong place', 'is hard to reach'] },
] as const;
export type PartId = (typeof PARTS)[number]['id'];
export const partOf = (id: PartId | null) => PARTS.find((part) => part.id === id) ?? null;

/** Used when no part was picked. */
export const ANYWHERE_PHRASES = ['Something won’t open', 'It closed by itself', 'Something looks wrong'] as const;

export type NoteDraft = Readonly<{
  part: PartId | null;
  /** The quick phrase picked, exactly as shown, or null. */
  phrase: string | null;
  /** The person's own words. */
  words: string;
  /** App version, phone type, build number and screen name. Off unless turned on. */
  details: boolean;
}>;

export const EMPTY_NOTE: NoteDraft = { part: null, phrase: null, words: '', details: false };
export const SAMPLE_NOTE: NoteDraft = {
  part: 'timer',
  phrase: 'won’t stop',
  words: 'I finished my last set and tapped Done, but the timer kept counting on the next screen. I had to close the app to stop it.',
  details: false,
};

/** An earlier invented report that lost its connection on the way. */
export const KEPT_NOTE: NoteDraft = {
  part: 'weight', phrase: 'won’t change', words: 'I tried to go from 60 to 62.5 for the last set and it stayed at 60.', details: true,
};

export const SCREEN_NAME = 'Workout · Back squat';
/** What the copied workout screen shows. */
export const SAMPLE_SCREEN = {
  exercise: 'Back squat', place: 'Exercise 2 of 5', rest: '1:24', restShare: 0.62,
  sets: ['done', 'done', 'now', 'next'], load: [['60', 'kg'], ['8', 'reps']], button: 'Done',
} as const;
export const DETAILS: readonly { label: string; value: string }[] = [
  { label: 'App version', value: '1.0.0' },
  { label: 'Phone', value: 'iOS' },
  { label: 'Build number', value: '100' },
  { label: 'Screen', value: SCREEN_NAME },
];

/** The note's short name, written for the person from what they picked: “Rest timer won’t stop”. */
export function noteTitle(draft: NoteDraft): string {
  const part = partOf(draft.part);
  if (part && draft.phrase) return `${part.name} ${draft.phrase}`;
  if (part) return `A problem with the ${part.name.toLowerCase()}`;
  if (draft.phrase) return draft.phrase;
  const first = draft.words.trim().split(/[.!?\n]/)[0].trim();
  if (first.length <= 44) return first;
  const cut = first.slice(0, 43);
  // End on a whole word, unless the first word alone is longer than the line.
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : 42)}…`;
}

/** The question the page asks once a part is chosen. */
export const questionFor = (id: PartId | null) => {
  const part = partOf(id);
  return part ? `What happened with the ${part.name.toLowerCase()}?` : 'What happened?';
};
/** A ready answer as it stands on its own button. */
export const asAnswer = (phrase: string) => `${phrase[0].toUpperCase()}${phrase.slice(1)}`;

/** A note can go once it says something: a phrase or some words. */
export const noteReady = (draft: NoteDraft) => draft.phrase !== null || draft.words.trim().length > 0;
