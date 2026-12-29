// The gallery page: `?gallery=1&page=set-cap&chrome=0&v=1` to `v=10`, with `&state=<name>` for a version's other moments.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import { KitProvider, LookContext, MomentContext } from './kit';
import { NORMAL, type Look } from './model';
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
import { versionFrom, versions, type VersionProps } from './versions';

const screens: readonly ComponentType<VersionProps>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const asked = (key: string) => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(key); } catch { return null; } };
const announce = (screen: string) => { if (Platform.OS === 'web') window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); };

export function SetCapPage() {
  const [ready, failed] = useFonts({ CapNewsreader400: require('./assets/Newsreader400.ttf'), CapNewsreader500: require('./assets/Newsreader500.ttf') });
  const v = versionFrom(asked('v')), [state, setState] = useState(() => asked('state') ?? 'start'), { title, style, person = false, moments } = versions[v - 1], Screen = screens[v - 1], largest = state === 'largest' || asked('text') === 'large' || asked('text') === 'ax2';
  const [look, setLook] = useState<Look>(NORMAL.look), changeLook = useCallback((next: Look) => setLook((was) => (was.tone === next.tone && was.text === next.text ? was : next)), []);
  const open = useCallback((next: string) => {
    setLook(NORMAL.look); setState(next); if (Platform.OS !== 'web') return;
    try { const query = new URLSearchParams(window.location.search); if (next === 'start') query.delete('state'); else query.set('state', next); window.history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`); } catch { /* The address is a convenience. */ }
  }, []);
  useEffect(() => {
    // Sent a moment late so that it follows the gallery's own page title, and again whenever a press may have changed the screen.
    const first = setTimeout(() => announce(title), 0); if (Platform.OS !== 'web') return () => clearTimeout(first);
    const again = () => setTimeout(() => announce(title), 60); document.addEventListener('click', again); return () => { clearTimeout(first); document.removeEventListener('click', again); };
  }, [title]);
  if (!ready && !failed) return <View style={{ flex: 1 }} />;
  return <MomentContext.Provider value={{ now: state, moments, open }}><LookContext.Provider value={changeLook}><KitProvider style={style} person={person} look={{ ...look, text: largest ? 'largest' : look.text }} empty={state === 'empty' || state === 'empty-pages'}><Screen key={`${v}:${state}`} state={state} /></KitProvider></LookContext.Provider></MomentContext.Provider>;
}
