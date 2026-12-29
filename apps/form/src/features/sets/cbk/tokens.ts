// Every measure this set of ten uses, by name. Colors, faces and the three styles are in skin.ts; text sizes are asked for where the text is.
/** Room between and inside things. */
export const gaps = { s1: 1, s2: 2, s3: 3, s4: 4, s5: 5, s6: 6, s7: 7, s8: 8, s9: 9, s10: 10, s12: 12, s14: 14, s16: 16, s18: 18, s20: 20, s22: 22, s26: 26 } as const;
/** Corners. */
export const radii = { s3: 3, s4: 4, s7: 7, s13: 13, s14: 14, s15: 15, s16: 16, s18: 18, s20: 20, s22: 22, s26: 26, s28: 28, s30: 30, s34: 34 } as const;
/** Widths, heights, offsets and the least a target may be. */
export const sizes = { s1h5: 1.5, s4: 4, s6: 6, s7: 7, s9: 9, s14: 14, s18: 18, s26: 26, s30: 30, s32: 32, s36: 36, s44: 44, s46: 46, s48: 48, s50: 50, s52: 52, s54: 54, s56: 56, s58: 58, s66: 66, s70: 70, s74: 74, s96: 96, s102: 102, s104: 104, s124: 124, s128: 128, s151: 151, s158: 158, s176: 176, s188: 188, s190: 190, s194: 194, s236: 236, s244: 244 } as const;
/** Edges and rings. */
export const strokes = { thin: 1.5, line: 2 } as const;
/** How much shows through: pressed, off, or standing back. */
export const fades = { p35: 0.35, p42: 0.42, p60: 0.6, p75: 0.75 } as const;
/** How wide something may grow beside its neighbor. */
export const shares = { most: '88%' } as const;
/** The knob of a switch. */
export const paints = { knob: '#ffffff' } as const;
