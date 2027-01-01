// What someone wants from strength, any number of reasons, and how much of it they have done.
import { StyleSheet, View } from 'react-native';
import { Say, useLook } from '../look';
import { GOALS, STARTS, toggleGoal, type Goal, type PoseId, type Start } from '../model';
import { Choice, Question, Wonder } from '../parts';
import { Credit, Person } from '../Person';
import { questionOf, TOO_LATE, WHAT_COUNTS } from '../questions';
import { M, person as P } from '../tokens';
import type { StepProps } from '../types';

const GOAL_POSE: Readonly<Record<Goal, PoseId | null>> = { steady: 'step-up', carry: 'suitcase-carry', rise: 'sit-to-stand', active: 'split-squat', ease: 'hip-hinge', keep: 'goblet-squat', strong: 'overhead-press', unsure: null };
const START_POSE: Readonly<Record<Start, PoseId>> = { new: 'bodyweight-squat', returning: 'goblet-squat', regular: 'bent-over-row' };

export function GoalStep({ a, set, ask }: StepProps) {
  const look = useLook();
  return (
    <View style={s.page}>
      <Question title={questionOf('goal', a)}>Choose as many as you like. Each one puts its own moves first in your plan.</Question>
      <View style={s.list}>
        {GOALS.map((goal) => {
          const on = a.goals.includes(goal.id), pose = GOAL_POSE[goal.id];
          return <Choice key={goal.id} role="checkbox" title={goal.title} detail={on ? goal.helps : null} on={on} onPress={() => set({ goals: toggleGoal(a.goals, goal.id) })} testID={`ets-goal-${goal.id}`} art={pose && !(look.roomy && look.small) ? <Person pose={pose} size={P.thumb} start={!on} play={on} /> : null} />;
        })}
      </View>
      <Wonder label="Is it too late to start?" onPress={() => ask(TOO_LATE)} testID="ets-ask-late" />
      <Credit />
    </View>
  );
}

export function StartStep({ a, set, ask }: StepProps) {
  const look = useLook();
  return (
    <View style={s.page}>
      <Question title={questionOf('start', a)}>It sets how much is in your first workouts. Every level begins with moves you can learn in a minute.</Question>
      <View accessibilityRole="radiogroup" style={s.list}>
        {STARTS.map((start) => <Choice key={start.id} title={start.title} detail={start.detail} on={a.start === start.id} onPress={() => set({ start: start.id })} testID={`ets-start-${start.id}`} art={look.roomy && look.small ? null : <Person pose={START_POSE[start.id]} size={P.level} play={a.start === start.id} start={a.start !== start.id} />} />)}
      </View>
      <Wonder label="What counts as strength training?" onPress={() => ask(WHAT_COUNTS)} testID="ets-ask-counts" />
      <Say soft>Strength training keeps muscle and bone that we otherwise lose a little of each year from our thirties on.</Say>
      <Credit />
    </View>
  );
}

const s = StyleSheet.create({ page: { gap: M.gap }, list: { gap: M.gap - M.hair } });
