// The two small flourishes: a hint that the host can be turned, and the petals of light that fall when the first three are done.
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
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
    <Animated.View style={[s.stone, { borderColor: full ? skin.chosen : skin.cream, backgroundColor: skin.veil, transform: [{ scale: up.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }, { rotate: up.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '0deg'] }) }] }]}>
      {live ? <Animated.View style={[s.pour, { transform: [{ translateY: turn.interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }] }]} /> : null}
      {full ? <View style={[s.pour, { backgroundColor: skin.chosen }]} /> : null}
      <T role="name" tone={full ? 'light' : 'soft'}>{n}</T>
    </Animated.View>
  );
}

const TINT = [color.sun, color.coral, color.action, '#9ed3d4', color.sunSoft];
const seeded = (n: number) => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
/** Petals thrown up from the raised hands, which then drift down past the floor. Nothing waits for them. */
export function Petals({ on, still, top, bottom }: { on: boolean; still: boolean; top: number; bottom: number }) {
  const { width, height } = useWindowDimensions(), fall = useRef(new Animated.Value(0)).current;
  const petals = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: (seeded(i + 1) - 0.5) * Math.min(width, size.column) * 1.05, up: 60 + seeded(i + 40) * 130, turn: (seeded(i + 80) - 0.5) * 900, late: seeded(i + 120) * 0.16, big: 13 + seeded(i + 160) * 13, tint: TINT[i % TINT.length] })), [width]);
  useEffect(() => { if (!on || still) return undefined; fall.setValue(0); const run = Animated.timing(fall, { toValue: 1, duration: 3400, delay: 260, easing: Easing.linear, useNativeDriver: native }); run.start(); return () => run.stop(); }, [on, still, fall]);
  if (!on) return null;
  const from = top + (height - top - bottom) * 0.12, down = height - from + space.s32;
  const T0 = [0, 0.1, 0.24, 0.4, 0.6, 0.8, 1];
  return (
    <View style={s.fill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {petals.map((p, i) => {
        // Up fast, a pause at the top, then a slow sway down.
        const at = T0.map((t) => Math.max(0, t - p.late) / (1 - p.late)), rise = (t: number) => t < 0.24 ? -p.up * Math.sin(t / 0.24 * Math.PI / 2) : -p.up + (down + p.up) * ((t - 0.24) / 0.76) ** 1.5;
        const place = still ? { transform: [{ translateX: p.x }, { translateY: -p.up * 0.6 }, { rotate: `${p.turn}deg` }] } : { opacity: fall.interpolate({ inputRange: [0, 0.02, 0.9, 1], outputRange: [0, 1, 1, 0] }), transform: [
          { translateX: fall.interpolate({ inputRange: T0, outputRange: at.map((t, k) => p.x * Math.min(1, t / 0.3) + (k % 2 ? 1 : -1) * 14 * t) }) }, { translateY: fall.interpolate({ inputRange: T0, outputRange: at.map(rise) }) }, { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.turn}deg`] }) }] };
        return <Animated.View key={i} style={[s.petal, { top: from }, place]}><Svg width={p.big} height={p.big} viewBox="0 0 20 20"><Path d="M2 18Q1 4 18 2Q18 17 2 18Z" fill={p.tint} /></Svg></Animated.View>;
      })}
    </View>
  );
}
const s = StyleSheet.create({
  stones: { flexDirection: 'row', gap: space.s12, paddingHorizontal: size.gutter, paddingTop: space.s14 }, stone: { width: size.stone, height: size.stone, borderRadius: size.stone / 2, borderWidth: size.ring, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, pour: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.sun },
  hint: { position: 'absolute', left: size.gutter, bottom: space.s4, alignItems: 'center' }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }, petal: { position: 'absolute', left: '50%' } });
