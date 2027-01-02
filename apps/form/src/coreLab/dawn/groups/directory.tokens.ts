// Colors and measures for the pages around a group: finding one, joining, managing and safety.
export const door = {
  skies: {
    dawn: { sky: '#d1f0f1', sun: '#ffbd43', far: '#f99b6d', near: '#43998d', ink: '#17524f' },
    pace: { sky: '#b5e4eb', sun: '#ffcf52', far: '#fa7953', near: '#375878', ink: '#13243d' },
    grove: { sky: '#e2ecce', sun: '#f6bb56', far: '#c1c576', near: '#649174', ink: '#214b3f' },
  },
  /** Night is the studio's denim going into deep teal. */
  night: { sky: '#1e4257', moon: '#ffe3a2', star: '#fff0c0', far: '#5b8a9b', near: '#33657a', ink: '#12383d' },
  tide: { sky: '#ffdfb4', sun: '#ec8758', water: '#6fb9ba', deep: '#315977', foam: '#fffef1', light: '#90d6cd', shine: '#fff6c9' },
  art: { ray: '#fff6d8', cloud: '#fffced', path: '#fff0be', snow: '#fff9e9' },
  onHill: '#ffffff', onHillSoft: '#e4f3ec', knob: '#ffffff', trackOff: '#778e87',
  arch: { big: 150, small: 78, pair: 70, side: 48, base: 28 },
  scene: { big: 190, bigShort: 112, bigTall: 176, small: 100, first: 214, firstShort: 88, header: 172, headerShort: 160, step: 112, stepShort: 84, you: 204, youShort: 160, pair: 104, strip: 72, side: 78 },
  face: { big: 54, bigShort: 44, header: 58, headerShort: 48, tiny: 26, side: 32, chat: 36, pick: 58, pickShort: 54, you: 108, youShort: 88, ring: 3, youRing: 4, badge: 24 },
  card: { width: 214, widthShort: 196, wide: 276, letter: 104, letterSmall: 82 },
  crest: 34, slope: 30, crestDrop: 1, half: '50%', aside: '71%', you: '13%',
  go: 40,
  toggle: { width: 58, height: 34, knob: 26, inset: 4, travel: 24 },
  /** Looking for a group: the field, a choice, a result's own small door, and the quiet moon when nothing fits. */
  find: { field: 52, chip: 44, chipX: 14, art: 104, artSmall: 88, scene: 78, sceneLarge: 128, arch: 44, archLarge: 78, none: 112 },
  page: { day: 104, face: 44, mark: 20, half: '48%' },
  write: { height: 132 },
  /** A person's page: the landscape behind them, and round pictures of the groups you share. */
  person: { high: 188, low: 156, small: 88, print: 46, overlap: 12, cheer: 48, heart: 22 },
  reason: 20, sideWidth: 116, spreadSide: 0.24,
} as const;

export const letter = {
  back: '#e2cb98', flap: '#efdcb0', pocket: '#fffaee', fold: '#ead9b4', line: '#fffdf7',
} as const;
