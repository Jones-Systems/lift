// Choosing an exercise. Swap offers moving figures that do the same job, gentlest first. Add shows the whole catalogue,
// one part of the body at a time.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { exercise, EXERCISE_LIST, setText, type Area, type Exercise } from '../session/catalog';
import { useStage } from '../session/stage';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Align, Swell } from './motion';
import { PICK, ROOMY } from './plan.tokens';
import { C, G, M, SIZE } from './tokens';
import { Choice, Sheet, Tap, Txt } from './ui';

/** Swap and add. The pause sheet belongs to the workout and is drawn there. */
export function ExerciseOverlay({ state, act }: ScreenProps) {
  const { overlay } = state;
  const close = () => act({ type: 'close-overlay' });
  if (overlay?.kind === 'swap') {
    const move = (state.editing ?? state.plan).moves[overlay.move];
    if (!move) return null;
    const from = exercise(move.exercise);
    return (
      <Sheet title={`Swap ${from.name.toLowerCase()}`} onClose={close} testID="t06-swap">
        <Txt color={C.quiet} style={s.lead}>These do the same job. The gentlest comes first.</Txt>
        {from.swaps.map((id, index) => <Alternative key={id} item={exercise(id)} first={index === 0} index={index} onPick={() => act({ type: 'swap', move: overlay.move, to: id })} />)}
      </Sheet>
    );
  }
  if (overlay?.kind === 'add') return <AddSheet state={state} act={act} />;
  return null;
}

/** What it asks of you, in a few words that are true of it. */
const needs = (item: Exercise) => ({ none: 'No weights needed', one: 'One dumbbell', goblet: 'One dumbbell', pair: 'Two dumbbells' }[item.held]);

function Alternative({ item, first, index, onPick }: { item: Exercise; first: boolean; index: number; onPick: () => void }) {
  const { width, fontScale } = useStage();
  const roomy = fontScale > ROOMY;
  const wide = Math.round(width * PICK.sheetShare);
  return (
    <Tap testID={`t06-swap-${item.id}`} accessibilityLabel={`Swap to ${item.name}. ${first ? 'Gentlest. ' : ''}${needs(item)}. ${item.cue}`} onPress={onPick} style={[s.choice, roomy && s.stack]}>
      <Swell delay={index * M.waveStep * 3} style={s.grow}><Mover exerciseId={item.id} width={wide} height={PICK.figure} /></Swell>
      <Align x={G.m8} delay={index * M.waveStep * 2} style={s.words}>
        {first ? <Txt as="smallStrong" color={C.redDeep}>Gentlest</Txt> : null}
        <Txt as="lead">{item.name}</Txt>
        <Txt as="small" color={C.quiet}>{needs(item)}. Starts at {setText(item.id, item.start)}.</Txt>
      </Align>
    </Tap>
  );
}

const AREAS: readonly { id: Area; label: string }[] = [{ id: 'legs', label: 'Legs' }, { id: 'push', label: 'Push' }, { id: 'pull', label: 'Pull' }, { id: 'core', label: 'Core' }];

function AddSheet({ state, act }: ScreenProps) {
  const { width, fontScale } = useStage();
  const [area, setArea] = useState<Area>('legs');
  const inside = new Set((state.editing ?? state.plan).moves.map((move) => move.exercise));
  const roomy = fontScale > ROOMY;
  const wide = roomy ? width - G.gutter * 2 : (width - G.gutter * 2 - G.m4) / 2;
  return (
    <Sheet title="Add an exercise" onClose={() => act({ type: 'close-overlay' })} testID="t06-add-sheet">
      <View accessibilityRole="radiogroup" style={s.areas}>
        {AREAS.map((item) => <Choice key={item.id} label={item.label} selected={item.id === area} onPress={() => setArea(item.id)} />)}
      </View>
      <View key={area} style={s.catalogue}>
        {EXERCISE_LIST.filter((item) => item.area === area).map((item, index) => (
          <Tap key={item.id} testID={`t06-add-${item.id}`} accessibilityLabel={`Add ${item.name}. ${needs(item)}.${inside.has(item.id) ? ' Already in your workout.' : ''}`} onPress={() => act({ type: 'edit-add', exercise: item.id })} style={{ width: wide }}>
            <Swell delay={index * M.waveStep * 2} style={s.grow}><Mover exerciseId={item.id} width={wide} height={PICK.figureTall} /></Swell>
            <Txt as="strong">{item.name}</Txt>
            <Txt as="small" color={C.quiet}>{inside.has(item.id) ? 'Already in' : needs(item)}</Txt>
          </Tap>
        ))}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  lead: { marginBottom: G.m3 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: G.m4, minHeight: SIZE.target, marginBottom: G.m5 },
  stack: { flexDirection: 'column', alignItems: 'flex-start', gap: G.m2 },
  grow: { transformOrigin: '50% 95%' },
  words: { flex: 1, gap: G.m1 },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: G.m3, marginBottom: G.m4 },
  catalogue: { flexDirection: 'row', flexWrap: 'wrap', gap: G.m4, rowGap: G.m6 },
});
