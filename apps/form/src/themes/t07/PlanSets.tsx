// Every set of a planned movement as a ball on a ribbon: a heavier set is a bigger ball. The chosen one can be changed.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { EXERCISES, loadText, numberText, repsText } from '../core/library';
import type { PlanItem, PlanSet } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Pill, Roll, Round, springOf, Squash, Txt, useCalm } from './kit';
import { c, fade, hueOf, radius, sp, time, type Hue } from './tokens';

/** The heaviest set's ball; a narrow phone gets a smaller one so three sets and both buttons still fit. */
const BALL = { usual: sp[76], narrow: sp[68] } as const;
const NARROW = 380;
const MOST = 6;

/** A ball's size as a share of the largest, from its weight beside the heaviest set of the movement. */
export const ballShare = (kg: number, heaviest: number) => (heaviest > 0 ? Math.max(0.62, 0.3 + 0.7 * (kg / heaviest)) : 0.8);

export function PlanSets({ app, item, workoutId }: { app: FormApp; item: PlanItem; workoutId: string }) {
  const [picked, pick] = useState(0);
  const { large } = useThemeText();
  const biggest = useWindowDimensions().width < NARROW ? BALL.narrow : BALL.usual;
  const hue = hueOf(item.exerciseId);
  const { sets, exerciseId, key } = item;
  const calm = useCalm();
  const lane = useRef<ScrollView | null>(null);
  const count = useRef(sets.length);
  useEffect(() => {
    const grew = sets.length > count.current;
    count.current = sets.length;
    if (!grew) return undefined;
    const frame = requestAnimationFrame(() => lane.current?.scrollToEnd({ animated: !calm }));
    return () => cancelAnimationFrame(frame);
  }, [sets.length, calm]);
  const chosen = Math.min(picked, sets.length - 1);
  const set = sets[chosen];
  const heaviest = Math.max(...sets.map((one) => one.kg));
  const nudge = (field: 'reps' | 'kg', direction: 1 | -1) => app.act({ type: 'plan-set', workoutId, key, index: chosen, field, direction });
  return (
    <View style={s.sets}>
      <View style={[s.tip, large && s.tipLarge]}>
        <Txt role="lead" color={hue.on} style={large ? undefined : s.grow}>{sets.length > 1 ? `${sets.length} sets` : '1 set'}</Txt>
        <View style={s.more}>
          <Pill small tone="white" label="Remove" hint="Takes away the last set" disabled={sets.length <= 1} onPress={() => app.act({ type: 'plan-remove-set', workoutId, key })} />
          <Pill small tone="white" label="Add a set" disabled={sets.length >= MOST} onPress={() => { pick(sets.length); app.act({ type: 'plan-add-set', workoutId, key }); }} />
        </View>
      </View>
      <ScrollView ref={lane} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.lane, large && s.laneLarge]}>
        <View style={[s.ribbon, { top: biggest - sp[6], backgroundColor: hue.on }]} />
        {sets.map((one, n) => (
          <SetBall key={n} set={one} biggest={biggest} hue={hue} order={n} share={ballShare(one.kg, heaviest)} selected={n === chosen} load={one.kg > 0 ? loadText(exerciseId, one.kg) : 'bodyweight'}
            label={`Set ${n + 1} of ${sets.length}, ${repsText(exerciseId, one.reps)}, ${loadText(exerciseId, one.kg)}`} onPress={() => pick(n)} />
        ))}
      </ScrollView>
      <View style={[s.dials, large && s.dialsLarge]}>
        <Dial hue={hue} value={String(set.reps)} unit={EXERCISES[exerciseId].unit === 'seconds' ? 'seconds' : set.reps === 1 ? 'rep' : 'reps'} label={`Set ${chosen + 1}: ${repsText(exerciseId, set.reps)}`}
          less="Fewer reps" more="More reps" onStep={(direction) => nudge('reps', direction)} />
        <Dial hue={hue} value={set.kg > 0 ? numberText(set.kg) : ''} unit={set.kg > 0 ? (EXERCISES[exerciseId].each ? 'kg each' : 'kg') : 'Bodyweight'} label={`Set ${chosen + 1}: ${loadText(exerciseId, set.kg)}`}
          less="Lighter" more="Heavier" stop={set.kg <= 0} onStep={(direction) => nudge('kg', direction)} />
      </View>
    </View>
  );
}

