// The sets, side by side: today's above, last time's below it. A written set opens to be changed; one still to come can be
// left out. The short line under a set moves on when it is written.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { isDone, lastFor, MOVEMENTS, nowLog, numbers, shortText, spokenEntry, type Action, type State } from './model';
import { useTextScale } from '../../../variants/a/theme';
import { c, k, motion, s, tabular, type } from './tokens';
import { T } from './ui';

const easing = Easing.bezier(...motion.out);

export function SetStrip({ state, act, width, reduceMotion }: { state: State; act: (a: Action) => void; width: number; reduceMotion: boolean }) {
  const m = MOVEMENTS[state.at], l = nowLog(state), at = state.edit?.set ?? l.done.length, shown = at < l.planned;
  const [view, setView] = useState(width), scroll = useRef<ScrollView | null>(null);
  const { fontScale } = useTextScale(), slot = Math.max(k.slotMin * Math.max(1, Math.min(fontScale, type.small.cap)), (view - 2 * (k.gutter - k.slotPad) - k.target) / Math.max(3, l.planned)), x = useRef(new Animated.Value(at * slot)).current;
  useEffect(() => {
    if (reduceMotion) x.setValue(at * slot); else Animated.timing(x, { toValue: at * slot, duration: motion.settle, easing, useNativeDriver: false }).start();
    // Keeps the next set and a glimpse of the one after in view, and leaves the row alone when they already are.
    const over = (at + 1.6) * slot - view; scroll.current?.scrollTo({ x: over > slot / 2 ? over : 0, animated: !reduceMotion });
  }, [at, slot, view, x, reduceMotion]);
  const { undo } = state;
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={s.stripIn} onLayout={(e) => setView(e.nativeEvent.layout.width)} testID="wk4-sets" accessibilityLabel="Sets">
      <View style={s.row}>
        {Array.from({ length: l.planned }, (_, i) => {
          const done = l.done[i] ?? null, editing = state.edit?.set === i, now = i === l.done.length, last = lastFor(m, i), e = editing || (now && !state.edit) ? numbers(state) : done ?? (now ? l.draft : { kg: l.draft.kg, reps: m.plan.reps });
          const undoes = undo?.move === state.at && undo.set === i && (undo.kind === 'logged' || undo.kind === 'changed' || undo.kind === 'added');
          const status = editing ? 'changing now' : done ? 'written' : now ? 'next' : 'still to come';
          return (
            <View key={i} style={[s.slot, { width: slot }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Set ${i + 1}, ${status}: ${spokenEntry(m, e)}${last ? `. Last time ${spokenEntry(m, last)}` : ''}`} accessibilityHint={done ? 'Opens this set so you can change it' : 'Lets you leave this set out'}
                onPress={() => act(editing ? { type: 'leave-edit' } : done ? { type: 'edit', set: i } : { type: 'ask', set: i })} testID={`wk4-set-${i + 1}`} style={({ pressed }) => [s.slotTop, pressed && s.pressed]}>
                <View style={s.setName}>{done && !editing ? <Icon name="check" size={k.iconTiny} color={c.green} /> : null}<T as="label" tone={done || now ? 'ink' : 'soft'}>{`Set ${i + 1}`}</T></View>
                <T as={done || now ? 'set' : 'setLater'} tone={done || now ? 'ink' : 'soft'} style={tabular} numberOfLines={1} testID={`wk4-set-${i + 1}-value`}>{shortText(m, e)}</T>
              </Pressable>
              {undoes ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Undo set ${i + 1}`} onPress={() => act({ type: 'undo' })} testID="wk4-undo" hitSlop={4} style={({ pressed }) => [s.slotFoot, pressed && s.pressed]}><T as="labelStrong" tone="green" style={s.under}>Undo</T></Pressable>
              ) : <View style={s.slotFoot}><T as="small" tone="soft" style={tabular} numberOfLines={1}>{last ? `last ${shortText(m, last, true)}` : 'new'}</T></View>}
            </View>
          );
        })}
        <Pressable accessibilityRole="button" accessibilityLabel="Add a set" onPress={() => act({ type: 'add-set' })} testID="wk4-add-set" style={({ pressed }) => [s.add, pressed && s.pressed]}>
          <View style={s.addTop}><Icon name="plus" size={k.icon} color={c.green} /></View><View style={s.slotFoot} />
        </Pressable>
        {shown && !isDone(l) || state.edit ? <Animated.View pointerEvents="none" style={[s.marker, { width: slot - 2 * k.slotPad - 6, transform: [{ translateX: Animated.add(x, k.slotPad) }] }]} /> : null}
      </View>
    </ScrollView>
  );
}
