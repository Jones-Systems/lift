// "Ready when you are": names the workout, shows the road through it, and waits. Nothing starts until Start is pressed.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { EXERCISES, UPCOMING, type PlanItem, type Workout } from '../t09t10core/data';
import { smooth } from '../t09t10core/curve';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { itemText, plural, useDemo, workoutSets } from '../t09t10core/store';
import { AaButton, Closer, Figure, Icon, Press, Txt, useCloser, useScale09, useTopShade, type IconName } from './kit';
import { c, k, round09, size09, sp } from './kit.tokens';
import { Pose } from './Swap';
import { MoveSheet } from './WorkoutMove';
import { ActionRow, Approach, MainBtn, Push } from './WorkoutParts';
import { fitFigure } from './WorkoutFit';
import { SkyWash } from './WorkoutSky';
import { restSky, w, ws } from './Workout.tokens';

const CHOICES: readonly { id: string; when: string }[] = [
  { id: 'full', when: 'Today' }, { id: 'snack-legs', when: 'Snack' }, { id: 'snack-wall', when: 'Snack' }, ...UPCOMING.map((next) => ({ id: next.workoutId, when: next.when })),
];

export function ReadyScreen() {
  const { state, act } = useDemo();
  const { top, width, compact, narrow } = useStage();
  const { scale, large } = useScale09();
  const [bar, setBar] = useState(w.action + sp.s40);
  const [head, setHead] = useState(compact ? 236 : 316);
  const workout = state.workouts[state.chosenId];
  const edit = () => { act({ type: 'day', id: workout.dayId }); act({ type: 'tab', to: 'plan' }); };
  const beside = !compact && !large;
  const { shade, onScroll } = useTopShade(restSky.dawn.from);
  return (
    <View style={k.fill}>
      <ScrollView style={k.fill} onScroll={onScroll} scrollEventThrottle={32} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bar }}>
        <Dawn width={width} height={head} beat={workout.id} exerciseId={beside ? workout.items[0].exerciseId : null} />
        <View style={{ paddingTop: top + sp.s4, paddingBottom: sp.s24 }} onLayout={(event) => setHead(event.nativeEvent.layout.height)}>
          <View style={ws.readyHead}>
            <View style={k.fill}><Txt role={narrow ? 'heading' : 'title'}>{narrow && large ? 'Ready?' : 'Ready when you are'}</Txt></View>
            <AaButton />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ws.choices} accessibilityLabel="Choose a workout">
            {CHOICES.map((choice) => <Choice key={choice.id} when={choice.when} workout={state.workouts[choice.id]} on={choice.id === workout.id} onPress={() => act({ type: 'choose', workoutId: choice.id })} />)}
          </ScrollView>
          <View style={[k.gutter, { paddingTop: compact ? sp.s4 : sp.s12, paddingRight: beside ? width * 0.4 : size09.gutter, minHeight: beside ? POSTER : 0 }]}>
            <Txt role={compact ? 'title' : 'hero'} heading live>{workout.name}</Txt>
            <View style={ws.facts}>
              <Fact icon="clock-3" text={plural(workout.minutes, 'minute')} />
              <Fact icon="check-check" text={plural(workoutSets(workout), 'set')} />
            </View>
          </View>
        </View>
        <Road key={workout.id} workout={workout} slot={(compact ? w.stopSlotCompact : w.stopSlot) * (scale > 1.05 ? 1.38 : 1)} disc={compact ? w.stopCompact : w.stop} />
      </ScrollView>
      {shade}
      <View pointerEvents="box-none" style={ws.startBar} onLayout={(event) => setBar(event.nativeEvent.layout.height)}>
        <Svg pointerEvents="none" width={width} height={bar} style={k.absolute}>
          <Defs><LinearGradient id="t09-start-fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.day} stopOpacity={0} /><Stop offset={0.4} stopColor={c.day} stopOpacity={1} /></LinearGradient></Defs>
          <Rect width={width} height={bar} fill="url(#t09-start-fade)" />
        </Svg>
        <ActionRow bottom={sp.s8}>
          <Push onPress={edit} label={`Edit ${workout.name}`} testID="t09-edit" style={{ minWidth: w.side }} face={[ws.sideFace, large && ws.editFace]}><Icon name="pencil" size={size09.iconSmall} color={c.ink} /><Txt role="label">Edit</Txt></Push>
          <MainBtn label="Start workout" icon="play" onPress={() => act({ type: 'start', now: Date.now() })} testID="t09-start" a11y={`Start ${workout.name}`} />
        </ActionRow>
      </View>
    </View>
  );
}
const POSTER = 134;

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return <View style={ws.fact}><Icon name={icon} size={size09.iconSmall} color={c.ink} /><Txt role="strong">{text}</Txt></View>;
}

