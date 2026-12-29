// Learning a movement over weeks: ten takes on one feature (?gallery=1&page=set-msk&chrome=0&v=1 to v=10). `&state=` opens a
// named moment, `&text=ax2|large` tries larger text and `&motion=reduced` stills the page. Everything is invented sample
// data: no camera, microphone or account is used, nothing makes a sound, and nothing is sent or kept.
import { useFonts } from 'expo-font';
import { useEffect, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, useWindowDimensions, View } from 'react-native';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { Env, type VersionProps } from './kit';
import { frame, looks, type LookName } from './tokens';
import V1 from './v1';
import V2 from './v2';
import V3 from './v3';
import V4 from './v4';
import V5 from './v5';
import V6 from './v6';
import V7 from './v7';
import V8 from './v8';
import V9 from './v9';
import V10 from './v10';

export type Version = Readonly<{ look: LookName; title: string; states: readonly string[]; Screen: ComponentType<VersionProps> }>;
/** The first state of each version is where someone finds the feature in the app. */
export const versions: readonly Version[] = [
  { look: 'standard', title: '1. Standard: five steps side by side', states: ['find', 'choose', 'check', 'steps', 'practise', 'gap', 'real', 'can', 'later'], Screen: V1 },
  { look: 'standard', title: '2. Standard: one minute while the kettle boils', states: ['today', 'first', 'choose', 'when', 'minute', 'felt', 'offer', 'gap', 'real', 'can', 'later'], Screen: V2 },
  { look: 'standard', title: '3. Standard: a slot inside your workout', states: ['plan', 'empty', 'choose', 'check', 'where', 'set', 'moved', 'gap', 'real', 'can'], Screen: V3 },
  { look: 'standard', title: '4. Standard: then and now', states: ['home', 'empty', 'first', 'setup', 'look', 'odd', 'compare', 'gap', 'can'], Screen: V4 },
  { look: 'refined', title: '5. Refined: mark where it gets hard', states: ['today', 'start', 'choose', 'check', 'mark', 'home', 'practise', 'again', 'gap', 'real', 'can', 'later'], Screen: V5 },
  { look: 'refined', title: '6. Refined: a page a week with your coach', states: ['page', 'coach', 'empty', 'what', 'why', 'check', 'practise', 'pain', 'gap', 'real', 'can', 'later'], Screen: V6 },
  { look: 'refined', title: '7. Refined: how much help today?', states: ['today', 'first', 'choose', 'check', 'have', 'home', 'less', 'gap', 'practise', 'felt', 'none', 'real', 'can', 'later'], Screen: V7 },
  { look: 'clinical', title: '8. Clinical: three signs decide', states: ['home', 'empty', 'choose', 'check', 'first', 'setup', 'hold', 'log', 'gap', 'real', 'can', 'later'], Screen: V8 },
  { look: 'clinical', title: '9. Clinical: one try first', states: ['home', 'empty', 'choose', 'setup', 'try', 'far', 'today', 'less', 'done', 'gap', 'can', 'later'], Screen: V9 },
  { look: 'clinical', title: '10. Clinical: what the movement needs', states: ['home', 'empty', 'choose', 'ask', 'part', 'practise', 'felt', 'gap', 'all', 'real', 'can', 'later'], Screen: V10 },
];

const query = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams());
/** Tells the page that frames the preview which version shows. It sends the title and nothing else. */
function announce(title: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*');
}

export function LearningSet() {
  const [fonts] = useFonts({ Newsreader500: require('./assets/Newsreader500.ttf') }), [params] = useState(query), space = useWindowDimensions(), [calm, setCalm] = useState(params.get('motion') === 'reduced');
  const n = Math.min(10, Math.max(1, Number(params.get('v')) || 1)), version = versions[n - 1], look = looks[version.look], wanted = params.get('state') ?? '', text = (params.get('text') ?? 'standard') as PreviewText;
  const size = { width: Math.min(frame.width, space.width), height: Math.min(frame.height, space.height) };
  useEffect(() => {
    if (params.has('motion')) return undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then(setCalm);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => sub.remove();
  }, [params]);
  // The gallery shell names the page once when it mounts, so the version's own title follows it, and again after each tap.
  useEffect(() => {
    const tell = () => { setTimeout(() => announce(version.title), 0); };
    tell(); if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    window.addEventListener('click', tell); return () => window.removeEventListener('click', tell);
  }, [version.title]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: look.quiet }}>
      <View testID="set-msk" style={{ flex: 1, width: '100%', maxWidth: frame.width, maxHeight: frame.height, overflow: 'hidden', backgroundColor: look.paper }}>
        {fonts ? <Env look={look} scale={PREVIEW_TEXT_SCALE[text] ?? 1} calm={calm} size={size}><version.Screen start={version.states.includes(wanted) ? wanted : version.states[0]} /></Env> : null}
      </View>
    </View>
  );
}
