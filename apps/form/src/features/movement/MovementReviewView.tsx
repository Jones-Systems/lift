// Form Check review: the replay, a rep-by-rep table, the programmatic critique and a capability snapshot, with
// Save to Progress, New check and Delete. Every number and sentence comes from the deterministic pose core or a
// saved derived assessment; speed and centimetres are shown only with a confirmed plate.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AssessmentConflict, matchesAssessment, MOVEMENT_LIMITS, type MovementAssessmentRecord, type MovementAssessmentStore } from '../../api/movementAssessments';
import { useTextScale } from '../../variants/a/theme';
import { useAnnounce } from '../shared/announce';
import { useCommandKey } from '../shared/commands';
import { Icon } from '../shared/icons';
import { L, light, t } from '../shared/tokens';
import { Footnote, Notice, Panel, PlainAction, PrimaryAction, Txt } from '../shared/ui';
import { toServerError } from '../training/model';
import { BarPathOverlaySvg } from './BarPathOverlaySvg';
import { MC } from './copy';
import { useCheckIdentities } from './useSessionAssessments';
import type { MovementReview, ReviewRep, ReviewStatus } from './review';

type SaveState = { status: 'idle' | 'saving' | 'saved' | 'conflict' | 'unknown' | 'failed'; record?: MovementAssessmentRecord };
type DeleteState = 'idle' | 'confirm' | 'deleting' | 'deleted' | 'failed';

const STATUS_STYLE: Record<ReviewStatus, { bg: string; fg: 'success' | 'warning' | 'error' | 'secondary' }> = {
  pass: { bg: t.color.successSurface, fg: 'success' },
  close: { bg: t.color.disabledSurface, fg: 'secondary' },
  warn: { bg: t.color.warningSurface, fg: 'warning' },
  issue: { bg: t.color.errorSurface, fg: 'error' },
  unsized: { bg: t.color.disabledSurface, fg: 'secondary' },
  withheld: { bg: t.color.disabledSurface, fg: 'secondary' },
};

