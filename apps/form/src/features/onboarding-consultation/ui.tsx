// The consultation's own controls: type, buttons, sheets, the answer rows and the way the trainer's words arrive.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../shared/icons';
import { SOURCES, type SourceId } from './sources';
import { gutter, useLook, type Role } from './theme';

/** For parts that enter, leave or make room. */
export const settle = Easing.bezier(0.22, 0.8, 0.24, 1);
/** Comes to rest softly. It never answers for a moment before the start, which a late first frame can ask for. */
export const rise = (t: number) => { 'worklet'; const x = Math.min(1, Math.max(0, t)); return 1 - (1 - x) ** 4; };

/** Whether what is inside sits on the trainer's deep side. */
const DeepContext = createContext(false);
export const useDeep = () => useContext(DeepContext);
export function OnDeep({ children, deep = true }: { children: ReactNode; deep?: boolean }) {
  return <DeepContext.Provider value={deep}>{children}</DeepContext.Provider>;
}

export type Tone = 'ink' | 'soft' | 'green' | 'glow' | 'warn' | 'onGreen';
export function T({ role = 'body', tone = 'ink', style, ...rest }: Omit<TextProps, 'role'> & { role?: Role; tone?: Tone; style?: StyleProp<TextStyle> }) {
  const { c, text } = useLook(), deep = useDeep();
  const color = deep
    ? { ink: c.onDeep, soft: c.onDeepSoft, green: c.glow, glow: c.glow, warn: c.glow, onGreen: c.onGlow }[tone]
    : { ink: c.ink, soft: c.soft, green: c.green, glow: c.green, warn: c.warnInk, onGreen: c.onGreen }[tone];
  return <Text {...rest} style={[text(role), { color }, style]} />;
}

/** The trainer's words come up to full strength one passage after another, in reading order. They are legible from the start. */
export function Spoken({ children, order = 0, style }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle> }) {
  const { reduce } = useLook();
  const at = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { at.value = reduce ? 1 : withDelay(40 + order * 110, withTiming(1, { duration: 420, easing: Easing.out(Easing.quad) })); }, [at, order, reduce]);
  const lit = useAnimatedStyle(() => ({ opacity: 0.6 + at.value * 0.4 }));
  return <Reanimated.View style={[lit, style]}>{children}</Reanimated.View>;
}

/** Answers are laid out on the table: each slides in from the person's side, a little after the one above. */
export function Laid({ children, order = 0, style }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle> }) {
  const { reduce } = useLook();
  const at = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { at.value = reduce ? 1 : withDelay(Math.min(order, 7) * 34, withTiming(1, { duration: 380, easing: rise })); }, [at, order, reduce]);
  const laid = useAnimatedStyle(() => ({ opacity: 0.25 + at.value * 0.75, transform: [{ translateX: (1 - at.value) * 26 }] }));
  return <Reanimated.View style={[laid, style]}>{children}</Reanimated.View>;
}

export function Button({ label, onPress, kind = 'main', disabled, icon, testID, hint }: {
  label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'second'; disabled?: boolean; icon?: IconName; testID?: string; hint?: string;
}) {
  const { c } = useLook(), deep = useDeep();
  const main = kind === 'main';
  const fill = !main ? (kind === 'second' ? (deep ? c.deepLift : c.wash) : 'transparent') : disabled ? (deep ? c.deepLift : c.faint) : deep ? c.glow : c.green;
  const ink = !main ? (deep ? c.onDeep : c.green) : disabled ? (deep ? c.onDeepSoft : c.soft) : deep ? c.onGlow : c.onGreen;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, kind === 'quiet' && s.buttonQuiet, { backgroundColor: fill, opacity: pressed ? 0.82 : 1 }]}>
      <T role="button" style={[{ color: ink }, s.center]}>{label}</T>
      {icon ? <Icon name={icon} size="inline" color={ink} /> : null}
    </Pressable>
  );
}

