import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import type { ContextConfirmationSlotContext, SettingsEditTarget } from '../../../features/contract';
import { areasList, EQUIPMENT, EXPERIENCE, GOALS, parseInjury } from '../../../features/onboarding/model';
import { movementWord } from '../../../features/shared/copy';
import type { ContextConfirmationResult, ContextReview } from '../../../integration/contextConfirmation';
import type { Direction } from '../../port';
import { intake } from './controls';
import { sheets } from './tokens';

export function reviewFor(variant: Direction) {
  return (ctx: ContextConfirmationSlotContext) => <PlanReview key={ctx.sessionGeneration} variant={variant} ctx={ctx} />;
}

function Summary({ variant, review, edit }: {
  variant: Direction; review: ContextReview; edit?: (target: SettingsEditTarget) => void;
}) {
  const s = sheets[variant];
  const { PlainAction } = intake[variant];
  const { profile, preferences } = review;
  const labels = (keys: readonly string[], choices: readonly { key: string; label: string }[]) =>
    keys.map(key => choices.find(choice => choice.key === key)?.label ?? key).join(', ');
  const injury = parseInjury(profile.injuryHistory);
  const limits = [areasList(injury.areas), injury.note,
    injury.worsening === 'yes' ? 'New, severe or worsening' : injury.worsening === 'unsure' ? 'Unsure about changes' : '']
    .filter(Boolean).join(' · ');
  const summaries: [SettingsEditTarget, string, string][] = [
    ['schedule', 'Time', `${preferences.trainingDaysPerWeek} ${preferences.trainingDaysPerWeek === 1 ? 'day' : 'days'} a week · ${preferences.sessionMinutes} minutes each`],
    ['equipment', 'Equipment', labels(preferences.equipment, EQUIPMENT.map(e => e.key === 'bodyweight' ? { ...e, label: 'Bodyweight' } : e))],
    ['goals', 'Goals', labels(profile.goals, GOALS.map(goal => ({ key: goal.key, label: goal.title })))],
    ['experience', 'Experience', [EXPERIENCE.find(item => item.value === profile.trainingBackground)?.title, profile.trainingContext].filter(Boolean).join(' · ')],
    ['workAround', 'Things to work around', limits],
  ];
  return (
    <View style={s.block}>
      {summaries.map(([target, label, value]) => (
        <View key={target} style={s.note}>
          <Text style={s.meta}>{label}</Text>
          <Text style={s.label}>{value || 'Not specified'}</Text>
          {edit && <PlainAction label={`Edit ${label.toLowerCase()}`} onPress={() => edit(target)} />}
        </View>
      ))}
      {injury.worsening === 'yes' || injury.worsening === 'unsure' ?
        <Text style={[s.label, s.error]}>Keep skipping movements that load the affected area until a clinician checks it.</Text> : null}
    </View>
  );
}

