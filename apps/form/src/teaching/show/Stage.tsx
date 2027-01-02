// The one person of a lesson. They stay from the first part to the last, and go where each part needs them: filling the screen, close on
// an ankle, tall at one side, small in the corner while you move yourself, or gone while the words or your own answers matter more.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { Ground } from '../../daylight/open/Mat';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import type { Beat } from '../core/lessons';
import type { Joint } from '../figure/Teacher';
import { Body } from './Body';
import type { Move } from './hold';
import { jointOf, wordOf, type Seen } from './say';
import { k, sizes, tone } from './tokens';

/** The part of the screen that is left for the person, once the words have taken theirs. */
export type Zone = { y: number; h: number };
/** The person's picture never changes size. It is moved and scaled as a whole, so a body can walk across the screen without a jump. */
export function useStageSize() { const { height } = useWindowDimensions(), look = useLook(), { top } = useSpot(); return { w: look.width, h: Math.round(height * (look.roomy && look.short ? k.bodyFull : look.roomy ? k.bodyRoomy : look.short ? k.bodyShort : k.body)), above: top + (look.short ? k.top / 2 : k.top), /** Where words can begin, under the close button. */ head: top + size.target + space.s4, high: height, /** Large words on a small phone: no room for both. */ full: look.short && look.roomy }; }
type Put = { x: number; y: number; s: number; on: number };
function usePlaces(zone: Zone | null) {
  const { w, h, above, head, high, full } = useStageSize(), { short, roomy } = useLook(), z = zone ?? { y: above, h: high - above - k.footRoom }, end = z.y + z.h, middle = above + h / 2;
  const stands = (x: number, most: number, foot = end): Put => { const s = Math.min(most, (z.h / h) * 1.04); return { x: w * x - w / 2, y: foot - (h * s) / 2 - middle, s, on: 1 }; };
  return { w, h, above, put: (seen: Seen): Put => {
    if (seen.is === 'right') return stands(k.aside, short ? k.tallShort : k.tall); if (seen.is === 'left') return stands(1 - k.aside, short ? k.tallShort : k.tall); if (seen.is === 'under') return stands(0.5, k.under);
    if (seen.is === 'pair') { const at = stands(k.pairAt[0], short ? k.pairShort : k.pair); return { ...at, y: at.y - Math.max(0, z.h - h * at.s) * k.pairUp }; } if (seen.is === 'end') return { ...stands(k.endAt, k.end), on: roomy ? 0 : 1 };
    if (seen.is === 'corner') { const s = roomy ? k.cornerRoomy : k.corner; return { x: w - size.gutter - (w * s) / 2 - w / 2, y: head + space.s8 + (h * s) / 2 - middle, s, on: full ? 0 : 1 }; }
    // The place to look at stays clear of the words, however many lines they take.
    if (seen.is === 'close' && zone) return { x: 0, y: Math.min(0, zone.y + zone.h * k.clear - (above + h * k.joint)), s: 1, on: 1 };
    return { x: 0, y: 0, s: 1, on: seen.is === 'none' ? 0 : 1 };
  } };
}

