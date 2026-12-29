// The gallery page of this set: ?gallery=1&page=set-teq&chrome=0&v=1 to v=10, with &state=<name> for the main states.
import { useCallback, useMemo, type ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { MotionProvider } from '../../shared/motionProvider';
import { LookProvider, LOOKS, TellContext, useTeqFonts, type LookName, type VersionProps } from './look';
import { V1 } from './versions/V1';
import { V2 } from './versions/V2';
import { V3 } from './versions/V3';
import { V4 } from './versions/V4';
import { V5 } from './versions/V5';
import { V6 } from './versions/V6';
import { V7 } from './versions/V7';
import { V8 } from './versions/V8';
import { V9 } from './versions/V9';
import { V10 } from './versions/V10';

export const VERSIONS: readonly { title: string; look: LookName; Component: ComponentType<VersionProps> }[] = [
  { title: '1. Standard: can you do this here?', look: 'standard', Component: V1 },
  { title: '2. Standard: places laid over the days', look: 'standard', Component: V2 },
  { title: '3. Standard: what goes in the bag', look: 'standard', Component: V3 },
  { title: '4. Standard: what you can make from what’s here', look: 'standard', Component: V4 },
  { title: '5. Refined: one sentence you can change', look: 'refined', Component: V5 },
  { title: '6. Refined: hold the plan, or send it along', look: 'refined', Component: V6 },
  { title: '7. Refined: every workout in three arrangements', look: 'refined', Component: V7 },
  { title: '8. Clinical: your weights against the plan', look: 'clinical', Component: V8 },
  { title: '9. Clinical: a picture, read as guesses', look: 'clinical', Component: V9 },
  { title: '10. Clinical: a trip as marked changes', look: 'clinical', Component: V10 },
];
const web = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (name: string): string | null => { try { return web ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };
const SCALE: Record<string, number> = { ax2: 1.94, large: 2.35, medium: 1.3 };

export function TeqGallery() {
  const ready = useTeqFonts();
  const { version, state, scale, still } = useMemo(() => {
    const at = Math.min(VERSIONS.length, Math.max(1, Number.parseInt(asked('v') ?? '1', 10) || 1));
    return { version: VERSIONS[at - 1], state: asked('state'), scale: SCALE[asked('text') ?? ''] ?? 1, still: asked('motion') === 'reduced' };
  }, []);
  const tell = useCallback(() => {
    // The gallery shell names the page as it mounts; the version's own title comes after it.
    if (web) window.setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: version.title }, '*'), 0);
  }, [version]);
  const Version = version.Component, look = LOOKS[version.look];
  return (
    <View style={[css.stage, { backgroundColor: look.bg }]}>
      <View style={css.phone}>
        {ready ? <MotionProvider reduceMotion={still ? true : undefined}><LookProvider look={version.look} scale={scale}><TellContext.Provider value={tell}><Version state={state} onScreen={tell} /></TellContext.Provider></LookProvider></MotionProvider> : null}
      </View>
    </View>
  );
}
const css = StyleSheet.create({ stage: { flex: 1, alignItems: 'center' }, phone: { flex: 1, width: '100%', maxWidth: 480 } });
