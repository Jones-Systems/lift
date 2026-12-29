import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { p } from './pace.tokens';

/** Milliseconds before a new screen takes a press. */
const settle = 500;

/**
 * A clear layer over a screen for its first moment, so the second tap of a double tap presses nothing on the screen that
 * just arrived. Give it a new `key` for every new screen. Screen readers and keyboards do not meet it.
 */
export function Settling({ last = settle }: { last?: number }) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), last);
    return () => clearTimeout(timer);
  }, [last]);
  return over ? null : <View collapsable={false} style={[StyleSheet.absoluteFill, s.layer]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden />;
}

const s = StyleSheet.create({ layer: { zIndex: p.layer.sheet + 1 } });
