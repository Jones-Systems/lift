// The moving pieces of Onboarding V4: the progress line, the waking figure, the choice mark and the days of the week.
// Each one draws its final state from props, so motion only ever explains a change that has already
// taken effect, and Reduce Motion simply shows that state.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { CheckMark } from '../../variants/a/art';
import { Arrive, useSeen } from '../shared/arrive';
import { useControls } from '../shared/controls/skin';
import { hairline, iconPoints, selectionStroke } from '../shared/controls/tokens';
import { Icon, type IconName } from '../shared/icons';
import { PaperFigure } from '../shared/illustration';
import { motionDuration, motionEasing, springConfig, timingConfig } from '../shared/motion';
import type { WeekCell } from './model';
import { onboardingColor, onboardingLayout as L } from './tokens';

/** The figure stands up from the bottom of a squat: the first thing the app shows is the thing it helps you do. */
export function WakingFigure({ size }: { size: number }) {
  const { reduceMotion } = useControls();
  const phase = useSharedValue<number>(L.wake.from);
  useEffect(() => {
    if (reduceMotion) return;
    phase.value = L.wake.from;
    phase.value = withDelay(L.wake.delayMs, withTiming(1, timingConfig(L.wake.standMs, false, motionEasing.linear)));
  }, [reduceMotion, phase]);
  return reduceMotion
    ? <PaperFigure movement="stand" state="still" size={size} decorative />
    : <PaperFigure movement="squat" state="demo" progress={phase} size={size} decorative />;
}

/** How far along the walk is: a thin line that fills to the right going forward and empties going back. */
export function ProgressLine({ part }: { part: number }) {
  const { skin, reduceMotion } = useControls();
  const level = useSharedValue(part);
  useEffect(() => { level.value = withSpring(part, springConfig('gentle', reduceMotion)); }, [part, reduceMotion, level]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scaleX: level.value }] }));
  return (
    <View style={[s.line, { backgroundColor: skin.color.surface }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.fromLeft, { backgroundColor: skin.color.action }, animated]} />
    </View>
  );
}

/** A choice's round mark: the filled disc pops in and the check draws itself. */
export function Mark({ on, size, check = iconPoints.status, children }: { on: boolean; size: number; check?: number; children?: ReactNode }) {
  const { skin, reduceMotion } = useControls();
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[s.mark, round, { borderColor: on ? skin.color.action : skin.color.controlBorder, backgroundColor: skin.color.surface }]}>
      {on ? (
        <Arrive from="pop" style={[s.disc, round, { backgroundColor: skin.color.action }]}>
          <CheckMark size={check} color={skin.color.onAction} draw={!reduceMotion} reduceMotion={reduceMotion} />
        </Arrive>
      ) : children}
    </View>
  );
}

type DayMotion = {
  kind: WeekCell['kind'];
  index: number;
  /** True for the day that was just tapped; the others wait a beat. */
  tapped: boolean;
};

/** When a day answers: the week builds Monday to Sunday on arrival, then a tapped day moves first and the rest re-plan after it. */
function useDayWait({ index, tapped }: DayMotion) {
  const shown = useRef(false);
  return { shown, wait: !shown.current ? motionDuration.quick + index * L.week.cellStepMs : tapped ? 0 : L.week.answerMs };
}

/**
 * A day on the week's skyline: strength stands tall, an easy walk lower, rest lies low. Each kind is its own paper strip
 * that slides up from the ground line, carrying its icon, so a change of plan is one strip going down as another rises.
 */
export function DayBar({ kind, index, tapped }: DayMotion) {
  return (
    <View style={s.bar}>
      {(['rest', 'walk', 'strength'] as const).map((layer) => <DayStrip key={layer} layer={layer} kind={kind} index={index} tapped={tapped} />)}
    </View>
  );
}

const DAY_ICON: Record<WeekCell['kind'], IconName> = { strength: 'dumbbell', walk: 'footprints', rest: 'circle-dashed' };

