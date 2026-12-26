// What a stop on the route opens into: the exercise in its own small landscape, how to do it, and every set as a step.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { exerciseOf, loadText, type PlanItem, type Workout } from '../t3t4-core/model';
import { Hill, pinePath, Press, ridgePath, Rise, RoundButton, SignButton, Txt } from './kit';
import { Footprint } from './land';
import { SwapSheet } from './PlanSheets';
import { useSheet } from './stage';
import { TrailFigure } from './Figure';
import { c, size, sp } from './tokens';

const VIEW = 186;

function Stepper({ value, unit, less, more, canLess = true }: { value: string; unit: string; less: () => void; more: () => void; canLess?: boolean }) {
  return (
    <View style={s.stepper}>
      <Txt role="heading" center accessibilityLiveRegion="polite">{value}</Txt>
      <View style={s.buttons}>
        <RoundButton icon="minus" label={`Less: ${unit}`} onPress={less} disabled={!canLess} color={c.day} />
        <RoundButton icon="plus" label={`More: ${unit}`} onPress={more} color={c.day} />
      </View>
    </View>
  );
}

export function PlanStop({ workout, row, done, locked }: { workout: Workout; row: PlanItem; done: readonly boolean[]; /** A day already walked can be read but not changed. */ locked: boolean }) {
  const { act } = useDemo();
  const { width, fontScale } = useRoom();
  const { open } = useSheet();
  const [picked, setPicked] = useState(0);
  const exercise = exerciseOf(row.exerciseId);
  const at = Math.min(picked, row.sets.length - 1);
  const set = row.sets[at];
  const wide = width - sp[10] * 2;
  const big = fontScale > 1.4;
  const ids = { workoutId: workout.id, uid: row.uid };
  const change = (next: { reps?: number; kg?: number }) => act({ type: 'edit-set', ...ids, set: at, ...next });
  const step = exercise.timed ? 5 : 1;
  const count = (reps: number) => (exercise.timed ? `${reps} seconds` : `${reps} ${reps === 1 ? 'rep' : 'reps'}`);
  return (
    <Rise from={22} style={s.clearing}>
      <Hill color={c.day} seed={12} crest={18}>
        <View style={{ height: VIEW + sp[12] }}>
          <Svg pointerEvents="none" width={wide} height={VIEW + 12} style={StyleSheet.absoluteFill}>
                        <Path d={ridgePath(6, wide, 40, 200, 3, 0.7)} fill={c.mist} transform="translate(0 84)" />
            <Path d={`${pinePath(wide * 0.9, 166, 46)} ${pinePath(wide * 0.8, 170, 32)}`} fill={c.moss} />
            <Path d={`M0 168 C${wide * 0.25} 156 ${wide * 0.6} 172 ${wide} 158 L${wide} ${VIEW + 2} C${wide * 0.7} ${VIEW + 16} ${wide * 0.42} ${VIEW - 6} 0 ${VIEW + 8} Z`} fill={c.sage} />
          </Svg>
          <View style={s.scene}>
            <TrailFigure exercise={exercise} size={VIEW - 4} />
            {big ? null : <Txt role="heading" style={s.cue}>{exercise.cue}</Txt>}
          </View>
        </View>
        <View style={s.body}>
          {big ? <Txt role="heading">{exercise.cue}</Txt> : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.prints}>
            {row.sets.map((one, i) => {
              const on = i === at && !locked;
              const words = `Set ${i + 1}: ${count(one.reps)}, ${loadText(exercise, one.kg)}${done[i] ? ', done' : ''}`;
              const print = (
                <View style={[s.print, on && s.printOn, { marginTop: i % 2 ? sp[10] : 0 }]}>
                  <Footprint size={30} angle={i % 2 ? 14 : -10} color={done[i] ? c.clay : on ? c.forest : c.moss} />
                  <Txt role="noteStrong" center>{count(one.reps)}</Txt>
                  <Txt role="note" center>{loadText(exercise, one.kg)}</Txt>
                </View>
              );
              return locked ? <View key={i} accessible accessibilityLabel={words}>{print}</View> : <Press key={i} label={words} hint="Choose this set to change it" selected={on} onPress={() => setPicked(i)}>{print}</Press>;
            })}
            {locked || row.sets.length >= 6 ? null : (
              <Press label="Add a set" onPress={() => { act({ type: 'add-set', ...ids }); setPicked(row.sets.length); }}>
                <View style={[s.print, { marginTop: row.sets.length % 2 ? sp[10] : 0 }]}><View style={s.plus}><RoundPlus /></View><Txt role="noteStrong" center>Add a set</Txt></View>
              </Press>
            )}
          </ScrollView>
          {locked ? null : (
            <>
              <View style={s.editor}>
                <Txt role="noteStrong" color={c.soft} center>{row.sets.length > 1 ? `Change set ${at + 1}` : 'Change this set'}</Txt>
                <View style={[s.pair, big && s.stack]}>
                  <Stepper value={count(set.reps)} unit={exercise.timed ? 'seconds' : 'reps'} less={() => change({ reps: set.reps - step })} more={() => change({ reps: set.reps + step })} canLess={set.reps > step} />
                  {exercise.timed ? null : <Stepper value={loadText(exercise, set.kg)} unit="weight" less={() => change({ kg: set.kg - 1 })} more={() => change({ kg: set.kg + 1 })} canLess={set.kg > 0} />}
                </View>
              </View>
              <View style={s.actions}>
                <SignButton small label="Swap exercise" icon="repeat" tone="main" onPress={() => open('Swap exercise', <SwapSheet workoutId={workout.id} row={row} />)} />
                {row.sets.length > 1 ? <SignButton small point={false} label="Remove a set" tone="quiet" onPress={() => act({ type: 'remove-set', ...ids })} /> : null}
              </View>
            </>
          )}
          <View style={s.how}>{exercise.steps.map((line, i) => <Txt key={line}><Txt role="strong">{`${['First', 'Then', 'Last'][i]}: `}</Txt>{line.charAt(0).toLowerCase() + line.slice(1)}</Txt>)}</View>
        </View>
      </Hill>
    </Rise>
  );
}
const RoundPlus = () => <Svg width={30} height={30}><Circle cx={15} cy={15} r={13} stroke={c.fern} strokeWidth={2.4} strokeDasharray="4 5" fill="none" /><Path d="M15 9 L15 21 M9 15 L21 15" stroke={c.forest} strokeWidth={2.6} strokeLinecap="round" /></Svg>;

