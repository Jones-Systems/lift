// Exercise snacks, standard style: ten working versions of one flow. Opened by the gallery at
// ?gallery=1&page=layouts-ls3&chrome=0&v=1 to v=10, with &state=<name> for the main states. The page shows only the app.
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { C, SettingsContext, usePhone } from './kit';
import { useFlow, type Flow } from './model';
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

export type VersionProps = { f: Flow };
export const VERSIONS: readonly { title: string; View: ComponentType<VersionProps> }[] = [
  { title: '1. Person on stage, controls at your thumb', View: V1 },
  { title: '2. Your workday, with room in it', View: V2 },
  { title: '3. Everything on one page, one tap logs', View: V3 },
  { title: '4. Tonight above, now below', View: V4 },
  { title: '5. All on the lock screen', View: V5 },
  { title: '6. One question, then one number', View: V6 },
  { title: '7. Propped up sideways, hands free', View: V7 },
  { title: '8. Your workday in full-width bands', View: V8 },
  { title: '9. One big number beside the person', View: V9 },
  { title: '10. Large lettering, sets as numerals', View: V10 },
];

const query = (): URLSearchParams => { try { return new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''); } catch { return new URLSearchParams(); } };
const SIZES: Record<string, number> = { standard: 1, large: 1.5, ax2: 1.94 };

export function LS3Page() {
  const q = useMemo(query, []), at = Math.min(VERSIONS.length, Math.max(1, Number(q.get('v')) || 1)) - 1;
  return <LS3Version index={at} state={q.get('state')} scale={SIZES[q.get('text') ?? ''] ?? 1} motion={q.get('motion')} />;
}
export function LS3Version({ index, state = null, scale = 1, motion = null }: { index: number; state?: string | null; scale?: number; motion?: string | null }) {
  const { title, View: Version } = VERSIONS[index], f = useFlow(state), phone = usePhone(), [system, setSystem] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled?.().then(setSystem, () => undefined); const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setSystem); return () => sub?.remove?.(); }, []);
  const settings = useMemo(() => ({ scale, calm: motion === 'reduced' || (motion !== 'full' && system), ...phone }), [scale, motion, system, phone.width, phone.height]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    // The gallery shell names its page when it opens; saying the version's own name a moment later makes it the last word.
    const say = () => window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'), later = setTimeout(say, 60); say();
    return () => clearTimeout(later);
  }, [title, f.s.view, f.s.snack, f.s.done.length]);
  return (
    <SettingsContext.Provider value={settings}>
      <View testID={`ls3-v${index + 1}`} style={{ flex: 1, backgroundColor: C.paper, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: phone.height < 500 ? undefined : 440, overflow: 'hidden' }}><Version f={f} /></View>
      </View>
    </SettingsContext.Provider>
  );
}
