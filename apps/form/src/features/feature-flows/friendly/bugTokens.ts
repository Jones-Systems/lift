// Visual numbers and colours for the ladybug, its flights and the paper hill it lives on. The drawing itself (paths in
// ladybug units) stays beside the component that draws it.
import { friendly } from './tokens';

export const bug = {
  color: {
    shell: friendly.color.coral,
    /** The far half of the shell, turned away from the light, so the seam reads. */
    shellFar: '#c94a32',
    ink: friendly.color.ink,
    /** Belly and far legs: the same ink, one paper further back. */
    inkFar: '#3a5c55',
    eye: friendly.color.cut,
    cut: friendly.color.cut,
    blush: '#f2907a',
    tongue: friendly.color.coral,
    wing: '#aadde4',
    wingVein: friendly.color.white,
    note: friendly.color.sunSoft,
    noteFold: '#fbdf9f',
    noteCorner: friendly.color.coral,
  },
  opacity: { wing: 0.82, shadow: 0.55 },
  /** Cut edge in ladybug units: thicker on a small ladybug, so the paper still reads. */
  edge: { small: 1.9, regular: 1.5, smallBelow: 60 },
  /** The size BugFlight draws at before scaling, so a small ladybug and a large one are the same drawing. */
  drawSize: 96,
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
    /** One flower per step: its petals and its middle. */
    flowers: [
      { petal: friendly.color.sun, heart: friendly.color.coral },
      { petal: '#ee8f7a', heart: friendly.color.sunSoft },
      { petal: '#7fabc8', heart: friendly.color.sun },
    ] as const,
  },
  opacity: { shade: 0.07 },
  edge: 1.5,
  /** Loose springs for plants: they swing past and settle, which paper furniture never does. */
  spring: {
    nod: { stiffness: 150, damping: 9, mass: 1 },
    grow: { stiffness: 210, damping: 15, mass: 1 },
    bloom: { stiffness: 190, damping: 13, mass: 1 },
  },
} as const;
