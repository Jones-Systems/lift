// The small set of pieces the ten versions share: three looks of the same app, text, buttons, the page frame, and the two
// safety pieces every version must have. Layout belongs to each version's own file.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SimulatedChrome, TABS } from '../../../variants/a/frame';
import type { ScreenId } from '../../../types';
import { Icon, type IconName } from '../../shared/icons';
import { careFor, signName, signs, type Hold, type Sign } from './data';
import type { Session } from './Going';

export type LookName = 'standard' | 'refined' | 'clinical';
type Role = 'title' | 'head' | 'body' | 'strong' | 'small' | 'smallStrong' | 'button' | 'label' | 'number';
type RoleStyle = Readonly<{ fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number }>;
const A4 = 'AtkinsonNext400', A6 = 'AtkinsonNext600', A7 = 'AtkinsonNext700';
const BR = 'Bricolage700', NR = 'BrcNewsreader500', NT = 'BrcNewsreader400', SG = 'SchibstedGrotesk_600SemiBold';

export const looks = {
  standard: {
    paper: '#fcfbf7', card: '#ffffff', ink: '#193d38', soft: '#506d65', accent: '#0b6957', on: '#ffffff', quiet: '#e4ecee', wash: '#eef3f1', faint: '#d5e0dc', edge: '#759087',
    gutter: 24, round: 22, button: 28,
    type: {
      title: { fontFamily: BR, fontSize: 34, lineHeight: 38, letterSpacing: -0.4 }, head: { fontFamily: BR, fontSize: 24, lineHeight: 29, letterSpacing: -0.2 },
      body: { fontFamily: A4, fontSize: 17, lineHeight: 24 }, strong: { fontFamily: A6, fontSize: 17, lineHeight: 24 }, small: { fontFamily: A4, fontSize: 16, lineHeight: 22 },
      smallStrong: { fontFamily: A6, fontSize: 16, lineHeight: 22 }, button: { fontFamily: A7, fontSize: 18, lineHeight: 24 }, label: { fontFamily: A6, fontSize: 14, lineHeight: 18 },
      number: { fontFamily: BR, fontSize: 64, lineHeight: 68, letterSpacing: -1.4 },
    },
  },
  refined: {
    paper: '#faf7f0', card: '#fffdf8', ink: '#2b2f2d', soft: '#5f625c', accent: '#2d4a44', on: '#fffdf8', quiet: '#ede6d9', wash: '#f3eee3', faint: '#ddd3c2', edge: '#8c7f6f',
    gutter: 28, round: 20, button: 28,
    type: {
      title: { fontFamily: NR, fontSize: 36, lineHeight: 42, letterSpacing: -0.4 }, head: { fontFamily: NR, fontSize: 25, lineHeight: 31, letterSpacing: -0.1 },
      body: { fontFamily: A4, fontSize: 18, lineHeight: 27 }, strong: { fontFamily: A6, fontSize: 18, lineHeight: 27 }, small: { fontFamily: A4, fontSize: 17, lineHeight: 25 },
      smallStrong: { fontFamily: A6, fontSize: 17, lineHeight: 25 }, button: { fontFamily: A6, fontSize: 18, lineHeight: 24 }, label: { fontFamily: A6, fontSize: 15, lineHeight: 20 },
      number: { fontFamily: NT, fontSize: 64, lineHeight: 70, letterSpacing: -1 },
    },
  },
  clinical: {
    paper: '#f7f9fc', card: '#ffffff', ink: '#1d2d40', soft: '#53657a', accent: '#28638f', on: '#ffffff', quiet: '#e3ebf3', wash: '#edf2f7', faint: '#cbd8e4', edge: '#71869b',
    gutter: 20, round: 18, button: 26,
    type: {
      title: { fontFamily: SG, fontSize: 28, lineHeight: 33, letterSpacing: -0.5 }, head: { fontFamily: SG, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
      body: { fontFamily: A4, fontSize: 16, lineHeight: 23 }, strong: { fontFamily: A6, fontSize: 16, lineHeight: 23 }, small: { fontFamily: A4, fontSize: 16, lineHeight: 22 },
      smallStrong: { fontFamily: A6, fontSize: 16, lineHeight: 22 }, button: { fontFamily: A7, fontSize: 17, lineHeight: 23 }, label: { fontFamily: A6, fontSize: 14, lineHeight: 18 },
      number: { fontFamily: SG, fontSize: 60, lineHeight: 64, letterSpacing: -2 },
    },
  },
} as const satisfies Record<LookName, { type: Record<Role, RoleStyle> } & Record<string, unknown>>;
export type Look = (typeof looks)[LookName];

export type Stage = Readonly<{ look: Look; scale: number; calm: boolean; width: number; height: number; short: boolean; top: number; bottom: number; announce: (screen: string) => void; /** Opens the workout over the version and comes back to it. */ begin: (session: Session) => void }>;
export const StageContext = createContext<Stage>({ look: looks.standard, scale: 1, calm: true, width: 402, height: 874, short: false, top: 62, bottom: 34, announce: () => undefined, begin: () => undefined });
export const useStage = () => useContext(StageContext);
export const useLook = () => useContext(StageContext).look;
/** From this text size up, things that sit side by side go under each other. */
export const useRoomy = () => useStage().scale > 1.35;

/* ---------------- motion ---------------- */

const web = Platform.OS === 'web';
/** Lets a value glide to its new place on web. Without motion, or on a phone, it changes at once. */
export function useGlide() {
  const { calm } = useStage();
  return (props: string, ms = 320): ViewStyle => (web && !calm ? { transitionProperty: props, transitionDuration: `${ms}ms`, transitionTimingFunction: 'cubic-bezier(.16,1,.3,1)' } as unknown as ViewStyle : {});
}
/** Something new comes in once: it fades and rises a little. Give it a `key` to play it again. */
export function Enter({ children, style, wait = 0, from = 10 }: { children: ReactNode; style?: StyleProp<ViewStyle>; wait?: number; from?: number }) {
  const { calm } = useStage();
  const moving = web ? { animationKeyframes: { from: { opacity: 0, ...(calm ? {} : { transform: `translateY(${from}px)` }) }, to: { opacity: 1, transform: 'none' } }, animationDuration: calm ? '120ms' : '320ms', animationDelay: calm ? '0ms' : `${wait}ms`, animationFillMode: 'both', animationTimingFunction: 'cubic-bezier(.16,1,.3,1)' } as unknown as ViewStyle : null;
  return <View style={[moving, style]}>{children}</View>;
}

/* ---------------- text ---------------- */

export type TProps = { children: ReactNode; r?: Role; color?: string; style?: StyleProp<TextStyle>; header?: boolean; lines?: number; testID?: string; struck?: boolean; center?: boolean; live?: boolean; /** The largest this may grow, for text inside a fixed shape. */ most?: number; size?: number };
export function T({ children, r = 'body', color, style, header, lines, testID, struck, center, live, most, size }: TProps) {
  const { look, scale } = useStage(), role: RoleStyle = look.type[r];
  const cap = most ?? (r === 'title' || r === 'number' ? 1.3 : r === 'head' ? 1.5 : 2.4), by = Math.min(scale, cap) * (size ? size / role.fontSize : 1);
  return (
    <Text testID={testID} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} numberOfLines={lines} maxFontSizeMultiplier={cap}
      style={[{ ...role, fontSize: role.fontSize * by, lineHeight: role.lineHeight * by, color: color ?? look.ink, ...(r === 'title' || r === 'head' ? {} : { fontVariant: ['tabular-nums'] as const }) }, struck && s.struck, center && s.centerText, style]}>
      {children}
    </Text>
  );
}

