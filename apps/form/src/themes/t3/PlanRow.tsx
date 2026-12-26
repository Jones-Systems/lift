// One exercise in the plan: a strip of painted paper that unfolds in place to show how to do it and every set.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { doneSetsOf, exerciseOf, itemSummary, type PlanItem, type Workout } from '../t3t4-core/model';
import { StudioFigure } from './Figure';
import { Bloom, flowerOf } from './flowers';
import { Button, Icon, Lay, Paper, Press, RoundButton, Txt } from './kit';
import { useBringIntoView } from './PlanReveal';
import { PlanSets } from './PlanSets';
import { c, gouache, motion, size, sp } from './tokens';

/** Strips are cut to different lengths, so a list reads as a pile of papers rather than a table. */
const SHORT = [0, 22, 8, 30, 14, 4] as const;
type RowProps = { workout: Workout; item: PlanItem; index: number; open: boolean; editing: boolean; locked: boolean; onToggle: () => void; onSwap: () => void };
export function PlanRow({ workout, item, index, open, editing, locked, onToggle, onSwap }: RowProps) {
  const { state, act, reduceMotion } = useDemo();
  const { fontScale } = useRoom();
  const exercise = exerciseOf(item.exerciseId);
  const sum = itemSummary(item);
  const kind = flowerOf(item.exerciseId);
  const paint = gouache[kind];
  const live = state.session?.workoutId === workout.id && state.session.phase !== 'finished' ? state.session : null;
  const sets = live ? doneSetsOf(live, item) : item.sets.map(() => true);
  const node = useBringIntoView(open);
  const turned = useSharedValue(open ? 1 : 0);
  useEffect(() => { turned.value = reduceMotion ? (open ? 1 : 0) : withSpring(open ? 1 : 0, motion.lay); }, [open, turned, reduceMotion]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value * 180}deg` }] }));
  const flower = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value * 60}deg` }, { scale: 1 + turned.value * 0.12 }] }));
  const move = (direction: 1 | -1) => act({ type: 'move-item', workoutId: workout.id, uid: item.uid, direction });
  const words = (
    <View style={s.words}>
      <Txt role="strong">{exercise.name}</Txt>
      <Txt role="note" color={c.ink}>{editing ? sum.sets : `${sum.sets}, ${sum.reps}, ${sum.load.toLowerCase()}`}</Txt>
    </View>
  );
  const head = <View style={s.head}><Reanimated.View style={[s.flower, flower]}><Bloom index={kind} sets={sets} size={FLOWER} outlined /></Reanimated.View>{words}</View>;
  return (
    <View ref={node}><Paper color={paint.pale} seed={index + 81} r={28} wander={4} style={{ marginRight: open || editing || fontScale > 1.4 ? 0 : SHORT[index % SHORT.length], marginLeft: size.gutter * 0.5 }}>
      {editing ? (
        <View style={[s.edit, fontScale > 1.4 && s.editBig]}>
          <View style={s.grow}>{head}</View>
          <View style={s.tools}>
            <RoundButton icon="chevron-up" label={`Move ${exercise.name} up`} disabled={index === 0} onPress={() => move(-1)} />
            <RoundButton icon="chevron-down" label={`Move ${exercise.name} down`} disabled={index === workout.items.length - 1} seed={6} onPress={() => move(1)} />
            <RoundButton icon="trash-2" label={`Remove ${exercise.name}`} ink={c.problem} seed={9} disabled={workout.items.length < 2} onPress={() => act({ type: 'remove-item', workoutId: workout.id, uid: item.uid })} />
          </View>
        </View>
      ) : (
        <Press onPress={onToggle} expanded={open} tip={0.4} label={`${exercise.name}. ${sum.sets}, ${sum.reps}, ${sum.load}`} hint={open ? 'Folds it away' : 'Shows how to do it and every set'}>
          <View style={s.closed}><View style={s.grow}>{head}</View><Reanimated.View style={chevron}><Icon name="chevron-down" size={24} color={paint.ink} /></Reanimated.View></View>
        </Press>
      )}
      {open && !editing ? (
        <View style={s.body}>
          <Lay turn={-2} style={[s.how, fontScale > 1.4 && s.howBig]}>
            <Paper color={c.paper} pebble seed={index + 5} lift={false} style={s.stage}><StudioFigure exercise={exercise} size={FIGURE} /></Paper>
            <View style={s.steps}>
              {exercise.steps.map((step, i) => <View key={step} style={s.step}><Txt role="heading" color={paint.ink}>{i + 1}</Txt><Txt role="note" color={c.ink} style={s.words}>{step}</Txt></View>)}
            </View>
          </Lay>
          <PlanSets workoutId={workout.id} item={item} locked={locked} />
          {locked ? null : <Button small label="Swap exercise" icon="refresh-cw" tone="paper" seed={index + 12} onPress={onSwap} style={s.swap} />}
        </View>
      ) : null}
    </Paper></View>
  );
}
const FLOWER = 60;
const FIGURE = 158;

const s = StyleSheet.create({
  words: { flex: 1 },
  grow: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: sp[10], marginLeft: -size.gutter * 0.75 },
  flower: { marginVertical: -sp[4] },
  closed: { flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingVertical: sp[10], paddingRight: sp[14] },
  edit: { flexDirection: 'row', alignItems: 'center', gap: sp[4], paddingVertical: sp[10], paddingRight: sp[8] },
  editBig: { flexDirection: 'column', alignItems: 'stretch' },
  tools: { flexDirection: 'row', justifyContent: 'flex-end', gap: sp[2] },
  body: { paddingHorizontal: sp[16], paddingBottom: sp[14], gap: sp[8] },
  how: { flexDirection: 'row', alignItems: 'center', gap: sp[8], marginLeft: -sp[8] },
  howBig: { flexDirection: 'column', alignItems: 'stretch' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  steps: { flex: 1, gap: sp[8] },
  step: { flexDirection: 'row', gap: sp[8] },
  swap: { alignSelf: 'flex-start' },
});
