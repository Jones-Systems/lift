// Measures for the plan and the way into the first workout.
export const plan = {
  slimPeek: 14, slimThing: 48, slimPad: 12, slimRadius: 34, opens: 32, opensMark: 20,
  cellGap: 12, cellWidth: '49%', wholeWidth: '100%', cellSpot: 90, cellFigure: 104, cellSpotSmall: 78, cellFigureSmall: 90,
  waiting: 0.56, waitingMax: 240, waitingTall: 0.25, waitingChair: 0.86, waitingMug: 0.34, waitingMugIn: 0.02,
  big: 0.8, name: 0.64, so: 0.74, leading: 1.14,
  peek: 30, panelGap: 12, panelRadius: 42, panelPad: 16, panelLift: 4,
  bubbleRadius: 26, tail: 18, thing: 80, thingSmall: 68, thingLift: -14,
  arrow: 46,
  spot: 100, spotFigure: 116, spotSmall: 78, spotSmallFigure: 92, mainGrow: 1.16, mainGrowSmall: 1.1,
  step: 42, stepGap: 6, stepRadius: 16, stepPad: 8,
  badgeRadius: 16, badgePad: 12,
  show: 0.68, showMax: 280, showPair: 0.55, stillPair: 0.42, disc: 0.86,
  cue: 38,
  setWidth: 84, setHeight: 88, setRadius: 28, setNumber: 0.74,
  rowGap: 18,
  half: 0.5,
  noteRadius: 28,
} as const;

export const ready = {
  hero: 0.96, heroMax: 380, heroTall: 0.42, heroMid: 0.3, heroShort: 0.23,
  bell: 64,
  tryRadius: 48, tryMin: 124, tryPad: 20,
  /** Trying one move: the figure almost page-wide, then the table with the count and the button on it. */
  stage: 0.86, stageTall: 0.375, stageShort: 0.29, stageSmall: 0.26,
  count: 0.8, countSmall: 0.56, countLead: 0.92, countRing: 11, countGap: 0.17,
  done: 164, doneSmall: 116, doneWords: 1.1,
  landMs: 400,
  ringMs: 520, ringTo: 1.14, ring: 8,
  tableCurve: 44, tableJoin: -1, thingsUp: -62, thing: 78, thingSmall: 52, markWide: 0.7, markTall: 0.14, markShade: 0.16,
  /** The celebration: rounds of colour opening one after another, and where the objects land (share of the round). */
  irisMs: 640, irisStep: 110, rounds: [1, 0.82, 0.64, 0.46],
  middle: '50%',
  cheer: 0.67, cheerDrop: 0.1,
  settle: 0.24, settleFrom: 1.18, settleWait: 420, settleStep: 160,
  land: [[-0.78, 0.62], [0.78, 0.62]],
  /** The path through the workout: stops stand left and right of a wide ribbon. */
  stop: 84, stopSmall: 74, stopsMany: 5, stopSpot: 0.84, stopStep: 44, stopGap: 4, ribbon: 26, trailEvening: '#3C6153',
  /** The calendar page and the bell hung on it. */
  calendar: 0.84, calRadius: 30, calBack: '2deg', calBand: 10, calDay: 1.4, calDrop: 6,
  date: 38, hole: 14, holeTall: 26, holeUp: -13, bellHang: 84, bellRight: -22, bellLow: -66, bellSmall: 60, bellHigh: -26, swing: 12,
  choice: 92, choiceSmall: 62,
  /** The closing page: the sun or the moon coming up behind the table. */
  sky: 0.9, skyShort: 0.42, skySink: -0.3, rise: 90,
} as const;
