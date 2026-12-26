// Experience. Each answer is the end of a bar with one, two or three plates on; choosing one loads the big bar the same way.
import { StyleSheet, View } from 'react-native';
import { GrowingBar } from '../art/GrowingBar';
import { useLook } from '../look';
import { STARTS } from '../model';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Heading } from './bits';
import { pick as P } from './choicetokens';
import { PlateChoice } from './PlateChoice';

const PLATES = [1, 2, 3] as const;

export function StartStep({ a, set }: StepProps) {
  const look = useLook();
  const level = a.start ? STARTS.findIndex((start) => start.id === a.start) + 1 : 0;
  return (
    <View>
      <View style={[s.hero, look.small && s.heroSmall]}>
        <GrowingBar level={level} width={look.small ? P.barSmall : look.width * P.barWide} />
      </View>
      <Heading title="Lifted weights before?" />
      <View accessibilityRole="radiogroup" style={s.list}>
        {STARTS.map((start, i) => (
          <PlateChoice key={start.id} plates={PLATES[i]} title={start.title} detail={start.detail} on={a.start === start.id} onPress={() => set({ start: start.id })} testID={`ets-start-${start.id}`} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  /** As wide as the page and closed at its edges: plates come in from outside without making the page wider. */
  hero: { alignItems: 'center', justifyContent: 'center', minHeight: P.hero, marginHorizontal: -M.gutter, paddingVertical: P.heroPad, overflow: 'hidden' },
  heroSmall: { minHeight: P.heroSmall },
  list: { gap: P.rowGap },
});
