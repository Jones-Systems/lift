// The gallery page: `?gallery=1&page=set-tlc&chrome=0&v=1` to `v=10`, with `&state=<name>` for the main states.
import { useEffect, useState, type ComponentType } from 'react';
import { Platform } from 'react-native';
import { TitleProvider, VersionFrame, announce, asked } from './kit';
import type { Style } from './tokens';
import { V01 } from './V01';
import { V02 } from './V02';
import { V03 } from './V03';
import { V04 } from './V04';
import { V05 } from './V05';
import { V06 } from './V06';
import { V07 } from './V07';
import { V08 } from './V08';
import { V09 } from './V09';
import { V10 } from './V10';

export type Version = Readonly<{ title: string; style: Style; View: ComponentType<{ at: string | null }> }>;
export const VERSIONS: readonly Version[] = [
  { title: '1. Standard: hold the top half to talk', style: 'standard', View: V01 },
  { title: '2. Standard: the line opens while you rest', style: 'standard', View: V02 },
  { title: '3. Standard: Coach asks one short thing', style: 'standard', View: V03 },
  { title: '4. Standard: point, don’t speak', style: 'standard', View: V04 },
  { title: '5. Refined: say it now, answered when you rest', style: 'refined', View: V05 },
  { title: '6. Refined: a guide in your headphones', style: 'refined', View: V06 },
  { title: '7. Refined: say a word you can see', style: 'refined', View: V07 },
  { title: '8. Clinical: said, read back, then written', style: 'clinical', View: V08 },
  { title: '9. Clinical: Coach keeps the count', style: 'clinical', View: V09 },
  { title: '10. Clinical: one open line, written down', style: 'clinical', View: V10 },
];
const wanted = () => { const n = Number(asked('v') ?? 1); return VERSIONS[n - 1] ? n : 1; };

export function TalkWithCoachSet() {
  const [at, setAt] = useState(() => ({ v: wanted(), state: asked('state') }));
  useEffect(() => { if (Platform.OS !== 'web') return undefined; const on = () => setAt({ v: wanted(), state: asked('state') }); window.addEventListener('popstate', on); return () => window.removeEventListener('popstate', on); }, []);
  const { title, style, View } = VERSIONS[at.v - 1];
  useEffect(() => announce(title), [title]);
  return <VersionFrame style={style}><TitleProvider value={title}><View key={`${at.v}-${at.state}`} at={at.state} /></TitleProvider></VersionFrame>;
}
