// Settings direct-edit sheets: every Profile and Training row in Settings opens its own editor over the current screen,
// so nothing falls through to Account. The shell renders all of them at once (`visible` toggles) so the native exit
// animation plays. Saves go through the revision-guarded writers; a sheet closes only when the server acknowledged.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Account, Plan, Preferences, Profile, ScheduleTemplateEntry, ScheduleTime, ScheduleWeekday } from '../../api/domain';
import { LoadingSkeleton } from '../../variants/a/components';
import { parseInjury, EQUIPMENT, EXPERIENCE, GOALS, MAX_GOALS, MINUTES } from '../onboarding/model';
import type { SaveResult, SettingsEditTarget, SettingsSlotContext } from '../contract';
import type { AcknowledgedChange, ScheduleController, ScheduleResult } from '../schedule/controller';
import { SC } from '../schedule/copy';
import { formatTime } from '../schedule/dates';
import { useReceiptAfterDismiss, useSchedule } from '../schedule/useSchedule';
import { weekdayLong } from '../schedule/today';
import { useBusy } from '../shared/commands';
import { COPY, errorCopy } from '../shared/copy';
import { haptic } from '../shared/motion';
import { Entrance } from '../shared/motionPrimitives';
import { t } from '../shared/tokens';
import {
  ChipChoice, ChipSet, ChoiceRow, Choices, Footnote, InlineStatus, Notice, PlainAction, PrimaryAction, Segmented, Shake, Sheet,
  TextAnswer, Txt,
} from '../shared/ui';
import { BodySheet, CoachSheet, InjurySheet } from './AccountScreens';

export type ShellEditTarget = Exclude<SettingsEditTarget, 'cues'>;
type SaveProfile = SettingsSlotContext['saveProfile'];
type SavePreferences = SettingsSlotContext['savePreferences'];

const UNCONFIRMED = 'The result could not be confirmed. Retry this same action without changing it.';
const DAYS_SAVED_UNCONFIRMED = 'Your days are saved. We couldn’t confirm the session length. Try again sends the same change.';
const DAYS_SAVED_FAILED = 'Your days are saved. Session length didn’t save.';
const DAYS_SAVED_STALE = 'Your days are saved. Session length changed on another device. We’ve loaded the latest, so check it and save again.';

/** A save notice eases in (a fade under Reduce Motion) each time its message changes, so a new outcome reads as new. */
function SaveNotice({ kind, text, retry, testID, retryID }: {
  kind: 'info' | 'error' | 'warning'; text: string; retry?: () => void; testID?: string; retryID?: string;
}) {
  return (
    <Entrance key={text} from="up">
      <Notice kind={kind} text={text} announce captureId={testID}
        action={retry ? { label: SC.tryAgain, captureId: retryID, onPress: retry } : null} />
    </Entrance>
  );
}

/* ---------------- shared save handling ---------------- */

type Banner = { kind: 'info' | 'error' | 'warning'; text: string; retry?: () => void } | null;

/**
 * Result handling of every edit sheet: saved closes (with a success haptic), stale reloads the fields from the latest
 * value (`onStale`), unknown keeps the SAME retry, failed shows the server's copy. `savedLine` names what is still saved,
 * so a failed or unconfirmed save never leaves the person guessing which value the account holds.
 */
function useEditSave<T>(close: () => void, onStale: () => void, savedLine?: () => string | null) {
  const withSaved = (text: string) => { const line = savedLine?.(); return line ? `${text} ${line}` : text; };
  const { busy, run: single } = useBusy();
  const [banner, setBanner] = useState<Banner>(null);
  const run = (attempt: () => Promise<SaveResult<T>>): Promise<void> => single(async () => {
    setBanner(null);
    const result = await attempt();
    if (result.status === 'saved') { haptic('success'); close(); }
    else if (result.status === 'stale') { onStale(); setBanner({ kind: 'info', text: COPY.stale }); }
    else if (result.status === 'unknown') {
      // The writer's own retry closure resends the exact payload, revision and key; it is never rebuilt from the draft.
      setBanner({ kind: 'warning', text: withSaved(UNCONFIRMED), retry: () => void run(result.retry) });
    } else { haptic('error'); setBanner({ kind: 'error', text: withSaved(errorCopy(result.error)) }); }
  });
  const notice = banner ? <SaveNotice kind={banner.kind} text={banner.text} retry={banner.retry} /> : null;
  return { busy, run, notice, clear: () => setBanner(null) };
}

