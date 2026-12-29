// The log. It sits at the foot of the screen in every state and no part of it moves when the rest of the screen changes.
import { useRef } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { loggedAt, type Action, type State } from './model';
import { PLAN } from './plan';
import { Button, Glyph, Stepper, Words } from './parts';
import { k, skin, sp } from './tokens';

/** The button changes meaning when a set is logged, so a second tap of a double tap is not taken as the next answer. */
const SETTLE_MS = 600;

export function LogPanel({ state, act, bottom, onLayout }: { state: State; act: (a: Action) => void; bottom: number; onLayout: (e: LayoutChangeEvent) => void }) {
  const { at, draft, fixing, phase } = state, shown = fixing?.move ?? at.move, move = PLAN[shown], changed = useRef(0);
  const main = (a: Action) => () => { const now = Date.now(); if (now - changed.current < SETTLE_MS) return; changed.current = now; act(a); };
  return (
    <View style={[s.panel, { paddingBottom: bottom }]} onLayout={onLayout} testID="wk1-log">
      <View style={s.sets}>
        {Array.from({ length: move.sets }, (_, i) => i + 1).map((set) => {
          const done = loggedAt(state, { move: shown, set }), here = fixing ? fixing.set === set : at.set === set, name = `Set ${set}`;
          const what = done ? (done.kg === null ? `${done.reps} reps` : `${done.reps} × ${done.kg}`) : name;
          const body = <><View style={s.setWords}>{done ? <Glyph name="check" size={17} color={skin.green} /> : null}<Words size={17} most={1.3} strong={here || !!done} color={here || done ? skin.ink : skin.soft} numberOfLines={1}>{what}</Words></View><View style={[s.bar, here && s.barHere]} /></>;
          if (!done) return <View key={set} style={s.set} accessible accessibilityLabel={`${name}${here ? ', now' : ', to come'}`}>{body}</View>;
          return <Pressable key={set} style={({ pressed }) => [s.set, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={`${name}, logged ${done.reps} reps${done.kg === null ? '' : ` at ${done.kg} kilograms`}. Change it`} onPress={() => act({ type: 'fix', place: { move: shown, set } })} testID={`wk1-set-${set}`}>{body}</Pressable>;
        })}
      </View>
      <View style={s.steppers}>
        <Stepper value={draft.reps} unit="reps" name="reps" onStep={(by) => act({ type: 'step', field: 'reps', by })} testID="wk1-reps" />
        {draft.kg === null ? <View style={s.body}><Words size={19} most={1.2} strong style={s.centre}>Bodyweight</Words></View> : <Stepper value={draft.kg} unit="kg" name="weight" onStep={(by) => act({ type: 'step', field: 'kg', by })} testID="wk1-kg" />}
      </View>
      {fixing ? (
        <View style={s.pair}><Button tall tone="white" label="Cancel" onPress={() => act({ type: 'cancel-fix' })} testID="wk1-fix-cancel" /><Button tall tone="main" label={`Save set ${fixing.set}`} onPress={() => act({ type: 'save-fix' })} testID="wk1-fix-save" style={s.grow} /></View>
      ) : phase === 'rest' ? <Button tall tone="main" label={at.set === 1 ? `Start ${move.name.toLowerCase()}` : `Start set ${at.set}`} onPress={main({ type: 'start-set' })} testID="wk1-main" />
        : <Button tall tone="main" label={`Log set ${at.set}`} onPress={() => main({ type: 'log', now: Date.now() })()} testID="wk1-main" />}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: skin.mist, borderTopLeftRadius: k.sheetRadius, borderTopRightRadius: k.sheetRadius, paddingHorizontal: k.gutter, paddingTop: sp.s4 },
  sets: { flexDirection: 'row', gap: sp.s12, height: k.sets }, set: { flex: 1, justifyContent: 'center' }, setWords: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s6 },
  bar: { height: k.bar, borderRadius: k.bar, backgroundColor: skin.clear }, barHere: { backgroundColor: skin.green }, pressed: { opacity: k.pressed },
  steppers: { flexDirection: 'row', gap: sp.s16, marginTop: sp.s12, marginBottom: sp.s14 }, body: { flex: 1, alignItems: 'center', justifyContent: 'center' }, centre: { textAlign: 'center' },
  pair: { flexDirection: 'row', gap: sp.s10 }, grow: { flex: 1 },
});
