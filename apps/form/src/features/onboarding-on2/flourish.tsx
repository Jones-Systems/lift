// Two small things beside the host: a hint that it can be turned, and the three stones that fill as it moves.
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color, size, space } from './tokens';
import { T, useKit, useSpring } from './ui';

const native = Platform.OS !== 'web';

/** "Drag to turn me", with an arrow that sways three times and then rests. */
export function TurnHint({ still }: { still: boolean }) {
  const { skin } = useKit(), sway = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const once = (to: number) => Animated.timing(sway, { toValue: to, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: native });
    const run = Animated.sequence([Animated.delay(1600), ...[1, -1, 1, -1, 1, -1, 0].map(once)]); run.start(); return () => run.stop();
  }, [sway, still]);
  return (
    <View style={s.hint} pointerEvents="none" testID="on2-turn-hint">
      <Animated.View style={{ transform: [{ translateX: sway.interpolate({ inputRange: [-1, 1], outputRange: [-space.s10, space.s10] }) }] }}>
        <Svg width={64} height={20} viewBox="0 0 64 20"><Path d="M6 6Q32 20 58 6M6 6l1 8M6 6l8 0M58 6l-1 8M58 6l-8 0" stroke={skin.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
      </Animated.View>
      <T role="small">Drag to turn me</T>
    </View>
  );
}

/** Three stones, one for each time. The one being earned fills while the host moves, then takes its number. */
export function Stones({ rep, total, turn, still }: { rep: number; total: number; turn: Animated.Value; still: boolean }) {
  return (
    <View style={s.stones} pointerEvents="none" accessible accessibilityLiveRegion="polite" accessibilityLabel={`${rep} of ${total}`} testID="on2-stones">
      {Array.from({ length: total }, (_, i) => <Stone key={i} n={i + 1} full={i < rep} live={i === rep && !still} turn={turn} />)}
    </View>
  );
}
function Stone({ n, full, live, turn }: { n: number; full: boolean; live: boolean; turn: Animated.Value }) {
  const { skin } = useKit(), up = useSpring(full), d = size.stone;
  return (
    <Animated.View style={[s.stone, { borderColor: full ? skin.chosen : skin.cream, backgroundColor: skin.veil, transform: [{ scale: up.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }]}>
      {live ? <Animated.View style={[s.pour, { transform: [{ translateY: turn.interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }] }]} /> : null}
      {full ? <View style={[s.pour, { backgroundColor: skin.chosen }]} /> : null}
      <T role="name" tone={full ? 'light' : 'soft'}>{n}</T>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  stones: { flexDirection: 'row', gap: space.s12, paddingHorizontal: size.gutter, paddingTop: space.s14 }, stone: { width: size.stone, height: size.stone, borderRadius: size.stone / 2, borderWidth: size.ring, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, pour: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.sun },
  hint: { position: 'absolute', left: size.gutter, bottom: space.s4, alignItems: 'center' } });
