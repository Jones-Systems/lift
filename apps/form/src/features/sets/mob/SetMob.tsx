// Onboarding into membership, ten takes. `&v=1` to `&v=10` picks one, `&state=<name>` opens it part way. Sample data only.
import { useFonts } from 'expo-font';
import { useEffect, type ComponentType } from 'react';
import { Platform } from 'react-native';
import { MotionProvider } from '../../shared/motionProvider';
import { SheetHost } from './common';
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

export type VersionProps = { state?: string | null };
export const VERSIONS: readonly { title: string; style: StyleName; View: ComponentType<VersionProps> }[] = [
  { title: '1. Standard: move first, questions after', style: 'standard', View: V1 },
  { title: '2. Standard: a finished guess you correct', style: 'standard', View: V2 },
  { title: '3. Standard: a free week, one question a day', style: 'standard', View: V3 },
  { title: '4. Standard: one thing that has become hard', style: 'standard', View: V4 },
  { title: '5. Refined: say it in your own words', style: 'refined', View: V5 },
  { title: '6. Refined: three finished plans, watch and swap', style: 'refined', View: V6 },
  { title: '7. Refined: two people, one phone', style: 'refined', View: V7 },
  { title: '8. Clinical: bring the routine you have', style: 'clinical', View: V8 },
  { title: '9. Clinical: a careful way back', style: 'clinical', View: V9 },
  { title: '10. Clinical: today only', style: 'clinical', View: V10 },
];
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };

/** Tells the page that frames this preview which version shows. */
function announce(screen: string) { if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent?.postMessage({ type: 'form-preview:screen', screen }, '*'); }

export function SetMob({ v, state }: { v?: number; state?: string }) {
  const wanted = v ?? Number(asked('v') ?? 1), n = Number.isInteger(wanted) && wanted >= 1 && wanted <= VERSIONS.length ? wanted : 1, { title, style, View } = VERSIONS[n - 1], motion = asked('motion');
  const [ready, failed] = useFonts({ MobNewsreader400: require('./fonts/Newsreader400.ttf'), MobNewsreader500: require('./fonts/Newsreader500.ttf') });
  if (style === 'refined' && !ready && !failed) return null;
  return (
    <MotionProvider reduceMotion={motion === 'reduced' ? true : motion === 'full' ? false : undefined}>
      <Look name={style} scale={TEXT[asked('text') ?? ''] ?? 1}><SheetHost><Told title={title}><View state={state ?? asked('state')} /></Told></SheetHost></Look>
    </MotionProvider>
  );
}
/** After the gallery's own message, and again after every tap, since a tap is what changes the screen. */
function Told({ title, children }: { title: string; children: React.ReactNode }) {
  useEffect(() => {
    const tell = () => setTimeout(() => announce(title), 0), first = tell();
    if (Platform.OS !== 'web' || typeof document === 'undefined') return () => clearTimeout(first);
    document.addEventListener('click', tell); return () => { clearTimeout(first); document.removeEventListener('click', tell); };
  }, [title]);
  return <>{children}</>;
}
