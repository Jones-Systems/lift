// The group, drawn in the margin: four small faces and the vine they are growing together this week.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useInView } from '../core/inview';
import { useBox, useMotion } from './base';
import { DECIDED, InkDraw } from './ink';
import { blot, jitter, smooth, type Point } from './paths';
import { c, paint, sp, time, type PaintName } from './tokens';

type Look = { tone: PaintName; hair: string; hairColor: string; extra?: string; extraWidth?: number };
/** Hair and one telling detail each, on a 48 grid with the face centred at 24, 26. */
const LOOKS: Readonly<Record<string, Look>> = {
  you: { tone: 'honey', hairColor: c.hair, hair: 'M11.4 24C9.6 14.6 15 7.6 19 9.4C21 5.6 25.6 5.4 27 8.4C32.6 6 39 13.4 36.6 23.4C33.6 21 31 18.6 29 16.4C24 18.6 17.6 18.4 14.6 17.4C13.4 19.6 12.4 21.8 11.4 24Z', extra: 'M12 19.4C19 16.4 29 16.4 36.4 18.8', extraWidth: 3 },
  kit: { tone: 'sage', hairColor: c.hairChestnut, hair: 'M10.4 32C7.4 20 13 8.4 24 8.4C35 8.4 40.6 20 37.6 32C35 30 34.6 24 33.4 19.4C27 20 21 18 17.4 14.6C15.6 20 14.6 28 10.4 32Z' },
  robin: { tone: 'coral', hairColor: c.hairSilver, hair: 'M11.6 22C11 12.6 17 7.4 24.2 7.4C31.4 7.4 37 12.6 36.4 22C34 18.4 32.6 15.6 24 15.2C15.6 15.6 14 18.4 11.6 22Z', extra: 'M15.4 26.2C15.4 23 21.8 23 21.8 26.2C21.8 29.6 15.4 29.6 15.4 26.2ZM26.4 26.2C26.4 23 32.8 23 32.8 26.2C32.8 29.6 26.4 29.6 26.4 26.2ZM21.8 25.8C23.2 24.8 25 24.8 26.4 25.8', extraWidth: 1.4 },
  sol: { tone: 'plum', hairColor: c.hairDark, hair: 'M12 22C9 18 11 12 14.6 12C14 7.6 19.6 5 22.4 7.4C25 4 31 5.6 31.4 9.4C36 9 39 15 36.2 21.6C34 19.6 32.6 17.6 31 16C26 17.4 20 17.2 16.4 16C14.6 18 13.4 20 12 22Z' },
};

/** A person as a quick portrait on a dab of paint. */
export function Face({ id, size = 56 }: { id: string; size?: number }) {
  const { tone, hair, hairColor, extra, extraWidth } = LOOKS[id] ?? LOOKS.you;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path d={blot(47, 47, id.length * 7 + 2, 0.07)} fill={paint[tone].wash} stroke={paint[tone].mid} strokeOpacity={0.7} strokeWidth={1} />
        <Path d="M13 45.6C13.6 39.4 17.4 37.4 24 37.2C30.6 37.4 34.6 39.4 35.2 45.6" fill={paint[tone].mid} stroke={c.ink} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M12.4 24C12 33.4 17 39.4 24 39.4C31 39.4 36 33.4 35.6 24C35.4 15.4 31 11.4 24 11.4C17 11.4 12.6 15.4 12.4 24Z" fill={c.skin} stroke={c.ink} strokeWidth={1.5} />
        <Path d={hair} fill={hairColor} stroke={c.ink} strokeWidth={1.1} strokeLinejoin="round" />
        {extra ? <Path d={extra} fill="none" stroke={extraWidth && extraWidth > 2 ? paint.coral.mid : c.ink} strokeWidth={extraWidth} strokeLinecap="round" /> : null}
        <Circle cx={18.8} cy={26.4} r={1.35} fill={c.ink} />
        <Circle cx={29.4} cy={26.2} r={1.35} fill={c.ink} />
        <Path d="M20.2 32C22 34.2 26 34.2 28.2 31.6" fill="none" stroke={c.ink} strokeWidth={1.5} strokeLinecap="round" />
        <Circle cx={15.6} cy={30.4} r={2} fill={paint.coral.mid} fillOpacity={0.45} />
        <Circle cx={32.4} cy={30.2} r={2} fill={paint.coral.mid} fillOpacity={0.45} />
      </Svg>
    </View>
  );
}

const TALL = 58;
const LEAF = 26;
/** A vine with a leaf for every workout the group hopes for; the ones already done are painted. */
export function Vine({ goal, done }: { goal: number; done: number }) {
  const [box, measure] = useBox();
  const { ref, onLayout, seen } = useInView();
  const stem = useMemo(() => Array.from({ length: goal + 2 }, (_, i): Point => [(box.w * i) / (goal + 1), TALL / 2 + Math.sin(i * 1.05) * 5 + jitter(8, i) * 1.6]), [box.w, goal]);
  return (
    <View ref={ref} onLayout={(event) => { measure(event); onLayout(); }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: TALL }}>
      {box.w ? (
        <>
          <Svg width={box.w} height={TALL} style={StyleSheet.absoluteFill}><InkDraw d={smooth(stem)} color={paint.sage.deep} width={2} on={seen} duration={900} /></Svg>
          {stem.slice(1, goal + 1).map((at, i) => <Leaf key={i} at={at} up={i % 2 === 0} painted={i < done} seen={seen} index={i} />)}
        </>
      ) : null}
    </View>
  );
}
function Leaf({ at, up, painted, seen, index }: { at: Point; up: boolean; painted: boolean; seen: boolean; index: number }) {
  const { reduceMotion } = useMotion();
  const grown = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) grown.value = 1;
    else if (seen) grown.value = withDelay(120 + index * 66, withTiming(1, { duration: time.draw, easing: DECIDED }));
  }, [seen, reduceMotion, grown, index]);
  const turn = (up ? 24 : 150) + jitter(9, index) * 12;
  // Leaves unfurl from the stem; an unpainted one is only a pencil outline.
  const unfurl = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn + (1 - grown.value) * -40}deg` }, { scale: 0.2 + grown.value * 0.8 }] }));
  return (
    <Reanimated.View style={[styles.leaf, { left: at[0] - LEAF, top: at[1] - LEAF }, unfurl]}>
      <Svg width={LEAF * 2} height={LEAF * 2} viewBox={`${-LEAF} ${-LEAF} ${LEAF * 2} ${LEAF * 2}`}>
        <G>
          {painted ? <Path d="M1 -1C-7 -7 -7 -17 1.4 -24C8.6 -17 9 -7 1 -1Z" fill={paint.sage.mid} fillOpacity={index % 3 === 2 ? 0.62 : 0.95} /> : null}
          <Path d="M0 0C-7 -6 -7.4 -16 0 -23.4C7.4 -16 7 -6 0 0Z" fill="none" stroke={painted ? paint.sage.deep : c.pencilPale} strokeWidth={painted ? 1.5 : 1.3} strokeLinejoin="round" />
          <Path d="M0 0C0.6 -6 -0.4 -11 0.4 -16" fill="none" stroke={painted ? paint.sage.deep : c.pencilPale} strokeWidth={1.1} />
        </G>
      </Svg>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({ leaf: { position: 'absolute', width: sp[52], height: sp[52] } });
