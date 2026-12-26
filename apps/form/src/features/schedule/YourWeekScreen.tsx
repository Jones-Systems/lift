// Your week: this week and the next ones from the schedule, with sheets to move, retime, skip or put back one session, add an
// extra one, move a date range and change the weekly schedule from a chosen day.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { ApiError, commandKey } from '../../api/client';
import type { Plan, Schedule, ScheduleChangeInput, ScheduleConflictChoice, ScheduleDay, ScheduleTemplateEntry, ScheduleTime, ScheduleWeekday } from '../../api/domain';
import { isNewerThanApp } from '../../api/replyFields';
import type { FormResources } from '../../api/resources';
import { createScheduleStore, type ScheduleStore } from '../../api/schedule';
import { LoadingSkeleton } from '../../variants/a/components';
import { COPY, errorCopy, newerItemsCopy } from '../shared/copy';
import { useTextScale } from '../../variants/a/theme';
import { t } from '../shared/tokens';
import { followsRotation, inTurnOrder } from '../training/progression';
import {
  AccountRow, ChipChoice, ChipSet, ChoiceRow, Choices, Footnote, Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Section,
  Segmented, Sheet, StepperField, Title, Txt,
} from '../shared/ui';
import { addDays, deviceCivilToday, deviceZone, formatDay, formatTime, joinExact, mondayOf, sameTime, splitExact, type CivilDate } from './dates';
import {
  WEEKDAYS, WEEKS_LOADED, WEEKS_SHOWN, YW, addedBy, failureText, keepsPlans, notAvailable, plannedOn, putBackFor, rangePreview, readWindow, short, weekSections, weeklyNow, weeklySummary,
  type WeekRow,
} from './yourWeek';

export type SchedulePlan = Readonly<{ id: string; name: string; archived: boolean }>;
/** Today's workout order. Null means it is still loading. */
type Rotation = readonly Pick<Plan, 'id' | 'name'>[] | null;
type Banner = { kind: 'success' | 'error' | 'info'; text: string; undo?: { changeId: string; revision: number } } | null;
type Open = { sheet: 'session'; day: ScheduleDay } | { sheet: 'add' | 'range' | 'weekly' } | null;
/** One write as sent: a retry after an unconfirmed answer repeats it exactly, with the same key. */
type Write = { send: () => Promise<Banner>; unsure?: boolean };
export type WriteState = { status: 'idle' } | { status: 'saving' } | { status: 'unknown' } | { status: 'failed'; code: string; text: string };
type SheetProps = { view: Schedule; state: WriteState; onClose: () => void; onRetry: () => void; onEdit: () => void };
type Change = (change: ScheduleChangeInput, text: string) => void;

export function YourWeekSlot({ resources, accountId, ...props }: { resources: FormResources; accountId: string; rotation?: Rotation; backLabel: string; onBack: () => void; onUnauthenticated: () => void }) {
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const source = useMemo(() => {
    const bound = resources.boundTo(() => mounted.current), session = bound.sessionRequest();
    return { store: createScheduleStore(session.request, session.isCurrent), loadPlans: async () => (await bound.sourceTraining()).plans(accountId) };
  }, [resources, accountId]);
  return <YourWeekScreen {...props} {...source} />;
}

