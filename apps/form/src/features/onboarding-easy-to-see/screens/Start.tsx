// Experience. The bar grows a plate as the answer changes, and the words say what that means for the first day.
import { StyleSheet, View } from 'react-native';
import { GrowingBar } from '../art/GrowingBar';
import { useLook } from '../look';
import { STARTS } from '../model';
import { Tile } from '../parts';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Heading } from './bits';
import { page as P } from './screentokens';

export function StartStep({ a, set }: StepProps) {
  const look = useLook();
  const level = a.start ? STARTS.findIndex((start) => start.id === a.start) + 1 : 0;
  return (
    <View style={s.fill}>
      <View style={[s.hero, look.small && s.heroSmall]}>
        <GrowingBar level={level} width={Math.min(look.width - M.gutter, look.small ? P.startHero : P.startHero * 1.7)} />
      </View>
      <Heading title="Lifted weights before?" />
      <View accessibilityRole="radiogroup" style={s.list}>
        {STARTS.map((start) => (
          <Tile key={start.id} across title={start.title} detail={start.detail} on={a.start === start.id} onPress={() => set({ start: start.id })} testID={`ets-start-${start.id}`} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  hero: { alignItems: 'center', justifyContent: 'center', minHeight: P.startHero },
  heroSmall: { minHeight: P.startHero * 0.6 },
  list: { gap: M.gap - 4 },
});
