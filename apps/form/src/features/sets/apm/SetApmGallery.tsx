// The gallery page of this set: `?gallery=1&page=set-apm&chrome=0&v=1` to `v=10`, with `&state=<name>` for the main states
// (model.ts, PRESETS). Only the app shows. Each version is a whole small flow over invented data; nothing is asked for real.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import {
  PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice,
} from '../../../gallery/GalleryPreview';
import { PRESETS } from './model';
import { ApmProvider, useCalm } from './store';
import { PhoneQuestion, PhoneSettings } from './system';
import type { Look } from './tokens';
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

export const VERSIONS: readonly { title: string; look: Look['id']; Flow: ComponentType }[] = [
  { title: '1. Standard: two ways, side by side', look: 'standard', Flow: V1 },
  { title: '2. Standard: the line it would change', look: 'standard', Flow: V2 },
  { title: '3. Standard: try it first', look: 'standard', Flow: V3 },
  { title: '4. Standard: where will your phone be?', look: 'standard', Flow: V4 },
  { title: '5. Refined: one page in sentences', look: 'refined', Flow: V5 },
  { title: '6. Refined: Coach asks when there is a reason', look: 'refined', Flow: V6 },
  { title: '7. Refined: you choose when Form may ask', look: 'refined', Flow: V7 },
  { title: '8. Clinical: every look, on record', look: 'clinical', Flow: V8 },
  { title: '9. Clinical: lent for one workout', look: 'clinical', Flow: V9 },
  { title: '10. Clinical: what you did by hand', look: 'clinical', Flow: V10 },
];
const FONTS = { ApmSerif400: require('./fonts/Newsreader_400Regular.ttf'), ApmSerif500: require('./fonts/Newsreader_500Medium.ttf') };
const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = {
  text: PREVIEW_TEXT_OPTIONS.map((o) => o.value), motion: PREVIEW_MOTION_OPTIONS.map((o) => o.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};
const web = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (key: string): string | null => { try { return web ? new URLSearchParams(window.location.search).get(key) : null; } catch { return null; } };

export function SetApmGallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED), [fonts] = useFonts(FONTS), calm = useCalm(previewReduceMotion(params.motion));
  const [index] = useState(() => Math.min(VERSIONS.length, Math.max(1, Number(asked('v')) || 1)) - 1), [opening] = useState(() => { const name = (asked('state') ?? '').toLowerCase(); return name in PRESETS ? name : 'start'; });
  const { title, look, Flow } = VERSIONS[index];
  const tell = useCallback(() => { if (web) window.setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); }, [title]);
  useEffect(() => { tell(); }, [tell, fonts]);
  return (
    <PreviewPage id="set-apm" title={title} subtitle="Asking for permissions at the right moment · invented workout" params={params} captionLead="Permissions"
      limits="Stand-ins for the iPhone’s questions and Settings. Nothing is asked, read, recorded or sent. This page doesn’t prove native permission, camera, speech or notification behavior."
      controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix="set-apm-gallery" />}>
      {fonts ? <ApmProvider look={look} opening={opening} calm={calm} tell={tell}><View style={{ flex: 1 }}><Flow /><PhoneQuestion /><PhoneSettings /></View></ApmProvider> : null}
    </PreviewPage>
  );
}
