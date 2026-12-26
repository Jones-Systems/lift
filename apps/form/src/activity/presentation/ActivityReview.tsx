import { View } from 'react-native';
import { Notice, Subtitle, Txt } from '../../features/shared/ui';
import { t } from '../../features/shared/tokens';
import { unsupportedText } from '../screens/model';
import { resolveIssue, reviewProblems } from './draftEditing';
import { ActivityAction, ActivityValues } from './ActivityScreens';
import type { ActivityActions, ActivitySnapshot } from './presentation';

function problemText({ fieldPath, code }: { fieldPath: string; code: string }): string {
  if (fieldPath === 'date' || fieldPath.startsWith('date.')) return code === 'date_context_unavailable' ? 'Choose the day you did this.' : 'Check the day. It can’t be in the future.';
  const [, index, field, setIndex] = /^items\.(\d+)(?:\.([A-Za-z]+))?(?:\.(\d+))?/.exec(fieldPath) ?? [];
  if (index === undefined) return fieldPath === 'items' ? 'Add at least one exercise.' : 'Something still needs your attention. Go back and check your answers.';
  const place = `Exercise ${Number(index) + 1}${field === 'sets' && setIndex !== undefined ? `, set ${Number(setIndex) + 1}` : ''}`;
  if (code === 'run_duration_or_load_required') return `${place}: enter how long the run took.`;
  if (code === 'set_count_conflict') return `${place}: the number of sets doesn’t match the sets you listed.`;
  if (field === 'exercise') return `${place}: choose an exercise.`;
  if (field === 'load' || fieldPath.endsWith('.load')) return `${place}: choose a weight, no added weight, or I don’t remember.`;
  return `${place}: check the numbers you entered.`;
}
export function ActivityReview({ snapshot, actions }: { snapshot: ActivitySnapshot; actions: ActivityActions }) {
  const result = snapshot.consumer!.draft.result;
  if (!result) return <Notice kind="warning" text="This draft is no longer available. Go back and start again." />;
  const problems = reviewProblems(result);
  const issues = result.issues.filter(issue => !issue.resolution);
  // Unanswered questions below already explain themselves; validation repeats them until they are answered.
  const problemTexts = issues.some(issue => issue.blocking) ? [] : [...new Set(problems.map(problemText))];
  return <>
    <ActivityValues value={result.candidate} />
    {result.reviewedText ? <><Subtitle text="What you said" /><Txt role="body">{result.reviewedText}</Txt></> : null}
    {result.unsupportedFragments.map((fragment, index) => <Notice key={index} kind="warning" text={unsupportedText(fragment)} />)}
    {issues.map(issue => {
      const about = issues.length > 1 ? issue.message : undefined;
      const discardable = ['unsupportedPhrase', 'unsupportedLocale', 'negatedActivity', 'futureIntent', 'correctionAmbiguous'].includes(issue.code);
      const acknowledged = issue.code === 'metricConflict' ? 'approximateMetrics' as const : issue.code === 'possibleDuplicate' ? 'possibleDuplicate' as const : null;
      return <View key={issue.id} style={{ gap: t.space.s8 }}>
        <Notice kind={issue.blocking ? 'warning' : 'info'} text={issue.message} />
        {discardable ? <ActivityAction secondary label="Leave this out" about={about} onPress={() => { void actions.edit(current => resolveIssue(current, issue.id, { kind: 'discardedFragment' })); }} />
          : <ActivityAction secondary label="I’ve fixed this" about={about} onPress={() => { void actions.edit(current => resolveIssue(current, issue.id, { kind: 'edited' })); }} />}
        {acknowledged ? <ActivityAction secondary label={acknowledged === 'approximateMetrics' ? 'These numbers are close enough' : 'This is a separate activity'} about={about}
          onPress={() => { void actions.edit(current => resolveIssue(current, issue.id, { kind: 'acknowledged', code: acknowledged })); }} /> : null}
      </View>;
    })}
    {problemTexts.map(text => <Notice key={text} kind="warning" text={text} />)}
    <ActivityAction label="Save activity" id="activity-save" reason={problems.length ? 'Go back and fix this before saving.' : null}
      onPress={() => { void actions.save(); }} />
    <Txt role="meta" tone="secondary">Saving confirms you did this activity.</Txt>
  </>;
}
