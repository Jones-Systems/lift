// The shared preview chrome for gallery pages written before `PreviewPage` existed (Foundation and Paper figure). They
// keep their own content and gain what every lane page has: the Text size, Motion and Device choices, the device column
// with stand-in safe-area insets, the caption and limits, `chrome=0` captures and the web URL sync. The page's own motion
// row still works: left on "System motion" it follows the Motion chip here, and set to Reduced or Full it wins.
// Development surface only, like the rest of `src/gallery`.
import type { ComponentType } from 'react';
import { MotionProvider } from '../features/shared/motionProvider';
import {
  PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams,
  type PreviewBaseParams, type PreviewDevice,
} from './GalleryPreview';

const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = {
  text: PREVIEW_TEXT_OPTIONS.map(option => option.value),
  motion: PREVIEW_MOTION_OPTIONS.map(option => option.value),
  device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[],
  chrome: ['1', '0'],
};

export type FramedPageSpec = Readonly<{
  /** The registry id; the page root is `${id}-gallery` and its chips are `${id}-gallery-<choice>-<value>`. */
  id: string;
  /** The header title. It differs from the page's own heading so the two never read as one repeated title. */
  title: string;
  subtitle: string;
  captionLead: string;
  limits: string;
  Page: ComponentType;
}>;

/** Wraps an older gallery page in the shared preview chrome. */
export function framedGalleryPage(spec: FramedPageSpec): ComponentType {
  const { id, title, subtitle, captionLead, limits, Page } = spec;
  function FramedGalleryPage() {
    const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
    return (
      <PreviewPage id={id} title={title} subtitle={subtitle} params={params} captionLead={captionLead} limits={limits}
        controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix={`${id}-gallery`} />}>
        <MotionProvider reduceMotion={previewReduceMotion(params.motion)}>
          <Page />
        </MotionProvider>
      </PreviewPage>
    );
  }
  FramedGalleryPage.displayName = `FramedGalleryPage(${id})`;
  return FramedGalleryPage;
}