export function YourWeekScreen({ store, loadPlans, rotation, backLabel, onBack, onUnauthenticated }: {
  store: ScheduleStore; /** Every known plan, archived ones too, plus the IDs that require a newer app. */
  loadPlans: () => Promise<{ items: readonly SchedulePlan[]; newer?: readonly string[] }>;
  rotation?: Rotation; backLabel: string; onBack: () => void; onUnauthenticated: () => void;
}) {
  // The week and the plans arrive together, so no sheet opens on a missing or older plan list.
  const [data, setData] = useState<{ view: Schedule; plans: readonly SchedulePlan[]; newer: number } | null>(null);
  const [loadError, setLoadError] = useState<'failed' | 'unavailable' | 'newer' | null>(null);
  const [weeks, setWeeks] = useState(WEEKS_SHOWN);
  const [open, setOpen] = useState<Open>(null);
  const [state, setState] = useState<WriteState>({ status: 'idle' });
  const [banner, setBanner] = useState<Banner>(null);
  const alive = useRef(true), reads = useRef(0), writing = useRef(false), held = useRef<Write | null>(null);
  // Until a schedule is saved, the week follows the same turn order as Today and Calendar.
  const view = useMemo(() => data ? inTurnOrder(data.view, rotation) : null, [data, rotation]);
  const beside = useBeside();
  const leave = useRef(onUnauthenticated);
  leave.current = onUnauthenticated;

  const load = useCallback(async () => {
    const mine = ++reads.current;
    const { from, to } = readWindow(deviceCivilToday());
    try {
      const [next, plans] = await Promise.all([store.read(from, to, deviceZone()), loadPlans()]);
      if (alive.current && mine === reads.current) {
        setData({ view: next, plans: plans.items, newer: plans.newer?.length ?? 0 }); setLoadError(null);
        // Follow a moved session, but require a fresh selection if a new plan inherited its skip.
        setOpen(current => {
          if (current?.sheet !== 'session') return current;
          const day = next.days.find(entry => entry.sessionId === current.day.sessionId);
          return day ? { sheet: 'session', day } : null;
        });
      }
    } catch (error) {
      if (!alive.current || mine !== reads.current) return;
      if (error instanceof ApiError && error.status === 401) leave.current();
      else if (isNewerThanApp(error) || notAvailable(error)) {
        setData(null); setOpen(null); setBanner(null);
        setLoadError(isNewerThanApp(error) ? 'newer' : 'unavailable');
      }
      else setLoadError('failed');
    }
  }, [store, loadPlans]);
  useEffect(() => {
    alive.current = true;
    void load();
    // Another device may have changed the week, or the day may have turned, while the app was away.
    const app = AppState.addEventListener('change', next => { if (next === 'active' && !writing.current) void load(); });
    return () => { alive.current = false; app.remove(); };
  }, [load]);

  const perform = useCallback(async (write: Write) => {
    if (writing.current || (held.current && held.current !== write)) return;
    writing.current = true; held.current = write;
    setState({ status: 'saving' });
    try {
      const done = await write.send();
      if (!alive.current) return;
      held.current = null;
      setOpen(null); setBanner(done);
      await load();
      if (alive.current) setState({ status: 'idle' });
    } catch (error) {
      if (!alive.current) return;
      if (error instanceof ApiError && error.status === 401) { leave.current(); return; }
      // Once one try is unconfirmed, only the server's own answer to the same request settles it.
      if (!(error instanceof ApiError) || error.effectUnknown || (write.unsure && ![404, 409, 422].includes(error.status))) {
        write.unsure = true; setState({ status: 'unknown' }); return;
      }
      held.current = null;
      setState({ status: 'failed', code: error.code, text: failureText(error, errorCopy) });
      // A refusal usually means the week differs from what is shown, so the next try starts from the current one.
      await load();
    } finally { writing.current = false; }
  }, [load]);

  const change = useCallback((current: Schedule, input: ScheduleChangeInput, text: string) => {
    const key = commandKey(), orderKey = followsRotation(current, rotation) ? commandKey() : null;
    let saved: { revision: number; effectiveFrom?: string } | null = null;
    void perform({ send: async () => {
      let base: Pick<Schedule, 'revision' | 'zone'> = current, sent = input;
      if (orderKey) {
        // The first change stores the server's own suggestion, which repeats one workout. Save the order shown here first.
        saved ??= await store.saveWeekly(current, current.template, current.today, orderKey);
        // A weekly schedule cannot keep every later turn when days and workouts differ in number, and a day already trained
        // on stays as it was. A day that comes out different has to be seen before it is changed.
        if (!keepsPlans(current, input, saved.effectiveFrom ?? current.today)) throw new ApiError(409, 'stale_revision', YW.stale);
        base = { revision: saved.revision, zone: current.zone };
        // Session IDs contain the plan. An unsaved week has one open session per day, so its date is enough.
        if ('sessionId' in input) { const { sessionId: _shown, ...dated } = input; sent = dated; }
      }
      const { revision, change } = await store.change(base, sent, key);
      return { kind: 'success', text, undo: { changeId: change.id, revision } };
    } });
  }, [perform, store, rotation]);
  // Undo belongs to the week right after its change, whether or not that week could be read again.
  const undo = (last: { changeId: string; revision: number }) => {
    const key = commandKey();
    void perform({ send: async () => { await store.undo(last, last.changeId, key); return { kind: 'info', text: YW.undone }; } });
  };
  const saveWeekly = (current: Schedule, template: ScheduleTemplateEntry[], starts: CivilDate) => {
    const key = commandKey();
    void perform({ send: async () => {
      const from = (await store.saveWeekly(current, template, starts, key)).effectiveFrom ?? starts;
      return { kind: 'success', text: (from === starts ? YW.weeklyResult : YW.weeklyTomorrow)(short(from)) };
    } });
  };
  const retry = () => { if (held.current) void perform(held.current); };
  const edit = useCallback(() => setState(current => current.status === 'failed' ? { status: 'idle' } : current), []);
  const show = (next: Open) => {
    if (writing.current || held.current) return;
    setState({ status: 'idle' }); setBanner(null); setOpen(next);
  };
  const close = () => {
    setOpen(null);
    // A refresh can show a change that landed, but only a same-key retry can confirm it.
    if (state.status === 'unknown') void load();
  };

  const plans = data?.plans.filter(plan => !plan.archived) ?? [];
  const sheet = view ? { view, state, onClose: close, onRetry: retry, onEdit: edit } : null;
  // One write at a time: until it is settled, nothing else on this screen can start another.
  const busy = locked(state);
  const undoable = banner?.undo && !busy && !(view && !view.derived && view.revision > banner.undo.revision) ? banner.undo : null;
  const opens = (next: Open) => busy ? undefined : () => show(next);
  return (
    <Screen testID="screen-your-week" nav={<Nav back={backLabel} onBack={onBack} />}>
      <Gutter><Title text={YW.title} testID="a-week-title" /></Gutter>
      {banner ? <Section tight><Notice kind={banner.kind} text={banner.text} announce captureId="a-week-result"
        action={undoable ? { label: YW.undo, captureId: 'a-week-undo', onPress: () => undo(undoable) } : null} /></Section> : null}
      {!open && state.status === 'unknown' ? <Section tight><Notice kind="warning" text={YW.unknown} announce captureId="a-week-unknown"
        action={{ label: YW.tryAgain, captureId: 'a-week-retry', onPress: retry }} /></Section> : null}
      {!open && state.status === 'failed' ? <Section tight><Notice kind="error" text={state.text} announce captureId="a-week-failed" /></Section> : null}
      {loadError === 'unavailable' ? <Section tight><Notice kind="info" text={YW.unavailable} announce captureId="a-week-unavailable" /></Section> : null}
      {loadError === 'newer' ? <Section tight><Notice kind="info" text={COPY.newerItem} announce captureId="a-week-newer" /></Section> : null}
      {loadError === 'failed' ? <Section tight><Notice kind={view ? 'info' : 'error'} text={view ? YW.staleWeek : YW.loadFailed} captureId="a-week-error"
        action={{ label: YW.tryAgain, captureId: 'a-week-reload', onPress: () => void load() }} /></Section> : null}
      {!view && !loadError ? <Section><LoadingSkeleton /></Section> : null}
      {view ? <>
        {data?.newer ? <Section tight><Notice kind="info" text={newerItemsCopy(data.newer)} captureId="a-week-newer-plans" /></Section> : null}
        {weekSections(view, weeks).map(section => (
          <Section key={section.title} tight>
            <Txt role="sectionTitle" accessibilityRole="header">{section.title}</Txt>
            <View>{section.rows.map((row, index) => <DayRow key={row.day?.sessionId ?? row.key} row={row} today={view.today}
              last={index === section.rows.length - 1}
              onPress={row.day && row.editable ? opens({ sheet: 'session', day: row.day }) : undefined} />)}</View>
            {section.title.startsWith(YW.nextWeek) && weeks < WEEKS_LOADED
              ? <PlainAction label={YW.showLater} captureId="a-week-later" onPress={() => setWeeks(WEEKS_LOADED)} /> : null}
          </Section>
        ))}
        <Section tight>
          <View>
            <AccountRow label={YW.addTitle} testID="a-week-add" onPress={opens({ sheet: 'add' })} />
            <AccountRow label={YW.rangeTitle} testID="a-week-range" onPress={opens({ sheet: 'range' })} />
            <AccountRow label={YW.weekly} testID="a-week-weekly" last
              {...beside(weeklySummary(view.template), view.effectiveFrom && view.effectiveFrom > view.today ? YW.startsOn(short(view.effectiveFrom)) : '')}
              onPress={opens({ sheet: 'weekly' })} />
          </View>
        </Section>
      </> : null}
      {sheet && open?.sheet === 'session' ? <SessionSheet {...sheet} day={view?.days.find(day => day.sessionId === open.day.sessionId) ?? open.day} onChange={(input, text) => change(sheet.view, input, text)} /> : null}
      {sheet && open?.sheet === 'add' ? <AddSheet {...sheet} plans={plans} newer={data!.newer} onChange={(input, text) => change(sheet.view, input, text)} /> : null}
      {sheet && open?.sheet === 'range' ? <RangeSheet {...sheet} onChange={(input, text) => change(sheet.view, input, text)} /> : null}
      {sheet && open?.sheet === 'weekly' ? <WeeklySheet {...sheet} plans={data!.plans} newer={data!.newer} onSave={saveWeekly} /> : null}
    </Screen>
  );
}

