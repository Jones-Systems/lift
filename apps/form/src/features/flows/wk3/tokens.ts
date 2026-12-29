// Every visual value of this flow. The whole screen takes one quiet tone for each step, so a change is seen from across a room.
export type ToneId = 'wait' | 'lower' | 'press' | 'finish';
type Tone = { room: string; ink: string; /** Steps that are not now, and small notes. */ soft: string; /** Buttons that lie on the room. */ quiet: string; /** The log button. */ log: string; onLog: string; /** A switch that is on. */ on: string; onKnob: string; off: string };
export const tone: Record<ToneId, Tone> = {
  wait: { room: '#e4ecee', ink: '#193d38', soft: '#48635f', quiet: '#fcfbf7', log: '#193d38', onLog: '#fcfbf7', on: '#0b6957', onKnob: '#fcfbf7', off: '#7b918d' },
  lower: { room: '#193d38', ink: '#fcfbf7', soft: '#b5c8c4', quiet: '#2d514c', log: '#2d514c', onLog: '#fcfbf7', on: '#fcfbf7', onKnob: '#193d38', off: '#4a706a' },
  press: { room: '#0b6957', ink: '#fcfbf7', soft: '#c6dfd8', quiet: '#085546', log: '#085546', onLog: '#fcfbf7', on: '#fcfbf7', onKnob: '#0b6957', off: '#3d8c7b' },
  finish: { room: '#fcfbf7', ink: '#193d38', soft: '#48635f', quiet: '#e4ecee', log: '#0b6957', onLog: '#fcfbf7', on: '#0b6957', onKnob: '#fcfbf7', off: '#7b918d' },
};
export const font = { cue: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
/** Size, line height and how far large text may take it. The cue is already as large as the screen allows. */
export const type = {
  title: [40, 44, 1.4], button: [23, 28, 1.5], name: [19, 24, 1.5], body: [18, 25, 2.35], step: [18, 24, 1.22], hint: [18, 24, 1.45], pill: [16, 21, 1.3], side: [18, 24, 1.22], sub: [16, 21, 1.6], note: [16, 21, 2], number: [44, 50, 1.3], count: [84, 84, 1], credit: [11, 14, 1.3],
} as const;
export const z = {
  gutter: 24, gutterSmall: 20, side: 0.12, gap: 8, gapSmall: 4, gapBig: 16, gapHuge: 28, target: 48, pill: 24, pillPad: 16, stepPad: 13, bar: 80, barRadius: 26, change: 100, stepper: 60, chip: 64, row: 64,
  rise: 0.03, figure: 0.225, figureLeast: 140, topLeast: 14, bottomLeast: 12, cueMax: 104, cueLeast: 40, cueLine: 1.02, clock: 132, clockLarge: 92, /** From this text size on, the picture gives its place to the words. */ large: 1.4, pressed: 0.72, arrive: 14, none: 0, one: 1, creditHigh: 22, switchWide: 56, switchHigh: 34, knob: 26, knobGap: 4, miniWide: 38, miniHigh: 22, miniKnob: 16, miniGap: 3, max: 480, tight: -0.02,
} as const;
/** The room changes tone, then holds still. */
export const move = { toneMs: 260, cueMs: 260, /** A second tap this soon after a change is a slip, not a request. */ slipMs: 350, slipAfterLogMs: 900 } as const;
