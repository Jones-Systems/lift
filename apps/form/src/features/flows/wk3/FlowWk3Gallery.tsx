// The gallery page of this flow: `?gallery=1&page=flow-wk3&chrome=0`, with `&state=<name>` for each main state (model.ts, OPENINGS).
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import {
  PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice,
} from '../../../gallery/GalleryPreview';
import { MotionProvider } from '../../shared/motionProvider';
import { CueFlow } from './CueFlow';

const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = {
  text: PREVIEW_TEXT_OPTIONS.map((option) => option.value), motion: PREVIEW_MOTION_OPTIONS.map((option) => option.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};
const web = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (): string | null => { try { return web ? new URLSearchParams(window.location.search).get('state') : null; } catch { return null; } };

export function FlowWk3Gallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED), [opening] = useState(asked);
  const tell = useCallback((screen: string) => {
    if (!web) return;
    // The gallery shell announces the page by its title as it mounts; the flow's own screen comes after it.
    window.setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen }, '*'), 0);
  }, []);
  return (
    <PreviewPage id="flow-wk3" title="One cue at the right moment" subtitle="Doing a set with the phone on the floor · synthetic workout" params={params} captionLead="Cue flow"
      limits="Invented workout and inert logging. Speech uses the browser’s own voice. This page doesn’t prove native speech, haptics or Dynamic Type."
      controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix="flow-wk3-gallery" />}>
      <MotionProvider reduceMotion={previewReduceMotion(params.motion)}><CueFlow opening={opening} onScreen={tell} /></MotionProvider>
    </PreviewPage>
  );
}
