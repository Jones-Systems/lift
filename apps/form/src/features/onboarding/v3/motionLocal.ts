// Motion constants that no shared token covers yet. Each is local to v3 and has a named home to move to once the
// owning file is editable (the figure lane for the hinge spring; the foundation lane for the others).

/**
 * The paper hinge spring, a copy of `CELEBRATE_SPRING` in `figure/PaperRigSvg.tsx` (stiffness 300, damping 20.4:
 * zeta about 0.59, roughly 10% overshoot, settled by about 0.4 s). Delete this copy once that file exports it
 * as `PAPER_HINGE_SPRING`.
 */
export const READY_HINGE_SPRING = { stiffness: 300, damping: 20.4, mass: 1 } as const;

/** Horizontal travel of a step change, in points. There is no distance token for it. */
export const STEP_TRAVEL = 24;

/** One sweep of a running Building row's indeterminate bar. No duration token fits; not `highlightFade`. */
export const BUILD_SWEEP_MS = 1200;

/** The squat clip length and its opening stand hold, which the rep driver skips (figure/exercises.ts). */
export const CLIP_MS = 3650;
export const CLIP_HOLD_MS = 500;
export const REP_MS = CLIP_MS - CLIP_HOLD_MS;
/** The opening hold as a fraction of the clip. */
export const CLIP_HOLD = CLIP_HOLD_MS / CLIP_MS;
/** The rep driver never plays faster than this while it catches up on taps. */
export const CATCH_UP_SPEED = 2;

/** Welcome plays its rep this long after mount; Equipment's hinge beat starts at `motionDuration.base`. */
export const WELCOME_REP_DELAY_MS = 400;

/** Refusal feedback (shake, wash and warning haptic) is dropped when another fired this recently. */
export const REFUSAL_WINDOW_MS = 1200;
