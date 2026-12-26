// Designer notes shown in the review drawer: what each direction or page is for, what changed in this upgrade,
// and what to try. Short and specific so a reviewer can act on them without leaving the canvas.
import type { DirectionId } from '../types';

export type DesignerNote = Readonly<{ title: string; intent: string; changed: readonly string[]; tryThis: readonly string[] }>;

export const DIRECTION_LABELS: Readonly<Record<DirectionId, { letter: string; name: string }>> = {
  a: { letter: 'A', name: 'Open Mat' },
  b: { letter: 'B', name: 'Club Circuit' },
  c: { letter: 'C', name: 'Margin' },
};

export const DIRECTION_NOTES: Readonly<Record<DirectionId, DesignerNote>> = {
  a: {
    title: 'A · Open Mat',
    intent: 'Warm, roomy and reassuring. One clear action per screen, the paper figure as the calm companion.',
    changed: [
      'Workout uses the shared Reps and Weight fields: tap the weight to dial it, ± steps by 1 kg. Values no longer wrap at 390 pt.',
      'Primary cue selector replaces the single cue line (Advanced lists every cue with why).',
      'Plan → a planned day offers Reschedule with collision preview and an acknowledged Undo.',
      'Progress adds the volume ledger; saving a workout lands on a celebration with View workout + This week.',
    ],
    tryThis: ['Workout: tap 12 under Weight and flick to 20.', 'Plan: Friday → Reschedule → Thursday, exact 7:30 (meets the physio slot).', 'Progress with Advanced on; or open ?state=saved.'],
  },
  b: {
    title: 'B · Club Circuit',
    intent: 'Structured and station-led, like a well-run club floor. Dense where it helps, plain labels everywhere.',
    changed: [
      'Station weight entry gains the detent wheel beside the typed field, so keyboard entry still works.',
      'Primary cue selector replaces the “One cue for this set” disclosure.',
      'Progress adds the volume ledger in Club Circuit’s blue and green.',
      'Celebration after Finish uses the matching paired actions.',
    ],
    tryThis: ['Workout: Start workout, then Dial beside Weight.', 'Progress: switch 4 weeks / 12 weeks / All time.', 'Large AX2 at 320 wide.'],
  },
  c: {
    title: 'C · Margin',
    intent: 'A training log written by hand: ruled lines, a margin rule and ballpoint blue. Calm and literate.',
    changed: [
      'The active set gains “Dial the load”: the detent wheel sets the load in one move; Margin’s ± steppers stay.',
      'How to move becomes a primary cue selector with Margin’s ruled styling.',
      'Plan: the Friday row reschedules through the shared sheet, with Undo acknowledged in words.',
      'Progress adds the volume ledger under the tallies; Saved shows the celebration with paired actions.',
    ],
    tryThis: ['Workout: Dial the load.', 'Plan: open Friday → Reschedule → Sunday morning, then Undo.', 'Reduced motion: the celebration figure holds still.'],
  },
};

export const PAGE_NOTES: Readonly<Record<string, DesignerNote>> = {
  'onboarding-v4': {
    title: 'Onboarding V4',
    intent: 'Twelve warm beats for people 30–75. Every answer visibly changes the plan; the account is asked for last.',
    changed: [
      'Live week ribbon: tap days, see strength, walk and rest redraw with plain advice.',
      'Movement stage with the paper athlete (tap to pause; still under Reduced motion).',
      'First workout adapts to equipment, time and areas to go easy on, with Kept / Trimmed and Why.',
      'A real three-rep practice set ends in one calm celebration.',
    ],
    tryThis: ['Equipment: choose “Just my body” and watch the peek.', 'Time: 20 minutes trims two movements.', 'Step 10: tap three reps.'],
  },
  'onboarding-minute': {
    title: 'Onboarding: Ready in a minute',
    intent: 'The fastest good start. A sentence about you is already filled in with sensible guesses; you fix what is wrong with one thumb while a kettle warms.',
    changed: [
      'The first question is on the first screen, so the first tap is already an answer.',
      'Dashed words are guesses, solid words are yours. The same sentence returns on the plan and every word changes in place.',
      'The paper tag shows the first workout so far; the kettle heats with each answer.',
      'Reminders, body measurements, coach style and an account wait until they matter.',
    ],
    tryThis: ['Tap a goal, “Looks right” twice, then skip: a plan in four taps.', 'On the plan, tap “a sturdy chair” and add dumbbells.', 'Go easy on knees, then answer “Not sure”.'],
  },
  'workout-controls': {
    title: 'Workout controls',
    intent: 'The shared precision controls, live, in the skin of the selected direction.',
    changed: [
      'Vertical detent weight wheel with jumps, keyboard arrows and a typed fallback.',
      'Primary cue selector, Reschedule sheet, paired actions, in-flow toast with Retry beside the action.',
      'Progress ledger: totals per workout, month, year and all time; trends in Advanced.',
    ],
    tryThis: ['Switch Direction to restyle every control.', 'Save set 2 twice: fail, then Retry.', 'Reschedule to Thursday at 7:30.'],
  },
};

export const GENERIC_NOTE: DesignerNote = {
  title: 'Gallery page',
  intent: 'Fixture-driven page for shared components.',
  changed: [],
  tryThis: [],
};