const sheetIds = (target: ShellEditTarget) => ({
  testID: `a-edit-${target}-sheet`, closeTestID: `a-edit-${target}-close`, saveID: `a-edit-${target}-save`,
});

function SaveAction({ id, disabled, loading, onPress }: { id: string; disabled?: boolean; loading?: boolean; onPress: () => void }) {
  return <PrimaryAction label="Save changes" captureId={id} disabled={disabled} loading={loading} onPress={onPress} />;
}

type ProfileSheetProps = { visible: boolean; profile: Profile; onClose: () => void; save: SaveProfile };

/* ---------------- Name ---------------- */

export function NameSheet({ visible, profile, onClose, save }: ProfileSheetProps) {
  const ids = sheetIds('name');
  const [draft, setDraft] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const reset = () => { setDraft(null); setAttempted(false); };
  const close = () => { reset(); onClose(); };
  const { busy, run, notice, clear } = useEditSave<Profile>(close, () => { reset(); },
    () => (profile.name.trim() ? `Your saved name is still “${profile.name}”.` : null));
  const value = draft ?? profile.name;
  const trimmed = value.trim();
  const error = attempted && !trimmed ? 'Enter a name.' : null;
  // Save and the keyboard's return key share one path: a refused submit shakes the field once and says why.
  const submit = () => {
    if (busy || trimmed === profile.name) return;
    if (!trimmed) { setAttempted(true); setRefusals(count => count + 1); return; }
    void run(() => save({ name: trimmed }));
  };
  return (
    <Sheet visible={visible} title="What should we call you?" onClose={() => { clear(); close(); }} testID={ids.testID}
      closeTestID={ids.closeTestID}
      actions={<SaveAction id={ids.saveID} disabled={trimmed === profile.name} loading={busy} onPress={submit} />}>
      {notice}
      <Shake trigger={refusals || null}>
        <TextAnswer label="Name" value={value} onChangeText={text => { setDraft(text); setAttempted(false); }} maxLength={100}
          autoCapitalize="words" testID="a-edit-name-field" errorMessage={error} onSubmitEditing={submit} />
      </Shake>
    </Sheet>
  );
}

/* ---------------- Age ---------------- */

export const AGE_MIN = 13;
export const AGE_MAX = 120;
export const parseAge = (text: string): number | null => {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const age = Number(text.trim());
  return age >= AGE_MIN && age <= AGE_MAX ? age : null;
};

export function AgeSheet({ visible, profile, onClose, save }: ProfileSheetProps) {
  const ids = sheetIds('age');
  const [draft, setDraft] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const reset = () => { setDraft(null); setAttempted(false); };
  const close = () => { reset(); onClose(); };
  const { busy, run, notice, clear } = useEditSave<Profile>(close, () => { reset(); },
    () => (profile.age === null ? 'Your age is still not set.' : `Your saved age is still ${profile.age}.`));
  const saved = profile.age === null ? '' : String(profile.age);
  const value = draft ?? saved;
  const age = parseAge(value);
  const error = attempted && age === null ? `Enter an age from ${AGE_MIN} to ${AGE_MAX}.` : null;
  const submit = () => {
    if (busy || value.trim() === saved) return;
    if (age === null) { setAttempted(true); setRefusals(count => count + 1); return; }
    void run(() => save({ age }));
  };
  return (
    <Sheet visible={visible} title="Your age" onClose={() => { clear(); close(); }} testID={ids.testID} closeTestID={ids.closeTestID}
      actions={(
        <>
          <SaveAction id={ids.saveID} disabled={value.trim() === saved} loading={busy} onPress={submit} />
          <PlainAction label="I’d rather not say" captureId="a-edit-age-skip" chevron={null} placement="centered" disabled={busy || profile.age === null}
            onPress={() => void run(() => save({ age: null }))} />
        </>
      )}>
      {notice}
      <Shake trigger={refusals || null}>
        <TextAnswer label="Age" value={value} onChangeText={text => { setDraft(text.replace(/[^\d]/g, '')); setAttempted(false); }}
          keyboardType="number-pad" maxLength={3} testID="a-edit-age-field" errorMessage={error} onSubmitEditing={submit} />
      </Shake>
      <Footnote text="You can leave this unset." />
    </Sheet>
  );
}

