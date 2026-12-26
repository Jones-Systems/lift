import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { AdaptiveDecision, AdaptiveOption, AdaptiveRequest } from '../../../../../services/api/src/planning/adaptive/contracts';
import type { Account, AppMode, Exercise, Plan, Preferences, Profile, StoredPlan } from '../../api/domain';
import { ApiError, type AuthAttemptGuard } from '../../api/transport';
import { Gutter, Nav, Notice, OutlineAction, PlainAction, PrimaryAction, Screen, Section, Stack, Subtitle, Title, Txt } from '../shared/ui';
import { plural, repsRange } from '../training/model';
import { targetLoad } from '../shared/copy';
import { CheckIn, Summary, WarningChoices } from './CheckIn';
import { ChangeConfirmation, ReviewChanges } from './PlanChange';
import { readReply, type ChangeCommand, type Choice, type Offer, type Reply, type Selection } from './replies';
import { mergeHolds, safeCheckIn, stopGuidance, type SafetyHold, type Warning } from './safety';
import { answers, confirm, efforts, validId } from './updates';
import { usePlanChange } from './usePlanChange';

export type AdaptiveCoachProps = Readonly<{
  account: Pick<Account, 'accountId'> & {
    profile: Pick<Profile, 'revision' | 'goals'>;
    preferences: Pick<Preferences, 'revision' | 'equipment' | 'loadUnit'>;
  };
  appMode: AppMode;
  plan: StoredPlan | null;
  exercises: readonly (Pick<Exercise, 'id' | 'name'> & Partial<Pick<Exercise, 'loadLabel'>>)[];
  workoutState: 'checking' | 'unavailable' | 'active' | 'idle';
  sessionGeneration: string;
  isCurrentSession(): boolean;
  onUnauthenticated(): void;
  visible?: boolean;
  changesEnabled?: boolean;
  onPlanChanged?: () => void;
  api: {
    captureAuthContext(): AuthAttemptGuard;
    request(...args:
      | ['/v1/adaptive/propose', 'POST', AdaptiveRequest]
      | ['/v1/adaptive/decide', 'POST', { request: AdaptiveRequest; decision: AdaptiveDecision }]
      | ChangeCommand): Promise<unknown>;
  };
}>;

const nav = <Nav leading={<Txt role="bodyStrong">Coach</Txt>} />;
const holdDetails = new Map([
  ['confirmed_capture_required', 'Form needs confirmation of your training context.'],
  ['capture_not_current', 'Form couldn’t verify your last training context confirmation.'],
  ['adaptive_preflight_required', 'A current assessment is unavailable.'],
  ['adaptive_feedback_unavailable', 'Form couldn’t check your previous feedback.'],
  ['plan_not_current_or_busy', 'Check the current plan and workout status in Workout.'],
  ['proposal_changed', 'The options changed. Review your answers to check again.'],
]);

/** No check-in answer supplies these, so the questions would lead nowhere. */
const cannotFinish = ['confirmed_capture_required', 'capture_not_current'];

function Unavailable({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <Screen testID="screen-coach" nav={nav}>
      <Gutter><Title text="Session check-in" /></Gutter>
      <Section><Notice kind="info" text={text} /></Section>
      {children}
    </Screen>
  );
}

export function AdaptiveCoach(props: AdaptiveCoachProps) {
  const { account, sessionGeneration } = props;
  const identity = JSON.stringify([account.accountId, sessionGeneration]);
  const active = useRef<{ identity: string; api: AdaptiveCoachProps['api'] } | null>(null);
  active.current = account.accountId && sessionGeneration && props.isCurrentSession() === true
    ? { identity, api: props.api } : null;
  if (!active.current) return null;
  return <CoachSession key={identity} {...props}
    isCurrentSession={() => active.current?.identity === identity && active.current.api === props.api && props.isCurrentSession()} />;
}

type Interrupt = Extract<Reply, { status: 'interrupt' }>;

