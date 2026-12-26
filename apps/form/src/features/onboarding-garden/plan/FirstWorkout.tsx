// First version: names the workout and lists what is in it. Nothing starts here.
import { View } from 'react-native';
import { buildWeek, DAY_NAMES } from '../model';
import { ActButton, QuietButton, Txt } from '../ui';
import { Question } from '../steps/shared';
import type { StepView } from '../steps/types';

export const firstWorkout: StepView = {
  Sky: ({ answers }) => { const first = buildWeek(answers)[0]; return <Question title={first ? first.name : 'Your first workout'} lead={first ? `${DAY_NAMES[first.day]}, ${first.minutes} minutes. Nothing starts until you say so.` : undefined} />; },
  Earth: ({ answers }) => <View>{buildWeek(answers)[0]?.moves.map((move) => <Txt key={move.id} role="strong" tone="earth">{`${move.name}, ${move.sets.length} sets`}</Txt>)}</View>,
  Footer: ({ go }) => (
    <View>
      <ActButton label="Try one easy set" onPress={() => go('first-set')} testID="garden-try" />
      <QuietButton plain label="Save it for later" onPress={() => go('save')} testID="garden-later-workout" />
    </View>
  ),
};
