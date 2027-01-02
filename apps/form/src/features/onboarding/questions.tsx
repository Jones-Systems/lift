// Onboarding answer controls shared with the Settings edit sheets. Plain render functions without hooks: the caller
// owns the draft, validation and save. onMic is passed only where the caller has a speech port.
import type { Preferences, Profile } from '../../api/domain';
import { freeRelease } from '../../api/client';
import { ChipChoice, ChipSet, ChoiceRow, Choices, StepperField, TextAnswer } from '../shared/ui';
import { DAYS, EQUIPMENT, EXPERIENCE, GOALS, MAX_GOALS, MINUTES, TEXT_LIMITS, type InjuryAnswer } from './model';

export const QUESTION = {
  name: freeRelease ? 'What should Form call you?' : 'What should your coach call you?',
  age: 'How old are you?',
  goals: 'What do you want strength for?',
  goalsHint: 'Pick up to three.',
  experience: 'How much strength training have you done?',
  experienceNote: 'Anything else? Sports, jobs, past programs.',
  worsening: 'Is any of it new, severe or getting worse?',
  schedule: 'How should your plan fit your week?',
  days: 'Days a week',
  minutes: 'Minutes a session',
  equipment: 'Equipment you have',
} as const;

/** DGR-013: the first stepper tap on an empty age starts here. An untouched age shows a dash and is never saved. */
const START_AGE = 40;

export const nameAnswer = (value: string, onChange: (name: string) => void, onMic?: () => void) => (
  <TextAnswer value={value} onChangeText={onChange} testID="a-name-field" micTestID="a-name-mic"
    placeholder="Your name" onMic={onMic} autoComplete="given-name" maxLength={TEXT_LIMITS.name} />
);

export const ageAnswer = (age: number | null, onChange: (age: number) => void) => (
  <StepperField label="Age, years" value={age === null ? '—' : String(age)} testID="a-age-field" focused full
    onStep={(d) => onChange(age === null ? START_AGE : Math.min(120, Math.max(13, age + d)))} />
);

export const goalsAnswer = (goals: readonly string[], onChange: (goals: string[]) => void) => (
  <Choices multi>
    {GOALS.map((g, i) => {
      const on = goals.includes(g.key);
      return (
        <ChoiceRow key={g.key} title={g.title} detail={g.detail} selected={on} multi testID={`a-goal-${i}`}
          disabled={!on && goals.length >= MAX_GOALS} onPress={() => onChange(on ? goals.filter((k) => k !== g.key) : [...goals, g.key])} />
      );
    })}
  </Choices>
);

export const experienceAnswer = (selected: Profile['trainingBackground'] | undefined,
  onChange: (value: NonNullable<Profile['trainingBackground']>) => void) => (
  <Choices>
    {EXPERIENCE.map((e) => (
      <ChoiceRow key={e.value} title={e.title} detail={e.detail} selected={selected === e.value}
        testID={`a-exp-${e.value === 'returning' ? 'some' : e.value}`} onPress={() => onChange(e.value)} />
    ))}
  </Choices>
);

export const experienceNoteAnswer = (value: string, onChange: (note: string) => void, onMic?: () => void) => (
  <TextAnswer spokenLabel={QUESTION.experienceNote} value={value} onChangeText={onChange} placeholder={onMic ? 'Say or type it' : 'Type it'} testID="a-exp-notes"
    onMic={onMic} multiline maxLength={TEXT_LIMITS.trainingContext} />
);

export const worseningAnswer = (selected: InjuryAnswer['worsening'], onChange: (value: NonNullable<InjuryAnswer['worsening']>) => void) => (
  <Choices>
    <ChoiceRow title="No, it’s been like this a while" selected={selected === 'no'} testID="a-check-no" onPress={() => onChange('no')} />
    <ChoiceRow title="Yes" selected={selected === 'yes'} testID="a-check-yes" onPress={() => onChange('yes')} />
    <ChoiceRow title="Not sure" selected={selected === 'unsure'} testID="a-check-unsure" onPress={() => onChange('unsure')} />
  </Choices>
);

export const daysAnswer = (days: Preferences['trainingDaysPerWeek'] | undefined, onChange: (days: number) => void) => (
  <ChipSet label={QUESTION.days}>{DAYS.map((d) => <ChipChoice key={d} label={String(d)} selected={days === d} testID={`a-days-${d}`} onPress={() => onChange(d)} />)}</ChipSet>
);

export const minutesAnswer = (minutes: Preferences['sessionMinutes'] | undefined, onChange: (minutes: number) => void) => (
  <ChipSet label={QUESTION.minutes}>{MINUTES.map((m) => <ChipChoice key={m} label={String(m)} selected={minutes === m} testID={`a-minutes-${m}`} onPress={() => onChange(m)} />)}</ChipSet>
);

/** "Body weight only" and any equipment replace each other. */
export const equipmentAnswer = (equipment: readonly string[], onChange: (equipment: string[]) => void) => (
  <ChipSet>
    {EQUIPMENT.map((e) => {
      const on = equipment.includes(e.key);
      return <ChipChoice key={e.key} label={e.label} selected={on} testID={`a-equipment-${e.key}`}
        onPress={() => onChange(on ? equipment.filter((k) => k !== e.key)
          : e.key === 'bodyweight' ? [e.key] : [...equipment.filter((k) => k !== 'bodyweight'), e.key])} />;
    })}
  </ChipSet>
);
