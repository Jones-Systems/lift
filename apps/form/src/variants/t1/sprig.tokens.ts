import { StyleSheet } from 'react-native';
import { c } from './tokens';

/** Pressed flowers: earth pigments that have lost their shine, with every petal veined. Each exercise keeps its own. */
export const bloom = {
  species: [
    { petals: 6, shape: 'round', tone: '#A84C3D', deep: '#974235', vein: '#783127', heart: '#5E3A2C', dust: '#D3A85C' },
    { petals: 11, shape: 'long', tone: '#CDA04A', deep: '#BC8E3C', vein: '#94692A', heart: '#5A3C28', dust: '#8A5A34' },
    { petals: 5, shape: 'notch', tone: '#CF9C8E', deep: '#C18B7D', vein: '#99604F', heart: '#C9A057', dust: '#8F5A48' },
    { petals: 9, shape: 'strap', tone: '#8BA2B0', deep: '#7A93A3', vein: '#54707F', heart: '#4F6876', dust: '#D8C48E' },
    { petals: 5, shape: 'round', tone: '#A3859A', deep: '#937489', vein: '#6D5067', heart: '#6D5067', dust: '#DCC58E' },
    { petals: 8, shape: 'notch', tone: '#E3D0A6', deep: '#D7C192', vein: '#AB915C', heart: '#A8783A', dust: '#7A5A30' },
  ],
  stem: '#5E8265', stemQuiet: '#C3D0B8', sepal: '#6D8C6C', leafTones: ['#66886A', '#93AB87', '#7C9A76'], leafLine: '#E3EADB', leafShade: '#22302A', leafShadeFaint: 0.13,
  bud: '#A9BD9E', budNow: '#A84C3D', halo: '#EFE2BF', edgeWidth: 0.7, petalVein: 0.95, veinWidth: 1.1, stemWidth: 2.4, glowMs: 1000,
} as const;
export type Species = (typeof bloom.species)[number];

export const sprigSize = {
  tall: { height: 86, stem: 58, lift: 31, bloom: 46, leaf: 23, bud: 13, wave: 4 },
  short: { height: 68, stem: 47, lift: 25, bloom: 38, leaf: 19, bud: 12, wave: 3 },
  cell: 50, gutter: 16, sway: 5,
} as const;

export const sprig = StyleSheet.create({
  bar: { overflow: 'visible' },
  free: { position: 'absolute' },
  touch: { position: 'absolute', top: 0, bottom: 0, minWidth: 48 },
  pressed: { opacity: 0.6 },
});
