// "When the workout has to change halfway": ten different ways it could work, one address each.
// ?gallery=1&page=set-mbg&chrome=0&v=1 … v=10, with &state=<name> to open further in. Everything is invented; nothing is sent or kept.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useReducer, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SimulatedChrome } from '../../../variants/a/frame';
import { TextScaleOverride, useAccessibilityPrefs } from '../../../variants/a/theme';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { KitContext, type Kit } from './kit';
import { flowFor, reducer, STATES, type StateName } from './model';
import { HurtPage, PauseSheet } from './parts';
import { px, skins, type SkinId } from './tokens';
import { V1 } from './V1';
import { V2 } from './V2';
import { V3 } from './V3';
import { V4 } from './V4';
import { V5 } from './V5';
import { V6 } from './V6';
import { V7 } from './V7';
import { V8 } from './V8';
import { V9 } from './V9';
import { V10 } from './V10';

export type Version = { skin: SkinId; title: string; View: ComponentType };
export const VERSIONS: readonly Version[] = [
  { skin: 'standard', title: '1. Standard: the plan is a sentence you edit', View: V1 },
  { skin: 'standard', title: '2. Standard: drag the finish line', View: V2 },
  { skin: 'standard', title: '3. Standard: the rest asks before you get up', View: V3 },
  { skin: 'standard', title: '4. Standard: two movements take turns', View: V4 },
  { skin: 'refined', title: '5. Refined: only ever the next thing', View: V5 },
  { skin: 'refined', title: '6. Refined: suggested edits on the page', View: V6 },
  { skin: 'refined', title: '7. Refined: set it aside for later', View: V7 },
  { skin: 'clinical', title: '8. Clinical: spend the minutes yourself', View: V8 },
  { skin: 'clinical', title: '9. Clinical: slide to another movement', View: V9 },
  { skin: 'clinical', title: '10. Clinical: changes you switch on and off', View: V10 },
];

const query = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams());
const stateOf = (name: string | null): StateName => ((STATES as readonly string[]).includes(name ?? '') ? name as StateName : 'start');
const BEGAN = 14 * 60 + 5;

export function SetMbgPage() {
  const [asked] = useState(() => { const q = query(), v = Math.min(VERSIONS.length, Math.max(1, Number(q.get('v')) || 1)); return { v, state: stateOf(q.get('state')), text: (q.get('text') ?? 'standard') as PreviewText, motion: q.get('motion'), live3d: q.get('3d') !== '0' }; });
  const [ready] = useFonts({ MbgSerif: require('./assets/Newsreader500.ttf') });
  return ready ? <TextScaleOverride fontScale={PREVIEW_TEXT_SCALE[asked.text] ?? 1}><Shown v={asked.v} state={asked.state} motion={asked.motion} live3d={asked.live3d} /></TextScaleOverride> : null;
}

/** One version, running. Tests open it directly. */
export function Shown({ v, state = 'start', motion = null, live3d = true }: { v: number; state?: StateName; motion?: string | null; live3d?: boolean }) {
  const { skin: id, title, View: Version } = VERSIONS[v - 1], skin = skins[id], prefs = useAccessibilityPrefs(), calm = motion === 'reduced' || (motion !== 'full' && prefs.reduceMotion);
  const [flow, act] = useReducer(reducer, undefined, () => flowFor(state, Date.now(), { resting: v === 3, turns: v === 4 })), [now, setNow] = useState(() => Date.now()), [born] = useState(() => Date.now()), [size, setSize] = useState<{ width: number; height: number }>({ width: px.phoneWide, height: px.phoneHigh }), [paused, setPaused] = useState(false);
  useEffect(() => {
    const tick = () => { const time = Date.now(); setNow(time); if (flow.restEnds !== null && time >= flow.restEnds) act({ type: 'rest-over' }); };
    tick(); const id = setInterval(tick, 500); return () => clearInterval(id);
  }, [flow.restEnds]);
  useEffect(() => { if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'); }, [title, flow.phase]);
  const pause = useCallback(() => setPaused(true), []), left = flow.restEnds === null ? 0 : Math.max(0, Math.ceil((flow.restEnds - now) / 1000)), gone = BEGAN + Math.floor((now - born) / 1000);
  const kit = useMemo<Kit>(() => ({ skin, calm, size, flow, act, left, gone, pause, state, live3d }), [skin, calm, size, flow, left, gone, pause, state, live3d]);
  return (
    <KitContext.Provider value={kit}>
      <View style={g.stage}>
        <View testID="mbg-root" style={[g.phone, { backgroundColor: skin.paper }]} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((was) => (was.width === width && was.height === height ? was : { width, height })); }}>
          {flow.phase === 'hurt' ? <HurtPage /> : <Version />}
          {paused ? <PauseSheet onClose={() => setPaused(false)} /> : null}
          <SimulatedChrome />
        </View>
      </View>
    </KitContext.Provider>
  );
}

const g = StyleSheet.create({ stage: { flex: 1, alignItems: 'center' }, phone: { flex: 1, width: px.full, maxWidth: px.wide, overflow: 'hidden' } });
