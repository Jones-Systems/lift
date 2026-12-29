// A copy of the workout screen the person came from. Each part of it can be tapped. The part that was tapped stays lit and travels to
// the top of the page while the rest goes dark, so it is always clear what the report is about.
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { fadeTiming, haptic, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { calm } from '../calm/tokens';
import { SquatStill } from '../calm/figure/Squat';
import { T } from '../kit';
import { PARTS, SAMPLE_SCREEN, type PartId } from './noteModel';
import { report, type Rect, type ScreenPlan } from './report-tokens';

const c = calm.color;

export function WorkoutCopy({ plan, part, lone, focusHeight, onPick, onLone, resting, still }: {
  plan: ScreenPlan; part: PartId | null;
  /** Only the chosen part shows, at the top of its own space. */
  lone: boolean; focusHeight: number;
  onPick: (id: PartId) => void;
  /** Tapping the lone part, to choose another. */
  onLone?: () => void;
  /** Already in place when the page opened. */
  resting: boolean;
  /** Only a picture: nothing on it can be tapped. */
  still?: boolean;
}) {
  const reduce = useReduceMotion();
  const away = useSharedValue(lone ? 1 : 0);
  useEffect(() => { away.value = withTiming(lone ? 1 : 0, fadeTiming(reduce, report.motion.dimMs)); }, [away, lone, reduce]);
  const ground = useAnimatedStyle(() => ({ opacity: 1 - away.value }));
  return (
    <View style={{ width: plan.width, height: lone ? focusHeight : plan.height }} pointerEvents="box-none">
      <Reanimated.View pointerEvents="none" style={[s.ground, { width: plan.width, height: plan.height }, ground]}>
        <View accessible={!lone} accessibilityLabel={`${SAMPLE_SCREEN.exercise}. ${SAMPLE_SCREEN.place}`} accessibilityElementsHidden={lone} aria-hidden={lone} importantForAccessibility={lone ? 'no-hide-descendants' : 'yes'}
          style={[s.head, place(plan.head)]}>
          <T fixed role="bodyStrong" style={s.ink}>{SAMPLE_SCREEN.exercise}</T>
          <T fixed role="meta" style={s.soft}>{SAMPLE_SCREEN.place}</T>
        </View>
      </Reanimated.View>
      {PARTS.map((item, index) => (
        <Part key={item.id} id={item.id} name={item.name} order={index} rect={plan.parts[item.id]} width={plan.width} tight={plan.tight} chosen={part === item.id} lone={lone} focusHeight={focusHeight}
          resting={resting || !!still} still={!!still} onPress={lone ? onLone : () => { haptic('selection'); onPick(item.id); }} />
      ))}
    </View>
  );
}

const place = (rect: Rect) => ({ left: rect.x, top: rect.y, width: rect.w, height: rect.h });

function Part({ id, name, order, rect, width, tight, chosen, lone, focusHeight, resting, still, onPress }: {
  id: PartId; width: number; name: string; order: number; rect: Rect; tight: boolean; chosen: boolean; lone: boolean; focusHeight: number; resting: boolean; still: boolean; onPress?: () => void;
}) {
  const reduce = useReduceMotion();
  const alone = lone && chosen;
  const y = useSharedValue(alone ? 0 : rect.y);
  const x = useSharedValue(alone ? 0 : rect.x);
  const wide = useSharedValue(alone ? width : rect.w);
  const height = useSharedValue(alone ? focusHeight : rect.h);
  const shown = useSharedValue(lone && !chosen ? 0 : 1);
  const lit = useSharedValue(alone ? 1 : 0);
  const pass = useSharedValue(0);
  const settled = useRef(false);
  const top = alone ? 0 : rect.y;
  const tall = alone ? focusHeight : rect.h;
  const left = alone ? 0 : rect.x;
  const across = alone ? width : rect.w;
  useEffect(() => {
    const to = (value: number) => (reduce ? value : withSpring(value, report.motion.focus));
    y.value = to(top); x.value = to(left); height.value = to(tall); wide.value = to(across);
    // It keeps its own ground until it is back in its place, so it never lies over the others as bare outlines.
    lit.value = withDelay(alone || reduce ? 0 : report.motion.settleMs, withTiming(alone ? 1 : 0, fadeTiming(reduce, report.motion.dimMs)));
    // With Reduce Motion the part does not travel: the screen fades away first, then the part is there at the top.
    const moved = reduce && chosen && settled.current;
    if (moved) shown.value = 0;
    shown.value = moved ? withDelay(report.motion.dimMs, withTiming(1, fadeTiming(true)), ReduceMotion.Never) : withTiming(lone && !chosen ? 0 : 1, fadeTiming(reduce, report.motion.dimMs));
    settled.current = true;
  }, [across, alone, chosen, height, left, lit, lone, reduce, shown, tall, top, wide, x, y]);
  useEffect(() => {
    if (reduce || lone || resting) return undefined;
    pass.value = withDelay(report.motion.passDelay + order * report.motion.passStep, withSequence(
      withTiming(1, timingConfig(report.motion.passMs / 2, false)), withTiming(0, timingConfig(report.motion.passMs, false)),
    ));
    return () => { cancelAnimation(pass); pass.value = 0; };
  }, [lone, order, pass, reduce, resting]);
  const box = useAnimatedStyle(() => ({ height: height.value, width: wide.value, opacity: shown.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const own = useAnimatedStyle(() => ({ opacity: lit.value }));
  const passing = useAnimatedStyle(() => ({ opacity: pass.value }));
  const gone = (lone && !chosen) || still;
  return (
    <Reanimated.View style={[s.part, chosen && s.front, box]} pointerEvents={gone ? 'none' : 'box-none'}
      accessibilityElementsHidden={gone} importantForAccessibility={gone ? 'no-hide-descendants' : 'yes'} aria-hidden={gone}>
      {id === 'button' ? null : <Reanimated.View pointerEvents="none" style={[s.own, own]} />}
      <Pressable testID={gone ? undefined : lone ? 'margin-change-part' : `margin-part-${id}`} accessibilityRole="button" focusable={!gone} disabled={gone}
        accessibilityLabel={lone ? `${name}. Choose another part` : `${name}. Report a problem with this`} onPress={onPress}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [s.press, !lone && (pressed || hovered) && s.touched, !lone && chosen && s.chosen]}>
        {id === 'figure' ? <Figure rect={rect} height={height} /> : <Picture id={id} tight={tight} />}
      </Pressable>
      <Reanimated.View pointerEvents="none" style={[s.pass, passing]} />
    </Reanimated.View>
  );
}

const mute = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true, pointerEvents: 'none' as const };

/** The person is drawn once, at the size of the full screen, and gets smaller or larger with the space around them. */
function Figure({ rect, height }: { rect: Rect; height: SharedValue<number> }) {
  const fit = useAnimatedStyle(() => ({ transform: [{ scale: height.value / rect.h }] }));
  return (
    <View {...mute} style={[s.picture, s.figure]}>
      <Reanimated.View style={fit}><SquatStill width={rect.w * p.ground} height={rect.h * p.ground} /></Reanimated.View>
    </View>
  );
}

/** What the part looks like on the workout screen. Its text is part of a picture, so it keeps its size; the name is read aloud. */
function Picture({ id, tight }: { id: Exclude<PartId, 'figure'>; tight: boolean }) {
  const value = tight ? 'sectionTitle' : 'value';
  const face = { fontFamily: calm.title.small.fontFamily };
  if (id === 'timer') {
    return (
      <View {...mute} style={s.picture}>
        <View style={s.row}>
          <T fixed role="bodyStrong" style={s.soft}>Rest</T>
          <T fixed role={tight ? 'sectionTitle' : 'value'} style={[s.ink, s.figures, face]}>{SAMPLE_SCREEN.rest}</T>
        </View>
        <View style={s.track}><View style={[s.fill, { width: `${SAMPLE_SCREEN.restShare * 100}%` }]} /></View>
      </View>
    );
  }
  if (id === 'sets') {
    return (
      <View {...mute} style={[s.picture, s.sets]}>
        {SAMPLE_SCREEN.sets.map((state, index) => (
          <View key={index} style={[s.set, state === 'done' && s.setDone, state === 'now' && s.setNow]}>
            {state === 'done' ? <Icon name="check" size="inline" color={c.sheet} /> : <T fixed role="bodyStrong" style={state === 'now' ? s.ink : s.soft}>{`${index + 1}`}</T>}
          </View>
        ))}
      </View>
    );
  }
  if (id === 'weight') {
    return (
      <View {...mute} style={[s.picture, s.row, s.weights]}>
        {SAMPLE_SCREEN.load.map(([amount, unit]) => (
          <View key={unit} style={s.value}>
            <T fixed role={value} style={[s.ink, s.figures, face]}>{amount}</T>
            <T fixed role="bodyStrong" style={s.soft}>{unit}</T>
          </View>
        ))}
      </View>
    );
  }
  return <View {...mute} style={[s.picture, s.button]}><T fixed role="button" style={{ color: c.sheet }}>{SAMPLE_SCREEN.button}</T></View>;
}

const p = report.part;
const s = StyleSheet.create({
  ground: { position: 'absolute', top: 0, left: 0, borderRadius: report.screen.radius, borderCurve: 'continuous', backgroundColor: c.sheet, boxShadow: calm.shadow.focus },
  head: { position: 'absolute', justifyContent: 'center', paddingHorizontal: p.paddingX },
  ink: { color: c.ink },
  soft: { color: c.inkSoft },
  figures: { fontVariant: ['proportional-nums'] },
  part: { position: 'absolute', top: 0, left: 0 },
  front: { zIndex: 2 },
  own: { ...StyleSheet.absoluteFill, borderRadius: p.radius, borderCurve: 'continuous', backgroundColor: c.sheet, boxShadow: calm.shadow.sheet },
  press: { flex: 1, borderRadius: p.radius, borderCurve: 'continuous', overflow: 'hidden' },
  touched: { backgroundColor: c.sheetPressed },
  chosen: { boxShadow: `inset 0 0 0 ${p.outline}px ${c.inkAction}` },
  pass: { ...StyleSheet.absoluteFill, borderRadius: p.radius, borderCurve: 'continuous', boxShadow: `inset 0 0 0 ${p.outline}px ${c.amber}` },
  picture: { flex: 1, justifyContent: 'center', paddingHorizontal: p.paddingX },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  track: { height: p.bar, borderRadius: p.bar, backgroundColor: c.sheetDeep, marginTop: p.barTop, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: p.bar, backgroundColor: c.inkAction },
  figure: { alignItems: 'center', backgroundColor: c.sheetDeep },
  sets: { flexDirection: 'row', alignItems: 'center', gap: p.setGap },
  set: { flex: 1, height: p.setHeight, borderRadius: calm.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sheetDeep },
  setDone: { backgroundColor: c.inkAction },
  setNow: { backgroundColor: c.sheet, boxShadow: `inset 0 0 0 ${p.outline}px ${c.inkAction}` },
  weights: { justifyContent: 'space-around' },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: p.valueGap },
  button: { alignItems: 'center', backgroundColor: c.inkAction, borderRadius: calm.radius.pill },
});