/* ---------------- Experience ---------------- */

export function ExperienceSheet({ visible, profile, onClose, save }: ProfileSheetProps) {
  const ids = sheetIds('experience');
  const [draft, setDraft] = useState<Profile['trainingBackground'] | undefined>(undefined);
  const reset = () => setDraft(undefined);
  const close = () => { reset(); onClose(); };
  const { busy, run, notice, clear } = useEditSave<Profile>(close, reset);
  const selected = draft === undefined ? profile.trainingBackground : draft;
  return (
    <Sheet visible={visible} title="How much have you trained?" onClose={() => { clear(); close(); }} testID={ids.testID}
      closeTestID={ids.closeTestID}
      actions={<SaveAction id={ids.saveID} disabled={selected === null || selected === profile.trainingBackground} loading={busy}
        onPress={() => { if (selected !== null) void run(() => save({ trainingBackground: selected })); }} />}>
      {notice}
      <Choices>
        {EXPERIENCE.map(item => <ChoiceRow key={item.value} testID={`a-edit-experience-${item.value}`} title={item.title}
          detail={item.detail} selected={selected === item.value} disabled={busy} onPress={() => setDraft(item.value)} />)}
      </Choices>
    </Sheet>
  );
}

/* ---------------- Goals ---------------- */

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

export function GoalsSheet({ visible, profile, onClose, save }: ProfileSheetProps) {
  const ids = sheetIds('goals');
  const saved = profile.goals.filter(goal => GOALS.some(item => item.key === goal)).slice(0, MAX_GOALS);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const [refused, setRefused] = useState(false);
  const [emptyRefusals, setEmptyRefusals] = useState(0);
  const reset = () => { setDraft(null); setAttempted(false); setRefused(false); };
  const close = () => { reset(); onClose(); };
  const { busy, run, notice, clear } = useEditSave<Profile>(close, reset);
  const picked = draft ?? saved;
  const error = attempted && picked.length === 0 ? 'Pick at least one goal.' : null;
  const toggle = (key: string) => {
    setAttempted(false);
    if (picked.includes(key)) { setRefused(false); setDraft(picked.filter(goal => goal !== key)); return; }
    if (picked.length >= MAX_GOALS) { setRefused(true); setRefusals(count => count + 1); return; }
    setRefused(false);
    setDraft([...picked, key]);
  };
  return (
    <Sheet visible={visible} large title="What are you training for?" onClose={() => { clear(); close(); }} testID={ids.testID}
      closeTestID={ids.closeTestID}
      actions={<SaveAction id={ids.saveID} disabled={sameSet(picked, saved) && picked.length > 0} loading={busy} onPress={() => {
        if (picked.length === 0) { setAttempted(true); setEmptyRefusals(count => count + 1); return; }
        void run(() => save({ goals: picked }));
      }} />}>
      {notice}
      <Txt role="meta" tone="secondary" testID="a-edit-goals-count">{`${picked.length} of ${MAX_GOALS} picked`}</Txt>
      <Choices>
        {GOALS.map(goal => {
          const on = picked.includes(goal.key);
          // A refused fourth pick is a no-op: no selection haptic, only the note below.
          return <ChoiceRow key={goal.key} multi testID={`a-edit-goals-${goal.key}`} title={goal.title} detail={goal.detail}
            selected={on} silent={!on && picked.length >= MAX_GOALS} onPress={() => toggle(goal.key)} />;
        })}
      </Choices>
      <Shake trigger={refusals} testID="a-edit-goals-limit-shake">
        {refused ? <InlineStatus tone="info" message="You can pick up to 3. Deselect one first." testID="a-edit-goals-limit" /> : null}
      </Shake>
      <Shake trigger={emptyRefusals || null}>
        {error ? <InlineStatus tone="error" message={error} testID="a-edit-goals-error" /> : null}
      </Shake>
    </Sheet>
  );
}

