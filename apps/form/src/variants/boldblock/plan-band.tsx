// One exercise in the plan. Closed, it is its block lying on its side: more sets make it longer, and its right end has
// the block's own outline. Open, it swells to the full width and shows the movement, the cue and every set.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { exercise, kgText, plural, setsText, weightText, type PlannedMove, type SetTarget } from '../session/catalog';
import { useStage } from '../session/stage';
import { Mover } from './figure';
import { paintOn } from './figure.tokens';
import { Drop, Shove } from './motion';
import { Shape } from './shapes';
import { blockFor, C, M, R, S, SIZE, type BlockStyle } from './tokens';
import { ENDS, PLAN as P } from './plan.tokens';
import { BigButton, Squash, Txt } from './ui';

export const moveLine = (move: PlannedMove) => `${setsText(move.sets)}, ${weightText(move)}`;

/** The lying block behind the words. It stretches with whatever height the words need. */
function Lying({ block, end }: { block: BlockStyle; end: number }) {
  return (
    <View pointerEvents="none" style={b.fill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={[b.fill, { right: end - P.band.seam, backgroundColor: block.fill }]} />
      <View style={[b.end, { width: end }]}><Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={ENDS[block.shape]} fill={block.fill} /></Svg></View>
    </View>
  );
}

type BandProps = { move: PlannedMove; index: number; width: number; onPress: () => void; done?: number; hint: string; line?: string; icon?: 'chevron-down' | 'pencil'; testID?: string };
export function Band({ move, index, width, onPress, done = 0, hint, line = moveLine(move), icon = 'chevron-down', testID }: BandProps) {
  const block = blockFor(index);
  const minHeight = move.sets.length > 1 ? P.band.tall : P.band.short;
  const end = minHeight * P.band.end;
  return (
    <Shove from={-width * 0.4} delay={index * M.dropStep}>
      <Squash testID={testID} onPress={onPress} accessibilityLabel={`${exercise(move.exercise).name}, ${line}${done ? `, ${done} done` : ''}`} accessibilityHint={hint} accessibilityState={{ expanded: false }}
        hold={{ width }} style={[b.band, { minHeight }]}>
        <Lying block={block} end={end} />
        <View style={b.words}>
          <Txt as="lead" color={block.on}>{exercise(move.exercise).name}</Txt>
          <Txt as="body" color={block.quiet}>{done ? `${done} of ${plural(move.sets.length, 'set')} done` : line}</Txt>
        </View>
        <View style={[b.endIcon, { width: end }]}><Icon name={icon} size={SIZE.icon} color={block.shape === 'arch' ? C.ink : block.on} /></View>
      </Squash>
    </Shove>
  );
}

/** The swollen block: a full-width field of the exercise's colour. */
export function OpenField({ move, index, onClose, children, line, tight }: { move: PlannedMove; index: number; onClose: () => void; children: ReactNode; line: string; tight?: boolean }) {
  const block = blockFor(index);
  return (
    <Drop from={0} tilt={0} style={[b.open, !tight && b.sweep, { backgroundColor: block.fill }]}>
      <Squash onPress={onClose} accessibilityLabel={`${exercise(move.exercise).name}, ${line}`} accessibilityHint="Closes it" accessibilityState={{ expanded: true }} style={b.openHead}>
        <View style={b.words}>
          <Txt as="heading" color={block.on}>{exercise(move.exercise).name}</Txt>
          <Txt as="body" color={block.quiet}>{line}</Txt>
        </View>
        <View style={[b.close, { backgroundColor: block.on }]}><Icon name="chevron-up" size={SIZE.icon} color={block.fill} /></View>
      </Squash>
      {children}
    </Drop>
  );
}

export function OpenBand({ move, index, onClose, onSwap }: { move: PlannedMove; index: number; onClose: () => void; onSwap?: () => void }) {
  const { compact, large } = useStage();
  const block = blockFor(index);
  const item = exercise(move.exercise);
  const figure = compact ? { width: P.open.figureWCompact, height: P.open.figureHCompact } : { width: P.open.figureW, height: P.open.figureH };
  return (
    <OpenField move={move} index={index} onClose={onClose} line={moveLine(move)}>
      <View style={b.show}>
        <Shape name={block.shape} size={P.open.shape} fill={block.deep} style={b.giant} />
        <Txt as={large ? 'lead' : 'heading'} color={block.on} style={b.cue}>{item.cue}</Txt>
        {large ? null : <Mover exerciseId={item.id} {...figure} paint={paintOn(block.fill)} floor={false} />}
      </View>
      <Sets>{move.sets.map((set, at) => <Shove key={at} from={90} delay={at * M.dropStep}><SetBlock set={set} at={at} each={item.each} /></Shove>)}</Sets>
      <View style={b.steps}>
        {item.steps.map((step, at) => (
          <View key={step} style={b.step}>
            <Txt as="lead" color={block.on} style={b.stepNumber}>{at + 1}</Txt>
            <Txt as="body" color={block.on} style={b.grow}>{step}</Txt>
          </View>
        ))}
      </View>
      {onSwap ? <BigButton small testID={`t05-plan-swap-${index}`} label="Swap for another" icon="repeat" fill={block.on} color={block.fill} onPress={onSwap} style={b.swap} /> : null}
    </OpenField>
  );
}

/** Sets go sideways. */
export function Sets({ children }: { children: ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={b.sets}>{children}</ScrollView>;
}

function SetBlock({ set, at, each }: { set: SetTarget; at: number; each: boolean }) {
  return (
    <View accessible accessibilityLabel={`Set ${at + 1}, ${set.reps} reps, ${kgText(set.kg, each)}`} style={b.set}>
      <Txt as="smallStrong" color={C.quiet}>Set {at + 1}</Txt>
      <Txt as="heading">{set.reps} reps</Txt>
      <Txt as="strong">{kgText(set.kg, each)}</Txt>
    </View>
  );
}

const b = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  end: { position: 'absolute', top: 0, right: 0, bottom: 0 },
  band: { flexDirection: 'row', alignItems: 'center', paddingLeft: P.band.padX },
  words: { flex: 1, paddingVertical: P.band.padY },
  endIcon: { alignItems: 'center' },
  open: { overflow: 'hidden', borderTopRightRadius: R.sheet, borderBottomRightRadius: R.sheet, paddingBottom: P.open.padBottom },
  sweep: { borderBottomRightRadius: P.open.shape / 2 },
  openHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: P.band.padX, paddingRight: S.gutter, gap: S.x12 },
  close: { width: SIZE.target, height: SIZE.target, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  show: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingLeft: P.band.padX, paddingRight: S.x8 },
  giant: { position: 'absolute', right: P.open.shapeRight, top: P.open.shapeTop },
  cue: { flex: 1, alignSelf: 'center' },
  sets: { paddingHorizontal: S.gutter, gap: P.set.gap, paddingTop: S.x12 },
  set: { minWidth: P.set.width, minHeight: P.set.minHeight, borderRadius: R.chip, backgroundColor: C.page, paddingHorizontal: P.set.padX, paddingVertical: P.set.padY },
  steps: { paddingHorizontal: S.gutter, paddingTop: S.x16, gap: S.x8 },
  step: { flexDirection: 'row' },
  stepNumber: { minWidth: P.open.step },
  grow: { flex: 1 },
  swap: { alignSelf: 'flex-start', marginLeft: S.gutter, marginTop: S.x16 },
});
