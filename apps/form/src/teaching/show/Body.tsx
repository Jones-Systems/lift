// The person, with a handle on the joint that moves. A finger anywhere on the person moves it, and the handle shows where it goes.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { lift } from '../../daylight/shared/tokens';
import { Icon as Small } from '../../movements/icons';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import type { Beat } from '../core/lessons';
import { Teacher, type Joint, type Side } from '../figure/Teacher';
import { momentAt, onRail, useGrip, type Grip, type Move } from './hold';
import { isBoth } from './say';
import { k, sizes } from './tokens';

/** A finger here moves the person, so the page under it stays still. */
const MOVES = { touchAction: 'none', cursor: 'grab', userSelect: 'none' } as unknown as ViewStyle, SCROLLS = { touchAction: 'pan-y', userSelect: 'none' } as unknown as ViewStyle;

export type BodyProps = {
  move: Move; beat: Beat; at: Joint; w: number; h: number; /** Degrees from the movement's own view. */ face?: number; /** What a finger does here, for a screen reader. */ word: string; say: (share: number) => string;
  /** On a page that scrolls, only the handle and a sideways drag move the person. */ scrolls?: boolean; /** The person is only watched. */ still?: boolean; /** How large the person's whole box is drawn. */ size?: number; /** The place it moves is out of view: a finger still moves the person, without a handle. */ bare?: boolean; testID?: string; label?: string;
};
export function Body({ move, beat, at, w, h, face = beat.face ?? 0, word, say, scrolls, still, size: large = 1, bare, testID = 'body', label }: BodyProps) {
  const { show, marks, near, warm } = beat, by = (near?.by ?? 1) * large, grip = useGrip(move, { show, at, w, h, face, by, scrolls }), turning = useTurning(`${show}|${face}|${move.side}`);
  return <View testID={testID} style={[{ width: w, height: h }, still ? null : scrolls ? SCROLLS : MOVES]} {...(still ? null : grip.around)}>
    <Teacher show={show} marks={marks?.map((m) => ('side' in m || m.kind === 'heights' ? m : { ...m, side: move.side }))} face={face} near={near} warm={warm} turns={false} w={w} h={h} phase={momentAt(show, move.share, move.side)} label={label} testID={`${testID}-person`}>
      {({ spot }) => (still || turning ? null : <Handle grip={grip} move={move} joint={spot(at, move.side)} word={word} say={say(move.share)} scrolls={scrolls} bare={bare ? spot(near?.at ?? at, move.side) : undefined} />)}
    </Teacher>
  </View>;
}
/** True while the person turns or changes, so the handle waits for them. */
function useTurning(key: string) { const [seen, setSeen] = useState(key); useEffect(() => { if (seen === key) return undefined; const timer = setTimeout(() => setSeen(key), k.turned); return () => clearTimeout(timer); }, [key, seen]); return seen !== key; }

function Handle({ grip, move, joint, word, say, scrolls, bare }: { bare?: { x: number; y: number }; grip: Grip; move: Move; joint: { x: number; y: number }; word: string; say: string; scrolls?: boolean }) {
  const { c, calm } = useLook(), styles = useStyles(), { rail, w, h, by, held } = grip, p = onRail(rail, move.share), back = move.share > 0.9, way = back ? [...rail].reverse() : rail, end = way[way.length - 1], before = [...way].reverse().find((x) => Math.hypot(end.x - x.x, end.y - x.y) > 8) ?? way[0], long = Math.hypot(end.x - before.x, end.y - before.y) || 1, ux = (end.x - before.x) / long, uy = (end.y - before.y) / long, a = k.arrow / by, tip = { x: end.x + (ux * k.past) / by, y: end.y + (uy * k.past) / by }, line = `M${way.map((x) => `${x.x} ${x.y}`).join('L')}L${tip.x} ${tip.y}`;
  const [beat] = useState(() => new Animated.Value(0)), [grown] = useState(() => new Animated.Value(1)), waits = !move.touched && !calm && !move.playing;
  useEffect(() => { if (!waits) { beat.setValue(0); return undefined; } const run = Animated.loop(Animated.timing(beat, { toValue: 1, duration: k.beat, easing: Easing.out(Easing.quad), useNativeDriver: false })); run.start(); return () => run.stop(); }, [beat, waits]);
  useEffect(() => { const run = Animated.timing(grown, { toValue: held ? 1.14 : 1, duration: 140, useNativeDriver: false }); run.start(); return () => run.stop(); }, [grown, held]);
  const put = useRef(move); put.current = move;
  const step = (way: number) => put.current.to(Math.round((put.current.share + way * 0.2) * 5) / 5);
  // Arrow keys do the same as a screen reader's up and down.
  const keys = { tabIndex: 0, onKeyDown: (e: { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }) => { const key = e.key ?? e.nativeEvent?.key; if (key === 'ArrowRight' || key === 'ArrowUp') { e.preventDefault?.(); step(1); } else if (key === 'ArrowLeft' || key === 'ArrowDown') { e.preventDefault?.(); step(-1); } } } as object;
  return <>
    {bare ? null : <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}><Svg width={w} height={h}>
      <Path d={line} fill="none" stroke={c.action} strokeOpacity={0.3} strokeWidth={k.railEdge / by} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={line} fill="none" stroke={c.panel} strokeWidth={k.rail / by} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={`M${tip.x - (ux + uy) * a} ${tip.y - (uy - ux) * a}L${tip.x} ${tip.y}L${tip.x - (ux - uy) * a} ${tip.y - (uy + ux) * a}`} fill="none" stroke={c.action} strokeWidth={3 / by} strokeLinecap="round" strokeLinejoin="round" />
      {Math.hypot(joint.x - p.x, joint.y - p.y) > k.apart ? <><Line x1={joint.x} y1={joint.y} x2={p.x} y2={p.y} stroke={c.action} strokeWidth={k.string / by} strokeLinecap="round" /><Circle cx={joint.x} cy={joint.y} r={5 / by} fill={c.panel} stroke={c.action} strokeWidth={2 / by} /></> : null}
    </Svg></View>}
    <View testID="pull" accessible accessibilityRole="adjustable" accessibilityLabel={word} accessibilityValue={{ min: 0, max: 100, now: Math.round(move.share * 100), text: say }} aria-valuetext={say} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)} {...keys} {...(scrolls ? grip.handle : null)}
      style={[styles.hold, MOVES, { left: (bare ?? p).x - k.hold / 2, top: (bare ?? p).y - k.hold / 2, transform: [{ scale: 1 / by }] }]}>
      {bare ? null : <><Animated.View pointerEvents="none" style={[styles.ring, { opacity: beat.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.5] }) }] }]} />
      <Animated.View pointerEvents="none" style={[styles.core, lift.mid, { transform: [{ scale: grown }] }]} /></>}
    </View>
  </>;
}

