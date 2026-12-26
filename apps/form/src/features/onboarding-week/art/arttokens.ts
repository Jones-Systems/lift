// Colours and proportions of the onboarding-week artwork. One person, one set of soft props and small
// still pictures, all original. Nothing here is a control or a text colour.

export const artPalette = {
  ink: '#173D37',
  deep: '#1E5A55',
  page: '#FCFBF7',
  honey: '#FFC153',
  sun: '#FFCE5B',
  ember: '#EC8758',
  peach: '#F6B48E',
  water: '#6FA9BE',
  waterDeep: '#5F9CB2',
  waterPale: '#D3E9EC',
  teal: '#4F9F8F',
  leaf: '#93B767',
  butter: '#FFECBC',
  peachPale: '#FBDCC8',
  white: '#FFFFFF',
} as const;

export const artDefaultTint = artPalette.ember;

/** Fixed colours of the person and the props, in the standard and the easier-to-see look. */
export const artTones = {
  standard: {
    skin: '#A9643F',
    skinFar: '#85482D',
    skinShade: '#905134',
    blush: '#EC8758',
    hair: '#173D37',
    silver: '#BFDCDC',
    trousers: '#1E5A55',
    trousersFar: '#123F3A',
    sole: '#173D37',
    prop: '#EBBB97',
    propDeep: '#C98C66',
    propTop: '#FFECBC',
    handle: '#173D37',
    mat: '#8FC8BD',
    matDeep: '#62AC9E',
    edge: '#173D37',
    shadow: '#1E5A55',
  },
  clear: {
    skin: '#A9643F',
    skinFar: '#74391F',
    skinShade: '#74391F',
    blush: '#A9643F',
    hair: '#0A2420',
    silver: '#0A2420',
    trousers: '#0E3B36',
    trousersFar: '#0A2420',
    sole: '#0A2420',
    prop: '#EFB28C',
    propDeep: '#A65A32',
    propTop: '#FFD98A',
    handle: '#0A2420',
    mat: '#8CC7BC',
    matDeep: '#2C7468',
    edge: '#0A2420',
    shadow: '#0A2420',
  },
} as const;

export type ArtTones = { readonly [K in keyof (typeof artTones)['standard']]: string };

/** Line weights and strengths, in drawing units. */
export const artLines = {
  edge: 2.2,
  sheenStrength: 0.2,
  tie: 2.8,
  face: 1.7,
  faceClear: 2.5,
  sole: 3.2,
  band: 5,
  shadowStrength: 0.13,
  shadowClearStrength: 0.34,
  blushStrength: 0.6,
} as const;