export type PersonProps = { seen: Seen; zone: Zone | null; move: Move; beat: Beat; at?: Joint; word?: string; say: (share: number) => string; face?: number; /** Stands still and can't be moved. */ still?: boolean; /** The second person of a comparison. */ second?: Beat };
export function Person({ seen, zone, move, beat, at = jointOf(beat.show), word = wordOf(beat.show), say, face, still, second }: PersonProps) {
  const styles = useStyles(), { calm } = useLook(), { w, h, above, put } = usePlaces(zone), to = put(seen), hidden = !to.on, [was] = useState(() => ({ x: new Animated.Value(to.x), y: new Animated.Value(to.y), s: new Animated.Value(to.s), on: new Animated.Value(to.on) })), last = useRef(to), shown = useRef(!hidden); shown.current ||= !hidden;
  const { x, y, s, on } = to;
  useEffect(() => {
    // Coming back from nowhere, the person is simply there, and only fades in.
    const jumps = !last.current.on || calm; last.current = { x, y, s, on };
    if (jumps && on) { was.x.setValue(x); was.y.setValue(y); was.s.setValue(s); }
    const go = (value: Animated.Value, toValue: number, duration: number) => Animated.timing(value, { toValue, duration: calm ? 1 : duration, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }), run = Animated.parallel([...(on ? [go(was.x, x, k.goes), go(was.y, y, k.goes), go(was.s, s, k.goes)] : []), go(was.on, on, k.comes)]);
    run.start(); return () => run.stop();
  }, [calm, on, s, was, x, y]);
  if (!shown.current) return null;
  const small = seen.is === 'corner', plain = small || seen.is === 'end', near = seen.is === 'close' ? { at: seen.at, by: seen.by } : undefined, low = (list: Beat['marks']) => (h < k.smallBody && !near ? list?.map((m) => (m.kind === 'spot' && m.at === 'heel' ? { ...m, at: 'ankle' as const } : m)) : list), marks = low(plain || second ? beat.marks?.map((m) => ('word' in m ? { ...m, word: undefined } : m)) : beat.marks);
  const box = { top: above, width: w, height: h };
  return <>
    <Animated.View pointerEvents={hidden || still || plain ? 'none' : 'auto'} aria-hidden={hidden || undefined} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} style={[styles.person, box, small && styles.tile, { opacity: was.on, transform: [{ translateX: was.x }, { translateY: was.y }, { scale: was.s }] }]}>
      <Body testID={second ? 'pair-a' : 'body'} move={move} beat={{ ...beat, marks, near, warm: plain ? false : beat.warm }} at={at} w={w} h={h} face={face} word={word} say={say} size={s} still={still || plain || hidden} bare={!!near && near.at !== at} />
    </Animated.View>
    {second ? <Second key="second" style={{ ...box, left: -w / 2 }} to={{ ...to, x: w * k.pairAt[1] - w / 2 }}>{<Body testID="pair-b" move={move} beat={{ ...second, near: undefined, marks: low(second.marks?.map((m) => ('word' in m ? { ...m, word: undefined } : m))) }} at={jointOf(second.show)} w={w} h={h} word={wordOf(second.show)} say={say} size={s} />}</Second> : null}
  </>;
}
/** The second person comes in on their own half of the screen. */
function Second({ to, style, children }: { to: Put; style: ViewStyle; children: ReactNode }) {
  const styles = useStyles(), { calm, c, palette, width } = useLook(), [at] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: calm ? 1 : k.goes, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return <Animated.View pointerEvents="box-none" style={[styles.split, { backgroundColor: palette === 'day' ? tone.leaf : c.quiet, transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [width / 2, 0] }) }] }]}><View style={[styles.person, style, { transform: [{ translateX: to.x }, { translateY: to.y }, { scale: to.s }] }]}>{children}</View></Animated.View>;
}
/** The color behind each part. Large, clear and plain, with nothing in it that is a picture of anything. */
export function Behind({ seen, stop, zone }: { seen: Seen; stop?: boolean; zone: Zone | null }) {
  const styles = useStyles(), { palette, c } = useLook(), { w, h, above, high } = useStageSize(), day = palette === 'day', r = w * k.circle, end = zone ? zone.y + zone.h : high - k.footRoom, circle = (x: number, y: number, color: string) => <View style={[styles.circle, { width: r * 2, height: r * 2, borderRadius: r, left: x - r, top: y - r, backgroundColor: color }]} />;
  const color = !day ? (seen.is === 'none' ? c.page : c.stage) : stop ? tone.sun : { full: tone.aqua, close: tone.aqua, right: tone.leaf, left: tone.aqua, under: tone.sky, pair: tone.aqua, corner: tone.leaf, end: tone.aqua, none: c.panel }[seen.is];
  return <View pointerEvents="none" aria-hidden style={[styles.behind, { backgroundColor: color }]}>
    {seen.is === 'full' ? <Ground w={w} h={high} disc={{ x: w / 2, y: above + h * 0.52, r: Math.min(w, h) * k.disc }} /> : !day ? null : seen.is === 'right' ? circle(w * k.aside + space.s16, end - h * k.circleAt, tone.mint) : seen.is === 'left' ? circle(w * (1 - k.aside) - space.s16, end - h * k.circleAt, tone.sky) : seen.is === 'under' ? circle(w / 2, end - space.s24, tone.leaf) : seen.is === 'end' ? circle(w * k.endAt, end - h * k.circleAt, tone.sky) : null}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  person: { position: 'absolute', left: 0 }, tile: { backgroundColor: c.panel, overflow: 'hidden', ...sizes.tile }, behind: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }, circle: { position: 'absolute' }, split: { position: 'absolute', top: 0, bottom: 0, right: 0, overflow: 'hidden', ...sizes.half },
}));