/* ---------------- controls ---------------- */

type PressProps = { children: ReactNode; onPress?: () => void; label?: string; style?: StyleProp<ViewStyle>; testID?: string; role?: 'button' | 'radio' | 'checkbox' | 'tab' | 'switch'; on?: boolean; expanded?: boolean; disabled?: boolean };
export function Press({ children, onPress, label, style, testID, role = 'button', on, expanded, disabled }: PressProps) {
  const state = role === 'tab' ? { selected: !!on } : role === 'button' ? { expanded, disabled, ...(on === undefined ? {} : { selected: on }) } : { checked: !!on, disabled };
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityState={state} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.target, style, pressed && s.pressed, disabled && s.off]}>{children}</Pressable>
  );
}
export function Btn({ label, onPress, kind = 'main', icon, testID, style, disabled }: { label: string; onPress?: () => void; kind?: 'main' | 'quiet' | 'plain'; icon?: IconName; testID?: string; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const look = useLook(), color = kind === 'main' ? look.on : kind === 'quiet' ? look.ink : look.accent;
  return (
    <Press testID={testID} onPress={onPress} disabled={disabled} style={[s.btn, { borderRadius: look.button }, kind === 'main' ? { backgroundColor: look.accent } : kind === 'quiet' ? { backgroundColor: look.quiet } : s.btnPlain, style]}>
      {icon ? <Icon name={icon} size={20} color={color} /> : null}
      <T r="button" color={color} center style={s.shrink}>{label}</T>
    </Press>
  );
}
/** A quiet text link with a full-size target. */
export function Go({ label, onPress, icon, testID, style, center }: { label: string; onPress: () => void; icon?: IconName; testID?: string; style?: StyleProp<ViewStyle>; center?: boolean }) {
  const look = useLook();
  return (
    <Press testID={testID} onPress={onPress} style={[s.go, center && s.goCenter, style]}>
      {icon ? <Icon name={icon} size={18} color={look.accent} /> : null}
      <T r="strong" color={look.accent} center={center} style={s.shrink}>{label}</T>
    </Press>
  );
}
export function Chip({ label, on, onPress, role = 'button', testID, style }: { label: string; on?: boolean; onPress: () => void; role?: 'button' | 'radio' | 'checkbox'; testID?: string; style?: StyleProp<ViewStyle> }) {
  const look = useLook(), glide = useGlide();
  return (
    <Press testID={testID} role={role} on={on} onPress={onPress} style={[s.chip, { backgroundColor: on ? look.accent : look.quiet }, glide('background-color', 180), style]}>
      <T r="strong" color={on ? look.on : look.ink}>{label}</T>
    </Press>
  );
}
export function Row({ children, style, wrap, gap = 10 }: { children: ReactNode; style?: StyleProp<ViewStyle>; wrap?: boolean; gap?: number }) {
  return <View style={[s.row, { gap }, wrap && s.wrap, style]}>{children}</View>;
}
/** Two things on one line, or one above the other once text is large. */
export function Pair({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[useRoomy() ? s.gap4 : s.between, style]}>{children}</View>;
}
export function Switch({ on, onPress, label, testID }: { on: boolean; onPress: () => void; label: string; testID?: string }) {
  const look = useLook(), glide = useGlide();
  return (
    <Press role="switch" on={on} label={label} testID={testID} onPress={onPress} style={s.switchTarget}>
      <View style={[s.track, { backgroundColor: on ? look.accent : look.faint }, glide('background-color', 200)]}>
        <View style={[s.knob, { transform: [{ translateX: on ? 20 : 0 }] }, glide('transform', 200)]} />
      </View>
    </Press>
  );
}
export function Say({ placeholder, onSend, testID, value, onChange }: { placeholder: string; onSend: (text: string) => void; testID?: string; value?: string; onChange?: (text: string) => void }) {
  const { look, scale } = useStage(), [own, setOwn] = useState(''), text = value ?? own, set = onChange ?? setOwn;
  const send = () => { const words = text.trim(); if (words) { set(''); onSend(words); } };
  return (
    <View style={[s.say, { backgroundColor: look.card, borderColor: look.edge }]}>
      <TextInput testID={testID} accessibilityLabel={placeholder} value={text} onChangeText={set} onSubmitEditing={send} placeholder={placeholder} placeholderTextColor={look.soft} returnKeyType="send"
        style={[s.input, { color: look.ink, fontFamily: A4, fontSize: 17 * Math.min(scale, 1.6) }]} />
      <Press label="Send" onPress={send} style={[s.send, { backgroundColor: look.quiet }]} testID={testID ? `${testID}-send` : undefined}><Icon name="send" size={20} color={look.ink} /></Press>
    </View>
  );
}

/* ---------------- the page ---------------- */

/**
 * One screen of the app: the status bar, a page that scrolls, an optional foot that stays, and the app's own tabs when the
 * screen is one of them. `name` is what the preview's frame is told.
 */
export function Page({ children, foot, tab, onTab, color, onBack, backLabel = 'Back', name, plain, head, fill, still, chrome = true }: {
  children: ReactNode; foot?: ReactNode; tab?: ScreenId; onTab?: (id: ScreenId) => void; color?: string; onBack?: () => void; backLabel?: string; name: string; plain?: boolean; head?: ReactNode; /** Lets the content stretch to the whole page. */ fill?: boolean; /** The content scrolls itself. */ still?: boolean; /** Off where the screen draws its own top, as the lock screen does. */ chrome?: boolean;
}) {
  const { look, top, bottom, short, announce } = useStage(), glide = useGlide(), scroll = useRef<ScrollView>(null);
  useEffect(() => { announce(name); scroll.current?.scrollTo({ y: 0, animated: false }); }, [announce, name]);
  return (
    <View style={[s.fill, { backgroundColor: color ?? look.paper }, glide('background-color', 420)]}>
      <View style={{ height: top }} />
      {onBack ? <View style={s.nav}><Press label={backLabel} onPress={onBack} testID="back" style={s.back}><Icon name="chevron-left" size={24} color={look.ink} /><T r="strong">{backLabel}</T></Press></View> : null}
      {head}
      {still ? <View style={s.fill}>{children}</View> : <ScrollView ref={scroll} style={s.fill} contentContainerStyle={[plain ? null : { paddingHorizontal: look.gutter, paddingTop: onBack ? 4 : short ? 6 : 10, paddingBottom: foot || tab ? 28 : bottom + 28 }, fill && s.grow]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>}
      {foot ? <View style={{ paddingHorizontal: look.gutter, paddingTop: 10, paddingBottom: tab ? 10 : bottom + 8, gap: 8 }}>{foot}</View> : null}
      {tab ? <Tabs tab={tab} onTab={onTab} /> : null}
      {top > 40 && chrome ? <SimulatedChrome /> : null}
    </View>
  );
}
/** The app's five tabs. Tabs outside this small flow stay visible but do nothing. */
function Tabs({ tab, onTab }: { tab: ScreenId; onTab?: (id: ScreenId) => void }) {
  const { look, bottom } = useStage();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { paddingBottom: bottom }]}>
      {TABS.map((item) => (
        <Press key={item.id} role="tab" on={item.id === tab} label={item.label} testID={`tab-${item.id}`} onPress={() => onTab?.(item.id)} style={s.tab}>
          <View style={[s.tabPill, item.id === tab && { backgroundColor: look.quiet }]}><Icon name={item.icon} size={23} color={item.id === tab ? look.accent : look.soft} /></View>
          <T r="label" size={12} most={1.15} color={item.id === tab ? look.ink : look.soft}>{item.label}</T>
        </Press>
      ))}
    </View>
  );
}