/* ---------------- Equipment ---------------- */

const BODYWEIGHT = 'bodyweight';

export function toggleEquipment(current: readonly string[], key: string): string[] {
  if (current.includes(key)) return current.filter(item => item !== key);
  if (key === BODYWEIGHT) return [BODYWEIGHT];
  return [...current.filter(item => item !== BODYWEIGHT), key];
}

export function EquipmentSheet({ visible, preferences, onClose, save }: {
  visible: boolean; preferences: Preferences; onClose: () => void; save: SavePreferences;
}) {
  const ids = sheetIds('equipment');
  const [draft, setDraft] = useState<string[] | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const reset = () => { setDraft(null); setAttempted(false); };
  const close = () => { reset(); onClose(); };
  const { busy, run, notice, clear } = useEditSave<Preferences>(close, reset);
  const picked = draft ?? preferences.equipment;
  const error = attempted && picked.length === 0 ? 'Pick at least one, or Body weight only.' : null;
  return (
    <Sheet visible={visible} title="What equipment do you have?" onClose={() => { clear(); close(); }} testID={ids.testID}
      closeTestID={ids.closeTestID}
      actions={<SaveAction id={ids.saveID} disabled={sameSet(picked, preferences.equipment) && picked.length > 0} loading={busy} onPress={() => {
        if (picked.length === 0) { setAttempted(true); setRefusals(count => count + 1); return; }
        void run(() => save({ equipment: picked }));
      }} />}>
      {notice}
      <ChipSet>
        {EQUIPMENT.map(item => <ChipChoice key={item.key} testID={`a-edit-equipment-${item.key}`} label={item.label}
          selected={picked.includes(item.key)} onPress={() => { setAttempted(false); setDraft(toggleEquipment(picked, item.key)); }} />)}
      </ChipSet>
      <Shake trigger={refusals || null}>
        {error ? <InlineStatus tone="error" message={error} testID="a-edit-equipment-error" /> : null}
      </Shake>
      <Footnote text="Form uses this when it builds or changes a plan. Your saved plans stay as they are." />
    </Sheet>
  );
}

/* ---------------- Weekly schedule ---------------- */

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const satisfies readonly ScheduleWeekday[];
const BANDS = [
  { value: 'any', label: SC.timeAny }, { value: 'morning', label: SC.timeMorning },
  { value: 'afternoon', label: SC.timeAfternoon }, { value: 'evening', label: SC.timeEvening },
] as const;
type Band = (typeof BANDS)[number]['value'];

/** Draft of the weekly sheet: the chosen days with their plan and time. */
export type WeeklyDraft = Readonly<{ entries: Readonly<Record<number, { planId: string; time?: ScheduleTime }>>; minutes: number }>;

const entryTime = (time: ScheduleTime | undefined): ScheduleTime => time ?? { kind: 'any' };
const timeKey = (time: ScheduleTime | undefined) => { const value = entryTime(time); return value.kind === 'exact' ? `exact:${value.at}` : value.kind; };

/** The template a draft saves: one entry per chosen weekday, 'any' time left off. */
export function draftTemplate(draft: WeeklyDraft): ScheduleTemplateEntry[] {
  return WEEKDAYS.filter(day => draft.entries[day]).map((weekday): ScheduleTemplateEntry => {
    const entry = draft.entries[weekday];
    return { weekday, planId: entry.planId, ...(entry.time && entry.time.kind !== 'any' ? { time: entry.time } : {}) };
  });
}

export const templateSignature = (template: readonly ScheduleTemplateEntry[]): string => JSON.stringify([...template]
  .sort((a, b) => a.weekday - b.weekday).map(entry => [entry.weekday, entry.planId, timeKey(entry.time)]));

/** The draft a sheet opens with: the loaded template plus the saved session length. */
export function openWeeklyDraft(template: readonly ScheduleTemplateEntry[], minutes: number): WeeklyDraft {
  const entries: Record<number, { planId: string; time?: ScheduleTime }> = {};
  for (const entry of template) entries[entry.weekday] = { planId: entry.planId, ...(entry.time ? { time: entry.time } : {}) };
  return { entries, minutes };
}

