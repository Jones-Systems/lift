// Visual numbers and colours for the ladybug, its flights and the paper hill it lives on. The drawing itself (paths in
// ladybug units) stays beside the component that draws it.
import type { GradientStops } from '../tokens';
import { friendly } from './tokens';

export const bug = {
  color: {
    shell: friendly.color.coral,
    /** Where the dome catches the light, and its rolled lower edge. */
    shellLight: '#de6c45',
    shellRim: '#b8533a',
    /** The far half of the shell, turned away from the light, so the seam reads. */
    shellFar: friendly.color.coralDeep,
    ink: friendly.color.ink,
    /** Far legs, the far antenna and the joints of the body: the same ink, one paper further back. */
    inkFar: '#456059',
    /** The pale marks behind its head. */
    mark: friendly.color.cut,
    cut: friendly.color.cut,
    wing: '#c3e0e1',
    wingVein: '#5885a0',
    note: friendly.color.sunSoft,
    noteFold: '#ffd282',
    noteSeal: friendly.color.coral,
  },
  opacity: { wing: 0.78, wingBlur: 0.4 },
  /** Pen and cut edge at the size it is seen: a little heavier when small, so fine legs still read at 24 points. */
  line: { fineAt: 64, perPoint: 0.01, heaviest: 1.4, edge: 0.85 },
  /** The size BugFlight draws at before scaling, so a small ladybug and a large one are the same drawing. */
  drawSize: 96,
  /** How far below the top of its layer a flight stays, unless the screen gives a lower ceiling. */
  ceiling: 8,
} as const;

export const hill = {
  color: {
    far: friendly.color.hillFar,
    mid: friendly.color.hillMid,
    near: friendly.color.hillNear,
    cut: friendly.color.cut,
    shade: friendly.color.ink,
    grass: friendly.color.grass,
    leaf: friendly.color.leaf,
    /** Ripe grass heads, and the darker plantain among them. */
    seed: '#cdb98e',
    seedDark: '#a58044',
    /** One small wildflower per step: a buttercup, a field poppy and a cornflower, each with its shaded petals. */
    flowers: [
      { petal: '#ffc153', shaded: '#f5a83c' },
      { petal: '#ec8758', shaded: '#ce6144' },
      { petal: '#5885a0', shaded: '#345e78' },
    ] as const,
  },
  opacity: { shade: 0.07 },
  /** Morning mist behind the hills: words scrolling down fade out before they reach the stems. */
  mist: { reach: 28, stops: [[0, friendly.color.day, 0], [0.5, friendly.color.day, 0.92], [1, friendly.color.day, 1]] as GradientStops },
  edge: 1.5,
  /** Stems bend and come back once, as grass does in a light wind. */
  spring: {
    nod: { stiffness: 110, damping: 12, mass: 1 },
    grow: { stiffness: 120, damping: 20, mass: 1 },
  },
  /** A bud opens slowly enough to be noticed, not to be watched. */
  bloomMs: 520,
} as const;
