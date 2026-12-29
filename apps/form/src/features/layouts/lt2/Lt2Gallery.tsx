// Today, ten ways: ?gallery=1&page=layouts-lt2&chrome=0&v=1 … v=10. Add &state=workout, rest, missed, first, snack or saved to
// open a moment directly, &text=ax2 for larger text and &motion=reduced for no movement. The page shows only the app.
import { useFonts } from 'expo-font';
import { useEffect, useMemo, useReducer, useState, type ComponentType } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { MotionProvider, useReduceMotion } from '../../shared/motionProvider';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { initial, reduce, SCENARIOS, type Scenario } from './model';
import { Ask, Finish, Lt2Context, Panels, PAPER, Saved, SimulatedChrome, Snack, type Ctx, type Look } from './ui';
import * as V1 from './v1';
import * as V2 from './v2';
import * as V3 from './v3';
import * as V4 from './v4';
import * as V5 from './v5';
import * as V6 from './v6';
import * as V7 from './v7';
import * as V8 from './v8';
import * as V9 from './v9';
import * as V10 from './v10';

type Version = { title: string; Today: ComponentType; Workout: ComponentType; look?: Look };
export const VERSIONS: readonly Version[] = [
  { title: '1. A letter you can edit', ...V1 }, { title: '2. The week down the side', ...V2 }, { title: '3. The hours of the day', ...V3 }, { title: '4. Drawn to length', ...V4 }, { title: '5. Turn the pages', ...V5 },
  { title: '6. One question at a time', ...V6 }, { title: '7. The month is home', ...V7 }, { title: '8. Pages in one quiet colour', ...V8, look: V8.LOOK }, { title: '9. The letter in daylight', ...V9, look: V9.LOOK }, { title: '10. The column in glass', ...V10, look: V10.LOOK },
];
const FONTS = { Newsreader500: require('./fonts/Newsreader500.ttf'), Newsreader400: require('./fonts/Newsreader400.ttf'), NewsreaderItalic400: require('./fonts/NewsreaderItalic400.ttf') };
const asked = (name: string): string | null => { try { return Platform.OS === 'web' ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };

export function Lt2App({ version, scenario = 'ready', scale = 1 }: { version: number; scenario?: Scenario; scale?: number }) {
  const { title, Today, Workout, look = PAPER } = VERSIONS[version - 1] ?? VERSIONS[0], [s, act] = useReducer(reduce, scenario, initial), window = useWindowDimensions(), calm = useReduceMotion();
  const W = Math.min(window.width, 440), H = Math.min(window.height, 956), chrome = Platform.OS === 'web' && H >= 800, screen = `${s.flow}${s.panel ?? ''}`;
  const value = useMemo<Ctx>(() => ({ s, act, look, calm, scale, W, H, chrome, short: H < 740, big: scale > 1.4, top: chrome ? 58 : 14, bottom: chrome ? 30 : 0 }), [s, look, calm, scale, W, H, chrome]);
  // After the shell has named the page, so the version's own title is the last word.
  useEffect(() => { if (Platform.OS !== 'web') return undefined; const id = setTimeout(() => globalThis.window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); return () => clearTimeout(id); }, [title, screen]);
  return (
    <Lt2Context.Provider value={value}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: look.sunk }}>
        <View testID={`lt2-v${version}`} style={{ width: '100%', maxWidth: 440, flex: 1, maxHeight: 956, overflow: 'hidden', backgroundColor: look.page }}>
          {s.flow === 'today' ? <Today /> : s.flow === 'ask' ? <Ask /> : s.flow === 'workout' ? <Workout /> : s.flow === 'finish' ? <Finish /> : s.flow === 'saved' ? <Saved /> : <Snack />}
          <Panels />
          {chrome ? <SimulatedChrome /> : null}
        </View>
      </View>
    </Lt2Context.Provider>
  );
}
export function Lt2Gallery() {
  const [ready, error] = useFonts(FONTS), [version] = useState(() => Math.min(10, Math.max(1, Number(asked('v')) || 1))), state = asked('state') as Scenario, text = asked('text') as keyof typeof PREVIEW_TEXT_SCALE;
  if (!ready && !error) return <View style={{ flex: 1, backgroundColor: PAPER.page }} />;
  const app = <Lt2App version={version} scenario={SCENARIOS.includes(state) ? state : 'ready'} scale={PREVIEW_TEXT_SCALE[text] ?? 1} />;
  return asked('motion') === 'reduced' ? <MotionProvider reduceMotion>{app}</MotionProvider> : app;
}
