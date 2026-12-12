import { tokens as v3 } from '../../features/shared/editions.tokens';
import { View } from 'react-native';
import { loadLabel } from '../../features/training/model';
import type { IntakeProps, Profile, SceneProps } from '../contract';
import { Type } from '../kit';
import { Choices, Feedback, NameField } from './Choices';
import {
  areas, countLabel, dayNames, equipment, experience, goals, suggestDays, units, workoutSize, type Question,
} from './model';
import type { PageContent } from './Page';
import { WeekStrip, WeekTotal } from './Week';

const goalPose: Record<Profile['goal'], SceneProps['movement']> = {
  everyday: 'hinge', strength: 'squat', consistency: 'stand', balance: 'split',
};

const routines = [2, 3, 4, 5] as const;
const lengths = [10, 20, 35] as const;

type QuestionProps = Pick<IntakeProps, 'profile' | 'update' | 'plan' | 'design'> & {
  today: Date;
  editing: boolean;
  next(): void;
};

export function questionPage(step: Question | 'name', {
  profile, update, plan, design: { theme }, next, editing, today,
}: QuestionProps): PageContent {
  const primary = { label: editing ? 'Done' : 'Continue', onPress: next };
  const patch = (changes: Partial<Profile>) => update({ ...profile, ...changes });
  const { days, minutes, unit, avoid } = profile;
  const first = plan.moves[0];
  const loaded = plan.moves.find(move => move.weighted);
  const paused = avoid === 'pause';
  const choice = { theme, testID: step };
  switch (step) {
    case 'name':
      return {
        title: 'What should we call you?',
        lead: 'Choose a nickname for this demo.',
        art: { kind: 'community', movement: 'stand' }, hero: true,
        children: <NameField theme={theme} name={profile.name} change={name => patch({ name })} next={next} />,
        primary,
      };
    case 'goal':
      return {
        title: 'What matters most to you?',
        lead: profile.name.trim() ? `Hi, ${profile.name.trim()}. Pick one focus for your plan.` : 'Choose one focus for your plan.',
        art: { kind: 'plan', movement: goalPose[profile.goal] },
        children: <Choices {...choice} label="Focus" options={goals} value={profile.goal} change={goal => patch({ goal })}
          hint={paused ? undefined : plan.name} />,
        primary,
      };
    case 'experience':
      return {
        title: 'Where are you starting?',
        lead: 'Think about the last few months.',
        art: { kind: 'plan', movement: profile.experience === 'new' ? 'stand' : 'row' },
        children: <Choices {...choice} label="Experience" options={experience} value={profile.experience}
          change={value => patch({ experience: value })}
          hint={paused || !first ? undefined : `${first.name} starts with ${countLabel(first.sets, 'set')} of ${first.reps} reps.`} />,
        primary,
      };
    case 'equipment': {
      const weights = profile.equipment !== 'bodyweight';
      const preview = loaded && loaded.kg > 0
        ? `${loaded.name} · ${loadLabel(loaded.kg, unit)}`
        : first && `${first.name} · No added weight`;
      return {
        title: 'What’s within reach?',
        lead: 'Choose the setup you’ll use most often.',
        art: { kind: 'today', movement: (loaded ?? first)?.movement ?? 'stand' },
        children: (
          <View style={{ gap: v3.space.s16 }}>
            <Choices {...choice} label="Equipment" options={equipment} value={profile.equipment}
              change={value => patch({ equipment: value })} />
            {weights && <View style={{ gap: v3.space.s8 }}>
              <Type theme={theme} role="strong">Weight units</Type>
              <Choices theme={theme} testID="unit" label="Weight units" options={units} value={unit}
                change={value => patch({ unit: value })} />
            </View>}
            {!paused && preview && <Feedback theme={theme}>{preview}</Feedback>}
            {weights && !loaded?.kg && (
              <Type theme={theme} role="caption" color={theme.muted}>If you add weights later, you’ll see {unit}.</Type>
            )}
          </View>
        ),
        primary,
      };
    }
    case 'days':
      return {
        title: 'How many days a week?',
        lead: 'Start with a rhythm that fits. You can move each workout on the calendar.',
        children: (
          <View style={{ gap: v3.space.s24 }}>
            <WeekStrip theme={theme} profile={profile} today={today} />
            <Choices {...choice} label="Workout days per week" options={routines.map(n => ({ value: n, title: countLabel(n, 'day') }))}
              value={days.length} change={count => {
                const chosen = routines.find(n => n === count);
                if (chosen) patch({ days: suggestDays(chosen, today) });
              }} hint={dayNames(days, today)} />
          </View>
        ),
        primary,
      };
    case 'minutes':
      return {
        title: 'How long do you have?',
        lead: 'Pick a time for each workout.',
        art: { kind: 'plan', movement: 'calf' },
        children: (
          <View style={{ gap: v3.space.s20 }}>
            <Choices<Profile['minutes']> {...choice} label="Time per workout" options={lengths.map(n => ({ value: n, title: `${n} min` }))}
              value={minutes} change={value => patch({ minutes: value })}
              hint={paused ? undefined : `${workoutSize(plan)} per workout`} />
            <WeekStrip theme={theme} profile={profile} today={today} />
            <WeekTotal theme={theme} profile={profile} />
          </View>
        ),
        primary,
      };
    case 'avoid':
      return {
        title: 'Anything to work around?',
        lead: 'Optional. Choose one area to keep in mind or pause training.',
        children: <Choices {...choice} label="Work around" options={areas} value={avoid} change={value => patch({ avoid: value })}
          hint={avoid === 'none' ? undefined : paused ? 'You can explore without starting a workout.' : 'You’ll see the movements before you decide.'} />,
        primary: avoid === 'none' ? primary : { label: paused ? 'Review pause' : 'Check movements', onPress: next },
      };
  }
}
