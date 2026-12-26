import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon, type IconName } from '../../features/shared/icons';
import { haptic, motionDuration, timingConfig } from '../../features/shared/motion';
import type { Move, Profile, Theme } from '../contract';
import { Type } from '../kit';
import { MoveIcon } from '../MoveIcon';
import { useGlide } from '../Glide';
import { count, loadOf, moveLine } from '../moveText';
import { useStudioFontScale } from '../typeScale';
import { limits, loadNumber, stepLoad } from './model';
import { Stepper, type Side } from './Stepper';

/** `key` stays with the place in the workout, also when another exercise takes it. */
export type Item = { key: number; move: Move; /** New here, so its figure comes up from the ground. */ fresh?: boolean };
export type Way = 'up' | 'down';

const ICON = 56;

function Summary({ item: { move, fresh }, theme, unit, open }: { item: Item; theme: Theme; unit: Profile['unit']; open: boolean }) {
  const large = useStudioFontScale() > 1.3;
  return (
    <>
      <MoveIcon move={move} size={ICON} arrive={!!fresh} playing={open} />
      <View style={s.words}>
        <Type theme={theme} role="strong">{move.name}</Type>
        <Type theme={theme} role="caption" color={theme.muted}>
          {moveLine(move, unit, large)}
        </Type>
      </View>
    </>
  );
}

function Tool({ theme, icon, label, text, disabled = false, hint, onPress }: {
  theme: Theme; icon: IconName; label: string; text: string; disabled?: boolean; hint?: string; onPress(): void;
}) {
  const color = disabled ? theme.muted : theme.action;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled }}
      disabled={disabled} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.tool, { opacity: disabled ? v3.alpha.a50 : pressed ? v3.alpha.a65 : 1 }]}>
      <Icon name={icon} size={20} color={color} />
      <Type theme={theme} color={color} style={[s.verb, { fontFamily: theme.bold }]}>{text}</Type>
    </Pressable>
  );
}

/** The two buttons of a number that stays between `least` and `most`. */
const sides = (noun: string, value: number, least: number, most: number, change: (up: boolean) => void): { less: Side; more: Side } => ({
  less: { icon: 'minus', label: `Decrease ${noun}`, disabled: value <= least, press: () => change(false) },
  more: { icon: 'plus', label: `Increase ${noun}`, disabled: value >= most, press: () => change(true) },
});

type RowProps = {
  item: Item; index: number; total: number; theme: Theme; unit: Profile['unit']; /** Every number gets a line of its own. */ stacked: boolean; open: boolean;
  /** Above its neighbours while it passes them. */ lifted: boolean;
  toggle(): void; change(move: Move): void; shift(way: Way): void; swap(): void; remove(top: number): void;
};

