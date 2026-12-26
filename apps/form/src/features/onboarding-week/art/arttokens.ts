// Colours and proportions of the onboarding-week artwork. One person, one set of soft props and small
// still pictures, all original. Nothing here is a control or a text colour.

export const artPalette = {
  ink: '#33163F',
  plum: '#4A1D63',
  page: '#FFFAF4',
  marigold: '#FFA928',
  sun: '#FFC53D',
  coral: '#FF6B57',
  pink: '#FF8FB8',
  violet: '#8E5BE8',
  sea: '#18AE9F',
  butter: '#FFE3B0',
  peach: '#FFC9B5',
  white: '#FFFFFF',
} as const;

export const artDefaultTint = artPalette.coral;

/** Fixed colours of the person and the props, in the standard and the easier-to-see look. */
export const artTones = {
  standard: {
    skin: '#B26A45',
    skinFar: '#8E4D31',
    skinShade: '#98553A',
    blush: '#F2745C',
    hair: '#33163F',
    silver: '#CDB9E0',
    trousers: '#4F2069',
    trousersFar: '#351343',
    shoe: '#FFA928',
    shoeFar: '#DB8412',
    sole: '#33163F',
    prop: '#FFC9B5',
    propDeep: '#F0A184',
    propTop: '#FFE3B0',
    tool: '#18AE9F',
    toolFar: '#0F7F78',
    toolLight: '#7FDCD0',
    toolGrip: '#C3ABD8',
    handle: '#33163F',
    band: '#8E5BE8',
    mat: '#CDB2F4',
    matDeep: '#A884E2',
    edge: '#33163F',
    shadow: '#4A1D63',
  },
  clear: {
    skin: '#B26A45',
    skinFar: '#7A3F27',
    skinShade: '#7A3F27',
    blush: '#B26A45',
    hair: '#1E0A28',
    silver: '#1E0A28',
    trousers: '#5B2A7A',
    trousersFar: '#2A0E37',
    shoe: '#FFC53D',
    shoeFar: '#C96F00',
    sole: '#1E0A28',
    prop: '#F3A888',
    propDeep: '#A84B31',
    propTop: '#FFD27A',
    tool: '#1FC2B1',
    toolFar: '#0A5F59',
    toolLight: '#1FC2B1',
    toolGrip: '#EADFF5',
    handle: '#1E0A28',
    band: '#5A21C4',
    mat: '#B58CF2',
    matDeep: '#5A21C4',
    edge: '#1E0A28',
    shadow: '#1E0A28',
  },
} as const;

export type ArtTones = { readonly [K in keyof (typeof artTones)['standard']]: string };

/** Line weights and strengths, in drawing units. */
export const artLines = {
  edge: 2.6,
  sheenStrength: 0.24,
  tie: 2.8,
  face: 1.7,
  faceClear: 2.4,
  sole: 3.2,
  band: 5,
  shadowStrength: 0.13,
  shadowClearStrength: 0.34,
  blushStrength: 0.55,
} as const;
