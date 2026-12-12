// Finish recap (D3 §6): shown once after a workout is completed. Seeded from the completion receipt (or a newer
// readback), so every number is server-confirmed (I1). One focal object per beat, in reading order: the figure
// celebrates, the title rises, the panel settles and its confirmed-set count rolls up once it is in view, then the
// meta lines fade in. The actions are in the dock and are interactive from the first frame (I7: nothing waits for
// the motion).
//
// Screen readers hear the recap exactly once (FPL-11). VoiceOver focus moves to the title once the screen has
// arrived, and the title's label carries the saved count, so focusing it is the announcement. Only when focus
// cannot be placed (no native node) is the same sentence announced instead. Never both.
// Fixed testIDs (frozen by the seam): screen-recap, a-recap-title, a-recap-view, a-recap-week; Nav back label 'Progress'.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { AppMode, Exercise, WorkoutSession } from '../../api/domain';
import { PaperFigure } from '../shared/illustration';
import { haptic, motionDuration, staggerDelay } from '../shared/motion';
import { AnimatedNumber, Entrance } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { focusAccessibility } from '../shared/shellChrome';
import { L, t } from '../shared/tokens';
import { Gutter, MetaLine, Nav, Panel, PlainAction, PrimaryAction, Screen, Txt } from '../shared/ui';
import { TC } from './copy';
import { loadLabel, plural } from './model';
import { movementName, recapFrom } from './workoutView';

const FIGURE_SIZE = 168;
/** Entrance order: one focal object per beat. */
const BEAT = { figure: 0, title: 1, panel: 2, lines: 3, advanced: 4 } as const;
/**
 * VoiceOver focus waits for the screen to arrive (the page transition) before it moves: focus set while the
 * previous screen is still leaving is dropped by the platform, which is what made the title miss focus.
 */
export const RECAP_FOCUS_DELAY_MS = motionDuration.page;

/** The title's spoken form: the title, and the saved count when there is one. Focusing the title speaks this. */
export function recapTitleLabel(confirmedSets: number): string {
  return confirmedSets > 0 ? TC.recapAnnounce(confirmedSets) : TC.recapTitleEmpty;
}

