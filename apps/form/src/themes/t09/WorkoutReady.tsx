// "Ready when you are": names the workout, shows the road through it, and waits. Nothing starts until Start is pressed.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { EXERCISES, UPCOMING, type PlanItem, type Workout } from '../t09t10core/data';
import { smooth } from '../t09t10core/curve';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { itemText, plural, useDemo, workoutSets } from '../t09t10core/store';
import { AaButton, Btn, Closer, Icon, Press, Txt, useCloser, useScale09, type IconName } from './kit';
import { areaTone, c, k, round09, size09, sp } from './kit.tokens';
import { MoveSheet } from './WorkoutMove';
import { Push, StillFigure } from './WorkoutParts';
import { w, ws } from './Workout.tokens';

const CHOICES: readonly { id: string; when: string }[] = [
  { id: 'full', when: 'Today' }, { id: 'snack-legs', when: 'Snack' }, { id: 'snack-wall', when: 'Snack' }, ...UPCOMING.map((next) => ({ id: next.workoutId, when: next.when })),
];

export function ReadyScreen() {
  const { state, act } = useDemo();
  const { top, width, compact, narrow } = useStage();
  const { scale, large } = useScale09();
  const [bar, setBar] = useState(w.action + sp.s20);
  const workout = state.workouts[state.chosenId];
  const edit = () => { act({ type: 'day', id: workout.dayId }); act({ type: 'tab', to: 'plan' }); };
  return (
    <View style={k.fill}>
      <ScrollView style={k.fill} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: top + sp.s4, paddingBottom: bar + sp.s12 }}>
        <Dawn width={width} height={top + (compact ? 210 : 250) * Math.min(scale, 1.45)} beat={workout.id} />
        <View style={ws.readyHead}>
          <View style={k.fill}><Txt role={narrow ? 'heading' : 'title'}>Ready when you are</Txt></View>
          <AaButton />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ws.choices} accessibilityLabel="Choose a workout">
          {CHOICES.map((choice) => <Choice key={choice.id} when={choice.when} workout={state.workouts[choice.id]} on={choice.id === workout.id} onPress={() => act({ type: 'choose', workoutId: choice.id })} />)}
        </ScrollView>
        <View style={[k.gutter, { paddingTop: compact ? sp.s4 : sp.s12 }]}>
          <Txt role={compact ? 'title' : 'hero'} heading live>{workout.name}</Txt>
          <View style={ws.factsRow}>
            <View style={[ws.facts, k.fill]}>
              <Fact icon="clock-3" text={`${workout.minutes} minutes`} />
              <Fact icon="check-check" text={plural(workoutSets(workout), 'set')} />
            </View>
            <Press onPress={edit} label={`Edit ${workout.name}`} testID="t09-edit" style={ws.edit}><Icon name="pencil" size={size09.iconSmall} color={c.blueDeep} /><Txt role="strong" color={c.blueDeep}>Edit</Txt></Press>
          </View>
        </View>
        <Stops key={workout.id} workout={workout} slot={(compact ? w.stopSlotCompact : w.stopSlot) * (large ? scale * 0.86 : Math.max(1, scale * 0.94))} disc={compact ? w.stopCompact : w.stop} />
      </ScrollView>
      <View pointerEvents="box-none" style={ws.startBar} onLayout={(event) => setBar(event.nativeEvent.layout.height)}>
        <Btn label="Start workout" icon="play" onPress={() => act({ type: 'start', now: Date.now() })} testID="t09-start" a11y={`Start ${workout.name}`} />
      </View>
    </View>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return <View style={ws.fact}><Icon name={icon} size={size09.iconSmall} color={c.ink} /><Txt role="strong">{text}</Txt></View>;
}