/* ---------------- safety, the same facts in every version ---------------- */

/** "Any of these?": tap the ones you have, or say none. Nothing is chosen for you. */
export function SignCheck({ onDone, onNone, title = 'Do you have any of these?' }: { onDone: (signs: Sign[]) => void; onNone: () => void; title?: string }) {
  const [on, setOn] = useState<Sign[]>([]), look = useLook();
  return (
    <View style={s.gap12} testID="sign-check">
      <T r="strong">{title}</T>
      <View style={s.gap4}>
        {signs.map((sign) => {
          const yes = on.includes(sign);
          return (
            <Press key={sign} role="checkbox" on={yes} testID={`sign-${sign}`} onPress={() => setOn(yes ? on.filter((x) => x !== sign) : [...on, sign])} style={s.signRow}>
              <View style={[s.box, { borderColor: yes ? look.accent : look.edge, backgroundColor: yes ? look.accent : 'transparent' }]}>{yes ? <Icon name="check" size={16} color={look.on} /> : null}</View>
              <T style={s.shrink}>{signName[sign]}</T>
            </Press>
          );
        })}
      </View>
      {on.length ? <Btn label="Continue" onPress={() => onDone(on)} testID="sign-continue" /> : <Btn kind="quiet" label="None of these" onPress={onNone} testID="sign-none" />}
    </View>
  );
}
/** What to do about a warning sign. It offers no workout and no way to start one. */
export function CarePage({ reported, onDone, onMistake }: { reported: readonly Sign[]; onDone: (hold: Hold) => void; onMistake: () => void }) {
  const care = careFor(reported), look = useLook();
  if (!care) return null;
  return (
    <Page name="Get care first" foot={<><Btn label="Put workouts away" onPress={() => onDone(care.hold)} testID="care-done" /><Go center label="I tapped that by mistake" onPress={onMistake} testID="care-mistake" /></>}>
      <View style={s.care} testID="care">
        <T r="title" header>{care.title}</T>
        <T color={look.soft}>{`You said: ${reported.map((x) => signName[x].toLowerCase()).join(', ')}.`}</T>
        <View style={s.careLines}>{care.lines.map((line) => <T key={line} r="strong">{line}</T>)}</View>
        <T>{care.back}</T>
      </View>
    </Page>
  );
}

