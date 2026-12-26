// The Workout tab before anything starts. It names the workout, lists what is in it and waits: only the big Start begins.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { smooth, type Point } from '../t09t10core/curve';
import { EXERCISES, UPCOMING, WORKOUTS, type PlanItem, type Workout } from '../t09t10core/data';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { itemText, plural, useDemo, workoutSets } from '../t09t10core/store';
import { HowTo } from './WorkoutParts';
import { Btn, Figure, Halo, Icon, Press, Thread, Txt, useLight, useScale10, useSvgId } from './kit';
import { areaLight, g, k, size10 } from './kit.tokens';
import { d, fade, rd } from './WorkoutReady.tokens';

const when = (workout: Workout) => (workout.snack ? 'Any time' : UPCOMING.find((next) => next.workoutId === workout.id)?.when ?? 'Today');
const facts = (workout: Workout) => `${plural(workout.minutes, 'minute')} · ${plural(workoutSets(workout), 'set')}`;

export function ReadyBody() {
  const { state, act } = useDemo();
  const { openSheet } = useSheet();
  const { top, bottom, height, compact, narrow } = useStage();
  const { large, scale } = useScale10();
  const workout = state.workouts[state.chosenId];
  const [headHeight, setHeadHeight] = useState(compact ? 128 : 130);
  const dock = size10.dock + bottom;
  const foot = dock + 14 + rd.start;
  // Rows spread out when there is room, so five moves fill the sky and two still feel at home.
  const room = height - top - headHeight - foot - 34;
  const row = Math.max((compact ? rd.rowCompact : rd.row) * scale, Math.min(rd.rowMax, room / workout.items.length));
  const orb = Math.min(rd.orbMax, Math.max(compact ? rd.orbCompact : rd.orb, row * rd.orbShare));
  return (
    <View style={k.fill}>
      <ScrollView style={k.fill} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: top + 6, paddingBottom: foot + 22 }}>
        <View style={[k.gutter, d.head]} onLayout={(event) => setHeadHeight(event.nativeEvent.layout.height)}>
          <Txt role="strong" color={g.mint}>{when(workout)} · {facts(workout)}</Txt>
          <Txt role={narrow ? 'title' : 'hero'} heading>{workout.name}</Txt>
          <View style={d.actions}>
            <Btn small tone="veil" label="Choose another" icon={narrow || large ? undefined : 'repeat'} onPress={() => openSheet({ title: 'Choose a workout', body: <Choices /> })} testID="t10-choose" />
            <Btn small tone="veil" label="Edit" icon={narrow || large ? undefined : 'pencil'} a11y={`Edit ${workout.name}`} onPress={() => { act({ type: 'day', id: workout.dayId }); act({ type: 'tab', to: 'plan' }); }} testID="t10-edit" />
          </View>
        </View>
        {large ? <View style={k.gutter}>{workout.items.map((entry) => <Move key={entry.key} entry={entry} orb={orb} shift={0} delay={0} />)}</View>
          : <Winding key={workout.id} items={workout.items} row={row} orb={orb} tail={Math.max(rd.tail, room - row * workout.items.length + rd.tail)} />}
      </ScrollView>
      <Shade height={foot + rd.fade / 2} />
      <View style={[d.foot, { bottom: dock + 14 }]}>
        <Btn label="Start workout" icon="play" a11y={`Start ${workout.name}`} onPress={() => act({ type: 'start', now: Date.now() })} testID="t10-start" style={{ minHeight: rd.start }} />
      </View>
    </View>
  );
}

/** The thread winds past every move and on down to the Start button; each orb lights as the light reaches it. */
function Winding({ items, row, orb, tail }: { items: readonly PlanItem[]; row: number; orb: number; tail: number }) {
  const lit = useLight(true, 1500);
  const { width, narrow } = useStage();
  const sway = narrow ? 0.5 : 1;
  const shift = (index: number) => rd.wind[index % rd.wind.length] * sway;
  const height = row * items.length;
  const curve = useMemo(() => {
    const points: Point[] = items.map((_, index) => [size10.gutter + orb / 2 + rd.wind[index % rd.wind.length] * sway, row * (index + 0.5)]);
    return smooth([...points, [width * 0.5, height + tail]], 0.9);
  }, [items, row, orb, width, height, tail, sway]);
  return (
    <View>
      <View pointerEvents="none" style={k.absolute}><Svg width={width} height={height + tail}><Thread curve={curve} lit={lit} width={rd.thread} /></Svg></View>
      <View style={k.gutter}>
        {items.map((entry, index) => <View key={entry.key} style={{ height: row, justifyContent: 'center' }}><Move entry={entry} orb={orb} playing={items.length <= rd.few} shift={shift(index)} delay={260 + (index * 900) / items.length} /></View>)}
      </View>
    </View>
  );
}