function DayStrip({ layer, kind, index, tapped }: DayMotion & { layer: WeekCell['kind'] }) {
  const { skin, reduceMotion } = useControls();
  const ref = useRef<View>(null);
  const on = layer === kind;
  const up = useSharedValue(reduceMotion && on ? 1 : 0);
  const { shown, wait } = useDayWait({ kind, index, tapped });
  const settle = () => { up.value = reduceMotion ? (on ? 1 : 0) : withDelay(wait, withSpring(on ? 1 : 0, springConfig(on ? 'land' : 'smooth', false))); };
  useSeen(ref, () => { shown.current = true; settle(); }, !reduceMotion);
  useEffect(() => {
    if (reduceMotion || shown.current) settle();
    // Runs for a change of day type only; the first rise belongs to `useSeen`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, reduceMotion]);
  const height = L.ribbon[layer];
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height }] }));
  const tone = { strength: skin.color.action, walk: skin.color.atmosphere, rest: skin.color.sunken }[layer];
  return (
    <View ref={ref} style={StyleSheet.absoluteFill}>
      <Reanimated.View style={[s.barLayer, {
        height: height + L.ribbon.sink, paddingTop: (L.ribbon.rest - iconPoints.inline) / 2,
        borderTopLeftRadius: skin.radius.small, borderTopRightRadius: skin.radius.small, backgroundColor: tone,
      }, slide]}>
        <Icon name={DAY_ICON[layer]} size="inline" color={layer === 'strength' ? skin.color.onAction : skin.color.secondary} />
      </Reanimated.View>
    </View>
  );
}

/** The chosen week as a tiny skyline, growing up Monday to Sunday beside its words on the saved plan. */
export function PlanWeek({ week }: { week: readonly WeekCell[] }) {
  const { skin } = useControls();
  const { width, height, gap } = L.planWeek;
  const tone = { strength: skin.color.action, walk: onboardingColor.land.waterLow, rest: skin.color.line };
  return (
    <View style={[s.planWeek, { width, height, gap }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {week.map((cell, index) => (
        <Arrive key={cell.day} from="grow" delay={motionDuration.base + index * L.week.cellStepMs}
          style={[s.planBar, { height: L.planWeek[cell.kind], backgroundColor: tone[cell.kind], borderRadius: gap }]} />
      ))}
    </View>
  );
}

/** The same day as a row in the large-text list: its block fills from the bottom and says its kind in words. */
export function DayBlock({ kind, index, tapped, children, style }: DayMotion & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { skin, reduceMotion } = useControls();
  const ref = useRef<View>(null);
  const { shown, wait } = useDayWait({ kind, index, tapped });
  const strength = useSharedValue(reduceMotion && kind === 'strength' ? 1 : 0);
  const walk = useSharedValue(reduceMotion && kind === 'walk' ? 1 : 0);
  const settle = () => {
    const spring = springConfig('snappy', reduceMotion);
    strength.value = withDelay(reduceMotion ? 0 : wait, withSpring(kind === 'strength' ? 1 : 0, spring));
    walk.value = withDelay(reduceMotion ? 0 : wait, withSpring(kind === 'walk' ? 1 : 0, spring));
  };
  useSeen(ref, () => { shown.current = true; settle(); }, !reduceMotion);
  useEffect(() => {
    if (reduceMotion || shown.current) settle();
    // Runs for a change of day type only; the first fill belongs to `useSeen`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, reduceMotion]);
  const strengthFill = useAnimatedStyle(() => ({ transform: [{ scaleY: strength.value }] }));
  const walkFill = useAnimatedStyle(() => ({ transform: [{ scaleY: walk.value }] }));
  return (
    <View ref={ref} style={[style, s.clip, { backgroundColor: skin.color.sunken, borderColor: kind === 'strength' ? skin.color.action : skin.color.line, borderWidth: hairline }]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.fromBase, { backgroundColor: skin.color.atmosphere }, walkFill]} />
      <Reanimated.View style={[StyleSheet.absoluteFill, s.fromBase, { backgroundColor: skin.color.action }, strengthFill]} />
      <Arrive key={kind} from="pop" delay={wait + motionDuration.staggerRow} style={s.blockContent}>{children}</Arrive>
    </View>
  );
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  fromLeft: { transformOrigin: 'left center' },
  line: { height: L.progress.height, borderRadius: L.progress.height / 2, overflow: 'hidden' },
  planWeek: { flexDirection: 'row', alignItems: 'flex-end' },
  planBar: { flex: 1 },
  fromBase: { transformOrigin: 'center bottom' },
  mark: { borderWidth: selectionStroke, alignItems: 'center', justifyContent: 'center' },
  // The disc covers the ring it grows out of, so a chosen mark is one solid circle.
  disc: { position: 'absolute', top: -selectionStroke, left: -selectionStroke, alignItems: 'center', justifyContent: 'center' },
  bar: { height: L.ribbon.bar, width: '100%', overflow: 'hidden' },
  barLayer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', bottom: -L.ribbon.sink },
  blockContent: { flexDirection: 'row', alignItems: 'center', gap: L.ribbon.gap * 2 },
});
