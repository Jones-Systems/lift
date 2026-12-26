// Before a workout: its flowers stand in the vase still unpainted, and each one says what it is. Nothing starts here
// until Start is pressed.
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth } from '../t3t4-core/draw';
import { DAYS, exerciseOf, isSaved, itemSummary, plural, TODAY, todayWorkout, totalSets, weekdayOf, type State, type Workout } from '../t3t4-core/model';
import { Bloom } from './flowers';
import { Button, Lay, Paper, pebblePath, Press, Txt } from './kit';
import { Page, useSheet } from './stage';
import { c, gouache, size, sp } from './tokens';
import { FittedFigure, REST_CLIPS } from './WorkoutFigure';
import { HowTo } from './WorkoutSheets';

/** The next planned workout after today. */
function upcoming(state: State): { workout: Workout; when: string } | null {
  const day = DAYS.find((d) => d.ms > TODAY && state.workouts.some((workout) => workout.dayId === d.id));
  const workout = day && state.workouts.find((w) => w.dayId === day.id);
  return day && workout ? { workout, when: weekdayOf(day.ms) } : null;
}

export function ReadyView() {
  const { state, act, go } = useDemo();
  const { compact, large, tall } = useRoom();
  const saved = isSaved(state);
  const next = saved ? upcoming(state) : null;
  const workout = next?.workout ?? todayWorkout(state);
  const start = () => act({ type: 'start', workoutId: workout.id, now: Date.now() });
  return (
    <Page id="workout-ready" footer={
      <View style={s.ends}>
        <Button label={saved ? 'Start it early' : 'Start workout'} icon="play" testID="t3-start" onPress={start} style={s.fill} />
        <Button label="Edit" tone="quiet" hint="Opens this workout in your plan" onPress={() => { act({ type: 'day', id: workout.dayId }); go('plan'); }} />
      </View>}>
      <View style={[s.body, large && s.bodyLarge]}>
        <Lay turn={-1.6} from={sp[14]} style={s.head}>
          <Txt role="aside" color={c.terracottaDeep}>{saved ? 'Today’s bouquet is in the vase. Well done!' : 'Ready when you are'}</Txt>
          <Txt role={compact ? 'title' : 'hero'} accessibilityRole="header">{workout.title}</Txt>
          <Txt role="note" color={c.soft}>{next ? `${next.when}. ` : ''}About {workout.minutes} minutes, {plural(workout.items.length, 'exercise')}, {plural(totalSets(workout), 'set')}</Txt>
        </Lay>
        <Bunch key={workout.id} workout={workout} vase={tall && !large} />
      </View>
    </Page>
  );
}

/** How far each flower leans off the shared column, so the bunch never reads as a table. */
const LEAN = [22, 58, 4, 44, 14, 52, 8, 36] as const;
/** The bunch as a labelled plate: every exercise is a flower on its own stem, and the stems meet in the vase. */
function Bunch({ workout, vase }: { workout: Workout; vase: boolean }) {
  const { width, compact, large } = useRoom();
  const { open } = useSheet();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [rows, setRows] = useState<Record<string, { y: number; h: number }>>({});
  const dim = compact ? 58 : 70;
  const foot = vase ? 122 : 0;
  const base = { x: 76, y: box.h - (vase ? 86 : -sp[20]) };
  const place = (uid: string) => (event: LayoutChangeEvent) => { const { y, height } = event.nativeEvent.layout; setRows((was) => (was[uid]?.y === y && was[uid]?.h === height ? was : { ...was, [uid]: { y, h: height } })); };
  return (
    <View style={s.bunch} onLayout={(event) => setBox({ w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height })}>
      <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
        {box.h ? (
          <Svg width={width} height={box.h + sp[24]} style={s.spill}>
            <Path d={pebblePath(width * 0.72, box.h * 0.94, 8, 0.06, 9)} fill={c.butterPale} transform={`translate(${-sp[40]} ${sp[4]})`} />
            {workout.items.map((row, i) => {
              const at = rows[row.uid];
              if (!at) return null;
              const x = LEAN[i % LEAN.length] + dim / 2; const y = at.y + at.h / 2;
              const mid = (y + base.y) / 2;
              return <Path key={row.uid} d={smooth([[x, y], [x + (base.x - x) * 0.25 + (i % 2 ? 10 : -14), mid], [base.x + (i - 2) * 4, base.y]], false)} stroke={i % 2 ? c.olive : c.leaf} strokeWidth={3.5} strokeLinecap="round" fill="none" />;
            })}
          </Svg>
        ) : null}
      </View>
      {workout.items.map((row, i) => {
        const exercise = exerciseOf(row.exerciseId);
        const sum = itemSummary(row);
        const lean = LEAN[i % LEAN.length];
        return (
          <View key={row.uid} onLayout={place(row.uid)} style={large ? null : s.grow}>
            <Press tip={1.2} label={`${exercise.name}. ${sum.sets}, ${sum.reps}, ${sum.load}. See how to do it`} style={s.fill} onPress={() => open(exercise.name, <HowTo workoutId={workout.id} index={i} />)}>
              <Lay order={i} turn={8} from={sp[18]} style={[s.row, { paddingLeft: lean }]}>
                <Bloom index={i} size={dim} sets={row.sets.map(() => false)} />
                <View style={s.fill}>
                  <Txt role={compact ? 'strong' : 'heading'} style={compact ? undefined : s.name}>{exercise.name}</Txt>
                  <Txt role="note" color={c.soft}>{sum.sets}, {sum.reps}</Txt>
                  {compact ? null : <Txt role="noteStrong" color={gouache[i % gouache.length].ink}>{sum.load}</Txt>}
                </View>
              </Lay>
            </Press>
          </View>
        );
      })}
      {vase ? (
        <View pointerEvents="none" aria-hidden style={{ height: foot }}>
          <Svg width={150} height={foot} style={s.spill}>
            <Path d={smooth([[46, 32], [106, 34], [98, 52], [118, 80], [104, 116], [50, 117], [34, 82], [54, 52]], true, 0.9)} fill={c.blue} />
            <Path d="M44 82 q11 -9 22 0 t22 0 t20 0" stroke={c.paper} strokeWidth={4} strokeLinecap="round" fill="none" />
          </Svg>
          <View style={s.figure}><FittedFigure clip={REST_CLIPS[0].clip} width={150} height={190} align="right" /></View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, marginBottom: -sp[32], paddingTop: sp[4] },
  bodyLarge: { marginBottom: 0 },
  head: { gap: 0 },
  bunch: { flex: 1, marginTop: sp[6] },
  grow: { flex: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[12], minHeight: size.button },
  name: { marginBottom: -sp[2] },
  figure: { position: 'absolute', right: -sp[8], bottom: 0 },
  spill: { overflow: 'visible' },
  ends: { flexDirection: 'row', gap: sp[10], paddingTop: sp[6] },
});