/** Round buttons beside the person: look from another side, play it or hold it still, and the right or left side. */
export function Beside({ move, show, onTurn, style, plays = true, stacked }: { /** In a narrow column, one under the other. */ stacked?: 'left' | 'right'; move: Move; show: Beat['show']; onTurn?: () => void; style?: ViewStyle; plays?: boolean }) {
  const styles = useStyles(), { c } = useLook();
  return <View pointerEvents="box-none" style={[styles.beside, stacked && styles.stacked, stacked === 'right' && styles.stackedRight, style]}>
    {isBoth(show) ? <View accessibilityRole="radiogroup" accessibilityLabel="Which side" style={styles.sides}>{(['left', 'right'] as const).map((side: Side) => <Tap key={side} role="radio" testID={`side-${side}`} chosen={move.side === side} label={side === 'left' ? 'Left side' : 'Right side'} onPress={() => move.onSide(side)} style={[styles.side, move.side === side && styles.sideOn]}><Txt role="bodyStrong" maxFontSizeMultiplier={k.chipMost} tone={move.side === side ? 'onAction' : 'ink'}>{side === 'left' ? 'Left' : 'Right'}</Txt></Tap>)}</View> : stacked ? null : <View />}
    <View pointerEvents="box-none" style={stacked ? styles.row : styles.round}>
      {plays ? <Tap testID="play" label={move.playing ? 'Hold the person still' : 'Play the movement'} onPress={move.playing ? move.stop : move.play} down={styles.down} style={styles.glass}><Icon name={move.playing ? 'pause' : 'play'} box={size.iconSmall + space.s2} /></Tap> : null}
      {onTurn ? <Tap testID="turn" label="Look from another side" onPress={onTurn} down={styles.down} style={styles.glass}><Small name="turn" color={c.ink} /></Tap> : null}
    </View>
  </View>;
}
/** Words that change in place, and are read out when they do. */
export const Live = ({ children }: { children: ReactNode }) => <View accessibilityLiveRegion="polite">{children}</View>;

const useStyles = makeStyles(({ c }) => ({
  hold: { position: 'absolute', ...sizes.hold, alignItems: 'center', justifyContent: 'center' }, core: { ...sizes.core, backgroundColor: c.action, borderColor: c.panel }, ring: { position: 'absolute', ...sizes.ring, borderColor: c.action },
  beside: { position: 'absolute', left: space.s12, right: space.s12, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }, round: { gap: space.s8 }, row: { flexDirection: 'row', gap: space.s8 }, stacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-end', gap: space.s8 }, stackedRight: { alignItems: 'flex-end' }, glass: { ...sizes.glass, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, down: { backgroundColor: c.quiet },
  sides: { flexDirection: 'row', backgroundColor: c.panel, borderRadius: sizes.side.borderRadius }, side: { ...sizes.side, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s12 }, sideOn: { backgroundColor: c.action },
}));
