// The gallery page of the ten layouts: `?gallery=1&page=layouts-ly3&chrome=0&v=1` to `v=10`, with `&state=<name>` for a
// main state. With `chrome=0` it shows only the app.
import { useMemo, useReducer, useState, type ComponentType } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PreviewChips, PreviewCommonChips, PreviewPage, PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, usePreviewParams, type PreviewBaseParams, type PreviewDevice } from '../../../gallery/GalleryPreview';
import { useAccessibilityPrefs, useTextScale } from '../../../variants/a/theme';
import { VERSION_TITLE } from './flow';
import { nameOf, open, reduce } from './model';
import { Room, s, Tint } from './ui';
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
import { TITLES, type VersionId } from './versions';

const PAGES: Record<VersionId, ComponentType> = { 1: V1, 2: V2, 3: V3, 4: V4, 5: V5, 6: V6, 7: V7, 8: V8, 9: V9, 10: V10 };
const IDS = TITLES.map((_, i) => String(i + 1));

/** One layout with its own state. */
export function Layout({ v, start = '', reduceMotion }: { v: number; start?: string; reduceMotion?: boolean }) {
  const from = nameOf(start), [state, act] = useReducer(reduce, from, open), prefs = useAccessibilityPrefs(), still = reduceMotion ?? prefs.reduceMotion;
  const view = useWindowDimensions(), insets = useSafeAreaInsets(), [box, setBox] = useState({ w: view.width, h: view.height }), big = useTextScale().fontScale >= 1.5, short = box.h < 720;
  const room = useMemo(() => ({ s: state, act, from, still, w: box.w, h: box.h, top: short ? 14 : Math.max(insets.top - 8, 14), bottom: short ? 12 : Math.max(insets.bottom - 6, 12), short, big }), [state, from, still, box, insets, short, big]);
  const Page = PAGES[v as VersionId] ?? V1; VERSION_TITLE.now = TITLES[v - 1] ?? TITLES[0];
  return (
    <View testID="ly3" style={s.fill} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (w > 1 && (w !== box.w || h !== box.h)) setBox({ w, h }); }}>
      <Room.Provider value={room}><Tint tone="paper"><Page /></Tint></Room.Provider>
    </View>
  );
}

type Params = PreviewBaseParams & { v: string };
const DEFAULTS: Params = { v: '1', text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  v: IDS, text: PREVIEW_TEXT_OPTIONS.map((o) => o.value), motion: PREVIEW_MOTION_OPTIONS.map((o) => o.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};
const asked = (): string => { try { return Platform.OS === 'web' ? new URLSearchParams(window.location.search).get('state') ?? '' : ''; } catch { return ''; } };
export function LayoutsLy3Page() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED), [start] = useState(asked), v = Number(params.v);
  return (
    <PreviewPage id="layouts-ly3" title="Alignment and the small muscles" subtitle="Ten layouts of one flow · sample answers" params={params} captionLead={TITLES[v - 1]}
      limits="Sample answers and dates. Nothing is saved or sent. The check describes how someone stands; it does not diagnose."
      controls={<><PreviewChips label="Version" value={params.v} options={IDS.map((value) => ({ value, label: value }))} testIDPrefix="layouts-ly3-v" onChange={(next) => setParams({ v: next })} /><PreviewCommonChips params={params} onChange={setParams} testIDPrefix="layouts-ly3-gallery" /></>}>
      <Layout key={v} v={v} start={start} reduceMotion={params.motion === 'system' ? undefined : params.motion === 'reduced'} />
    </PreviewPage>
  );
}
