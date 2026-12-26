// Grounded Outdoors: a day on the trail. Every visual value of the T4 theme lives here.
export const c = {
  day: '#FBF7EA', dayDeep: '#F1EAD3', dawn: '#FBE7B4', glow: '#FFF3D2', mist: '#E3EAD2', sage: '#C9D6B4', moss: '#8BA27C', fern: '#5C7F5E', forest: '#2D4A3C', pine: '#1F3A2E', night: '#172C23',
  ochre: '#EBBE66', ochreDeep: '#C8923A', sun: '#F3C04E', clay: '#BF5B34', clayPale: '#F6DAC6', lake: '#4F8795', lakePale: '#CFE2E2', stone: '#A59F8B', bark: '#7A5636',
  ink: '#25382E', soft: '#4A5A49', onForest: '#FBF7EA', onForestSoft: '#DCE7D0', line: '#CFCBB2', shade: 'rgba(31, 58, 46, 0.16)', scrim: 'rgba(23, 44, 35, 0.5)', clear: 'transparent', problem: '#A3321F',
  skin: '#C98F62', skinFar: '#A9764F', jacket: '#D9953F', jacketDeep: '#B87625', trousers: '#33564A', trousersFar: '#24433A', boot: '#4B3527', wool: '#B4502D',
} as const;

export const font = { regular: 'T4Park500', medium: 'T4Park600', bold: 'T4Park700', heavy: 'T4Park800' } as const;
/** National Park is the lettering of routed wooden trail signs. Nothing is smaller than 14. */
export const type = {
  hero: { fontFamily: font.heavy, fontSize: 34, lineHeight: 38, letterSpacing: -0.4 },
  title: { fontFamily: font.heavy, fontSize: 27, lineHeight: 31, letterSpacing: -0.2 },
  heading: { fontFamily: font.bold, fontSize: 21, lineHeight: 26, letterSpacing: 0 },
  figure: { fontFamily: font.heavy, fontSize: 58, lineHeight: 60, letterSpacing: -1.2 },
  number: { fontFamily: font.heavy, fontSize: 32, lineHeight: 36, letterSpacing: -0.4 },
  body: { fontFamily: font.regular, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  strong: { fontFamily: font.bold, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  button: { fontFamily: font.heavy, fontSize: 19, lineHeight: 24, letterSpacing: 0.1 },
  note: { fontFamily: font.regular, fontSize: 15, lineHeight: 20, letterSpacing: 0.1 },
  noteStrong: { fontFamily: font.bold, fontSize: 15, lineHeight: 20, letterSpacing: 0.1 },
  tab: { fontFamily: font.bold, fontSize: 14, lineHeight: 17, letterSpacing: 0.1 },
  /** The five tab bar labels: one line each, whatever the text size. */
  nav: { fontFamily: font.bold, fontSize: 14, lineHeight: 17, letterSpacing: 0.1 },
} as const;
export type Role = keyof typeof type;
/** Largest growth per role when a person asks for bigger text; body roles are never capped. */
export const growth: Partial<Record<Role, number>> = { hero: 1.4, title: 1.5, heading: 1.65, figure: 1.3, number: 1.45, tab: 1.3, nav: 1.12 };

export const sp = { 2: 2, 4: 4, 6: 6, 8: 8, 10: 10, 12: 12, 14: 14, 16: 16, 18: 18, 20: 20, 24: 24, 28: 28, 32: 32, 40: 40, 48: 48, 56: 56, 64: 64, 72: 72 } as const;
export const size = { gutter: 20, touch: 48, button: 60, tabBar: 78, round: 999, hair: 1, line: 2, topTall: 58, topShort: 12, bottomTall: 28, bottomShort: 8, sheetMax: '90%', crest: 22, dim: 0.45, sun: 38, scene: 300, restClock: 92, words: '56%', half: '50%', said: '86%' } as const;

/** T4 moves like weather and walking: slow, level, no bounce. Things come up over the ridge, or draw themselves along a trail. */
export const motion = { rise: 620, drift: 900, trail: 1100, stagger: 90, travel: 40, step: 260, curve: [0.16, 0.84, 0.3, 1] } as const;
