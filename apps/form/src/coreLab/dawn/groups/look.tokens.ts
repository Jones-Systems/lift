// Everything visual that only the group screens use. Type faces and the reading colors come from the edition's theme.

/** One deep, quiet tone for each group. `deep` fills a screen, `lift` is the light that falls across it. */
export const tones = {
  evergreen: { name: 'Evergreen', deep: '#143f38', lift: '#2b6a5c', mid: '#2f7464', wash: '#f0f2e8', pale: '#dbe6d9', soft: '#a9cdbf' },
  clay: { name: 'Clay', deep: '#552c21', lift: '#8a4f3b', mid: '#96543d', wash: '#f6ede6', pale: '#eedccf', soft: '#e3b9a4' },
  umber: { name: 'Ochre', deep: '#4f3a14', lift: '#86682b', mid: '#8a6a24', wash: '#f7f1e0', pale: '#efe2bf', soft: '#e3c98c' },
  slate: { name: 'Slate', deep: '#2f3440', lift: '#565e70', mid: '#5f687c', wash: '#eeeff1', pale: '#dddfe5', soft: '#bfc5d2' },
  olive: { name: 'Olive', deep: '#383f22', lift: '#646e3f', mid: '#667140', wash: '#f0f1e6', pale: '#e0e3cd', soft: '#c6cda0' },
} as const;
export type ToneId = keyof typeof tones;
export type Tone = typeof tones[ToneId];

export const look = {
  color: {
    /** Blue belongs to the reader. Nothing written by anyone else is ever blue. */
    own: '#285a80', ownInk: '#ffffff', ownSoft: '#cfe0ec', ownPale: '#e6eef4',
    onDeep: '#fbf8f1', onDeepSoft: '#dfe4dc', veil: '#ffffff1f', veilStrong: '#ffffff33', veilLine: '#ffffff4d',
    amber: '#f2c879', amberInk: '#3b2a10', clear: '#ffffff00', card: '#fffefb', heart: '#a8402f', heartPale: '#f6e4dc',
    /** Initials, in five earthy tones that say nothing about the person. */
    faces: ['#8a4b34', '#6b5f2a', '#77592c', '#6a4a68', '#5c5448', '#7a4350', '#4c5a63'],
  },
  s: { hair: 1, line: 1.5, x2: 2, x3: 3, x4: 4, x6: 6, x8: 8, x10: 10, x12: 12, x14: 14, x16: 16, x18: 18, x20: 20, x24: 24, x28: 28, x32: 32, x40: 40, x56: 56, x72: 72 },
  r: { small: 12, tail: 7, bubble: 20, card: 26, sheet: 32, full: 999, column: 7 },
  size: {
    touch: 44, field: 50, button: 54, face: 38, faceSmall: 32, faceTiny: 26, tab: 44, step: 48, still: 72, stillSmall: 56,
    column: 22, columnSlim: 15, groupMin: 76, groupSlim: 64, reps: 20, columnGap: 5, chart: 62, week: 92, weekColumn: 26, switchWidth: 54, switchHeight: 32, knob: 26, swatch: 46, dot: 9,
    dialog: 520, body: 190, bodyShort: 168, setMark: 58, noteMin: 88, session: 190, option: 128, optionSlim: 112, optionWide: 150, bubbleMax: '88%' as const,
  },
  type: {
    page: { fontSize: 32, lineHeight: 37, letterSpacing: -0.8 }, title: { fontSize: 23, lineHeight: 28, letterSpacing: -0.4 },
    head: { fontSize: 19, lineHeight: 25, letterSpacing: -0.1 }, body: { fontSize: 17, lineHeight: 24 }, strong: { fontSize: 17, lineHeight: 23 },
    note: { fontSize: 15, lineHeight: 20 }, small: { fontSize: 15, lineHeight: 19 }, figure: { fontSize: 25, lineHeight: 30, letterSpacing: -0.4 },
  },
  /** Content softens as it slides under what stays put. Web only; native keeps its plain edge. */
  edge: 'linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 14px), transparent 100%)',
  alpha: { faded: 0.5 },
  shadowUp: '0 2px 14px #193d3833',
  shadow: '0 1px 2px #193d380f, 0 6px 18px #193d380d',
} as const;
