// A small moving line, shown only while the coach can hear.
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { makeStyles, useLook } from '../../look';
import { sizes } from './tokens';

export function Wave({ color }: { color: string }) {
  const styles = useStyles(), { calm } = useLook(), [bars] = useState(() => sizes.waveRest.map((at) => new Animated.Value(at)));
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.25 + Math.abs(Math.sin(Date.now() / 260 + i * 1.5)) * 0.75, duration: 160, useNativeDriver: false }).start()), 160); return () => clearInterval(timer); }, [bars, calm]);
  return <View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.bar, { backgroundColor: color, height: b.interpolate({ inputRange: [0, 1], outputRange: ['10%', '100%'] }) }]} />)}</View>;
}
const useStyles = makeStyles(() => ({ wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, bar: sizes.waveBar }));
