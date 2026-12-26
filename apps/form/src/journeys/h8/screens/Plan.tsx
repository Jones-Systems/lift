import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { useApp, useTheme } from '../app';
import { dayMonth, dayNumber, moves, setCount, today, upcoming, weekday, weekdayShort, type PlannedMove, type Workout } from '../data/sample';
import { ornamentFor } from '../data/state';
import { Figure } from '../parts/Figure';
import { Icon } from '../parts/Icon';
import { Ornament } from '../parts/Ornament';
import { gradient, shadow } from '../parts/paint';
import { Button, Page, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { plan as s } from './plan.tokens';
import { count, Leaf, Sets, shortForm, SwapSheet, Unfold, usualSets, workoutOf } from './planParts';

export function Plan() {
  const { state, send, route, go, scroll: places } = useApp();
  const { c, composed, shape, shadow: shade, space } = useTheme();
  // Remembered beside the scroll places, so turning to the other version lands on the same day and movement.
  const [day, setDay] = useState(() => places.get('plan:day') ?? Math.max(0, upcoming.findIndex(u => u.date === route.params?.date)));
  const [open, setOpen] = useState(() => places.get('plan:open') ?? -1);
  const [swap, setSwap] = useState<number | null>(null);
  const { date, workout: id } = upcoming[day], workout = workoutOf(state, id), live = state.live?.workout.id === id && day === 0;
  const pickDay = (i: number) => { places.set('plan:day', i); places.set('plan:open', -1); setDay(i); setOpen(-1); };
  const pickRow = (i: number) => { const next = open === i ? -1 : i; places.set('plan:open', next); setOpen(next); };
  const tones = { ink: c.onDeepAccent, vein: c.deep, outline: composed ? c.onDeepAccent : c.chart2, accent: composed ? c.onDeepAccent : c.accent };
  return <View style={base.fill}>
    <Page tabs>
      <T role="title" accessibilityRole="header">{composed ? 'The days ahead' : 'Coming up'}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.daysOut} contentContainerStyle={[s.days, { paddingLeft: space.gutter - 8 }]} role="tablist" aria-label="Upcoming workouts">
        {upcoming.map((u, i) => <Day key={u.date} date={u.date} workout={workoutOf(state, u.workout)} on={i === day} onPress={() => pickDay(i)} />)}
      </ScrollView>
      <View style={[s.cover, shape.panel, { backgroundColor: c.deep }, gradient(`radial-gradient(130% 120% at 86% 0%, ${c.deepHi} 0%, ${c.deep} 52%, ${c.deepLo} 100%)`), shadow(shade.deep)]}>
        <View style={s.coverOrnament}><Ornament of={ornamentFor(workout)} size={210} tones={tones} /></View>
        <View style={s.coverWords}>
          <T role="note" tone="onDeepAccent">{(date === today ? 'Today, ' : '') + weekday(date) + ' ' + dayMonth(date)}</T>
          <T role="title" tone="onDeep">{workout.name}</T>
          <T tone="onDeepSoft">{count(workout.moves.length, 'movement') + ', ' + setCount(workout) + ' sets, about ' + workout.minutes + ' minutes'}</T>
        </View>
        <View style={s.coverActions}>
          {live ? <Button kind="onDeep" label="Back to your workout" onPress={() => go('set')} />
            : date === today && <Button kind="onDeep" label="Look it over" hint="Shows the workout before anything starts" onPress={() => go('confirm', { workout: id })} />}
          <Button kind="quietOnDeep" icon="edit" label="Edit workout" onPress={() => go('edit-workout', { workout: id })} testID="edit-workout" />
        </View>
      </View>
      <View style={s.list}>{workout.moves.map((m, i) => <Row key={id + i + m.move} item={m} open={open === i} onPress={() => pickRow(i)} onSwap={() => setSwap(i)} />)}</View>
    </Page>
    {swap !== null && <SwapSheet workout={workout} index={swap} onClose={() => setSwap(null)} onSwap={to => {
      send({ type: 'plan-swap', workout: id, move: swap, to });
      send({ type: 'plan-sets', workout: id, move: swap, sets: usualSets(to, workout.moves[swap].sets) });
      setSwap(null);
    }} />}
  </View>;
}