function Move({ entry, orb, shift, delay, playing = false }: { entry: PlanItem; orb: number; shift: number; delay: number; playing?: boolean }) {
  const { openSheet } = useSheet();
  const { narrow } = useStage();
  const { large } = useScale10();
  const exercise = EXERCISES[entry.exerciseId];
  const light = useLight(true, 700, delay);
  const glow = useAnimatedStyle(() => ({ opacity: 0.35 + light.value * 0.65, transform: [{ scale: 0.7 + light.value * 0.3 }] }));
  const color = areaLight[exercise.area];
  return (
    <Press onPress={() => openSheet({ title: exercise.name, body: <HowTo exerciseId={exercise.id} sets={entry.sets} /> })} label={`${exercise.name}, ${itemText(entry)}. See how to do it`} radius={75} ring={color}
      style={[d.row, { marginLeft: shift }]} testID={`t10-move-${entry.key}`}>
      <View style={[d.orb, { width: orb, height: orb }]}>
        <Reanimated.View pointerEvents="none" style={[d.glow, { left: -orb * 0.3, top: -orb * 0.3 }, glow]}><Halo size={orb * 1.6} color={color} opacity={0.85} /></Reanimated.View>
        <View pointerEvents="none" style={[k.cover, { borderRadius: orb / 2, backgroundColor: fade.to, opacity: 0.42 }]} />
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Figure exerciseId={exercise.id} size={orb * rd.figure} playing={playing} turnable={false} /></View>
      </View>
      <View style={k.fill}>
        <Txt role={narrow && !large ? 'strong' : 'heading'}>{exercise.name}</Txt>
        <Txt role="label" color={g.soft}>{itemText(entry)}</Txt>
      </View>
    </Press>
  );
}

/** Lets the list slip away softly behind the Start button and the dock. */
function Shade({ height }: { height: number }) {
  const id = useSvgId();
  return (
    <View pointerEvents="none" style={[d.shade, { height }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10">
        <Defs><LinearGradient id={id} x1="0" x2="0" y1="0" y2="1"><Stop offset="0" stopColor={fade.to} stopOpacity={0} /><Stop offset="0.42" stopColor={fade.to} stopOpacity={0.9} /><Stop offset="1" stopColor={fade.to} stopOpacity={0.55} /></LinearGradient></Defs>
        <Rect width={10} height={10} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

function Choices() {
  const { state } = useDemo();
  const list = Object.values(state.workouts);
  const today = list.filter((workout) => !workout.snack && when(workout) === 'Today');
  const next = UPCOMING.map((item) => state.workouts[item.workoutId]);
  const snacks = WORKOUTS.filter((workout) => workout.snack).map((workout) => state.workouts[workout.id]);
  return (
    <View style={d.sheet}>
      {today.map((workout) => <Choice key={workout.id} workout={workout} color={g.mint} />)}
      <View style={d.group}><Txt role="heading" heading>Do one early</Txt></View>
      {next.map((workout) => <Choice key={workout.id} workout={workout} color={g.violet} />)}
      <View style={d.group}><Txt role="heading" heading>Just a few minutes</Txt></View>
      {snacks.map((workout) => <Choice key={workout.id} workout={workout} color={g.gold} />)}
    </View>
  );
}
function Choice({ workout, color }: { workout: Workout; color: string }) {
  const { state, act } = useDemo();
  const { closeSheet } = useSheet();
  const on = state.chosenId === workout.id;
  return (
    <Press onPress={() => { act({ type: 'choose', workoutId: workout.id }); closeSheet(); }} selected={on} radius={34} ring={color} style={d.choice} testID={`t10-pick-${workout.id}`}
      label={`${workout.name}, ${when(workout)}, ${facts(workout)}${on ? ', chosen' : ''}`}>
      <View style={[d.choiceOrb, { backgroundColor: on ? color : g.veilStrong, boxShadow: on ? `0 0 26px ${color}66` : undefined }]}>
        {on ? <Icon name="check" size={size10.icon} color={g.dark} /> : <Txt role="strong" color={color} style={{ fontSize: 19 }}>{workout.minutes}</Txt>}
      </View>
      <View style={k.fill}>
        <Txt role="strong">{workout.name}</Txt>
        <Txt role="label" color={g.soft}>{when(workout)} · {facts(workout)}</Txt>
      </View>
    </Press>
  );
}
