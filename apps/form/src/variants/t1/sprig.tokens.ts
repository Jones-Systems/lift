import { StyleSheet } from 'react-native';
import { c } from './tokens';

/** Petals, leaves and stems. Each exercise keeps its own flower from the first bud to the pressed page. */
export const bloom = {
  species: [
    { petals: 6, shape: 'round', tone: c.clay, deep: '#A9533A', heart: c.sun },
    { petals: 9, shape: 'long', tone: c.sun, deep: '#D9A23F', heart: '#8A4A2E' },
    { petals: 5, shape: 'notch', tone: '#E3A088', deep: '#C97C62', heart: c.sun },
    { petals: 7, shape: 'long', tone: '#7F9FB4', deep: '#5D7F95', heart: c.sun },
    { petals: 5, shape: 'round', tone: '#B08BA6', deep: '#8D6A88', heart: c.sun },
    { petals: 8, shape: 'round', tone: '#F3D9A4', deep: '#DDBB78', heart: c.clay },
  ],
  stem: c.leaf, stemQuiet: '#BFD0B4', sepal: '#6E9A76', leafTones: ['#5F8C6C', '#94B58F', '#7BA57F'], vein: '#DCE6D3',
  bud: '#A9C19E', budNow: c.clay, halo: c.butter, edge: c.page, veinWidth: 1.4, stemWidth: 3, haloFaint: 0.9,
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