/** The sun comes up behind the name whenever a workout is chosen. */
function Dawn({ width, height, beat }: { width: number; height: number; beat: string }) {
  return (
    <View pointerEvents="none" style={[ws.dawn, { height }]}>
      <Rising key={beat} width={width} height={height} />
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={k.absolute}>
        <Ellipse cx={width * 0.28} cy={height + w.hill * 0.86} rx={width * 0.95} ry={w.hill} fill={c.day} />
      </Svg>
    </View>
  );
}
function Rising({ width, height }: { width: number; height: number }) {
  const near = useCloser(true, 80);
  const size = Math.min(width * 0.52, height * 0.8);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - near.value) * height * 0.3 }, { scale: 0.7 + near.value * 0.3 }] }));
  return <Reanimated.View style={[k.absolute, { width: size, height: size, borderRadius: size, left: width - size * 0.76, top: height - size * 0.86, backgroundColor: c.sun }, move]} />;
}

function Choice({ when, workout, on, onPress }: { when: string; workout: Workout; on: boolean; onPress: () => void }) {
  return (
    <Push tone={on ? 'chosen' : 'white'} radius={round09.soft} selected={on} onPress={onPress} face={ws.choice} label={`${when}: ${workout.name}, ${workout.minutes} minutes`} testID={`t09-choose-${workout.id}`}>
      <View style={ws.choiceTop}>{on ? <Icon name="circle-check" size={size09.iconSmall} color={c.ink} /> : null}<Txt role="label">{when}</Txt></View>
      <Txt role="strong">{workout.name}</Txt>
    </Push>
  );
}

/* ---------------- the road ---------------- */

/** What is in the workout, as stops along a winding road. Each one opens to show the move and every set. */
function Stops({ workout, slot, disc }: { workout: Workout; slot: number; disc: number }) {
  const { width } = useStage();
  const { items } = workout;
  const road = useMemo(() => {
    const points = items.map((_, index) => [size09.gutter + disc / 2 + (index % 2 ? disc * 0.42 : sp.s4), slot * (index + 0.5)] as const);
    const [first] = points; const last = points[points.length - 1];
    return { points, d: smooth([[first[0] + disc, -slot * 0.2], ...points, [last[0] + (items.length % 2 ? 1 : -1) * disc * 0.5, slot * (items.length + 0.3)]], 0.9).d };
  }, [items, slot, disc]);
  return (
    <View style={{ height: slot * items.length }}>
      <Svg width={width} height={slot * (items.length + 0.3)} style={k.absolute} pointerEvents="none">
        <Path d={road.d} fill="none" stroke={c.sunWash} strokeWidth={disc * 0.4} strokeLinecap="round" />
        <Path d={road.d} fill="none" stroke={c.white} strokeWidth={sp.s4} strokeLinecap="round" strokeDasharray={[2, 16]} />
      </Svg>
      {items.map((item, index) => <Stop key={item.key} item={item} index={index} x={road.points[index][0] - disc / 2} slot={slot} disc={disc} />)}
    </View>
  );
}
function Stop({ item, index, x, slot, disc }: { item: PlanItem; index: number; x: number; slot: number; disc: number }) {
  const { openSheet } = useSheet();
  const exercise = EXERCISES[item.exerciseId];
  const words = itemText(item);
  return (
    <Press sink={0.98} onPress={() => openSheet({ title: exercise.name, body: <MoveSheet exerciseId={exercise.id} item={item} /> })} label={`${index + 1}. ${exercise.name}. ${words}. Opens how to do it`} testID={`t09-stop-${index}`}
      style={[ws.stop, { height: slot, paddingLeft: x }]}>
      <Closer delay={60 + index * 70} from={0.6} lift={sp.s10}>
        <View style={[ws.stopDisc, { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: areaTone[exercise.area].shape }]}><StillFigure exerciseId={exercise.id} size={disc * 0.94} /></View>
      </Closer>
      <View style={k.fill}>
        <Txt role="heading">{exercise.name}</Txt>
        <Txt role="label" color={c.soft}>{words}</Txt>
      </View>
    </Press>
  );
}
