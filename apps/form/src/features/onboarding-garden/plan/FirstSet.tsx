// First version: a guided first set, one tap per rep.
import { View } from 'react-native';
import { buildWeek } from '../model';
import { ActButton, Txt } from '../ui';
import { Question } from '../steps/shared';
import type { StepView } from '../steps/types';

export const firstSet: StepView = {
  Sky: ({ answers }) => <Question title={buildWeek(answers)[0]?.moves[0]?.name ?? 'First set'} lead="Tap after each one. Go at your own pace." />,
  Earth: ({ session }) => <View><Txt tone="earth">{`${session.reps} of 5`}</Txt></View>,
  Footer: ({ session, updateSession, go, burst }) => (session.reps >= 5
    ? <ActButton label="Keep my garden" onPress={() => go('save')} testID="garden-keep" />
    : <ActButton label={`That’s ${session.reps + 1}`} onPress={() => { const reps = session.reps + 1; updateSession({ reps, bloomed: reps >= 5 }); if (reps >= 5) burst(0); }} testID="garden-rep" />),
};
