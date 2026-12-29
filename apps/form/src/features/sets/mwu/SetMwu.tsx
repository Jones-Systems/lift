// Warming up and winding down, ten takes. `&v=1` to `&v=10` picks one, `&state=<name>` opens it part way. Sample data only.
import { useFonts } from 'expo-font';
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { MotionProvider } from '../../shared/motionProvider';
import { asked } from './flow';
import { Look } from './kit';
import type { StyleName } from './tokens';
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

export type VersionProps = { state: string };
export const VERSIONS: readonly { title: string; style: StyleName; View: ComponentType<VersionProps> }[] = [
  { title: '1. Standard: the first exercise starts from nothing', style: 'standard', View: V1 },
  { title: '2. Standard: one steady flow that leads you', style: 'standard', View: V2 },
  { title: '3. Standard: takes off what you’ve already done', style: 'standard', View: V3 },
  { title: '4. Standard: the whole visit on one line', style: 'standard', View: V4 },
  { title: '5. Refined: easier, or about the same?', style: 'refined', View: V5 },
  { title: '6. Refined: one paragraph, then the phone goes down', style: 'refined', View: V6 },
  { title: '7. Refined: the usual?', style: 'refined', View: V7 },
  { title: '8. Clinical: the lighter sets, worked out', style: 'clinical', View: V8 },
  { title: '9. Clinical: warm up in the gaps', style: 'clinical', View: V9 },
  { title: '10. Clinical: check three, prepare what needs it', style: 'clinical', View: V10 },
];
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };

export function SetMwu({ v, state }: { v?: number; state?: string }) {
  const wanted = v ?? Number(asked('v') ?? 1), n = Number.isInteger(wanted) && wanted >= 1 && wanted <= VERSIONS.length ? wanted : 1, { title, style, View } = VERSIONS[n - 1], motion = asked('motion');
  const [ready, failed] = useFonts({ MwuNewsreader400: require('./fonts/Newsreader400.ttf'), MwuNewsreader500: require('./fonts/Newsreader500.ttf') });
  if (style === 'refined' && !ready && !failed) return null;
  return (
    <MotionProvider reduceMotion={motion === 'reduced' ? true : motion === 'full' ? false : undefined}>
      <Look name={style} scale={TEXT[asked('text') ?? ''] ?? 1}><Told title={title}><View state={state ?? asked('state') ?? ''} /></Told></Look>
    </MotionProvider>
  );
}
/** Tells the page that frames this preview which version shows: on load, and again after every tap, since a tap changes the screen. */
function Told({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const tell = () => setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0), first = tell();
    document.addEventListener('click', tell); return () => { clearTimeout(first); document.removeEventListener('click', tell); };
  }, [title]);
  return <>{children}</>;
}
