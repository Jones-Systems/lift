// Before a workout: its flowers stand in the vase still unpainted, and each one says what it is. Nothing starts here
// until Start is pressed.
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth } from '../t3t4-core/draw';
import { DAYS, exerciseOf, isSaved, itemSummary, plural, TODAY, todayWorkout, totalSets, weekdayOf, type State, type Workout } from '../t3t4-core/model';
import { Bloom, flowerOf, vaseOf } from './flowers';
import { Button, Lay, pebblePath, Press, Txt } from './kit';
import { Page, useSheet } from './stage';
import { c, gouache, size, sp } from './tokens';
import { FittedFigure, REST_CLIPS } from './WorkoutFigure';
import { useBigText } from './WorkoutPaper';
import { HowTo } from './WorkoutSheets';

/** The next planned workout after today. */
function upcoming(state: State): { workout: Workout; when: string } | null {
  const day = DAYS.find((d) => d.ms > TODAY && state.workouts.some((workout) => workout.dayId === d.id));
  const workout = day && state.workouts.find((w) => w.dayId === day.id);
  return day && workout ? { workout, when: weekdayOf(day.ms) } : null;
}

export function ReadyView() {
  const { state, act, go } = useDemo();
  const { compact } = useRoom();
  const large = useBigText();
  const saved = isSaved(state);
  const next = saved ? upcoming(state) : null;
  const workout = next?.workout ?? todayWorkout(state);
  const start = () => act({ type: 'start', workoutId: workout.id, now: Date.now() });
  const begin = <Button label={saved ? 'Start it early' : 'Start workout'} icon={large ? undefined : 'play'} testID="t3-start" onPress={start} />;
  const edit = <Button label="Edit" tone="quiet" hint="Opens this workout in your plan" onPress={() => { act({ type: 'day', id: workout.dayId }); go('plan', 'edit'); }} />;
  return (
    <Page id="workout-ready" footer={large ? begin : <View style={s.ends}><View style={s.fill}>{begin}</View>{edit}</View>}>
      <View style={[s.body, large && s.bodyLarge]}>
        <Lay turn={0} from={sp[10]}>
          <Txt role="aside" color={c.terracottaDeep}>{saved ? 'Today’s workout is done.' : 'Ready when you are'}</Txt>
          <Txt role={compact ? 'title' : 'hero'} accessibilityRole="header">{workout.title}</Txt>
          <Txt role="note" color={c.soft}>{next ? `Next, on ${next.when}. ` : ''}About {workout.minutes} minutes, {next ? '' : `${plural(workout.items.length, 'exercise')}, `}{plural(totalSets(workout), 'set')}</Txt>
        </Lay>
        <Bunch key={workout.id} workout={workout} vase={!large} />
        {large ? edit : null}
      </View>
    </Page>
  );
}

/** How far each flower leans off the shared column, so the bunch never reads as a table. */
const LEAN = [14, 38, 0, 30, 8, 34, 4, 24] as const;
/** The bunch as a labelled plate: every exercise is a flower on its own stem, and the stems meet in the vase. */
function Bunch({ workout, vase }: { workout: Workout; vase: boolean }) {
  const { width, compact } = useRoom();
  const large = useBigText();
  const { open } = useSheet();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [rows, setRows] = useState<Record<string, { y: number; h: number }>>({});
  const dim = compact ? 54 : 70;
  const leanOf = (i: number) => LEAN[i % LEAN.length] * (compact ? 0.6 : 1);
  const pot = compact ? 0.62 : 1;
  const foot = vase ? 122 * pot : 0;
  const base = { x: 62 * pot, y: box.h - (vase ? 86 * pot : -sp[20]) };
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
              const x = leanOf(i) + dim / 2; const y = at.y + at.h / 2;
              const mid = (y + base.y) / 2;
              return <Path key={row.uid} d={smooth([[x, y], [x + (base.x - x) * 0.3 + (i % 2 ? 6 : -10), mid], [base.x + (i - 2) * 4, base.y]], false)} stroke={i % 2 ? c.olive : c.leaf} strokeWidth={3.5} strokeLinecap="round" fill="none" />;
            })}
          </Svg>
        ) : null}
      </View>
      {workout.items.map((row, i) => {
        const exercise = exerciseOf(row.exerciseId);
        const sum = itemSummary(row);
        const lean = leanOf(i);
        const load = <Txt role="noteStrong" color={gouache[flowerOf(row.exerciseId)].ink}>{sum.load}</Txt>;
        return (
          <View key={row.uid} onLayout={place(row.uid)} style={large ? null : s.grow}>
            <Press tip={1.2} label={`${exercise.name}. ${sum.sets}, ${sum.reps}, ${sum.load}. See how to do it`} style={s.fill} onPress={() => open(exercise.name, <HowTo workoutId={workout.id} index={i} />)}>
              <Lay order={i} from={sp[18]} style={[s.row, { paddingLeft: lean }]}>
                <Bloom index={flowerOf(row.exerciseId)} size={dim} sets={row.sets.map(() => false)} outlined />
                <View style={[s.fill, { marginLeft: (leanOf(1) - lean) * 0.5 }]}>
                  <Txt role={compact ? 'strong' : 'heading'} style={compact ? undefined : s.name}>{exercise.name}</Txt>
                  <Txt role="note" color={c.soft}>{sum.sets}, {sum.reps}{compact && !large ? <>, {load}</> : null}</Txt>
                  {compact && !large ? null : load}
                </View>
              </Lay>
            </Press>
          </View>
        );
      })}
      {vase ? (
        <View pointerEvents="none" aria-hidden style={{ height: foot }}>
          <Svg width={150 * pot} height={foot} viewBox="0 0 150 122" style={s.spill}>
            <Path d={smooth([[32, 32], [92, 34], [84, 52], [104, 80], [90, 116], [36, 117], [20, 82], [40, 52]], true, 0.9)} fill={vaseOf(workout.title)} />
            <Path d="M30 82 q11 -9 22 0 t22 0 t20 0" stroke={c.paper} strokeWidth={4} strokeLinecap="round" fill="none" />
          </Svg>
          <View style={s.figure}><FittedFigure clip={REST_CLIPS[0].clip} width={compact ? 90 : 136} height={compact ? 98 : 156} align="right" /></View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, marginBottom: -sp[32], paddingTop: sp[4] },
  bodyLarge: { marginBottom: 0, gap: sp[16] },
  bunch: { flex: 1, marginTop: sp[6] },
  grow: { flex: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[12], minHeight: size.touch + sp[4] },
  name: { marginBottom: -sp[2] },
  figure: { position: 'absolute', right: -sp[8], bottom: 0 },
  spill: { overflow: 'visible' },
  ends: { flexDirection: 'row', gap: sp[10], paddingTop: sp[6] },
});
