// The three styles and the small set of controls the ten versions share. Layout belongs to each version, not here.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';

export type SkinId = 'standard' | 'refined' | 'clinical';
export type Role = 'number' | 'title' | 'head' | 'lead' | 'body' | 'strong' | 'small' | 'smallStrong' | 'value';
type Face = readonly [size: number, line: number, family: string, spacing?: number];
/** `wash` is the one calm full-screen tone a single moment may use. There is no dark surface in any style. */
export type Skin = Readonly<{
  id: SkinId; paper: string; raised: string; quiet: string; quietDown: string; ink: string; soft: string; line: string;
  main: string; mainDown: string; onMain: string; tint: string; wash: string; radius: number; button: number; type: Readonly<Record<Role, Face>>;
}>;

// Sizes, corners and text faces are the app's own (features/shared/tokens). Refined and clinical move only the title face,
// the neutrals, the one accent and the density.
const A4 = 'AtkinsonNext400', A6 = 'AtkinsonNext600', A7 = 'AtkinsonNext700', B7 = 'Bricolage700', N4 = 'Newsreader400', N5 = 'Newsreader500';
export const SKINS: Readonly<Record<SkinId, Skin>> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', raised: '#ffffff', quiet: '#e4ecee', quietDown: '#d3dfe2', ink: '#193d38', soft: '#4a645f', line: '#d5e0dc',
    main: '#0b6957', mainDown: '#084f42', onMain: '#ffffff', tint: '#e6f1ec', wash: '#dfeaea', radius: 28, button: 28,
    type: { number: [60, 64, B7, -1], title: [32, 37, B7, -0.4], head: [21, 27, A6], lead: [19, 27, A4], body: [17, 24, A4], strong: [17, 24, A6], small: [16, 22, A4], smallStrong: [16, 22, A6], value: [32, 38, A7] },
  },
  refined: {
    id: 'refined', paper: '#fbf8f1', raised: '#ffffff', quiet: '#efeadd', quietDown: '#e2dbc9', ink: '#24352f', soft: '#57645c', line: '#ddd6c5',
    main: '#28503f', mainDown: '#1d3d30', onMain: '#ffffff', tint: '#f3efe4', wash: '#eee8da', radius: 28, button: 28,
    type: { number: [62, 66, N5, -1], title: [35, 42, N5, -0.3], head: [24, 31, N5], lead: [21, 31, N4], body: [18, 27, A4], strong: [18, 26, A6], small: [17, 24, A4], smallStrong: [17, 24, A6], value: [32, 38, A7] },
  },
  clinical: {
    id: 'clinical', paper: '#f6f9fb', raised: '#ffffff', quiet: '#e4ebf1', quietDown: '#d3dee7', ink: '#1c2f3e', soft: '#4a5e6e', line: '#d3dde5',
    main: '#2a5d87', mainDown: '#1f496c', onMain: '#ffffff', tint: '#e5eef6', wash: '#dfe8f0', radius: 24, button: 28,
    type: { number: [56, 60, A7, -1.4], title: [28, 33, A7, -0.4], head: [19, 25, A6], lead: [18, 25, A4], body: [16, 23, A4], strong: [16, 23, A6], small: [16, 21, A4], smallStrong: [16, 21, A6], value: [28, 34, A7] },
  },
};
export const FONTS = { Newsreader400: require('./assets/Newsreader_400Regular.ttf'), Newsreader500: require('./assets/Newsreader_500Medium.ttf') };

/** `text` is the reader's own text size, `calm` is reduced motion, `low` is a short phone, `said` tells the page around us that the screen changed. */
export type Setting = { k: Skin; text: number; calm: boolean; low: boolean; top: number; bottom: number; said: () => void };
const SettingContext = createContext<Setting | null>(null);
export const SettingProvider = SettingContext.Provider;
export function useSet(): Setting & { big: boolean } { const v = useContext(SettingContext)!; return { ...v, big: v.text >= 1.45 }; }
/** Reports each screen a version shows. */
export function useScreen(name: string): void { const { said } = useSet(); useEffect(() => { said(); }, [name, said]); }

