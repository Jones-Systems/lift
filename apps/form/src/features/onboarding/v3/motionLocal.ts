// Motion constants that no shared token covers yet. Each is local to v3 and has a named home to move to once the
// owning file is editable (the figure lane for the hinge spring; the foundation lane for the others).

/** Horizontal travel of a step change, in points. There is no distance token for it. */
export const STEP_TRAVEL = 24;

/** One sweep of a running Building row's indeterminate bar. No duration token fits; not `highlightFade`. */
export const BUILD_SWEEP_MS = 1200;

/** The squat clip length and its opening stand hold, which the Try rep driver skips (figure/exercises/squat.json). */
export const CLIP_MS = 3650;
export const CLIP_HOLD_MS = 500;
export const REP_MS = CLIP_MS - CLIP_HOLD_MS;
/** The opening hold as a fraction of the clip. */
export const CLIP_HOLD = CLIP_HOLD_MS / CLIP_MS;
/** The rep driver never plays faster than this while it catches up on taps. */
export const CATCH_UP_SPEED = 2;

/** Welcome plays its rep this long after mount; Equipment's hinge beat starts at `motionDuration.base`. */
export const WELCOME_REP_DELAY_MS = 400;

/** A logged practice rep sends a ring out from its dot to this scale of the dot, fading as it goes. */
export const REP_RING_SCALE = 1.7;

/** Holding a Body stepper repeats it after `motionDuration.page`, then every this many milliseconds. */
export const STEP_REPEAT_MS = 110;
/** A held stepper fires its selection haptic for this many steps, then repeats silently (motion.ts haptic rule). */
export const STEP_REPEAT_HAPTICS = 3;

/** Refusal feedback (shake, wash and warning haptic) is dropped when another fired this recently. */
export const REFUSAL_WINDOW_MS = 1200;
