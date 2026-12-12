// Words for the Cues screen. Plain strings and small functions only, no imports, so tests and harnesses load it as it is.
const FIRST_CUE = 'Shown first in a workout';
/** The text as a sentence: a full stop is added only when it does not already end like one. */
const asSentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

export const CC = {
  title: (exerciseName: string) => `${exerciseName} cues`,
  subtitle: 'Keep the cues that help.',
  done: 'Done',
  tryAgain: 'Try again',
  unconfirmed: 'The result could not be confirmed. Retry this same action without changing it.',
  alwaysShown: 'Always shown',
  alwaysShownHint: 'These cues stay.',
  yourCues: 'Your cues',
  notForMe: 'Not for me',
  /** settings-training v2 copy.md cues.basic_footnote (Basic is read-only text; DGR-002). */
  basicFootnote: 'To reorder or hide cues, switch to Advanced in Settings.',
  advancedFootnote: 'Drag the handle or use the arrows to change the order. Swipe left to remove, right for new wording.',
  firstCue: FIRST_CUE,
  reorder: 'Reorder',
  moveUp: 'Move up',
  moveDown: 'Move down',
  remove: 'Remove',
  replace: 'Replace',
  restore: 'Restore',
  askNew: 'Ask for new wording',
  swipeRemove: 'Remove',
  swipeNew: 'New wording',
  newRequested: 'New wording requested',
  newRequestedDetail: 'This cue stays as it is until another way to say it is ready.',
  cancelRequest: 'Cancel request',
  rowLabel: (position: number, text: string, first: boolean) => (first ? `${position}. ${asSentence(text)} ${FIRST_CUE}.` : `${position}. ${text}`),
  moveUpLabel: (text: string) => `Move up: “${text}”`,
  moveDownLabel: (text: string) => `Move down: “${text}”`,
  removeLabel: (text: string) => `Remove “${text}”`,
  replaceLabel: (text: string) => `Replace: ask for new wording of “${text}”`,
  restoreLabel: (text: string) => `Restore “${text}”`,
  reorderLabel: (text: string) => `Reorder “${text}”. Touch and hold, then drag.`,
} as const;
