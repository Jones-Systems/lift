import { useLayoutEffect, useRef, useState } from 'react';
import type { AdaptiveOption } from '../../../../../services/api/src/planning/adaptive/contracts';
import { commandKey } from '../../api/client';
import type { Plan } from '../../api/domain';
import { ApiError } from '../../api/transport';
import type { AdaptiveCoachProps } from './AdaptiveCoach';
import {
  readChangeHold, readReceipt, sameMovement, validChangeId, type ChangeCommand, type ChangeReceipt, type Selection,
} from './replies';
import { safeCheckIn, type SafetyHold } from './safety';

type Attempt = {
  plan: Plan;
  option: AdaptiveOption;
  selection: Selection;
  profileRevision: number;
  preferencesRevision: number;
  command: ChangeCommand;
};
type Change = Attempt & (
  | { stage: 'pending' | 'unknown' | 'blocked' | 'unauthorized' }
  | { stage: 'confirmed'; receipt: ChangeReceipt }
);

function available(props: AdaptiveCoachProps) {
  return props.changesEnabled === true && typeof props.onPlanChanged === 'function';
}

function sameContext(props: AdaptiveCoachProps, attempt: Attempt) {
  const { plan, account } = props;
  if (!plan || 'schema' in plan || plan.archived !== false || plan.id !== attempt.plan.id ||
    account.profile.revision !== attempt.profileRevision || account.preferences.revision !== attempt.preferencesRevision) return false;
  // The shell can still have the original plan, or it can have refreshed through this command.
  const delta = plan.revision - attempt.plan.revision;
  if (!Number.isSafeInteger(plan.revision) ||
    !(delta === 0 || delta === 1 || (delta === 2 && attempt.command[0] === '/v1/adaptive/undo'))) return false;
  const expected = delta === 1 ? attempt.option.plan : attempt.plan;
  return plan.name === expected.name && plan.minutes === expected.minutes && plan.items.length === expected.items.length &&
    plan.items.every((item, i) => sameMovement(item, expected.items[i]!));
}

function newKey() {
  try { return commandKey(); }
  catch { return ''; }
}

function uncertain(error: unknown) {
  return !(error instanceof ApiError) || error.effectUnknown || error.originalEffectUnknown ||
    error.status === 0 || error.status === 408 || error.status >= 500;
}

// Own commands above the revision-keyed check-in. Refreshing a plan must not mint a new key or lose Undo.
export function usePlanChange(props: AdaptiveCoachProps, current: () => boolean,
  interrupt: (reply: SafetyHold) => void) {
  const [change, setChange] = useState<Change | null>(null);
  const owner = useRef<Change | 'stopped' | null>(null);
  const refreshOnExit = useRef(false);
  const latest = useRef({ props, current });
  function refreshIfNeeded() {
    const host = latest.current;
    if (!refreshOnExit.current || !host.current() || !available(host.props)) return;
    refreshOnExit.current = false;
    host.props.onPlanChanged?.();
  }
  useLayoutEffect(() => {
    latest.current = { props, current };
    if (props.visible === false) refreshIfNeeded();
  });
  useLayoutEffect(() => () => {
    owner.current = null;
    // TrainingSlot signals navigation through visibility. Its unmount retires the whole account session.
    if (latest.current.props.visible === undefined) refreshIfNeeded();
    latest.current = { ...latest.current, current: () => false };
  }, []);

  function transition(next: Change | null) {
    owner.current = next;
    setChange(next);
  }
  function stop() {
    // A stop also fences callbacks from a newer check-in if an earlier recheck finishes late.
    owner.current = 'stopped';
  }
  // Visibility and workflow availability gate new actions, never the original response.
  function owns(expected: Change | null) {
    return owner.current === expected && latest.current.current();
  }
  function canAct(expected: Change | null) {
    const { props } = latest.current;
    return owns(expected) && props.visible !== false && available(props);
  }
  async function send(attempt: Attempt) {
    const host = latest.current.props;
    if (!canAct(change) || host.workoutState !== 'idle' || !sameContext(host, attempt) || !safeCheckIn(attempt.selection.request)) return;
    const [path, , input, key] = attempt.command;
    if (!validChangeId(key) || (path === '/v1/adaptive/undo' && key === input.changeId)) {
      transition({ ...attempt, stage: 'blocked' });
      return;
    }
    const pending: Change = { ...attempt, stage: 'pending' };
    transition(pending);
    try {
      const value = await host.api.request(...attempt.command);
      // A local warning can retire this command while its safety recheck is still in flight.
      if (!current() || !latest.current.current()) return;
      const hold = readChangeHold(value);
      if (hold) {
        stop();
        interrupt(hold);
        return;
      }
      if (!owns(pending)) return;
      const receipt = readReceipt(value, attempt.command);
      refreshOnExit.current = true;
      transition({ ...attempt, stage: 'confirmed', receipt });
    } catch (error) {
      if (!owns(pending)) return;
      if (error instanceof ApiError && error.status === 401) {
        transition({ ...attempt, stage: 'unauthorized' });
        latest.current.props.onUnauthenticated();
        return;
      }
      // A rejection of a retry cannot resolve an earlier missing receipt.
      transition({ ...attempt, stage: change?.stage === 'unknown' || uncertain(error) ? 'unknown' : 'blocked' });
    }
  }
  function apply(selection: Selection, plan: Plan, option: AdaptiveOption) {
    if (!canAct(null) || latest.current.props.plan?.revision !== plan.revision ||
      selection.request.planId !== plan.id || selection.request.expectedRevision !== plan.revision ||
      selection.decision.choice !== 'select' || selection.decision.optionId !== option.id || !safeCheckIn(selection.request)) return;
    void send({ selection, plan, option, profileRevision: props.account.profile.revision,
      preferencesRevision: props.account.preferences.revision,
      command: ['/v1/adaptive/apply', 'POST', selection, newKey()] });
  }
  function undo() {
    if (!change || !canAct(change) || change.stage !== 'confirmed' || change.receipt.status !== 'applied') return;
    const { changeId, planId, toRevision } = change.receipt;
    void send({ ...change, command: ['/v1/adaptive/undo', 'POST', { changeId, planId, expectedRevision: toRevision }, newKey()] });
  }
  function leave() {
    if (!change || !canAct(change) || change.stage === 'pending') return;
    refreshOnExit.current = false;
    // Reloading a temporarily missing plan cannot settle an unknown command.
    if (change.stage !== 'unknown') transition(null);
    latest.current.props.onPlanChanged?.();
  }
  const confirmation = change ? {
    change, enabled: available(props), stale: !sameContext(props, change), workoutState: props.workoutState, undo, leave,
    retry: () => { if (change.stage === 'unknown') void send(change); },
  } : null;
  return { apply: available(props) ? apply : undefined, confirmation, stop };
}
