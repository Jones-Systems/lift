// Workout, refined: every visual value of these ten versions. One deep green, the app's own ink and warm paper, and a serif
// for titles. The reading face, the green and the pill buttons are the app's, so the screens stay the same product.
export const c = {
  paper: '#fbf9f3', white: '#fffefb', deep: '#f3efe5', edge: '#e3ddce',
  ink: '#193d38', soft: '#4c6a63', faint: '#c9d3cb',
  accent: '#0b6957', accentDown: '#084f42', onAccent: '#fffefb', wash: '#e6f0eb', washDown: '#d3e4dc',
  sage: '#d3e1d8', sageDeep: '#bfd2c7', mist: '#eef2ee', stone: '#ece6d9', glass: '#fffefbeb',
  clear: '#ffffff00', scrim: '#193d3840',
} as const;

export const f = { serif: 'Newsreader400', serifStrong: 'Newsreader500', italic: 'Newsreader400Italic', text: 'AtkinsonNext400', strong: 'AtkinsonNext600' } as const;

/** Text roles: face, size, line and how far it may grow. */
export const type = {
  display: { fontFamily: f.serifStrong, fontSize: 40, lineHeight: 45, letterSpacing: -0.4, cap: 1.3 },
  title: { fontFamily: f.serifStrong, fontSize: 32, lineHeight: 37, letterSpacing: -0.2, cap: 1.4 },
  head: { fontFamily: f.serifStrong, fontSize: 24, lineHeight: 30, letterSpacing: 0, cap: 1.5 },
  cue: { fontFamily: f.serif, fontSize: 23, lineHeight: 31, letterSpacing: 0, cap: 1.6 },
  italic: { fontFamily: f.italic, fontSize: 20, lineHeight: 28, letterSpacing: 0, cap: 1.6 },
  number: { fontFamily: f.serifStrong, fontSize: 42, lineHeight: 46, letterSpacing: 0, cap: 1.3 },
  huge: { fontFamily: f.serifStrong, fontSize: 128, lineHeight: 132, letterSpacing: -2, cap: 1.1 },
  body: { fontFamily: f.text, fontSize: 17, lineHeight: 25, letterSpacing: 0, cap: 3 },
  strong: { fontFamily: f.strong, fontSize: 17, lineHeight: 24, letterSpacing: 0, cap: 3 },
  note: { fontFamily: f.text, fontSize: 16, lineHeight: 22, letterSpacing: 0, cap: 3 },
} as const;
export type Role = keyof typeof type;

/** How the 3D figure is dressed and lit here: muted clothes on plain paper, no mat colour, no disc, no muscle paint. */
export const figureLook = {
  main: ['#c98f72', '#c98f72', '#c98f72'], help: ['#c98f72', '#c98f72', '#c98f72'], halo: ['#c98f72', '#c98f72'],
  skin: '#c9977b', blush: '#bd8770', hair: '#4a3f3a', face: '#3a302d',
  top: '#8ea39a', trim: '#8ea39a', shorts: '#4b5e60', sock: '#e9e4d8', shoe: '#a9a396', sole: '#efeadf',
  shadeTint: '#a08f86', /** Also the light along the edges, kept low so nothing burns out. */ disc: '#5a564b', shadow: '#5d5a4c', shade: 0.2,
  steel: '#c9cdc8', plate: '#6d7d79', plateInner: '#8b9a95', bench: '#a9b0a8',
} as const;

/** The phone these versions are drawn for, and the room its status bar and home indicator need. */
export const frame = { width: 402, height: 874, widest: 480, tall: 760, top: 56, topSmall: 12, bottom: 26, bottomSmall: 8 } as const;
export const preview = { ax2: 1.94, large: 2.35 } as const;

/** Frosted glass, for the web build. */
export const glass = { backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)', boxShadow: '0 10px 40px #5d5a4c1f' } as object;

/** Sizes in points, by value. */
export const z = { n0_4: 0.4, n0_45: 0.45, n0_5: 0.5, n0_55: 0.55, n0_6: 0.6, n0_8: 0.8, n1_5: 1.5, n2: 2, n4: 4, n5: 5, n6: 6, n8: 8, n10: 10, n12: 12, n14: 14, n15: 15, n16: 16, n18: 18, n20: 20, n22: 22, n24: 24, n26: 26, n28: 28, n30: 30, n32: 32, n40: 40, n44: 44, n48: 48, n50: 50, n52: 52, n54: 54, n56: 56, n60: 60, n62: 62, n72: 72, n76: 76, n80: 80, n84: 84, n88: 88, n90: 90, n92: 92, n96: 96, n100: 100, n104: 104, n112: 112, n124: 124, n176: 176, n180: 180, n200: 200, n210: 210 } as const;
/** Widths and heights in the conversation, as shares of the page. */
export const share = { said: '84%', answer: '92%', panel: '62%' } as const;
