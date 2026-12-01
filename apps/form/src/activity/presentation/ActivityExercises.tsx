import { View } from 'react-native';
import { AccountRow, ChoiceRow, Choices, Notice, RowGroup, Segmented, Subtitle, TextAnswer, Txt } from '../../features/shared/ui';
import { t } from '../../features/shared/tokens';
import { ActivityAction } from './ActivityScreens';
import {
  EXERCISE_COPY, KIND_OPTIONS, LOAD_OPTIONS, MEASUREMENT_OPTIONS, customUnassessedText, exerciseProblemText, exerciseRow,
  exerciseSummaryRows, noExercisesText, retireExplainText, showsExerciseEmptyState, type ExerciseFieldName, type ExerciseReceipt,
} from './personalExercises';
import type { ActivityActions, ActivitySnapshot } from './presentation';

type Props = { snapshot: ActivitySnapshot; actions: ActivityActions };
const isExerciseRoute = (snapshot: ActivitySnapshot) => ['exercises', 'exercise-edit', 'exercise-review'].includes(snapshot.route);

/** Screen title for the personal-exercise routes, or null for every other route. */
export function exerciseRouteTitle(snapshot: ActivitySnapshot): string | null {
  if (!isExerciseRoute(snapshot)) return null;
  const mode = snapshot.exercises.work?.mode;
  if (snapshot.route === 'exercises') return 'Your exercises';
  if (snapshot.route === 'exercise-edit') return mode === 'edit' ? 'Edit exercise' : 'Add exercise';
  return mode === 'retire' ? 'Review retirement' : 'Review exercise';
}
/** Back label for the personal-exercise routes, or null for every other route. Callers omit Back while any command is pending. */
export function exerciseRouteBack(snapshot: ActivitySnapshot): string | null {
  if (!isExerciseRoute(snapshot)) return null;
  const mode = snapshot.exercises.work?.mode;
  if (snapshot.route === 'exercises') return 'Activity';
  if (snapshot.route === 'exercise-edit') return 'Your exercises';
  return mode === 'edit' ? 'Edit exercise' : mode === 'create' ? 'Add exercise' : 'Your exercises';
}

function ReceiptNotice({ receipt }: { receipt: ExerciseReceipt }) {
  const { exercise, operation } = receipt;
  const text = operation === 'create' ? `Created ${exercise.name}, revision ${exercise.revision}.`
    : operation === 'edit' ? `Saved ${exercise.name}, revision ${exercise.revision}.`
      : `Retired ${exercise.name}, revision ${exercise.revision}. ${retireExplainText}`;
  return <>
    <Notice announce kind="success" text={text} />
    {operation === 'retire' ? null : <Notice kind="info" text={customUnassessedText} />}
  </>;
}

export function ActivityExerciseList({ snapshot, actions }: Props) {
  const list = snapshot.exercises;
  const empty = showsExerciseEmptyState(list);
  return <>
    <Subtitle text={EXERCISE_COPY.intro} />
    {list.receipt ? <ReceiptNotice receipt={list.receipt} /> : null}
    <Segmented testID="activity-exercise-filter" items={[{ value: 'current', label: 'Current' }, { value: 'retired', label: 'Retired' }]}
      selected={list.filter} onSelect={filter => { void actions.setExerciseFilter(filter); }} />
    <ActivityAction label="Add exercise" id="activity-exercise-add" reason={list.status === 'loading' ? 'Wait for your exercises to load.' : null}
      onPress={() => { void actions.beginExerciseCreate(); }} />
    {list.status === 'idle' ? <>
      <Txt role="body">{EXERCISE_COPY.idle}</Txt>
      <ActivityAction secondary label="Load exercises" onPress={() => { void actions.reloadExercises(); }} />
    </> : null}
    {list.status === 'loading' ? <Notice kind="info" text={EXERCISE_COPY.loading} /> : null}
    {list.status === 'unavailable' ? <Notice announce kind="warning" text={list.error ?? EXERCISE_COPY.unavailable}
      action={{ label: 'Try again', onPress: () => { void actions.reloadExercises(); } }} /> : null}
    {list.status === 'ready' && list.error ? <Notice announce kind="warning" text={list.error} /> : null}
    {empty ? <Txt role="body">{list.filter === 'retired' ? EXERCISE_COPY.noRetired : noExercisesText}</Txt> : null}
    {list.rows.length ? <RowGroup heading={list.filter === 'retired' ? 'Retired exercises' : 'Current exercises'}>
      {list.rows.map((exercise, index) => {
        const row = exerciseRow(exercise);
        return <View key={row.id} style={{ gap: t.space.s4 }}>
          <AccountRow label={row.title} detail={row.detail} testID={`activity-exercise-${row.id}`} last={index === list.rows.length - 1 && row.retired}
            onPress={row.retired ? undefined : () => { void actions.beginExerciseEdit(row.id); }} />
          {row.retired ? null : <ActivityAction secondary label={`Retire ${row.title}`} onPress={() => { void actions.beginExerciseRetire(row.id); }} />}
        </View>;
      })}
    </RowGroup> : null}
    {list.filter === 'retired' && list.rows.length ? <Txt role="meta" tone="secondary">{EXERCISE_COPY.retiredReadOnly}</Txt> : null}
    {list.nextCursor ? <ActivityAction secondary label="Next exercises" busy={list.more} onPress={() => { void actions.loadMoreExercises(); }} /> : null}
  </>;
}

