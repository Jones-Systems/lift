// First version: the plan, its reason and the week's workouts.
import { View } from 'react-native';
import { buildWeek, DAY_NAMES, planReason } from '../model';
import { ActButton, Txt } from '../ui';
import { Question } from '../steps/shared';
import type { StepView } from '../steps/types';

export const plan: StepView = {
  window: 0.34,
  Sky: ({ why }) => <Question title="Your garden, and your plan" whyLabel="How this plan was made" onWhy={() => why('plan')} />,
  Earth: ({ answers }) => (
    <View>
      <Txt tone="earth">{planReason(answers)}</Txt>
      {buildWeek(answers).map((workout) => <Txt key={workout.day} role="strong" tone="earth">{`${DAY_NAMES[workout.day]}: ${workout.name}, ${workout.moves.length} movements`}</Txt>)}
    </View>
  ),
  Footer: ({ go }) => <ActButton label="See my first workout" icon="arrow-right" onPress={() => go('first-workout')} testID="garden-continue" />,
};