function DayRow({ row, today, last, onPress }: { row: WeekRow; today: CivilDate; last: boolean; onPress?: () => void }) {
  const { day } = row, beside = useBeside();
  const detail = day ? [day.status === 'planned' ? formatTime(day.time) : null, day.added ? YW.added : null,
    day.movedFrom ? YW.movedFrom(short(day.movedFrom)) : null, day.status === 'skipped' ? YW.skipped : null].filter(Boolean).join(' · ') : '';
  const value = [day ? day.planName : YW.rest, day?.status === 'done' ? YW.done : row.date === today ? YW.today : null].filter(Boolean).join(' · ');
  return <AccountRow label={formatDay(row.date, 'short')} testID={`a-week-row-${row.key}`} last={last} onPress={onPress}
    {...beside(value, detail)} />;
}
/** Large text and long plan names have no room beside a row's label, so they go under it. */
function useBeside() {
  const { large } = useTextScale();
  return (value: string, detail: string) => large || value.length > 24
    ? { value: null, detail: [value, detail].filter(Boolean).join(' · ') } : { value, detail: detail || null };
}

/* ---------------- sheets ---------------- */

const clamp = (date: CivilDate, min: CivilDate, max: CivilDate) => (date < min ? min : date > max ? max : date);

function DateField({ label, value, min, max, onChange, testID, disabled }: {
  label: string; value: CivilDate; min: CivilDate; max: CivilDate; onChange: (date: CivilDate) => void; testID: string; disabled: boolean;
}) {
  return <StepperField full label={label} value={short(value)} testID={testID} disabled={disabled} onStep={delta => onChange(clamp(addDays(value, delta), min, max))} />;
}

