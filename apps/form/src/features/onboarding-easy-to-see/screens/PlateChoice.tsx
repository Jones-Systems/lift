// One way to answer "Lifted weights before?": the end of the bar, with one, two or three plates on. The hub is the
// mark: empty until chosen, then ticked, while the plate rolls and its words unroll beside it.
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { Cut, Mark, PenProvider } from '../art/pen';
import { round } from '../art/shapes';
import { Say, useLook } from '../look';
import { focus, measure as M } from '../tokens';
import { Flag, Hub } from './answer';
import { pick as P } from './choicetokens';

/** Outer edge of each plate in a 120-wide drawing, and where its grip slots sit: more plates, more rings. */
const RINGS = [[58], [58, 43], [58, 46, 34]] as const;
const SLOT = [40, 50.5, 52] as const;

function slots(r: number): string {
  return [20, 140, 260].map((turn) => {
    const at = (deg: number) => `${60 + r * Math.cos((deg * Math.PI) / 180)} ${60 + r * Math.sin((deg * Math.PI) / 180)}`;
    return `M${at(turn - 13)} A${r} ${r} 0 0 1 ${at(turn + 13)}`;
  }).join(' ');
}

export function PlateChoice({ plates, title, detail, on, onPress, testID }: { plates: 1 | 2 | 3; title: string; detail: string; on: boolean; onPress: () => void; testID: string }) {
  const look = useLook();
  const { c, still } = look;
  const size = P.plate[plates - 1] * (look.roomy ? P.plateRoomy : look.small ? P.plateSmall : 1);
  const hub = Math.min(P.hub, size * 0.46);
  const roll = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (still) { roll.value = 0; return; }
    if (on) roll.value = -P.roll;
    roll.value = withSpring(on ? 0 : P.rollFrom, focus.spring);
  }, [on, roll, still]);
  const rolling = useAnimatedStyle(() => ({ transform: [{ rotate: `${roll.value}deg` }] }));
  const { art } = c;
  const colors = [[art.tomato, art.tomatoDeep], [art.plum, art.plumDeep], [art.sun, art.sunDeep]];
  const ink = on ? c.onChosen : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${title}. ${detail}`} onPress={onPress}
      style={({ pressed }) => [s.row, { minHeight: size, marginLeft: look.small || look.roomy ? 0 : P.indent[plates - 1], transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      {on ? <Flag left={size / 2} /> : null}
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <PenProvider unit={size / 120}>
            {RINGS[plates - 1].map((r, i) => (
              <Cut key={r} d={round(60, 60, r)} fill={colors[i][0]}>
                <Mark d={`M${60 + r * 0.5} 0 Q${60 + r * 0.7} 78 ${60 - r * 0.5} 120 H124 V0 Z`} color={colors[i][1]} />
              </Cut>
            ))}
          </PenProvider>
        </Svg>
        <Reanimated.View style={[StyleSheet.absoluteFill, rolling]}>
          <Svg width={size} height={size} viewBox="0 0 120 120"><Mark d={slots(SLOT[plates - 1])} color={art.cream} thick={plates === 1 ? 9 : 6.5} /></Svg>
        </Reanimated.View>
        <View style={s.middle}>
          <Hub on={on} size={hub} hole={c.page.mint} onArt />
        </View>
      </View>
      <View style={s.words}>
        <Say role="strong" color={ink}>{title}</Say>
        <Say role="small" color={ink}>{detail}</Say>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: M.gap - 4 },
  middle: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, paddingVertical: M.gap - 4, paddingRight: M.gap - 4 },
});
