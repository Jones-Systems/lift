// What is asked before the first check and after each one. Anything left unanswered counts as the safer answer.
import type { Place } from '../whole/core/care';
import { signById, wholeBody } from '../whole/areas/body/signs';

/** Any of these today, yesterday or during a check ends everything: `useCheck().warned()`, then `get-help`. Nothing offers exercise after it, not even an easy workout. */
export const warnings = wholeBody.map((id) => ({ id, name: signById(id)!.name }));
/** Said on the first page of every version, before anything starts. */
export const BEFORE = {
  title: 'Before you start', well: 'Are you feeling well today?', signs: 'Don’t start if you’ve had any of these today or yesterday, even if it has passed', steady: 'In the past year, have you fallen or felt unsteady on your feet?', hurts: 'Does anything hurt today?',
  hurtsHelp: 'We’ll leave out the checks that use it.', notWell: 'Then rest today. Your plan is here when you feel well.', /** For yes, not sure, and no answer. */ notSteady: 'Then we leave out standing on one leg, and you keep a counter within reach for everything else.',
} as const;
/** Answers to `BEFORE.steady`. Save with `patch({ fell })`. Only `no` keeps the one-leg check in. */
export const STEADY = [{ id: 'no', name: 'No' }, { id: 'yes', name: 'Yes' }, { id: 'unsure', name: 'Not sure' }] as const;
/** Parts to pick from, top to bottom. */
export const places: readonly { id: Place; name: string }[] = [{ id: 'neck', name: 'Neck' }, { id: 'shoulders', name: 'Shoulder' }, { id: 'elbow', name: 'Elbow' }, { id: 'wrist', name: 'Wrist' }, { id: 'lower-back', name: 'Lower back' }, { id: 'hip', name: 'Hip' }, { id: 'knee', name: 'Knee' }, { id: 'ankle', name: 'Ankle or foot' }];
/** After each check. `hurt` leaves that part alone from then on and is never tried again the same day. `unwell` ends everything for today. */
export const AFTER = { title: 'How was that?', fine: 'Fine', hurt: 'It hurt', unwell: 'I felt dizzy or unwell' } as const;
/** Two equal choices right after first launch. Neither is the lesser one, and the other stays open. Starting easy gives a whole workout at once. */
export const DOORS = { title: 'How would you like to start?', check: { name: 'Find my starting point', sub: 'Seven short checks, about 15 minutes. Or a few at a time.' }, easy: { name: 'Start easy', sub: 'Go straight to your first workout. It begins gently.' }, same: 'You get a full plan either way.' } as const;
/** Every check can be left in four ways, before it or during it. None of them counts as a zero. `unseen` only with the camera on. */
export const WAYS_OUT = [{ id: 'cant', name: 'I can’t do this one', then: 'Shows the easier way once, then moves on.' }, { id: 'skipped', name: 'I’d rather not', then: 'Moves on, and isn’t asked again today.' }, { id: 'hurt', name: 'Something hurts', then: 'Stops this check and leaves that part alone.' }, { id: 'unseen', name: 'It couldn’t see me', then: 'Offers the same check without the camera.' }] as const;
/** Things to have nearby for the whole check, so nobody has to go looking halfway. */
export const nearby = ['A wall', 'A kitchen counter', 'A sturdy chair'] as const;
/** About how long all seven take. An estimate; nobody has been timed. */
export const MINUTES = 15;