function Options<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void;
}) {
  return <View style={{ gap: t.space.s8 }}>
    <Txt role="meta" tone="secondary">{label}</Txt>
    <Choices>{options.map(option => <ChoiceRow key={option.value} title={option.label} selected={value === option.value} onPress={() => onChange(option.value)} />)}</Choices>
  </View>;
}

/** A save finished while another attachment held the screen: its server receipt is kept and shown only on request. */
function PendingReceipt({ snapshot, actions }: Props) {
  return <>
    <ReceiptNotice receipt={snapshot.exercises.receipt!} />
    <ActivityAction label="Show saved exercise" id="activity-exercise-show-receipt" onPress={() => { void actions.showExerciseReceipt(); }} />
  </>;
}

export function ActivityExerciseEditor({ snapshot, actions }: Props) {
  const work = snapshot.exercises.work;
  if (snapshot.exercises.receipt) return <PendingReceipt snapshot={snapshot} actions={actions} />;
  if (!work || work.mode === 'retire') return <Notice kind="warning" text={EXERCISE_COPY.lost} />;
  if (work.reload) return <>
    {snapshot.notice === null ? <Notice announce kind="warning" text={work.reload === 'stale' ? EXERCISE_COPY.stale
      : work.reload === 'rejected' ? EXERCISE_COPY.rejectedEdit : EXERCISE_COPY.lost} /> : null}
    <ActivityAction label="Load latest version" id="activity-exercise-fresh" onPress={() => { void actions.freshExerciseEdit(); }} />
  </>;
  const problem = (field: ExerciseFieldName) => work.problems.find(item => item.field === field);
  const problemText = (field: ExerciseFieldName) => { const found = problem(field); return found ? <Txt role="meta" tone="error">{exerciseProblemText(found)}</Txt> : null; };
  return <>
    <Notice kind="info" text={work.mode === 'create' ? EXERCISE_COPY.nothingSavedCreate : EXERCISE_COPY.nothingSavedEdit} />
    <TextAnswer label="Exercise name" value={work.fields.name} testID="activity-exercise-name" error={!!problem('name')}
      onChangeText={name => { void actions.setExerciseField({ name }); }} />
    {problemText('name')}
    <TextAnswer label="Description (optional)" value={work.fields.description} multiline testID="activity-exercise-description" error={!!problem('description')}
      onChangeText={description => { void actions.setExerciseField({ description }); }} />
    {problemText('description')}
    <TextAnswer label="Movement (optional)" value={work.fields.movement} testID="activity-exercise-movement" error={!!problem('movement')}
      onChangeText={movement => { void actions.setExerciseField({ movement }); }} />
    {problemText('movement')}
    <Options label="Measured by" options={MEASUREMENT_OPTIONS} value={work.fields.measurementType}
      onChange={measurementType => { void actions.setExerciseField({ measurementType }); }} />
    <Txt role="meta" tone="secondary">Type</Txt>
    <Segmented testID="activity-exercise-kind" items={KIND_OPTIONS} selected={work.fields.kind} onSelect={kind => { void actions.setExerciseField({ kind }); }} />
    <Txt role="meta" tone="secondary">Weight</Txt>
    <Segmented testID="activity-exercise-weight" items={LOAD_OPTIONS} selected={work.fields.loadApplicability}
      onSelect={loadApplicability => { void actions.setExerciseField({ loadApplicability }); }} />
    <TextAnswer label="Weight label (optional)" value={work.fields.loadLabel} testID="activity-exercise-weight-label" error={!!problem('loadLabel')}
      onChangeText={loadLabel => { void actions.setExerciseField({ loadLabel }); }} />
    {problemText('loadLabel')}
    <ActivityAction label="Review exercise" id="activity-exercise-review" onPress={() => { void actions.reviewExercise(); }} />
  </>;
}

export function ActivityExerciseReview({ snapshot, actions }: Props) {
  if (snapshot.exercises.receipt) return <PendingReceipt snapshot={snapshot} actions={actions} />;
  const state = snapshot.consumer!, work = snapshot.exercises.work;
  const create = state.personalCreateIntent, change = state.personalChangeIntent;
  const review = create.phase === 'review' ? { operation: 'create' as const, fields: create.fields, revision: null }
    : change.phase === 'review' ? { operation: change.operation, fields: change.fields, revision: change.exercise.revision } : null;
  if (!review || (work && work.mode !== review.operation)) return <Notice kind="warning" text={EXERCISE_COPY.reviewLost} />;
  const retire = review.operation === 'retire';
  const confirm = review.operation === 'create' ? 'Create exercise' : retire ? 'Retire exercise' : 'Save exercise';
  const rows = exerciseSummaryRows(review.fields);
  return <>
    {retire ? <>
      <Txt role="bodyStrong">{`Retire ${review.fields.name}?`}</Txt>
      <Notice kind="warning" text={retireExplainText} />
    </> : <Notice kind="info" text={customUnassessedText} />}
    <RowGroup heading="Exercise details">
      {rows.map((row, index) => <AccountRow key={row.label} label={row.label} detail={row.value} last={index === rows.length - 1} />)}
    </RowGroup>
    {review.revision !== null ? <Txt role="meta" tone="secondary">{`Based on revision ${review.revision}, freshly read before this review.`}</Txt> : null}
    <Txt role="meta" tone="secondary">{review.operation === 'create' ? EXERCISE_COPY.nothingSavedCreate : retire ? EXERCISE_COPY.nothingChangesRetire : EXERCISE_COPY.nothingSavedEdit}</Txt>
    <ActivityAction label={confirm} id="activity-exercise-confirm" onPress={() => { void actions.confirmExercise(); }} />
  </>;
}