export type Tone = 'ink' | 'soft' | 'main' | 'onMain';
const GROWS: Partial<Record<Role, number>> = { number: 1.2, title: 1.35, value: 1.4, head: 1.6 };
export function T({ v = 'body', tone = 'ink', center, most, style, children, ...rest }: TextProps & { v?: Role; tone?: Tone; center?: boolean; /** Caps growth where the room is fixed. */ most?: number; style?: StyleProp<TextStyle>; children: ReactNode }) {
  const { k, text } = useSet(), [size, line, family, spacing] = k.type[v], by = Math.min(text, most ?? GROWS[v] ?? 2.35);
  return (
    <Text allowFontScaling={false} {...(v === 'title' || v === 'head' ? { accessibilityRole: 'header' as const } : null)} {...rest}
      style={[{ fontFamily: family, fontSize: size * by, lineHeight: line * by, color: k[tone], letterSpacing: spacing ?? 0 }, center && s.center, style]}>
      {children}
    </Text>
  );
}
export function Ico({ name, tone = 'ink', size = 22 }: { name: IconName; tone?: Tone; size?: number }) { const { k, text } = useSet(); return <Icon name={name} size={size * Math.min(text, 1.4)} color={k[tone]} />; }

type TapProps = { onPress: () => void; label?: string; hint?: string; selected?: boolean; open?: boolean; disabled?: boolean; role?: 'button' | 'radio' | 'tab' | 'switch'; style?: StyleProp<ViewStyle>; down?: StyleProp<ViewStyle>; children: ReactNode };
export function Tap({ onPress, label, hint, selected, open, disabled, role = 'button', style, down, children }: TapProps) {
  const state = role === 'radio' || role === 'switch' ? { checked: !!selected, disabled } : role === 'tab' ? { selected: !!selected } : { ...(open === undefined ? null : { expanded: open }), disabled };
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={state} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.tap, style, pressed && (down ?? s.pressed), disabled && s.off]}>
      {children}
    </Pressable>
  );
}
/** `raised` is the plain button on a quiet tone. */
export type Kind = 'main' | 'plain' | 'raised' | 'link';
export function Btn({ label, onPress, kind = 'main', icon, say, style, disabled }: { label: string; onPress: () => void; kind?: Kind; icon?: IconName; say?: string; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const { k } = useSet();
  const look = {
    main: [k.main, k.mainDown, 'onMain'], plain: [k.quiet, k.quietDown, 'ink'], raised: [k.raised, k.quietDown, 'ink'], link: ['transparent', k.quietDown, 'main'],
  }[kind] as [string, string, Tone], link = kind === 'link';
  return (
    <Tap onPress={onPress} label={say} disabled={disabled} style={[link ? s.link : s.button, { backgroundColor: look[0], borderRadius: k.button }, style]} down={{ backgroundColor: look[1] }}>
      {icon ? <Ico name={icon} tone={look[2]} size={20} /> : null}
      <T v="strong" tone={look[2]} center={!link} style={[s.shrink, !link && s.buttonText]}>{label}</T>
    </Tap>
  );
}

/** One screen: an optional pinned head, a body that scrolls if it must, and a pinned foot. */
export function Page({ name, fill, head, foot, over, children, gutter = 24, scroller, style }: { name: string; fill?: string; head?: ReactNode; foot?: ReactNode; over?: ReactNode; children: ReactNode; gutter?: number; scroller?: boolean; style?: StyleProp<ViewStyle> }) {
  const { k, top, bottom } = useSet(); useScreen(name);
  return (
    <View style={[s.fill, { backgroundColor: fill ?? k.paper }]} testID={`aof-${name}`}>
      {head ? <View style={{ paddingTop: top + 10, paddingHorizontal: gutter }}>{head}</View> : null}
      {scroller === false ? <View style={[s.fill, { paddingHorizontal: gutter, paddingTop: head ? 0 : top + 18 }, style]}>{children}</View>
        : <ScrollView style={s.fill} contentContainerStyle={[{ paddingHorizontal: gutter, paddingTop: head ? 4 : top + 18, paddingBottom: 24, flexGrow: 1 }, style]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>}
      {foot ? <View style={{ paddingHorizontal: gutter, paddingTop: 10, paddingBottom: bottom + 14 }}>{foot}</View> : null}
      {over}
    </View>
  );
}
/** Something new arrives with a short rise, so the eye finds it. With reduced motion it is simply there. */
export function Rise({ children, delay = 0, from = 10, style }: { children: ReactNode; delay?: number; from?: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useSet(), on = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { on.setValue(1); return undefined; } const run = Animated.timing(on, { toValue: 1, duration: 260, delay, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }); run.start(); return () => run.stop(); }, [calm, delay, on]);
  return <Animated.View style={[{ opacity: on, transform: [{ translateY: on.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }, style]}>{children}</Animated.View>;
}
/** A number that glides to its new value, for lengths and places that explain a change. */
export function useGlide(to: number, ms = 480): Animated.Value {
  const { calm } = useSet(), value = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (calm) { value.setValue(to); return undefined; } const run = Animated.timing(value, { toValue: to, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, ms, to, value]);
  return value;
}
/** Runs `then` after a wait, again and again while `on` holds, and forgets it if the screen goes away. */
export function useAfter(on: boolean, ms: number, then: () => void): void {
  const latest = useRef(then), [turn, setTurn] = useState(0); latest.current = then;
  useEffect(() => { if (!on) return undefined; const id = setTimeout(() => { latest.current(); setTurn((n) => n + 1); }, ms); return () => clearTimeout(id); }, [on, ms, turn]);
}
/** Weight or reps. The two buttons keep their place whatever the number. */
export function Step({ label, value, unit, onChange, by = 1, least = 0, fill, style }: { label: string; value: number; unit?: string; onChange: (value: number) => void; by?: number; least?: number; fill?: string; style?: StyleProp<ViewStyle> }) {
  const { k, big } = useSet(), down = { backgroundColor: k.quietDown }, side = [s.stepSide, big && s.stepSlim, { borderRadius: k.button }];
  return (
    <View style={[s.step, { backgroundColor: fill ?? k.quiet, borderRadius: k.button }, style]}>
      <Tap label={`Less, ${label}`} onPress={() => onChange(Math.max(least, value - by))} style={side} down={down}><Sign /></Tap>
      <View style={s.stepMid} accessible accessibilityRole="text" accessibilityLabel={`${label}: ${value} ${unit ?? ''}`} accessibilityLiveRegion="polite">
        <T v="value" style={s.tab10}>{value}</T><T v="small" tone="soft" center most={1.25}>{unit ?? label}</T>
      </View>
      <Tap label={`More, ${label}`} onPress={() => onChange(value + by)} style={side} down={down}><Sign plus /></Tap>
    </View>
  );
}
function Sign({ plus }: { plus?: boolean }) { const { k } = useSet(), bar = { backgroundColor: k.ink }; return <View style={s.sign}><View style={[s.signAcross, bar]} />{plus ? <View style={[s.signDown, bar]} /> : null}</View>; }

/** A change says what it did where it happened, with Undo beside it. */
export function Undo({ text, onUndo, style }: { text: string; onUndo?: () => void; style?: StyleProp<ViewStyle> }) {
  return <Rise style={style}><View style={s.undo} accessibilityLiveRegion="polite"><T v="small" style={s.grow}>{text}</T>{onUndo ? <Btn kind="link" icon="undo-2" label="Undo" onPress={onUndo} /> : null}</View></Rise>;
}
export function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  const { k } = useSet(), at = useGlide(on ? 1 : 0, 180);
  return (
    <Tap role="switch" selected={on} label={label} onPress={() => onChange(!on)} style={s.switchTap}>
      <View style={[s.switch, { backgroundColor: on ? k.main : k.soft }]}><Animated.View style={[s.knob, { backgroundColor: k.raised, transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [3, 25] }) }] }]} /></View>
    </Tap>
  );
}
/** A panel over the lower part of the screen, for a choice that needs the screen behind it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { k, bottom } = useSet();
  return (
    <View style={s.over} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[s.over, { backgroundColor: k.ink, opacity: 0.42 }]} />
      <Rise from={48} style={[s.sheet, { backgroundColor: k.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32 }]}>
        <View style={s.sheetHead}><T v="head" style={s.grow}>{title}</T><Tap label="Close" onPress={onClose} style={s.round}><Ico name="x" /></Tap></View>
        <ScrollView style={s.sheetBody} contentContainerStyle={{ paddingBottom: bottom + 20 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </Rise>
    </View>
  );
}
export type TabId = 'today' | 'progress' | 'coach';
const TABS: readonly { id: TabId; label: string; icon: IconName }[] = [{ id: 'today', label: 'Today', icon: 'house' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }];
export function Tabs({ value, onChange, fill }: { value: TabId; onChange: (tab: TabId) => void; fill?: string }) {
  const { k, bottom, big } = useSet();
  return (
    <View style={[s.tabs, { paddingBottom: bottom + 6, backgroundColor: fill ?? k.paper }]} accessibilityRole="tablist">
      {TABS.map((tab) => {
        const on = tab.id === value;
        return (
          <Tap key={tab.id} role="tab" selected={on} label={tab.label} onPress={() => onChange(tab.id)} style={s.tab}>
            {big ? null : <View style={[s.tabPill, on && { backgroundColor: k.quiet }]}><Ico name={tab.icon} tone={on ? 'main' : 'soft'} /></View>}
            <T v={on ? 'smallStrong' : 'small'} tone={on ? 'main' : 'soft'} style={big ? s.tabBig : s.tabText}>{tab.label}</T>
          </Tap>
        );
      })}
    </View>
  );
}
/** The text box every Coach question ends in. */
export function Ask({ placeholder, onSend, fill }: { placeholder: string; onSend: (text: string) => void; fill?: string }) {
  const { k, text } = useSet(), [value, setValue] = useState(''), send = () => { const said = value.trim(); if (said) { onSend(said); setValue(''); } };
  return (
    <View style={[s.ask, { backgroundColor: fill ?? k.raised, borderColor: k.line }]}>
      <TextInput value={value} onChangeText={setValue} onSubmitEditing={send} placeholder={placeholder} placeholderTextColor={k.soft} accessibilityLabel={placeholder} returnKeyType="send"
        style={[s.askBox, { color: k.ink, fontSize: 17 * Math.min(text, 1.6) }]} />
      <Tap label="Send" onPress={send} disabled={!value.trim()} style={[s.askSend, { backgroundColor: k.main }]}><Ico name="send" tone="onMain" size={20} /></Tap>
    </View>
  );
}
/** A few answers to tap, on one line that wraps. */
export function Chips({ options, value, onPick, fill, label }: { options: readonly string[]; value?: string | null; onPick: (option: string) => void; fill?: string; label: string }) {
  const { k } = useSet();
  return (
    <View style={s.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => <Tap key={o} role="radio" selected={o === value} label={o} onPress={() => onPick(o)} style={[s.chip, { backgroundColor: o === value ? k.main : fill ?? k.quiet }]}><T v="smallStrong" tone={o === value ? 'onMain' : 'ink'}>{o}</T></Tap>)}
    </View>
  );
}
/** Time passes: the phone was put away and is opened again. */
export function Later({ when, time, line, onOpen }: { when: string; time: string; line?: string; onOpen: () => void }) {
  const { k, top, bottom } = useSet(); useScreen('later');
  return (
    <View style={[s.fill, s.later, { backgroundColor: k.wash, paddingTop: top + 90, paddingBottom: bottom + 28 }]} testID="aof-later">
      <Rise><T v="lead" center tone="soft">{when}</T><T v="number" center>{time}</T>{line ? <T v="body" center tone="soft" style={s.laterLine}>{line}</T> : null}</Rise>
      <Btn label="Open Form" onPress={onOpen} />
    </View>
  );
}
/** Reads the opening state once, falling back to the version's own first screen. */
export function useStart<S>(states: Readonly<Record<string, S>>, state: string | null): [S, (next: S | ((now: S) => S)) => void] {
  return useState<S>(() => (state && Object.prototype.hasOwnProperty.call(states, state) ? states[state] : Object.values(states)[0]));
}
export type VersionProps = { state: string | null };

