// Every set of one exercise, sideways: each card has its own reps and weight.
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { exerciseOf, loadText, repsText, type PlanItem } from '../t3t4-core/model';
import { Icon, Lay, Paper, Press, Txt } from './kit';
import { c, motion, size, sp } from './tokens';

export function PlanSets({ workoutId, item }: { /** The plan these sets belong to; without one they are done and only shown. */ workoutId?: string; item: PlanItem }) {
  const { act } = useDemo();
  const { width: screen, fontScale } = useRoom();
  const exercise = exerciseOf(item.exerciseId);
  const strip = useRef<ScrollView>(null);
  const count = useRef(item.sets.length);
  // A new set lands at the far end; bring it into view.
  useEffect(() => { if (item.sets.length > count.current) strip.current?.scrollToEnd({ animated: true }); count.current = item.sets.length; }, [item.sets.length]);
  // Two whole cards fit, or one with large text; the next one only shows its edge, so no control is ever cut in half.
  const across = fontScale > 1.4 ? 1 : 2;
  const width = (screen - size.gutter * 2.5 - PAD - PEEK - GAP * across) / across;
  const change = (set: number, reps?: number, kg?: number) => { if (workoutId) act({ type: 'edit-set', workoutId, uid: item.uid, set, reps, kg }); };
  return (
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={s.row}>
      {item.sets.map((set, i) => (
        <Lay key={i} order={i} style={{ width: workoutId ? width : undefined }}>
          <Paper seed={i + 51} r={24} style={s.card}>
            <Txt role="noteStrong">Set {i + 1}</Txt>
            {!workoutId ? <><Txt role="heading">{repsText(exercise, set.reps)}</Txt><Txt role="note">{loadText(exercise, set.kg)}</Txt></> : (
              <>
                <Stepper value={set.reps} unit={exercise.timed ? 'sec' : 'reps'} what={`${exercise.timed ? 'seconds' : 'reps'}, set ${i + 1}`} by={exercise.timed ? 5 : 1} low={exercise.timed ? 5 : 1} onChange={(reps) => change(i, reps)} />
                {set.kg > 0
                  ? <Stepper value={set.kg} unit={exercise.each ? 'kg each' : 'kg'} what={`weight, set ${i + 1}`} by={1} low={0} onChange={(kg) => change(i, undefined, kg)} />
                  : <View style={s.body}><Txt role="noteStrong" style={s.shrink}>Bodyweight</Txt>{exercise.timed ? null : <Tap icon="plus" label={`Add weight, set ${i + 1}`} onPress={() => change(i, undefined, exercise.kg || 2)} />}</View>}
              </>
            )}
          </Paper>
        </Lay>
      ))}
      {!workoutId ? null : (
        <View style={s.ends}>
          <Press label="Add a set" disabled={item.sets.length >= 6} onPress={() => act({ type: 'add-set', workoutId, uid: item.uid })} style={item.sets.length >= 6 ? s.off : undefined}>
            <Paper color={c.butter} seed={61} r={20} style={s.end}><View><Icon name="plus" size={22} color={c.ink} /></View><Txt role="noteStrong">Add a set</Txt></Paper>
          </Press>
          {item.sets.length > 1 ? (
            <Press label="Remove the last set" onPress={() => act({ type: 'remove-set', workoutId, uid: item.uid })}>
              <Paper seed={63} r={20} lift={false} style={s.end}><View><Icon name="minus" size={22} color={c.ink} /></View><Txt role="noteStrong">One fewer</Txt></Paper>
            </Press>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}
const PAD = sp[8];
const GAP = sp[6];
/** How much of the next card shows at the edge. */
const PEEK = sp[6];

function Tap({ icon, label, onPress, disabled }: { icon: 'plus' | 'minus'; label: string; onPress: () => void; disabled?: boolean }) {
  return <Press label={label} onPress={onPress} disabled={disabled} tip={2}><Paper pebble lift={false} color={c.cream} seed={3} style={[s.tap, disabled && s.off]}><View><Icon name={icon} size={22} color={c.ink} /></View></Paper></Press>;
}
function Stepper({ value, unit, what, by, low, onChange }: { value: number; unit: string; what: string; by: number; low: number; onChange: (value: number) => void }) {
  const { reduceMotion } = useDemo();
  const hop = useSharedValue(0);
  const was = useRef(value);
  useEffect(() => {
    if (was.current === value) return;
    const way = value > was.current ? -1 : 1;
    was.current = value;
    if (!reduceMotion) hop.value = withSequence(withTiming(way * 5, { duration: 60 }), withSpring(0, motion.snip));
  }, [value, hop, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }));
  return (
    <View style={s.stepper}>
      <Tap icon="minus" label={`${what.startsWith('weight') ? 'Less' : 'Fewer'} ${what}`} disabled={value <= low} onPress={() => onChange(Math.max(low, value - by))} />
      <Reanimated.View style={[s.value, moved]} accessibilityLiveRegion="polite" accessible accessibilityLabel={`${value} ${unit}`}>
        <Txt role="heading" center>{value}</Txt><Txt role="tab" center color={c.soft}>{unit}</Txt>
      </Reanimated.View>
      <Tap icon="plus" label={`More ${what}`} onPress={() => onChange(value + by)} />
    </View>
  );
}

const s = StyleSheet.create({
  strip: { marginHorizontal: -sp[16], flexGrow: 0 },
  row: { paddingHorizontal: sp[8], paddingVertical: sp[6], paddingBottom: sp[14], gap: sp[6] },
  card: { paddingHorizontal: sp[4], paddingTop: sp[12], paddingBottom: sp[10], gap: sp[4], alignItems: 'center', minWidth: size.touch * 2 + sp[12] },
  stepper: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', justifyContent: 'space-between' },
  /** The unit may run a little under the round buttons, where there is only air. */
  value: { alignItems: 'center', flex: 1, marginHorizontal: -sp[8] },
  tap: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  body: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', justifyContent: 'space-between', minHeight: size.touch, paddingLeft: sp[8] },
  shrink: { flexShrink: 1 },
  ends: { justifyContent: 'center', gap: sp[8], paddingRight: sp[6] },
  end: { minHeight: size.button, paddingHorizontal: sp[16], flexDirection: 'row', alignItems: 'center', gap: sp[8] },
  off: { opacity: size.dim },
});
