// Gallery page for the Body assessment (web: ?gallery=1&page=body-assessment). It shows the fixture frames from
// `BodyGallery` (the real Measure page left mid-entry with rejected answers, open for editing an entry, and just after a
// removal with its Undo offer, and the real Results page) inside the
// shared preview column: a stand-in iPhone 17 or 17 Pro Max at Standard, AX2 or Large text, with Reduce Motion
// left to the system or forced on or off. Every value is invented, every handler is inert, and nothing is read,
// sent or kept. Each choice is also a web URL parameter.
//
// This lives beside `BodyGallery.tsx`, not in it: that file is checked against the Body import allowlist
// (`__tests__/entry.test.cjs`), and the preview controls import icons and safe-area modules the allowlist forbids.
//
// What this does not prove: VoiceOver, native Dynamic Type, or the live Body flow's navigation and session handling.
import {
  PreviewChips, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams,
  type PreviewDevice, type PreviewMotion, type PreviewText,
} from '../gallery/GalleryPreview';
import { FoundationProvider } from '../features/shared/foundation';
import { BODY_GALLERY_FRAMES, BodyGalleryFrame, type BodyGalleryFrameId } from './BodyGallery';

/* ---------------- the page's choices ---------------- */

type Detail = 'basic' | 'advanced';
type Params = { frame: BodyGalleryFrameId; detail: Detail; text: PreviewText; motion: PreviewMotion; device: PreviewDevice; chrome: '1' | '0' };
const DEFAULTS: Params = { frame: 'body-measure-errors', detail: 'basic', text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  frame: BODY_GALLERY_FRAMES,
  detail: ['basic', 'advanced'],
  text: ['standard', 'ax2', 'large'],
  motion: ['system', 'reduced', 'full'],
  device: ['17', '17-pro-max'],
  chrome: ['1', '0'],
};

const FRAME_LABEL: Record<BodyGalleryFrameId, string> = {
  'body-measure-errors': 'Measure with errors', 'body-measure-edit': 'Editing an entry', 'body-measure-undo': 'Undo after removing',
  'body-results': 'Results',
};
const FRAME_OPTIONS = BODY_GALLERY_FRAMES.map((value) => ({ value, label: FRAME_LABEL[value] }));
const DETAIL_LABEL: Record<Detail, string> = { basic: 'Basic', advanced: 'Advanced' };
const DETAIL_OPTIONS = (Object.keys(DETAIL_LABEL) as Detail[]).map((value) => ({ value, label: DETAIL_LABEL[value] }));
const LIMITS_NOTE = 'Synthetic values and inert handlers. This page doesn’t prove VoiceOver, native Dynamic Type or the live Body flow.';

export function BodyGalleryPage() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  return (
    <FoundationProvider scopeKey="body-assessment-gallery" reduceMotion={previewReduceMotion(params.motion)}>
      <Page params={params} setParams={setParams} />
    </FoundationProvider>
  );
}

function Page({ params, setParams }: { params: Params; setParams: (patch: Partial<Params>) => void }) {
  return (
    <PreviewPage id="body-assessment" title="Body assessment" subtitle="Synthetic measurements · nothing is saved or sent" params={params}
      captionLead={`${FRAME_LABEL[params.frame]} · ${DETAIL_LABEL[params.detail]}`} limits={LIMITS_NOTE}
      controls={(
        <>
          <PreviewChips label="Frame" value={params.frame} options={FRAME_OPTIONS} testIDPrefix="body-assessment-gallery-frame"
            onChange={(frame) => setParams({ frame })} />
          <PreviewChips label="Detail" value={params.detail} options={DETAIL_OPTIONS} testIDPrefix="body-assessment-gallery-detail"
            onChange={(detail) => setParams({ detail })} />
          <PreviewCommonChips params={params} onChange={setParams} testIDPrefix="body-assessment-gallery" />
        </>
      )}>
      <BodyGalleryFrame key={params.frame} frame={params.frame} advanced={params.detail === 'advanced'} />
    </PreviewPage>
  );
}
