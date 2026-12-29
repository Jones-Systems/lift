// The gallery page of the ten full-screen colour layouts: `?gallery=1&page=layouts-lg1&chrome=0&v=1` to `v=10`, with
// `&state=<name>` for a main state (model.ts, OPENINGS) and `&light=1` for the pale daylight colours. It shows only the app.
import { useEffect, useState, type ComponentType } from 'react';
import { Platform } from 'react-native';
import {
  PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice,
} from '../../../gallery/GalleryPreview';
import { MotionProvider } from '../../shared/motionProvider';
import { around } from './tokens';
import { B, useSession, type Session } from './ui';
import { VERSIONS } from './versions';

const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = {
  text: PREVIEW_TEXT_OPTIONS.map((option) => option.value), motion: PREVIEW_MOTION_OPTIONS.map((option) => option.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};
const web = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (name: string): string | null => { try { return web ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };

export function Lg1Gallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED), [version] = useState(() => VERSIONS[Math.min(VERSIONS.length, Math.max(1, Number(asked('v')) || 1)) - 1]);
  return (
    <PreviewPage id="layouts-lg1" title={version.title} subtitle="Today, a working set, rest and finishing · synthetic workout" params={params} captionLead="Full-screen color"
      limits="Invented workout and inert logging. This page doesn’t prove haptics, VoiceOver or native Dynamic Type."
      controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix="layouts-lg1-gallery" />}>
      <MotionProvider reduceMotion={previewReduceMotion(params.motion)}><Version {...version} /></MotionProvider>
    </PreviewPage>
  );
}

function Version({ title, Design, sideways }: { title: string; Design: ComponentType<{ x: Session }>; sideways?: boolean }) {
  const [opening] = useState(() => asked('state')), [light] = useState(() => asked('light') === '1'), x = useSession(opening, light, sideways), { phase, at } = x.s;
  // The gallery shell announces the page by its title as it mounts; the version's own title comes after it, and again on every change of screen.
  useEffect(() => { if (!web) return undefined; const id = window.setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); return () => window.clearTimeout(id); }, [title, phase, at]);
  return <B f={1} ai="center" bg={around}><B f={1} w="100%" mw={x.w} clip id="lg1"><Design x={x} /></B></B>;
}
