// Measures for the plan and the way into the first workout.
export const plan = {
  big: 0.8, name: 0.64, so: 0.74, leading: 1.14,
  peek: 30, panelGap: 12, panelRadius: 42, panelPad: 18, panelLift: 4,
  bubbleRadius: 26, tail: 22, thing: 92, thingSmall: 72, thingLift: -22,
  arrow: 46,
  spot: 100, spotFigure: 116, spotSmall: 78, spotSmallFigure: 92,
  step: 42, stepGap: 6, stepRadius: 16, stepPad: 8,
  badgeRadius: 16, badgePad: 12, badgeTilt: '-2deg',
  show: 0.68, showMax: 280, showPair: 0.67, disc: 0.86,
  cue: 38,
  setWidth: 84, setHeight: 88, setRadius: 28, setNumber: 0.74,
  rowGap: 18,
  half: 0.5,
  noteRadius: 28,
} as const;

export const ready = {
  hero: 0.78, heroSmall: 0.42, heroMax: 310, heroTall: 0.36, heroShort: 0.25, heroSink: 0.05,
  bell: 64,
  tryRadius: 48, tryMin: 124, tryFigure: 128, tryLift: -26, tryPad: 20,
  stage: 0.6, stageTall: 0.33,
  countWide: 0.62, countMax: 190, countLead: 0.9, countWords: 0.16,
  done: 160, doneSmall: 128, doneWords: 1.16,
  ringMs: 620, ringTo: 1.55, ring: 10,
  /** The celebration: rounds of colour opening one after another, and where the objects land (share of the round). */
  irisMs: 640, irisStep: 110, rounds: [1, 0.82, 0.64, 0.46],
  middle: '50%',
  cheer: 0.62, cheerDrop: 0.13,
  hopThing: 66, hopHeight: 26, hopMs: 210, hopStep: 90,
  land: [[-0.95, 0.12], [-0.68, -0.66], [0.95, 0.12], [0.68, -0.66], [-0.66, 0.74], [0.66, 0.74]],
  listFigure: 72, listSpot: 64,
  choice: 88,
} as const;
