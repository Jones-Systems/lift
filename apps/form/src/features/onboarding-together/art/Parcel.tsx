// The plan tied up safely: a card with the friendship band wrapped across it and a bead in the same
// colours. The bead settles into place once.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useLook } from '../look';
import { parcelGeo as G, round, stroke, thread } from '../tokens';
import { Pop } from '../ui';

export function Parcel({ children, second }: { children: ReactNode; second: string }) {
  const { c } = useLook();
  return (
    <View style={[s.card, { backgroundColor: c.raised, borderColor: c.line }]}>
      <View style={s.clip} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[s.ribbon, { backgroundColor: thread.coral }]}><View style={[s.stripe, { backgroundColor: second }]} /></View>
      </View>
      <Pop style={s.knot}>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={G.knotSize} height={G.knotSize} viewBox="0 0 44 44">
            <Circle cx={22} cy={20} r={11.5} fill={c.raised} />
            <Circle cx={22} cy={20} r={9.3} fill={second} />
            <Path d="M17.3 18.3c1-2.5 2.7-3.7 5.2-3.7" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.8} strokeLinecap="round" fill="none" />
          </Svg>
        </View>
      </Pop>
      <View style={s.words}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: round.card, borderWidth: stroke.line, marginTop: G.lift },
  clip: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: round.card, overflow: 'hidden' },
  ribbon: { position: 'absolute', left: 0, right: 0, top: G.ribbonTop, height: G.ribbon, justifyContent: 'center' },
  stripe: { height: G.stripe },
  knot: { position: 'absolute', alignSelf: 'center', top: G.knotTop },
  words: { paddingTop: G.wordsTop, paddingHorizontal: G.pad, paddingBottom: G.pad, gap: G.gap },
});
