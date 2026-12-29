// Ten ways the Community tab could be laid out, one file each, over the same invented person, group and week.
//   ?gallery=1&page=layouts-lc3&chrome=0&v=1 … v=10, with &state=<name>, &text=ax2 and &motion=reduced as choices.
// Study only: nothing is sent, kept or read from an account.
import { useEffect, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { L, PrefsContext, TextScaleOverride, useAccessibilityPrefs } from '../../../variants/a/theme';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { CommunityProvider, type Data } from './state';
import { c, st, z } from './tokens';
import V1 from './V1OnePerson';
import V2 from './V2Week';
import V3 from './V3Answers';
import V4 from './V4Shelves';
import V5 from './V5Map';
import V6 from './V6SideBySide';
import V7 from './V7Sentence';
import V8 from './V8AnswersStage';
import V9 from './V9WeekPaper';
import V10 from './V10PersonWords';

export const VERSIONS: readonly { title: string; View: ComponentType }[] = [
  { title: '1. One person at a time', View: V1 }, { title: '2. The week, opened at today', View: V2 }, { title: '3. Question held, answers sideways', View: V3 },
  { title: '4. Three shelves by who can see', View: V4 }, { title: '5. A map of people like you', View: V5 }, { title: '6. Side by side, no camera', View: V6 },
  { title: '7. Say it in one sentence', View: V7 }, { title: '8. Answers on a full stage', View: V8 }, { title: '9. The week in large type', View: V9 }, { title: '10. One person, in their words', View: V10 },
];
/** Main states by name, for a link straight to them. */
export const STATES: Record<string, Partial<Data>> = {
  start: {}, safety: {}, hello: { hello: { marian: 'Hello. We seem to have the same knees.' } }, reply: { hello: { marian: 'Hello. We seem to have the same knees.' }, answered: ['marian'] },
  kept: { keep: 'a1' }, shared: { mine: 'Going down the stairs sideways on sore days.', mineFor: 'crew' }, joined: { joined: true }, session: { joined: true }, left: { inGroup: false },
};
function param(name: string): string | null { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } }

export function CommunityLayouts({ v }: { v?: number }) {
  const window_ = useWindowDimensions(), prefs = useAccessibilityPrefs(), [size, setSize] = useState({ width: Math.min(window_.width, z.most), height: Math.min(window_.height, z.tallest) });
  const asked = Number(v ?? param('v') ?? 1), { title, View: Layout } = VERSIONS[asked - 1] ?? VERSIONS[0], state = param('state') ?? 'start', text = param('text'), motion = param('motion');
  const calm = motion === 'reduced' || (motion !== 'full' && prefs.reduceMotion), small = size.height < z.short;
  // The gallery shell names the page after this mounts, so the version's own title goes out just after that.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent) return undefined;
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); return () => clearTimeout(id);
  }, [title]);
  return (
    <PrefsContext.Provider value={{ ...prefs, reduceMotion: calm }}>
      <TextScaleOverride fontScale={text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : null}>
        <View style={[st.fill, s.page]}><View testID="lc3-frame" style={s.phone} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width) setSize({ width, height }); }}>
          <CommunityProvider key={asked} initial={STATES[state]} state={state} calm={calm} width={size.width} height={size.height} top={small ? z.shortTop : L.viewport.safeTop} bottom={small ? z.shortBottom : L.viewport.safeBottom}><Layout /></CommunityProvider>
        </View></View>
      </TextScaleOverride>
    </PrefsContext.Provider>
  );
}
const s = StyleSheet.create({ page: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }, phone: { flex: 1, width: '100%', maxWidth: z.most, maxHeight: z.tallest } });
