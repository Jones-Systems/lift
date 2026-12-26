// The cream counter everything stands on, and the switch between the standard and the easier look.
import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fit } from './flowtokens';
import { color, layout, radius, space, target } from './tokens';
import { T, Tap, useLook } from './ui';

/**
 * Changes the whole app on the spot, so the choice can be seen rather than imagined. `named` says what it is in full,
 * once, on the first screen; after that a short word is enough.
 */
export function LookSwitch({ named }: { named?: boolean }) {
  const look = useLook();
  const { width } = useWindowDimensions();
  const tight = width < layout.narrow || look.large;
  const label = look.easy ? 'On' : named ? (tight ? 'Easier\nto see' : 'Easier to see') : 'Bigger';
  return (
    <Tap testID="minute-look" accessibilityRole="switch" accessibilityState={{ checked: look.easy }} accessibilityLabel="Easier to see"
      accessibilityHint="Bigger words, stronger contrast and a calmer background" onPress={() => look.setEasy(!look.easy)}
      style={[s.look, { backgroundColor: look.easy ? look.ink : look.cream }]}>
      <T role="option" most={fit.barCap} tint={look.easy ? color.onInk : look.ink}>Aa</T>
      <T role="smallStrong" most={fit.barCap} tint={look.easy ? color.onInk : look.ink}>{label}</T>
    </Tap>
  );
}

export function Counter({ width, children }: { width: number; children: ReactNode }) {
  const look = useLook();
  const c = layout.counterCurve;
  return (
    <View>
      <Svg width={width} height={c} viewBox={`0 0 ${width} ${c}`} style={s.counterEdge} preserveAspectRatio="none">
        <Path d={`M0 ${c} L0 ${c * 0.62} C${width * 0.28} ${-c * 0.1} ${width * 0.7} ${-c * 0.16} ${width} ${c * 0.5} L${width} ${c} Z`} fill={look.cream} />
      </Svg>
      <View style={[s.counter, { backgroundColor: look.cream }]}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  look: { minHeight: target.min, borderRadius: radius.pill, paddingHorizontal: space.s14, flexDirection: 'row', alignItems: 'center', gap: space.s6 },
  counterEdge: { marginBottom: -space.s2 },
  counter: { paddingHorizontal: layout.gutter, paddingBottom: space.s10 },
});
