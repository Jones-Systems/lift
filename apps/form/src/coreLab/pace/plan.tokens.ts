// Sizes that belong to the plan pages: the week's track, exercise lanes, set steps and the workouts ahead.
export const g = {
  week: { disc: 40, most: 1.35, air: 4, rim: 5, bend: 7, edge: 6, ring: 3, gap: 3 },
  lane: { high: 74, step: 8, most: 5, cap: 62, figure: 68, pop: 4, gap: 5, bleed: 30, tail: 12, corner: 37, tick: 22, mark: 14 },
  roll: { thick: 16 },
  stage: { most: 176, share: 0.47, cue: 9, from: 0.38 },
  set: { wide: 98, base: 82, rise: 5, most: 6 },
  ahead: { wide: 262, most: 1.18, figure: 92, dot: 10, small: 60 },
  pick: { share: 32, least: 92, disc: 92, figure: 86 },
  move: { disc: 44, most: 1.35, share: 25 },
} as const;
