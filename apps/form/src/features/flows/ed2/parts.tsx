// Small pieces shared by the screens of the arrange-a-workout flow.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { c, kindTone, s, size, time, type, type TypeRole } from './tokens';
import { balance, exercise, KINDS, KIND_NAME, minutes, total, type Workout } from './model';

export type Setting = { /** The reader's text size, 1 at the usual size. */ text: number; /** Reduced motion is on. */ calm: boolean };
export const SettingContext = createContext<Setting>({ text: 1, calm: false });
export const useSetting = () => useContext(SettingContext);
export const WEB = Platform.OS === 'web';

export function useCalm(): boolean {
  const [calm, setCalm] = useState(() => WEB && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    let here = true; AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (here) setCalm(on); }, () => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => { here = false; sub.remove(); };
  }, []);
  return calm;
}

export function Txt({ as = 'body', tone = c.ink, style, ...rest }: TextProps & { as?: TypeRole; tone?: string; style?: StyleProp<TextStyle> }) {
  const { text } = useSetting(), [fontSize, lineHeight, fontFamily] = type[as];
  // Large lettering grows less than reading text: it is already easy to see.
  const k = as === 'number' || as === 'big' ? 1 + (text - 1) * 0.35 : as === 'title' || as === 'value' ? 1 + (text - 1) * 0.7 : text;
  return <Text {...rest} style={[{ fontSize: fontSize * k, lineHeight: lineHeight * k, fontFamily, color: tone }, style]} />;
}

/** An icon that grows with the text beside it, a little less than the text does. */
export function Glyph({ name, size: points, color }: { name: IconName; size: number; color: string }) { return <Icon name={name} size={Math.round(points * (1 + (useSetting().text - 1) * size.iconGrows))} color={color} />; }
export function Link({ label, icon, onPress, tone = c.green, down, style, hint, disabled, testID, spoken }: { label: string; icon?: IconName; onPress: () => void; tone?: string; down?: string; style?: StyleProp<ViewStyle>; hint?: string; disabled?: boolean; testID?: string; spoken?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.link, pressed && s.linkDown, pressed && down ? { backgroundColor: down } : null, disabled && s.off, style]}>
      {icon ? <Glyph name={icon} size={size.iconSmall} color={tone} /> : null}<Txt as="smallStrong" tone={tone}>{label}</Txt>
    </Pressable>
  );
}
export function IconButton({ icon, label, onPress, tone = c.ink }: { icon: IconName; label: string; onPress: () => void; tone?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.link, pressed && s.linkDown]}><Glyph name={icon} size={size.icon} color={tone} /></Pressable>;
}
export function Button({ label, onPress, kind = 'main', testID }: { label: string; onPress: () => void; kind?: 'main' | 'plain' | 'deep'; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [s.button, pressed && s.buttonDown, kind === 'plain' && s.buttonPlain, kind === 'plain' && pressed && s.buttonPlainDown, kind === 'deep' && s.buttonOnDeep, kind === 'deep' && pressed && s.buttonPlainDown]}>
      <Txt as="name" tone={kind === 'main' ? c.onGreen : c.ink} style={s.textCenter}>{label}</Txt>
    </Pressable>
  );
}
export function Chip({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && s.chipOn]}><Txt as="smallStrong" tone={on ? c.onDeep : c.ink}>{label}</Txt></Pressable>;
}

/** Minus, the amount, plus. Holding a button keeps going. */
export function Stepper({ value, name, lessLabel, moreLabel, down, up, canDown = true, canUp = true, testID }: { value: string; name: string; lessLabel?: string; moreLabel?: string; down: () => void; up: () => void; canDown?: boolean; canUp?: boolean; testID: string }) {
  return (
    <View style={s.stepper}>
      <View style={s.stepText} accessible accessibilityLabel={`${value} ${name}`.trim()} accessibilityLiveRegion="polite">
        {value ? <Txt as="value" style={s.tabular} numberOfLines={1}>{value}</Txt> : null}<Txt as="small" tone={value ? c.soft : c.ink} numberOfLines={1}>{name}</Txt>
      </View>
      <View style={s.stepperRow}>
        <Step testID={`${testID}-less`} icon="minus" label={lessLabel ?? `Fewer ${name}`} onStep={down} off={!canDown} />
        <Step testID={`${testID}-more`} icon="plus" label={moreLabel ?? `More ${name}`} onStep={up} off={!canUp} />
      </View>
    </View>
  );
}
export function Step({ icon, label, onStep, off, testID }: { icon: 'minus' | 'plus'; label: string; onStep: () => void; off?: boolean; testID?: string }) {
  const again = useRef<ReturnType<typeof setTimeout> | null>(null), latest = useRef(onStep), held = useRef(false); latest.current = onStep;
  const stop = () => { if (again.current) clearTimeout(again.current); again.current = null; };
  useEffect(() => stop, []); useEffect(() => { if (off) stop(); }, [off]);
  const keepGoing = () => { held.current = true; latest.current(); again.current = setTimeout(keepGoing, time.repeatEach); };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off }} disabled={off}
      onPressIn={() => { held.current = false; stop(); again.current = setTimeout(keepGoing, time.repeatAfter); }} onPressOut={stop}
      onPress={() => { if (!held.current) onStep(); held.current = false; }}
      style={({ pressed }) => [s.step, pressed && s.stepDown, off && s.off]}>
      <Glyph name={icon} size={size.icon} color={c.ink} />
    </Pressable>
  );
}

