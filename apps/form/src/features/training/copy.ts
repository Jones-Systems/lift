// Exact strings from settings-training v2 copy.md (#training, #errors). Keys follow that file.
// The workout-delight strings (D3 §4.10) and the first-plan recovery strings (D5 §4.2) sit at the end of TC.
// `resumeOther` and `goToWorkout` belong to lane I2 (hubCopy.ts) and are deliberately absent here.
import type { ServerError } from './model';

/** "1 minute 12 seconds", "45 seconds", "2 minutes". Local to the rest copy; not exported. */
function spokenDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const minutes = `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  const rest = `${s} ${s === 1 ? 'second' : 'seconds'}`;
  if (m === 0) return rest;
  return s === 0 ? minutes : `${minutes} ${rest}`;
}

export const TC = {
  confirm: 'Confirm set',
  confirmedOnly: 'Only confirmed sets count toward your stats.',
  saving: 'Saving…',
  saved: 'Saved',
  unconfirmed: 'Not confirmed',
  setUnknown: (n: number) => `Set ${n} may not have saved. Try again. It won’t be counted twice.`,
  setExists: 'This set was already logged on another device. We’ve loaded it.',
  finishTitle: 'Finish workout?',
  finishBody: (done: number, planned: number) => `You confirmed ${done} of ${planned} planned sets. Sets you didn’t log stay unlogged.`,
  keepGoing: 'Keep going',
  resumeFootnote: 'Your unfinished workout stays in History.',
  statsEmptyTitle: 'No workouts logged yet.',
  statsEmptyBody: 'Confirm a set during a workout and it shows up here.',
  statsEmptyAction: 'Go to workout',
  statsStale: 'Couldn’t refresh. Showing your last loaded stats.',
  statsActiveIncluded: 'Includes confirmed sets from a workout in progress.',
  historyEnd: 'That’s everything.',
  notFinished: 'Not finished',
  plansEmpty: 'No plans yet.',
  tryAgain: 'Try again',
  removeConfirm: (n: number) => `Remove set ${n}? It won’t count toward your totals. You can’t undo this.`,
  removePrimary: 'Remove set',
  removeCancel: 'Keep set',
  removing: 'Removing…',
  removed: 'Removed',
  removeUnknown: (n: number) => `Set ${n} may not have been removed. Try again. It won’t be removed twice.`,
  removeConflict: 'This set changed on another device. Check it and try again.',
  getUnavailable: 'Can’t reach Form. Check your connection and try again.',
  writeUnknown: 'The result couldn’t be confirmed. Try again; it won’t be applied twice.',

  /* ---------------- workout delight (D3 §4.10) ---------------- */
  continueWorkout: 'Continue workout',
  finishing: 'Saving your workout…',
  checkSaved: 'Check what saved',
  entryInvalid: 'Enter a number.',
  entryRepsRange: 'Enter 0 to 100 reps.',
  entryLoadRange: (max: string, unit: string) => `Enter 0 to ${max} ${unit}.`,
  entryFixFirst: 'Fix the highlighted value first.',
  entryResetA11y: (noun: string, shown: string) => `Reset ${noun} to ${shown}`,
  setSaved: (n: number) => `Set ${n} saved.`,
  chipsOf: (k: number, m: number) => `Set ${k} of ${m}`,
  chipsAll: (m: number, extra: number) => (extra > 0 ? `All ${m} sets confirmed, ${extra} extra` : `All ${m} sets confirmed`),
  demoLabel: (name: string) => `${name} demonstration`,
  demoReplay: 'Replay demo',
  demoNone: 'No demo for this movement yet.',
  rest: 'Rest',
  restSaving: (n: number) => `Rest · Saving set ${n}…`,
  restSaved: (n: number) => `Rest · Set ${n} saved`,
  restNotConfirmed: (n: number) => `Rest · Set ${n} not confirmed`,
  restDone: 'Rest done',
  restReady: (n: number) => `Ready for set ${n}`,
  restReadyNext: (name: string) => `Ready for ${name}`,
  restReadyFinish: 'Ready to finish',
  restStarted: (s: number) => `Rest started, ${spokenDuration(s)}.`,
  restA11y: (s: number, status: string) => `Rest, ${spokenDuration(s)} left. ${status}`,
  restSubtract: '−15s',
  restAdd: '+15s',
  restPause: 'Pause',
  restResume: 'Resume',
  restSkip: 'Skip',
  restDismiss: 'Dismiss',
  restSubtractA11y: 'Subtract 15 seconds',
  restAddA11y: 'Add 15 seconds',
  restPauseA11y: 'Pause rest',
  restResumeA11y: 'Resume rest',
  restSkipA11y: 'Skip rest',
  restDismissA11y: 'Dismiss rest',
  restPaused: 'Paused.',
  valueTileHint: 'Double-tap to type a number.',
  valueTileFixHint: 'Double-tap to fix what you typed.',
  recapTitle: 'Workout saved.',
  recapTitleEmpty: 'Workout finished.',
  recapSets: (n: number) => (n === 1 ? 'set confirmed' : 'sets confirmed'),
  recapOfPlanned: (planned: number) => `of ${planned} planned`,
  recapMovements: (done: number, total: number) => `${done} of ${total} movements`,
  recapTopSet: (name: string, load: string, reps: number) => `Top set · ${name} ${load} × ${reps}`,
  recapAnnounce: (n: number) => `Workout saved. ${n} ${n === 1 ? 'set' : 'sets'} confirmed.`,
  viewWorkout: 'View workout',
  thisWeek: 'This week',

  /* ---------------- first-plan recovery (D5 §4.2) ---------------- */
  firstPlan: {
    title: 'Your first plan isn’t built yet.',
    body: 'Your answers are saved. Build it now, or make your own.',
    build: 'Build my plan',
    make: 'Make my own plan',
  },

  /* ---------------- Progress ranges and movement pages (D4 §4.3) ---------------- */
  rangeOption: { '4w': '4 weeks', '12w': '12 weeks', all: 'All time' },
  liftedTitle: 'Weight lifted',
  liftedMonth: 'This month',
  liftedYear: 'This year',
  liftedAll: 'Overall',
  liftedPending: 'Shown once older workouts load',
  rangeRadioGroup: 'Time range',
  rangeSince: (date: string) => `Since ${date}`,
  rangeLoading: 'Loading older workouts…',
  rangeLoadFailed: (heading: string) => `Couldn’t load all of the ${heading.toLowerCase()}, so totals for it aren’t shown.`,
  rangeTooMany: 'There are too many workouts to total here. All time has your full totals.',
  rangeEmpty: (heading: string) => `Nothing logged in the ${heading.toLowerCase()}.`,
  showAllTime: 'Show all time',
  historyLoadFailed: 'Couldn’t load your workouts.',
  workoutsFinished: (n: number) => (n === 1 ? 'workout finished' : 'workouts finished'),
  weeklyTitle: 'Workouts per week',
  byMovement: 'By movement',
  byMovementHint: 'Shows progress for this movement.',
  heaviestSet: 'heaviest set',
  mostReps: 'most reps in a set',
  setsConfirmed: 'sets confirmed',
  trendHeaviest: 'Heaviest set per workout',
  trendReps: 'Reps per workout',
  movementSessions: 'Workouts with this movement',
  // Counts arrive already worded by `plural()` ("1 workout", "7 workouts"); no singular is hand-built here.
  movementCoverage: (workouts: string, heading: string) => `${heading} · ${workouts}`,
  movementCoveragePartial: (mostRecent: string) => `From your ${mostRecent} with this movement.`,
  movementEmpty: (name: string, heading: string) => `No confirmed sets of ${name} in the ${heading.toLowerCase()}.`,
  movementEmptyAll: (name: string) => `No confirmed sets of ${name} yet.`,
  loadOlder: 'Load older workouts',
  demoAndCues: 'Demo and cues',
  detailRefreshFailed: 'Couldn’t refresh this workout. Showing what was loaded.',
  historyRangeCount: (workouts: string, heading: string) => `${workouts} in the ${heading.toLowerCase()}`,
  historyRangeEnd: (heading: string) => `That’s every workout from the ${heading.toLowerCase()}.`,
  seeProgressFor: (name: string) => `See progress for ${name}`,
  progressLink: 'Progress',
  trendLabel: (title: string, points: string, best: string) => `${title}, oldest to newest: ${points}. ${best}`,
  // A movement row's trend line, in words. `first` and `last` arrive already worded ("10 kg", "24 reps").
  trendSpoken: (what: string, first: string, last: string, workouts: number) => (first === last
    ? `${what} held at ${last} over ${workouts} workouts`
    : `${what} went from ${first} to ${last} over ${workouts} workouts`),
  trendSpokenHeaviest: 'heaviest set',
  trendSpokenReps: 'reps per workout',
  trendLegendAdvanced: 'Lines show the heaviest set per workout; bodyweight movements show reps.',
  trendLegendBasic: 'Lines show reps per workout.',
  bodyweight: 'bodyweight',
} as const;

/** Error copy keyed by server code (copy.md#errors); falls back to the server's own message. */
export function trainingErrorCopy(error: ServerError, write: boolean): string {
  switch (error.code) {
    case 'stale_revision': return 'This changed somewhere else. We’ve loaded the latest. Check it, then try again.';
    case 'session_completed': return 'This workout is already finished.';
    case 'plan_archived': return 'This plan was archived. Choose another plan.';
    case 'set_voided': return 'This set was removed and can’t be edited.';
    case 'network_unavailable': return write && error.effectUnknown ? TC.writeUnknown : TC.getUnavailable;
    default:
      if (error.effectUnknown) return TC.writeUnknown;
      if (error.status === 0 || error.status >= 500) return TC.getUnavailable;
      return error.message;
  }
}
