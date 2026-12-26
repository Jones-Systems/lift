import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { springConfig } from '../../features/shared/motion';
import { PressFeedback } from '../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Theme } from '../contract';
import { Flower, mixed, type FlowerLook } from '../pieces/Flower';
import { useSeen } from '../pieces/useSeen';
import { useStudioFontScale } from '../typeScale';

const art = v3.groveArt;

export type Plant = { key: string; reps: number; /** Under the ground, such as a date. */ caption: string; /** Spoken. */ label: string };
type Props = {
  theme: Theme; plants: readonly Plant[];
  /** Names this set of flowers. A new name clears the bed and grows the new set. */ bed: string;
  /** The reps of the tallest flower on every page, so heights compare across pages. */ most: number;
  /** How many flowers come before this page. A workout keeps its colours wherever it is shown. */ first?: number;
  selected?: number; choose?(index: number): void;
  looks?: readonly FlowerLook[];
};

/** From the ground to the middle of the tallest head. */
const TALL = 100;
const BANK = 24, HILL = 36;
/** The ground gets this much of a start on the first flower. */
const GROUND = 220;

/** Slides up from behind the lower edge of the ground. */
function Rise({ seen, wait, from, children }: { seen: boolean; wait: number; from: number; children: ReactNode }) {
  const calm = useReduceMotion();
  const up = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (!seen && !calm) return undefined;
    up.value = calm ? 1 : withDelay(wait, withSpring(1, springConfig('gentle', calm)));
    return () => cancelAnimation(up);
  }, [calm, seen, up, wait]);
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: from * (1 - up.value) }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, rising]}>{children}</Animated.View>;
}

const Hill = memo(function Hill({ width }: { width: number }) {
  return (
    <Svg width={width} height={HILL} viewBox={`0 0 ${width} ${HILL}`}>
      <G fill={art.moss} opacity={0.5}>
        <Path d={`M0 ${HILL}C${width * 0.05} 8 ${width * 0.17} 5 ${width * 0.28} 7C${width * 0.44} 10 ${width * 0.52} 24 ${width * 0.66} ${HILL}Z`} />
        <Path d={`M${width * 0.5} ${HILL}C${width * 0.62} 20 ${width * 0.72} 11 ${width * 0.83} 12C${width * 0.93} 13 ${width * 0.97} 22 ${width} ${HILL}Z`} />
      </G>
    </Svg>
  );
});

/** The near edge of the meadow. It hides the foot of every stem, so the flowers come out of the grass. */
const Bank = memo(function Bank({ width, tufts }: { width: number; tufts: number }) {
  return (
    <Svg width={width} height={BANK} viewBox={`0 0 ${width} ${BANK}`}>
      <Path fill={art.meadow} d={`M0 15Q${width * 0.02} 8 ${width * 0.2} 8T${width * 0.55} 9T${width * 0.84} 7Q${width * 0.98} 8 ${width} 14Q${width * 0.97} 22 ${width * 0.7} 21T${width * 0.32} 22Q${width * 0.03} 23 0 15Z`} />
      {Array.from({ length: tufts - 1 }, (_, i) => (
        <G key={i} transform={`translate(${width * (i + 1) / tufts} ${i % 2 ? 11 : 13})`}>
          <Path fill={art.leaf} d="M-1 2Q-5-2-7-7Q-1-5 1 2Z" />
          <Path fill={art.fern} d="M-1 2Q-2-5 2-11Q4-4 2 2Z" />
          <Path fill={art.sprout} d="M1 2Q4-3 9-5Q7 1 3 2Z" />
        </G>
      ))}
    </Svg>
  );
});

/** The number above a flower. On the chosen flower it becomes a plant label. */
function Tag({ theme, on, children }: { theme: Theme; on: boolean; children: ReactNode }) {
  const calm = useReduceMotion();
  const pop = useSharedValue(on ? 1 : 0);
  useEffect(() => { pop.value = withSpring(Number(on), springConfig('lively', calm)); }, [calm, on, pop]);
  const popping = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * pop.value }, { scale: 1 + 0.12 * pop.value }] }));
  return (
    <Animated.View style={[s.tag, on && { backgroundColor: theme.action }, popping]}>
      <Text style={[s.reps, { fontFamily: theme.bold, color: on ? theme.onAction : theme.ink }]}>{children}</Text>
    </Animated.View>
  );
}

/**
 * A bed of flowers that is also a chart: one flower for each workout or set, taller for more reps, with its number
 * riding on top. The ground comes up first when it scrolls into view, then the flowers grow one after another.
 */
export function Meadow({ theme, plants, bed, most, first = 0, selected, choose, looks = mixed }: Props) {
  const scale = Math.max(1, useStudioFontScale());
  const [width, setWidth] = useState(320);
  // Watching the ground, not the whole chart, means the first stem is never missed below the edge of the screen.
  const { ref, seen } = useSeen(0.6);
  // Only the bed that is there when the ground arrives waits for it. Later beds grow at once.
  const waiting = useRef(bed);
  if (!seen) waiting.current = bed;
  else if (bed !== waiting.current) waiting.current = '';
  const after = bed === waiting.current ? GROUND : 0;
  const head = Math.round(Math.max(24, Math.min(40, width / plants.length * 0.8)));
  const tall = TALL + head / 2 + (v3.leading.pt22 + v3.space.s4) * scale + v3.space.s8;
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width || 320)}>
      <View ref={ref} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[s.ground, { top: tall - HILL + 8, height: HILL }]}>
        <Rise seen={seen} wait={0} from={HILL}><Hill width={width} /></Rise>
      </View>
      <View style={s.bed}>
        {plants.map((plant, i) => {
          const on = i === selected;
          const flower = (
            <>
              <View style={[s.air, { height: tall }]}>
                <Flower stem={Math.max(4, TALL * plant.reps / most - head / 2)} head={head} grown={seen} order={i} after={after}
                  look={looks[(first + i) % looks.length]} selected={on}>
                  <Tag theme={theme} on={on}>{plant.reps}</Tag>
                </Flower>
              </View>
              <Text style={[s.caption, { fontFamily: theme.bold, color: on ? theme.action : theme.muted,
                textDecorationLine: on ? 'underline' : 'none' }]}>{plant.caption}</Text>
            </>
          );
          return choose ? (
            <PressFeedback key={`${bed} ${plant.key}`} accessibilityLabel={plant.label} accessibilityState={{ selected: on }}
              onPress={() => choose(i)} style={s.column}>{flower}</PressFeedback>
          ) : <View key={`${bed} ${plant.key}`} accessible accessibilityLabel={plant.label} style={s.column}>{flower}</View>;
        })}
      </View>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[s.ground, { top: tall - 10, height: BANK }]}>
        <Rise seen={seen} wait={70} from={BANK}><Bank width={width} tufts={plants.length} /></Rise>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  ground: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  bed: { flexDirection: 'row' },
  column: { flex: 1, alignItems: 'center' },
  air: { justifyContent: 'flex-end' },
  tag: { minWidth: v3.size.pt28, paddingHorizontal: v3.space.s7, borderRadius: v3.radius.r12, marginBottom: v3.space.s4 },
  reps: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22, textAlign: 'center', fontVariant: ['tabular-nums'] },
  caption: { marginTop: v3.space.s18, textAlign: 'center', fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18, fontVariant: ['tabular-nums'] },
});
