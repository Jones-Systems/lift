// The workouts still to come, each a round-shouldered shape made of its movements' colours, to slide through sideways.
import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { dateOf, longDate } from '../core/history';
import { useInView } from '../core/inview';
import { EXERCISES } from '../core/library';
import { upcoming, workoutMinutes, type PlannedWorkout } from '../core/model';
import type { FormApp } from '../core/useFormApp';
import { Glyph, Mover, springOf, Squash, Txt, useCalm } from './kit';
import { hueOf, radius, sp, time } from './tokens';

const SETTLE_MS = 450;

/** `Tomorrow`, `Friday`, `Monday next week`. */
export function dayWords(day: number): string {
  const { weekday } = dateOf(day);
  if (day === 0) return 'Today';
  if (day === 1) return 'Tomorrow';
  if (day === -1) return 'Yesterday';
  return day > 4 ? `${weekday} next week` : weekday;
}
export const sizeWords = (items: PlannedWorkout['items']) => `${items.length} ${items.length === 1 ? 'movement' : 'movements'}, about ${workoutMinutes(items)} min`;

export function ComingUp({ app, onPick }: { app: FormApp; onPick: (day: number) => void }) {
  const list = upcoming(app.state);
  if (!list.length) return null;
  return (
    <View style={s.section}>
      <Txt role="heading" header style={s.title}>Coming up</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.lane}>
        {list.map((workout, n) => <Shape key={workout.id} workout={workout} order={n} selected={workout.day === app.state.selectedDay} onPress={() => onPick(workout.day)} />)}
      </ScrollView>
    </View>
  );
}

function Shape({ workout, order, selected, onPress }: { workout: PlannedWorkout; order: number; selected: boolean; onPress: () => void }) {
  const [first, ...rest] = workout.items;
  const lead = hueOf(first.exerciseId);
  const calm = useCalm();
  const { ref, onLayout: look, seen } = useInView();
  // Bands folding away above can bring this into view without any scrolling, so look again once they have settled.
  useEffect(() => {
    if (seen) return undefined;
    const timer = setTimeout(look, SETTLE_MS);
    return () => clearTimeout(timer);
  });
  const at = useSharedValue(calm ? 1 : 0);
  useEffect(() => { if (seen) at.value = calm ? 1 : withDelay(order * time.stagger, withSpring(1, springOf('swing'))); }, [seen, calm, order, at]);
  const swing = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * sp[28] }, { rotate: `${(1 - at.value) * 3}deg` }] }));
  const names = workout.items.map((item) => EXERCISES[item.exerciseId].name).join(', ');
  return (
    <View ref={ref} onLayout={look}><Reanimated.View style={swing}>
      <Squash give={0.04} state={{ selected }} onPress={onPress} hint="Shows it above" style={[s.shape, { backgroundColor: lead.base }]}
        label={`${workout.title}, ${longDate(workout.day)}. ${sizeWords(workout.items)}: ${names}`}>
        <View style={s.lead}>
          <View style={s.day}>
            <Txt role="strong" color={lead.on} style={s.grow}>{dayWords(workout.day)}</Txt>
            {selected ? <View style={[s.tick, { backgroundColor: lead.on }]}><Glyph name="check" size={18} color={lead.base} weight={4} /></View> : null}
          </View>
          <Txt role="heading" color={lead.on}>{workout.title}</Txt>
          <Txt role="body" color={lead.on}>{sizeWords(workout.items)}</Txt>
          <Name id={first.exerciseId} />
        </View>
        {rest.map((item, n) => {
          const hue = hueOf(item.exerciseId);
          return (
            <Unfold key={item.key} go={seen} order={n + 1} delay={order}>
              <View style={[s.stripe, { backgroundColor: hue.base }, n === rest.length - 1 && s.last]}><Name id={item.exerciseId} /></View>
            </Unfold>
          );
        })}
      </Squash>
    </Reanimated.View></View>
  );
}

/** The stripes arrive folded over one another and open out like a fan. */
function Unfold({ go, order, delay, children }: { go: boolean; order: number; delay: number; children: ReactNode }) {
  const calm = useCalm();
  const fold = useSharedValue(calm ? 0 : -order * sp[20]);
  useEffect(() => { if (go) fold.value = calm ? 0 : withDelay((delay + 3) * time.stagger, withSpring(0, springOf('swing'))); }, [go, calm, delay, fold]);
  const open = useAnimatedStyle(() => ({ transform: [{ translateY: fold.value }] }));
  return <Reanimated.View style={open}>{children}</Reanimated.View>;
}

function Name({ id }: { id: PlannedWorkout['items'][number]['exerciseId'] }) {
  const hue = hueOf(id);
  return <View style={s.name}><Mover id={id} hue={hue} size={sp[36]} floor={false} fit /><Txt role="strong" color={hue.on} style={s.grow}>{EXERCISES[id].short}</Txt></View>;
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  section: { gap: sp[12] },
  title: { paddingHorizontal: sp[24] },
  lane: { paddingHorizontal: sp[20], gap: sp[12] },
  shape: { width: sp[260], borderRadius: radius.blob, overflow: 'hidden' },
  lead: { paddingHorizontal: sp[22], paddingTop: sp[18], paddingBottom: sp[30], gap: sp[2] },
  day: { flexDirection: 'row', alignItems: 'center', minHeight: sp[28] },
  tick: { width: sp[28], height: sp[28], borderRadius: sp[14], alignItems: 'center', justifyContent: 'center' },
  stripe: { marginTop: -sp[24], borderTopLeftRadius: sp[28], borderTopRightRadius: sp[28], paddingTop: sp[6], paddingBottom: sp[28], paddingHorizontal: sp[22] },
  last: { paddingBottom: sp[10] },
  name: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: sp[40] },
});
