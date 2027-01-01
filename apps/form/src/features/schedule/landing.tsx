// Where a one-off move that is being sent will land. The training slot provides it from the schedule controller's
// command; Today, the week strip and the Plan tab mark the target day "moving here" until the server answers. It is
// a preview of a write in flight, never an optimistic change: the week itself only changes on the server's receipt.
import { createContext, useContext, type ReactNode } from 'react';
import type { Schedule } from '../../api/domain';
import type { Remote } from '../training/model';
import type { ScheduleCommand } from './controller';
import type { CivilDate } from './dates';

export type ScheduleLanding = Readonly<{
  fromDate: CivilDate; toDate: CivilDate;
  /** The moving session's plan, when the loaded week names it. */
  planName: string | null;
  /** The schedule's today, so a card without a date of its own (rest) can tell whether the move lands on it. */
  today: CivilDate | null;
}>;

/**
 * The move the controller is sending right now (pending only: an unconfirmed write is the toast's to explain, and a
 * skip, a time change or a weekly edit lands nowhere new). Null otherwise.
 */
export function landingFor(snapshot: { view: Remote<Schedule>; command: ScheduleCommand | null }): ScheduleLanding | null {
  const command = snapshot.command;
  if (!command || command.state.status !== 'pending') return null;
  const intent = command.intent;
  if (intent.scope !== 'once' || intent.change.kind !== 'move') return null;
  const { fromDate, toDate } = intent.change;
  const week = snapshot.view.status === 'ready' ? snapshot.view.value : null;
  const source = week?.days.find(day => day.date === fromDate && day.status === 'planned') ?? null;
  return { fromDate, toDate, planName: source?.planName ?? null, today: week?.today ?? null };
}

const LandingContext = createContext<ScheduleLanding | null>(null);

export function ScheduleLandingProvider({ value, children }: { value: ScheduleLanding | null; children?: ReactNode }) {
  return <LandingContext.Provider value={value}>{children}</LandingContext.Provider>;
}

/** The move in flight, or null (also outside a provider: galleries and tests draw no landing). */
export function useScheduleLanding(): ScheduleLanding | null {
  return useContext(LandingContext);
}
