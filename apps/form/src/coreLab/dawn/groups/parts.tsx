// The few pieces every group screen is made of.
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  Platform, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { unbroken } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import { look, tones, type Tone } from './look.tokens';
import type { Alerts, Room } from './model';
import { Settle, useGlide } from './motion';

const { s, r, size, color: c } = look;
export const toneOf = (room: { group: { tone: keyof typeof tones } }) => tones[room.group.tone];

/** A value that is still there when its page is opened again, until the page clears it. */
export type Shelf = Record<string, unknown>;
export function useKept<X>(shelf: Shelf, key: string, first: X | (() => X)): [X, (next: X) => void] {
  const [value, set] = useState<X>(() => key in shelf ? shelf[key] as X : first instanceof Function ? first() : first);
  return [value, next => { shelf[key] = next; set(next); }];
}

/** Room for text and hands. Side by side becomes one above the other when the text is large. */
export function useRoomy() {
  const { width, height } = useWindowDimensions();
  const scale = useStudioFontScale();
  const large = scale > 1.3;
  return { width, height, scale, large, short: height < 700, inset: width < 365 || large ? s.x16 : s.x20 };
}

const Surface = createContext<'light' | 'deep'>('light');
/** Text and controls inside it are drawn for a deep color. */
export const Deep = ({ children }: { children: ReactNode }) => <Surface.Provider value="deep">{children}</Surface.Provider>;
export const Light = ({ children }: { children: ReactNode }) => <Surface.Provider value="light">{children}</Surface.Provider>;
export const useDeep = () => useContext(Surface) === 'deep';

export function T({ theme, role = 'body', color, soft, style, children, ...rest }: {
  theme: Theme; role?: keyof typeof look.type; color?: string; soft?: boolean; style?: StyleProp<TextStyle>; children: ReactNode;
  numberOfLines?: number; testID?: string; accessibilityLabel?: string;
}) {
  const deep = useDeep();
  const heading = role === 'page' || role === 'title';
  const fontFamily = heading || role === 'figure' ? theme.display : role === 'strong' || role === 'head' ? theme.bold : theme.body;
  const ink = color ?? (deep ? soft ? c.onDeepSoft : c.onDeep : soft ? theme.muted : theme.ink);
  return (
    <Text {...rest} accessibilityRole={heading || role === 'head' ? 'header' : undefined} style={[look.type[role], { color: ink, fontFamily }, style]}>
      {typeof children === 'string' ? unbroken(children) : children}
    </Text>
  );
}

/** The color behind a whole screen: one tone, with light falling across it. */
export function Backdrop({ theme, tone, deep = false }: { theme: Theme; tone: Tone; deep?: boolean }) {
  const id = 'fall' + useId().replace(/[^A-Za-z0-9_-]/g, '');
  return (
    <View style={[StyleSheet.absoluteFill, styles.still, { backgroundColor: deep ? tone.deep : theme.paper }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs>
          {deep ? (
            <RadialGradient id={id} cx="88%" cy="-6%" rx="120%" ry="72%">
              <Stop offset="0" stopColor={tone.lift} stopOpacity={1} />
              <Stop offset="0.55" stopColor={tone.lift} stopOpacity={0.34} />
              <Stop offset="1" stopColor={tone.lift} stopOpacity={0} />
            </RadialGradient>
          ) : (
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={tone.pale} stopOpacity={1} />
              <Stop offset="0.42" stopColor={tone.wash} stopOpacity={1} />
              <Stop offset="1" stopColor={theme.paper} stopOpacity={1} />
            </LinearGradient>
          )}
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** A person as they chose to be known: their initial, in a tone of its own. Blue is only ever the reader. */
export function Initial({ theme, name, me = false, size: width = size.face, edge }: { theme: Theme; name: string; me?: boolean; size?: number; edge?: string }) {
  const deep = useDeep();
  const at = [...name].reduce((sum, letter) => (sum * 40 + letter.charCodeAt(0)) % 9973, 0) % c.faces.length;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.initial, { width, height: width, borderRadius: r.full, backgroundColor: me ? c.own : c.faces[at] }, edge ? { borderWidth: s.x2, borderColor: edge } : deep && { borderWidth: s.line, borderColor: c.veilLine }]}>
      <Text allowFontScaling={false} style={{ color: c.ownInk, fontFamily: theme.bold, fontSize: Math.max(look.type.small.fontSize, width * 0.42), lineHeight: width * 0.62 }}>{(name.trim()[0] ?? '?').toUpperCase()}</Text>
    </View>
  );
}
export function Initials({ theme, names, size: width = size.faceSmall, edge }: { theme: Theme; names: readonly string[]; size?: number; edge: string }) {
  return (
    <View style={styles.initials}>
      {names.map((name, i) => <View key={name} style={i > 0 && { marginLeft: -width * 0.28 }}><Initial theme={theme} name={name} size={width} edge={edge} /></View>)}
    </View>
  );
}

export function Button({ theme, label, text, icon, onPress, kind = 'primary', disabled, fill, testID, hint }: {
  theme: Theme; label: string; text?: string; icon?: IconName; onPress(): void; kind?: 'primary' | 'soft' | 'plain' | 'warn';
  disabled?: boolean; fill?: boolean; testID?: string; hint?: string;
}) {
  const deep = useDeep();
  const primary = kind === 'primary';
  const back = primary ? deep ? c.onDeep : theme.action : kind === 'plain' ? c.clear : deep ? c.veil : kind === 'warn' ? c.heartPale : theme.soft;
  const ink = primary ? deep ? theme.ink : theme.onAction : kind === 'warn' ? c.heart : deep ? c.onDeep : kind === 'plain' ? theme.action : theme.ink;
  return (
    <PressFeedback accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} onPress={onPress} testID={testID}
      style={[styles.button, kind === 'plain' && styles.plain, fill && styles.grow, { backgroundColor: back }, disabled && styles.faded]}>
      {icon && <Icon name={icon} size={20} color={ink} />}
      <T theme={theme} role="strong" color={ink} style={styles.buttonText}>{text ?? label}</T>
    </PressFeedback>
  );
}

