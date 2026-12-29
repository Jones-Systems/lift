// Only the parts I use: ten takes on turning parts of Form on and off, at `?gallery=1&page=set-cmo&chrome=0&v=1` to `v=10`.
// `&state=` opens a main moment (start, change, off, all, no, later), `&text=` a larger text size, `&motion=reduced` less
// motion. The page shows only the app. Development surface: sample data, nothing stored or sent.
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { FormApp, type Version } from './app';
import { shared } from './shared';
import { frame, SCALES } from './tokens';
import { v1 } from './versions/v1';
import { v2 } from './versions/v2';
import { v3 } from './versions/v3';
import { v4 } from './versions/v4';
import { v5 } from './versions/v5';
import { v6 } from './versions/v6';
import { v7 } from './versions/v7';
import { v8 } from './versions/v8';
import { v9 } from './versions/v9';
import { v10 } from './versions/v10';

export const VERSIONS: readonly Version[] = [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10];

function address(): URLSearchParams { return new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : ''); }

export function CmoPage() {
  const [query] = useState(address), [ready] = useFonts({ Newsreader500: require('./assets/Newsreader500.ttf') }), [calm, setCalm] = useState(query.get('motion') === 'reduced');
  useEffect(() => { if (query.get('motion')) return; AccessibilityInfo.isReduceMotionEnabled().then(setCalm, () => undefined); }, [query]);
  const version = VERSIONS.find((v) => String(v.n) === query.get('v')) ?? v1;
  if (!ready) return <View style={frame.page} />;
  return <View style={frame.page}><View style={frame.phone}><FormApp version={version} shared={shared} state={query.get('state') ?? undefined} scale={SCALES[query.get('text') ?? ''] ?? 1} calm={calm} /></View></View>;
}
