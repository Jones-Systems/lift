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
  onHill: '#ffffff', onHillSoft: '#e4f3ec', knob: '#ffffff', knobLit: '#ffda6d', trackOff: '#8fa49e',
  arch: { big: 150, small: 78, pair: 70, side: 48, base: 28 },
  scene: { big: 190, bigShort: 112, bigTall: 176, small: 112, first: 214, firstShort: 118, header: 172, headerShort: 160, pair: 104, strip: 72, side: 78 },
  face: { big: 54, bigShort: 44, header: 58, headerShort: 48, tiny: 26, side: 32, chat: 36, pick: 58, pickShort: 54, ring: 3, badge: 24 },
  card: { width: 214, widthShort: 196, wide: 276, letter: 104, letterHeight: 80 },
  crest: 34, crestDrop: 1, half: '50%', aside: '71%',
  go: 40, icon: 44,
  toggle: { width: 58, height: 34, knob: 26, inset: 4, travel: 24 },
  reason: 20, sideWidth: 116, spreadSide: 0.24,
} as const;

export const letter = {
  back: '#e9bf72', paper: '#ffe7ad', pocket: '#fbd88d', fold: '#f0c676', flap: '#ffdd97', seal: '#ec8758', line: '#fff8e4',
} as const;
