// "Easier to see", ten different takes. Opens at ?gallery=1&page=set-cez&chrome=0&v=1 to v=10, with &state=<name> for the main
// states listed in README.md and &text=ax2 for a phone whose own words are already large. Only the app shows.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { VERSIONS } from './model';
import { ScreenContext } from './screens';
import { k, skins } from './tokens';
import { RoomContext, type Room } from './ui';
import { V1 } from './v1';
import { V2 } from './v2';
import { V3 } from './v3';
import { V4 } from './v4';
import { V5 } from './v5';
import { V6 } from './v6';
import { V7 } from './v7';
import { V8 } from './v8';
import { V9 } from './v9';
import { V10 } from './v10';

const TAKES: readonly ComponentType<{ state: string | null }>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const PHONE: Record<string, number> = { large: 2.1, ax2: 1.94 };
const asked = (name: string): string | null => { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
const tell = (screen: string) => { if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); };

export function EasierToSeePage() {
  const [ready] = useFonts({ CezNewsreader: require('./assets/Newsreader500.ttf') });
  const at = Math.min(10, Math.max(1, Math.round(Number(asked('v'))) || 1)) - 1, Take = TAKES[at], version = VERSIONS[at], state = asked('state'), motion = asked('motion'), system = useReduceMotion(), calm = motion === 'reduced' || (motion !== 'full' && system);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null), phone = PHONE[asked('text') ?? ''] ?? 1;
  const room = useMemo<Room>(() => ({ width: box?.width ?? k.phone.width, height: box?.height ?? k.phone.height, phone, calm }), [box, phone, calm]);
  // Sent a moment late, so that it follows the gallery's own page title.
  const told = useCallback(() => { setTimeout(() => tell(version.title), 0); }, [version]);
  useEffect(told, [told]);
  return (
    <View style={s.stage}>
      <View style={[s.phone, { backgroundColor: skins[version.skin].paper }]} testID={`cez-v${at + 1}`} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setBox((b) => (b && b.width === width && b.height === height ? b : { width, height })); }}>
        {ready && box ? <RoomContext.Provider value={room}><ScreenContext.Provider value={told}><Take state={state} /></ScreenContext.Provider></RoomContext.Provider> : null}
      </View>
    </View>
  );
}
const s = StyleSheet.create({ stage: { flex: 1, alignItems: 'center', justifyContent: 'center' }, phone: { flex: 1, width: '100%', maxWidth: k.phone.most, maxHeight: k.phone.tallest, overflow: 'hidden' } });
