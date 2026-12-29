// Every colour, size and duration of the two-sided set panel. Nothing else in this folder holds a visual value.
export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4a635f', faint: '#a9b7b4', green: '#0b6957', greenDown: '#085043', onGreen: '#ffffff',
  quiet: '#e4ecee', quietDown: '#d5e0e3',
  /** The side with the movement: a light, cool tone that gets a little deeper while you rest. */ move: '#dbe5e7', moveRest: '#c8d6da', moveDown: '#c5d2d5',
  /** The side with the cues. */ cues: '#193d38', cuesText: '#f7f6f0', cuesSoft: '#b9cbc6', cuesDown: '#24504a',
} as const;

export const font = { body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', title: 'Bricolage700' } as const;

/** Type sizes: [size, line height]. */
export const type = {
  small: [15, 20], body: [17, 24], lead: [20, 26], cue: [31, 36], cueTight: [23, 28], title: [28, 32], big: [36, 40], number: [32, 40], button: [19, 24],
} as const;

export const size = {
  gutter: 16, gap: 8, wide: 24, target: 48, header: 52, strip: 74, status: 48, chip: 62, stepper: 72, button: 58, buttonRadius: 29, panel: 28, chipRadius: 18, icon: 24,
  leastPanel: 250, thumb: 56, column: 520, chipLeast: 104, tight: 330, stroke: 2, rowGap: 28,
} as const;

/** How the panel turns. `sure` is the share of a full turn after which letting go finishes it. */
export const turn = { ms: 440, backMs: 260, sure: 0.18, flick: 0.35, slop: 9, perspective: 1300, dip: 0.965 } as const;

/** The person in plain training clothes, lit evenly. */
export const person = {
  skin: '#c69474', hair: '#3a3331', face: '#2c2725', top: '#5f7a83', shorts: '#2e4349', seam: '#4b636b', sock: '#c9d0cf', shoe: '#37494e', sole: '#7f8d90',
  shade: '#a9a4a6', shadow: '#1d3a40', depth: 0.2, steel: '#c3cdd0', plate: '#33474d', plateInner: '#52686e', bench: '#3b5056', muscle: '#5f7a83',
} as const;
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' } as const;

/** Room for the phone's own clock and home bar. */
export const insets = { tallFrom: 780, tall: { top: 54, bottom: 30 }, short: { top: 22, bottom: 12 } } as const;
/** `&text=large`: the size many older people set their phone to. */
export const textScale = 1.35;
