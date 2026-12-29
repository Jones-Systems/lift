import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { p as deep } from './deep';
import { p as day } from './pace.tokens';

const Deep = createContext(false);
/** The colours of the place a control stands in: the light pages, or the deep ones of an open workout. */
export function useSkin() { return useContext(Deep) ? { theme: deep.theme, color: deep.color } : { theme: day.theme, color: day.color }; }
export const useDeep = () => useContext(Deep);
/** Everything inside takes the colours of an open workout. */
export function Skin({ on = true, children }: { on?: boolean; children: ReactNode }) { return <Deep.Provider value={on}>{children}</Deep.Provider>; }

export type Tone = 'day' | 'work' | 'rest';
const lights: Record<Tone, readonly string[]> = { day: day.light, work: deep.light, rest: deep.dusk };

/** How long a new light takes to come up. Between the light pages and a workout the words change colour in the same moment, so that is at once. */
const SLOW = 1400;

function Sheet({ tone, coming, quick }: { tone: Tone; coming: boolean; quick: boolean }) {
  const id = `light${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const calm = useReduceMotion();
  const shown = useSharedValue(coming && !quick ? 0 : 1);
  useEffect(() => { shown.value = withTiming(1, { duration: calm || quick ? 0 : SLOW }); }, [calm, quick, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, fade]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {lights[tone].map((color, i, all) => <Stop key={color} offset={i / (all.length - 1)} stopColor={color} />)}
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** The full-screen light behind the content. When its tone changes, the new light comes up over the old one. */
export function Light({ tone }: { tone: Tone }) {
  const [sheets, setSheets] = useState([{ tone, key: 0, quick: true }]);
  const top = sheets[sheets.length - 1];
  if (top.tone !== tone) setSheets([...sheets.slice(-1), { tone, key: top.key + 1, quick: tone === 'day' || top.tone === 'day' }]);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: lights[tone][1] }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sheets.map(sheet => <Sheet key={sheet.key} tone={sheet.tone} coming={sheet.key > 0} quick={sheet.quick} />)}
    </View>
  );
}
