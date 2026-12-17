// Finish recap (D3 §6): shown once after a workout is completed. Seeded from the completion receipt (or a newer
// readback), so every number is server-confirmed (I1). One focal object per beat: the figure celebrates, the
// title fades in, the confirmed-set count rolls up, then the meta lines settle. The actions are in the dock and
// are interactive from the first frame (I7: nothing waits for the motion).
// Fixed testIDs (frozen by the seam): screen-recap, a-recap-title, a-recap-view, a-recap-week; Nav back label 'Progress'.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { AppMode, Exercise, WorkoutSession } from '../../api/domain';
import { PaperFigure } from '../shared/illustration';
import { haptic } from '../shared/motion';
import { AnimatedNumber, Entrance } from '../shared/motionPrimitives';
import { L, t } from '../shared/tokens';
import { Gutter, MetaLine, Nav, Panel, PlainAction, PrimaryAction, Screen, Txt } from '../shared/ui';
import { TC } from './copy';
import { loadLabel, plural } from './model';
import { movementName, recapFrom } from './workoutView';

const FIGURE_SIZE = 168;

export function FinishRecap({ session, appMode, exercises, loadUnit, onViewWorkout, onThisWeek, onBack, onDockHeight }: {
  session: WorkoutSession; appMode: AppMode; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb';
  onViewWorkout: () => void; onThisWeek: () => void; onBack: () => void;
  /** Reports the dock container height (pt, footer padding included) on layout change; I2 raises the toast offset. */
  onDockHeight?: (height: number) => void;
}) {
  const recap = useMemo(() => recapFrom(session), [session]);
  const advanced = appMode === 'advanced';
  const any = recap.confirmedSets > 0;
  const titleRef = useRef<View>(null);
  const announced = useRef(false);
  const report = useRef(onDockHeight);
  report.current = onDockHeight;

  // On first mount, once: a success haptic and the saved count, then VoiceOver lands on the title (P2-3).
  useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    if (any) {
      haptic('success');
      AccessibilityInfo.announceForAccessibility(TC.recapAnnounce(recap.confirmedSets));
    }
    if (Platform.OS === 'web') return; // no native handle on react-native-web
    const handle = findNodeHandle(titleRef.current);
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        <PaperFigure movement="stand" state={any ? 'celebrate' : 'still'} size={FIGURE_SIZE} decorative testID="a-recap-figure" />
        <Entrance index={0} from="fade">
          <View ref={titleRef} accessible accessibilityRole="header" accessibilityLabel={any ? TC.recapTitle : TC.recapTitleEmpty} style={s.titleWrap}>
            <Txt role="display" testID="a-recap-title" style={s.centered}>{any ? TC.recapTitle : TC.recapTitleEmpty}</Txt>
          </View>
        </Entrance>
        <Entrance index={1} from="scale" style={s.panelWrap}>
          <Panel testID="a-recap-panel" style={s.panel}>
            <AnimatedNumber value={recap.confirmedSets} from={0} role="stat" testID="a-recap-sets" />
            <Txt role="body" style={s.centered}>
              {recap.plannedSets > recap.confirmedSets
                ? `${TC.recapSets(recap.confirmedSets)} · ${TC.recapOfPlanned(recap.plannedSets)}`
                : TC.recapSets(recap.confirmedSets)}
            </Txt>
          </Panel>
        </Entrance>
        <Entrance index={2} from="fade">
          <View style={s.lines}>
            <MetaLine items={headline} />
            <MetaLine items={metaWork} />
          </View>
        </Entrance>
        {advanced && (recap.volumeKg > 0 || top) ? (
          <Entrance index={3} from="fade">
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
