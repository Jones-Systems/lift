// Gallery page for ten takes on "Help from a real trainer": ?gallery=1&page=set-mth&chrome=0&v=1 to v=10, with &state=<name> for
// the main moments, &text=ax2 for large text and &motion=reduced. Only the app shows. Development surface; nothing is sent.
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFonts } from 'expo-font';
import { useReduceMotion } from '../../shared/motionProvider';
import { TextScaleOverride } from '../../../variants/a/theme';
import { PhoneContext, type Phone } from './kit';
import { SkinContext } from './skin';
import { px, skins, type SkinId } from './tokens';
import { states as s1, V1 } from './V1';
import { states as s2, V2 } from './V2';
import { states as s3, V3 } from './V3';
import { states as s4, V4 } from './V4';
import { states as s5, V5 } from './V5';
import { states as s6, V6 } from './V6';
import { states as s7, V7 } from './V7';
import { states as s8, V8 } from './V8';
import { states as s9, V9 } from './V9';
import { states as s10, V10 } from './V10';

export type Version = { title: string; skin: SkinId; Component: ComponentType<{ start?: string }>; states: readonly string[] };
export const versions: readonly Version[] = [
  { title: '1. Standard: ask in the middle of a set', skin: 'standard', Component: V1, states: s1 },
  { title: '2. Standard: show one set, get notes on it', skin: 'standard', Component: V2, states: s2 },
  { title: '3. Standard: a trainer joins your workout', skin: 'standard', Component: V3, states: s3 },
  { title: '4. Standard: Coach hands over to a person', skin: 'standard', Component: V4, states: s4 },
  { title: '5. Refined: one person writes every Sunday', skin: 'refined', Component: V5, states: s5 },
  { title: '6. Refined: choose the answer, then the person', skin: 'refined', Component: V6, states: s6 },
  { title: '7. Refined: walk up while a trainer is there', skin: 'refined', Component: V7, states: s7 },
  { title: '8. Clinical: flag sets now, review tonight', skin: 'clinical', Component: V8, states: s8 },
  { title: '9. Clinical: learn the lift in four steps', skin: 'clinical', Component: V9, states: s9 },
  { title: '10. Clinical: bring your own trainer', skin: 'clinical', Component: V10, states: s10 },
];
const TEXT: Record<string, number> = { standard: 1, ax2: 1.94, large: 2.35 };

function asked(): { v: number; state?: string; text: number; motion: string | null } {
  try {
    const q = new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''), v = Number(q.get('v') ?? 1);
    return { v: Number.isInteger(v) && v >= 1 && v <= versions.length ? v : 1, state: q.get('state') ?? undefined, text: TEXT[q.get('text') ?? 'standard'] ?? 1, motion: q.get('motion') };
  } catch { return { v: 1, text: 1, motion: null }; }
}
/** Tells a page that frames this one which version shows: its title and nothing else. */
function announce(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

export function SetMth({ v, state }: { v?: number; state?: string }) {
  const [query] = useState(asked), version = versions[(v ?? query.v) - 1], window = useWindowDimensions(), system = useReduceMotion();
  const [fonts] = useFonts({ MthSerif500: require('./assets/Newsreader500.ttf') });
  const calm = query.motion === 'reduced' ? true : query.motion === 'full' ? false : system, width = Math.min(window.width, px.wide);
  // The gallery announces the page's own name when it opens; this goes after it, so the version's title is the last word.
  const moved = useCallback(() => { setTimeout(() => announce(version.title), 0); }, [version]);
  useEffect(() => { moved(); }, [moved]);
  const phone = useMemo<Phone>(() => ({ width, height: window.height, tall: window.height >= px.tall, calm, moved }), [width, window.height, calm, moved]);
  const skin = skins[version.skin], Component = version.Component;
  if (!fonts && Platform.OS === 'web') return <View style={[s.page, { backgroundColor: skin.paper }]} />;
  return (
    <SkinContext.Provider value={skin}>
      <PhoneContext.Provider value={phone}>
        <TextScaleOverride fontScale={query.text}>
          <View testID="set-mth" style={[s.page, { backgroundColor: skin.paper }]}><View style={[s.phone, { maxWidth: px.wide }]}><Component start={state ?? query.state} /></View></View>
        </TextScaleOverride>
      </PhoneContext.Provider>
    </SkinContext.Provider>
  );
}
const s = StyleSheet.create({ page: { flex: 1, alignItems: 'center' }, phone: { flex: 1, width: '100%', overflow: 'hidden' } });
