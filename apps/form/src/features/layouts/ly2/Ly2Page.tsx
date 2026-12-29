// Ten arrangements of one flow, alignment and the small muscles. Opened by the gallery at `?gallery=1&page=layouts-ly2&chrome=0&v=1` to `v=10`,
// and part way through with `&state=<scene>` (see `SCENES`). The page shows the app alone.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useReducer, type ComponentType } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SimulatedChrome } from '../../../variants/a/frame';
import { useTextScale } from '../../../variants/a/theme';
import { useMotionState } from '../../shared/motionProvider';
import { reduce, sceneOf } from './model';
import { cream, mint, paper, white, type Skin } from './skin';
import { VERSIONS } from './titles';
import { RoomContext, SeeSomeone, type Room } from './ui';
import { V1 } from './versions/V1';
import { V2 } from './versions/V2';
import { V3 } from './versions/V3';
import { V4 } from './versions/V4';
import { V5 } from './versions/V5';
import { V6 } from './versions/V6';
import { V7 } from './versions/V7';
import { V8 } from './versions/V8';
import { V9 } from './versions/V9';
import { V10 } from './versions/V10';

const PAGES: readonly (readonly [ComponentType, Skin])[] = [[V1, paper], [V2, paper], [V3, paper], [V4, paper], [V5, paper], [V6, paper], [V7, paper], [V8, mint], [V9, white], [V10, cream]];
const asked = (key: string): string | null => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(key); } catch { return null; } };
/** The gallery's own names for its larger text sizes. */
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };
const FONTS = {
  Newsreader300: require('./fonts/NewsreaderDisplay300.ttf'), Newsreader400: require('./fonts/NewsreaderDisplay400.ttf'), Newsreader500: require('./fonts/NewsreaderDisplay500.ttf'),
  NewsreaderItalic: require('./fonts/NewsreaderItalic400.ttf'), NewsreaderText: require('./fonts/NewsreaderText400.ttf'),
};

export function Ly2Page() {
  const v = Math.min(10, Math.max(1, Number(asked('v')) || 1)), [Page, skin] = PAGES[v - 1], [fonts, failed] = useFonts(FONTS);
  const [state, act] = useReducer(reduce, null, () => sceneOf(asked('state')));
  const { height: tall, width: wide } = useWindowDimensions(), insets = useSafeAreaInsets(), system = useTextScale().fontScale, scale = Math.max(1, TEXT[asked('text') ?? ''] ?? system);
  const calm = useMotionState().reduceMotion || asked('motion') === 'reduced', small = tall < 740, framed = Platform.OS === 'web' && tall >= 800 && !insets.top;
  const room = useMemo<Room>(() => ({ skin, state, act, calm, scale, tall, wide, small, // On web the phone's own bars are drawn as the app draws them, so nothing hides under them.
    top: framed ? 42 : insets.top || 6, bottom: framed ? 14 : insets.bottom }), [skin, state, calm, scale, tall, wide, small, insets.top, insets.bottom, framed]);
  // The frame around the gallery is told the version's title on load and on every change of screen, after the gallery's own announcement.
  const tell = useCallback(() => { if (Platform.OS === 'web') window.parent?.postMessage?.({ type: 'form-preview:screen', screen: VERSIONS[v - 1].title }, '*'); }, [v]);
  useEffect(() => { const id = setTimeout(tell, 0); return () => clearTimeout(id); }, [tell, state.step, state.at, state.seen]);
  if (!fonts && !failed) return <View style={[styles.fill, { backgroundColor: skin.page }]} />;
  return (
    <RoomContext.Provider value={room}>
      <View style={[styles.fill, { backgroundColor: skin.page }]} testID={`ly2-v${v}`}><View style={styles.phone}><Page /><SeeSomeone />{framed ? <SimulatedChrome /> : null}</View></View>
    </RoomContext.Provider>
  );
}
const styles = StyleSheet.create({ fill: { flex: 1 }, phone: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', overflow: 'hidden' } });
