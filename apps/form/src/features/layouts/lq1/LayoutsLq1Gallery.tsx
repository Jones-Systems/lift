// The gallery page of these ten versions: `?gallery=1&page=layouts-lq1&chrome=0&v=1` to `v=10`, with `&state=<name>` for
// each main state (model.ts, OPENINGS).
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import {
  PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice,
} from '../../../gallery/GalleryPreview';
import { MotionProvider } from '../../shared/motionProvider';
import { versionAt } from './versions';

const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = {
  text: PREVIEW_TEXT_OPTIONS.map((option) => option.value), motion: PREVIEW_MOTION_OPTIONS.map((option) => option.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};
const web = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (name: string): string | null => { try { return web ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };

export function LayoutsLq1Gallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED), [opening] = useState(() => asked('state')), [version] = useState(() => versionAt(asked('v'))), { title, Screen } = version;
  const tell = useCallback(() => {
    if (!web) return;
    // The gallery shell announces the page by its own title as it mounts; the version's title comes after it.
    window.setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0);
  }, [title]);
  return (
    <PreviewPage id="layouts-lq1" title={title} subtitle="Straight into the workout, cues first · synthetic workout" params={params} captionLead={title}
      limits="Invented workout and inert logging. This page doesn’t prove native touch, haptics or Dynamic Type."
      controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix="layouts-lq1-gallery" />}>
      <MotionProvider reduceMotion={previewReduceMotion(params.motion)}><Screen opening={opening} onScreen={tell} /></MotionProvider>
    </PreviewPage>
  );
}
