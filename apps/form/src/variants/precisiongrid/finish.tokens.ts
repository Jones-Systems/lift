// Measurements and movement of the finish: a sunflower of dots around a figure with its arms up.
export const FINISH = {
  /** Turning each dot by the golden angle packs them evenly at every size. */
  turn: 137.508, ring: 0.63, inner: 0.7, spread: 20, edge: 6,
  /** Sizes as a share of the room each dot has. */
  setDot: 1.25, kiloDot: 0.82, kiloLeast: 0.5,
  /** Kilos for one dot; larger for heavy days, so there are never too many dots. */
  kilos: [10, 20, 25, 50, 100, 200, 500], mostKiloDots: 84,
  fly: 900, flyStep: 9, afterSets: 260, back: 1.4,
  rippleFirst: 1700, ripple: 1500, rippleEvery: 2600, ripples: 4, rippleWide: 0.13, rippleLift: 0.75, ripplePush: 7, rippleOver: 1.35,
  figure: 0.58, figureDrop: 0.03, field: 392, fieldSmall: 236,
} as const;