export function TextLink({ label, onPress, testID, icon, accessibilityLabel }: { label: string; onPress: () => void; testID?: string; icon?: IconName; accessibilityLabel?: string }) {
  const { c } = useLook(), deep = useDeep();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} onPress={onPress} hitSlop={6} style={({ pressed }) => [s.link, { opacity: pressed ? 0.6 : 1 }]}>
      {icon ? <Icon name={icon} size="inline" color={deep ? c.glow : c.green} /> : null}
      <T role="label" tone="green" style={s.underline}>{label}</T>
    </Pressable>
  );
}

/** A small filled question mark that opens a short explanation. */
export function Help({ about, onPress, testID }: { about: string; onPress: () => void; testID?: string }) {
  const { c, scale } = useLook(), deep = useDeep(), d = Math.round(24 * Math.min(scale, 1.5));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`About ${about}`} onPress={onPress} hitSlop={10} style={({ pressed }) => [s.help, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[s.helpDot, { width: d, height: d, borderRadius: d / 2, backgroundColor: deep ? c.onDeepSoft : c.green }]}><Text style={[s.helpMark, { fontSize: d * 0.67, lineHeight: d * 0.84, color: deep ? c.deep : '#fff' }]}>?</Text></View>
    </Pressable>
  );
}

/** Keeps the thing just pressed in view when the trainer's note below it grows. */
export const RevealContext = createContext<(view: View | null) => void>(() => undefined);

/** One answer. The mark at its left fills when chosen; the row itself stays open rather than boxed. */
export function Answer({ title, detail, selected, onPress, testID, many, voice, order = 0, trailing }: {
  title: string; detail?: string; selected: boolean; onPress: () => void; testID?: string; many?: boolean; voice?: boolean; order?: number; trailing?: ReactNode;
}) {
  const { c, easier, reduce } = useLook(), deep = useDeep();
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => { on.value = withTiming(selected ? 1 : 0, { duration: reduce ? 0 : 260, easing: rise }); }, [on, reduce, selected]);
  const fill = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scaleX: 0.9 + on.value * 0.1 }] }));
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: on.value }] }));
  const row = useRef<View | null>(null), reveal = useContext(RevealContext);
  const ring = deep ? c.onDeepSoft : selected ? c.green : c.soft;
  return (
    <Laid order={order}>
      <Pressable ref={row} testID={testID} accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={{ checked: selected }} aria-checked={selected} accessibilityLabel={detail ? `${title}. ${detail}` : title} onPress={() => { onPress(); reveal(row.current); }}
        style={({ pressed }) => [s.answer, { opacity: pressed ? 0.75 : 1 }, easier && { marginBottom: 6, borderWidth: 1.5, borderColor: deep ? c.deepLine : c.faint }]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, s.answerFill, { backgroundColor: deep ? c.deepLift : c.wash }, fill]} />
        <View style={[many ? s.box : s.ring, { borderColor: ring }]}><Reanimated.View style={[many ? s.boxDot : s.ringDot, { backgroundColor: deep ? c.glow : c.green }, dot]} /></View>
        <View style={s.fill}>
          <T role={voice ? 'voice' : 'answer'}>{title}</T>
          {detail ? <T role="detail" tone="soft">{detail}</T> : null}
        </View>
        {trailing}
      </Pressable>
    </Laid>
  );
}

/** A choice that sits in a row with others. */
export function Pick({ label, selected, onPress, testID, many, style, spoken }: { label: string; selected: boolean; onPress: () => void; testID?: string; many?: boolean; style?: StyleProp<ViewStyle>; spoken?: string }) {
  const { c } = useLook(), deep = useDeep();
  const back = selected ? (deep ? c.glow : c.green) : deep ? c.deepLift : c.raised;
  return (
    <Pressable testID={testID} accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={{ checked: selected }} aria-checked={selected} accessibilityLabel={spoken ?? label} onPress={onPress}
      style={({ pressed }) => [s.pick, { backgroundColor: back, borderColor: selected ? back : deep ? c.deepLine : c.edge, opacity: pressed ? 0.8 : 1 }, style]}>
      <T role="strong" style={[s.center, { color: selected ? (deep ? c.onGlow : c.onGreen) : deep ? c.onDeep : c.ink }]}>{label}</T>
    </Pressable>
  );
}

