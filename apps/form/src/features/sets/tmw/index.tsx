// Moving your week: ten takes on one feature, over one made-up plan. `?gallery=1&page=set-tmw&chrome=0&v=1` to `v=10` opens
// a version, `&state=<name>` one of its main states, `&text=ax2` larger text and `&motion=reduced` less motion. Sample data
// only; nothing is sent or kept.
import { useFonts } from 'expo-font';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { TextScaleOverride, useAccessibilityPrefs } from '../../../variants/a/theme';
import { FrameContext, type Frame } from './kit';
import { LOOKS, S, type LookId } from './tokens';
import V1 from './V1';
import V2 from './V2';
import V3 from './V3';
import V4 from './V4';
import V5 from './V5';
import V6 from './V6';
import V7 from './V7';
import V8 from './V8';
import V9 from './V9';
import V10 from './V10';

export const VERSIONS: readonly { title: string; look: LookId; Component: ComponentType<{ state: string | null }> }[] = [
  { title: '1. Standard: say what happened', look: 'standard', Component: V1 },
  { title: '2. Standard: the time you have', look: 'standard', Component: V2 },
  { title: '3. Standard: what comes next', look: 'standard', Component: V3 },
  { title: '4. Standard: shared out in pieces', look: 'standard', Component: V4 },
  { title: '5. Refined: one sentence to change', look: 'refined', Component: V5 },
  { title: '6. Refined: how much this week', look: 'refined', Component: V6 },
  { title: '7. Refined: two days side by side', look: 'refined', Component: V7 },
  { title: '8. Clinical: rest between hard days', look: 'clinical', Component: V8 },
  { title: '9. Clinical: build one workout to fit', look: 'clinical', Component: V9 },
  { title: '10. Clinical: usual week, this week', look: 'clinical', Component: V10 },
];

const asked = (name: string): string | null => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try { return new URLSearchParams(window.location.search).get(name)?.trim().toLowerCase() ?? null; } catch { return null; }
};
function announce(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

export function MovingYourWeek({ version, state, motion }: { version: number; state: string | null; motion?: string | null }) {
  const { title, look, Component } = VERSIONS[Math.min(VERSIONS.length, Math.max(1, version)) - 1], prefs = useAccessibilityPrefs();
  const [size, setSize] = useState<{ width: number; height: number }>({ width: S.maxWidth, height: S.tall }), [ready, setReady] = useState(Platform.OS !== 'web');
  const calm = motion === 'reduced' || (motion !== 'full' && prefs.reduceMotion), tall = size.height >= S.tall;
  const frame = useMemo<Frame>(() => ({ look: LOOKS[look], calm, size, small: !tall, top: tall ? S.top : S.topSmall, bottom: tall ? S.bottom : S.bottomSmall }), [look, calm, size, tall]);
  // After the gallery's own announcement of the page, so the last word is the version. Each tap may change the screen.
  useEffect(() => {
    const tell = () => setTimeout(() => announce(title), 0), id = tell(); if (Platform.OS !== 'web' || typeof window === 'undefined') return () => clearTimeout(id);
    window.addEventListener('click', tell); return () => { clearTimeout(id); window.removeEventListener('click', tell); };
  }, [title]);
  return (
    <FrameContext.Provider value={frame}>
      <View testID="tmw-root" style={{ flex: 1, backgroundColor: LOOKS[look].mist, overflow: 'hidden' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: S.maxWidth, alignSelf: 'center', overflow: 'hidden', backgroundColor: LOOKS[look].paper }}
          onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((was) => (was.width === width && was.height === height ? was : { width, height })); setReady(true); }}>
          {ready ? <Component key={version} state={state} /> : null}
        </View>
      </View>
    </FrameContext.Provider>
  );
}

/** The gallery page. */
export function SetTmwPage() {
  const [{ version, state, motion, text }] = useState(() => ({ version: Number(asked('v')) || 1, state: asked('state'), motion: asked('motion'), text: asked('text') }));
  const [loaded, failed] = useFonts({ Newsreader500: require('./assets/Newsreader500.ttf'), Newsreader400: require('./assets/Newsreader400.ttf') });
  const scale = text && text in PREVIEW_TEXT_SCALE && text !== 'standard' ? PREVIEW_TEXT_SCALE[text as PreviewText] : null;
  return loaded || failed ? <TextScaleOverride fontScale={scale}><MovingYourWeek version={version} state={state} motion={motion} /></TextScaleOverride> : null;
}
