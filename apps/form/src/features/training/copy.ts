// Exact strings from settings-training v2 copy.md (#training, #errors). Keys follow that file.
import type { ServerError } from './model';

/** In a workout with several movements the number alone could mean a set of any of them. */
const setName = (n: number, movement?: number) => (movement ? `Movement ${movement}, set ${n}` : `Set ${n}`);

export const TC = {
  confirm: 'Confirm set',
  confirmedOnly: 'Only confirmed sets count toward your stats.',
  saving: 'Saving…',
  waiting: 'Waiting to save',
  waitingToRemove: 'Waiting to remove',
  setsWaiting: (n: number) => `${n} ${n === 1 ? 'set' : 'sets'} waiting to save`,
  finishWaiting: 'Finish not confirmed yet',
  notSaved: (what: string) => `${what} not saved`,
  refusedStored: (what: string) => `Not saved, but kept on this phone: ${what}.`,
  refusedUnstored: (what: string) => `Not saved, and this phone couldn’t store: ${what}. Keep the app open until you’ve checked what saved.`,
  storeRefusal: 'This phone couldn’t store the server’s answer. Keep the app open while Form tries again. If you restart now, Form may resend the request.',
  checkSaved: 'Check what saved',
  setLimit: 'A movement can have 100 sets at most.',
  leaveUnstored: (n: number) => (n === 1 ? 'This set isn’t saved yet.' : 'These sets aren’t saved yet.'),
  /** `asked` of these sets were sent without an answer, so they may have arrived. The others were never sent. */
  leaveUnstoredWhy: (n: number, asked: number) => {
    const why = `This phone couldn’t store ${n === 1 ? 'it' : 'them'}.`, keeps = 'so Form keeps checking while the app stays open';
    if (!asked) return `${why} If you leave now, ${n === 1 ? 'it’s' : 'they’re'} lost.`;
    if (asked === n) return `${why} ${n === 1 ? 'It' : 'They'} may already have saved, ${keeps}.`;
    return `${why} ${asked} may already have saved, ${keeps}. If you leave now, the ${n - asked === 1 ? 'other is' : 'others are'} lost.`;
  },
  leaveWithout: (n: number) => `Leave without ${n === 1 ? 'it' : 'them'}`,
  leaveFinish: 'Your finish isn’t confirmed yet.',
  leaveFinishWhy: 'It stays saved on this phone, and Form keeps checking. Your workout won’t be finished twice.',
  leaveRefused: 'This workout is already finished.',
  leaveRefusedWhy: (what: string, one: boolean) => `Not added to it: ${what}. ${one ? 'It stays' : 'They stay'} saved on this phone, and you can check ${one ? 'it' : 'them'} after you leave.`,
  leaveRefusedOpen: 'Something here isn’t saved.',
  leaveRefusedOpenWhy: (what: string, one: boolean) => `Form couldn’t save ${what} to this workout. ${one ? 'It stays' : 'They stay'} on this phone, and you can check ${one ? 'it' : 'them'} here at any time.`,
  leaveStay: 'Stay',
  leaveAnyway: 'Leave anyway',
  saved: 'Saved',
  unconfirmed: 'Not confirmed',
  setUnknown: (n: number, movement?: number) => `${setName(n, movement)} may not have saved. Try again. It won’t be counted twice.`,
  setExists: 'This set was already logged on another device. We’ve loaded it.',
  finishTitle: 'Finish workout?',
  finishBody: (done: number, planned: number) => `You confirmed ${done} of ${planned} planned sets. Sets you didn’t log stay unlogged.`,
  keepGoing: 'Keep going',
  finishPending: 'Finishing your workout…',
  finishUnknown: 'This workout may have finished. Try again to confirm it before you log or change sets. It won’t be finished twice.',
  finishUnknownSheet: 'This workout may have finished. Tap “Finish workout” again to confirm it. It won’t be finished twice.',
  notLogged: (entry: string) => `Not logged yet: ${entry}`,
  alreadyStarted: 'A workout is already in progress. Resume it, or start another one below.',
  resumeFootnote: 'Your unfinished workout stays in History.',
  otherUnsaved: 'Another workout still has something to save. Go to Workout and save it first.',
  statsEmptyTitle: 'No workouts logged yet.',
  statsEmptyBody: 'Confirm a set during a workout and it shows up here.',
  statsEmptyAction: 'Go to workout',
  statsStale: 'Couldn’t refresh. Showing your last loaded stats.',
  statsActiveIncluded: 'Includes confirmed sets from a workout in progress.',
  historyEnd: 'That’s everything.',
  notFinished: 'Not finished',
  plansEmpty: 'No plans yet.',
  tryAgain: 'Try again',
  choosePlan: 'Choose a plan to start.',
  newerPlans: (count: number) => count === 1 ? 'Update the app to see one more plan.' : `Update the app to see ${count} more plans.`,
  shortOffer: 'Only have 20 minutes?',
  shortRestore: 'Restore full workout',
  shortExpired: 'The 20-minute version was for yesterday. This is the full workout.',
  shortRefused: 'Form can’t start a shortened workout right now. Restore the full workout, then start it.',
  shortMinutes: (n: number) => `About ${n} minutes`,
  shortCount: (shown: number, all: number) => `${shown} of ${all} movements`,
  chooseCue: 'Choose your cue',
  removeConfirm: (n: number) => `Remove set ${n}? It won’t count toward your totals. You can’t undo this.`,
  removePrimary: 'Remove set',
  removeCancel: 'Keep set',
  removing: 'Removing…',
  removed: 'Removed',
  removeUnknown: (n: number, movement?: number) => `${setName(n, movement)} may not have been removed. Try again. It won’t be removed twice.`,
  notConfirmedYet: (what: string, from: string) => `Not confirmed yet: ${what} from ${from}.`,
  checkingKept: (what: string, from: string) => `Checking ${what} from ${from}…`,
  keptSet: 'This workout is already finished, so new sets can’t be added to it.',
  discard: 'Discard',
  discardConfirm: 'Discard this phone’s copy? Your saved workout and totals won’t change.',
  discardCancel: 'Keep',
  keptUnread: 'This phone kept something from a workout. Form checks it as soon as your workouts load.',
  finishedElsewhere: (name: string) => `${name} was finished on another device.`,
  discardedHere: 'This workout was discarded on another device. Close it to start again.',
  discardedElsewhere: (name: string) => `${name} was discarded on another device.`,
  discardedKept: (what: string) => `A workout was discarded on another device. Not saved, but kept on this phone: ${what}.`,
  closeWorkout: 'Close workout',
  removeConflict: 'This set changed on another device. Check it and try again.',
  setChanged: (n: number, movement?: number) => `${setName(n, movement)} changed on another device. Check it and try again.`,
  setRemoved: (n: number, movement?: number) => `${setName(n, movement)} was removed and can’t be edited.`,
  getUnavailable: 'Can’t reach Form. Check your connection and try again.',
  writeUnknown: 'The result couldn’t be confirmed. Try again; it won’t be applied twice.',
} as const;

/** Error copy keyed by server code (copy.md#errors); falls back to the server's own message. */
export function trainingErrorCopy(error: ServerError, write: boolean): string {
  switch (error.code) {
    case 'stale_revision': return 'This changed somewhere else. We’ve loaded the latest. Check it, then try again.';
    case 'session_completed': return 'This workout is already finished.';
    case 'workout_discarded': return 'This workout was discarded on another device.';
    case 'set_limit_reached': return TC.setLimit;
    case 'plan_archived': return 'This plan was archived. Choose another plan.';
    case 'set_voided': return 'This set was removed and can’t be edited.';
    case 'network_unavailable': return write && error.effectUnknown ? TC.writeUnknown : TC.getUnavailable;
    default:
      if (error.effectUnknown) return TC.writeUnknown;
      if (error.status === 0 || error.status >= 500) return TC.getUnavailable;
      return error.message;
  }
}
