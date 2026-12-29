// Sizes that belong to the plan pages: the week, exercise rows, an opened exercise and the workouts ahead.
export const g = {
  week: { mark: 22, icon: 14, dot: 8, ring: 2, most: 1.5 },
  row: { high: 74, thumb: 58, mark: 9, gap: 4, tick: 22, check: 14 },
  show: { share: 0.56, most: 220, /** Someone lying down gets more of the width, with the sets below. */ low: 0.86, lowMost: 300, /** Room in the edge of the row above, for a head or foot that rises when the person is turned. */ lift: 14, cue: 7, /** Part of the way through opening, when the small picture is gone and the name may move. */ clear: 0.45 },
  /** How much of the figure's square stays empty over its highest point, for each exercise. */
  empty: {
    squat: 0.02, goblet: 0.02, hinge: 0.02, curl: 0.02, stand: 0.02, calf: 0, wallpush: 0, split: 0.05, overhead: 0.05,
    row: 0.22, press: 0.51, push: 0.57, deadbug: 0.58, bridge: 0.63, plank: 0.71,
  },
  ahead: { thumb: 44, row: 56, closed: 86 },
  pick: { thumb: 64, row: 76 },
  move: { share: 25, dot: 6 },
} as const;
