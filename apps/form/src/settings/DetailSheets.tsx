// Edit sheets for the onboarding answers shown in Settings. Each one reuses its onboarding question and the Account
// sheets' save handling, and sends only the fields the person changed.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Preferences, Profile } from '../api/domain';
import { BodySheet, CoachSheet, InjurySheet, useSheetSave } from '../features/account/AccountScreens';
import type { SaveResult, SettingsSlotContext } from '../features/contract';
import { GOALS, TEXT_LIMITS, parseInjury } from '../features/onboarding/model';
import {
  QUESTION, ageAnswer, daysAnswer, equipmentAnswer, experienceAnswer, experienceNoteAnswer, goalsAnswer, minutesAnswer, nameAnswer,
} from '../features/onboarding/questions';
import { t } from '../features/shared/tokens';
import { PlainAction, PrimaryAction, Sheet, Txt } from '../features/shared/ui';

type OwnDetail = 'name' | 'age' | 'experience' | 'goals' | 'schedule' | 'equipment';
/** Body details, injuries and coach style reuse the Account page's own sheets. */
export type Detail = OwnDetail | 'body' | 'injuries' | 'coach';

export function DetailSheets({ open, profile, preferences, onClose, saveProfile, savePreferences, reload }: {
  open: Detail | null; profile: Profile; preferences: Preferences; onClose: () => void;
} & Pick<SettingsSlotContext, 'saveProfile' | 'savePreferences' | 'reload'>) {
  const sheet = (id: OwnDetail, closeTestID: string) => ({ id, closeTestID, visible: open === id, onClose, reload });
  return <>
    <DetailSheet {...sheet('name', 'a-name-close')} title={QUESTION.name} saved={{ name: profile.name }} save={saveProfile}
      clean={(changes) => ({ name: changes.name?.trim() })}
      valid={({ name }) => !!name.trim() && name.length <= TEXT_LIMITS.name}>
      {({ name }, change) => nameAnswer(name, (next) => change({ name: next }))}
    </DetailSheet>
    <DetailSheet {...sheet('age', 'a-age-close')} title={QUESTION.age} saved={{ age: profile.age }} save={saveProfile}>
      {({ age }, change) => <>
        {ageAnswer(age, (next) => change({ age: next }))}
        {age !== null ? <PlainAction label="I’d rather not say" captureId="a-age-clear" chevron={null} onPress={() => change({ age: null })} /> : null}
      </>}
    </DetailSheet>
    <DetailSheet {...sheet('experience', 'a-experience-close')} large title={QUESTION.experience} save={saveProfile}
      saved={{ trainingBackground: profile.trainingBackground, trainingContext: profile.trainingContext ?? '' }}
      clean={(changes) => changes.trainingContext === undefined ? changes : { ...changes, trainingContext: changes.trainingContext.trim() }}
      valid={({ trainingContext }) => trainingContext.length <= TEXT_LIMITS.trainingContext}>
      {({ trainingBackground, trainingContext }, change) => <>
        {experienceAnswer(trainingBackground, (next) => change({ trainingBackground: next }))}
        <View style={s.group}>
          <Txt role="meta" tone="secondary">{QUESTION.experienceNote}</Txt>
          {experienceNoteAnswer(trainingContext, (next) => change({ trainingContext: next }))}
        </View>
      </>}
    </DetailSheet>
    <DetailSheet {...sheet('goals', 'a-goals-close')} large title={QUESTION.goals} save={saveProfile}
      // An answer this version cannot show must not use up one of the three choices.
      saved={{ goals: profile.goals.filter((key) => GOALS.some((goal) => goal.key === key)) }}
      valid={({ goals }) => goals.length > 0}>
      {({ goals }, change) => <>
        <Txt role="body" tone="secondary">{QUESTION.goalsHint}</Txt>
        {goalsAnswer(goals, (next) => change({ goals: next }))}
      </>}
    </DetailSheet>
    <DetailSheet {...sheet('schedule', 'a-schedule-close')} title={QUESTION.schedule} save={savePreferences}
      saved={{ trainingDaysPerWeek: preferences.trainingDaysPerWeek, sessionMinutes: preferences.sessionMinutes }}>
      {({ trainingDaysPerWeek, sessionMinutes }, change) => <>
        <View style={s.group}>
          <Txt role="bodyStrong">{QUESTION.days}</Txt>
          {daysAnswer(trainingDaysPerWeek, (next) => change({ trainingDaysPerWeek: next }))}
        </View>
        <View style={s.group}>
          <Txt role="bodyStrong">{QUESTION.minutes}</Txt>
          {minutesAnswer(sessionMinutes, (next) => change({ sessionMinutes: next }))}
        </View>
      </>}
    </DetailSheet>
    <DetailSheet {...sheet('equipment', 'a-equipment-close')} title={QUESTION.equipment} saved={{ equipment: preferences.equipment }} save={savePreferences}>
      {({ equipment }, change) => equipmentAnswer(equipment, (next) => change({ equipment: next }))}
    </DetailSheet>
    <BodySheet visible={open === 'body'} profile={profile} preferences={preferences} onClose={onClose}
      saveProfile={saveProfile} savePreferences={savePreferences} />
    <InjurySheet visible={open === 'injuries'} answer={parseInjury(profile.injuryHistory)} onClose={onClose} save={saveProfile} />
    <CoachSheet visible={open === 'coach'} preferences={preferences} onClose={onClose} save={savePreferences} />
  </>;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function DetailSheet<V extends object, T extends V | Profile | Preferences>({ id, closeTestID, visible, title, large, saved, clean, valid, save, onClose, reload, children }: {
  id: OwnDetail; closeTestID: string; visible: boolean; title: string; large?: boolean;
  saved: V;
  /** Matches the server's own trimming, so an unchanged answer is recognized. */
  clean?: (changes: Partial<V>) => Partial<V>;
  valid?: (value: V) => boolean;
  save: (changes: NoInfer<Partial<V>>) => Promise<SaveResult<T>>;
  onClose: () => void; reload: () => Promise<void>;
  children: (value: V, change: (next: Partial<V>) => void) => ReactNode;
}) {
  const [draft, setDraft] = useState<Partial<V>>({});
  const value: V = { ...saved, ...draft };
  const latest = useRef({ draft, visible });
  latest.current = { draft, visible };
  const submitted = useRef<Partial<V> | null>(null);
  const unconfirmed = useRef(false);
  const close = () => {
    // The dismissed save may still have reached the account, so show what is really stored.
    if (unconfirmed.current) { unconfirmed.current = false; void reload(); }
    setDraft({}); reset(); onClose();
  };
  // An answer edited while its save was in flight stays open for another save, as in onboarding.
  const { busy, run, notice, reset } = useSheetSave<T>(() => {
    if (latest.current.visible && latest.current.draft === submitted.current) close();
  });
  // A result that arrived after the sheet closed must not greet the next edit.
  useEffect(() => { if (visible) reset(); }, [visible]);

  const settle = (result: SaveResult<T>, changes: Partial<V>): SaveResult<T> => {
    unconfirmed.current = result.status === 'unknown';
    if (result.status === 'unknown') {
      if (!latest.current.visible) { unconfirmed.current = false; void reload(); }
      return { status: 'unknown', retry: async () => settle(await result.retry(), changes) };
    }
    // Retrying a save that did land comes back as stale; the account already holds this answer.
    if (result.status === 'stale' && Object.entries(changes).every(([key, item]) => same((result.latest as Record<string, unknown>)[key], item))) {
      return { status: 'saved', value: result.latest };
    }
    return result;
  };
  const submit = () => {
    const cleaned: Partial<V> = clean ? clean(draft) : draft;
    // While an earlier save is unconfirmed, `saved` may be out of date, so an answer changed back is still sent.
    const changes = Object.fromEntries(Object.entries(cleaned)
      .filter(([key, item]) => item !== undefined && (unconfirmed.current || !same(item, saved[key as keyof V])))) as Partial<V>;
    if (!Object.keys(changes).length) { close(); return; }
    submitted.current = draft;
    void run(async () => settle(await save(changes), changes));
  };

  return (
    <Sheet visible={visible} large={large} title={title} onClose={close} testID={`a-${id}-sheet`} closeTestID={closeTestID}
      actions={<PrimaryAction label="Save changes" captureId={`a-${id}-save`} disabled={valid ? !valid(value) : false} loading={busy} onPress={submit} />}>
      {notice}
      {children(value, (next) => setDraft((current) => ({ ...current, ...next })))}
    </Sheet>
  );
}

const s = StyleSheet.create({ group: { gap: t.space.s12 } });
