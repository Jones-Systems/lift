// Words for the movement picker and detail page. Plain strings and small functions only, no imports, so tests and the
// harnesses load this file as it is. "No demo for this movement yet." and "Replay demo" belong to the figure itself.
/** The text as a sentence: a full stop is added only when it does not already end like one. */
const asSentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

export const MC = {
  pickerAdd: 'Add a movement',
  pickerSwap: (name: string) => `Swap ${name}`,
  search: 'Search movements',
  searchClear: 'Clear search',
  filterAll: 'All',
  filterPlan: 'In this plan',
  filterPlans: 'In your plans',
  filterDemo: 'Has a demo',
  filterLabel: 'Show',
  inPlan: 'In this plan',
  inPlans: 'In your plans',
  demo: 'Demo',
  current: 'Current',
  count: (n: number) => (n === 1 ? '1 movement' : `${n} movements`),
  noMatch: (query: string) => `No movements match “${query}”.`,
  noMatchHint: 'Try fewer letters, or the first letters of each word, like “rom dead”.',
  noMatchFiltered: (filter: string) => `Only movements under “${filter}” were searched.`,
  clearSearch: 'Clear search',
  showAll: 'Show all movements',
  filterEmptyPlan: 'No movements in this plan yet.',
  filterEmptyPlans: 'No movements in your plans yet.',
  filterEmptyDemo: 'None of these has a demo yet.',
  catalogEmpty: 'No movements are available yet.',
  about: (name: string) => `About ${name}`,
  demoCaption: 'Shows the movement pattern. Equipment isn’t drawn.',
  equipment: (load: string) => `Equipment: ${load}`,
  pattern: (pattern: string) => `${pattern} pattern`,
  alwaysShown: 'Always shown',
  alwaysShownHint: 'These stay with the movement.',
  yourCues: 'Your cues',
  firstCue: 'Shown first in a workout',
  firstCueLabel: (position: number, line: string) => `${position}. ${asSentence(line)} Shown first in a workout.`,
  cuesLoading: 'Loading your cues.',
  cuesError: 'Couldn’t load your cues.',
  cuesNoneKept: 'You’ve hidden every cue for this movement.',
  chooseCues: 'Choose cues',
  addToPlan: 'Add to plan',
  swapIn: 'Swap in',
  back: 'Back',
  rowHintAdd: 'Adds it to this plan.',
  rowHintSwap: 'Swaps it in.',
  libraryTitle: 'Movements',
  librarySubtitle: 'See a demo where there is one, and choose the cues that help.',
  rowHintLibrary: 'Shows its demo and cues.',
} as const;

/**
 * The movement pattern a figure demo draws, by the figure library's movement name. Poses that are not an exercise
 * pattern (standing, a T-pose, a side view) have none, so no pattern tag is shown for them.
 */
export const PATTERN_LABEL: Readonly<Record<string, string>> = {
  squat: 'Squat',
  hinge: 'Hinge',
  push: 'Push',
  press: 'Press',
  row: 'Row',
  calf: 'Calf raise',
  split: 'Split stance',
  deadbug: 'Core',
  wallpush: 'Push',
  overhead: 'Overhead press',
  bridge: 'Bridge',
  plank: 'Plank',
  curl: 'Curl',
};
