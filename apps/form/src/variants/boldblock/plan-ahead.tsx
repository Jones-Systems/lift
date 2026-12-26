// What comes next: big blocks to push along sideways. Tap one to see what is in it.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { exercise, plural, UPCOMING, type Workout } from '../session/catalog';
import { useSeen } from '../session/reveal';
import { useStage } from '../session/stage';
import { Drop, Shove } from './motion';
import { Shape } from './shapes';
import { blockFor, C, M, S, SHAPES } from './tokens';
import { AHEAD_BLOCKS, PLAN as P } from './plan.tokens';
import { Squash, Txt } from './ui';

export function Ahead() {
  const { large } = useStage();
  const [ref, seen] = useSeen();
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <View ref={ref} style={a.root}>
      <Txt as="title" accessibilityRole="header" style={a.title}>Coming up</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={a.row}>
        {UPCOMING.map((item, index) => {
          const look = AHEAD_BLOCKS[index % AHEAD_BLOCKS.length];
          return (
            <Shove key={item.day} when={seen} from={260} delay={index * M.dropStep * 1.5} style={index > 0 && a.lap}>
              <Squash testID={`t05-ahead-${index}`} onPress={() => setPicked(picked === index ? null : index)} accessibilityState={{ expanded: picked === index }}
                accessibilityLabel={`${item.when}, ${item.day}: ${item.workout.title}, ${item.workout.minutes} minutes`} accessibilityHint="Shows what is in it" style={[a.block, { width: large ? P.ahead.cardLarge : P.ahead.card }]}>
                <View pointerEvents="none" style={a.fill}><Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={SHAPES[look.shape]} fill={look.fill} /></Svg></View>
                <Txt as="heading" color={look.on} center>{item.when}</Txt>
                <Txt as="strong" color={look.on} center>{item.workout.title}</Txt>
                <Txt as="body" color={look.quiet} center>{item.day}, {item.workout.minutes} min</Txt>
              </Squash>
            </Shove>
          );
        })}
      </ScrollView>
      {picked === null ? null : <Inside key={picked} workout={UPCOMING[picked].workout} />}
    </View>
  );
}

function Inside({ workout }: { workout: Workout }) {
  return (
    <View style={a.inside} accessibilityLiveRegion="polite">
      <Txt as="body" color={C.quiet}>{workout.why}</Txt>
      {workout.moves.map((move, index) => {
        const block = blockFor(index);
        return (
          <Drop key={move.exercise} from={40} tilt={3} delay={index * M.dropStep}>
            <View style={a.item} accessible accessibilityLabel={`${exercise(move.exercise).name}, ${plural(move.sets.length, 'set')}`}>
              <Shape name={block.shape} size={P.ahead.block} fill={block.fill} />
              <Txt as="strong" style={a.grow}>{exercise(move.exercise).name}</Txt>
              <Txt as="body" color={C.quiet}>{plural(move.sets.length, 'set')}</Txt>
            </View>
          </Drop>
        );
      })}
    </View>
  );
}

const a = StyleSheet.create({
  root: { paddingTop: P.ahead.top },
  title: { paddingHorizontal: S.gutter, paddingBottom: S.x12 },
  row: { paddingHorizontal: S.x12 },
  lap: { marginLeft: P.ahead.overlap },
  block: { minHeight: P.ahead.height, justifyContent: 'flex-end', paddingHorizontal: P.ahead.textPad, paddingBottom: P.ahead.textPad, paddingTop: P.ahead.height / 2 - S.x24 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  inside: { paddingHorizontal: S.gutter, paddingTop: S.x16, gap: S.x12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: S.x12 },
  grow: { flex: 1 },
});
