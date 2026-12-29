// The look of this design, in one place: one deep, quiet tone behind everything, a soft window light on the body, cream
// words, and one cream sheet for what is said to you. Brass marks what you can do or try; sage says it went well. Colour
// never carries a meaning alone. Every size and space used in a style comes from here.
export const tone = {
  color: {
    top: '#43564a', mid: '#38493f', low: '#2a3932',
    /** The light behind the body. */ light: '#c3b68f', lightEdge: '#6d7f69',
    cream: '#f7f0e3', soft: '#dde3d5', line: '#7b8d80', faint: '#5d7466',
    brass: '#ecbd7f', sage: '#aed0b6',
    raised: '#476153', raisedPressed: '#53705f',
    /** The sheet, and words on it. */
    sheet: '#f8f2e7', sheetLow: '#ece3d2', ink: '#1e2b26', inkSoft: '#4a5850', inkLine: '#a59f8f', pine: '#24493c', brassInk: '#80500f',
    danger: '#98382a', onDanger: '#fff8f0', dangerSoft: '#f0b3a1',
    main: '#f3dfbd', mainPressed: '#e4c997', shade: '#101a16', scrim: 'rgba(12, 20, 17, 0.62)', clear: 'transparent',
  },
  font: { heading: 'SchibstedGrotesk_600SemiBold', number: 'SchibstedGrotesk_500Medium', body: 'AtkinsonNext400', strong: 'AtkinsonNext600' },
  /** size, line, and the most each kind of text may grow. */
  type: {
    display: { size: 38, line: 44, cap: 1.35 }, title: { size: 27, line: 33, cap: 1.45 }, heading: { size: 20, line: 26, cap: 1.6 },
    body: { size: 17, line: 25, cap: 2.4 }, strong: { size: 17, line: 25, cap: 2.4 }, small: { size: 15.5, line: 22, cap: 2.4 }, label: { size: 14.5, line: 20, cap: 2 },
    number: { size: 27, line: 32, cap: 1.45 }, huge: { size: 60, line: 66, cap: 1.25 },
  },
  tight: -0.4,
  space: { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48 },
  radius: { sheet: 28, soft: 20, pill: 999 },
  target: 48, button: 56, round: 48, hair: 1, edge: 1.5, opacityPressed: 0.72, opacityOff: 0.5,
  shadow: { button: '0 6px 18px rgba(8, 16, 13, 0.28)', sheet: '0 -2px 30px rgba(8, 16, 13, 0.22)' },
  motion: { quickMs: 180, moveMs: 360, lightMs: 900, undoMs: 6000, rise: 64 },
} as const;
export type Kind = keyof typeof tone.type;
