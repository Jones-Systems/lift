import { ScrollView, View } from 'react-native';
import { COMMON_PLACES, PLACES, placeOf } from '../model';
import { sp } from '../tokens';
import { Pill, Txt } from '../ui';
import type { PointBodyProps } from './types';

/** The places as words, for anyone who would rather read than point, and wherever 3D can't be drawn. */
export function BodyList({ marks, view, top = 0, bottom = 0, onPlace, onMark, pose }: PointBodyProps) {
  if (pose) return <View style={{ paddingTop: top + sp(6), paddingHorizontal: sp(5), maxWidth: sp(64) }}><Txt tone="soft">The person can’t be drawn here. The line does the same: slide it from the start of the movement to where you feel it.</Txt></View>;
  const places = PLACES.filter((p) => p.view === view && !marks.some((m) => m.place === p.id) && (view === 'back' || COMMON_PLACES.includes(p.id) || /^(chest|belly|thigh|shin)/.test(p.id)));
  return (
    <ScrollView contentContainerStyle={{ paddingTop: top + sp(4), paddingBottom: bottom + sp(4), paddingHorizontal: sp(5) }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: sp(2) }}>
        {marks.map((m) => <Pill key={m.id} label={`${placeOf(m.place).name}${m.tone === 'settled' ? ', quiet' : m.tone === 'always' ? ', operation' : ''}`} selected onPress={() => onMark?.(m.id)} />)}
        {onPlace ? places.map((p) => <Pill key={p.id} label={p.name} onPress={() => onPlace(p.id)} />) : null}
      </View>
    </ScrollView>
  );
}