/** The plan a newly chosen day starts with: the one used most in the current template, else the active plan. */
export function defaultPlanId(template: readonly ScheduleTemplateEntry[], plans: readonly Plan[]): string | null {
  const counts = new Map<string, number>();
  for (const entry of template) counts.set(entry.planId, (counts.get(entry.planId) ?? 0) + 1);
  let best: string | null = null;
  for (const [planId, count] of counts) if (!best || count > (counts.get(best) ?? 0)) best = planId;
  return best ?? plans[0]?.id ?? null;
}

/** The part of day every chosen day shares; null when they differ or any is an exact time. */
export function sharedBand(draft: WeeklyDraft): Band | null {
  const days = Object.values(draft.entries);
  if (days.length === 0) return null;
  const keys = new Set(days.map(entry => timeKey(entry.time)));
  if (keys.size !== 1) return null;
  const [only] = [...keys];
  return only.startsWith('exact:') ? null : only as Band;
}

export function WeeklyScheduleSheet({ visible, preferences, plans, schedule, savePreferences, onClose, onAcknowledged }: {
  visible: boolean; preferences: Preferences; plans: Plan[]; schedule?: ScheduleController; savePreferences: SavePreferences;
  onClose: () => void; onAcknowledged: (receipt: AcknowledgedChange) => void;
}) {
  const ids = sheetIds('schedule');
  const snapshot = useSchedule(schedule);
  const week = snapshot.view.status === 'ready' ? snapshot.view.value : null;
  const [draft, setDraft] = useState<WeeklyDraft | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const [banner, setBanner] = useState<Banner>(null);
  /** Set once the template write was acknowledged, so a retry of the session length never resends it. */
  const [templateDone, setTemplateDone] = useState<AcknowledgedChange | null>(null);
  const { busy, run } = useBusy();
  const { hold, release } = useReceiptAfterDismiss(onAcknowledged);

  const current = week ? openWeeklyDraft(week.template, preferences.sessionMinutes) : null;
  const value = draft ?? current;
  const reset = () => { setDraft(null); setAttempted(false); setBanner(null); setTemplateDone(null); };
  const close = () => { reset(); onClose(); };

  const choosable = plans.filter(plan => !plan.archived);
  const planName = (planId: string) => plans.find(plan => plan.id === planId)?.name ?? 'Plan';
  const days = value ? WEEKDAYS.filter(day => value.entries[day]) : [];
  const band = value ? sharedBand(value) : null;
  const anyExact = value ? Object.values(value.entries).some(entry => entry.time?.kind === 'exact') : false;
  const templateChanged = !!(week && value) && templateSignature(draftTemplate(value)) !== templateSignature(week.template);
  const prefsChanged = !!value && (days.length !== preferences.trainingDaysPerWeek || value.minutes !== preferences.sessionMinutes);
  const changed = templateChanged || prefsChanged;

  const update = (next: WeeklyDraft) => { setAttempted(false); setBanner(null); setDraft(next); };
  const toggleDay = (weekday: ScheduleWeekday) => {
    if (!value || !week) return;
    const entries = { ...value.entries };
    if (entries[weekday]) delete entries[weekday];
    else {
      const planId = defaultPlanId(draftTemplate(value).length ? draftTemplate(value) : week.template, choosable);
      if (!planId) return;
      const time = band && band !== 'any' ? { kind: band } as ScheduleTime : undefined;
      entries[weekday] = { planId, ...(time ? { time } : {}) };
    }
    update({ ...value, entries });
  };
  const setPlan = (weekday: ScheduleWeekday, planId: string) => {
    if (!value) return;
    update({ ...value, entries: { ...value.entries, [weekday]: { ...value.entries[weekday], planId } } });
  };
  const setBand = (next: Band) => {
    if (!value) return;
    const entries: Record<number, { planId: string; time?: ScheduleTime }> = {};
    for (const day of days) entries[day] = { planId: value.entries[day].planId, ...(next === 'any' ? {} : { time: { kind: next } as ScheduleTime }) };
    update({ ...value, entries });
  };

  const finish = (receipt: AcknowledgedChange | null) => {
    haptic('success');
    if (receipt) hold(receipt);
    close();
  };
  /**
   * The second write. Every outcome after an acknowledged template says the days are saved; an unknown keeps the
   * writer's exact retry (and the retry's own retry), so a confirmed template is never resent.
   */
  const settlePreferences = (result: SaveResult<Preferences>, receipt: AcknowledgedChange | null) => {
    if (result.status === 'saved') { finish(receipt); return; }
    if (receipt) setTemplateDone(receipt);
    if (result.status === 'unknown') {
      setBanner({ kind: 'warning', text: receipt ? DAYS_SAVED_UNCONFIRMED : UNCONFIRMED,
        retry: () => void run(async () => settlePreferences(await result.retry(), receipt)) });
    } else if (result.status === 'stale') {
      // Load the latest session length from the writer's answer; the chosen days stay (they may already be saved).
      if (value) setDraft({ ...value, minutes: result.latest.sessionMinutes });
      setBanner({ kind: 'info', text: receipt ? DAYS_SAVED_STALE : COPY.stale });
    } else {
      haptic('error');
      setBanner({ kind: 'error', text: receipt ? DAYS_SAVED_FAILED : errorCopy(result.error), retry: () => void run(() => sendPreferences(receipt)) });
    }
  };
  const sendPreferences = async (receipt: AcknowledgedChange | null): Promise<void> => {
    if (!value) return;
    if (!prefsChanged) { finish(receipt); return; }
    settlePreferences(await savePreferences({ trainingDaysPerWeek: days.length, sessionMinutes: value.minutes }), receipt);
  };
  /** The first write's outcome. Unknown keeps the controller's held retry, however many times it stays unconfirmed. */
  const settleTemplate = async (result: ScheduleResult): Promise<void> => {
    if (!schedule) return;
    if (result.status === 'saved') { setTemplateDone(result.receipt); await sendPreferences(result.receipt); return; }
    if (result.status === 'unknown') {
      setBanner({ kind: 'warning', text: SC.weeklyUnknown, retry: () => void run(async () => settleTemplate(await schedule.retry())) });
      return;
    }
    if (result.status === 'stale') { setDraft(null); setBanner({ kind: 'info', text: SC.stale }); return; }
    haptic('error');
    setBanner({ kind: 'error', text: result.status === 'failed' ? errorCopy(result.error) : SC.genericFailure });
  };
  const save = (): Promise<void> => run(async () => {
    if (!value || !week || !schedule) return;
    setBanner(null);
    if (days.length === 0) { setAttempted(true); setRefusals(count => count + 1); return; }
    if (!templateChanged || templateDone) { await sendPreferences(templateDone); return; }
    await settleTemplate(await schedule.submit({ scope: 'weekly', template: draftTemplate(value), previous: week.template }));
  });

  let body: ReactNode;
  if (!schedule || snapshot.view.status === 'error') {
    body = <InlineStatus tone="error" message={SC.loadFailed} testID="a-edit-schedule-error"
      onRetry={schedule ? () => schedule.refresh() : undefined} />;
  } else if (!value || snapshot.view.status === 'loading') {
    body = <LoadingSkeleton />;
  } else {
    body = (
      <>
        <Txt role="sectionTitle" accessibilityRole="header">Training days</Txt>
        <Choices>
          {WEEKDAYS.map(weekday => {
            const entry = value.entries[weekday];
            const time = entry ? formatTime(entry.time) : null;
            return <ChoiceRow key={weekday} multi testID={`a-edit-schedule-day-${weekday}`} title={weekdayLong(weekday)}
              detail={entry ? [planName(entry.planId), time].filter(Boolean).join(' · ') : null}
              selected={!!entry} onPress={() => toggleDay(weekday)} />;
          })}
        </Choices>
        <Shake trigger={refusals || null}>
          {attempted && days.length === 0 ? <InlineStatus tone="error" message="Pick at least one day." testID="a-edit-schedule-days-error" /> : null}
        </Shake>
        {choosable.length > 1 && days.length > 0 ? (
          <View style={s.block}>
            <Txt role="sectionTitle" accessibilityRole="header">Plan for each day</Txt>
            {days.map(weekday => (
              <View key={weekday} style={s.planRow}>
                <Txt role="bodyStrong">{weekdayLong(weekday)}</Txt>
                <ChipSet>
                  {choosable.map(plan => <ChipChoice key={plan.id} testID={`a-edit-schedule-plan-${weekday}-${plan.id}`}
                    label={plan.name} selected={value.entries[weekday].planId === plan.id} onPress={() => setPlan(weekday, plan.id)} />)}
                </ChipSet>
              </View>
            ))}
          </View>
        ) : null}
        <View style={s.block}>
          <Txt role="sectionTitle" accessibilityRole="header">Usual time</Txt>
          <Segmented testID="a-edit-schedule-time" items={BANDS} selected={band} onSelect={setBand} />
          {days.length > 0 && band === null && !anyExact ? <Txt role="meta" tone="secondary">Varies by day</Txt> : null}
          {anyExact ? <Footnote text="Applies to every training day and replaces exact times." /> : null}
        </View>
        <View style={s.block}>
          <Txt role="sectionTitle" accessibilityRole="header">Session length</Txt>
          <Segmented testID="a-edit-schedule-minutes" items={MINUTES.map(minutes => ({ value: String(minutes), label: String(minutes) }))}
            selected={String(value.minutes)} onSelect={next => update({ ...value, minutes: Number(next) })} />
          <Footnote text="Used when you create a new plan." />
        </View>
      </>
    );
  }

  return (
    <Sheet visible={visible} large title="Weekly schedule" onClose={close} testID={ids.testID} closeTestID={ids.closeTestID}
      onDismissed={release}
      actions={<SaveAction id={ids.saveID} disabled={!value || !week || !changed} loading={busy} onPress={() => void save()} />}>
      {banner ? <SaveNotice kind={banner.kind} text={banner.text} retry={banner.retry} testID="a-edit-schedule-notice"
        retryID="a-edit-schedule-retry" /> : null}
      {body}
    </Sheet>
  );
}

