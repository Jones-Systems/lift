import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useCallback, useEffect, useMemo, useRef, type ComponentProps } from 'react';
import {
  AccessibilityInfo, findNodeHandle, Platform, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WorkoutSession } from '../../../api/domain';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { L } from '../../../features/shared/tokens';
import { Nav } from '../../../features/shared/ui';
import type { FinishRecap } from '../../../features/training/FinishRecap';
import { TC } from '../../../features/training/copy';
import { isConfirmed, loadLabel, orderedOccurrences, setsOf } from '../../../features/training/model';
import { movementName, recapFrom } from '../../../features/training/workoutView';
import { useTextScale } from '../../../variants/a/theme';
import type { Direction, Theme } from '../../contract';
import { Mark } from '../../dawn/common';
import { Scene as DawnScene } from '../../dawn/Scene';
import { Sprig } from '../../grove/elements';
import { Action, Type } from '../../kit';
import { figures, Masthead, Primary, useColumn } from '../../pace/print';
import { PaceSets } from './PaceSets';
import { SetList } from './SetList';

export type LiveRecapProps = ComponentProps<typeof FinishRecap> & { design: Direction };

const MAX_DETAILED_SETS = 48;

function receipt(session: WorkoutSession) {
  const recap = recapFrom(session);
  const groups = orderedOccurrences(session).map(({ id, exerciseId, target }) => ({
    id, exerciseId, target: target.setTarget, sets: setsOf(session, id).filter(isConfirmed),
  }));
  const movements = groups.filter(group => group.sets.length > 0);
  const sets = movements.flatMap(group => group.sets);
  const detailed = sets.length === recap.confirmedSets && sets.length > 0 && sets.length <= MAX_DETAILED_SETS;
  return {
    ...recap, movements, sets, detailed,
    partial: recap.confirmedSets > 0 && groups.some(group => group.sets.length < group.target),
  };
}

function Stat({ theme, value, label, large, sets = false }: {
  theme: Theme; value: number; label: string; large: boolean; sets?: boolean;
}) {
  const center = theme.id === 'grove';
  const fontFamily = theme.id === 'pace' ? figures : theme.display;
  const number = [s.number, { color: theme.ink, fontFamily }];
  return (
    <View accessible accessibilityLabel={`${value} ${label}`} style={[s.stat, sets && s.wide,
      large && s.stacked, center && (large ? s.middle : s.centerStat)]}>
      {sets ? (
        <>
          <Text testID="a-recap-sets" accessibilityLabel={String(value)} style={number}>{value}</Text>
          <Type theme={theme} role="caption" color={theme.muted} style={center && s.center}>{label}</Type>
        </>
      ) : (
        <Text style={[s.label, { color: theme.muted, fontFamily: theme.body }, center && s.center]}>
          <Text style={number}>{value}</Text>{large ? ' ' : '\n'}{label}
        </Text>
      )}
    </View>
  );
}

