// Small helpers for the workout's pages: bigger text, a picture that fills the height left, and a guard for double taps.
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRoom } from '../t3t4-core/app';

/** True when a person's text is big enough that pictures and words should stack instead of sharing a row. */
export const useBigText = () => useRoom().fontScale > 1.3;

/** Takes whatever height is left on the screen, never less than `least`, and draws its picture to that height. */
export function Easel({ least, most, guess, children }: { least: number; most: number; guess: number; children: (height: number) => ReactNode }) {
  const [room, setRoom] = useState(guess);
  const fitted = Math.max(least, Math.min(most, room));
  return (
    <View onLayout={(event) => setRoom(Math.round(event.nativeEvent.layout.height))} style={{ flex: 1, minHeight: least, justifyContent: 'center' }}>
      <View style={{ height: fitted }}>{children(fitted)}</View>
    </View>
  );
}

const DOUBLE_TAP_MS = 700;
/**
 * The main button keeps its place as the workout moves on, so the second touch of a double tap would land on the next
 * step. The first touch always acts at once; a touch within a moment of `step` appearing is let go.
 */
export function useOnePress(step: string): (run: () => void) => () => void {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const since = useMemo(() => Date.now(), [step]);
  return (run) => () => { if (Date.now() - since >= DOUBLE_TAP_MS) run(); };
}
