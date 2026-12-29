// Every visual value of the ten workout versions lives here, named by its size: distances, corners, sizes, places, strengths and
// the few colors that are not part of a theme. The themes themselves are in theme.ts.

/** Gaps, padding and margins. */
export const space = { s2: 2, s3: 3, s4: 4, s6: 6, s7: 7, s8: 8, s10: 10, s11: 11, s12: 12, s14: 14, s16: 16, s18: 18, s20: 20, s22: 22, s28: 28, s30: 30, s44: 44 } as const;
/** Corners. */
export const radius = { s1: 1, s2: 2, s3: 3, s4: 4, s5: 5, s6: 6, s8: 8, s14: 14, s16: 16, s18: 18, s20: 20, s22: 22, s23: 23, s24: 24, s26: 26, s28: 28, s29: 29, s32: 32, s34: 34, s40: 40, s44: 44 } as const;
/** Widths and heights. */
export const size = { s2: 2, s4: 4, s6: 6, s8: 8, s12: 12, s14: 14, s20: 20, s22: 22, s26: 26, s28: 28, s32: 32, s42: 42, s44: 44, s46: 46, s48: 48, s52: 52, s56: 56, s58: 58, s60: 60, s68: 68, s72: 72, s76: 76, s78: 78, s82: 82, s88: 88, s92: 92, s96: 96, s100: 100, s104: 104, s108: 108, s120: 120, s124: 124, s126: 126, s128: 128, s130: 130, s140: 140, s158: 158, s164: 164, s170: 170, s172: 172, s190: 190, s200: 200, s210: 210, s216: 216, s220: 220, s300: 300, s440: 440, s956: 956 } as const;
/** Distances from an edge for things that sit over the movement. */
export const at = { s7: 7, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s18: 18, s20: 20, s40: 40, s68: 68, s70: 70 } as const;
/** Shares of the room. */
export const share = { p46: '46%', p50: '50%', p52: '52%', p66: '66%', p80: '80%', p82: '82%', p86: '86%' } as const;
/** Line widths. */
export const stroke = { s1_5: 1.5, s2: 2 } as const;
/** How strong faded things look. */
export const fade = { s0_42: 0.42, s0_7: 0.7, s0_72: 0.72 } as const;
/** The dimmed page behind a panel, the glass over the movement, and the shirt in each look. */
export const tone = { scrim: 'rgba(28,45,59,0.26)', topSteel: '#8fa3b3', topInstrument: '#a7b6c2', glass84: 'rgba(255,255,255,0.84)', glass82: 'rgba(255,255,255,0.82)', glass88: 'rgba(255,255,255,0.88)', topPorcelain: '#dfe6eb', topField: '#5f7f99' } as const;
