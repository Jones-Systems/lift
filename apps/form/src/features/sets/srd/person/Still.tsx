import { Image, StyleSheet, View } from 'react-native';
import { TONE, k } from '../tokens';
import { MOMENTS } from './props';
import { STILLS } from './stills';

/** The nearest saved picture. It lies under the live person while it loads, and stands in where 3D can't be drawn. */
export function Still({ at }: { at: number }) {
  const near = MOMENTS.reduce<number>((best, m, i) => (Math.abs(m - at) < Math.abs(MOMENTS[best] - at) ? i : best), 0), art = STILLS[near === MOMENTS.length - 1 ? 0 : near];
  return <View style={s.box}>{art ? <Image source={art} resizeMode="contain" style={s.art} accessible={false} /> : null}</View>;
}
const s = StyleSheet.create({ box: { ...StyleSheet.absoluteFill, backgroundColor: TONE }, art: { width: k.full, height: k.full } });
