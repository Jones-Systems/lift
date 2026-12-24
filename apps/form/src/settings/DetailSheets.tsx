// Edit sheets for the onboarding answers shown in Settings. Each one reuses its onboarding question and the
// shared save rule, and sends only the fields the person changed.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Preferences, Profile } from '../api/domain';
import { BodySheet, CoachSheet, InjurySheet } from '../features/account/AccountScreens';
import type { SaveResult, SettingsSlotContext } from '../features/contract';
import { GOALS, TEXT_LIMITS } from '../features/onboarding/model';
import {
  QUESTION, ageAnswer, daysAnswer, equipmentAnswer, experienceAnswer, experienceNoteAnswer, goalsAnswer, minutesAnswer, nameAnswer,
} from '../features/onboarding/questions';
import { useEditSheet } from '../features/shared/edits';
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
    <DetailSheet {...sheet('name', 'a-name-close')} title={QUESTION.name} saved={profile} view={({ name }) => ({ name })} save={saveProfile}
      clean={({ name }) => ({ name: name.trim() })}
      valid={({ name }) => !!name.trim() && name.length <= TEXT_LIMITS.name}>
      {({ name }, change) => nameAnswer(name, (next) => change({ name: next }))}
    </DetailSheet>
    <DetailSheet {...sheet('age', 'a-age-close')} title={QUESTION.age} saved={profile} view={({ age }) => ({ age })} save={saveProfile}>
      {({ age }, change) => <>
        {ageAnswer(age, (next) => change({ age: next }))}
        {age !== null ? <PlainAction label="I’d rather not say" captureId="a-age-clear" chevron={null} onPress={() => change({ age: null })} /> : null}
      </>}
    </DetailSheet>
    <DetailSheet {...sheet('experience', 'a-experience-close')} large title={QUESTION.experience} save={saveProfile}
      saved={profile} view={({ trainingBackground, trainingContext }) => ({ trainingBackground, trainingContext: trainingContext ?? '' })}
      clean={(value) => ({ ...value, trainingContext: value.trainingContext.trim() })}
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
      saved={profile} view={({ goals }) => ({ goals: goals.filter((key) => GOALS.some((goal) => goal.key === key)) })}
      valid={({ goals }) => goals.length > 0}>
      {({ goals }, change) => <>
        <Txt role="body" tone="secondary">{QUESTION.goalsHint}</Txt>
        {goalsAnswer(goals, (next) => change({ goals: next }))}
      </>}
    </DetailSheet>
    <DetailSheet {...sheet('schedule', 'a-schedule-close')} title={QUESTION.schedule} save={savePreferences}
      saved={preferences} view={({ trainingDaysPerWeek, sessionMinutes }) => ({ trainingDaysPerWeek, sessionMinutes })}>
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
    <DetailSheet {...sheet('equipment', 'a-equipment-close')} title={QUESTION.equipment} saved={preferences}
      view={({ equipment }) => ({ equipment })} save={savePreferences}>
      {({ equipment }, change) => equipmentAnswer(equipment, (next) => change({ equipment: next }))}
    </DetailSheet>
    <BodySheet visible={open === 'body'} profile={profile} preferences={preferences} onClose={onClose}
      saveProfile={saveProfile} savePreferences={savePreferences} />
    <InjurySheet visible={open === 'injuries'} profile={profile} onClose={onClose} save={saveProfile} />
    <CoachSheet visible={open === 'coach'} preferences={preferences} onClose={onClose} save={savePreferences} />
  </>;
}

function DetailSheet<V extends object, T extends Profile | Preferences>({ id, closeTestID, visible, title, large, saved, view, clean, valid, save, onClose, reload, children }: {
  id: OwnDetail; closeTestID: string; visible: boolean; title: string; large?: boolean;
  saved: T; view: (saved: T) => V; clean?: (value: V) => V; valid?: (value: V) => boolean;
  save: (changes: NoInfer<Partial<V>>) => Promise<SaveResult<T>>;
  onClose: () => void; reload: () => Promise<void>;
  children: (value: V, change: (next: Partial<V>) => void) => ReactNode;
}) {
  const { value, change, busy, submit, close, notice } = useEditSheet<T, V>({ saved, view, clean, valid, save, onClose, reload });
  return (
    <Sheet visible={visible} large={large} title={title} onClose={close} testID={`a-${id}-sheet`} closeTestID={closeTestID}
      actions={<PrimaryAction label="Save changes" captureId={`a-${id}-save`} disabled={valid ? !valid(value) : false} loading={busy} onPress={submit} />}>
      {notice}
      {children(value, change)}
    </Sheet>
  );
}

const s = StyleSheet.create({ group: { gap: t.space.s12 } });
