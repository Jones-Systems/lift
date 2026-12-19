// The Building rows: one per commit stage, moving only on real `CommitEvent`s. A running row shows a sweeping
// bar (a static bar and "In progress" under Reduce Motion); a done row draws its check; a failed or unknown row
// shakes once with a warning wash and offers its retry. The progress bar is done rows over visible rows.
//
// The rows are laid down in reading order when Building first appears: each rises 8 pt on `smooth` one row
// stagger (30 ms) after the one above, so the list reads as the work it describes. Only the first mount plays;
// a status change, a retry or a skipped row leaving never replays it. Reduce Motion: one short fade together.
import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, {
  Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { CheckMark } from '../../../variants/a/art';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline } from '../../../variants/a/theme';
import type { ApiError } from '../../../api/transport';
import { errorCopy } from '../../shared/copy';
import { Icon } from '../../shared/icons';
import { motionDuration, motionScale, springConfig, staggerDelay } from '../../shared/motion';
import { Highlight, Shake } from '../../shared/motionFeedback';
import { useReduceMotion } from '../../shared/motionProvider';
import { Entrance, PressFeedback, ProgressBar } from '../../shared/motionPrimitives';
import { PlainAction } from '../../shared/ui';
import { L, t } from '../../shared/tokens';
import { surfaceStyle } from '../../shared/light';
import type { CommitStage, CommitStatus } from '../commit';
import { COPY } from './copy';
import { BUILD_SWEEP_MS } from './motionLocal';
import { useAppActive } from './useAppActive';

export type BuildRow = { stage: CommitStage; status: 'pending' | CommitStatus; error?: ApiError; retry?: () => void };

const ORDER: readonly CommitStage[] = ['answers', 'complete', 'plan', 'schedule'];

/** Rows to show: a skipped plan or schedule makes no claim, so it is left out; a skipped answers or complete is done. */
export function visibleRows(rows: readonly BuildRow[]): BuildRow[] {
  return ORDER.map(stage => rows.find(row => row.stage === stage)).filter((row): row is BuildRow =>
    !!row && !((row.stage === 'plan' || row.stage === 'schedule') && row.status === 'skipped'));
}

export function BuildingRows({ rows, onEditAnswers }: { rows: readonly BuildRow[]; onEditAnswers?: () => void }) {
  const reduce = useReduceMotion();
  const shown = visibleRows(rows);
  const done = shown.filter(row => row.status === 'done' || row.status === 'skipped').length;
  return (
    <View style={s.stack}>
      <Entrance from="fade" testID="a-build-progress-entrance">
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ProgressBar progress={shown.length ? done / shown.length : 0} testID="a-build-progress" />
        </View>
      </Entrance>
      {shown.map(row => (
        <Entrance key={row.stage} from="up" delay={staggerDelay(ORDER.indexOf(row.stage) + 1, reduce, motionDuration.staggerRow)}>
          <Row row={row} onEditAnswers={onEditAnswers} />
        </Entrance>
      ))}
    </View>
  );
}

function detailFor(row: BuildRow, reduce: boolean): string | null {
  if (row.status === 'skipped' && (row.stage === 'answers' || row.stage === 'complete')) return COPY.building.skipped[row.stage];
  if (row.status === 'failed') return errorCopy(row.error);
  if (row.status === 'unknown') return COPY.building.unknown;
  if (row.status === 'running' && reduce) return COPY.building.inProgress;
  return null;
}

