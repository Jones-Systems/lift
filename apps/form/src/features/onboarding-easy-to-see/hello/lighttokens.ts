// Measures of the three little pages someone chooses a light from.
export const pages = {
  radius: 30, picture: 0.8, disc: 0.74, dip: 0.05, pad: 10, padTop: 12, overlap: 9, leading: 1.14, quiet: 0.9,
  button: 44, ring: 2, ringOn: 5, lift: 12, fan: 5, sink: 10, scaleOn: 1.05, scaleOff: 0.97,
  /** Longest word in the names, in font sizes: when it no longer fits under its page, the names move to lines of their own. */
  word: 4.1, letters: 0.165, compact: 0.66, nameRadius: 18, namePad: 6, nameTop: 10, spring: { damping: 14, stiffness: 170, mass: 0.8 },
  small: 60, smallTick: 28, smallPad: 8,
} as const;