/** Words that act. Always a full target, never boxed. */
export function TextLink({ theme, label, text, icon, trail, onPress, color, testID, style }: {
  theme: Theme; label: string; text?: string; icon?: IconName; trail?: IconName; onPress(): void; color?: string; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const ink = color ?? (useDeep() ? c.onDeep : theme.action);
  return (
    <PressFeedback accessibilityLabel={label} onPress={onPress} testID={testID} style={[styles.link, style]}>
      {icon && <Icon name={icon} size={19} color={ink} />}
      <T theme={theme} role="strong" color={ink} style={styles.shrink}>{text ?? label}</T>
      {trail && <Icon name={trail} size={19} color={ink} />}
    </PressFeedback>
  );
}
export function IconButton({ theme, label, icon, onPress, back, ink, expanded, testID }: {
  theme: Theme; label: string; icon: IconName; onPress(): void; back?: string; ink?: string; expanded?: boolean; testID?: string;
}) {
  const deep = useDeep();
  return (
    <PressFeedback accessibilityLabel={label} accessibilityState={expanded === undefined ? undefined : { expanded }} onPress={onPress} testID={testID}
      style={[styles.icon, { backgroundColor: back ?? c.clear }]}>
      <Icon name={icon} size={21} color={ink ?? (deep ? c.onDeep : theme.muted)} />
    </PressFeedback>
  );
}

/** One of several. The filled one is chosen; its weight and a check say so without color. */
export function Choice({ theme, label, spoken, selected, onPress, role = 'radio', check = false, wide = false, testID }: {
  theme: Theme; label: string; spoken?: string; selected: boolean; onPress(): void; role?: 'radio' | 'checkbox' | 'button'; check?: boolean; wide?: boolean; testID?: string;
}) {
  const deep = useDeep();
  const back = selected ? deep ? c.onDeep : theme.ink : deep ? c.veil : c.card;
  const ink = selected ? deep ? theme.ink : c.onDeep : deep ? c.onDeep : theme.ink;
  return (
    <PressFeedback accessibilityRole={role} accessibilityLabel={spoken ?? label} accessibilityState={{ checked: selected }} onPress={onPress} testID={testID}
      style={[styles.choice, wide && styles.wide, { backgroundColor: back }, !deep && !selected && { boxShadow: look.shadow }]}>
      {check && selected && <Icon name="check" size={18} color={ink} />}
      <T theme={theme} role={selected ? 'strong' : 'body'} color={ink} style={[styles.shrink, styles.center]}>{label}</T>
    </PressFeedback>
  );
}

export function Switch({ theme, label, detail, on, change, spoken }: { theme: Theme; label: string; detail?: string; on: boolean; change(on: boolean): void; spoken?: string }) {
  const deep = useDeep();
  const at = useGlide(on ? 1 : 0);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * (size.switchWidth - size.knob - s.x6) }] }));
  return (
    <PressFeedback kind="row" accessibilityRole="switch" accessibilityLabel={spoken ?? label} accessibilityHint={detail} accessibilityState={{ checked: on }} onPress={() => change(!on)} style={styles.switchRow}>
      <View style={styles.fill}>
        <T theme={theme} role="strong">{label}</T>
        {!!detail && <T theme={theme} role="note" soft>{detail}</T>}
      </View>
      <View style={[styles.track, { backgroundColor: on ? deep ? c.amber : theme.action : deep ? c.veilStrong : theme.muted }]}>
        <Animated.View style={[styles.knob, knob]}>{on && <Icon name="check" size={16} color={theme.action} />}</Animated.View>
      </View>
    </PressFeedback>
  );
}