const s = StyleSheet.create({
  clearing: { marginHorizontal: sp[10], marginBottom: sp[20] }, scene: { flexDirection: 'row', alignItems: 'center', paddingTop: sp[8] }, cue: { flex: 1, paddingRight: sp[18], paddingBottom: sp[40] },
  body: { paddingHorizontal: sp[16], paddingTop: sp[14], paddingBottom: sp[20], gap: sp[14] },
  bleed: { marginHorizontal: -sp[16], flexGrow: 0 }, prints: { paddingHorizontal: sp[10], gap: sp[2] },
  print: { minWidth: sp[72] + sp[18], alignItems: 'center', paddingVertical: sp[10], paddingHorizontal: sp[10], borderRadius: sp[28] }, printOn: { backgroundColor: c.dawn }, plus: { height: sp[32], justifyContent: 'center' },
  editor: { backgroundColor: c.dawn, borderRadius: sp[28], paddingVertical: sp[12], paddingHorizontal: sp[8], gap: sp[4] }, pair: { flexDirection: 'row' }, stack: { flexDirection: 'column', gap: sp[14] },
  stepper: { flex: 1, gap: sp[8], alignItems: 'center' }, buttons: { flexDirection: 'row', gap: sp[24] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[10] }, how: { gap: sp[6] },
});