/* ---------------- the workout as one line ---------------- */

function Segment({ left, width, tone, faded }: { left: number; width: number; tone: string; faded: boolean }) {
  const { calm } = useSetting(), x = useRef(new Animated.Value(left)).current, w = useRef(new Animated.Value(width)).current;
  useEffect(() => {
    if (calm) { x.setValue(left); w.setValue(width); return; }
    Animated.parallel([x, w].map((v, i) => Animated.timing(v, { toValue: i ? width : left, duration: time.strip, easing: Easing.out(Easing.cubic), useNativeDriver: false }))).start();
  }, [left, width, calm, x, w]);
  return <Animated.View style={[s.segment, { left: x, width: w, backgroundColor: tone, opacity: faded ? size.press : 1 }]} />;
}
/** Every exercise in order, as long as it takes. The full width is the time set aside, or the workout itself once it runs over. */
export function Strip({ workout, limit, open }: { workout: Workout; limit: number | null; open: string | null }) {
  const [wide, setWide] = useState(0), sum = total(workout), full = Math.max(sum, limit ?? sum, 1), per = wide / full; let at = 0;
  const parts = workout.map((item) => { const left = at * per, width = Math.max(0, minutes(item) * per - size.stripGap); at += minutes(item); return { id: item.id, left, width }; });
  return (
    <View style={s.strip} onLayout={(e) => setWide(e.nativeEvent.layout.width)} accessible accessibilityRole="image"
      accessibilityLabel={`Time by exercise, in order: ${workout.map((i) => `${exercise(i.id).name} ${minutes(i)} minutes`).join(', ')}`}>
      <View style={s.stripRoom} />
      {wide ? [...parts].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => <Segment key={p.id} left={p.left} width={p.width} tone={kindTone[exercise(p.id).kind]} faded={open !== null && open !== p.id} />) : null}
      {limit !== null && sum > limit ? <View style={[s.limit, { left: limit * per - size.stripGap }]} /> : null}
    </View>
  );
}
export function Legend({ workout }: { workout: Workout }) {
  const b = balance(workout);
  return (
    <View style={s.legend}>
      {KINDS.filter((k) => k !== 'core' || b.core).map((k) => (
        <View key={k} style={s.row} accessible accessibilityLabel={`${KIND_NAME[k]}, ${b[k]} minutes`}><View style={[s.dot, { backgroundColor: kindTone[k] }]} /><Txt as="small">{KIND_NAME[k]} <Txt as="smallStrong" style={s.tabular}>{b[k]}</Txt></Txt></View>
      ))}
    </View>
  );
}

/* ---------------- a sheet over the workout ---------------- */

export function Sheet({ title, onClose, closeLabel = 'Close', full, children, foot, head, testID }: { title: string; onClose: () => void; closeLabel?: string; full?: boolean; children: ReactNode; foot?: ReactNode; head?: ReactNode; testID?: string }) {
  const { calm } = useSetting(), y = useRef(new Animated.Value(calm ? 0 : 1)).current, close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (!calm) Animated.timing(y, { toValue: 0, duration: time.sheet, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    if (!WEB || typeof document === 'undefined') return undefined;
    const before = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); }; document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); before?.focus?.({ preventScroll: true }); };
    // The sheet arrives once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={s.over} accessibilityViewIsModal testID={testID}>
      <Animated.View style={[s.scrim, { opacity: y.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}><Pressable style={s.fill} accessibilityLabel={closeLabel} accessibilityRole="button" onPress={onClose} /></Animated.View>
      <Animated.View role="dialog" aria-label={title} style={[s.sheet, full && s.sheetFull, { transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, 420] }) }], opacity: y.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
        <View style={s.sheetHead}><Txt as="title" accessibilityRole="header" style={s.grow}>{title}</Txt><IconButton icon="x" label={closeLabel} onPress={onClose} /></View>
        {head}
        <ScrollView style={full ? s.fill : s.shrink} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        {foot ? <View style={s.sheetFoot}>{foot}</View> : null}
      </Animated.View>
    </View>
  );
}
