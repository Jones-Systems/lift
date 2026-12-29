import React, { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSkin, Words } from '../theme';
import { Pinned, Tap, Tick } from './motion';

export type Change = { text: string; undo?: () => void; n: number };
/** What just changed, said where it changed, with Undo beside it. It stays for eight seconds. */
export function useChange() {
  const [change, set] = useState<Change | null>(null);
  useEffect(() => {
    if (!change) return;
    const timer = setTimeout(() => set(null), 8000);
    return () => clearTimeout(timer);
  }, [change]);
  return { change, clear: () => set(null), say: (text: string, undo?: () => void) => set(was => ({ text, undo, n: (was?.n ?? 0) + 1 })) };
}
export function Changed({ change, clear, style }: { change: Change | null; clear(): void; style?: StyleProp<ViewStyle> }) {
  const skin = useSkin();
  const [drawn, draw] = useState(0);
  useEffect(() => { if (change) draw(change.n); }, [change]);
  if (!change) return null;
  return <Pinned key={change.n} from={8} style={[s.line, style]}>
    <Tick key={change.n} on={drawn === change.n} color={skin.action} size={20} />
    <Words as="label" live style={s.words}>{change.text}</Words>
    {change.undo && <Tap label="Undo" onPress={() => { change.undo?.(); clear(); }}><View style={[s.undo, { borderColor: skin.idle }]}><Words as="label" color={skin.action}>Undo</Words></View></Tap>}
  </Pinned>;
}
const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }, words: { flexShrink: 1 },
  undo: { minHeight: 44, minWidth: 72, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
});