export const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexWrap: 'wrap' }, between: { justifyContent: 'space-between' },
  tap: { minHeight: 44, minWidth: 44 }, pressed: { opacity: 0.6 }, off: { opacity: 0.4 },
  button: { minHeight: 56, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: A7 }, link: { minHeight: 44, paddingHorizontal: 10, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 72 }, stepSide: { width: 56, minHeight: 72, alignItems: 'center', justifyContent: 'center' }, stepSlim: { width: 44 }, stepMid: { alignItems: 'center', flexShrink: 1, paddingVertical: 6 },
  sign: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }, signAcross: { position: 'absolute', width: 18, height: 2.5, borderRadius: 2 }, signDown: { position: 'absolute', width: 2.5, height: 18, borderRadius: 2 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  switchTap: { minWidth: 56, alignItems: 'center', justifyContent: 'center' }, switch: { width: 54, height: 32, borderRadius: 16, justifyContent: 'center' }, knob: { width: 26, height: 26, borderRadius: 13 },
  over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '88%', paddingTop: 14 }, sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 12, gap: 8 }, sheetBody: { paddingHorizontal: 24, flexGrow: 0 },
  tabs: { flexDirection: 'row', paddingTop: 6, paddingHorizontal: 10 }, tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }, tabPill: { width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }, tabText: { fontSize: 14, lineHeight: 18 }, tabBig: { fontSize: 20, lineHeight: 26 }, tab10: { fontVariant: ['tabular-nums'] },
  ask: { flexDirection: 'row', alignItems: 'center', minHeight: 56, borderRadius: 28, borderWidth: 1, paddingLeft: 18, paddingRight: 6 }, askBox: { flex: 1, minWidth: 0, minHeight: 44, fontFamily: A4 }, askSend: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center' },
  later: { paddingHorizontal: 28, justifyContent: 'space-between' }, laterLine: { marginTop: 14 },
});