/** Said where the change happened, with the way back beside it. It stays until it is used or put away. */
export function Undo({ theme, text, undo, label = 'Undo', spoken, close, testID, children }: {
  theme: Theme; text: string; undo?(): void; label?: string; spoken?: string; close?(): void; testID?: string; children?: ReactNode;
}) {
  const deep = useDeep();
  return (
    <Settle from={8} testID={testID}>
      <View accessibilityLiveRegion="polite" aria-live="polite" style={[styles.undo, { backgroundColor: deep ? c.veil : c.card }, !deep && { boxShadow: look.shadow }]}>
        <T theme={theme} role="body" style={[styles.undoText, text.length < 16 && styles.undoShort]}>{text}</T>
        <View style={styles.undoActs}>
          {children}
          {undo && <TextLink theme={theme} label={spoken ?? label} text={label} icon="undo-2" onPress={undo} />}
          {close && <IconButton theme={theme} label="Dismiss" icon="x" onPress={close} />}
        </View>
      </View>
    </Settle>
  );
}

export function Field({ theme, label, value, change, placeholder, multiline, max = 200, submit, blur, input, testID, visibleLabel, problem }: {
  theme: Theme; label: string; visibleLabel?: string; value: string; change(text: string): void; placeholder?: string; multiline?: boolean; max?: number;
  /** What still needs doing here, said under the box after someone tried to go on. */ problem?: string; submit?(): void; blur?(): void; input?: RefObject<TextInput | null>; testID?: string;
}) {
  const deep = useDeep();
  const [focused, focus] = useState(false);
  return (
    <View style={styles.field}>
      {!!visibleLabel && <T theme={theme} role="strong">{visibleLabel}</T>}
      <TextInput ref={input} accessibilityLabel={label} aria-label={label} value={value} onChangeText={change} placeholder={placeholder} testID={testID}
        placeholderTextColor={deep ? c.onDeepSoft : theme.muted} multiline={multiline} maxLength={max} onSubmitEditing={submit} onFocus={() => focus(true)} onBlur={() => { focus(false); blur?.(); }}
        style={[styles.input, look.type.body, multiline && styles.lines, {
          fontFamily: theme.body, color: deep ? c.onDeep : theme.ink, backgroundColor: deep ? c.veil : c.card,
          borderColor: focused ? deep ? c.onDeep : theme.action : deep ? c.veilLine : theme.line,
        }]} />
      {!!problem && <View accessibilityLiveRegion="polite" aria-live="polite"><T theme={theme} role="note" color={deep ? c.amber : c.heart} style={{ fontFamily: theme.bold }}>{problem}</T></View>}
      {value.length >= max - 8 && <T theme={theme} role="note" soft>{max - value.length} {max - value.length === 1 ? 'letter' : 'letters'} left</T>}
    </View>
  );
}

export const Reach = createContext<(target: View) => void>(() => {});
/** Brings something that has just opened into sight, and moves nothing that is already there. */
export function useReach(scroll: RefObject<ScrollView | null>, content: RefObject<View | null>) {
  return useCallback((target: View) => {
    if (Platform.OS === 'web') { if (target instanceof HTMLElement) { target.style.setProperty('scroll-margin-block', `${look.s.x16}px`); target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
    else if (content.current) target.measureLayout(content.current, (_x, y) => scroll.current?.scrollTo({ y: Math.max(0, y - look.s.x72), animated: true }));
  }, [scroll, content]);
}
/** A page with its way back at the top, and its main button always in reach at the bottom. */
export function Page({ theme, tone, deep = false, back, backLabel, trailing, children, dock, testID, title, lead }: {
  theme: Theme; tone: Tone; deep?: boolean; back(): void; backLabel: string; trailing?: ReactNode; children: ReactNode; dock?: ReactNode; testID: string; title?: string; lead?: string;
}) {
  const { inset } = useRoomy();
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const reach = useReach(scroll, content);
  return (
    <Surface.Provider value={deep ? 'deep' : 'light'}>
      <View style={styles.fill} testID={testID}>
        <Backdrop theme={theme} tone={tone} deep={deep} />
        <View style={[styles.bar, { paddingHorizontal: inset - s.x8 }]}>
          <BackLink theme={theme} label={backLabel} onPress={back} />
          {trailing}
        </View>
        <ScrollView ref={scroll} style={[styles.fill, styles.soft]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View ref={content} collapsable={false} style={[styles.page, { paddingHorizontal: inset }]}>
            {!!title && <View style={styles.titles}><T theme={theme} role="page">{title}</T>{!!lead && <T theme={theme} soft>{lead}</T>}</View>}
            <Reach.Provider value={reach}>{children}</Reach.Provider>
          </View>
        </ScrollView>
        {!!dock && <View style={[styles.dock, { paddingHorizontal: inset, backgroundColor: deep ? tone.deep : theme.paper }]}>{dock}</View>}
      </View>
    </Surface.Provider>
  );
}
export function BackLink({ theme, label, onPress }: { theme: Theme; label: string; onPress(): void }) {
  const deep = useDeep();
  return (
    <PressFeedback accessibilityLabel={label} onPress={onPress} style={styles.back}>
      <Icon name="chevron-left" size={23} color={deep ? c.onDeep : theme.ink} />
      <T theme={theme} role="strong" style={styles.shrink}>{label}</T>
    </PressFeedback>
  );
}
/** Scrolls itself into sight once, when it opens. */
export function Opened({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reach = useContext(Reach);
  const ref = useRef<View>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => { if (ref.current) reach(ref.current); });
    return () => cancelAnimationFrame(frame);
  }, [reach]);
  return <View ref={ref} collapsable={false} style={style}>{children}</View>;
}

export function Section({ theme, title, detail, children, trailing }: { theme: Theme; title: string; detail?: string; children: ReactNode; trailing?: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionWords}><T theme={theme} role="title">{title}</T>{!!detail && <T theme={theme} role="note" soft>{detail}</T>}</View>
        {trailing}
      </View>
      {children}
    </View>
  );
}
export function Card({ children, style, back }: { children: ReactNode; style?: StyleProp<ViewStyle>; back?: string }) {
  const deep = useDeep();
  return <View style={[styles.card, { backgroundColor: back ?? (deep ? c.veil : c.card) }, !deep && { boxShadow: look.shadow }, style]}>{children}</View>;
}
export const alertWords: Record<Alerts, string> = { Everything: 'Every message', 'Replies to me': 'Replies and cheers to you', Nothing: 'Nothing. Look when you like' };
export type RoomProps = { theme: Theme; room: Room; change(room: Room): void };