const s = StyleSheet.create({
  block: { gap: t.space.s12, marginTop: t.space.s16 },
  planRow: { gap: t.space.s8 },
});

/* ---------------- the shell's set ---------------- */

/** The account sheets live where motion is not loaded; the shell set supplies their saved haptic. */
const savedHaptic = () => haptic('success');

/** Every sheet rendered at once, so the native exit animation plays when `target` clears. */
export function ShellEditSheets({ target, account, plans, schedule, savePreferences, saveProfile, onClose, onScheduleAcknowledged }: {
  target: ShellEditTarget | null; account: Account; plans: Plan[]; schedule?: ScheduleController;
  savePreferences: SavePreferences; saveProfile: SaveProfile;
  onClose(): void; onScheduleAcknowledged(receipt: AcknowledgedChange): void;
}) {
  const { profile, preferences } = account;
  return (
    <>
      <NameSheet visible={target === 'name'} profile={profile} onClose={onClose} save={saveProfile} />
      <AgeSheet visible={target === 'age'} profile={profile} onClose={onClose} save={saveProfile} />
      <ExperienceSheet visible={target === 'experience'} profile={profile} onClose={onClose} save={saveProfile} />
      <GoalsSheet visible={target === 'goals'} profile={profile} onClose={onClose} save={saveProfile} />
      <EquipmentSheet visible={target === 'equipment'} preferences={preferences} onClose={onClose} save={savePreferences} />
      <WeeklyScheduleSheet visible={target === 'schedule'} preferences={preferences} plans={plans} schedule={schedule}
        savePreferences={savePreferences} onClose={onClose} onAcknowledged={onScheduleAcknowledged} />
      <CoachSheet visible={target === 'coach'} preferences={preferences} onClose={onClose} save={savePreferences} onSaved={savedHaptic} />
      <BodySheet visible={target === 'body'} profile={profile} preferences={preferences} onClose={onClose}
        saveProfile={saveProfile} savePreferences={savePreferences} onSaved={savedHaptic} />
      <InjurySheet visible={target === 'workAround'} answer={parseInjury(profile.injuryHistory)} onClose={onClose} save={saveProfile}
        onSaved={savedHaptic} />
    </>
  );
}