function PlanReview({ variant, ctx }: { variant: Direction; ctx: ContextConfirmationSlotContext }) {
  const { Screen, Nav, Gutter, Title, Subtitle, PrimaryAction, PlainAction } = intake[variant];
  const s = sheets[variant];
  const { confirmation, isCurrentSession } = ctx;
  const [result, setResult] = useState<ContextConfirmationResult>();
  const [busy, setBusy] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const initial = useRef<Promise<ContextConfirmationResult> | null>(null);
  useEffect(() => {
    mounted.current = true;
    let attached = true;
    if (isCurrentSession()) {
      initial.current ??= confirmation.capture();
      void initial.current.then(value => {
        if (attached && isCurrentSession()) setResult(previous => previous ?? value);
      });
    }
    return () => { attached = false; mounted.current = false; };
  }, [confirmation, isCurrentSession]);

  const active = () => mounted.current && isCurrentSession();
  const run = async (action: () => Promise<ContextConfirmationResult>) => {
    if (!active() || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const next = await action();
      if (active()) setResult(next);
    } finally {
      inFlight.current = false;
      if (active()) setBusy(false);
    }
  };
  const close = () => {
    if (!active() || inFlight.current) return;
    const state = confirmation.snapshot();
    if (state.status === 'pending' || state.effect === 'unknown' || state.effect === 'pending') return;
    ctx.close();
  };
  const { review, receipt } = result ?? {};
  const edit = (target: SettingsEditTarget) => {
    if (!active() || inFlight.current || !review || !confirmation.snapshot().canEdit) return;
    const snapshot = review.edit(target);
    if (active()) setResult({ snapshot });
  };
  const snapshot = confirmation.snapshot();
  const waiting = !result || snapshot.status === 'loading' || snapshot.status === 'pending';
  const unknown = snapshot.effect === 'unknown';
  const saved = snapshot.status === 'saved' && snapshot.effect === 'confirmed' && result?.snapshot.status === 'saved';
  const plan = saved ? receipt?.plan : undefined;
  const destination = saved && result ? ctx.savedFirstPlanDestination(result) : null;
  const open = async () => {
    if (!active() || !destination || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setOpenFailed(false);
    try {
      const outcome = await destination.openSavedPlan();
      if (active() && outcome.status !== 'opened') setOpenFailed(true);
    } finally {
      inFlight.current = false;
      if (active()) setBusy(false);
    }
  };

  const ready = !waiting && !!review && snapshot.status === 'ready';
  const title = plan ? 'Your plan is saved.' : unknown ? 'Let’s check that save.' : 'Your first plan';
  const unavailableMessage = result?.firstPlanUnavailable
    ? 'Plan creation is unavailable right now. No plan was saved. To build your own, go to Today and open the Plan tab. Choose Manage plans, then Create a plan.'
    : 'Plan creation is unavailable right now. You can return to Today and try later.';
  return (
    <Screen testID="intake-plan-review" nav={<Nav />}>
      <Gutter style={s.block}>
        <Title text={title} testID={plan ? 'a-ready-title' : 'intake-review-title'} />
        {plan ? (
          <>
            <View style={s.panel} testID="a-ready-plan" accessibilityLiveRegion="polite">
              <Text style={s.subhead}>{plan.name}</Text>
              <Text style={s.body}>{'schema' in plan
                ? `Estimated ${plan.duration.minMinutes}–${plan.duration.maxMinutes} minutes`
                : `${plan.minutes} minutes`}</Text>
              <Text style={s.meta}>{movementWord(plan.items.length)}</Text>
            </View>
            {openFailed && <Text accessibilityLiveRegion="polite" style={s.error}>We couldn’t verify the latest copy. Try opening it again or return to Today.</Text>}
            {destination && <PrimaryAction label="Open saved plan" captureId="intake-open" loading={busy} onPress={() => void open()} />}
          </>
        ) : unknown ? (
          <>
            <Text style={s.body} accessibilityLiveRegion="polite">Form couldn’t confirm whether the plan was saved. Retry the same request to check.</Text>
            <PrimaryAction label="Retry same request" captureId="intake-retry" loading={busy} disabled={!snapshot.canRetry}
              onPress={() => { if (confirmation.snapshot().canRetry) void run(confirmation.retry); }} />
          </>
        ) : waiting ? (
          <Text style={s.body} accessibilityLiveRegion="polite">{snapshot.status === 'pending' ? 'Checking for a matching plan…' : 'Loading your saved answers…'}</Text>
        ) : ready && review ? (
          <>
            <Subtitle text="Check your saved answers. Form will look for a plan that fits. A match isn’t always available." />
            <Summary variant={variant} review={review} edit={snapshot.canEdit ? edit : undefined} />
            {!snapshot.canEdit && <Text style={s.meta}>To change these answers, choose Maybe later and open Settings.</Text>}
            <PrimaryAction captureId="intake-create" label="Create my first plan" loading={busy}
              onPress={() => { if (confirmation.snapshot().status === 'ready') void run(review.confirm); }} />
          </>
        ) : (
          <>
            <Text style={s.body} accessibilityLiveRegion="polite">{snapshot.status === 'unavailable'
              ? unavailableMessage
              : 'Form couldn’t confirm a matching plan. Check your saved answers or continue to Today.'}</Text>
            <PlainAction label="Review saved answers" onPress={() => void run(confirmation.capture)} disabled={busy} />
          </>
        )}
        {!unknown && snapshot.status !== 'pending' && <PlainAction label={ready ? 'Maybe later' : 'Go to Today'}
          captureId="a-go-today" onPress={close} disabled={busy} />}
      </Gutter>
    </Screen>
  );
}