function Day({ date, workout, on, onPress }: { date: string; workout: Workout; on: boolean; onPress: () => void }) {
  const { c, shape } = useTheme();
  return <Tap role="tab" selected={on} label={weekday(date) + ' ' + dayMonth(date) + ', ' + workout.name} onPress={onPress} style={[s.day, shape.small, { backgroundColor: on ? c.raised : 'transparent' }]} testID={'day-' + date}>
    <T role="note" color={on ? c.accentInk : c.soft}>{date === today ? 'Today' : weekdayShort(date)}</T>
    <T role="figure">{dayNumber(date)}</T>
    <T role="note" tone={on ? 'ink' : 'soft'} center numberOfLines={2}>{workout.name}</T>
  </Tap>;
}

const SMALL = 74;
function Row({ item, open, onPress, onSwap }: { item: PlannedMove; open: boolean; onPress: () => void; onSwap: () => void }) {
  const { state: { settings }, go, calm } = useApp();
  const { c, shape, shadow: shade, motion } = useTheme();
  const box = useRef<View>(null);
  const [wide, setWide] = useState(300);
  const m = moves[item.move];
  const v = useDerivedValue(() => withTiming(open ? 1 : 0, { duration: calm ? 0 : motion.settle * 0.7, reduceMotion: ReduceMotion.Never }), [open, calm]);
  const mark = useAnimatedStyle(() => ({ transform: [{ rotate: 180 * v.value + 'deg' }] }));
  const small = useAnimatedStyle(() => ({ width: SMALL * (1 - v.value), opacity: 1 - v.value, marginRight: -14 * v.value }));
  const back = useAnimatedStyle(() => ({ opacity: v.value }));
  return <View ref={box} style={s.openOut} onLayout={e => setWide(e.nativeEvent.layout.width)}>
    <Reanimated.View style={[base.cover, { backgroundColor: c.raised, pointerEvents: 'none' }, shape.panel, shadow(shade.raised), back]} />
    <Tap onPress={onPress} expanded={open} label={m.name + ', ' + shortForm(item)} hint={open ? 'Closes it' : 'Opens the figure, cues and sets'} style={[s.row, s.inside, { paddingBottom: 0 }]} testID={'plan-' + item.move}>
      {settings.figure.shown && <Reanimated.View style={[s.rowFigure, small]}><Figure move={item.move} size={SMALL} still /></Reanimated.View>}
      <View style={base.grow}><T role="subheading">{m.name}</T><T role="note" tone="soft">{shortForm(item)}</T></View>
      <Reanimated.View style={mark}><Icon name="down" color={c.accentInk} size={22} /></Reanimated.View>
    </Tap>
    <Unfold open={open}>
      <View style={s.inside}>
        {settings.figure.shown && <View style={[s.plate, shape.small, { backgroundColor: c.sunk }, gradient(`radial-gradient(90% 90% at 50% 20%, ${c.raised} 0%, ${c.sunk} 100%)`)]}><Figure move={item.move} size={Math.min(230, wide - 40)} edge={c.sunk} /></View>}
        <Sets move={item.move} sets={item.sets} />
        <View style={s.cues}>{m.cues.map(q => <View key={q} style={s.cue}><View style={s.cueLeaf}><Leaf color={c.chart2} width={24} /></View><T style={base.grow}>{q}</T></View>)}</View>
        <View style={s.actions}>
          <Button kind="soft" icon="swap" label="Swap it" style={s.action} onPress={onSwap} testID="swap" />
          <Button kind="soft" label="Full page" trailing="next" style={s.action} onPress={() => go('movement', { move: item.move })} />
        </View>
      </View>
    </Unfold>
  </View>;
}
