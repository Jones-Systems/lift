// Sizes and timings of the workout screens only. Colours, type and movement come from tokens.ts.
export const W = {
  /** The one enormous shape behind the figure. It always runs off the edge of the screen. */
  giant: 560, giantCompact: 400, giantLeft: 0.02, giantTop: 150, giantTopCompact: 84, giantFrom: 260,
  /** The cream ground the figure stands on: a soft hill across the whole width, flat enough in the middle to lie down on. */
  ground: 'M0 20 C16 5 32 0 50 0 C68 0 84 5 100 20 V21 H0 Z', groundBox: '0 0 100 21', seam: -1, arc: 40, arcCompact: 26, footing: 0.055,
  settle: 46,
  tray: 60, trayCompact: 52, trayPad: 8, segmentMin: 48, markNow: 44, markDone: 34, markNext: 30, badge: 20, badgeIcon: 13, badgeOut: -4,
  dot: 8, dotNow: 18, dotGap: 3,
  figureMin: 120, figureMinLarge: 150, figureSideBySide: 0.44,
  setChip: 52, setChipNow: 148, stepper: 56, stepperIcon: 26, log: 72, logShape: 44,
  holdDelay: 380, holdEvery: 110, tick: 12,
  /** Rest: the ground is as high as the time that is left. Fractions are of the open area between the track and the panel. */
  rest: { figure: 0.4, figureMax: 176, figureRight: 6, heapSize: 56, heapLeft: 20, heapWidth: 0.86, heapHeight: 0.36, footing: 0.055, figureWide: 0.78, heapSunk: 0.84, clear: 14, enter: -0.35, breathe: 7, breathMs: 1900, thudAt: 290, thudMs: 460, thud: 20, fall: 380, peek: 76, peekCompact: 60, peekWide: 112, side: 64, lastSeconds: 5 },
  mat: { out: 10, drop: 9, height: 24 },
  ready: { disc: 340, discRight: -90, discTop: -70, figure: 176, figureCompact: 132, whyWidth: 0.56, plank: 56, plankCompact: 48, plankShape: 30, plankGap: 3, tilt: [-1.4, 1, -0.8, 1.6, -1.2, 0.9] as readonly number[], inset: [12, 0, 6, 4, 34, 14] as readonly number[] },
  howTo: { figure: 210, figureCompact: 130, number: 52 },
  pause: { figure: 190, figureCompact: 120, figureWide: 0.78, plank: 62, tilt: [-1.1, 0.9, -0.8, 1.2] as readonly number[], inset: [0, 18, 6, 30] as readonly number[], icon: 40, footPad: 8 },
} as const;

/** Small, fixed leans so a pile looks dropped rather than measured. */
export const LEAN: readonly number[] = [-4, 3, -2, 5, 2, -5, 4, -3, 1, -4, 5, -1];
