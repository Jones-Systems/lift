// Sizes used only by the workout. Colors, lettering and spacing come from ./tokens, times from ./plan-tokens.
export const K = {
  /** Marks: the exercise, a set, and the set you are on, which is a ring. Smaller when a long workout has to fit. */
  big: 16, bigTight: 12, set: 7, setTight: 5, now: 11, nowTight: 9, /** The least air between two marks before they get smaller. */ gapLeast: 5, hereScale: 1.25,
  /** The middle of a stepper: the number and its unit. */ cell: 58, cellShort: 54,
  /** Room for "00:00" in the rest clock. */ clock: 100,
  /** One rep as a tick, in the list of a long workout. */ tick: 1.5, tickWarm: 2.5, tickPitch: 4, tickHigh: 20,
  /** What stands around the columns of a finished workout, so the columns take the rest. */ aroundFinish: 574, rowsShare: 30,
} as const;
