import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Theme } from '../contract';
import { Type } from '../kit';

/** A total that counts up once when it appears. Its spoken label is the final value from the start. */
export function CountUp({ theme, value, label, format = n => String(Math.round(n)), spoken, play = true, delay = 0, milliseconds = 1100 }: {
  theme: Theme; value: number; label: string; format?(n: number): string; spoken?: string; play?: boolean; delay?: number; milliseconds?: number;
}) {
  const calm = useReduceMotion();
  const still = calm || !play;
  const [share, setShare] = useState(still ? 1 : 0);
  useEffect(() => {
    if (still) { setShare(1); return undefined; }
    const from = Date.now() + delay;
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, Math.max(0, (Date.now() - from) / milliseconds));
      setShare(1 - Math.pow(1 - t, 4));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [delay, milliseconds, still]);
  return (
    <View accessible accessibilityLabel={spoken ?? `${format(value)} ${label}`} style={s.stat}>
      {/* The final figure holds the width, so its neighbours never shift while it counts. */}
      <Text maxFontSizeMultiplier={1.5} style={[s.value, s.room, { fontFamily: theme.display }]}>{format(value)}</Text>
      <Text maxFontSizeMultiplier={1.5} style={[s.value, s.count, { fontFamily: theme.display, color: theme.ink }]}>{format(value * share)}</Text>
      <Type theme={theme} role="caption" color={theme.muted}>{label}</Type>
    </View>
  );
}

const s = StyleSheet.create({
  stat: { alignItems: 'center' },
  value: { fontSize: v3.typeSize.pt32, lineHeight: v3.leading.pt38, letterSpacing: v3.tracking.tight80, fontVariant: ['tabular-nums'], textAlign: 'center' },
  room: { color: v3.color.transparent },
  count: { position: 'absolute', top: 0, left: 0, right: 0 },
});