export const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  still: { pointerEvents: 'none' },
  shrink: { flexShrink: 1 },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: size.optionSlim },
  center: { textAlign: 'center' },
  /** Lets content soften at the top and bottom of what scrolls. */
  soft: Platform.OS === 'web' ? { maskImage: look.edge } as object : {},
  row: { flexDirection: 'row', alignItems: 'center' },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: s.x10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: s.x8 },
  initial: { alignItems: 'center', justifyContent: 'center' },
  initials: { flexDirection: 'row', alignItems: 'center' },
  button: { minHeight: size.button, borderRadius: r.full, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: s.x8, paddingHorizontal: s.x14, paddingVertical: s.x12 },
  plain: { paddingHorizontal: s.x8 },
  buttonText: { textAlign: 'center', flexShrink: 1 },
  faded: { opacity: look.alpha.faded },
  link: { minHeight: size.touch, minWidth: size.touch, flexDirection: 'row', alignItems: 'center', gap: s.x6 },
  icon: { width: size.touch, height: size.touch, borderRadius: r.full, alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: size.step, borderRadius: r.full, paddingHorizontal: s.x16, paddingVertical: s.x8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: s.x6 },
  wide: { flexGrow: 1, flexBasis: size.option },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: s.x16, minHeight: size.step, paddingVertical: s.x6 },
  track: { width: size.switchWidth, height: size.switchHeight, borderRadius: r.full, padding: s.x3, justifyContent: 'center' },
  knob: { width: size.knob, height: size.knob, borderRadius: r.full, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  undo: { borderRadius: r.bubble, paddingLeft: s.x16, paddingRight: s.x6, paddingVertical: s.x4, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: s.x8 },
  undoText: { flexGrow: 1, flexShrink: 1, flexBasis: size.option, paddingVertical: s.x8 },
  undoShort: { flexBasis: 'auto' },
  undoActs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: s.x12, paddingRight: s.x6 },
  field: { gap: s.x6 },
  input: { minHeight: size.field, borderRadius: r.bubble, borderWidth: s.line, paddingHorizontal: s.x16, paddingVertical: s.x12, outlineStyle: 'none' as 'solid', outlineWidth: 0 },
  lines: { minHeight: size.noteMin, textAlignVertical: 'top' },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: size.step, paddingTop: s.x4 },
  back: { minHeight: size.touch, minWidth: size.touch, flexDirection: 'row', alignItems: 'center', gap: s.x2, paddingRight: s.x8, flexShrink: 1 },
  page: { gap: s.x24, paddingTop: s.x10, paddingBottom: s.x32 },
  titles: { gap: s.x4 },
  dock: { paddingTop: s.x10, paddingBottom: s.x14, gap: s.x6 },
  section: { gap: s.x12 },
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: s.x12 },
  sectionWords: { flexShrink: 1, gap: s.x2 },
  card: { borderRadius: r.card, padding: s.x16, gap: s.x10 },
});