/** Rolls in along the ribbon when the band opens, then swells or shrinks as its weight changes. */
function SetBall({ set, biggest, hue, order, share, selected, load, label, onPress }: {
  set: PlanSet; biggest: number; hue: Hue; order: number; share: number; selected: boolean; load: string; label: string; onPress: () => void;
}) {
  const calm = useCalm();
  const size = useSharedValue(share);
  const roll = useSharedValue(calm ? 0 : -(order + 1) * sp[60]);
  useEffect(() => { size.value = calm ? share : withSpring(share, springOf('bounce')); }, [share, calm, size]);
  useEffect(() => { if (!calm) roll.value = withDelay(order * time.stagger, withSpring(0, springOf('swing'))); }, [calm, order, roll]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: roll.value }] }));
  const ball = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - size.value) * biggest * 0.5 }, { scale: size.value }] }));
  const count = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - size.value) * biggest * 0.5 }, { rotate: `${roll.value}deg` }] }));
  return (
    <Reanimated.View style={place}>
      <Squash give={0.14} label={label} state={{ selected }} onPress={onPress} style={s.set}>
        <View style={[s.ballBox, { width: biggest, height: biggest }]}>
          <Reanimated.View style={[s.ball, { borderRadius: biggest / 2, backgroundColor: selected ? hue.on : hue.tint }, ball]} />
          <Reanimated.View style={count}><Txt role="heading" color={selected ? hue.base : c.ink}>{String(set.reps)}</Txt></Reanimated.View>
        </View>
        <Txt role={selected ? 'smallStrong' : 'small'} color={hue.on} align="center">{load}</Txt>
      </Squash>
    </Reanimated.View>
  );
}

/** One number of the chosen set, big, over its two round buttons on a short ribbon. */
function Dial({ hue, value, unit, label, less, more, stop, onStep }: {
  hue: Hue; value: string; unit: string; label: string; less: string; more: string; stop?: boolean; onStep: (direction: 1 | -1) => void;
}) {
  return (
    <View style={s.dial}>
      <View style={s.value} accessible accessibilityLabel={label} accessibilityLiveRegion="polite">
        {value ? <Roll role="number" text={value} color={hue.on} label={label} /> : null}
        <Txt role={value ? 'strong' : 'heading'} color={hue.on}>{unit}</Txt>
      </View>
      <View style={s.buttons}>
        <View style={[s.bar, { backgroundColor: hue.on }]} />
        <Round icon="minus" label={less} size={sp[56]} fill={c.white} disabled={stop} onPress={() => onStep(-1)} />
        <Round icon="plus" label={more} size={sp[56]} fill={c.white} onPress={() => onStep(1)} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  sets: { gap: sp[8] },
  lane: { paddingHorizontal: sp[14], gap: sp[2], alignItems: 'flex-start' },
  laneLarge: { gap: sp[12] },
  grow: { flex: 1 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingHorizontal: sp[24] },
  tipLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  ribbon: { position: 'absolute', left: sp[24], right: sp[24], height: sp[6], borderRadius: radius.pill, opacity: fade.faint },
  set: { alignItems: 'center', gap: sp[6], paddingHorizontal: sp[2] },
  ballBox: { alignItems: 'center', justifyContent: 'center' },
  ball: { ...StyleSheet.absoluteFill },
  more: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
  dials: { flexDirection: 'row', paddingHorizontal: sp[24], gap: sp[20] },
  dialsLarge: { flexDirection: 'column' },
  dial: { flex: 1, alignItems: 'center', gap: sp[4] },
  value: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', alignContent: 'flex-end', justifyContent: 'center', gap: sp[6], minHeight: sp[52] },
  buttons: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' },
  bar: { position: 'absolute', left: sp[28], right: sp[28], top: sp[26], height: sp[4], opacity: fade.faint },
});
