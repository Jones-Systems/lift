// Gallery page for the Body assessment (web: ?gallery=1&page=body-assessment). It shows the two fixture frames from
// `BodyGallery` (the real Measure page left mid-entry with rejected answers, and the real Results page) inside the
// shared preview column: a stand-in iPhone 17 or 17 Pro Max at Standard, AX2 or Large text, with Reduce Motion
// left to the system or forced on or off. Every value is invented, every handler is inert, and nothing is read,
// sent or kept. Each choice is also a web URL parameter.
//
// This lives beside `BodyGallery.tsx`, not in it: that file is checked against the Body import allowlist
// (`__tests__/entry.test.cjs`), and the preview controls import icons and safe-area modules the allowlist forbids.
//
// What this does not prove: VoiceOver, native Dynamic Type, or the live Body flow's navigation and session handling.
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  PREVIEW_DEVICES, PREVIEW_MOTION_LABEL, PREVIEW_TEXT_LABEL, PreviewChips, PreviewDeviceColumn, usePreviewParams,
  type PreviewDevice, type PreviewMotion, type PreviewText,
} from '../gallery/GalleryPreview';
import { FoundationProvider } from '../features/shared/foundation';
import { t } from '../features/shared/tokens';
import { Txt } from '../features/shared/ui';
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

const FRAME_LABEL: Record<BodyGalleryFrameId, string> = { 'body-measure-errors': 'Measure with errors', 'body-results': 'Results' };
const FRAME_OPTIONS = BODY_GALLERY_FRAMES.map((value) => ({ value, label: FRAME_LABEL[value] }));
const DETAIL_LABEL: Record<Detail, string> = { basic: 'Basic', advanced: 'Advanced' };
const DETAIL_OPTIONS = (Object.keys(DETAIL_LABEL) as Detail[]).map((value) => ({ value, label: DETAIL_LABEL[value] }));
const TEXT_OPTIONS = (Object.keys(PREVIEW_TEXT_LABEL) as PreviewText[]).map((value) => ({ value, label: PREVIEW_TEXT_LABEL[value] }));
const MOTION_OPTIONS = (Object.keys(PREVIEW_MOTION_LABEL) as PreviewMotion[]).map((value) => ({ value, label: PREVIEW_MOTION_LABEL[value] }));

/** Windows at least this wide put the controls beside the device; narrower ones stack them above it. */
const WIDE_WINDOW = 900;
const CONTROLS_WIDTH = 360;

const NARROW_NOTE = 'This window is narrower than the device; the preview fills the width.';
const SCALE_NOTE = 'Text size is emulated on web. Text fields and sheets don’t scale; check them on a device.';
const LIMITS_NOTE = 'Synthetic values and inert handlers. This page doesn’t prove VoiceOver, native Dynamic Type or the live Body flow.';

export function BodyGalleryPage() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  return (
    <FoundationProvider scopeKey="body-assessment-gallery" reduceMotion={params.motion === 'system' ? undefined : params.motion === 'reduced'}>
      <Page params={params} setParams={setParams} />
    </FoundationProvider>
  );
}

function Page({ params, setParams }: { params: Params; setParams: (patch: Partial<Params>) => void }) {
  const window = useWindowDimensions();
  const narrow = window.width < WIDE_WINDOW;
  const chrome = params.chrome === '1';
  const caption = `${FRAME_LABEL[params.frame]} · ${DETAIL_LABEL[params.detail]} · ${PREVIEW_TEXT_LABEL[params.text]} · ${PREVIEW_MOTION_LABEL[params.motion]} · ${PREVIEW_DEVICES[params.device].label}`;

  const device = (
    <PreviewDeviceColumn testID="body-assessment-gallery-device-column" device={params.device} text={params.text} fill={!chrome}
      width={chrome && narrow ? window.width - 2 * t.space.s16 : undefined}>
      <BodyGalleryFrame key={params.frame} frame={params.frame} advanced={params.detail === 'advanced'} />
    </PreviewDeviceColumn>
  );
  if (!chrome) return <View testID="body-assessment-gallery" style={s.fill}>{device}</View>;

  const header = (
    <View style={s.header}>
      <Txt role="sectionTitle" accessibilityRole="header">Body assessment</Txt>
      <Txt role="meta" tone="secondary">Synthetic measurements · nothing is saved or sent</Txt>
    </View>
  );
  const controls = (
    <View testID="body-assessment-gallery-controls" style={s.controls}>
      <PreviewChips label="Frame" value={params.frame} options={FRAME_OPTIONS} testIDPrefix="body-assessment-gallery-frame"
        onChange={(frame) => setParams({ frame })} />
      <PreviewChips label="Detail" value={params.detail} options={DETAIL_OPTIONS} testIDPrefix="body-assessment-gallery-detail"
        onChange={(detail) => setParams({ detail })} />
      <PreviewChips label="Text size" value={params.text} options={TEXT_OPTIONS} testIDPrefix="body-assessment-gallery-text"
        onChange={(text) => setParams({ text })} />
      <PreviewChips label="Motion" value={params.motion} options={MOTION_OPTIONS} testIDPrefix="body-assessment-gallery-motion"
        onChange={(motion) => setParams({ motion })} />
      <PreviewChips label="Device" value={params.device} testIDPrefix="body-assessment-gallery-device" onChange={(next) => setParams({ device: next })}
        options={(Object.keys(PREVIEW_DEVICES) as PreviewDevice[]).map((value) => ({ value, label: PREVIEW_DEVICES[value].label, disabled: narrow }))}
        description={narrow ? NARROW_NOTE : undefined} />
    </View>
  );
  const preview = (
    <View style={s.preview}>
      {device}
      <View style={s.captions}>
        <Txt role="meta" tone="secondary" testID="body-assessment-gallery-caption">{caption}</Txt>
        {params.text === 'standard' ? null : <Txt role="meta" tone="secondary" testID="body-assessment-gallery-caption-scale">{SCALE_NOTE}</Txt>}
        <Txt role="meta" tone="secondary" testID="body-assessment-gallery-limits">{LIMITS_NOTE}</Txt>
      </View>
    </View>
  );

  if (narrow) {
    return (
      <ScrollView testID="body-assessment-gallery" contentContainerStyle={s.narrowContent}>
        {header}
        {controls}
        {preview}
      </ScrollView>
    );
  }
  return (
    <View testID="body-assessment-gallery" style={s.page}>
      {header}
      <View style={s.split}>
        <ScrollView style={s.controlsColumn} contentContainerStyle={s.columnContent}>{controls}</ScrollView>
        <ScrollView style={s.fill} contentContainerStyle={s.previewContent}>{preview}</ScrollView>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, paddingTop: t.space.s24, gap: t.space.s16 },
  header: { gap: t.space.s4, paddingHorizontal: t.space.s24 },
  split: { flex: 1, flexDirection: 'row', borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  controlsColumn: { width: CONTROLS_WIDTH, flexGrow: 0, borderRightWidth: t.stroke.divider, borderRightColor: t.color.line },
  columnContent: { padding: t.space.s24 },
  controls: { gap: t.space.s16 },
  previewContent: { alignItems: 'center', padding: t.space.s24 },
  preview: { alignItems: 'center', gap: t.space.s12 },
  captions: { alignItems: 'center', gap: t.space.s4 },
  narrowContent: { padding: t.space.s16, paddingTop: t.space.s24, gap: t.space.s24 },
});