export function LiveRecap({
  design, session, exercises, appMode, loadUnit, onViewWorkout, onThisWeek, onBack, onDockHeight,
}: LiveRecapProps) {
  const { theme, Scene } = design;
  const dawn = theme.id === 'dawn';
  const grove = theme.id === 'grove';
  const pace = theme.id === 'pace';
  const { top } = useSafeAreaInsets();
  const { width, height, onLayout } = useColumn();
  const { fontScale } = useTextScale();
  const large = fontScale > 1.2;
  const reduced = useReduceMotion();
  const recap = useMemo(() => receipt(session), [session]);
  const { confirmedSets, plannedSets, movements, partial, topSet, volumeKg, minutes } = recap;
  const finished = session.status === 'completed';
  const celebrate = finished && confirmedSets > 0;
  const title = !finished ? 'Workout in progress' : celebrate ? TC.recapTitle : TC.recapTitleEmpty;
  const titleRef = useRef<View>(null);
  const announced = useRef(false);
  useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    if (celebrate) {
      haptic('success');
      AccessibilityInfo.announceForAccessibility(TC.recapAnnounce(confirmedSets));
    }
    const handle = Platform.OS === 'web' ? null : findNodeHandle(titleRef.current);
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
  }, [celebrate, confirmedSets]);

  const report = useRef(onDockHeight);
  report.current = onDockHeight;
  const onDockLayout = useCallback((event: LayoutChangeEvent) => {
    report.current?.(Math.round(event.nativeEvent.layout.height) + L.footer.paddingTop + L.footer.paddingBottom);
  }, []);
  useEffect(() => () => report.current?.(0), []);

  const inset = { paddingHorizontal: width < 365 || large ? 16 : pace ? 20 : 24 };
  const center = grove && s.center;
  const sceneHeight = Math.round(Math.min(width * 0.72, height * (large ? 0.22 : grove ? 0.31 : 0.36)));
  const track = pace && finished && recap.detailed;
  const rays = dawn && finished && recap.detailed && plannedSets <= MAX_DETAILED_SETS;
  const scene = { count: confirmedSets, total: plannedSets, height: sceneHeight, reduced: reduced || !celebrate };
  const art = (
    <View testID="a-recap-figure">
      {rays ? (
        <DawnScene kind="recap" {...scene}
          entries={recap.sets.map(set => ({ moveId: set.occurrenceId, reps: set.reps, kg: set.weightKg }))} />
      ) : track ? (
        <PaceSets sets={recap.sets} order={movements.map(move => move.id)} width={width}
          reps={recap.reps} reduced={scene.reduced} />
      ) : pace && !celebrate ? (
        <Scene kind="progress" height={sceneHeight} reduced />
      ) : <Scene kind={finished ? 'recap' : 'progress'} {...scene} />}
    </View>
  );
  const setLabel = plannedSets > confirmedSets
    ? `${TC.recapSets(confirmedSets)} · ${TC.recapOfPlanned(plannedSets)}`
    : TC.recapSets(confirmedSets);
  return (
    <View testID="screen-recap" onLayout={onLayout} style={[s.page, { backgroundColor: theme.paper, paddingTop: top + L.frame.navGap }]}>
      <ScrollView style={s.page} contentContainerStyle={s.scroll} contentInsetAdjustmentBehavior="never">
        <Nav back="Progress" onBack={onBack} trailing={dawn ? <Mark /> : grove ? <Sprig /> : <Masthead title="Recap" />} />
        <View style={s.content}>
          {dawn && art}
          <View style={[inset, s.heading]}>
            <View ref={titleRef} accessible accessibilityRole="header" accessibilityLabel={title}>
              <Text testID="a-recap-title" style={[s.title, (width < 370 || large || pace) && s.small,
                { color: theme.ink, fontFamily: theme.display }, center]}>{title}</Text>
            </View>
            <View style={[s.line, grove && s.middle]}>
              {!!session.planSnapshot.name && <Type theme={theme} color={theme.muted} style={center}>{session.planSnapshot.name}</Type>}
              {finished && partial && <Type theme={theme} color={theme.accent} style={center}>Partial workout</Type>}
            </View>
          </View>
          {!dawn && art}
          <View style={[inset, s.summary]}>
            {track && <Type theme={theme} color={theme.muted} role="caption">Each bar is a set. A taller bar means more reps.</Type>}
            <View testID="a-recap-panel" style={[s.stats, large && s.column, dawn && s.rule, { borderColor: theme.line }]}>
              <Stat theme={theme} value={confirmedSets} label={setLabel} large={large} sets />
              {!track && <Stat theme={theme} value={recap.reps} label={recap.reps === 1 ? 'rep' : 'reps'} large={large} />}
              {minutes !== null && <Stat theme={theme} value={minutes} label="min" large={large} />}
            </View>
            {recap.movementCount > 0 && (
              <Type theme={theme} color={theme.muted} style={center}>
                {TC.recapMovements(recap.movementsWithSets, recap.movementCount)}
              </Type>
            )}
            {appMode === 'advanced' && (volumeKg > 0 || topSet) && (
              <View testID="a-recap-advanced" style={s.heading}>
                {volumeKg > 0 && <Type theme={theme} style={center}>{`${loadLabel(volumeKg, loadUnit)} volume`}</Type>}
                {topSet && <Type theme={theme} style={center}>
                  {TC.recapTopSet(movementName(exercises, topSet.exerciseId), loadLabel(topSet.weightKg, loadUnit), topSet.reps)}
                </Type>}
              </View>
            )}
            {movements.length > 0 && <SetList key={session.id} theme={theme} movements={movements}
              exercises={exercises} loadUnit={loadUnit} rays={rays} />}
          </View>
        </View>
      </ScrollView>
      <View style={[inset, s.footer]}>
        <View testID="a-recap-dock" onLayout={onDockLayout} style={s.dock}>
          {pace ? <Primary label={TC.viewWorkout} onPress={onViewWorkout} testID="a-recap-view" />
            : <Action theme={theme} label={TC.viewWorkout} onPress={onViewWorkout} testID="a-recap-view" />}
          <Action theme={theme} kind="quiet" label={TC.thisWeek} onPress={onThisWeek} testID="a-recap-week" />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: v3.space.s12 },
  content: { flexGrow: 1, justifyContent: 'space-evenly', gap: v3.space.s12, paddingTop: v3.space.s8 },
  heading: { gap: v3.space.s4 },
  title: { fontSize: v3.typeSize.pt37, lineHeight: v3.leading.pt43, letterSpacing: v3.tracking.tight130 },
  small: { fontSize: v3.typeSize.pt31, lineHeight: v3.leading.pt38, letterSpacing: v3.tracking.tight100 },
  line: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s14, rowGap: v3.space.s4 },
  center: { textAlign: 'center' },
  middle: { justifyContent: 'center' },
  summary: { gap: v3.space.s10 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space.s10 },
  column: { flexDirection: 'column', flexWrap: 'nowrap' },
  rule: { borderTopWidth: v3.stroke.line, borderBottomWidth: v3.stroke.line, paddingVertical: v3.space.s10 },
  stat: { flexGrow: 1, flexBasis: 65, alignItems: 'flex-start' },
  centerStat: { alignItems: 'center' },
  wide: { flexBasis: 114 },
  stacked: { flexBasis: 'auto', flexGrow: 0, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: v3.space.s10 },
  number: { fontSize: v3.typeSize.pt34, lineHeight: v3.leading.pt40, letterSpacing: v3.tracking.tight100, fontVariant: ['tabular-nums'] },
  label: { fontSize: v3.typeSize.pt15 },
  footer: { paddingTop: L.footer.paddingTop, paddingBottom: L.footer.paddingBottom },
  dock: { gap: L.footer.gap },
});
