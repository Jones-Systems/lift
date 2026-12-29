// The gallery page for ten versions of the workout. `v=1` to `v=10` chooses the version and `state=` where it opens.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useReducer, useState, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import { SimulatedChrome } from '../../../variants/a/frame';
import { TextScaleOverride, useAccessibilityPrefs } from '../../../variants/a/theme';
import { launch, reducer, type State } from './data';
import { CalmContext } from './text';
import { c, frame, preview } from './tokens';
import { ApiProvider, Paused, type Api } from './ui';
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

export const VERSIONS: readonly { title: string; Screen: ComponentType }[] = [
  { title: '1. Cues lead, log below', Screen: V1 }, { title: '2. The movement is the stage', Screen: V2 }, { title: '3. Everything for one hand', Screen: V3 }, { title: '4. A conversation', Screen: V4 },
  { title: '5. The whole workout on one page', Screen: V5 }, { title: '6. Sets as pages, side by side', Screen: V6 }, { title: '7. One thing at a time', Screen: V7 },
  { title: '8. Cues lead, in book lettering', Screen: V8 }, { title: '9. The stage, in soft daylight', Screen: V9 }, { title: '10. One thing at a time, in green', Screen: V10 },
];
const asked = (name: string): string | null => { try { return Platform.OS === 'web' ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };
export function announce(title: string): void { if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'); }

export function Workout({ version, state }: { version: number; state?: string | null }) {
  const prefs = useAccessibilityPrefs(), [s, act] = useReducer(reducer, state, (name): State => launch(name)), [size, setSize] = useState<{ width: number; height: number }>({ width: frame.width, height: frame.height }), { title, Screen } = VERSIONS[version - 1] ?? VERSIONS[0];
  const running = !s.paused && (s.phase === 'set' || s.phase === 'rest');
  useEffect(() => { if (!running) return undefined; const id = setInterval(() => act({ type: 'tick' }), 1000); return () => clearInterval(id); }, [running]);
  // After the gallery shell has named the page, so the version's own title is the last word.
  useEffect(() => { const id = setTimeout(() => announce(title), 0); return () => clearTimeout(id); }, [title, s.phase, s.at, s.panel, s.paused]);
  const short = size.height < frame.tall, phone = Platform.OS === 'web' && !short, api: Api = { s, act, ...size, short, top: phone ? frame.top : frame.topSmall, bottom: phone ? frame.bottom : frame.bottomSmall };
  const measure = useCallback((width: number, height: number) => setSize((was) => (was.width === width && was.height === height ? was : { width, height })), []);
  return (
    <CalmContext.Provider value={prefs.reduceMotion}><ApiProvider value={api}>
      <View testID={`lw2-v${version}`} onLayout={(e) => measure(e.nativeEvent.layout.width, e.nativeEvent.layout.height)} style={{ flex: 1, width: '100%', maxWidth: frame.widest, alignSelf: 'center', backgroundColor: c.paper, overflow: 'hidden' }}>
        <Screen /><Paused />{phone ? <SimulatedChrome /> : null}
      </View>
    </ApiProvider></CalmContext.Provider>
  );
}

export function WorkoutRefinedGallery() {
  const [ready] = useFonts({ Newsreader400: require('./fonts/Newsreader_400Regular.ttf'), Newsreader500: require('./fonts/Newsreader_500Medium.ttf'), Newsreader400Italic: require('./fonts/Newsreader_400Regular_Italic.ttf') });
  const text = asked('text'), scale = text === 'ax2' ? preview.ax2 : text === 'large' ? preview.large : null, n = Math.min(VERSIONS.length, Math.max(1, Number(asked('v')) || 1));
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.paper }} />;
  const page = <Workout version={n} state={asked('state')} />;
  return scale === null ? page : <TextScaleOverride fontScale={scale}>{page}</TextScaleOverride>;
}