/** Stands between a warning sign, or a serious illness, and the next workout. Neither answer is pushed. */
export function GatePage({ hold, onClear, onWait, onBack, backLabel }: { hold: Hold; onClear: () => void; onWait: () => void; onBack?: () => void; backLabel?: string }) {
  const doctor = hold === 'doctor';
  return (
    <Page name={doctor ? 'Ask your doctor first' : 'Is the fever gone?'} onBack={onBack} backLabel={backLabel}
      foot={<><Btn kind="quiet" label={doctor ? 'My doctor has agreed' : 'Yes, and I feel up to it'} onPress={onClear} testID="gate-clear" /><Btn kind="quiet" label="Not yet" onPress={onWait} testID="gate-wait" /></>}>
      <View style={s.care} testID="gate">
        <T r="title" header>{doctor ? 'Ask your doctor first' : 'Has the fever been gone for a full day?'}</T>
        <T>{doctor ? 'After a serious illness, a hospital stay, chest pain, fainting or trouble breathing, a doctor can say when you may exercise and how to begin.' : 'And do you feel up to an ordinary day again? If not, give it longer.'}</T>
        <T>{doctor ? 'Workouts stay put away until you say they’ve agreed. If their advice and Form’s plan differ, follow theirs.' : 'The first one back is easier, and it can wait.'}</T>
      </View>
    </Page>
  );
}

