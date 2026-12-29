// Gallery page for "The log leads": `?gallery=1&page=flow-wk4&chrome=0`, with `&state=<name>` to open it part way (the names
// are in model.ts). It tells a page that frames it which screen shows, by name only.
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice } from '../../../gallery/GalleryPreview';
import { useAccessibilityPrefs } from '../../../variants/a/theme';
import { Flow, stateInAddress } from './Flow';

const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = {
  text: PREVIEW_TEXT_OPTIONS.map((o) => o.value), motion: PREVIEW_MOTION_OPTIONS.map((o) => o.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};

export function FlowWk4Gallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED), system = useAccessibilityPrefs(), [start] = useState(stateInAddress);
  // After the gallery's own message on load, so the last one heard is the screen that shows.
  const announce = useCallback((screen: string) => { if (Platform.OS === 'web') setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen }, '*'), 0); }, []);
  return (
    <PreviewPage id="flow-wk4" title="Doing a set: the log leads" subtitle="Weight, reps, last time and the sets in front · invented data" params={params} captionLead="The log leads"
      controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix="flow-wk4-gallery" />} limits="Invented data; nothing is saved or sent. Haptics, VoiceOver and native Dynamic Type need a device.">
      <Flow start={start} reduceMotion={previewReduceMotion(params.motion) ?? system.reduceMotion} onScreen={announce} />
    </PreviewPage>
  );
}
