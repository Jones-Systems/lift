// Gallery page for ten takes on "Goals from everyday life": ?gallery=1&page=set-sgl&chrome=0&v=1 to v=10, with &state= for
// the main states, &text=ax2|large for larger words and &motion=reduced. Only the app shows. Development surface only.
import { useFonts } from 'expo-font';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { STATES, type StateName, type VersionProps } from './data';
import { k, LOOKS, type LookId } from './tokens';
import { FrameContext } from './ui';
import { VERSIONS } from './versions';

const FONTS = { Newsreader400: require('./fonts/Newsreader400.ttf'), Newsreader500: require('./fonts/Newsreader500.ttf') };
const query = (name: string) => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

/** Tells a page that frames the app which take is open. Only its title is sent. */
export function announce(title: string) { if (Platform.OS === 'web' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'); }

export function SetSgl({ v, start, text = 'standard', reduced = false }: { v: number; start: StateName | null; text?: PreviewText; reduced?: boolean }) {
  const one = VERSIONS[Math.min(VERSIONS.length, Math.max(1, v)) - 1], Take: ComponentType<VersionProps> = one.Take, size = useWindowDimensions(), system = useReduceMotion();
  const frame = useMemo(() => ({ look: LOOKS[one.look as LookId], scale: PREVIEW_TEXT_SCALE[text], calm: reduced || system, width: Math.min(size.width, k.phone), height: size.height }), [one, text, reduced, system, size.width, size.height]);
  return (
    <FrameContext.Provider value={frame}>
      <View testID={`set-sgl-v${v}`} style={{ flex: 1, width: '100%', maxWidth: k.phone, alignSelf: 'center', backgroundColor: frame.look.paper, overflow: 'hidden' }}><Take start={start} /></View>
    </FrameContext.Provider>
  );
}

export function SetSglPage() {
  const [ready, error] = useFonts(FONTS);
  const [asked] = useState(() => { const v = Number(query('v') ?? 1), state = query('state') as StateName | null, text = query('text') as PreviewText | null; return { v: Number.isInteger(v) && v >= 1 && v <= VERSIONS.length ? v : 1, start: state && STATES.includes(state) ? state : null, text: text && text in PREVIEW_TEXT_SCALE ? text : 'standard' as const, reduced: query('motion') === 'reduced' }; });
  const title = VERSIONS[asked.v - 1].title;
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    // The gallery shell names the page when it mounts; the take's own title follows it, and again whenever the screen changes.
    let last = ''; const say = () => { const now = document.querySelector('[role="heading"], h1, h2')?.textContent ?? ''; if (now !== last) { last = now; announce(title); } };
    const id = window.setTimeout(() => announce(title), 0), root = document.getElementById('root') ?? document.body, watch = new MutationObserver(() => window.requestAnimationFrame(say)); watch.observe(root, { childList: true, subtree: true });
    return () => { window.clearTimeout(id); watch.disconnect(); };
  }, [title]);
  if (!ready && !error) return <View style={{ flex: 1 }} />;
  return <SetSgl {...asked} />;
}
