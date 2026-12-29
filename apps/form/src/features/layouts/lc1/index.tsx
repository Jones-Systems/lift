// Community, clinical: picks the version from the address and tells a page that frames it which one is on screen.
import { useEffect, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { MotionProvider } from '../../shared/motionProvider';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { VERSIONS } from './data';
import { c, ScaleProvider } from './kit';
import { LeftScreen, Sheets } from './sheets';
import { StoreProvider, useStore } from './store';
import { V1 } from './V1Together';
import { V2 } from './V2Week';
import { V3 } from './V3Now';
import { V4 } from './V4Ruler';
import { V5 } from './V5Map';
import { V6 } from './V6Weeks';
import { V7 } from './V7Three';
import { V8 } from './V8Steel';
import { V9 } from './V9Studio';
import { V10 } from './V10Levels';

const ALL: readonly ComponentType[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const web = Platform.OS === 'web' && typeof window !== 'undefined';
export function readAddress(search: string) {
  const q = new URLSearchParams(search), n = Number(q.get('v')), text = q.get('text');
  return { v: Number.isInteger(n) && n >= 1 && n <= ALL.length ? n : 1, state: q.get('state'), scale: text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : 1, calm: q.get('motion') === 'reduced' ? true : undefined };
}
function Body({ v }: { v: number }) {
  const { s, sheet } = useStore(), Version = ALL[v - 1], title = VERSIONS[v - 1].title, place = `${sheet?.name ?? ''}${s.inGroup}`;
  useEffect(() => {
    if (!web) return undefined;
    // After the gallery's own message on load, so the version's title is the last word.
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0);
    return () => clearTimeout(id);
  }, [title, place]);
  return <>{s.inGroup ? <Version /> : <LeftScreen />}<Sheets /></>;
}
export function LayoutsLc1({ search }: { search?: string } = {}) {
  const [at] = useState(() => readAddress(search ?? (web ? window.location.search : '')));
  return <MotionProvider reduceMotion={at.calm}><ScaleProvider value={at.scale}><StoreProvider state={at.state}><View testID={`lc1-v${at.v}`} style={z.stage}><View style={z.phone}><Body v={at.v} /></View></View></StoreProvider></ScaleProvider></MotionProvider>;
}
const z = StyleSheet.create({ stage: { flex: 1, alignItems: 'center', backgroundColor: c.page }, phone: { flex: 1, width: '100%', maxWidth: 480, overflow: 'hidden' } });