/** The sun comes up behind whoever is about to start, each time a workout is chosen. */
function Dawn({ width, height, beat, exerciseId }: { width: number; height: number; beat: string; exerciseId: string | null }) {
  // Beside the words where there is room, otherwise peeping in from the edge: never behind them.
  const x = width * (exerciseId ? 0.79 : 1.02);
  const feet = height - sp.s12;
  const figure = exerciseId ? fitFigure(exerciseId, width * 0.36, POSTER + sp.s10) : null;
  return (
    <View pointerEvents="none" style={[ws.dawn, { height: height + sp.s24 }]}>
      <View style={ws.cover}><SkyWash {...restSky.dawn} /></View>
      <Rising key={beat} x={x} size={width * (exerciseId ? 0.4 : 0.3)} feet={feet} />
      <Svg width={width} height={height + sp.s24} viewBox={`0 0 ${width} ${height + sp.s24}`} style={k.absolute}>
        <Ellipse cx={width * 0.12} cy={feet + w.hill * 0.9} rx={width * 0.6} ry={w.hill} fill={c.white} opacity={0.6} />
        <Ellipse cx={x} cy={feet - sp.s8 + w.hill} rx={width * 1.3} ry={w.hill} fill={c.day} />
      </Svg>
      {exerciseId && figure ? <View style={[k.absolute, { left: x + figure.left, top: feet + figure.top }]}><Approach beat={beat} height={figure.size} from={0.7}><Figure exerciseId={exerciseId} size={figure.size} /></Approach></View> : null}
    </View>
  );
}
function Rising({ x, size, feet }: { x: number; size: number; feet: number }) {
  const near = useCloser(true, 80);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - near.value) * size * 0.5 }, { scale: 0.8 + near.value * 0.2 }] }));
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <Reanimated.View style={[k.absolute, round, { left: x - size / 2, top: feet - size * 0.86 }, move]}>
      {[w.ringFar, w.ringNear].map((ring) => <View key={ring} style={[ws.cover, ws.sunLight, round, { transform: [{ scale: ring }] }]} />)}
      <View style={[ws.cover, ws.sunPlain, round]} />
    </Reanimated.View>
  );
}

function Choice({ when, workout, on, onPress }: { when: string; workout: Workout; on: boolean; onPress: () => void }) {
  const { width } = useStage();
  return (
    <Push tone={on ? 'chosen' : 'white'} radius={round09.soft} selected={on} onPress={onPress} style={{ maxWidth: width - size09.gutter * 2 - sp.s24 }} face={ws.choice} label={`${when}: ${workout.name}, ${workout.minutes} minutes`} testID={`t09-choose-${workout.id}`}>
      <View style={ws.choiceTop}>{on ? <Icon name="circle-check" size={size09.iconSmall} color={c.ink} /> : null}<Txt role="label">{when}</Txt></View>
      <Txt role="strong">{workout.name}</Txt>
    </Push>
  );
}

/* ---------------- the road ---------------- */

/** What is in the workout, as stops along a winding road. Each one opens to show the move and every set. */
function Road({ workout, slot, disc }: { workout: Workout; slot: number; disc: number }) {
  const { width, narrow } = useStage();
  const { large } = useScale09();
  const { items } = workout;
  const road = useMemo(() => {
    const points = items.map((_, index) => [size09.gutter + disc / 2 + (index % 2 ? disc * (narrow ? 0.22 : 0.34) : sp.s4), slot * (index + 0.5)] as const);
    const last = points[points.length - 1];
    return { points, d: smooth([...points, [last[0] + (items.length % 2 ? 1 : -1) * disc * 0.5, slot * (items.length + 0.3)]], 0.9).d };
  }, [items, slot, disc, narrow]);
  // With large text each stop is as tall as its words, so the stops simply follow one another.
  if (large) return <View style={ws.stopsPlain}>{items.map((item, index) => <RoadStop key={item.key} item={item} index={index} x={0} disc={disc} />)}</View>;
  return (
    <View style={{ height: slot * items.length }}>
      <Svg width={width} height={slot * (items.length + 0.3)} style={k.absolute} pointerEvents="none">
        <Path d={road.d} fill="none" stroke={c.sun} strokeWidth={w.arc} strokeLinecap="round" />
      </Svg>
      {items.map((item, index) => <RoadStop key={item.key} item={item} index={index} x={road.points[index][0] - disc / 2} height={slot} disc={disc} />)}
    </View>
  );
}
function RoadStop({ item, index, x, height, disc }: { item: PlanItem; index: number; x: number; height?: number; disc: number }) {
  const { openSheet } = useSheet();
  const { narrow } = useStage();
  const exercise = EXERCISES[item.exerciseId];
  const words = itemText(item);
  const [sets, reps, weight] = words.split(' · ');
  return (
    <Press sink={0.98} onPress={() => openSheet({ title: exercise.name, body: <MoveSheet exerciseId={exercise.id} item={item} /> })} label={`${index + 1}. ${exercise.name}. ${words}. Opens how to do it`} testID={`t09-stop-${index}`}
      style={[ws.stop, { height, paddingLeft: x }]}>
      <Closer delay={60 + index * 70} from={0.6} lift={sp.s10}>
        <View style={[ws.stopDisc, { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: c.sunWash }]}><Pose exerciseId={exercise.id} size={disc * 1.04} /></View>
      </Closer>
      <View style={k.fill}>
        <Txt role={narrow ? 'strong' : 'heading'}>{exercise.name}</Txt>
        <Txt role="label" color={c.soft}>{`${sets} · ${reps}\n${weight}`}</Txt>
      </View>
    </Press>
  );
}
