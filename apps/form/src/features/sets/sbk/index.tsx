// Coming back after a break: ten takes on one feature. `?gallery=1&page=set-sbk&chrome=0&v=1` to `v=10` opens one, and
// `&state=<name>` opens it at a moment. Only the app shows. Sample data only; nothing is sent or kept.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Box, boxStyle, ScreenContext, UIContext, type VersionProps } from './kit';
import { layout, skins, type SkinId } from './tokens';
import { AlreadyEdited } from './v01';
import { FirstSet } from './v02';
import { ThreeWays } from './v03';
import { NoDates } from './v04';
import { NoteFromYou } from './v05';
import { FiveMinutes } from './v06';
import { WhatsDifferent } from './v07';
import { ShapeWeeks } from './v08';
import { KnownWeek } from './v09';
import { Resume } from './v10';

export type Version = { title: string; skin: SkinId; View: ComponentType<VersionProps>; /** Moments worth opening at. The first is the default. */ states: readonly string[] };
export const VERSIONS: readonly Version[] = [
  { title: '1. Standard: today, already edited', skin: 'standard', View: AlreadyEdited, states: ['five-weeks', 'ten-days', 'four-months', 'nothing', 'again', 'care'] },
  { title: '2. Standard: the first set decides', skin: 'standard', View: FirstSet, states: ['start', 'lifting', 'found', 'again', 'care'] },
  { title: '3. Standard: three ways in', skin: 'standard', View: ThreeWays, states: ['five-weeks', 'ten-days', 'four-months', 'later', 'again', 'care'] },
  { title: '4. Standard: take the dates off', skin: 'standard', View: NoDates, states: ['dated', 'queue', 'again', 'empty', 'care'] },
  { title: '5. Refined: a note from you', skin: 'refined', View: NoteFromYou, states: ['return', 'before', 'away', 'date', 'none', 'care'] },
  { title: '6. Refined: five minutes is the day', skin: 'refined', View: FiveMinutes, states: ['first', 'after', 'again', 'care'] },
  { title: '7. Refined: what’s different now?', skin: 'refined', View: WhatsDifferent, states: ['ask', 'week', 'again', 'care'] },
  { title: '8. Clinical: shape the weeks', skin: 'clinical', View: ShapeWeeks, states: ['five-weeks', 'before', 'ten-days', 'four-months', 'again', 'care'] },
  { title: '9. Clinical: go back to a week you know', skin: 'clinical', View: KnownWeek, states: ['five-weeks', 'four-months', 'started', 'again', 'care'] },
  { title: '10. Clinical: resume', skin: 'clinical', View: Resume, states: ['off', 'step', 'held', 'again', 'care'] },
];

const FONTS = { Newsreader400: require('./assets/Newsreader400.ttf'), Newsreader500: require('./assets/Newsreader500.ttf'), NewsreaderItalic400: require('./assets/NewsreaderItalic400.ttf') };
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };
const asked = (name: string): string => { if (Platform.OS !== 'web') return ''; try { return new URLSearchParams(window.location.search).get(name)?.trim().toLowerCase() ?? ''; } catch { return ''; } };
/** Tells a page that frames the app which version is showing, and nothing else. After the gallery's own message, so this one stands. */
function tell(title: string): void { if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent) setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); }

export function SetSbkGallery() {
  const n = Number(asked('v')), at = n >= 1 && n <= VERSIONS.length ? Math.floor(n) - 1 : 0;
  return <Take version={VERSIONS[at]} start={asked('state') || undefined} motion={asked('motion')} scale={TEXT[asked('text')] ?? 1} />;
}

export function Take({ version, start, motion = '', scale = 1 }: { version: Version; start?: string; motion?: string; scale?: number }) {
  const insets = useSafeAreaInsets(), [ready, failed] = useFonts(FONTS), [quiet, setQuiet] = useState(motion === 'reduced'), [size, setSize] = useState({ w: 402, h: 874 }), skin = skins[version.skin];
  useEffect(() => {
    if (motion) return undefined;
    let here = true; AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (here) setQuiet(on); }, () => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setQuiet); return () => { here = false; sub?.remove?.(); };
  }, [motion]);
  const screen = useCallback(() => tell(version.title), [version.title]), View_ = version.View;
  return (
    <Box flex center middle bg={skin.paper}>
      <View testID={`sbk-${VERSIONS.indexOf(version) + 1}`} style={[boxStyle({ flex: true, w: '100%', clip: true, bg: skin.paper }), PHONE]} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setSize((was) => (was.w === w && was.h === h ? was : { w, h })); }}>
        {ready || failed ? (
          <UIContext.Provider value={{ skin, calm: quiet, scale, ...size, top: Math.max(layout.top, insets.top), bottom: insets.bottom }}>
            <ScreenContext.Provider value={screen}><View_ start={start} /></ScreenContext.Provider>
          </UIContext.Provider>
        ) : null}
      </View>
    </Box>
  );
}
const PHONE = { maxWidth: layout.phone, maxHeight: layout.tall };
