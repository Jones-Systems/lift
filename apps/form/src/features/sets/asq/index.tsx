// The gallery page for the health questions set: ?gallery=1&page=set-asq&chrome=0&v=1 to v=10, with &state=<name>.
// Only the app shows. `text=ax2` or `text=large` and `motion=reduced` work as on the other gallery pages.
import { useFonts } from 'expo-font';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, useWindowDimensions, View } from 'react-native';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { SimulatedChrome } from '../../../variants/a/frame';
import { PhoneProvider, styleOf, type StateName, type VersionProps } from './kit';
import { frame, LOOKS } from './tokens';
import V1 from './versions/V1';
import V2 from './versions/V2';
import V3 from './versions/V3';
import V4 from './versions/V4';
import V5 from './versions/V5';
import V6 from './versions/V6';
import V7 from './versions/V7';
import V8 from './versions/V8';
import V9 from './versions/V9';
import V10 from './versions/V10';

export const VERSIONS: readonly { title: string; View: ComponentType<VersionProps> }[] = [
  { title: '1. Standard: one page, and the button says what happens', View: V1 },
  { title: '2. Standard: in your own words, read back to you', View: V2 },
  { title: '3. Standard: the plan asks, beside what it would change', View: V3 },
  { title: '4. Standard: a note for the doctor writes itself', View: V4 },
  { title: '5. Refined: one page about you, filled in and signed', View: V5 },
  { title: '6. Refined: who looks after you, then three steps', View: V6 },
  { title: '7. Refined: your health as a line in time', View: V7 },
  { title: '8. Clinical: an ordinary day, from the stairs to a check-up', View: V8 },
  { title: '9. Clinical: one question, four honest answers', View: V9 },
  { title: '10. Clinical: head to toe on the 3D person', View: V10 },
];
export const STATES: readonly StateName[] = ['find', 'ask', 'clear', 'first', 'wait', 'back', 'later', 'workout', 'stop', 'problem', 'private'];

const SERIFS = { Newsreader400: require('./fonts/Newsreader_400Regular.ttf'), Newsreader400Italic: require('./fonts/Newsreader_400Regular_Italic.ttf'), Newsreader500: require('./fonts/Newsreader_500Medium.ttf') };

function ask(name: string): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try { return new URLSearchParams(window.location.search).get(name); } catch { return null; }
}
/** Tells a page that frames this one which version is showing. */
function announce(title: string): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.parent?.postMessage !== 'function') return;
  window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*');
}

export function SetAsqPage({ version, state }: { version?: number; state?: StateName }) {
  const [fonts] = useFonts(SERIFS), size = useWindowDimensions(), [less, setLess] = useState(false);
  const v = Math.min(10, Math.max(1, version ?? (Number.parseInt(ask('v') ?? '1', 10) || 1))), wanted = (state ?? ask('state') ?? 'find') as StateName, start = STATES.includes(wanted) ? wanted : 'find', { title, View: Version } = VERSIONS[v - 1];
  const motion = ask('motion'), text = ask('text') as PreviewText | null;
  useEffect(() => { let on = true; AccessibilityInfo.isReduceMotionEnabled().then((x) => { if (on) setLess(x); }, () => undefined); return () => { on = false; }; }, []);
  useEffect(() => { announce(title); }, [title]);
  // A phone fills the window; a wide window shows one phone in the middle.
  const wide = size.width > frame.most, height = wide ? Math.min(size.height, frame.tallest) : size.height, look = LOOKS[styleOf(v)];
  const phone = useMemo(() => ({ look, scale: (text && PREVIEW_TEXT_SCALE[text]) || 1, calm: motion === 'reduced' || (motion !== 'full' && less), short: height < frame.notch, announce: () => announce(title) }), [look, text, motion, less, height, title]);
  if (!fonts) return <View style={{ flex: 1, backgroundColor: look.color.paper }} />;
  return (
    <View testID="set-asq" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: look.color.paper }}>
      <View style={{ width: '100%', maxWidth: wide ? frame.width : undefined, height: '100%', maxHeight: height, overflow: 'hidden' }}>
        <PhoneProvider value={phone}><Version key={`${v}:${start}`} start={start} />{phone.short ? null : <SimulatedChrome />}</PhoneProvider>
      </View>
    </View>
  );
}