/** One exercise: a short line that opens to change it. */
export function Row({ item, index, total, theme, unit, stacked, open, lifted, toggle, change, shift, swap, remove }: RowProps) {
  const { move } = item;
  const glide = useGlide();
  const up = useRef<View | null>(null), down = useRef<View | null>(null);
  const place = useRef(index);
  // A web page drops the focus of a button that changes places. Give it back, or to its twin at the end of the way.
  useLayoutEffect(() => {
    const way: Way = index < place.current ? 'up' : 'down';
    if (index === place.current) return;
    place.current = index;
    if (Platform.OS !== 'web' || !lifted) return;
    const button = way === 'up' ? (index > 0 ? up : down) : (index < total - 1 ? down : up);
    button.current?.focus();
  }, [index, lifted, total]);
  return (
    <Animated.View ref={glide.ref} onLayout={glide.onLayout} testID={`edit-${move.id}`}
      style={[s.row, { backgroundColor: theme.paper, borderColor: theme.line, zIndex: lifted ? 1 : 0 }, glide.style]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={toggle}
        accessibilityLabel={`${move.name}, ${count(move.sets, 'set')} of ${count(move.reps, 'rep')}, ${loadOf(move, unit)}`}
        accessibilityHint={open ? 'Close' : 'Change this exercise'} style={({ pressed }) => [s.line, pressed && { opacity: v3.alpha.a65 }]}>
        <Summary item={item} theme={theme} unit={unit} open={open} />
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={theme.ink} size={20} />
      </Pressable>
      {open && (
        <View style={[s.panel, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
          <View style={[s.numbers, stacked && s.stacked]}>
            <Stepper theme={theme} wide={stacked} hold value={move.sets} unit={move.sets === 1 ? 'set' : 'sets'}
              {...sides('sets', move.sets, 1, limits.sets, more => change({ ...move, sets: move.sets + (more ? 1 : -1) }))} />
            <Stepper theme={theme} wide={stacked} hold value={move.reps} unit={move.reps === 1 ? 'rep' : 'reps'}
              {...sides('reps', move.reps, 1, limits.reps, more => change({ ...move, reps: move.reps + (more ? 1 : -1) }))} />
          </View>
          <View style={[s.numbers, stacked && s.stacked]}>
            {move.weighted ? (
              <Stepper theme={theme} wide={stacked} hold value={move.kg} shown={loadNumber(move.kg, unit)} unit={unit}
                {...sides('weight', move.kg, 0, limits.kg, more => change({ ...move, kg: stepLoad(move.kg, unit, more) }))} />
            ) : <Type theme={theme} color={theme.muted} style={[s.own, !stacked && s.words]}>Body weight</Type>}
            <Stepper theme={theme} wide={stacked} value={index + 1} unit={`of ${total}`}
              less={{ icon: 'arrow-up', label: `Move ${move.name} up`, disabled: index === 0, press: () => shift('up'), button: up }}
              more={{ icon: 'arrow-down', label: `Move ${move.name} down`, disabled: index === total - 1, press: () => shift('down'), button: down }} />
          </View>
          <View style={s.tools}>
            <Tool theme={theme} icon="repeat" label={`Change ${move.name} for another exercise`} text="Change exercise" onPress={swap} />
            <Tool theme={theme} icon="trash-2" label={`Remove ${move.name}`} text="Remove" disabled={total === 1}
              hint={total === 1 ? 'A workout needs at least one exercise.' : undefined} onPress={() => remove(glide.top.current ?? 0)} />
          </View>
        </View>
      )}
    </Animated.View>
  );
}

/** A removed exercise folds away where it was, while the others close the gap. */
export function Folding({ item, top, theme, unit, done }: { item: Item; top: number; theme: Theme; unit: Profile['unit']; done(): void }) {
  const open = useSharedValue(1);
  useEffect(() => {
    open.value = withTiming(0, timingConfig(motionDuration.base, false), finished => { if (finished) scheduleOnRN(done); });
    return () => cancelAnimation(open);
    // One fold for each removal. The parent gives every removal its own key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const folding = useAnimatedStyle(() => ({ opacity: Math.min(1, 1.7 * open.value), transform: [{ perspective: 500 }, { rotateX: `${-85 * (1 - open.value)}deg` }] }));
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[s.ghost, { top }, folding]}>
      <View style={s.line}><Summary item={{ ...item, fresh: false }} theme={theme} unit={unit} open={false} /></View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  row: { borderBottomWidth: StyleSheet.hairlineWidth },
  ghost: { position: 'absolute', left: 0, right: 0, transformOrigin: 'top' },
  line: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt64, paddingVertical: v3.space.s4 },
  words: { flex: 1 },
  panel: { padding: v3.space.s10, marginBottom: v3.space.s12, gap: v3.space.s8 },
  numbers: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  own: { textAlign: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  tool: { maxWidth: '100%', minHeight: v3.size.pt46, paddingHorizontal: v3.space.s6, flexDirection: 'row', alignItems: 'center', gap: v3.space.s6 },
  verb: { flexShrink: 1 },
});
