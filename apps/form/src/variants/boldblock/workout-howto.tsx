// How to do the movement, on demand: the figure, its three steps, what was lifted last time, and ways out of it.
import { StyleSheet, View } from 'react-native';
import { exercise, kgText } from '../session/catalog';
import { lastTime } from '../session/model';
import { useStage } from '../session/stage';
import { paintOn } from './figure.tokens';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Drop } from './motion';
import { Shape } from './shapes';
import { blockFor, S } from './tokens';
import { Sheet, Txt } from './ui';
import { Quiet } from './workout-ready';
import { W } from './workout.tokens';

export function HowTo({ state, act, onClose }: ScreenProps & { onClose: () => void }) {
  const { width, compact } = useStage();
  const { move } = state.session!.spot;
  const item = exercise(state.plan.moves[move].exercise);
  const block = blockFor(move);
  const before = lastTime(state, item.id);
  const top = before?.sets.reduce((most, set) => (set.kg > most.kg || (set.kg === most.kg && set.reps > most.reps) ? set : most), before.sets[0]);
  const T = W.howTo;
  return (
    <Sheet title={item.name} onClose={onClose} fill={block.fill} on={block.on} testID="t05-how-to">
      <Mover exerciseId={item.id} width={width - S.gutter * 2} height={compact ? T.figureCompact : T.figure} paint={paintOn(block.fill)} />
      <View style={h.steps}>
        {item.steps.map((step, index) => (
          <Drop key={step} delay={index * 90} from={60} tilt={3} style={h.step}>
            <View style={h.number}><Shape name={block.shape} size={T.number} fill={block.deep} style={h.numberShape} /><Txt as="heading" color={block.on}>{index + 1}</Txt></View>
            <Txt as="strong" color={block.on} style={h.text}>{step}</Txt>
          </Drop>
        ))}
      </View>
      {before && top ? <Txt color={block.on} style={h.last}>Last time, {before.day}: {top.reps} reps, {kgText(top.kg, item.each)}.</Txt> : null}
      <View style={h.row}>
        <Quiet label="Swap it" fill={block.deep} color={block.on} onPress={() => { onClose(); act({ type: 'ask-swap', move }); }} />
        <Quiet label="Skip for now" fill={block.deep} color={block.on} onPress={() => { onClose(); act({ type: 'skip-move' }); }} />
      </View>
    </Sheet>
  );
}

const h = StyleSheet.create({
  steps: { gap: S.x10, paddingTop: S.x16 },
  step: { flexDirection: 'row', alignItems: 'center', gap: S.x16 },
  number: { width: W.howTo.number, minHeight: W.howTo.number, alignItems: 'center', justifyContent: 'center' },
  numberShape: { position: 'absolute' },
  text: { flex: 1 },
  last: { paddingTop: S.x16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: S.x10, paddingTop: S.x16 },
});