// The check-in is disposable. Stops and submitted commands belong to the signed-in session.
function CoachSession(props: AdaptiveCoachProps) {
  const { account, plan, workoutState, api, isCurrentSession } = props;
  const [session] = useState(() => ({ api, auth: api.captureAuthContext(), isCurrentSession }));
  const [reports, setReports] = useState<ReadonlySet<Warning>>(() => new Set());
  const [hold, setHold] = useState<SafetyHold | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const current = () => session.api === api && session.auth.isCurrent() === true &&
    session.isCurrentSession() === true && isCurrentSession() === true;
  const interrupt = (reply: SafetyHold) => setHold(previous => mergeHolds(previous, reply));
  const changes = usePlanChange(props, current, interrupt);
  if (!current() || props.visible === false) return null;
  const report = (value: Warning) => {
    if (!current()) return;
    changes.stop();
    setReports(previous => new Set(previous).add(value));
  };
  const stop = stopGuidance(reports, hold);
  if (stop) {
    const route = stop.status === 'clarify' ? stop.status : stop.route;
    return (
      <Screen key={`${route}:${reports.size}`} testID="screen-coach" nav={nav}>
        <Section tight={stop.status === 'local'}>
          <Notice kind="error" announce pageTitle text={stop.message} />
          {stop.status === 'local'
            ? <Txt role="bodyStrong">Don’t wait for Form. You don’t need to finish this check-in.</Txt>
            : stop.question && <Txt>{stop.question}</Txt>}
          {stop.status === 'interrupt' && stop.references.map(link =>
            <Txt key={link} role="meta" tone="secondary" selectable>{link}</Txt>)}
        </Section>
        {reports.size > 0 && route !== 'emergency' && <WarningChoices reports={reports} onWarning={report} />}
      </Screen>
    );
  }
  if (changes.confirmation) {
    return <ChangeConfirmation {...changes.confirmation} onWarning={report} />;
  }
  if (workoutState === 'active') return <Unavailable text="Session check-in is unavailable during an active workout." />;
  if (workoutState === 'checking') return <Unavailable text="Checking for an active workout…" />;
  if (workoutState !== 'idle') return <Unavailable text="Form couldn’t confirm your workout status. Refresh your training history." />;
  if (!plan || plan.archived !== false) return <Unavailable text="Choose a current plan in Workout to check today’s options." />;
  if ('schema' in plan || !validId(plan.id) || !Number.isSafeInteger(plan.revision) || plan.revision < 1)
    return <Unavailable text="Coach can’t compare options for this plan." />;
  const key = JSON.stringify([plan.id, plan.revision, account.profile.revision, account.preferences.revision, !!changes.apply]);
  return <Episode key={key} {...props} plan={plan} isCurrentSession={current}
    uncertain={uncertain} onUncertain={setUncertain}
    onWarning={report} onInterrupt={reply => { changes.stop(); interrupt(reply); }} onApply={changes.apply} />;
}

type State = { request: AdaptiveRequest } & (
  | { step: 'edit' }
  | { step: 'pending'; deciding: boolean }
  | { step: 'error'; message: string }
  | { step: 'review'; decision: Selection['decision']; offer: Offer; option: AdaptiveOption }
  | { step: 'result'; reply: Exclude<Reply, Interrupt> }
);

