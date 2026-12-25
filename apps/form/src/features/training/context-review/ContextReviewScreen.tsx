// Check the answers a plan is built from, save one plan, then open it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import type { ContextConfirmationResult } from '../../../integration/contextConfirmation';
import type { SavedFirstPlanOpenResult } from '../../../integration/savedFirstPlanDestination';
import { LoadingSkeleton, SessionSummary } from '../../../variants/a/components';
import type { ContextConfirmationSlotContext } from '../../contract';
import { firstPlanGap, NO_PLAN } from '../../onboarding/firstPlanRecovery';
import { useAnnounce } from '../../shared/announce';
import { errorCopy, movementWord } from '../../shared/copy';
import { t } from '../../shared/tokens';
import {
  AccountRow, Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Section, StepFooter, Subtitle, Title,
} from '../../shared/ui';
import { contextReviewRows } from './rows';

const C = {
  title: 'Check your training details',
  subtitle: 'Form builds a new plan from these. Your other plans and past workouts stay as they are.',
  missing: 'Add your goals and equipment in Settings so the plan can fit you.',
  unreadable: 'Form couldn’t read your training details.',
  changed: 'Your details changed on another device. No plan was created. Check them again.',
  unknown: 'We couldn’t confirm your plan was saved. Check your connection, then try again. You won’t get two plans.',
  conflict: 'We couldn’t confirm your plan was saved. Go back to Today and check your plans before you make another.',
  saved: 'Your plan is saved',
  savedDetail: 'Check the sets, reps and weights before you start.',
  openFailed: 'Your plan is saved, but Form couldn’t open it. Check your connection, then try again.',
  openChanged: 'This plan has changed since you saved it. You can find your plans in Settings.',
  openUnsupported: 'Your plan is saved, but this version of Form can’t open it.',
} as const;

function problemCopy({ error, conflict }: ContextConfirmationResult): string {
  if (conflict) return C.conflict;
  const gap = error ? firstPlanGap(error) : null;
  if (gap) return NO_PLAN[gap];
  if (error?.status === 409) return C.changed;
  return error ? errorCopy(error) : C.unreadable;
}

export function ContextReviewScreen({ ctx }: { ctx: ContextConfirmationSlotContext }) {
  const { confirmation } = ctx;
  const [result, setResult] = useState<ContextConfirmationResult | null>(null);
  const [opening, setOpening] = useState(false);
  const [openResult, setOpenResult] = useState<SavedFirstPlanOpenResult | null>(null);
  const alive = useRef(true);
  // The controller changes state as a task starts; the copy keeps the shown answers while that task runs.
  const follow = (task: Promise<ContextConfirmationResult>) => {
    setResult(shown => shown && { ...shown });
    void task.then(next => { if (alive.current) setResult(next); });
  };
  useEffect(() => {
    alive.current = true;
    follow(confirmation.capture());
    return () => { alive.current = false; };
  }, [confirmation]);

  const snapshot = confirmation.snapshot();
  const { status } = snapshot;
  const receipt = status === 'saved' ? result?.receipt : undefined;
  const destination = useMemo(() => receipt && result ? ctx.savedFirstPlanDestination(result) : null, [receipt]);
  useAnnounce(receipt && ctx.isCurrentSession() ? destination ? C.saved : C.openUnsupported : null);
  if (!ctx.isCurrentSession()) return null;

  const saving = status === 'pending', refused = !saving && !!result?.refused;
  const conflict = !saving && !!result?.conflict;
  const unknown = status === 'unknown' && !refused && !conflict || saving && result?.snapshot.status === 'unknown';
  const held = saving || unknown;
  // The shell holds navigation until a started save has an answer, so no Back is offered then.
  const nav = <Nav {...(opening || !confirmation.mayLeave() ? {} : { back: 'Today', onBack: ctx.close })} />;
  const recheck = () => follow(refused ? confirmation.startAnother() : confirmation.capture());

  if (receipt) {
    const { plan } = receipt;
    const open = async () => {
      if (!destination || opening) return;
      setOpening(true); setOpenResult(null);
      const next = await destination.openSavedPlan();
      if (alive.current) { setOpening(false); setOpenResult(next); }
    };
    const reason = openResult?.status === 'unavailable' ? openResult.reason : null;
    const canRetry = reason === 'read_failed' || reason === 'invalid_readback';
    return (
      <Screen testID="screen-context-saved" nav={nav}>
        <Gutter><Title text={C.saved} testID="a-context-title" /><Subtitle text={C.savedDetail} /></Gutter>
        <Section>
          <SessionSummary title={plan.name}
            meta={[...('minutes' in plan ? [`${plan.minutes} minutes`] : []), movementWord(plan.items.length)]} />
          {!destination ? <Notice kind="info" text={C.openUnsupported} captureId="a-context-notice" /> : null}
          {reason ? <Notice kind={canRetry ? 'error' : 'info'} text={canRetry ? C.openFailed : C.openChanged} captureId="a-context-notice" announce /> : null}
          {destination && (!reason || canRetry) ? (
            <PrimaryAction label={reason ? 'Try again' : 'Open plan'} captureId="a-context-open" loading={opening} onPress={() => void open()} />
          ) : null}
          <PlainAction label="Make another plan" captureId="a-context-another" chevron={null} disabled={opening}
            onPress={() => { setOpenResult(null); follow(confirmation.startAnother()); }} />
        </Section>
      </Screen>
    );
  }

  const review = status === 'ready' || held ? result?.review : undefined;
  const loading = !held && (status === 'idle' || status === 'loading' || status === 'cancelled' || !result);
  const incomplete = !!review && (!review.profile.goals.length || !review.preferences.equipment.length);
  const rows = review ? contextReviewRows(review) : [];
  return (
    <Screen testID="screen-context-review" nav={nav} footer={review && !unknown ? (
      <StepFooter label="Make my plan" testID="a-context-confirm" loading={saving}
        onPress={() => { if (status === 'ready') follow(review.confirm()); }} />
    ) : undefined}>
      <Gutter><Title text={C.title} testID="a-context-title" /><Subtitle text={C.subtitle} /></Gutter>
      <Section tight style={s.body}>
        {loading ? <LoadingSkeleton /> : null}
        {unknown ? <>
          <Notice kind="warning" text={C.unknown} captureId="a-context-notice" announce />
          <PrimaryAction label="Try again" captureId="a-context-retry" loading={saving} onPress={() => follow(confirmation.retry())} />
        </> : null}
        {!loading && !held && !review && result ? (
          <Notice kind={!conflict && result.error && (firstPlanGap(result.error) || result.error.status === 409) ? 'info' : 'error'} text={problemCopy(result)}
            captureId="a-context-notice" announce action={conflict ? null : { label: 'Check again', captureId: 'a-context-recheck', onPress: recheck }} />
        ) : null}
        {incomplete && !held ? <Notice kind="info" text={C.missing} captureId="a-context-missing" /> : null}
      </Section>
      {rows.length ? (
        <Section tight>
          {rows.map((row, i) => <AccountRow key={row.id} label={row.label} detail={row.text} testID={`a-context-${row.id}`} last={i === rows.length - 1} />)}
        </Section>
      ) : null}
      {!loading && !held ? (
        <Section tight><PlainAction label="Change these in Settings" captureId="a-context-settings" onPress={ctx.openSettings} /></Section>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({ body: { gap: t.space.s12 } });
