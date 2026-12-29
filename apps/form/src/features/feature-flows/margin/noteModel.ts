// What a problem report holds, and the words the flow offers. No drawing here. The sample problem and screen are invented.

/** The parts of the screen a person can point at, top to bottom as they appear on it. */
export const PARTS = [
  { id: 'timer', name: 'Rest timer', called: 'rest timer', phrases: ['won’t stop', 'won’t start', 'shows the wrong time'], answers: ['It won’t stop', 'It won’t start', 'It shows the wrong time'] },
  { id: 'figure', name: 'Exercise demo', called: 'exercise demo', phrases: ['is stuck', 'shows the wrong exercise', 'is hard to see'], answers: ['It’s stuck', 'It shows the wrong exercise', 'It’s hard to see'] },
  { id: 'sets', name: 'Sets', called: 'sets', phrases: ['are out of order', 'didn’t save', 'are hard to tap'], answers: ['They’re out of order', 'They didn’t save', 'They’re hard to tap'] },
  { id: 'weight', name: 'Weight and reps', called: 'weight and reps', phrases: ['are wrong', 'won’t change', 'didn’t save'], answers: ['They’re wrong', 'They won’t change', 'They didn’t save'] },
  { id: 'button', name: 'Done button', called: 'Done button', phrases: ['does nothing', 'went to the wrong place', 'is hard to reach'], answers: ['It does nothing', 'It went to the wrong place', 'It’s hard to reach'] },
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
  /** App version, phone type and build number. Off unless turned on. */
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

/** What the copied workout screen shows. */
export const SAMPLE_SCREEN = {
  exercise: 'Back squat', place: 'Exercise 2 of 5', next: 'Bench press',
  /** Seconds of rest left when the person came to report, and in a whole rest. */
  restLeft: 84, restWhole: 135,
  sets: ['done', 'done', 'now', 'next'], load: [['60', 'kg'], ['8', 'reps']], button: 'Done',
} as const;
export const DETAILS: readonly { label: string; value: string }[] = [
  { label: 'App version', value: '1.0.0' },
  { label: 'System', value: 'iOS' },
  { label: 'Build number', value: '100' },
];

/** The note's short name, written for the person from what they picked: “Rest timer won’t stop”. */
export function noteTitle(draft: NoteDraft): string {
  const part = partOf(draft.part);
  if (part && draft.phrase) return `${part.name} ${draft.phrase}`;
  if (part) return `A problem with the ${part.called}`;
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
  return part ? `What happened with the ${part.called}?` : 'What happened?';
};
/** The answer as it reads on its own button. */
export const answerFor = (id: PartId | null, phrase: string): string => {
  const part = partOf(id);
  const at = part ? (part.phrases as readonly string[]).indexOf(phrase) : -1;
  return part && at >= 0 ? part.answers[at] : phrase;
};
/** What the report is about, for the page that reads it back. The person's own words stand under it in full, so they aren't repeated here. */
export const aboutTitle = (draft: NoteDraft) => (draft.part || draft.phrase ? noteTitle(draft) : 'Something else in the app');
/** Which screen it came from. Only said when a part of that screen was tapped. */
export const aboutPlace = (draft: NoteDraft) => (draft.part ? `About your workout, ${SAMPLE_SCREEN.exercise}` : null);

/** A note can go once it says something: a phrase or some words. */
export const noteReady = (draft: NoteDraft) => draft.phrase !== null || draft.words.trim().length > 0;