export function FinishRecap({ session, appMode, exercises, loadUnit, onViewWorkout, onThisWeek, onBack, onDockHeight }: {
  session: WorkoutSession; appMode: AppMode; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb';
  onViewWorkout: () => void; onThisWeek: () => void; onBack: () => void;
  /** Reports the dock container height (pt, footer padding included) on layout change; I2 raises the toast offset. */
  onDockHeight?: (height: number) => void;
}) {
  const recap = useMemo(() => recapFrom(session), [session]);
  const reduce = useReduceMotion();
  const advanced = appMode === 'advanced';
  const any = recap.confirmedSets > 0;
  const titleRef = useRef<View>(null);
  const celebrated = useRef(false);
  const spoken = useRef(false);
  const report = useRef(onDockHeight);
  report.current = onDockHeight;
  // The count rolls up once its panel has entered, so the roll is seen rather than half-finished behind a fade.
  const panelDelay = staggerDelay(BEAT.panel, reduce);
  const [count, setCount] = useState(() => (reduce || panelDelay === 0 ? recap.confirmedSets : 0));

  // On first mount, once: the success haptic for a saved workout.
  useEffect(() => {
    if (celebrated.current) return;
    celebrated.current = true;
    if (any) haptic('success');
  }, [any]);

  // Once the screen has arrived: VoiceOver lands on the title (whose label is the recap), or, when focus cannot be
  // placed, the recap is announced. Exactly one of the two, once per mount.
  useEffect(() => {
    if (spoken.current) return undefined;
    const id = setTimeout(() => {
      if (spoken.current) return;
      spoken.current = true;
      if (!focusAccessibility(titleRef) && any) AccessibilityInfo.announceForAccessibility(TC.recapAnnounce(recap.confirmedSets));
    }, RECAP_FOCUS_DELAY_MS);
    return () => clearTimeout(id);
  }, [any, recap.confirmedSets]);

  useEffect(() => {
    if (count === recap.confirmedSets) return undefined;
    if (reduce || panelDelay === 0) { setCount(recap.confirmedSets); return undefined; }
    const id = setTimeout(() => setCount(recap.confirmedSets), panelDelay);
    return () => clearTimeout(id);
  }, [count, recap.confirmedSets, reduce, panelDelay]);

  // The dock reports its height including the footer wrapper's padding; it reports 0 when the recap leaves.
  const onDockLayout = useCallback((event: LayoutChangeEvent) => {
    report.current?.(Math.round(event.nativeEvent.layout.height) + L.footer.paddingTop + L.footer.paddingBottom);
  }, []);
  useEffect(() => () => { report.current?.(0); }, []);

  const top = recap.topSet;
  const metaWork = [
    plural(recap.reps, 'rep', 'reps'),
    TC.recapMovements(recap.movementsWithSets, recap.movementCount),
  ];
  const name = session.planSnapshot.name;
  const headline = [name, ...(recap.minutes !== null ? [`${recap.minutes} min`] : [])];

  return (
    <Screen testID="screen-recap" footerInset="none" nav={<Nav back="Progress" onBack={onBack} />}
      footer={(
        <View testID="a-recap-dock" onLayout={onDockLayout} style={s.dock}>
          <PrimaryAction label={TC.viewWorkout} captureId="a-recap-view" onPress={onViewWorkout} />
          <PlainAction label={TC.thisWeek} captureId="a-recap-week" onPress={onThisWeek} chevron={null} placement="centered" />
        </View>
      )}>
      <Gutter style={s.center}>
        <Entrance index={BEAT.figure} from="scale">
          <PaperFigure movement="stand" state={any ? 'celebrate' : 'still'} size={FIGURE_SIZE} decorative testID="a-recap-figure" />
        </Entrance>
        <Entrance index={BEAT.title} from="up">
          <View ref={titleRef} accessible accessibilityRole="header" accessibilityLabel={recapTitleLabel(recap.confirmedSets)}
            testID="a-recap-heading" style={s.titleWrap}>
            <Txt role="display" testID="a-recap-title" style={s.centered}>{any ? TC.recapTitle : TC.recapTitleEmpty}</Txt>
          </View>
        </Entrance>
        <Entrance index={BEAT.panel} from="scale" style={s.panelWrap}>
          <Panel testID="a-recap-panel" style={s.panel}>
            <AnimatedNumber value={count} from={0} role="stat" testID="a-recap-sets" accessibilityLabel={String(recap.confirmedSets)} />
            <Txt role="body" style={s.centered}>
              {recap.plannedSets > recap.confirmedSets
                ? `${TC.recapSets(recap.confirmedSets)} · ${TC.recapOfPlanned(recap.plannedSets)}`
                : TC.recapSets(recap.confirmedSets)}
            </Txt>
          </Panel>
        </Entrance>
        <Entrance index={BEAT.lines} from="fade">
          <View style={s.lines}>
            <MetaLine items={headline} />
            <MetaLine items={metaWork} />
          </View>
        </Entrance>
        {advanced && (recap.volumeKg > 0 || top) ? (
          <Entrance index={BEAT.advanced} from="fade">
            <View style={s.lines} testID="a-recap-advanced">
              {recap.volumeKg > 0 ? <Txt role="body" style={s.centered}>{`${loadLabel(recap.volumeKg, loadUnit)} volume`}</Txt> : null}
              {top ? (
                <Txt role="body" style={s.centered}>
                  {TC.recapTopSet(movementName(exercises, top.exerciseId), loadLabel(top.weightKg, loadUnit), top.reps)}
                </Txt>
              ) : null}
            </View>
          </Entrance>
        ) : null}
      </Gutter>
    </Screen>
  );
}

const s = StyleSheet.create({
  dock: { gap: t.space.s12 },
  center: { alignItems: 'center', gap: t.space.s16 },
  centered: { textAlign: 'center' },
  titleWrap: { alignItems: 'center' },
  panelWrap: { alignSelf: 'stretch' },
  panel: { alignItems: 'center', gap: t.space.s4 },
  lines: { alignItems: 'center', gap: t.space.s4 },
});
