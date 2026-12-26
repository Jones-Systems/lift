import { useState } from 'react';
import { View } from 'react-native';
import Reanimated, { LinearTransition, ReduceMotion, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { useApp, useTheme } from '../app';
import { loadText, moves, type MoveId, type Workout } from '../data/sample';
import { Figure } from '../parts/Figure';
import { Icon, type IconName } from '../parts/Icon';
import { Ornament } from '../parts/Ornament';
import { shadow } from '../parts/paint';
import { Button, Page, Sheet, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { edit as e, plan as s } from './plan.tokens';
import { useDraft, type Item } from './planDraft';
import { Stepper } from './planEdit';
import { count, Sets, shortForm, SwapSheet, Unfold, workoutOf } from './planParts';

type Ask = { kind: 'swap' | 'remove'; at: number } | { kind: 'reset' } | null;
/** Edits the workout and nothing else. Nothing here touches a workout that is under way. */
export function EditWorkout() {
  const { state, send, route, back, calm } = useApp();
  const { c, composed, shape, motion } = useTheme();
  const saved = workoutOf(state, route.params?.workout), draft = useDraft(saved);
  const { items } = draft, workout: Workout = { ...saved, moves: items };
  const [open, setOpen] = useState(() => Math.max(-1, items.findIndex(m => m.move === route.params?.move)));
  const [picked, pick] = useState(0);
  const [ask, setAsk] = useState<Ask>(null);
  const [grown, setGrown] = useState<string | null>(null);
  const live = state.live?.workout.id === saved.id;
  const toggle = (i: number) => { setOpen(open === i ? -1 : i); pick(0); };
  const finish = () => { draft.save(send); back(); };
  const remove = (i: number) => { draft.remove(i); setOpen(-1); setAsk(null); };
  const undo = () => { draft.undo(); pick(0); setGrown(null); };
  const plan = items.map(m => m.sets.length), total = plan.reduce((n, x) => n + x, 0);
  return <View style={base.fill}>
    <Page back={finish} title="Edit workout" footer={<View style={e.footer}>
      {draft.changed && <View style={e.footerSide}><Button kind="soft" icon="undo" label="Undo" onPress={undo} testID="undo" /></View>}
      <View style={e.footerMain}><Button label="Done" onPress={finish} testID="done" feel="success" /></View>
    </View>}>
      <View style={e.top}>
        <View style={e.topWords}>
          <T role="title" accessibilityRole="header">{saved.name}</T>
          <T tone="soft">{count(items.length, 'movement') + ', ' + total + ' sets'}</T>
        </View>
        {/* The ornament redraws as the workout changes: one spray for a movement, one leaf for a set. */}
        <Ornament of={{ plan, done: plan }} fresh={grown} size={132} tones={{ ink: c.chart, vein: c.page, outline: c.edge, accent: c.accent }} />
      </View>
      {live && <View style={[e.note, shape.small, { backgroundColor: c.accentWash }]}>
        <T role="label">You are in this workout now</T><T>What you change here starts next time. The workout under way and every set you have logged stay as they are.</T>
      </View>}
      <View style={s.list}>{items.map((m, i) => <Reanimated.View key={m.was} layout={calm ? undefined : LinearTransition.duration(motion.settle * 0.7).reduceMotion(ReduceMotion.Never)}>
        <Line item={m} index={i} of={items.length} open={open === i} picked={picked} onPick={pick} onToggle={() => toggle(i)}
          onSets={(sets, added) => { draft.sets(i, sets); setGrown(added === undefined ? null : i + '-' + added); }}
          onSwap={() => setAsk({ kind: 'swap', at: i })} onRemove={() => composed ? setAsk({ kind: 'remove', at: i }) : remove(i)}
          onOrder={to => { draft.order(i, to); setOpen(to); }} />
      </Reanimated.View>)}</View>
      {draft.changed && <Button kind="quiet" icon="undo" label="Put it back as it was" onPress={() => composed ? setAsk({ kind: 'reset' }) : (draft.reset(), setOpen(-1))} testID="reset" />}
    </Page>
    {ask?.kind === 'swap' && <SwapSheet workout={workout} index={ask.at} onClose={() => setAsk(null)} onSwap={to => { draft.swap(ask.at, to); setAsk(null); }} />}
    {ask?.kind === 'remove' && <Sheet title={'Remove the ' + moves[items[ask.at].move].name.toLowerCase() + '?'} onClose={() => setAsk(null)}>
      <View style={s.sheetGap}>
        <T>{saved.name + ' will have ' + count(items.length - 1, 'movement').toLowerCase() + '. Everything you have logged for it stays in your history, and Undo brings it back.'}</T>
        <Button label="Remove it" icon="remove" onPress={() => remove(ask.at)} testID="remove-yes" />
        <Button kind="quiet" label="Keep it" onPress={() => setAsk(null)} />
      </View>
    </Sheet>}
    {ask?.kind === 'reset' && <Sheet title="Put it back as it was?" onClose={() => setAsk(null)}>
      <View style={s.sheetGap}>
        <T>{saved.name + ' returns to how it was when you opened this page.'}</T>
        <Button label="Put it back" icon="undo" onPress={() => { draft.reset(); setOpen(-1); setAsk(null); }} testID="reset-yes" />
        <Button kind="quiet" label="Keep my changes" onPress={() => setAsk(null)} />
      </View>
    </Sheet>}
  </View>;
}

const SMALL = 66;
function Line({ item, index, of, open, picked, onPick, onToggle, onSets, onSwap, onRemove, onOrder }: {
  item: Item; index: number; of: number; open: boolean; picked: number; onPick: (n: number) => void; onToggle: () => void;
  onSets: (sets: Item['sets'], added?: number) => void; onSwap: () => void; onRemove: () => void; onOrder: (to: number) => void;
}) {
  const { state: { settings }, calm } = useApp();
  const { c, shape, shadow: shade, motion } = useTheme();
  const m = moves[item.move], at = Math.min(picked, item.sets.length - 1), set = item.sets[at];
  const v = useDerivedValue(() => withTiming(open ? 1 : 0, { duration: calm ? 0 : motion.settle * 0.7, reduceMotion: ReduceMotion.Never }), [open, calm]);
  const lift = useAnimatedStyle(() => ({ opacity: v.value })), mark = useAnimatedStyle(() => ({ transform: [{ rotate: 180 * v.value + 'deg' }] }));
  const put = (patch: Partial<typeof set>) => onSets(item.sets.map((x, i) => i === at ? { ...x, ...patch } : x));
  const by = m.pair ? 10 : 5;
  return <View style={s.openOut}>
    <Reanimated.View style={[base.cover, { backgroundColor: c.raised, pointerEvents: 'none' }, shape.panel, shadow(shade.raised), lift]} />
    <Tap onPress={onToggle} expanded={open} label={m.name + ', ' + shortForm(item)} hint={open ? 'Closes it' : 'Opens it for editing'} style={[s.row, s.inside, { paddingBottom: 0 }]} testID={'edit-' + item.move}>
      {settings.figure.shown && <Figure move={item.move} size={SMALL} still edge={open ? c.raised : undefined} />}
      <View style={base.grow}><T role="subheading">{m.name}</T><T role="note" tone="soft">{shortForm(item)}</T></View>
      <Reanimated.View style={mark}><Icon name="down" color={c.accentInk} size={22} /></Reanimated.View>
    </Tap>
    <Unfold open={open}>
      <View style={s.inside}>
        <Sets move={item.move} sets={item.sets} picked={at} onPick={onPick}>
          {item.sets.length < 6 && <Tap label="Add a set" onPress={() => { onSets([...item.sets, { ...item.sets[item.sets.length - 1] }], item.sets.length); onPick(item.sets.length); }}
            style={[e.add, shape.small, { borderColor: c.edge }]} testID="add-set"><Icon name="plus" color={c.accentInk} /><T role="note" tone="accentInk">Add a set</T></Tap>}
        </Sets>
        <View style={e.steppers}>
          <Stepper value={set.reps} text={String(set.reps)} unit={'repetitions in set ' + (at + 1)} down="One repetition fewer" up="One repetition more" min={1} max={50} by={1} onChange={reps => put({ reps })} />
          {m.bodyweight ? null : <Stepper value={set.load} text={loadText(item.move, set.load)} unit={m.pair ? 'in each hand' : 'the dumbbell'} big={m.pair ? set.load / 2 + ' lb' : set.load + ' lb'}
            down={m.pair ? 'Five pounds less in each hand' : 'Five pounds less'} up={m.pair ? 'Five pounds more in each hand' : 'Five pounds more'} min={by} max={300} by={by} onChange={load => put({ load })} />}
        </View>
        <View style={e.tools}>
          <Tool icon="check" label="Same for every set" disabled={item.sets.every(x => x.reps === set.reps && x.load === set.load)} onPress={() => onSets(item.sets.map(() => ({ ...set })))} />
          <Tool icon="minus" label={'Remove set ' + (at + 1)} disabled={item.sets.length < 2} onPress={() => { onSets(item.sets.filter((_, i) => i !== at)); onPick(Math.max(0, at - 1)); }} testID="remove-set" />
          <Tool icon="up" label="Earlier" disabled={index === 0} onPress={() => onOrder(index - 1)} testID="earlier" />
          <Tool icon="down" label="Later" disabled={index === of - 1} onPress={() => onOrder(index + 1)} testID="later" />
          <Tool icon="swap" label="Swap" onPress={onSwap} testID="swap" />
          <Tool icon="remove" label="Remove" disabled={of < 2} onPress={onRemove} testID="remove" />
        </View>
      </View>
    </Unfold>
  </View>;
}
function Tool({ icon, label, onPress, disabled, testID }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  const { c, shape } = useTheme();
  return <Tap label={label} disabled={disabled} onPress={onPress} testID={testID} style={[e.tool, shape.small, { backgroundColor: c.sunk }]}><Icon name={icon} color={c.ink} size={20} /><T role="note" center style={base.shrink}>{label}</T></Tap>;
}
