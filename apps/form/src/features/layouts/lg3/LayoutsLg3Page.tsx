// Ten working versions of one path through the app (today, a set, rest, done) where a quiet full-screen color carries the state.
// Opens at `?gallery=1&page=layouts-lg3&v=1` to `v=10`. `state` opens part of the way in, `light=1` starts pale, `text` and
// `motion` work as on every gallery page. Invented data; nothing is sent or kept.
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useAccessibilityPrefs } from '../../../variants/a/theme';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { FlowContext, useWorkout, type Room } from './flow';
import { TABS_HIGH, Tabs } from './Tabs';
import { base } from './tokens';
import { versions } from './versions';

const WEB = Platform.OS === 'web' && typeof window !== 'undefined', PHONE = { w: 440, h: 956 };
const asked = (name: string): string | null => { try { return WEB ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };

export function LayoutsLg3Page({ version, state }: { version?: number; state?: string }) {
  const [at] = useState(() => { const n = version ?? Number(asked('v') ?? 1); return Number.isInteger(n) && n >= 1 && n <= versions.length ? n - 1 : 0; }), start = state ?? asked('state');
  const size = useWindowDimensions(), prefs = useAccessibilityPrefs(), motion = asked('motion'), text = PREVIEW_TEXT_SCALE[(asked('text') ?? 'standard') as PreviewText] ?? 1, w = Math.min(size.width || 402, PHONE.w), h = Math.min(size.height || 874, PHONE.h), calm = motion === 'reduced' || (motion !== 'full' && prefs.reduceMotion);
  const room = useMemo<Room>(() => { const short = h < 740; return { w, h, short, top: short ? 14 : 46, bottom: short ? 4 : 18, text, big: text > 1.3, calm }; }, [w, h, text, calm]);
  const { title, View: Version, noTabs } = versions[at], own = useWorkout(start, asked('light') === '1', room), tabs = own.s.phase === 'today' && !noTabs;
  const flow = useMemo(() => (tabs ? { ...own, room: { ...room, bottom: room.bottom + TABS_HIGH } } : own), [own, room, tabs]);
  // A page that frames this one is told which version shows, again on every change of screen. The second message follows
  // the gallery's own, which names the page rather than the version.
  useEffect(() => {
    if (!WEB || window.parent === window) return undefined; const tell = () => window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*');
    tell(); const id = setTimeout(tell, 80); return () => clearTimeout(id);
  }, [title, flow.s.phase, flow.s.m, flow.s.set, flow.s.paused]);
  return <View style={s.room}><View testID={`lg3-v${at + 1}`} style={{ width: w, height: h, overflow: 'hidden' }}><FlowContext.Provider value={flow}><Version />{tabs ? <Tabs safe={room.bottom} /> : null}</FlowContext.Provider></View></View>;
}
const s = StyleSheet.create({ room: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: base.mist } });
