// The few shared parts of the snack flow: lettering that follows the text size, buttons, and the place to record sets.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, Text, View, type AccessibilityState, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { MOST_REPS, MOST_SETS, MOST_WEIGHT, MOVES, weightText, type Action, type Item, type Snack, type State } from './model';
import { c, most, motion, place, s, type, type TypeName } from './tokens';

export type Api = { state: State; act: (a: Action) => void; edge: { top: number; bottom: number }; size: { width: number; height: number }; scale: number; calm: boolean };
export const ApiContext = createContext<Api | null>(null);
export const useApi = (): Api => { const api = useContext(ApiContext); if (!api) throw new Error('The snack screens need their page'); return api; };

export function Txt({ as = 'read', tone = c.ink, cap = 9, style, ...rest }: TextProps & { as?: TypeName; tone?: string; /** The most it may grow with the text size. */ cap?: number }) {
  const { scale } = useApi(), k = Math.min(scale, cap, most[as] ?? scale), t = type[as];
  return <Text {...rest} allowFontScaling={false} style={[t, { fontSize: t.fontSize * k, lineHeight: t.lineHeight * k, color: tone }, style]} />;
}
type Press = { onPress: () => void; label?: string; hint?: string; testID?: string; state?: AccessibilityState; disabled?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode; role?: 'button' | 'checkbox' | 'radio' };
export function Tap({ onPress, label, hint, testID, state, disabled, style, children, role = 'button' }: Press) {
  return <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ ...state, disabled }} aria-checked={role === 'button' ? undefined : state?.checked} aria-expanded={state?.expanded} disabled={disabled} onPress={onPress} style={({ pressed }) => [style, disabled && s.faded, pressed && s.pressed]}>{children}</Pressable>;
}
/** A quiet choice that is only words. */
export function Link({ text, tone = c.green, pad = true, center, style, ...rest }: Omit<Press, 'children'> & { text: string; tone?: string; pad?: boolean; center?: boolean }) {
  return <Tap {...rest} style={[s.link, pad && s.linkPad, center && s.middle, style]}><Txt as="strong" tone={tone} style={center && s.center}>{text}</Txt></Tap>;
}
export function Main({ text, under, dark, ...rest }: Omit<Press, 'children'> & { text: string; under?: string; /** On a deep tone. */ dark?: boolean }) {
  return (
    <Tap {...rest} label={under ? `${text}. ${under}` : text} style={[s.main, place.tint(dark ? c.light : c.green)]}>
      <Txt as="button" tone={dark ? c.ink : c.light} style={s.center}>{text}</Txt>{under ? <Txt cap={most.button} tone={dark ? c.soft : c.light} style={s.center}>{under}</Txt> : null}
    </Tap>
  );
}
export function Chip({ text, on, dark, grow, half, role, ...rest }: Omit<Press, 'children'> & { text: string; on?: boolean; dark?: boolean; grow?: boolean; half?: boolean }) {
  const back = dark ? (on ? c.veilOn : c.veil) : on ? c.ink : c.quiet, ink = dark ? (on ? c.ink : c.light) : on ? c.light : c.ink;
  return <Tap {...rest} role={role} label={rest.label ?? text} style={[s.chip, grow && s.chipGrow, half && s.half, place.tint(back)]}><Txt as="strong" tone={ink} style={s.center}>{text}</Txt></Tap>;
}
/** Comes in softly when something opens. With Reduce Motion it is simply there. */
export function Fade({ children, style, ms = motion.tray }: { children: ReactNode; style?: StyleProp<ViewStyle>; ms?: number }) {
  const { calm } = useApi(), seen = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { const a = Animated.timing(seen, { toValue: 1, duration: calm ? 0 : ms, useNativeDriver: false }); a.start(); return () => a.stop(); }, [seen, calm, ms]);
  return <Animated.View style={[style, { opacity: seen }]}>{children}</Animated.View>;
}
/** What just changed, with a way back. */
export function Note({ dark }: { dark?: boolean }) {
  const { state: { note }, act } = useApi(); if (!note?.text) return null;
  return <View accessibilityLiveRegion="polite" style={[s.row, s.wrap, s.shrink]}><Txt tone={dark ? c.dim : c.soft} style={s.shrink}>{note.text}</Txt><Link testID="sn1-undo" text="Undo" tone={dark ? c.light : c.green} onPress={() => act({ type: 'undo' })} /></View>;
}
export function Step({ name, value, onLess, onMore, least, end, dark, id }: { name: string; value: string; onLess: () => void; onMore: () => void; least: boolean; end: boolean; dark?: boolean; id: string }) {
  const ink = dark ? c.light : c.ink, back = place.tint(dark ? c.veil : c.quiet);
  return (
    <View style={s.stepper}>
      <Txt tone={ink}>{name}</Txt>
      <View style={s.stepperSide}>
        <Tap testID={`sn1-${id}-less`} label={`Less ${name.toLowerCase()}`} onPress={onLess} disabled={least} style={[s.round, back]}><Txt as="button" tone={ink}>−</Txt></Tap>
        <View style={s.stepperValue} accessibilityLiveRegion="polite"><Txt as="value" tone={ink} testID={`sn1-${id}`}>{value}</Txt></View>
        <Tap testID={`sn1-${id}-more`} label={`More ${name.toLowerCase()}`} onPress={onMore} disabled={end} style={[s.round, back]}><Txt as="button" tone={ink}>+</Txt></Tap>
      </View>
    </View>
  );
}
const capital = (x: string) => x[0].toUpperCase() + x.slice(1);
/** Reps, weight and sets. What it shows is what is kept, so there is nothing to save. */
export function Recorder({ snack, item, dark }: { snack: Snack; item: Item; dark?: boolean }) {
  const { act } = useApi(), sets = item.sets ?? [], set = sets[snack.set]; if (!set) return null;
  return (
    <View style={s.record}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.setsBox} contentContainerStyle={s.sets}>
        {sets.map((x, i) => <Chip key={i} testID={`sn1-set-${i + 1}`} dark={dark} on={i === snack.set} text={`Set ${i + 1}`} label={`Set ${i + 1}, ${x.reps} reps, ${weightText(x.weight)}`} onPress={() => act({ type: 'pick-set', set: i })} />)}
        {sets.length < MOST_SETS ? <Link testID="sn1-add-set" text="Add set" tone={dark ? c.light : c.green} onPress={() => act({ type: 'add-set' })} /> : null}
        <Link testID="sn1-drop-set" text={sets.length > 1 ? 'Remove' : 'Don’t record'} label={sets.length > 1 ? `Remove set ${snack.set + 1}` : 'Don’t record this movement'} tone={dark ? c.dim : c.soft} onPress={() => act({ type: 'drop-set' })} />
      </ScrollView>
      <Step id="reps" name={MOVES[item.move].sided ? 'Reps each side' : 'Reps'} value={String(set.reps)} dark={dark} least={set.reps <= 1} end={set.reps >= MOST_REPS} onLess={() => act({ type: 'reps', by: -1 })} onMore={() => act({ type: 'reps', by: 1 })} />
      <Step id="weight" name="Weight" value={capital(weightText(set.weight))} dark={dark} least={set.weight <= 0} end={set.weight >= MOST_WEIGHT} onLess={() => act({ type: 'weight', by: -1 })} onMore={() => act({ type: 'weight', by: 1 })} />
    </View>
  );
}
