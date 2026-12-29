// Gallery page for the ten takes on notifications: `?gallery=1&page=set-snt&chrome=0&v=1` to `v=10`, with `&state=<name>` to
// open one part way. It tells a page that frames it which version shows, by title only.
import { useCallback, useMemo, useState, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import { useFonts } from 'expo-font';
import { PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice } from '../../../gallery/GalleryPreview';
import { useAccessibilityPrefs } from '../../../variants/a/theme';
import { EnvProvider, s, THEMES, type StyleName } from './ui';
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

export type Version = { title: string; style: StyleName; View: ComponentType<{ start: string }>; states: readonly string[] };
export const VERSIONS: readonly Version[] = [
  { title: '1. Standard: set on the workout itself', style: 'standard', View: V1, states: ['start', 'open', 'ask', 'refused', 'lock', 'away', 'later'] },
  { title: '2. Standard: one volume, Quiet to More', style: 'standard', View: V2, states: ['start', 'some', 'more', 'ask', 'refused', 'lock', 'ignored', 'later'] },
  { title: '3. Standard: one sentence, after coffee', style: 'standard', View: V3, states: ['start', 'line', 'ask', 'refused', 'lock', 'ignored', 'retired', 'later'] },
  { title: '4. Standard: one daily note', style: 'standard', View: V4, states: ['start', 'note', 'ask', 'refused', 'empty', 'lock', 'ignored', 'later'] },
  { title: '5. Refined: agreed with Coach', style: 'refined', View: V5, states: ['start', 'confirm', 'ask', 'refused', 'off', 'lock', 'ignored', 'later'] },
  { title: '6. Refined: notes to yourself', style: 'refined', View: V6, states: ['start', 'write', 'private', 'when', 'ask', 'refused', 'lock', 'ignored', 'later'] },
  { title: '7. Refined: which would you rather get?', style: 'refined', View: V7, states: ['start', 'pair', 'result', 'neither', 'ask', 'refused', 'lock', 'ignored', 'later'] },
  { title: '8. Clinical: the record is the control', style: 'clinical', View: V8, states: ['start', 'empty', 'ask', 'refused', 'lock', 'entry', 'ignored', 'later'] },
  { title: '9. Clinical: a map of your week', style: 'clinical', View: V9, states: ['start', 'map', 'ask', 'refused', 'lock', 'quiet', 'away', 'ignored', 'later'] },
  { title: '10. Clinical: a weekly limit, in order', style: 'clinical', View: V10, states: ['start', 'limit', 'ask', 'refused', 'lock', 'ignored', 'later'] },
];

const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = { text: PREVIEW_TEXT_OPTIONS.map((o) => o.value), motion: PREVIEW_MOTION_OPTIONS.map((o) => o.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'] };
function address(): { v: number; state: string } {
  if (Platform.OS !== 'web') return { v: 1, state: 'start' };
  try { const q = new URLSearchParams(window.location.search), v = Number(q.get('v')); return { v: v >= 1 && v <= VERSIONS.length ? Math.floor(v) : 1, state: (q.get('state') ?? 'start').toLowerCase() }; } catch { return { v: 1, state: 'start' }; }
}

/** One version on its own, for the gallery and the test. */
export function SntVersion({ n, start, calm, onScreen }: { n: number; start: string; calm: boolean; onScreen?: (title: string) => void }) {
  const version = VERSIONS[n - 1], known = version.states.includes(start) ? start : 'start', announce = useCallback(() => onScreen?.(version.title), [onScreen, version]), env = useMemo(() => ({ th: THEMES[version.style], calm, announce }), [version, calm, announce]);
  return <EnvProvider value={env}><View style={[s.flex, { backgroundColor: env.th.paper }]}><version.View start={known} /></View></EnvProvider>;
}
export function SetSntGallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED), system = useAccessibilityPrefs(), [{ v, state }] = useState(address), [ready, failed] = useFonts({ SntSerif: require('./Newsreader500.ttf') });
  // After the gallery's own message on load, so the last one heard is this version.
  const announce = useCallback((screen: string) => { if (Platform.OS === 'web') setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen }, '*'), 0); }, []);
  return (
    <PreviewPage id="set-snt" title="Notifications you control: ten takes" subtitle={VERSIONS[v - 1].title} params={params} captionLead={VERSIONS[v - 1].title} controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix="set-snt-gallery" />} limits="Invented data; nothing is sent or scheduled. Real notifications, haptics and VoiceOver need a device.">
      {ready || failed ? <SntVersion n={v} start={state} calm={previewReduceMotion(params.motion) ?? system.reduceMotion} onScreen={announce} /> : null}
    </PreviewPage>
  );
}