const minus = '−';
const deg = (v: number | null) => (v === null ? '—' : `${Math.round(v)}°`);
const signedDeg = (v: number | null) => (v === null ? '—' : `${Math.round(v) < 0 ? minus : ''}${Math.abs(Math.round(v))}°`);
const secs = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)} s`);

/** The angle that says most about depth for the lift: thigh for squats, knee for hinges, elbow for presses. */
export function angleText(rep: ReviewRep, family: 'squat' | 'hinge' | 'press'): string {
  if (family === 'press') return deg(rep.elbowAngleDeg);
  if (family === 'squat' && rep.thighAngleDeg !== null) return `${signedDeg(rep.thighAngleDeg)} thigh`;
  return rep.kneeAngleDeg === null ? '—' : `${deg(rep.kneeAngleDeg)} knee`;
}
export function driftText(rep: ReviewRep, calibrated: boolean): string {
  if (calibrated && rep.driftCm !== null) return `${rep.driftCm.toFixed(1)} cm${rep.driftPct !== null ? ` · ${Math.round(rep.driftPct)}%` : ''}`;
  return rep.driftPct === null ? '—' : `${Math.round(rep.driftPct)}%`;
}
/** Bar speed only exists with a confirmed plate; otherwise the table says so instead of showing a number. */
export function speedText(rep: ReviewRep, calibrated: boolean): string {
  if (!calibrated) return MC.uncalibrated;
  return rep.velocityMps === null ? '—' : `${rep.velocityMps.toFixed(2)} m/s`;
}

/** Every number shown for a rep, in words. VoiceOver has no word for the dash that stands for a missing one. */
const repText = (rep: ReviewRep, family: 'squat' | 'hinge' | 'press', calibrated: boolean) => [angleText(rep, family), `down ${secs(rep.eccentricS)}`,
  `up ${secs(rep.concentricS)}`, `drift ${driftText(rep, calibrated)}`, `speed ${speedText(rep, calibrated)}`].join(', ').replaceAll('—', MC.notMeasured.toLowerCase());

export function StatusPill({ status, testID }: { status: ReviewStatus; testID?: string }) {
  const spec = STATUS_STYLE[status];
  return (
    <View testID={testID} style={[s.pill, { backgroundColor: spec.bg }]}>
      <Txt role="caption" tone={spec.fg}>{MC.status[status]}</Txt>
    </View>
  );
}

function Badge({ text, tone = 'neutral', testID }: { text: string; tone?: 'neutral' | 'accent' | 'sample'; testID?: string }) {
  const bg = tone === 'accent' ? t.color.successSurface : tone === 'sample' ? t.color.warningSurface : t.color.selection;
  return (
    <View testID={testID} style={[s.badge, { backgroundColor: bg }]}>
      <Txt role="caption" tone={tone === 'accent' ? 'success' : tone === 'sample' ? 'warning' : 'ink'}>{text}</Txt>
    </View>
  );
}

function ScoreTile({ label, value, testID }: { label: string; value: number | null; testID: string }) {
  return (
    <View testID={testID} style={s.tile} accessible accessibilityLabel={`${label}: ${value === null ? MC.notMeasured : `${value} of 100`}`}>
      <Txt role="caption" tone="secondary">{label}</Txt>
      <Txt role="bodyStrong">{value === null ? '—' : String(value)}</Txt>
    </View>
  );
}

export function CapabilityStrip({ scores, testID = 'movement-scores' }: { scores: MovementReview['scores']; testID?: string }) {
  return (
    <View style={s.strip} testID={testID}>
      <ScoreTile label={MC.scores.overall} value={scores.overall} testID={`${testID}-overall`} />
      <ScoreTile label={MC.scores.depth} value={scores.depth} testID={`${testID}-depth`} />
      <ScoreTile label={MC.scores.tempo} value={scores.tempo} testID={`${testID}-tempo`} />
      <ScoreTile label={MC.scores.barPath} value={scores.barPath} testID={`${testID}-barPath`} />
      <ScoreTile label={MC.scores.rom} value={scores.rom} testID={`${testID}-rom`} />
    </View>
  );
}

export function MovementReviewView({ review, store, onSaved, onConflict, onDeleted, onRetake }: {
  review: MovementReview;
  /** Saved assessments for this sign-in; null when saving isn't available. */
  store: MovementAssessmentStore | null;
  onSaved?: (record: MovementAssessmentRecord) => void;
  onConflict?: () => void;
  onDeleted?: (id: string) => void;
  onRetake?: () => void;
}) {
  const family = review.replay?.family ?? (review.exercise === 'bench_press' || review.exercise === 'overhead_press' ? 'press'
    : review.exercise === 'rdl' || review.exercise === 'deadlift' ? 'hinge' : 'squat');
  const { large } = useTextScale();
  const [selectedRep, setSelectedRep] = useState<number | null>(review.reps[0]?.rep ?? null);
  const [save, setSave] = useState<SaveState>({ status: 'idle' });
  const [remove, setRemove] = useState<DeleteState>('idle');
  const saveKey = useCommandKey();
  const deleteKey = useCommandKey();
  const calibrated = review.calibration.calibrated;
  const saved = save.record ?? review.savedRecord;
  const identities = useCheckIdentities(store);
  const conflict = save.status === 'conflict' || (saved && identities && !matchesAssessment(identities, saved));
  useEffect(() => { if (conflict) setRemove('idle'); }, [conflict]);
  useEffect(() => { setSelectedRep(review.reps[0]?.rep ?? null); setSave({ status: 'idle' }); setRemove('idle'); }, [review]);
  // The question replaces the button that was pressed, and the waits only change a button's label.
  useAnnounce(remove === 'confirm' ? MC.deleteConfirm : remove === 'deleting' ? MC.deleting : save.status === 'saving' ? MC.saving : null);

  const doSave = async () => {
    if (!store || !review.saveInput || conflict || save.status === 'saving' || save.status === 'saved') return;
    const key = saveKey.keyFor(review.saveInput);
    setSave({ status: 'saving' });
    setRemove('idle');
    try {
      const record = await store.saveMovementAssessment(review.saveInput, key);
      saveKey.settle();
      setSave({ status: 'saved', record });
      onSaved?.(record);
    } catch (error) {
      if (error instanceof AssessmentConflict) {
        setSave({ status: 'conflict' });
        onConflict?.();
        return;
      }
      // An unknown result keeps the same key, so trying again can't save the set twice.
      setSave({ status: toServerError(error).effectUnknown ? 'unknown' : 'failed' });
    }
  };
  const doDelete = async () => {
    if (!store || !saved || !matchesAssessment(store.identities.snapshot(), saved) || remove === 'deleting') return;
    const key = deleteKey.keyFor({ delete: saved.id });
    setRemove('deleting');
    try {
      await store.deleteMovementAssessment(saved.id, key, saved);
      deleteKey.settle();
      setSave({ status: 'idle' }); // a review deleted straight after saving is no longer saved
      setRemove('deleted');
      onDeleted?.(saved.id);
    } catch {
      setRemove('failed');
    }
  };

  const selected = review.reps.find(r => r.rep === selectedRep) ?? null;
  const totalRepCount = review.savedRecord?.summary.totalRepCount ?? review.reps.length;
  const rows = review.reps.slice(0, MOVEMENT_LIMITS.reps);
  const blocked = review.saveBlocked ?? (!store && !review.savedId ? MC.saveUnavailable : null);

  return (
    <View style={s.root} testID="movement-review">
      <View style={s.head}>
        <Txt role="sectionTitle" accessibilityRole="header" testID="movement-review-title">{review.exerciseLabel}</Txt>
        <View style={s.badges}>
          <Badge text={review.captureMode === 'live' ? MC.liveBadge : MC.postClipBadge} testID="movement-badge-mode" />
          <Badge text={calibrated && review.calibration.plateDiameterMm !== null ? MC.calibrated(review.calibration.plateDiameterMm) : MC.uncalibrated}
            testID="movement-badge-calibration" />
          {review.proportionAdjusted ? <Badge text={MC.bodyScanAdjusted} tone="accent" testID="movement-badge-bodyscan" /> : null}
          {review.sample ? <Badge text={MC.sample} tone="sample" testID="movement-badge-sample" /> : null}
        </View>
        <Txt role="body" testID="movement-review-summary">{review.summary}</Txt>
        {review.sample ? <Txt role="meta" tone="secondary">{MC.sampleNote}</Txt> : null}
      </View>

      {review.status === 'abstained' ? (
        <Notice kind="warning" text={review.summary} captureId="movement-abstained" />
      ) : (
        <>
          {review.replay ? (
            <Panel testID="movement-replay">
              <BarPathOverlaySvg replay={review.replay} selectedRep={selectedRep} onSelectRep={setSelectedRep} />
            </Panel>
          ) : null}
          {selected ? (
            <View style={s.readout} testID="movement-readout" accessible
              accessibilityLabel={`${MC.rep(selected.rep)}: ${repText(selected, family, calibrated)}`}>
              <Txt role="bodyStrong">{MC.rep(selected.rep)}</Txt>
              <View style={s.readoutRow}>
                <Readout label="Angle" value={angleText(selected, family)} />
                <Readout label="Down" value={secs(selected.eccentricS)} />
                <Readout label="Up" value={secs(selected.concentricS)} />
                <Readout label="Drift" value={driftText(selected, calibrated)} testID="movement-readout-drift" />
                <Readout label="Speed" value={speedText(selected, calibrated)} testID="movement-readout-speed" />
              </View>
            </View>
          ) : null}

          <View style={s.block}>
            <Txt role="bodyStrong" accessibilityRole="header">{MC.breakdown}</Txt>
            {totalRepCount > rows.length ? (
              <Txt role="body" tone="secondary">{MC.repWindow(rows.length, totalRepCount)}</Txt>
            ) : null}
            <View style={s.table} testID="movement-table">
              {large ? null : <View style={[s.tr, s.th]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Txt role="caption" tone="secondary" style={s.cRep}>{MC.columns.rep}</Txt>
                <Txt role="caption" tone="secondary" style={s.cWide}>{MC.columns.angle}</Txt>
                <Txt role="caption" tone="secondary" style={s.cWide}>{MC.columns.tempo}</Txt>
                <Txt role="caption" tone="secondary" style={s.cWide}>{MC.columns.drift}</Txt>
                <Txt role="caption" tone="secondary" style={s.cWide}>{MC.columns.speed}</Txt>
                <Txt role="caption" tone="secondary" style={s.cStatus}>{MC.columns.status}</Txt>
              </View>}
              {rows.map(rep => {
                const on = rep.rep === selectedRep, tempo = `${secs(rep.eccentricS)} / ${secs(rep.concentricS)}`;
                return (
                  <Pressable key={rep.rep} testID={`movement-row-${rep.rep}`} accessibilityRole="button" accessibilityState={{ selected: on }}
                    accessibilityLabel={`${MC.rep(rep.rep)}, ${MC.status[rep.status]}, ${repText(rep, family, calibrated)}`}
                    onPress={() => setSelectedRep(rep.rep)} style={({ pressed }) => [s.tr, large && s.trLarge, (on || pressed) && s.trOn]}>
                    {large ? <>
                      <Txt role="bodyStrong">{MC.rep(rep.rep)}</Txt>
                      <StatusPill status={rep.status} testID={`movement-row-${rep.rep}-status`} />
                      <View style={s.readoutRow}>
                        <Readout label={MC.columns.angle} value={angleText(rep, family)} />
                        <Readout label={MC.columns.tempo} value={tempo} />
                        <Readout label={MC.columns.drift} value={driftText(rep, calibrated)} />
                        <Readout label={MC.columns.speed} value={speedText(rep, calibrated)} testID={`movement-row-${rep.rep}-speed`} />
                      </View>
                    </> : <>
                      <Txt role="meta" style={s.cRep}>{String(rep.rep)}</Txt>
                      <Txt role="meta" style={s.cWide}>{angleText(rep, family)}</Txt>
                      <Txt role="meta" style={s.cWide}>{tempo}</Txt>
                      <Txt role="meta" style={s.cWide}>{driftText(rep, calibrated)}</Txt>
                      <Txt role="meta" style={s.cWide} testID={`movement-row-${rep.rep}-speed`}>{speedText(rep, calibrated)}</Txt>
                      <View style={s.cStatus}><StatusPill status={rep.status} testID={`movement-row-${rep.rep}-status`} /></View>
                    </>}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Panel testID="movement-critique" style={s.block}>
            <Txt role="bodyStrong" accessibilityRole="header">{MC.wentWell}</Txt>
            {review.strengths.length ? review.strengths.map(text => (
              <View key={text} style={s.line}>
                <Icon name="circle-check" size={L.icon.inline} color={t.color.success} />
                <Txt role="body" style={s.flex}>{text}</Txt>
              </View>
            )) : <Txt role="meta" tone="secondary">—</Txt>}
            <Txt role="bodyStrong" accessibilityRole="header" style={s.gapTop}>{MC.issues}</Txt>
            {review.issues.length ? review.issues.map((issue, i) => (
              <View key={`${issue.code}-${i}`} style={s.issue} testID={`movement-issue-${issue.code}`}>
                <View style={s.issueHead}>
                  <StatusPill status={issue.severity} />
                  <Txt role="bodyStrong" style={s.flex}>{issue.title}</Txt>
                  {issue.reps.length ? <Txt role="caption" tone="secondary">{`Reps ${issue.reps.join(', ')}`}</Txt> : null}
                </View>
                {issue.seen ? <Txt role="body">{issue.seen}</Txt> : null}
                <Txt role="body" tone="action">{issue.cue}</Txt>
                {issue.note ? <Txt role="meta" tone="secondary">{issue.note}</Txt> : null}
              </View>
            )) : review.notSeen.length ? null : <Txt role="meta" tone="secondary">{MC.noIssues}</Txt>}
            {review.notSeen.map(text => <Txt key={text} role="meta" tone="secondary">{text}</Txt>)}
          </Panel>

          <View style={s.block}>
            <Txt role="bodyStrong" accessibilityRole="header">{MC.capability}</Txt>
            <CapabilityStrip scores={review.scores} />
            {review.scores.overall === null ? <Txt role="meta" tone="secondary" testID="movement-no-overall">{MC.noOverall}</Txt> : null}
          </View>
          {review.notes.map(note => <Footnote key={note} text={note} />)}
          <Footnote text={review.scope} />
        </>
      )}

      <View style={s.actions}>
        {conflict ? <Notice kind="warning" text={MC.checkConflict} announce /> : review.savedId ? null : save.status === 'saved' ? (
          <Notice kind="success" text={MC.saved} captureId="movement-saved" announce />
        ) : blocked ? (
          <Txt role="meta" tone="secondary" testID="movement-save-blocked">{blocked}</Txt>
        ) : (
          <PrimaryAction label={save.status === 'saving' ? MC.saving : MC.save} captureId="movement-save" loading={save.status === 'saving'}
            disabled={save.status === 'saving'} onPress={() => void doSave()} />
        )}
        {save.status === 'unknown' ? <Notice kind="warning" text={MC.saveUnknown} captureId="movement-save-unknown" announce /> : null}
        {save.status === 'failed' ? <Notice kind="error" text={MC.saveFailed} captureId="movement-save-failed" announce /> : null}
        {onRetake ? <PlainAction label={MC.retake} captureId="movement-retake" chevron={null} onPress={onRetake} /> : null}
        {saved && store && !conflict ? (
          remove === 'confirm' || remove === 'deleting' ? (
            <View style={s.confirm} testID="movement-delete-confirm">
              <Txt role="body">{MC.deleteConfirm}</Txt>
              <PrimaryAction label={MC.deleteConfirmAction} captureId="movement-delete-confirm-action" loading={remove === 'deleting'}
                onPress={() => void doDelete()} />
              <PlainAction label={MC.keep} chevron={null} placement="centered" onPress={() => setRemove('idle')} />
            </View>
          ) : (
            <PlainAction label={MC.delete} captureId="movement-delete" tone="ink" chevron={null} onPress={() => setRemove('confirm')} />
          )
        ) : null}
        {remove === 'deleted' ? <Notice kind="success" text={MC.deleted} captureId="movement-deleted" announce /> : null}
        {remove === 'failed' ? <Notice kind="error" text={MC.deleteFailed} captureId="movement-delete-failed" announce /> : null}
      </View>
    </View>
  );
}

function Readout({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={s.readoutItem}>
      <Txt role="caption" tone="secondary">{label}</Txt>
      <Txt role="meta" testID={testID}>{value}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  root: { gap: t.space.s24 },
  head: { gap: t.space.s8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  badge: { borderRadius: t.radius.capsule, paddingHorizontal: t.space.s12, paddingVertical: t.space.s4 },
  pill: { borderRadius: t.radius.capsule, paddingHorizontal: t.space.s8, paddingVertical: t.space.s2, alignSelf: 'flex-start' },
  readout: { gap: t.space.s8, padding: t.space.s16, borderRadius: t.radius.notice, backgroundColor: light.color.surfaceTint },
  readoutRow: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s16 },
  readoutItem: { gap: t.space.s2, minWidth: L.frame.minimumTarget },
  block: { gap: t.space.s12 },
  table: { borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  tr: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.targetTable.rowMinHeight, paddingVertical: t.space.s8,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  trLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  th: { minHeight: L.frame.minimumTarget },
  trOn: { backgroundColor: t.color.selection },
  cRep: { width: L.targetTable.setColumn },
  cWide: { flex: 1, minWidth: 0 },
  cStatus: { width: L.targetTable.setColumn + t.space.s32 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  flex: { flex: 1, minWidth: 0 },
  gapTop: { marginTop: t.space.s8 },
  issue: { gap: t.space.s4, paddingVertical: t.space.s8, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  issueHead: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, flexWrap: 'wrap' },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  tile: {
    flexGrow: 1, minWidth: L.frame.minimumTarget + t.space.s20, gap: t.space.s2, padding: t.space.s12, borderRadius: t.radius.small,
    backgroundColor: t.color.surface, borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  confirm: { gap: t.space.s8 },
  actions: { gap: t.space.s12 },
});
