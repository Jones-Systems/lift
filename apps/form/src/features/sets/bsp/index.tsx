// Ten takes on one feature: sore spots, pain and injury over time. `?gallery=1&page=set-bsp&chrome=0&v=1` to `v=10`;
// `&state=` opens a main state: new, warning, story, summary, later, empty. Only the app shows.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, type ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { VersionProps } from './parts';
import { size, skins, sp, type SkinId } from './tokens';
import { EnvProvider } from './ui';
import { V1 } from './V1';
import { V2 } from './V2';
import { V3 } from './V3';
import { V4 } from './V4';
import { V5 } from './V5';
import { V6 } from './V6';
import { V7 } from './V7';
import { V8 } from './V8';
import { V9 } from './V9';
import { V10 } from './V10';
import { VERSIONS } from './versions';

const FONTS = { SetNewsreader: require('./fonts/NewsreaderDisplay500.ttf') };
const VIEWS: readonly ComponentType<VersionProps>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };
const asked = (name: string): string | null => { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
/** Tells a page that frames this one which version shows. */
function announce(title: string) { if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'); }

export function SoreSpotsSet({ version, state }: { version?: number; state?: string }) {
  const n = Math.min(VERSIONS.length, Math.max(1, version ?? (Number(asked('v')) || 1))), { title, skin } = VERSIONS[n - 1], Version = VIEWS[n - 1] ?? V1, [ready, failed] = useFonts(FONTS), scale = TEXT[asked('text') ?? ''] ?? 1;
  const show = useCallback(() => announce(title), [title]);
  // The gallery names its page when it mounts; the version's own name follows it.
  useEffect(() => { const id = setTimeout(() => announce(title), 0); return () => clearTimeout(id); }, [title]);
  if (!ready && !failed) return <View style={{ flex: 1, backgroundColor: skins[skin as SkinId].paper }} />;
  return <View style={[s.room, { backgroundColor: skins[skin as SkinId].quiet }]}><View style={s.phone} testID={`bsp-v${n}`}><EnvProvider id={skin as SkinId} scale={scale}><Version key={n} start={state ?? asked('state') ?? 'home'} show={show} /></EnvProvider></View></View>;
}
const s = StyleSheet.create({ room: { flex: 1, alignItems: 'center', justifyContent: 'center' }, phone: { flex: 1, width: '100%', maxWidth: size.maxWide, maxHeight: size.maxHigh, overflow: 'hidden', paddingTop: sp(0) } });
