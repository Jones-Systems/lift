// Measures for the plan and the way into the first workout.
export const plan = {
  slimPeek: 14, slimThing: 48, slimPad: 12, slimRadius: 22, slimOne: 14, opens: 32, opensMark: 20,
  cellGap: 12, cellWidth: '49%', wholeWidth: '100%', cellSpot: 90, cellFigure: 104, cellSpotSmall: 78, cellFigureSmall: 90,
  waiting: 0.56, waitingMax: 240, waitingTall: 0.25, waitingChair: 0.86, waitingMug: 0.34, waitingMugIn: 0.02, seat: 0.72,
  big: 0.8, name: 0.64, so: 0.74, leading: 1.14,
  peek: 30, panelGap: 12, panelRadius: 24, panelPad: 16, panelLift: 4,
  bubbleRadius: 16, tail: 18, thing: 80, thingSmall: 68, thingLift: -14,
  arrow: 46,
  spot: 100, spotFigure: 116, spotSmall: 78, spotSmallFigure: 92, mainGrow: 1.16, mainGrowSmall: 1.1,
  step: 42, stepGap: 6, stepRadius: 12, stepPad: 8,
  badgeRadius: 10, badgePad: 12,
  show: 0.68, showMax: 280, showPair: 0.55, stillPair: 0.42, disc: 0.86,
  cue: 38,
  setWidth: 84, setHeight: 88, setRadius: 18, setNumber: 0.74,
  half: 0.5,
  noteRadius: 18,
} as const;

export const ready = {
  hero: 0.96, heroMax: 380, heroTall: 0.42, heroMid: 0.3, heroShort: 0.23,
  bell: 64,
  tryRadius: 26, tryMin: 124, tryPad: 20,
  /** Trying one move: the figure almost page-wide, then the table with the count and the button on it. */
  stage: 0.86, stageTall: 0.375, stageShort: 0.29, stageSmall: 0.26, stageLeast: 0.21,
  count: 0.8, countSmall: 0.56, countLead: 0.92, countRing: 11, countGap: 0.17, countRingMost: 0.12, tallyWords: 1.5, countFit: 0.46, ofFit: 0.165,
  done: 164, doneSmall: 116, doneWords: 1.1, doneFit: 0.23,
  landMs: 400,
  ringMs: 520, ringTo: 1.14, ring: 8,
  tableCurve: 44, tableJoin: -1, markWide: 0.7, markTall: 0.14, markShade: 0.16,
  /** The finish: how large the ring stands, the figure's share of it, and how long the ring takes to close. */
  finish: 0.84, finishTall: 0.4, finishShort: 0.36, finishFigure: 0.74, finishMs: 460,
  middle: '50%',
  /** The path through the workout: stops stand left and right of a wide ribbon. */
  stop: 84, stopSmall: 74, stopsMany: 5, stopSpot: 0.84, stopStep: 44, stopGap: 4, ribbon: 26, trailEvening: '#3C6153',
  /** The calendar page and the bell hung on it. */
  calendar: 0.84, calRadius: 16, calBand: 10, calDay: 1.4, calLetter: 0.74, calDrop: 6,
  date: 38, hole: 14, holeTall: 26, holeUp: -13, bellHang: 84, bellRight: -22, bellLow: -66, bellSmall: 60, bellHigh: -26, swing: 6,
  choice: 92, choiceSmall: 62,
  /** The closing page: low light behind the table as a half circle, and the things standing in front of it. */
  low: 0.8, lowTall: 0.42, lowShort: 0.36, rise: 22, still: 0.29, stillTall: 0.5, stillShort: 0.44, stillUp: -0.72,
} as const;