export type Overlay = { title: string; body: ReactNode; testID: string } | null;
/** A sheet drawn inside the app's own frame, so it never escapes a preview. */
export function Sheet({ overlay, onClose, bottom }: { overlay: Overlay; onClose: () => void; bottom: number }) {
  const { c, height, reduce } = useLook();
  const card = useRef<View | null>(null);
  useEffect(() => {
    if (!overlay || Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const before = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    (card.current as unknown as HTMLElement | null)?.focus?.({ preventScroll: true });
    return () => { document.removeEventListener('keydown', onKey); before?.focus?.({ preventScroll: true }); };
  }, [overlay, onClose]);
  if (!overlay) return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal testID={overlay.testID}>
      <Reanimated.View entering={reduce ? undefined : FadeIn.duration(180)} exiting={reduce ? undefined : FadeOut.duration(140)} style={StyleSheet.absoluteFill}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: c.veil }]} />
      </Reanimated.View>
      <Reanimated.View entering={reduce ? undefined : SlideInDown.duration(340).easing(settle)} exiting={reduce ? undefined : SlideOutDown.duration(200)}
        style={[s.sheet, { backgroundColor: c.paper, maxHeight: height * 0.86 }]}>
        <OnDeep deep={false}>
          <View ref={card} {...({ tabIndex: -1 } as object)} style={s.sheetHead}>
            <T role="heading" accessibilityRole="header" style={s.fill}>{overlay.title}</T>
            <Pressable testID="consult-sheet-close" accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[s.close, { backgroundColor: c.wash }]}><Icon name="x" size="inline" color={c.ink} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: bottom + 24, gap: 14 }}>{overlay.body}</ScrollView>
        </OnDeep>
      </Reanimated.View>
    </View>
  );
}

/** One source in full: the kind of study, what it found, what limits it, and the paper itself. */
export function SourceBody({ ids, use }: { ids: readonly SourceId[]; use?: string }) {
  return (
    <>
      {ids.map((id) => {
        const x = SOURCES[id];
        return (
          <View key={id} style={s.source}>
            <T role="label" tone="green">{x.kind}</T>
            <T role="voice">{x.finding}</T>
            <T role="body" tone="soft">{x.limit}</T>
            {x.refs.map((r) => (
              <Pressable key={r.url} accessibilityRole="link" onPress={() => void Linking.openURL(r.url)} style={s.ref}>
                <T role="label" tone="green" style={[s.underline, s.fill]}>{r.label}</T>
              </Pressable>
            ))}
          </View>
        );
      })}
      {use ? <View style={s.source}><T role="label" tone="green">What we do with it</T><T role="body">{use}</T></View> : null}
      <T role="detail" tone="soft">These are findings from published studies, not results from Form.</T>
    </>
  );
}

export const s = StyleSheet.create({
  fill: { flex: 1 }, center: { textAlign: 'center' }, underline: { textDecorationLine: 'underline' },
  button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  buttonQuiet: { minHeight: 46, paddingVertical: 6 },
  link: { minHeight: 44, marginVertical: -6, flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', paddingVertical: 4 },
  help: { width: 44, height: 44, marginVertical: -7, marginRight: -10, alignItems: 'center', justifyContent: 'center' }, helpDot: { alignItems: 'center', justifyContent: 'center' },
  helpMark: { fontFamily: 'AtkinsonNext700' },
  answer: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 24 }, answerFill: { borderRadius: 24 },
  ring: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, ringDot: { width: 12, height: 12, borderRadius: 6 },
  box: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, boxDot: { width: 12, height: 12, borderRadius: 4 },
  pick: { minHeight: 48, borderRadius: 24, borderWidth: 1.5, paddingHorizontal: 18, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  sheetHead: { ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null), flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingTop: 22, paddingBottom: 12 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  source: { gap: 6 }, ref: { minHeight: 40, flexDirection: 'row', alignItems: 'center' },
});
