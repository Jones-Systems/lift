// Fills a stage with the still picture, in the same place and size as the live person.
import { Image, StyleSheet, View } from 'react-native';
import type { PersonMove } from './moves';
import { STILL_PLACES, STILLS } from './stills';

export function StillStage({ move, top, bottom }: { move: PersonMove | 'standing'; top: number; bottom: number }) {
  const [left, down, wide, grow] = STILL_PLACES[move].map((share) => `${share * 100}%` as const);
  return (
    <View style={[StyleSheet.absoluteFill, s.room, { paddingTop: top, paddingBottom: bottom }]}>
      <View style={[s.square, { height: grow }]}><Image source={STILLS[move]} resizeMode="contain" style={[s.art, { left, top: down, width: wide, height: wide }]} accessible={false} /></View>
    </View>
  );
}
const s = StyleSheet.create({ room: { alignItems: 'center', justifyContent: 'center' }, square: { flexShrink: 0, maxWidth: '100%', aspectRatio: 1 }, art: { position: 'absolute' } });
