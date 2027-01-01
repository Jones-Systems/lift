// ON4 "Questions first": cool white paper, dark text, one slate-blue accent and neutrals. Every visual literal of this
// design lives here. Lettering: Schibsted Grotesk for questions, Atkinson Hyperlegible Next for everything read.
export const color = {
  paper: '#F7F8F8', card: '#FFFFFF', sunk: '#EDF0F1', ink: '#17252C', soft: '#4B5A62', line: '#D5DCDF', edge: '#74838B',
  accent: '#23506A', accentInk: '#1C4359', tint: '#E4EDF2', onAccent: '#FFFFFF', warn: '#8A3324', warnTint: '#F8ECE8', good: '#23506A',
  scrim: 'rgba(23, 37, 44, 0.44)', clear: 'transparent', press: '#DFE6E9', mark: '#B4533C',
} as const;
/** "Easier to see": larger words, stronger edges, darker secondary text. */
export const easy = { scale: 1.2, soft: '#31414A', line: '#8C9AA1', edge: '#4B5A62', accent: '#163F57' } as const;

/** Apple's own sheets and alerts, shown as they look on a phone. Never used for Form's parts. */
export const ios = {
  font: 'System', blue: '#007AFF', green: '#34C759', text: '#000000', soft: '#6C6C70', group: '#F2F2F7', card: '#FFFFFF', line: '#C6C6C8', off: '#E9E9EA', alert: 'rgba(250, 250, 250, 0.98)', health: '#FF2D55',
  radius: 14, row: 10, width: 270, title: 17, body: 13, button: 17, lineTitle: 22, lineBody: 17, hit: 44, toggle: 51, toggleH: 31, knob: 27,
} as const;
/** Facebook's own button values, from Meta's published iOS SDK. */
export const meta = { blue: '#1877F2', white: '#FFFFFF' } as const;

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40 } as const;
export const round = { s: 8, m: 12, l: 16, sheet: 22, full: 999 } as const;
export const size = {
  gutter: 20, header: 52, target: 48, button: 54, field: 52, option: 58, maxWidth: 560, progress: 4, mark: 24, hair: 1, line: 1.5, bold: 2, icon: 22, small: 18,
  still: 148, stillSmall: 76, figure: 400, spot: 30, tile: 104, tileIcon: 44, trayIcon: 34, dialTick: 11, dialHeight: 64, ruler: 40, needle: 3, wave: 84, bar: 4, barGap: 3, bars: 44, barMin: 4, week: 120, signW: 300, signH: 50, signGap: 12, toggle: 52, toggleH: 32, knob: 26, popup: 360,
} as const;
export const see = { off: 0.45, press: 0.7, quiet: 0.6 } as const;

export const font = { head: 'SchibstedGrotesk_600SemiBold', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
/** Roles: [size, line height, family, letter spacing, largest text scale]. */
export const type = {
  hero: [36, 41, font.head, -0.7, 1.3],
  title: [28, 34, font.head, -0.5, 1.4],
  number: [48, 54, font.head, -1, 1.35],
  heading: [20, 26, font.head, -0.2, 1.6],
  option: [18, 23, font.strong, 0, 1.9],
  lead: [18, 26, font.body, 0, 1.9],
  body: [17, 24, font.body, 0, 2],
  strong: [17, 24, font.strong, 0, 2],
  button: [18, 23, font.bold, 0, 1.6],
  field: [18, 25, font.body, 0, 1.6],
  small: [15, 21, font.body, 0, 2],
  smallStrong: [15, 21, font.strong, 0, 2],
  tiny: [13, 17, font.strong, 0, 1.5],
} as const;
export type Role = keyof typeof type;
export const shadow = { dock: '0 -1px 0 rgba(23, 37, 44, 0.08)', sheet: '0 12px 40px rgba(23, 37, 44, 0.22)' } as const;
export const pace = { quick: 140, settle: 220, tick: 80 } as const;
