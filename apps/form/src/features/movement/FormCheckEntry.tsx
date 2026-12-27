// The Check form action for one Workout movement, plus a compact badge for each set that already has a saved
// form check. Tapping a badge opens the saved review; a new check is bound to the session, movement and set.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { WorkoutSession } from '../../api/domain';
import { matchesAssessment, type MovementAssessmentRecord } from '../../api/movementAssessments';
import { newerItemsCopy } from '../shared/copy';
import { L, t } from '../shared/tokens';
import { Notice, PlainAction, Txt } from '../shared/ui';
import { MC } from './copy';
import { MovementCaptureFlow, SavedAssessmentModal } from './MovementCaptureFlow';
import type { FormCheckTarget, MovementPorts } from './ports';
import { badgeText } from './review';
import type { SessionAssessments } from './useSessionAssessments';

/** A check can belong to the workout without a movement or confirmed set to put it under. */
export function SessionCheckNotice({ session, assessments }: { session: WorkoutSession; assessments: SessionAssessments }) {
  if (assessments.status === 'conflict') {
    return <Notice kind="warning" text={MC.checkConflict} announce action={{ label: MC.tryAgain, onPress: assessments.reload }} />;
  }
  const count = assessments.newer.filter(check => check.exerciseOccurrenceId !== undefined
    ? !session.occurrences.some(item => item.id === check.exerciseOccurrenceId)
    : !session.sets.some(set => set.status === 'confirmed' && set.id === check.setId)).length;
  if (!count) return null;
  return <Txt role="caption" tone="secondary">{count === 1
    ? 'Update the app to see this form check.' : 'Update the app to see newer form checks.'}</Txt>;
}

export function FormCheckEntry({ ports, target, assessments, sets, testID = 'form-check', allowCheck = true }: {
  ports: MovementPorts;
  target: FormCheckTarget;
  assessments: SessionAssessments;
  /** Sets of this movement, in order; each with a saved check gets a badge. */
  sets: readonly { id: string; setNumber: number }[];
  testID?: string;
  allowCheck?: boolean;
}) {
  const [checking, setChecking] = useState(false);
  const [open, setOpen] = useState<MovementAssessmentRecord | null>(null);
  const badges: { label: string; record: MovementAssessmentRecord }[] = [];
  const shown = new Set<string>();
  for (const set of sets) {
    const record = assessments.bySet.get(set.id);
    if (record) { badges.push({ label: `Set ${set.setNumber} · ${badgeText()}`, record }); shown.add(record.id); }
  }
  const occurrence = target.exerciseOccurrenceId ? assessments.byOccurrence.get(target.exerciseOccurrenceId) : undefined;
  if (occurrence && !shown.has(occurrence.id)) badges.push({ label: badgeText(), record: occurrence });

  const newer = assessments.newer.filter(check => check.exerciseOccurrenceId !== undefined
    ? check.exerciseOccurrenceId === target.exerciseOccurrenceId : sets.some(set => set.id === check.setId)).length;

  // A finished workout lists several movements, each with these buttons.
  const spoken = (text: string) => (target.exerciseLabel ? `${text}, ${target.exerciseLabel}` : text);

  return (
    <View style={s.root} testID={testID}>
      {allowCheck ? (
        <PlainAction label={MC.entry} accessibilityLabel={spoken(MC.entry)} captureId={`${testID}-start`} lead="circle-check" chevron="chevron-right" onPress={() => setChecking(true)} />
      ) : null}
      {badges.map(badge => (
        <Pressable key={badge.record.id} testID={`${testID}-badge-${badge.record.id}`} accessibilityRole="button"
          accessibilityLabel={`${spoken(MC.title)}: ${badge.label}`} onPress={() => setOpen(badge.record)}
          style={({ pressed }) => [s.badge, pressed && s.pressed]}>
          <Txt role="caption" tone="ink">{badge.label}</Txt>
        </Pressable>
      ))}
      {newer ? <Txt role="caption" tone="secondary" testID={`${testID}-newer`}>{newerItemsCopy(newer)}</Txt> : null}
      {assessments.status === 'error' ? (
        <Notice kind="info" text={MC.sessionAssessmentsFailed} captureId={`${testID}-error`} action={{ label: MC.tryAgain, onPress: assessments.reload }} />
      ) : null}
      <MovementCaptureFlow visible={checking} target={target} ports={ports} onClose={() => setChecking(false)}
        onSaved={assessments.added} onDeleted={assessments.removed} />
      <SavedAssessmentModal record={open && ports.assessments && matchesAssessment(ports.assessments.identities.snapshot(), open)
        && assessments.items.some(item => item.id === open.id) ? open : null}
        exerciseLabel={open && open.exerciseKind === target.exerciseKind && open.workoutSessionId === target.workoutSessionId
          && (!open.exerciseOccurrenceId || open.exerciseOccurrenceId === target.exerciseOccurrenceId) ? target.exerciseLabel : undefined}
        ports={ports} onClose={() => setOpen(null)} onDeleted={assessments.removed} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { gap: t.space.s8 },
  badge: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: t.space.s8, minHeight: L.frame.minimumTarget,
    paddingHorizontal: t.space.s12, borderRadius: t.radius.chip, backgroundColor: t.color.selection,
  },
  pressed: { backgroundColor: t.color.selection },
});