function Row({ row, onEditAnswers }: { row: BuildRow; onEditAnswers?: () => void }) {
  const reduce = useReduceMotion();
  const outline = useEssentialOutline();
  const label = COPY.building.rows[row.stage];
  const detail = detailFor(row, reduce);
  const problem = row.status === 'failed' || row.status === 'unknown';
  const spoken = COPY.building.status(label, row.status, row.status === 'failed' ? errorCopy(row.error) : row.status === 'unknown' ? COPY.building.unknown : undefined);
  return (
    <Shake trigger={problem ? row.status : null}>
      <Highlight trigger={problem ? row.status : null} tone={row.status === 'failed' ? 'error' : 'warning'} style={s.wash}>
        <View testID={`a-build-row-${row.stage}`} style={[s.row, outline]}>
          <View accessible accessibilityLabel={spoken} style={s.rowMain}>
            <View style={s.icon}><StatusIcon status={row.status} /></View>
            <View style={s.text}>
              <Txt role="bodyStrong">{label}</Txt>
              {detail ? <Txt role="meta" tone={problem ? 'error' : 'secondary'}>{detail}</Txt> : null}
            </View>
          </View>
          {row.status === 'running' ? <Sweep /> : null}
          {row.status === 'failed' || row.status === 'unknown' ? (
            <View style={s.actions}>
              {row.retry ? (
                <PressFeedback kind="button" testID={row.status === 'failed' ? 'a-build-retry' : 'a-build-check'} onPress={row.retry}
                  accessibilityLabel={row.status === 'failed' ? COPY.building.retry : COPY.building.check} style={s.retry}>
                  <Txt role="button" tone="onAction">{row.status === 'failed' ? COPY.building.retry : COPY.building.check}</Txt>
                </PressFeedback>
              ) : null}
              {row.status === 'failed' && (row.stage === 'answers' || row.stage === 'complete') && onEditAnswers ? (
                <PlainAction label={COPY.building.edit} captureId="a-build-edit" chevron={null} onPress={onEditAnswers} />
              ) : null}
            </View>
          ) : null}
        </View>
      </Highlight>
    </Shake>
  );
}

function StatusIcon({ status }: { status: BuildRow['status'] }) {
  const reduce = useReduceMotion();
  const scale = useSharedValue(1);
  const done = status === 'done' || status === 'skipped';
  useEffect(() => {
    if (!done || reduce) return;
    scale.value = withSequence(withTiming(motionScale.pop, { duration: 0 }), withSpring(1, springConfig('snappy', reduce)));
  }, [done, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  if (done) return <Reanimated.View style={style}><CheckMark size={L.icon.inline + 4} color={t.color.success} draw reduceMotion={reduce} /></Reanimated.View>;
  if (status === 'failed') return <Icon name="circle-alert" size={L.icon.notice} color={t.color.error} />;
  if (status === 'unknown') return <Icon name="triangle-alert" size={L.icon.notice} color={t.color.warning} />;
  return <View style={status === 'running' ? s.dotRunning : s.dotPending} />;
}

/** A 2 pt bar sweeping along the row's bottom edge; static under Reduce Motion and while the app is in the background. */
function Sweep() {
  const reduce = useReduceMotion();
  const active = useAppActive();
  const [width, setWidth] = useState(0);
  const phase = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(phase);
    phase.value = 0;
    if (reduce || !active) return undefined;
    phase.value = withRepeat(withTiming(1, { duration: BUILD_SWEEP_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [reduce, active]);
  const segment = width * 0.35;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -segment + phase.value * (width + segment) }] }));
  return (
    <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)} style={s.sweep}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {reduce ? <View style={[s.sweepBar, { width: '100%' }]} /> : <Reanimated.View style={[s.sweepBar, { width: segment }, style]} />}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s12 },
  wash: { borderRadius: t.radius.field },
  row: { minHeight: L.onboardingV3.rowMinHeight, justifyContent: 'center', gap: t.space.s8, padding: t.space.s16, borderRadius: t.radius.field, backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.line, ...surfaceStyle('card'), overflow: 'hidden' },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  icon: { width: L.icon.standard, height: L.icon.standard, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: t.space.s2 },
  dotPending: { width: t.space.s12, height: t.space.s12, borderRadius: t.radius.capsule, borderWidth: t.stroke.selection, borderColor: t.color.controlBorder },
  dotRunning: { width: t.space.s12, height: t.space.s12, borderRadius: t.radius.capsule, backgroundColor: t.color.action },
  actions: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, flexWrap: 'wrap' },
  retry: { minHeight: t.layout.frame.minimumTarget, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.capsule, backgroundColor: t.color.action, paddingHorizontal: t.space.s20 },
  sweep: { position: 'absolute', left: 0, right: 0, bottom: 0, height: t.stroke.focus, backgroundColor: t.color.line, overflow: 'hidden' },
  sweepBar: { height: t.stroke.focus, backgroundColor: t.color.action },
});
