// The two ways out of a set: an interruption, where everything waits, and the end.
import { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { Action, State } from './model';
import { Button, Words } from './parts';
import { PLAN, totalSets } from './plan';
import { k, skin, sp } from './tokens';

const RISE = 40;
export function LeaveSheet({ state, act, bottom, calm }: { state: State; act: (a: Action) => void; bottom: number; calm: boolean }) {
  const { at, logged, phase } = state, come = useRef(new Animated.Value(calm ? 1 : 0)).current, stay = () => act({ type: 'stay', now: Date.now() });
  useEffect(() => { if (!calm) Animated.timing(come, { toValue: 1, duration: 200, useNativeDriver: false }).start(); }, [calm, come]);
  return (
    <Animated.View style={[s.scrim, { opacity: come }]} testID="wk1-leave-sheet">
      <Pressable style={s.grow} accessibilityLabel="Go back to the set" onPress={stay} />
      <Animated.View accessibilityViewIsModal style={[s.sheet, { paddingBottom: bottom + 12, transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] }) }] }]}>
        <Words title size={27} lead={1.2} most={1.4} accessibilityRole="header">Your place is kept</Words>
        <Words style={s.text} color={skin.soft}>{`${PLAN[at.move].name}, ${phase === 'rest' ? 'resting before set' : 'set'} ${at.set} of ${PLAN[at.move].sets}. ${logged.length ? `${logged.length} ${logged.length === 1 ? 'set' : 'sets'} logged so far.` : 'Nothing is logged yet.'}${phase === 'rest' ? ' The rest clock has stopped.' : ''}`}</Words>
        <Button tall tone="main" label="Carry on" onPress={stay} testID="wk1-stay" />
        <Button tall label="Finish the workout here" onPress={() => act({ type: 'finish' })} testID="wk1-finish" style={s.second} />
      </Animated.View>
    </Animated.View>
  );
}

export function Finished({ state, act, top, bottom }: { state: State; act: (a: Action) => void; top: number; bottom: number }) {
  const { logged, leftAt } = state, all = logged.length === totalSets;
  const back = () => { act({ type: 'reopen' }); if (leftAt !== null) act({ type: 'stay', now: Date.now() }); };
  return (
    <View style={[s.done, { paddingTop: top + 28, paddingBottom: bottom + 12 }]} testID="wk1-finished">
      <ScrollView style={s.grow} showsVerticalScrollIndicator={false}>
        <Words title size={34} lead={1.15} most={1.4} accessibilityRole="header">{all ? 'Every set is logged' : 'Finished early'}</Words>
        <Words style={s.text} color={skin.soft}>{all ? `${totalSets} sets across ${PLAN.length} movements.` : `${logged.length} of ${totalSets} sets logged.`}</Words>
        {PLAN.map((move, m) => {
          const sets = logged.filter((l) => l.move === m); if (!sets.length) return null;
          const even = sets.every((l) => l.kg === sets[0].kg), reps = sets.map((l) => (even || l.kg === null ? `${l.reps}` : `${l.reps} at ${l.kg} kg`)).join(', ');
          return <View key={move.id} style={s.line}><Words size={20} strong>{move.name}</Words><Words size={18} color={skin.soft}>{`${reps}${even ? ` reps${sets[0].kg === null ? ', bodyweight' : ` at ${sets[0].kg} kg`}` : ''}`}</Words></View>;
        })}
      </ScrollView>
      <Button tall icon="undo" label={all ? 'Undo the last set' : 'Go back to the workout'} onPress={back} testID="wk1-reopen" />
      <Button tall tone="plain" label="Start this workout again" onPress={() => act({ type: 'restart' })} testID="wk1-restart" style={s.second} />
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 }, scrim: { ...StyleSheet.absoluteFill, backgroundColor: skin.scrim, justifyContent: 'flex-end' },
  sheet: { backgroundColor: skin.paper, borderTopLeftRadius: k.sheetRadius, borderTopRightRadius: k.sheetRadius, paddingHorizontal: k.gutter, paddingTop: sp.s26 }, text: { marginTop: sp.s8, marginBottom: sp.s22 }, second: { marginTop: sp.s10 },
  done: { ...StyleSheet.absoluteFill, backgroundColor: skin.paper, paddingHorizontal: k.gutter }, line: { marginBottom: sp.s20 },
});
