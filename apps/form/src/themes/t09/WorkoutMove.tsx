// How to do one move, opened on demand: the figure moving, three plain steps, where to feel it, and its planned sets.
import { ScrollView, View } from 'react-native';
import { EXERCISES, type PlanItem } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { kgText, repsText } from '../t09t10core/store';
import { Closer, Scene, Txt } from './kit';
import { areaTone, c, size09, sp } from './kit.tokens';
import { ws } from './Workout.tokens';

export function MoveSheet({ exerciseId, item }: { exerciseId: string; item?: PlanItem }) {
  const { width, height } = useStage();
  const exercise = EXERCISES[exerciseId];
  const tone = areaTone[exercise.area];
  return (
    <View>
      <View style={ws.sheetScene}><Scene exerciseId={exerciseId} width={width - size09.gutter * 2} height={Math.min(230, height * 0.32)} /></View>
      {exercise.steps.map((step, index) => (
        <Closer key={step} delay={index * 90} from={0.97} lift={10}>
          <View style={ws.sheetStep}>
            <View style={[ws.sheetNumber, { backgroundColor: tone.shape }]}><Txt role="heading">{index + 1}</Txt></View>
            <View style={ws.grow}><Txt>{step}</Txt></View>
          </View>
        </Closer>
      ))}
      <Txt role="strong" style={{ paddingTop: sp.s8 }}>{`Feel it in: ${exercise.feel.toLowerCase()}`}</Txt>
      {item ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -size09.gutter }} contentContainerStyle={{ gap: sp.s10, paddingHorizontal: size09.gutter, paddingTop: sp.s16 }}>
          {item.sets.map((set, index) => (
            <View key={index} style={[ws.setBubble, { backgroundColor: tone.wash }]}>
              <Txt role="label" color={tone.deep}>{`Set ${index + 1}`}</Txt>
              <Txt role="heading">{repsText(exercise, set.reps)}</Txt>
              <Txt color={c.ink}>{kgText(exercise, set.kg)}</Txt>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}