function Episode({ plan, account, appMode, exercises, api, isCurrentSession, onUnauthenticated, uncertain, onUncertain,
  onWarning, onInterrupt, onApply }:
  AdaptiveCoachProps & { plan: Plan; onWarning(value: Warning): void; onInterrupt(reply: Interrupt): void;
    uncertain: boolean; onUncertain(value: boolean): void;
    onApply?: (selection: Selection, plan: Plan, option: AdaptiveOption) => void }) {
  const [state, setState] = useState<State>(() => ({
    step: 'edit', request: { planId: plan.id, expectedRevision: plan.revision, turns: [] },
  }));
  const owner = useRef<State | 'stopped' | null>(state);
  useLayoutEffect(() => {
    owner.current = state;
    return () => { owner.current = null; };
  }, [state]);
  const [blocked, setBlocked] = useState(false);
  // Asked with no answers, before the person spends time on questions that can't lead to options.
  useEffect(() => {
    let mounted = true;
    const empty: AdaptiveRequest = { planId: plan.id, expectedRevision: plan.revision, turns: [] };
    void api.request('/v1/adaptive/propose', 'POST', empty).then(value => {
      const reply = readReply(value, plan, empty, account);
      if (mounted && isCurrentSession() && reply.status === 'unavailable')
        setBlocked(reply.codes.some(code => cannotFinish.includes(code)));
    }).catch(() => { /* The check-in itself reports a problem. */ });
    return () => { mounted = false; };
  }, []);
  const names = new Map(exercises.map(item => [item.id, item.name]));
  const loads = new Map(exercises.map(item => [item.id, item.loadLabel]));
  const { request } = state;
  const current = (expected: State) => owner.current === expected && isCurrentSession();
  const report = (value: Warning) => {
    if (!owner.current || !isCurrentSession()) return;
    owner.current = 'stopped';
    onWarning(value);
  };
  const transition = (next: State) => {
    owner.current = next;
    setState(next);
  };
  async function send(input: AdaptiveRequest, choice?: Choice) {
    if (!current(state) || state.step === 'pending' || !safeCheckIn(input)) return;
    const pending: State = { step: 'pending', request: input, deciding: !!choice };
    transition(pending);
    try {
      const value = choice
        ? await api.request('/v1/adaptive/decide', 'POST', { request: input, decision: choice.decision })
        : await api.request('/v1/adaptive/propose', 'POST', input);
      if (!isCurrentSession()) return;
      const reply = readReply(value, plan, input, account, choice);
      // Revalidation can return a safety stop after navigation has retired this proposal.
      if (reply.status === 'interrupt') {
        owner.current = null;
        onInterrupt(reply);
        return;
      }
      if (!current(pending)) return;
      if (onApply && reply.status === 'selected' && choice?.decision.choice === 'select') {
        transition({ step: 'review', request: input, decision: choice.decision, offer: choice.offer, option: reply.option });
        return;
      }
      transition({ step: 'result', request: input, reply });
    } catch (error) {
      if (!current(pending)) return;
      const unauthorized = error instanceof ApiError && error.status === 401;
      transition({ step: 'error', request: input, message: unauthorized ? 'Sign in again to continue.'
        : choice ? 'Form couldn’t confirm your choice. Check the options again before choosing.'
          : 'Form couldn’t verify a response. Review your answers and check again.' });
      if (unauthorized) onUnauthenticated();
    }
  }
  if (state.step === 'edit' && blocked) {
    return (
      <Unavailable text="Coach can’t check in yet. It first needs a confirmation of your training context, and Form can’t take one yet. Your saved plan is unchanged.">
        <WarningChoices onWarning={report} />
      </Unavailable>
    );
  }
  if (state.step === 'edit') {
    return <CheckIn plan={plan} request={request} names={names} goals={account.profile.goals}
      uncertain={uncertain} onUncertain={onUncertain}
      equipment={account.preferences.equipment} onWarning={report} onConfirm={draft => void send(confirm(request, draft))} />;
  }
  if (state.step === 'pending') {
    return (
      <Screen key="pending" testID="screen-coach" nav={nav}>
        <Section tight><Notice kind="info" announce pageTitle text={state.deciding ? 'Checking your choice…' : 'Checking today’s options…'} /></Section>
        <WarningChoices onWarning={report} />
      </Screen>
    );
  }
  if (state.step === 'review' && onApply) {
    return <ReviewChanges plan={plan} option={state.option} limitations={state.offer.limitations}
      unit={account.preferences.loadUnit} names={names} loads={loads} onWarning={report}
      onKeep={() => { if (current(state)) transition({ step: 'result', request, reply: state.offer }); }}
      onApply={() => {
        if (current(state) && safeCheckIn(request)) onApply({ request, decision: state.decision }, plan, state.option);
      }} />;
  }
  const reply = state.step === 'result' ? state.reply : null;
  const offer = reply?.status === 'proposed' ? reply : null;
  const detail = reply?.status === 'unavailable' ? reply.codes.map(code => holdDetails.get(code)).find(Boolean) : undefined;
  return (
    <Screen testID="screen-coach" nav={nav}>
      <Gutter>
        <Title text={offer ? 'Today’s options' : 'Session check-in'} />
        <Subtitle text={`${plan.name} · ${plan.minutes} min planned`} />
      </Gutter>
      <Section>
        {state.step === 'error' && <Notice kind="error" announce text={state.message} />}
        {reply?.status === 'selected' && <Notice kind="info" announce text={`You chose ${reply.option.plan.name}. Your saved plan is unchanged.`} />}
        {reply?.status === 'declined' && <Notice kind="info" announce text="You declined these options. Your saved plan is unchanged." />}
        {reply && 'message' in reply && <Notice kind="warning" announce text={reply.message} />}
        {detail && <Txt>{detail}</Txt>}
        {reply?.status === 'clarify' && <Txt role="bodyStrong">{reply.question}</Txt>}
        {offer && <Txt>{onApply
          ? 'Choose an option to review it. Your saved plan changes only if you tap Apply changes.'
          : 'Choose a suggestion or decline. Neither changes your saved plan.'}</Txt>}
        <Summary heading="Your check-in" draft={answers(request)} names={names} />
        {request.turns.length < 32
          ? <PlainAction label="Correct answers" onPress={() => { if (current(state)) transition({ step: 'edit', request }); }} />
          : <Txt>This check-in has reached its update limit.</Txt>}
      </Section>
      {offer && <Suggestions offer={offer} names={names} loads={loads} appMode={appMode} unit={account.preferences.loadUnit}
        decide={decision => void send(request, { offer, decision })} />}
    </Screen>
  );
}