/* ---------------- one story, with undo ---------------- */

/** Keeps every change so the last one can be put back. */
export function useStory<S>(first: S) {
  const [past, setPast] = useState<readonly S[]>([]), [now, setNow] = useState<S>(first);
  return {
    now,
    canUndo: past.length > 0,
    change: (patch: Partial<S>) => { setPast((p) => [...p, now]); setNow({ ...now, ...patch }); },
    undo: () => { if (past.length) { setNow(past[past.length - 1]); setPast(past.slice(0, -1)); } },
    set: (next: S) => { setPast([]); setNow(next); },
  };
}

export const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, struck: { textDecorationLine: 'line-through' }, centerText: { textAlign: 'center' },
  target: { minHeight: 44, minWidth: 44, justifyContent: 'center' }, pressed: { opacity: 0.62 }, off: { opacity: 0.45 },
  btn: { minHeight: 56, paddingHorizontal: 22, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, btnPlain: { backgroundColor: 'transparent' },
  go: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8, alignSelf: 'flex-start', paddingVertical: 8 }, goCenter: { alignSelf: 'center' },
  chip: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 11 },
  row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexWrap: 'wrap' },
  switchTarget: { width: 56, alignItems: 'flex-end' }, track: { width: 50, height: 30, borderRadius: 15, padding: 3 }, knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#ffffff' },
  say: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 28, paddingLeft: 18, paddingRight: 6, minHeight: 56 },
  input: { flex: 1, minWidth: 0, minHeight: 48, outlineStyle: 'none' } as unknown as TextStyle, send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center' },
  nav: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' }, back: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 2, alignSelf: 'flex-start', paddingRight: 12 },
  tabs: { flexDirection: 'row', paddingHorizontal: 6, paddingTop: 6 }, tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52 }, tabPill: { height: 32, width: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  gap4: { gap: 4 }, gap8: { gap: 8 }, gap12: { gap: 12 }, gap16: { gap: 16 }, gap24: { gap: 24 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  signRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 14, minHeight: 48 }, box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  care: { gap: 18, paddingTop: 24 }, careLines: { gap: 12 },
});
