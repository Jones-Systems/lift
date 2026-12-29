// The gallery page of these layouts: `?gallery=1&page=layouts-lq2&chrome=0&v=1` to `v=10`, with `&state=<name>` for each main
// state (model.ts, STATES).
import { useFonts } from 'expo-font';
import { useCallback, useState, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import { PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice } from '../../../gallery/GalleryPreview';
import { MotionProvider } from '../../shared/motionProvider';
import { FlowRoot, PAPER, type Look } from './kit';
import { SAGE, STONE, WHITE } from './looks';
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

const FONTS = {
  Lq2Newsreader400: require('./fonts/Newsreader400.ttf'), Lq2Newsreader500: require('./fonts/Newsreader500.ttf'), Lq2NewsreaderItalic400: require('./fonts/NewsreaderItalic400.ttf'),
  Lq2EBGaramond500: require('./fonts/EBGaramond500.ttf'), Lq2SourceSerif600: require('./fonts/SourceSerif600.ttf'),
};
const VERSIONS: readonly { title: string; Layout: ComponentType; look: Look }[] = [
  { title: '1. One page, first cue already there', Layout: V1, look: PAPER },
  { title: '2. Cues on the body', Layout: V2, look: PAPER },
  { title: '3. The programme, with clock times', Layout: V3, look: PAPER },
  { title: '4. Turning pages, one sentence each', Layout: V4, look: PAPER },
  { title: '5. Read, then lift', Layout: V5, look: PAPER },
  { title: '6. In conversation with Coach', Layout: V6, look: PAPER },
  { title: '7. On its side, read from the floor', Layout: V7, look: PAPER },
  { title: '8. Cues on the body, one calm tone', Layout: V8, look: SAGE },
  { title: '9. One page, three positions', Layout: V9, look: WHITE },
  { title: '10. Read, then lift, close up', Layout: V10, look: STONE },
];

const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = {
  text: PREVIEW_TEXT_OPTIONS.map((option) => option.value), motion: PREVIEW_MOTION_OPTIONS.map((option) => option.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};
const web = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (name: string): string | null => { try { return web ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };

export function LayoutsLq2Gallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED), [fonts] = useFonts(FONTS), [opening] = useState(() => asked('state')), [index] = useState(() => Math.min(VERSIONS.length, Math.max(1, Number(asked('v')) || 1)) - 1);
  const { title, Layout, look } = VERSIONS[index];
  // The gallery shell announces the page by its own title as it mounts; the version's title comes after it.
  const tell = useCallback(() => { if (web) window.setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); }, [title]);
  return (
    <PreviewPage id="layouts-lq2" title="Straight into the workout, cues first" subtitle={title} params={params} captionLead={title}
      limits="Invented workout and inert logging. The 3D person draws in a web browser. This page doesn’t prove native type, haptics or VoiceOver."
      controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix="layouts-lq2-gallery" />}>
      <MotionProvider reduceMotion={previewReduceMotion(params.motion)}>
        {fonts ? <FlowRoot opening={opening} look={look} onScreen={tell}><Layout /></FlowRoot> : <View />}
      </MotionProvider>
    </PreviewPage>
  );
}
