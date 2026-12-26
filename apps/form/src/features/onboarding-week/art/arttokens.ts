// Colours and proportions of the onboarding-week artwork. Two people, their equipment and a few small still
// pictures, all original. Nothing here is a control or a text colour.

export const artPalette = {
  ink: '#173D37',
  ochre: '#D4A04A',
  clay: '#C06F4C',
  sage: '#5C8E80',
  slate: '#6690A3',
  olive: '#83945A',
  white: '#FFFFFF',
} as const;

export const artDefaultTint = artPalette.clay;

/** Fixed colours of the person and the props, in the standard and the easier-to-see look. */
export const artTones = {
  standard: {
    skin: '#9A6043',
    skinFar: '#7C4A32',
    skinShade: '#83503A',
    hair: '#26302D',
    strand: '#5A6864',
    trousers: '#2E514B',
    trousersFar: '#1E3A35',
    seam: '#1E3A35',
    shoe: '#5A463A',
    shoeFar: '#443429',
    sole: '#CDC1AA',
    face: '#33241C',
    prop: '#C0A07C',
    propDeep: '#92714F',
    propTop: '#E3D8C2',
    cabinet: '#DCD2BE',
    iron: '#66756F',
    stone: '#CFC9B9',
    stoneDeep: '#9F9A8A',
    stoneTop: '#E2DDCE',
    grass: '#83945A',
    mat: '#8DAA9E',
    glass: '#BBCDD0',
    wall: '#E8E0CF',
    metal: '#38474A',
    metalFar: '#5E6E70',
    bar: '#98A3A0',
    edge: '#173D37',
    shadow: '#173D37',
  },
  clear: {
    skin: '#9A6043',
    skinFar: '#693C27',
    skinShade: '#693C27',
    hair: '#14201D',
    strand: '#14201D',
    trousers: '#1B4640',
    trousersFar: '#0E2B27',
    seam: '#0E2B27',
    shoe: '#4A372B',
    shoeFar: '#33251C',
    sole: '#F3ECDC',
    face: '#14100D',
    prop: '#D0A97D',
    propDeep: '#7B5836',
    propTop: '#F0E6D1',
    cabinet: '#E6DCC7',
    iron: '#4B5C56',
    stone: '#D6D0BF',
    stoneDeep: '#6E6A5A',
    stoneTop: '#F0ECDF',
    grass: '#657A3A',
    mat: '#7FA394',
    glass: '#C9DADD',
    wall: '#F0E8D7',
    metal: '#1F2C2E',
    metalFar: '#46575A',
    bar: '#C9D1CE',
    edge: '#10201D',
    shadow: '#10201D',
  },
} as const;

/** The second person, a generation older: silver hair and a lighter skin. Everything else is shared. */
export const olderTones = {
  standard: { skin: '#CB9A78', skinFar: '#A9785A', skinShade: '#B58464', hair: '#9AA4A0', strand: '#AAB2AE' },
  clear: { skin: '#D3A07C', skinFar: '#97664A', skinShade: '#97664A', hair: '#BCC5C1', strand: '#CBD2CF' },
} as const;

export type ArtTones = { readonly [K in keyof (typeof artTones)['standard']]: string };

/** Line weights and strengths, in drawing units. */
export const artLines = {
  edge: 1.6,
  seam: 1,
  seamStrength: 0.55,
  strand: 0.8,
  ear: 1.2,
  face: 0.95,
  faceClear: 1.35,
  sole: 2.6,
  band: 3.2,
  marks: 2.4,
  shadowStrength: 0.12,
  shadowClearStrength: 0.3,
} as const;
