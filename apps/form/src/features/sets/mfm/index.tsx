// Family membership: ten takes. Opens at ?gallery=1&page=set-mfm&chrome=0&v=1 (to v=10), with &state=<name> for the main
// moments (see STATES in model.ts) and &text=ax2 or &motion=reduced to check large text and less motion.
import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { Platform } from 'react-native';
import { useFonts } from 'expo-font';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { TextScaleOverride, useAccessibilityPrefs } from '../../../variants/a/theme';
import { AnnounceContext, CalmContext, Phone, SkinContext, type VersionProps } from './kit';
import { FamilyContext, isState, useFamilyStore, type StateName } from './model';
import { skins, type SkinId } from './tokens';
import V1 from './v1'; import V2 from './v2'; import V3 from './v3'; import V4 from './v4'; import V5 from './v5';
import V6 from './v6'; import V7 from './v7'; import V8 from './v8'; import V9 from './v9'; import V10 from './v10';

export const VERSIONS: readonly { title: string; skin: SkinId; View: ComponentType<VersionProps> }[] = [
  { title: '1. Standard: five places, tap one to fill it', skin: 'standard', View: V1 },
  { title: '2. Standard: start with who, and see if it’s worth it', skin: 'standard', View: V2 },
  { title: '3. Standard: ask your crew first, pay after a yes', skin: 'standard', View: V3 },
  { title: '4. Standard: one link, and you let people in', skin: 'standard', View: V4 },
  { title: '5. Refined: a letter to one person', skin: 'refined', View: V5 },
  { title: '6. Refined: one page everyone sees alike', skin: 'refined', View: V6 },
  { title: '7. Refined: set up together, two phones', skin: 'refined', View: V7 },
  { title: '8. Clinical: everyone’s year on one line', skin: 'clinical', View: V8 },
  { title: '9. Clinical: who sees what, before you share', skin: 'clinical', View: V9 },
  { title: '10. Clinical: your Apple family, no invitations', skin: 'clinical', View: V10 },
];

function address(): URLSearchParams { try { return new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''); } catch { return new URLSearchParams(); } }
/** The version's name and nothing else, for a page that frames this one. */
function announce(title: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*');
}

export function SetMfm({ version, state }: { version: number; state: StateName | null }) {
  const { title, skin, View } = VERSIONS[version - 1] ?? VERSIONS[0], store = useFamilyStore(state ?? 'start');
  // The gallery announces the page's own name as it mounts; the version's name follows it.
  const say = useCallback(() => { setTimeout(() => announce(title), 0); }, [title]);
  return <SkinContext.Provider value={skins[skin]}><FamilyContext.Provider value={store}><AnnounceContext.Provider value={say}><Phone><View state={state} /></Phone></AnnounceContext.Provider></FamilyContext.Provider></SkinContext.Provider>;
}

export function SetMfmPage() {
  const [at] = useState(() => { const q = address(), v = Number(q.get('v')), state = q.get('state'), text = q.get('text') ?? 'standard'; return { version: v >= 1 && v <= VERSIONS.length ? Math.floor(v) : 1, state: isState(state) ? state : null, text: text in PREVIEW_TEXT_SCALE ? PREVIEW_TEXT_SCALE[text as PreviewText] : 1, motion: q.get('motion') }; });
  const prefs = useAccessibilityPrefs(), [loaded, failed] = useFonts({ Newsreader400: require('./fonts/Newsreader400.ttf'), Newsreader500: require('./fonts/Newsreader500.ttf') });
  useEffect(() => { if (Platform.OS === 'web') document.title = 'Family membership: ten takes'; }, []);
  if (!loaded && !failed) return null;
  return <TextScaleOverride fontScale={at.text === 1 ? null : at.text}><CalmContext.Provider value={at.motion === 'reduced' || (at.motion !== 'full' && prefs.reduceMotion)}><SetMfm version={at.version} state={at.state} /></CalmContext.Provider></TextScaleOverride>;
}
