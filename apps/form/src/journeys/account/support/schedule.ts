import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, commandKey } from '../../../api/client';
import type { Schedule, ScheduleChangeInput } from '../../../api/domain';
import { isScheduleConflict, SCHEDULE_RANGE_MAX_DAYS } from '../../../api/schedule';
import type { HomeSlotContext } from '../../../features/contract';
import { COPY, errorCopy } from '../../../features/shared/copy';
import { civil, monday, shift } from '../../dates';
import type { Calendar, Problem } from '../../port';
import { uncertainWrite, type SupportSession } from './session';

type View = Pick<Calendar, 'value' | 'busy' | 'problem'> & { blocked?: boolean };
type Command = {
  base: Pick<Schedule, 'revision' | 'zone'>;
  key: string;
  action: ScheduleChangeInput | { kind: 'undo'; id: string };
};

async function write(session: SupportSession, { base, action, key }: Command) {
  if (action.kind === 'undo') {
    const receipt = await session.resources.undoScheduleChange(base, action.id, key);
    if (receipt.removed.id === action.id && receipt.revision === base.revision + 1) return receipt.revision;
  } else {
    const receipt = await session.resources.changeSchedule(base, action, key);
    const change = receipt.change;
    if (receipt.revision === base.revision + 1 && change.kind === action.kind && change.fromDate === action.fromDate &&
      (action.kind !== 'move' || (change.kind === 'move' && change.toDate === action.toDate && change.onConflict === action.onConflict)) &&
      (action.kind !== 'shift' || (change.kind === 'shift' && change.days === action.days))) return receipt.revision;
  }
  throw new ApiError(502, 'invalid_response', 'The schedule change could not be confirmed.', true);
}

export function useAccountSchedule(session: SupportSession, ctx: HomeSlotContext, active: boolean): Calendar {
  const [view, setView] = useState<View>({ value: null, busy: true });
  const live = useRef<View>({ value: null, busy: false });
  const publish = useCallback((next: View) => {
    live.current = next;
    setView(next);
  }, []);

  const notice = useCallback((message: string): Problem => {
    const problem: Problem = { message, dismiss() {
      if (session.current() && live.current.problem === problem) publish({ value: live.current.value, busy: false });
    } };
    return problem;
  }, [publish, session]);

  const read = useCallback(async function refresh(minRevision = 0, message?: string) {
    if (!session.current()) return;
    const { value } = live.current;
    publish({ value, busy: true });
    try {
      const zone = value?.zone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
      const from = shift(monday(civil(Date.now(), zone)), -14);
      const latest = await session.resources.schedule(from, shift(from, SCHEDULE_RANGE_MAX_DAYS - 1), zone);
      if (!session.current()) return;
      if (latest.revision < Math.max(minRevision, value?.revision ?? 0)) {
        throw new ApiError(502, 'invalid_response', 'The latest schedule is not available yet.');
      }
      publish({ value: latest, busy: false, problem: message ? notice(message) : undefined });
    } catch (error) {
      if (!session.current()) return;
      session.handleAuth(error);
      const problem: Problem = {
        message: minRevision ? 'Change saved. Refresh to see the updated schedule.' : errorCopy(error),
        label: 'Refresh schedule',
        retry() { if (live.current.problem === problem) void refresh(minRevision, message); },
      };
      publish({ value, busy: false, blocked: true, problem });
    }
  }, [notice, publish, session]);

  // Derived weeks follow plan edits. A finished workout can also change today's status without a schedule revision.
  const plans = useMemo(() => JSON.stringify([ctx.account.preferences.trainingDaysPerWeek,
    ctx.storedPlans.map(plan => [plan.id, plan.revision, plan.archived])]),
  [ctx.storedPlans, ctx.account.preferences.trainingDaysPerWeek]);
  const previous = useRef({ plans: '', active: false });
  useEffect(() => {
    if (live.current.busy || live.current.blocked) return;
    const refresh = previous.current.plans !== plans || (previous.current.active && !active);
    previous.current = { plans, active };
    if (refresh) void read();
  }, [read, plans, active, view.busy, view.blocked]);

  async function send(sent: Command, retry: boolean) {
    if (!session.current() || live.current.busy) return;
    const { value } = live.current;
    publish({ value, busy: true });
    let revision: number;
    try {
      revision = await write(session, sent);
    } catch (error) {
      if (!session.current()) return;
      session.handleAuth(error);
      // Even a definite rejection of the retry cannot disprove the first write.
      if (retry || uncertainWrite(error)) {
        const problem: Problem = {
          message: 'Form couldn’t confirm the schedule change. Retry the same action to check it.',
          label: 'Retry change',
          retry() { if (live.current.problem === problem) void send(sent, true); },
        };
        publish({ value, busy: false, blocked: true, problem });
      } else if (error instanceof ApiError && error.code === 'stale_revision') {
        await read(0, COPY.stale);
      } else {
        const message = isScheduleConflict(error)
          ? 'That day already has a session. Choose whether to swap days or shift the other session.'
          : errorCopy(error);
        publish({ value, busy: false, problem: notice(message) });
      }
      return;
    }
    // A receipt settles the write. Only the read can be retried from here.
    await read(revision);
  }

  const { value, busy, problem } = view;
  const submit = (action: Command['action']) => {
    if (!session.current() || live.current !== view || busy || view.blocked || !value) return;
    const base = { revision: value.revision, zone: value.zone };
    let key: string;
    try { key = commandKey(); }
    catch {
      publish({ value, busy: false, problem: notice('Form couldn’t prepare this change. Try again.') });
      return;
    }
    void send({ base, action: { ...action }, key }, false);
  };
  const last = value?.changes.at(-1);
  const undo = value && last && !view.blocked && last.fromDate >= value.today &&
    (last.kind !== 'move' || last.toDate >= value.today)
    ? () => submit({ kind: 'undo', id: last.id }) : undefined;
  return { value, busy, problem, change: submit, undo };
}
