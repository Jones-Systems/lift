// Cardio and heart rate beside strength: ten takes on one feature (?gallery=1&page=set-bcr&chrome=0&v=1 to v=10).
// `&state=` opens a named moment, `&text=ax2|large` tries larger text and `&motion=reduced` stills the page. Everything is
// invented sample data: no watch, health store, microphone or account is read, and nothing is sent or kept.
import { useFonts } from 'expo-font';
import { useEffect, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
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

export type Version = Readonly<{ n: number; look: LookName; title: string; idea: string; states: readonly string[]; Screen: ComponentType<VersionProps> }>;
/** The first state of each version is where someone finds the feature in the app. */
export const versions: readonly Version[] = [
  { n: 1, look: 'standard', title: '1. Standard: it noticed your walks', idea: 'Nothing to start: the phone notices outings and you say how each one felt.', states: ['today', 'sort', 'odd', 'week', 'empty', 'later'], Screen: V1 },
  { n: 2, look: 'standard', title: '2. Standard: I have this long', idea: 'Say how much time you have and see what fits today’s legs and weather.', states: ['today', 'inside', 'moving', 'done', 'later'], Screen: V2 },
  { n: 3, look: 'standard', title: '3. Standard: starts from a sentence', idea: 'Say or type what you did, or are about to do, and it becomes the entry.', states: ['today', 'heard', 'missing', 'moving', 'diary', 'later'], Screen: V3 },
  { n: 4, look: 'standard', title: '4. Standard: say a line out loud', idea: 'A few times on the way you say one line aloud, and that sets how hard you go.', states: ['today', 'moving', 'check', 'hard', 'done', 'later'], Screen: V4 },
  { n: 5, look: 'refined', title: '5. Refined: places you go', idea: 'Each place keeps its own history, so the same hill shows what has changed.', states: ['places', 'hill', 'out', 'forgot', 'back', 'empty', 'later'], Screen: V5 },
  { n: 6, look: 'refined', title: '6. Refined: ten minutes after dinner', idea: 'One short walk joined to something you already do, asked once an evening.', states: ['setup', 'evening', 'moving', 'turn', 'home', 'ignored', 'later'], Screen: V6 },
  { n: 7, look: 'refined', title: '7. Refined: is it enough?', idea: 'One honest answer about the week first, then the reasons and the ways to finish it.', states: ['answer', 'reasons', 'planned', 'moving', 'yes', 'early'], Screen: V7 },
  { n: 8, look: 'clinical', title: '8. Clinical: pulse beside your words', idea: 'Pulse is there for information, next to how it felt; lost and odd readings stay visible.', states: ['today', 'range', 'moving', 'lost', 'odd', 'done', 'nowatch', 'later'], Screen: V8 },
  { n: 9, look: 'clinical', title: '9. Clinical: lamp-post intervals', idea: 'Build rounds from lamp posts and tap anywhere as you pass each one.', states: ['build', 'hard', 'easy', 'missed', 'done', 'later'], Screen: V9 },
  { n: 10, look: 'clinical', title: '10. Clinical: one board for the week', idea: 'Lifting and cardio share one week, and two hard leg days in a row are pointed out.', states: ['plan', 'clash', 'moving', 'missed', 'done', 'later'], Screen: V10 },
];

const query = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams());
/** Tells the page that frames the preview which version shows. It sends the title and nothing else. */
export function announce(title: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*');
}

export function CardioSet() {
  const [fonts] = useFonts({ Newsreader500: require('./assets/Newsreader_500Medium.ttf') });
  const [params] = useState(query), window_ = useWindowDimensions(), [calm, setCalm] = useState(params.get('motion') === 'reduced');
  const version = versions.find((v) => String(v.n) === params.get('v')) ?? versions[0], wanted = params.get('state') ?? '', text = (params.get('text') ?? 'standard') as PreviewText;
  const start = version.states.includes(wanted) ? wanted : version.states[0], size = { width: Math.min(frame.width, window_.width), height: Math.min(frame.height, window_.height) };
  useEffect(() => {
    if (params.has('motion')) return undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then(setCalm);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => sub.remove();
  }, [params]);
  // The gallery shell names the page once when it mounts, so the version's own title follows it, and again after each tap.
  useEffect(() => {
    const tell = () => { setTimeout(() => announce(version.title), 0); };
    tell();
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    window.addEventListener('click', tell); return () => window.removeEventListener('click', tell);
  }, [version.title]);
  if (!fonts) return <View style={s.out} />;
  return (
    <View style={s.out}><View testID="set-bcr" style={[s.phone, { backgroundColor: looks[version.look].paper }]}>
      <Env look={looks[version.look]} scale={PREVIEW_TEXT_SCALE[text] ?? 1} calm={calm} size={size}><version.Screen start={start} /></Env>
    </View></View>
  );
}

const s = StyleSheet.create({
  out: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: looks.standard.quiet },
  phone: { flex: 1, width: '100%', maxWidth: frame.width, maxHeight: frame.height, overflow: 'hidden' },
});
