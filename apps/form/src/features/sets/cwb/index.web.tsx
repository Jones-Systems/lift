// Ten ways to make the website your own, one per file. The address picks one: ?gallery=1&page=set-cwb&chrome=0&v=1 to
// v=10, with &state=change, report, empty, many or later, and &text=large for larger text.
import { useFonts } from 'expo-font';
import { useEffect, useState, type ComponentType } from 'react';
import { STATES, type StateName, type VersionProps } from './shared';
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

const VERSIONS: readonly ComponentType<VersionProps>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const TEXT_SCALE: Record<string, string> = { large: '150%', ax2: '194%' };

function address() {
  const query = new URLSearchParams(window.location.search), v = Number(query.get('v') ?? 1), state = (query.get('state') ?? '') as StateName;
  return { v: v >= 1 && v <= VERSIONS.length ? Math.floor(v) : 1, state: STATES.includes(state) ? state : '' as StateName, text: TEXT_SCALE[query.get('text') ?? ''] };
}

export function SetCwbPage() {
  const [{ v, state, text }] = useState(address);
  const [ready, failed] = useFonts({ Newsreader: require('./assets/Newsreader.ttf') });
  useEffect(() => {
    if (!text) return undefined;
    document.documentElement.style.fontSize = text; window.dispatchEvent(new Event('resize'));
    return () => { document.documentElement.style.fontSize = ''; };
  }, [text]);
  const Version = VERSIONS[v - 1];
  return ready || failed ? <Version state={state} /> : null;
}
