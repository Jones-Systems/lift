// The way in to the first workout: its name, its day and everything in it, down one stem. Nothing starts here.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { trialMove, type Move } from '../model';
import { Question } from '../steps/shared';
import type { StepProps, StepView } from '../steps/types';
import { layout as L, space } from '../tokens';
import { ActButton, Sheet, Txt, useGardenUi } from '../ui';
import { HelpSheet } from './HelpSheet';
import { MovePanel } from './MovePanel';
import { LinkButton, StemRow } from './parts';
import { plan as P } from './plantokens';
import { Resting } from './WorkoutSlip';
import { dayOf, firstWithMoves, movements, setsLine, whole } from './words';

function Sky({ answers }: StepProps) {
  const first = firstWithMoves(answers);
  if (!first) return <Question title="On hold until checked" lead="Your movements are left out until that sore area has been checked." />;
  const { workout } = first;
  return <Question title={workout.name} lead={`${dayOf(workout)}, about ${workout.minutes} minutes, ${movements(workout.moves.length)}. Nothing starts until you say so.`} />;
}

function Earth(props: StepProps) {
  const { answers, update, size } = props;
  const [shown, setShown] = useState<Move | null>(null);
  const first = firstWithMoves(answers);
  if (!first) return <Txt tone="earth">Save your plan and it will be here when you’re ready.</Txt>;
  const { workout } = first;
  const open = shown ? workout.moves.find((move) => move.id === shown.id) ?? null : null;
  return (
    <View style={s.stack}>
      <View>
        <StemRow order={0} first last={false} bare grows minHeight={P.vine.minHeight}>
          <View style={s.words}>
            <Txt role="strong" tone="earth">Warm-up</Txt>
            <Txt role="small" tone="earth">{`${workout.warmUp} minutes at an easy pace`}</Txt>
          </View>
        </StemRow>
        {workout.moves.map((move, i) => (
          <StemRow key={move.id} order={i + 1} last={i === workout.moves.length - 1} on grows minHeight={P.vine.minHeight}>
            <Item move={move} onPress={() => setShown(move)} />
          </StemRow>
        ))}
      </View>
      <Txt role="small" tone="earth">{`You can try one set of ${trialMove(workout.moves[0].id, answers).name.toLowerCase()} now. It uses no weight, because you haven’t warmed up.`}</Txt>
      <Resting names={workout.resting} answers={answers} />
      <Sheet visible={!!open} title={open?.name ?? ''} onClose={() => setShown(null)} testID="garden-move-sheet">
        {open ? <MovePanel move={open} answers={answers} playing width={size.width - space.s20 * 2} onSwap={(option) => update({ swaps: { ...answers.swaps, [open.id]: option } })} /> : null}
      </Sheet>
    </View>
  );
}

function Item({ move, onPress }: { move: Move; onPress: () => void }) {
  const { color } = useGardenUi();
  return (
    <Pressable testID={`garden-item-${move.id}`} accessibilityRole="button" accessibilityLabel={`${move.name}. ${setsLine(move)}`} accessibilityHint="Shows how to do it" onPress={onPress}
      style={({ pressed }) => [s.words, s.tap, { transform: pressed ? [{ translateY: L.press.sink }] : [] }]}>
      <View style={s.fill}>
        <Txt role="strong" tone="earth">{whole(move.name)}</Txt>
        <Txt role="small" tone="earth">{setsLine(move)}</Txt>
      </View>
      <Icon name="chevron-right" size="nav" color={color.onEarth} />
    </Pressable>
  );
}

function Footer({ answers, update, go }: StepProps) {
  const { clear } = useGardenUi();
  const [help, setHelp] = useState(false);
  const first = firstWithMoves(answers);
  if (!first) return <ActButton label="Save my plan for later" icon="bookmark" onPress={() => go('save')} testID="garden-later-workout" />;
  return (
    <View style={s.foot}>
      <ActButton label="Try one easy set" onPress={() => go('first-set')} hint={`One set of ${trialMove(first.workout.moves[0].id, answers).name}, bodyweight only`} testID="garden-try" />
      <View style={s.others}>
        <LinkButton outlined label={`Save it for ${dayOf(first.workout)}`} onPress={() => go('save')} testID="garden-later-workout" />
        <LinkButton label={clear ? 'Not up to it?' : 'Not feeling up to it?'} onPress={() => setHelp(true)} testID="garden-help-open" />
      </View>
      <HelpSheet visible={help} onClose={() => setHelp(false)} answers={answers} update={update} go={go} />
    </View>
  );
}

export const firstWorkout: StepView = { Sky, Earth, Footer };

const s = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: space.s12 },
  words: { minHeight: P.vine.minHeight, justifyContent: 'center', paddingVertical: space.s2, paddingLeft: space.s6 },
  tap: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  foot: { gap: space.s6 },
  others: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.s4 },
});
