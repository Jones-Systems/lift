// A copy of the workout screen the person came from. Each part of it can be tapped. The part that was tapped stays lit and travels to
// the top of the page while the rest goes dark, so it is always clear what the report is about.
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { fadeTiming, haptic, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { notePress } from '../calm/access';
import { calm } from '../calm/tokens';
import { SquatStill } from '../calm/figure/Squat';
import { T, TextCap, useFlowEnv } from '../kit';
import { PARTS, SAMPLE_SCREEN, type PartId } from './noteModel';
import { growth, report, type Rect, type ScreenPlan } from './report-tokens';

const c = calm.color;

export function WorkoutCopy({ plan, left, finished, part, lone, focusHeight, onPick, onLone, resting, onDone }: {
  plan: ScreenPlan;
  /** Seconds of rest left. */
  left: number;
  /** Sets finished since the report was started, on top of the ones already done. */
  finished: number;
  part: PartId | null;
  /** Only the chosen part shows, at the top of its own space. */
  lone: boolean; focusHeight: number;
  onPick: (id: PartId) => void;
  /** Tapping the lone part, to choose another. */
  onLone?: () => void;
  /** Already in place when the page opened. */
  resting: boolean;
  /** The workout itself rather than a copy to point at: only its Done button does something. */
  onDone?: () => void;
}) {
  const reduce = useReduceMotion();
  const grow = growth(useFlowEnv().fontScale);
  const away = useSharedValue(lone ? 1 : 0);
  // With Reduce Motion, on the way back, the part leaves the top of the page before the screen returns, so they never lie over each other.
  useEffect(() => { away.value = withDelay(reduce && !lone ? report.motion.dimMs : 0, withTiming(lone ? 1 : 0, fadeTiming(reduce, report.motion.dimMs)), ReduceMotion.Never); }, [away, lone, reduce]);
  const ground = useAnimatedStyle(() => ({ opacity: 1 - away.value }));
  return (
    <TextCap.Provider value={calm.pictureText}>
    <View style={{ width: plan.width, height: lone ? focusHeight : plan.height }} pointerEvents="box-none">
      <Reanimated.View pointerEvents="none" style={[s.ground, { width: plan.width, height: plan.height }, ground]}>
        <View accessible={!lone} accessibilityLabel={`${SAMPLE_SCREEN.exercise}. ${SAMPLE_SCREEN.place}`} accessibilityElementsHidden={lone} aria-hidden={lone} importantForAccessibility={lone ? 'no-hide-descendants' : 'yes'}
          style={[s.head, place(plan.head)]}>
          <T role="bodyStrong" style={s.ink}>{SAMPLE_SCREEN.exercise}</T>
          <T role="meta" style={s.soft}>{SAMPLE_SCREEN.place}</T>
        </View>
      </Reanimated.View>
      {PARTS.map((item, index) => (
        <Part key={item.id} id={item.id} name={item.name} order={index} rect={plan.parts[item.id]} width={plan.width} tight={plan.tight} chosen={part === item.id} lone={lone} focusHeight={focusHeight}
          resting={resting || !!onDone} seconds={left} grow={grow} finished={finished} still={!!onDone && (item.id !== 'button' || finished >= SETS_LEFT)}
          working={!!onDone} onPress={(event) => { notePress(event); if (onDone) { haptic('success'); onDone(); return; } if (lone) { onLone?.(); return; } haptic('selection'); onPick(item.id); }} />
      ))}
    </View>
    </TextCap.Provider>
  );
}

/** The set under way and the ones after it. */
const SETS_LEFT = SAMPLE_SCREEN.sets.filter((set) => set !== 'done').length;

const place = (rect: Rect) => ({ left: rect.x, top: rect.y, width: rect.w, height: rect.h });

function Part({ id, name, order, rect, width, tight, chosen, lone, focusHeight, resting, seconds, grow, finished, still, working, onPress }: {
  id: PartId; width: number; name: string; order: number; rect: Rect; tight: boolean; chosen: boolean; lone: boolean; focusHeight: number; resting: boolean; still: boolean; seconds: number; grow: number; finished: number; working: boolean; onPress: (event: GestureResponderEvent) => void;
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
  /** Whether it stood alone the last time it was placed. */
  const settled = useRef<boolean | null>(null);
  const top = alone ? 0 : rect.y;
  const tall = alone ? focusHeight : rect.h;
  const left = alone ? 0 : rect.x;
  const across = alone ? width : rect.w;
  useEffect(() => {
    // It travels only between the full screen and standing alone. When the screen is laid out again, it is simply there.
    const travels = settled.current !== null && settled.current !== lone;
    // With Reduce Motion nothing travels: the screen fades away as a whole first, then the part is there at the top.
    const later = travels && reduce && chosen;
    const to = (value: number) => (travels && !reduce ? withSpring(value, report.motion.focus) : value);
    const arrive = () => { 'worklet'; y.value = top; x.value = left; height.value = tall; wide.value = across; };
    if (!later) { y.value = to(top); x.value = to(left); height.value = to(tall); wide.value = to(across); }
    // It keeps its own ground until it is back in its place, so it never lies over the others as bare outlines.
    lit.value = withDelay(alone && !later ? 0 : later ? report.motion.dimMs : report.motion.settleMs, withTiming(alone ? 1 : 0, fadeTiming(reduce, report.motion.dimMs)), ReduceMotion.Never);
    const fade = fadeTiming(reduce, report.motion.dimMs);
    shown.value = later ? withSequence(ReduceMotion.Never, withTiming(0, fade, arrive), withTiming(1, fade)) : withDelay(travels && reduce && !lone ? report.motion.dimMs : 0, withTiming(lone && !chosen ? 0 : 1, fade), ReduceMotion.Never);
    settled.current = lone;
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
      <Pressable testID={gone ? undefined : working ? 'margin-workout-done' : lone ? 'margin-change-part' : `margin-part-${id}`} accessibilityRole="button" focusable={!gone} disabled={gone}
        accessibilityLabel={working ? `${name}. Finish this set` : lone ? `${name}. Choose another part` : `${name}. Report a problem with this`} onPress={onPress}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [s.press, !lone && (pressed || hovered) && s.touched, !lone && chosen && s.chosen]}>
        {id === 'figure' ? <Figure rect={rect} height={height} /> : <Picture id={id} tight={tight} left={seconds} grow={grow} finished={finished} muted={working && still} />}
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

const clock = (left: number) => `${Math.floor(left / 60)}:${`${left % 60}`.padStart(2, '0')}`;

/** The sets once `finished` more of them are done. */
function setsAfter(finished: number): readonly ('done' | 'now' | 'next')[] {
  const now = SAMPLE_SCREEN.sets.indexOf('now') + finished;
  return SAMPLE_SCREEN.sets.map((_, index) => (index < now ? 'done' : index === now ? 'now' : 'next'));
}

/** What the part looks like on the workout screen. Its words grow with the text size as far as the picture can make room; the name is read aloud. */
function Picture({ id, tight, left, grow, finished, muted }: { id: Exclude<PartId, 'figure'>; tight: boolean; left: number; grow: number; finished: number; muted: boolean }) {
  const value = tight ? 'sectionTitle' : 'value';
  const face = { fontFamily: calm.title.small.fontFamily };
  if (id === 'timer') {
    return (
      <View {...mute} style={s.picture}>
        <View style={s.row}>
          <T role="bodyStrong" style={s.soft}>{left ? 'Rest' : 'Rest is over'}</T>
          <T role={value} style={[s.ink, s.figures, face]}>{clock(left)}</T>
        </View>
        <View style={s.track}><View style={[s.fill, { width: `${(left / SAMPLE_SCREEN.restWhole) * 100}%` }]} /></View>
      </View>
    );
  }
  if (id === 'sets') {
    return (
      <View {...mute} style={[s.picture, s.sets]}>
        {setsAfter(finished).map((state, index) => (
          <View key={index} style={[s.set, { height: p.setHeight * grow }, state === 'done' && s.setDone, state === 'now' && s.setNow]}>
            {state === 'done' ? <Icon name="check" size="inline" color={c.sheet} /> : <T role="bodyStrong" style={state === 'now' ? s.ink : s.soft}>{`${index + 1}`}</T>}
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
            <T role={value} style={[s.ink, s.figures, face]}>{amount}</T>
            <T role="bodyStrong" style={s.soft}>{unit}</T>
          </View>
        ))}
      </View>
    );
  }
  return <View {...mute} style={[s.picture, s.button, muted && s.buttonDone]}><T role="button" style={{ color: muted ? c.inkSoft : c.sheet }}>{SAMPLE_SCREEN.button}</T></View>;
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
  set: { flex: 1, borderRadius: calm.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sheetDeep },
  setDone: { backgroundColor: c.inkAction },
  setNow: { backgroundColor: c.sheet, boxShadow: `inset 0 0 0 ${p.outline}px ${c.inkAction}` },
  weights: { justifyContent: 'space-around' },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: p.valueGap },
  button: { alignItems: 'center', backgroundColor: c.inkAction, borderRadius: calm.radius.pill },
  buttonDone: { backgroundColor: c.sheetDeep },
});