/** The failure or unconfirmed result of the last try, inside the sheet that sent it. */
function Outcome({ state, onRetry }: Pick<SheetProps, 'state' | 'onRetry'>) {
  if (state.status === 'unknown') return <Notice kind="warning" text={YW.unknown} announce captureId="a-week-unknown"
    action={{ label: YW.tryAgain, captureId: 'a-week-retry', onPress: onRetry }} />;
  return state.status === 'failed' ? <Notice kind="error" text={state.text} announce captureId="a-week-failed" /> : null;
}

/** An unconfirmed write must be settled before anything else is sent, so every other action waits for it. */
const locked = (state: WriteState) => state.status === 'saving' || state.status === 'unknown';

const times = [
  { value: 'any', label: YW.anyTime }, { value: 'morning', label: 'Morning' }, { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' }, { value: 'exact', label: YW.exactTime },
] as const;

function SessionTime({ time, disabled, onChange }: { time: ScheduleTime; disabled: boolean; onChange: (time: ScheduleTime) => void }) {
  const clock = time.kind === 'exact' ? splitExact(time.at) : null;
  return (
    <Group label={YW.time}>
      <Segmented wrap label={YW.time} items={times} selected={time.kind} disabled={disabled} testID="a-week-time"
        onSelect={kind => onChange(kind === 'exact' ? { kind, at: time.kind === 'exact' ? time.at : '18:00' } : { kind })} />
      {clock ? <>
        <StepperField full label="Hour" value={String(clock.hour)} disabled={disabled} testID="a-week-hour"
          onStep={delta => onChange({ kind: 'exact', at: joinExact({ ...clock, hour: clock.hour + delta }) })} />
        <StepperField full label="Minute" value={String(clock.minute).padStart(2, '0')} disabled={disabled} testID="a-week-minute"
          onStep={delta => onChange({ kind: 'exact', at: joinExact({ ...clock, minute: (clock.minute + delta + 60) % 60 }) })} />
        <Segmented label={YW.time} items={[{ value: 'am', label: 'AM' }, { value: 'pm', label: 'PM' }]}
          selected={clock.pm ? 'pm' : 'am'} disabled={disabled} testID="a-week-period"
          onSelect={value => onChange({ kind: 'exact', at: joinExact({ ...clock, pm: value === 'pm' }) })} />
      </> : null}
    </Group>
  );
}

function SessionSheet({ view, day, state, onClose, onRetry, onEdit, onChange }: SheetProps & { day: ScheduleDay; onChange: Change }) {
  const [date, setDate] = useState<CivilDate>(day.date);
  const [editedTime, setTime] = useState<ScheduleTime | null>(null);
  const time = editedTime ?? day.time ?? { kind: 'any' };
  const retimed = !sameTime(time, day.time);
  const [conflict, setConflict] = useState<{ toDate: CivilDate; choice: ScheduleConflictChoice } | null>(null);
  const plan = day.planName, target = day.sessionId ? { sessionId: day.sessionId } : {};
  const back = putBackFor(view, day), extra = addedBy(day), wait = locked(state);
  const remove = extra ? <PlainAction label={YW.takeOff} chevron={null} captureId="a-week-remove" disabled={wait}
    onPress={() => onChange({ kind: 'putBack', changeId: extra }, YW.removedResult(plan))} /> : null;
  const tried = useRef(date);
  const move = (toDate: CivilDate, onConflict?: ScheduleConflictChoice) => {
    tried.current = toDate;
    if (!onConflict && plannedOn(view, toDate, day).length) { onEdit(); setConflict({ toDate, choice: 'swap' }); return; }
    onChange({ kind: 'move', fromDate: day.date, toDate, ...(onConflict ? { onConflict } : {}), ...target,
      ...(retimed ? { time } : {}) }, YW.moved(plan, short(toDate)));
  };
  // The server found a session there that this week did not show; it has been read again, so ask the same question.
  useEffect(() => {
    if (state.status === 'failed' && state.code === 'schedule_date_occupied' && plannedOn(view, tried.current, day).length) {
      setConflict({ toDate: tried.current, choice: 'swap' });
    }
  }, [state, view]);
  const occupants = conflict ? plannedOn(view, conflict.toDate, day) : [];

  if (conflict && occupants.length) {
    const to = short(conflict.toDate), from = short(day.date);
    return (
      <Sheet visible large title={YW.reschedule(plan)} onClose={onClose} testID="a-week-session-sheet" closeTestID="a-week-session-close"
        actions={<>
          <PrimaryAction label={conflict.choice === 'swap' ? YW.swapAndMove : YW.pushAndMove} captureId="a-week-conflict-save"
            loading={state.status === 'saving'} disabled={wait} onPress={() => move(conflict.toDate, conflict.choice)} />
          <PlainAction label={YW.back} chevron={null} placement="centered" captureId="a-week-conflict-back" disabled={wait}
            onPress={() => { onEdit(); setConflict(null); }} />
        </>}>
        {state.status === 'failed' && state.code === 'schedule_date_occupied' ? null : <Outcome state={state} onRetry={onRetry} />}
        <Txt role="bodyStrong">{YW.occupied(to, occupants)}</Txt>
        <Choices>
          <ChoiceRow title={YW.swapDays} detail={YW.swapDetail(occupants, from)} selected={conflict.choice === 'swap'} disabled={wait}
            testID="a-week-conflict-swap" onPress={() => setConflict({ ...conflict, choice: 'swap' })} />
          <ChoiceRow title={YW.pushBack} detail={YW.pushBackDetail(occupants, short(addDays(conflict.toDate, 1)))}
            selected={conflict.choice === 'shift'} disabled={wait} testID="a-week-conflict-shift" onPress={() => setConflict({ ...conflict, choice: 'shift' })} />
        </Choices>
      </Sheet>
    );
  }
  if (day.status === 'skipped') return (
    <Sheet visible title={plan} onClose={onClose} testID="a-week-session-sheet" closeTestID="a-week-session-close"
      actions={back?.kind === 'putBack' ? <PrimaryAction label={YW.putBack} captureId="a-week-put-back" loading={state.status === 'saving'} disabled={wait}
        onPress={() => onChange({ kind: 'putBack', changeId: back.changeId }, YW.putBackResult(plan))} /> : null}>
      <Outcome state={state} onRetry={onRetry} />
      <Txt tone="secondary">{YW.skippedOn(short(day.date))}</Txt>
      {remove ? <View>{remove}</View> : null}
    </Sheet>
  );
  return (
    <Sheet visible large title={YW.reschedule(plan)} onClose={onClose} testID="a-week-session-sheet" closeTestID="a-week-session-close"
      actions={<PrimaryAction label={date !== day.date ? YW.moveTo(short(date)) : retimed ? YW.saveTime : YW.pickDay}
        captureId="a-week-move" loading={state.status === 'saving'} disabled={wait || (date === day.date && !retimed)}
        onPress={() => date !== day.date ? move(date)
          : onChange({ kind: 'time', fromDate: day.date, time, ...target }, YW.timeSaved(plan, formatTime(time) ?? YW.anyTime))} />}>
      <Outcome state={state} onRetry={onRetry} />
      <DateField label={YW.day} value={date} min={view.today} max={addDays(mondayOf(view.today), WEEKS_LOADED * 7 - 1)} testID="a-week-move-day" disabled={wait}
        onChange={next => { onEdit(); setDate(next); }} />
      <SessionTime time={time} disabled={wait} onChange={next => { onEdit(); setTime(next); }} />
      <View>
        {back?.kind === 'move' ? <PlainAction label={YW.putBackOn(short(back.toDate))} chevron={null} captureId="a-week-put-back" disabled={wait}
          onPress={() => move(back.toDate)} /> : null}
        {remove ?? <PlainAction label={YW.skip} chevron={null} captureId="a-week-skip" disabled={wait}
            onPress={() => onChange({ kind: 'skip', fromDate: day.date, ...target }, YW.skippedResult(plan))} />}
      </View>
    </Sheet>
  );
}

function AddSheet({ view, state, plans, newer, onClose, onRetry, onEdit, onChange }: SheetProps & { plans: readonly SchedulePlan[]; newer: number; onChange: Change }) {
  const [date, setDate] = useState<CivilDate>(view.today);
  const [picked, setPicked] = useState<string | null>(plans.length === 1 ? plans[0].id : null);
  const plan = plans.find(entry => entry.id === picked) ?? null, wait = locked(state), there = plannedOn(view, date);
  return (
    <Sheet visible large title={YW.addTitle} onClose={onClose} testID="a-week-add-sheet" closeTestID="a-week-add-close"
      actions={<PrimaryAction label={YW.addAction(short(date))} captureId="a-week-add-save" loading={state.status === 'saving'} disabled={wait || !plan}
        onPress={() => { if (plan) onChange({ kind: 'add', toDate: date, planId: plan.id }, YW.addedResult(plan.name, short(date))); }} />}>
      <Outcome state={state} onRetry={onRetry} />
      <Txt tone="secondary">{YW.addNote}</Txt>
      <DateField label={YW.day} value={date} min={view.today} max={addDays(view.today, 366)} testID="a-week-add-day" disabled={wait} onChange={next => { onEdit(); setDate(next); }} />
      {there.length ? <Footnote text={YW.occupied(short(date), there)} testID="a-week-add-occupied" /> : null}
      <Group label={YW.plan}>
        {plans.length ? <Choices>{plans.map(entry => <ChoiceRow key={entry.id} title={entry.name} selected={entry.id === picked} disabled={wait}
          testID={`a-week-add-plan-${entry.id}`} onPress={() => { onEdit(); setPicked(entry.id); }} />)}</Choices> : null}
        {newer || !plans.length ? <Txt tone="secondary">{newer ? newerItemsCopy(newer) : YW.noPlans}</Txt> : null}
      </Group>
    </Sheet>
  );
}

function RangeSheet({ view, state, onClose, onRetry, onEdit, onChange }: SheetProps & { onChange: Change }) {
  const last = addDays(mondayOf(view.today), WEEKS_LOADED * 7 - 1);
  const [from, setFrom] = useState<CivilDate>(view.today);
  const [until, setUntil] = useState<CivilDate>(addDays(mondayOf(view.today), 6));
  const [days, setDays] = useState(1);
  const { moving, overflow } = rangePreview(view, from, until, days), wait = locked(state);
  return (
    <Sheet visible large title={YW.rangeTitle} onClose={onClose} testID="a-week-range-sheet" closeTestID="a-week-range-close"
      actions={<>
        <PrimaryAction label={YW.rangeAction(moving.length)} captureId="a-week-range-save" loading={state.status === 'saving'}
          disabled={wait || !moving.length || overflow.length > 0}
          onPress={() => onChange({ kind: 'shift', fromDate: from, days, until }, YW.rangeResult(moving.length, days))} />
        {overflow.length || (state.status === 'failed' && state.code === 'shift_overflow') ? <PlainAction label={YW.moveAllLater} chevron={null}
          placement="centered" captureId="a-week-range-all" disabled={wait}
          onPress={() => onChange({ kind: 'shift', fromDate: from, days }, YW.laterResult(days))} /> : null}
      </>}>
      <Outcome state={state} onRetry={onRetry} />
      <DateField label={YW.from} value={from} min={view.today} max={last} testID="a-week-range-from" disabled={wait}
        onChange={next => { onEdit(); setFrom(next); if (next > until) setUntil(next); }} />
      <DateField label={YW.through} value={until} min={from} max={last} testID="a-week-range-until" disabled={wait} onChange={next => { onEdit(); setUntil(next); }} />
      <StepperField full label={YW.moveBy} value={YW.days(days)} testID="a-week-range-days" disabled={wait}
        onStep={delta => { onEdit(); setDays(Math.min(7, Math.max(1, days + delta))); }} />
      {!moving.length ? <Txt tone="secondary">{YW.rangeEmpty}</Txt> : null}
      {overflow.length ? <Notice kind="warning" captureId="a-week-range-overflow"
        text={YW.overflow(short(until), overflow.map(day => `${day.planName} (${short(day.date)})`))} /> : null}
    </Sheet>
  );
}

type Start = 'today' | 'next' | 'pick';
type Draft = { template: ScheduleTemplateEntry[]; start: Start; picked: CivilDate };
const weeklyOf = (view: Schedule) => JSON.stringify([view.template, view.effectiveFrom ?? null]);
const monday = (view: Schedule) => addDays(mondayOf(view.today), 7);

function WeeklySheet({ view, state, plans: all, newer, onClose, onRetry, onEdit, onSave }: SheetProps & {
  /** Archived plans included: their days are off, while a plan this list does not know keeps its day. */
  plans: readonly SchedulePlan[]; newer: number; onSave: (current: Schedule, template: ScheduleTemplateEntry[], starts: CivilDate) => void;
}) {
  const plans = all.filter(plan => !plan.archived), archived = (planId: string) => all.some(plan => plan.id === planId && plan.archived);
  const name = (planId: string) => all.find(plan => plan.id === planId)?.name ?? view.days.find(day => day.planId === planId)?.planName ?? YW.currentPlan;
  const draftOf = (from: Schedule): Draft => {
    // A schedule still waiting to start keeps its day unless another is chosen.
    const waiting = from.effectiveFrom && from.effectiveFrom > from.today ? from.effectiveFrom : null;
    return { template: from.template.filter(entry => !archived(entry.planId)), start: !waiting ? 'today' : waiting === monday(from) ? 'next' : 'pick',
      picked: waiting ?? monday(from) };
  };
  // The draft is saved against the week it was opened with. A newer one has to be seen first, never replaced unseen.
  const [base, setBase] = useState(view);
  const [draft, setDraft] = useState(() => draftOf(view));
  const changed = !locked(state) && (view.revision !== base.revision || view.today !== base.today), replaced = changed && weeklyOf(view) !== weeklyOf(base);
  const review = () => {
    onEdit(); setBase(view);
    setDraft(replaced ? draftOf(view) : { ...draft, picked: draft.picked < view.today ? view.today : draft.picked });
  };
  const { template, start, picked } = draft, wait = locked(state) || changed, nextMonday = monday(base);
  const edit = (next: Partial<Draft>) => { onEdit(); setDraft(current => ({ ...current, ...next })); };
  const starts = start === 'today' ? base.today : start === 'next' ? nextMonday : picked;
  const usual = plans.find(plan => plan.id === base.template[0]?.planId) ?? plans[0];
  const toggle = (weekday: ScheduleWeekday) => {
    const own = base.template.find(entry => entry.weekday === weekday && !archived(entry.planId)) ?? (usual ? { weekday, planId: usual.id } : null);
    edit({ template: template.some(entry => entry.weekday === weekday) ? template.filter(entry => entry.weekday !== weekday) : own ? [...template, own] : template });
  };
  const stepPlan = (weekday: ScheduleWeekday, delta: number) => edit({ template: template.map(entry => {
    if (entry.weekday !== weekday) return entry;
    const at = plans.findIndex(plan => plan.id === entry.planId);
    return { ...entry, planId: plans[at < 0 ? (delta > 0 ? 0 : plans.length - 1) : (at + delta + plans.length) % plans.length].id };
  }) });
  const off = WEEKDAYS.filter(day => base.template.some(entry => entry.weekday === day.value && archived(entry.planId)) && !template.some(entry => entry.weekday === day.value));
  const chosen = WEEKDAYS.flatMap(day => { const entry = template.find(item => item.weekday === day.value); return entry ? [{ ...day, entry }] : []; });
  return (
    <Sheet visible large title={YW.weekly} onClose={onClose} testID="a-week-weekly-sheet" closeTestID="a-week-weekly-close"
      actions={<PrimaryAction label={YW.saveChanges} captureId="a-week-weekly-save" loading={state.status === 'saving'} disabled={wait || (!plans.length && !chosen.length)}
        onPress={() => onSave(base, chosen.map(day => day.entry), starts)} />}>
      {changed ? <Notice kind="warning" text={replaced ? YW.weeklyChanged(weeklyNow(view, name)) : YW.weekChanged} announce captureId="a-week-weekly-changed"
        action={{ label: replaced ? YW.weeklyReview : YW.weekReview, captureId: 'a-week-weekly-review', onPress: review }} /> : <Outcome state={state} onRetry={onRetry} />}
      <Group label={YW.weeklyDays}>
        <ChipSet label={YW.weeklyDays}>{WEEKDAYS.map(day => <ChipChoice key={day.value} label={day.short} testID={`a-week-weekly-day-${day.value}`}
          selected={template.some(entry => entry.weekday === day.value)} disabled={wait} onPress={() => toggle(day.value)} />)}</ChipSet>
        {newer ? <Txt role="meta" tone="secondary">{newerItemsCopy(newer)}</Txt> : null}
        {chosen.length || (!plans.length && newer) ? null : <Txt role="meta" tone="secondary">{plans.length ? YW.noDays : YW.noPlans}</Txt>}
        {off.length ? <Txt role="meta" tone="secondary">{YW.archivedDays(off.map(day => day.long))}</Txt> : null}
      </Group>
      {plans.length && (plans.length > 1 || chosen.some(day => day.entry.planId !== plans[0].id)) && chosen.length ? <Group label={YW.plan}>{chosen.map(day => <StepperField key={day.value} full label={day.long}
        value={name(day.entry.planId)} testID={`a-week-weekly-plan-${day.value}`} disabled={wait}
        onStep={delta => stepPlan(day.value, delta)} />)}</Group> : null}
      <Group label={YW.starts}>
        <Choices>
          {([['today', YW.startToday, base.today], ['next', YW.startNextWeek, nextMonday], ['pick', YW.startPick, null]] as const).map(([value, title, date]) =>
            <ChoiceRow key={value} title={title} detail={date ? short(date) : null} selected={start === value} disabled={wait}
              testID={`a-week-weekly-start-${value}`} onPress={() => edit({ start: value })} />)}
        </Choices>
        {start === 'pick' ? <DateField label={YW.day} value={picked} min={base.today} max={addDays(base.today, 366)} testID="a-week-weekly-date" disabled={wait}
          onChange={next => edit({ picked: next })} /> : null}
      </Group>
      <Footnote text={YW.weeklyNote} />
    </Sheet>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return <View style={s.group}><Txt role="bodyStrong">{label}</Txt>{children}</View>;
}

const s = StyleSheet.create({ group: { gap: t.space.s12 } });