function Suggestions({ offer, names, loads, appMode, unit, decide }: {
  offer: Offer; names: ReadonlyMap<string, string>; loads: ReadonlyMap<string, string | undefined>; appMode: AppMode; unit: Preferences['loadUnit'];
  decide: (decision: AdaptiveDecision) => void;
}) {
  const { proposalId, recommended, alternatives } = offer;
  const choose = (option: AdaptiveOption) => decide({ choice: 'select', proposalId, optionId: option.id });
  return (
    <>
      <Section tight>
        {offer.limitations.map((text, i) => <Txt key={i} tone="secondary">{text}</Txt>)}
      </Section>
      {[recommended, ...alternatives].map((option, index) => (
        <Section key={option.id}>
          <Txt role="meta" tone="secondary">{index === 0 ? 'Recommended' : `Alternative ${index}`}</Txt>
          <Txt role="sectionTitle" accessibilityRole="header">{option.plan.name}</Txt>
          <Txt role="bodyStrong">{`${option.plan.minutes} min · ${efforts[option.effort]}`}</Txt>
          <Stack gap="s8">
            {option.reasons.map((reason, i) => <Txt key={i}>{reason}</Txt>)}
          </Stack>
          {option.plan.items.map(item => (
            <Stack key={item.id} gap="s4">
              <Txt role="bodyStrong">{names.get(item.exerciseId) ?? item.exerciseId}</Txt>
              {appMode === 'advanced' && <Txt tone="secondary">
                {`${plural(item.setTarget, 'set', 'sets')} · ${repsRange(item.repMin, item.repMax)} · ${targetLoad(item.targetKg, unit, loads.get(item.exerciseId))}`}
              </Txt>}
            </Stack>
          ))}
          {index === 0
            ? <PrimaryAction label="Choose recommendation" onPress={() => choose(option)} />
            : <OutlineAction label={`Choose alternative ${index}`} onPress={() => choose(option)} />}
        </Section>
      ))}
      <Section><OutlineAction label="Decline options" onPress={() => decide({ choice: 'decline', proposalId })} /></Section>
    </>
  );
}
