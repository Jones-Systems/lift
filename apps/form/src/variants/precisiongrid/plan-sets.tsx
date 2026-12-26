// The sets of one exercise as dots on a stem, each as big as its weight. Closed, they sit close together like a phrase
// in the score. Opened, they glide apart and each one says its reps and weight.
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { exercise, setText, type PlannedMove, type SetTarget } from '../session/catalog';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import { Align, Glide, glideCurve } from './motion';
import { SETS as S } from './plan.tokens';
import { C, G, M, R, SIZE, TYPE } from './tokens';
import { Tap, Txt } from './ui';

export const setSize = (exerciseId: string, set: SetTarget) => Math.round(Math.min(S.most, set.kg > 0 ? S.base + set.kg * (exercise(exerciseId).each ? 2 : 1) * S.perKg : S.bare + set.reps * S.perRep));

const bandOf = (move: PlannedMove, open: boolean) => (open ? S.band : Math.max(S.closed, ...move.sets.map((set) => setSize(move.exercise, set))));
/** How much height the dots and their words need. */
export const stringHeight = (move: PlannedMove, open: boolean, fontScale: number) => bandOf(move, open) + (open ? TYPE.small.line * fontScale * 2 + G.m1 : 0);

export function SetString({ move, open, chosen, onChoose, onAdd, enter, inset = G.gutter }: {
  move: PlannedMove; open: boolean;
  /** While editing: which set the dials change. The red dot sits in it. */
  chosen?: number; onChoose?: (set: number) => void; onAdd?: () => void; enter?: boolean; inset?: number;
}) {
  const { fontScale, width, reduceMotion } = useStage();
  const sizes = move.sets.map((set) => setSize(move.exercise, set));
  const pitch = S.spread * Math.max(1, Math.min(fontScale, 1.9));
  const each = exercise(move.exercise).each;
  // Closed: shoulder to shoulder. Open: one module apart, first set still on the column line.
  const middles = sizes.map((size, index) => (open ? index * pitch + S.most / 2 : sizes.slice(0, index).reduce((sum, before) => sum + before + S.gap, 0) + size / 2));
  const band = bandOf(move, open);
  const last = middles[middles.length - 1] ?? 0;
  const full = open ? sizes.length * pitch + (onAdd ? S.add + G.m4 : 0) : last + (sizes[sizes.length - 1] ?? 0) / 2;
  const label = stringHeight(move, open, fontScale) - band;
  const body = (
    <View style={{ width: full, height: band + label }}>
      <Reanimated.View style={[s.stem, { top: (band - S.stem) / 2, transform: [{ translateX: ((middles[0] ?? 0) + last - S.reach) / 2 }, { scaleX: (last - (middles[0] ?? 0)) / S.reach }] }, !reduceMotion && {
        transitionProperty: 'transform', transitionDuration: M.glide, transitionTimingFunction: glideCurve,
      }]} />
      {sizes.map((size, index) => (
        // The dot is drawn at one size and scaled, so a change of weight swells it.
        <Glide key={index} x={middles[index] - S.most / 2} y={(band - S.most) / 2} style={s.set}><Dot size={S.most} scale={size / S.most} color={S.ink} enter={enter} delay={index * M.waveStep * 2} /></Glide>
      ))}
      {chosen !== undefined && middles[chosen] !== undefined ? <Glide x={middles[chosen] - S.here / 2} y={(band - S.here) / 2} style={s.set}><Dot size={S.here} color={C.red} enter /></Glide> : null}
      {open ? move.sets.map((set, index) => {
        const words = <><Txt as={chosen === index ? 'smallStrong' : 'small'}>{set.reps} reps</Txt><Txt as={chosen === index ? 'smallStrong' : 'small'} color={C.quiet} numberOfLines={1}>{set.kg === 0 ? 'no weight' : `${set.kg} kg${each ? ' each' : ''}`}</Txt></>;
        const place = { left: index * pitch, width: pitch };
        return onChoose ? (
          <Tap key={index} accessibilityLabel={`Set ${index + 1}, ${setText(move.exercise, set)}`} accessibilityState={{ selected: chosen === index }} onPress={() => onChoose(index)} hold={[s.pick, place]} style={{ height: band + label, paddingTop: band + G.m1 }}>{words}</Tap>
        ) : (
          <View key={index} accessible accessibilityLabel={`Set ${index + 1}, ${setText(move.exercise, set)}`} style={[s.pick, place, { paddingTop: band + G.m1 }]}>
            <Align x={-G.m4} delay={index * M.waveStep}>{words}</Align>
          </View>
        );
      }) : null}
      {open && onAdd ? (
        <Tap accessibilityLabel="Add a set" onPress={onAdd} hold={[s.pick, { left: sizes.length * pitch, top: (band - S.add) / 2 }]} style={s.add}><Icon name="plus" size={SIZE.icon} color={C.ink} /></Tap>
      ) : null}
    </View>
  );
  if (!open) return <View pointerEvents="none" style={{ marginLeft: inset }}>{body}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEnabled={full + inset * 2 > width} style={{ height: band + label }} contentContainerStyle={{ paddingHorizontal: inset }}>{body}</ScrollView>
  );
}

const s = StyleSheet.create({
  set: { position: 'absolute', left: 0, top: 0 },
  stem: { position: 'absolute', left: 0, width: S.reach, height: S.stem, backgroundColor: S.stemColor },
  pick: { position: 'absolute', top: 0 },
  add: { width: S.add, height: S.add, borderRadius: R.full, backgroundColor: S.wash, alignItems: 'center', justifyContent: 'center' },
});
