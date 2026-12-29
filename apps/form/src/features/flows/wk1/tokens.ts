// Every visual value of this flow: a quiet skin, and the light the person stands in.
export const skin = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#48635d', green: '#0b6957', onGreen: '#ffffff', mist: '#e4ecee', mistDeep: '#d3dfe2',
  line: '#d9ded9', onDeep: '#f4f7f5', onDeepSoft: '#c6d6d1', deepControl: '#ffffff24', scrim: '#10292699', clear: '#ffffff00',
} as const;

export const type = { title: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600' } as const;

/** The steps of space between things. */
export const sp = { s4: 4, s6: 6, s8: 8, s9: 9, s10: 10, s12: 12, s14: 14, s16: 16, s18: 18, s20: 20, s22: 22, s24: 24, s26: 26, s28: 28, s34: 34 } as const;

export const k = {
  gutter: 20, target: 48, button: 56, radius: 16, buttonRadius: 28, sheetRadius: 24, bar: 3, hair: 1, pressed: 0.72, stepper: 56, sets: 52,
  /** The small live view: its share of the width, its limits, and height over width. */
  small: { share: 0.33, min: 112, max: 136, tall: 1.16 },
  /** Windows shorter than this get a tighter layout and a plain status bar's worth of space on top. */
  short: 740, shortTop: 18, shortBottom: 12,
} as const;

/** What the person wears, and the light round them. */
export type Look = Readonly<{
  /** The one tone behind the person, and the same tone lit a little, close behind them. */ tone: string; glow: string;
  skin: string; lip: string; hair: string; face: string; top: string; trim: string; shorts: string; sock: string; shoe: string; sole: string;
  /** What a colour turns into where the light does not reach. */ shadeTint: string; rim: string; /** The shadow on the floor. */ shadow: string; shade: number;
  steel: string; plate: string; plateInner: string; bench: string;
}>;
const clothes = {
  skin: '#c08d6e', lip: '#9a5f4e', hair: '#3a302c', face: '#2b2422', top: '#8fa6a8', trim: '#7d9597', shorts: '#34474d', sock: '#d9ddd9', shoe: '#55666a', sole: '#d9ddd9',
  shadeTint: '#8a8791', steel: '#c3cccd', plate: '#3f5055', plateInner: '#52656a', bench: '#4a5b60',
} as const;
/** Deep while the movement fills the screen; quiet daylight once it steps aside. */
export const looks: { large: Look; small: Look } = {
  large: { ...clothes, tone: '#1c4540', glow: '#2f625b', rim: '#9dbdb6', shadow: '#0a2420', shade: 0.5 },
  small: { ...clothes, tone: '#dbe5e7', glow: '#ecf2f3', rim: '#ffffff', shadow: '#274148', shade: 0.28 },
};

const part = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
const mixHex = (a: string, b: string, at: number): string => `#${[1, 3, 5].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * at).toString(16).padStart(2, '0')).join('')}`;
/** The light part way from large (0) to small (1). */
export function lookAtShare(p: number): Look {
  const { large: a, small: b } = looks; if (p <= 0) return a; if (p >= 1) return b;
  return { ...b, tone: mixHex(a.tone, b.tone, p), glow: mixHex(a.glow, b.glow, p), rim: mixHex(a.rim, b.rim, p), shadow: mixHex(a.shadow, b.shadow, p), shade: a.shade + (b.shade - a.shade) * p };
}
