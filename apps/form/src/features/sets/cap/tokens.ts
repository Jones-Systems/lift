// Every measure this set of ten uses, by name. Colours, faces and the three styles are in skin.ts; the text sizes are asked for where the text is.
/** Room between and inside things. */
export const gaps = { s2: 2, s4: 4, s5: 5, s6: 6, s7: 7, s8: 8, s9: 9, s10: 10, s12: 12, s14: 14, s16: 16, s18: 18, s20: 20, s22: 22, s23: 23, s24: 24, s26: 26, s30: 30, s36: 36, s44: 44, s50: 50, s66: 66 } as const;
/** Corners. */
export const radii = { s2: 2, s6: 6, s9: 9, s12: 12, s15: 15, s16: 16, s17: 17, s18: 18, s20: 20, s22: 22, s24: 24, s26: 26, s28: 28, s29: 29, s34: 34, s39: 39 } as const;
/** Widths, heights and the least a target may be. */
export const sizes = { s2: 2, s3: 3, s12: 12, s18: 18, s24: 24, s26: 26, s30: 30, s32: 32, s34: 34, s44: 44, s46: 46, s48: 48, s50: 50, s52: 52, s54: 54, s56: 56, s58: 58, s60: 60, s64: 64, s68: 68, s78: 78, s84: 84, s96: 96, s124: 124, s128: 128, s151: 151, s158: 158, s176: 176, s188: 188, s190: 190, s194: 194, s236: 236, s244: 244 } as const;
/** Edges and rings. */
export const strokes = { thin: 1.5, line: 2, strong: 3 } as const;
/** How much shows through: pressed, off, or standing back. */
export const fades = { p35: 0.35, p55: 0.55, p60: 0.6, p75: 0.75 } as const;
