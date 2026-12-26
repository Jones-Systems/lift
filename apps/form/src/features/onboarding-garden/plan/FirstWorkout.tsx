// The way in to the first workout: its name, its day and everything in it, laid out as one vine. Nothing starts here.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FlowerMark, PartMark } from '../garden/FlowerMark';
import { trialMove, type Move } from '../model';
import { Question } from '../steps/shared';
import type { StepProps, StepView } from '../steps/types';
import { layout as L, space } from '../tokens';
import { ActButton, Settle, Sheet, Txt, useGardenUi } from '../ui';
import { HelpSheet } from './HelpSheet';
import { MovePanel } from './MovePanel';
import { LinkButton, VineLeaf, VineStem } from './parts';
import { plan as P } from './plantokens';
import { Resting } from './WorkoutSlip';
import { dayOf, firstWithMoves, flowerOf, loadOf, setsLine, setsOf, whole } from './words';

function Sky({ answers }: StepProps) {
  const first = firstWithMoves(answers);
  if (!first) return <Question title="On hold until checked" lead="Your movements are waiting until that sore area has been checked." />;
  return <Question title={first.workout.name} lead={`${dayOf(first.workout)}, about ${first.workout.minutes} minutes. Nothing has started, and nothing will until you say so.`} />;
}

type Item = Readonly<{ id: string; title: string; detail: string; move?: Move }>;

function Earth(props: StepProps) {
  const { answers, update, size } = props;
  const { large, clear } = useGardenUi();
  const [shown, setShown] = useState<Move | null>(null);
  const [height, setHeight] = useState(0);
  const first = firstWithMoves(answers);
  if (!first) return <Txt tone="earth">Save your plan and it will be here when you’re ready. Walking and anything else you’re used to is up to you.</Txt>;
  const { workout, index } = first;
  const trial = trialMove(workout.moves[0].id, answers);
  const items: Item[] = [
    { id: 'warm', title: 'Warm up', detail: `${workout.warmUp} easy minutes` },
    ...workout.moves.map((move) => ({ id: move.id, title: whole(move.name), detail: `${setsOf(move).replace(/\sreps$/, '')}\n${loadOf(move)}`, move })),
  ];
  const open = shown ? workout.moves.find((move) => move.id === shown.id) ?? null : null;
  const sides = large ? [items] : [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)];
  return (
    <View style={s.stack}>
      <View style={s.vine} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
        {large ? null : <View style={[s.middle, { left: (size.width - L.gutter * 2 - P.vine.column) / 2 }]} pointerEvents="none"><VineStem height={height + P.vine.tail} width={P.vine.column} grows sway={P.vine.column * 0.42} weight={P.vine.stem} /></View>}
        {sides.map((side, c) => (
          <View key={c} style={[s.side, c === 1 && s.low]}>
            {side.map((item, i) => <VineItem key={item.id} item={item} order={large ? i : i * 2 + c} side={large ? 'only' : c === 0 ? 'left' : 'right'} onPress={item.move ? () => setShown(item.move ?? null) : undefined} />)}
          </View>
        ))}
      </View>
      <View style={s.end}>
        <FlowerMark kind={flowerOf(answers, index)} size={P.mark.big} clear={clear} />
        <Txt role="small" tone="earth" style={s.fill}>{`Finish it and ${dayOf(workout)}’s flower opens. Or try one easy set of ${trial.name.toLowerCase()} now, with no weight, as you haven’t warmed up.`}</Txt>
      </View>
      <Resting names={workout.resting} answers={answers} />
      <Sheet visible={!!open} title={open?.name ?? ''} onClose={() => setShown(null)} testID="garden-move-sheet">
        {open ? <MovePanel move={open} answers={answers} playing width={size.width - space.s20 * 2} onSwap={(option) => update({ swaps: { ...answers.swaps, [open.id]: option } })} /> : null}
      </Sheet>
    </View>
  );
}

function VineItem({ item, order, side, onPress }: { item: Item; order: number; side: 'left' | 'right' | 'only'; onPress?: () => void }) {
  const { clear } = useGardenUi();
  const left = side === 'left';
  const mark = item.move ? <VineLeaf size={P.vine.leaf} flip={left} on /> : <PartMark part="rain" size={P.vine.leaf} clear={clear} />;
  return (
    <Settle index={order}>
      <Pressable disabled={!onPress} testID={`garden-item-${item.id}`} accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={item.move ? `${item.move.name}. ${setsLine(item.move)}` : `${item.title}. ${item.detail}`} accessibilityHint={onPress ? 'Shows how to do it' : undefined}
        onPress={onPress} style={({ pressed }) => [s.item, left ? s.itemLeft : side === 'right' && s.itemRight, { transform: pressed ? [{ translateY: L.press.sink }] : [] }]}>
        <View style={s.itemMark}>{mark}</View>
        <View style={s.fill}>
          <Txt role="strong" tone="earth" align={left ? 'right' : undefined} style={onPress ? s.link : undefined}>{item.title}</Txt>
          <Txt role="small" tone="earth" align={left ? 'right' : undefined}>{item.detail}</Txt>
        </View>
      </Pressable>
    </Settle>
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
  vine: { flexDirection: 'row', gap: P.vine.column },
  middle: { position: 'absolute', top: -space.s14 },
  side: { flex: 1, gap: P.vine.gap },
  low: { paddingTop: P.vine.drop },
  item: { minHeight: L.target, flexDirection: 'row', alignItems: 'flex-start', gap: space.s6 },
  /** Beside the vine a leaf reaches out to touch it. In one column there is no vine, so nothing leaves the edge. */
  itemLeft: { flexDirection: 'row-reverse', marginRight: -P.vine.column / 2 },
  itemRight: { marginLeft: -P.vine.column / 2 },
  itemMark: { paddingTop: space.s2 },
  link: { textDecorationLine: 'underline' },
  end: { flexDirection: 'row', alignItems: 'center', gap: space.s10 },
  foot: { gap: space.s6 },
  others: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.s4 },
});
