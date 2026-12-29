// The small pieces every version is built from. They follow the reader's text size and Reduce Motion, and take their look
// from the skin in tokens.ts. Layouts live in the versions; nothing here decides what a screen shows.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type DimensionValue, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { StatusGlyph } from '../../../variants/a/art';
import { useTextScale } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { NOW, PREGNANT_LINE, clock, justSaved, needsLine, type Db, type Reading } from './data';
import { k, skins, type Role, type Skin } from './tokens';

export type { IconName };
const SkinContext = createContext<Skin>(skins.standard);
export const SkinProvider = SkinContext.Provider;
export const useSkin = () => useContext(SkinContext);
/** At larger text, things that sit side by side go under each other. */
export const useRoomy = () => useTextScale().fontScale >= k.large;
export const useShort = () => useWindowDimensions().height < k.short;

/* ---------------- text and boxes ---------------- */

export type Tint = 'ink' | 'soft' | 'accent' | 'onAccent';
export type TProps = { role?: Role; tint?: Tint; center?: boolean; heading?: boolean; tabular?: boolean; lines?: number; flex?: boolean; struck?: boolean; /** Part of a picture, so it keeps its size. */ drawn?: boolean; style?: StyleProp<TextStyle>; testID?: string; label?: string; live?: boolean; onPress?: () => void; children: ReactNode };
export function T({ role = 'body', tint = 'ink', center, heading, tabular, lines, flex, struck, drawn, style, testID, label, live, onPress, children }: TProps) {
  const skin = useSkin(), { fontScale } = useTextScale(), spec = skin.type[role];
  const scale = role === 'tab' ? Math.min(fontScale, k.tabCap) : role === 'num' || role === 'title' || role === 'numM' || role === 'head' ? Math.min(fontScale, k.numberCap) : fontScale;
  const own = StyleSheet.flatten(style), grow = drawn ? 1 : own?.fontSize && own.fontSize > k.display ? Math.min(scale, k.displayCap) : scale;
  return (
    <Text testID={testID} allowFontScaling={false} numberOfLines={lines} onPress={onPress} accessibilityLabel={label} accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[{ ...spec, fontSize: spec.fontSize * scale, lineHeight: spec.lineHeight * scale, color: skin[tint] }, center && s.center, tabular && s.tabular, flex && s.flex, struck && s.struck, style, own?.fontSize ? { fontSize: own.fontSize * grow, lineHeight: (own.lineHeight ?? own.fontSize) * grow } : null]}>{children}</Text>
  );
}

type BoxProps = { p?: number; px?: number; py?: number; pt?: number; pb?: number; mt?: number; gap?: number; row?: boolean; wrap?: boolean; middle?: boolean; between?: boolean; centered?: boolean; bg?: string; r?: number; flex?: boolean; line?: string; w?: DimensionValue; h?: DimensionValue; minH?: number; style?: StyleProp<ViewStyle>; testID?: string; label?: string; children?: ReactNode };
export function Box({ p, px, py, pt, pb, mt, gap, row, wrap, middle, between, centered, bg, r, flex, line, w, h, minH, style, testID, label, children }: BoxProps) {
  return (
    <View testID={testID} accessibilityLabel={label} style={[{ padding: p, paddingHorizontal: px, paddingVertical: py, paddingTop: pt, paddingBottom: pb, marginTop: mt, gap, backgroundColor: bg, borderRadius: r, width: w, height: h, minHeight: minH },
      row && s.row, wrap && s.wrap, middle && s.middle, between && s.between, centered && s.centered, flex && s.flex, line ? { borderWidth: k.stroke, borderColor: line } : null, style]}>{children}</View>
  );
}
/** Side by side, or one under the other at larger text. */
export function Pair({ gap = 12, children, style }: { gap?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const roomy = useRoomy(); return <View style={[{ gap }, roomy ? null : s.pair, style]}>{children}</View>;
}

/** Comes in with a short rise, once. With reduced motion it is simply there. */
export function Ease({ children, on, style }: { children: ReactNode; on?: string | number; style?: StyleProp<ViewStyle> }) {
  const calm = useReduceMotion(), show = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm) { show.setValue(1); return undefined; }
    show.setValue(0); const run = Animated.timing(show, { toValue: 1, duration: k.moveMs, useNativeDriver: false }); run.start(); return () => run.stop();
  }, [calm, on, show]);
  return <Animated.View style={[style, { opacity: show, transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [k.rise, 0] }) }] }]}>{children}</Animated.View>;
}

/** Something that opened in place: if it runs below the fold, the page moves just enough to show it. */
const Reveal = createContext<(at: View | null, up?: boolean) => void>(() => {});
/** `up` also moves the page back when it sits above the top: only for words that must be seen. */
export function Shown({ children, on, up }: { children: ReactNode; on?: string | number | boolean; up?: boolean }) {
  const reveal = useContext(Reveal), at = useRef<View>(null);
  useEffect(() => { const id = setTimeout(() => reveal(at.current, up), k.settleMs); return () => clearTimeout(id); }, [on, reveal, up]);
  return <View ref={at} collapsable={false}>{children}</View>;
}

/* ---------------- controls ---------------- */

/** An icon that keeps its size when the words beside it wrap. */
function Ic({ name, size, color }: { name: IconName; size: number; color: string }) { return <View style={s.icon}><Icon name={name} size={size} color={color} /></View>; }

type Tone = 'main' | 'soft' | 'line';
export function Btn({ label, onPress, tone = 'main', icon, small, disabled, testID, style, hint }: { label: string; onPress?: () => void; tone?: Tone; icon?: IconName; small?: boolean; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle>; hint?: string }) {
  const c = useSkin(), ink = tone === 'main' ? c.onAccent : tone === 'soft' ? c.accent : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, { minHeight: small ? k.target : c.button, borderRadius: c.radius, paddingHorizontal: small ? c.gap + 2 : c.gutter, backgroundColor: tone === 'main' ? (pressed ? c.pressed : c.accent) : tone === 'soft' ? c.quiet : pressed ? c.quiet : k.clear },
        tone === 'line' && { borderWidth: k.stroke, borderColor: c.edge }, disabled && s.faded, pressed && tone !== 'main' && s.pressed, style]}>
      {icon ? <Ic name={icon} size={k.iconSmall} color={ink} /> : null}
      <T role={small ? 'strong' : 'button'} center style={{ color: ink }}>{label}</T>
    </Pressable>
  );
}
/** A quiet text button. */
export function Link({ label, onPress, icon, tint = 'accent', center, testID, open, style }: { label: string; onPress?: () => void; icon?: IconName; tint?: Tint; center?: boolean; testID?: string; open?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useSkin();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={open === undefined ? undefined : { expanded: open }} onPress={onPress} style={({ pressed }) => [s.link, center && s.centered, pressed && s.pressed, style]}>
      {icon ? <Ic name={icon} size={k.iconSmall} color={c[tint]} /> : null}
      <T role="strong" tint={tint} center={center} style={s.shrink}>{label}</T>
      {open === undefined ? null : <Ic name={open ? 'chevron-up' : 'chevron-down'} size={k.iconSmall} color={c[tint]} />}
    </Pressable>
  );
}
export function Chip({ label, on, onPress, testID, icon, role = 'button' }: { label: string; on?: boolean; onPress?: () => void; testID?: string; icon?: IconName; role?: 'button' | 'radio' | 'checkbox' }) {
  const c = useSkin();
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityState={role === 'button' ? { selected: !!on } : { checked: !!on }} onPress={onPress}
      style={({ pressed }) => [s.chip, { borderColor: on ? c.accent : c.edge, backgroundColor: on ? c.quiet : k.clear }, on && s.chipOn, pressed && s.pressed]}>
      {on || icon ? <Ic name={on ? 'check' : icon!} size={k.iconSmall} color={on ? c.accent : c.ink} /> : null}
      <T role="strong" style={s.shrink}>{label}</T>
    </Pressable>
  );
}
/** Anything that can be pressed: the caller lays out what is inside. */
export function Tap({ onPress, label, children, style, testID, role = 'button', on, hint }: { onPress?: () => void; label?: string; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; role?: 'button' | 'radio' | 'checkbox' | 'switch' | 'tab'; on?: boolean; hint?: string }) {
  return (
    <Pressable testID={testID} disabled={!onPress} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !onPress || undefined, ...(on === undefined ? null : role === 'button' || role === 'tab' ? { selected: on, expanded: role === 'button' ? on : undefined } : { checked: on }) }} onPress={onPress}
      style={({ pressed }) => [s.tap, style, pressed && s.pressed]}>{children}</Pressable>
  );
}
export function Glyph({ name, tint = 'ink', size = k.icon }: { name: IconName; tint?: Tint; size?: number }) { return <Ic name={name} size={size} color={useSkin()[tint]} />; }
export function RoundBtn({ name, label, onPress, testID, bare }: { name: IconName; label: string; onPress?: () => void; testID?: string; bare?: boolean }) {
  const c = useSkin();
  return <Tap label={label} onPress={onPress} testID={testID} style={[s.round, { backgroundColor: bare ? k.clear : c.quiet }]}><Ic name={name} size={k.icon} color={c.ink} /></Tap>;
}
/** On or off, drawn as a switch. Everything starts off. */
export function Switch({ on, onPress, label, testID }: { on: boolean; onPress: () => void; label: string; testID?: string }) {
  const c = useSkin();
  return (
    <Tap role="switch" on={on} label={label} onPress={onPress} testID={testID} style={s.switchHost}>
      <View style={[s.track, { backgroundColor: on ? c.accent : c.edge }]}><View style={[s.knob, { backgroundColor: c.panel, alignSelf: on ? 'flex-end' : 'flex-start' }]} /></View>
    </Tap>
  );
}
export function Field({ value, onChange, hint, label, testID, onSend, lines, numeric, style, autoFocus }: { value: string; onChange: (v: string) => void; hint?: string; label: string; testID?: string; onSend?: () => void; lines?: number; numeric?: boolean; style?: StyleProp<TextStyle>; autoFocus?: boolean }) {
  const c = useSkin(), { fontScale } = useTextScale(), b = c.type.body;
  return (
    <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={hint} placeholderTextColor={c.soft} multiline={!!lines} numberOfLines={lines} autoFocus={autoFocus}
      inputMode={numeric ? 'numeric' : 'text'} onSubmitEditing={onSend} submitBehavior={lines ? 'newline' : 'submit'} allowFontScaling={false}
      style={[{ ...b, fontSize: b.fontSize * fontScale, lineHeight: b.lineHeight * fontScale, color: c.ink, backgroundColor: c.panel, borderColor: c.edge, borderRadius: c.radius - 6, outlineColor: c.accent }, s.field, lines ? { minHeight: b.lineHeight * fontScale * lines + 28 } : null, style]} />
  );
}

/** One number: minus, the number itself (tap it to type) and plus. */
export function Stepper({ value, onChange, label, step = 1, role = 'num', testID, digits = 3, from = 0 }: { value: number; from?: number; onChange: (n: number) => void; label: string; step?: number; role?: 'num' | 'numM'; testID?: string; digits?: number }) {
  const c = useSkin(), { fontScale } = useTextScale(), spec = c.type[role], scale = Math.min(fontScale, k.numberCap);
  const [text, setText] = useState<string | null>(null);
  const bump = (by: number) => { setText(null); onChange(value ? Math.max(0, Math.round((value + by) * 10) / 10) : from || Math.max(0, by)); };
  return (
    <Box row middle between gap={8}>
      <RoundBtn name="minus" label={`${label}, one less`} testID={testID && `${testID}-less`} onPress={() => bump(-step)} />
      <TextInput testID={testID} accessibilityLabel={label} inputMode={step < 1 ? 'decimal' : 'numeric'} value={text ?? (value ? String(value) : '')} placeholder="–" placeholderTextColor={c.edge} selectTextOnFocus allowFontScaling={false} maxLength={digits + (step < 1 ? 2 : 0)}
        onChangeText={(v) => { const clean = v.replace(step < 1 ? /[^\d.]/g : /\D/g, ''); setText(clean); onChange(Number(clean) || 0); }} onBlur={() => setText(null)}
        style={[{ ...spec, fontSize: spec.fontSize * scale, lineHeight: spec.lineHeight * scale, color: c.ink, outlineColor: c.accent, width: spec.fontSize * scale * (digits > 2 ? 1.95 : 1.4) }, s.bigInput, s.tabular]} />
      <RoundBtn name="plus" label={`${label}, one more`} testID={testID && `${testID}-more`} onPress={() => bump(step)} />
    </Box>
  );
}

/* ---------------- changes, with Undo where they happened ---------------- */

type Note = { where: string; words: string; before: Db; saved: Reading[] };
export type Store = { db: Db; change: (where: string, words: string, next: (db: Db) => Db) => void; quietly: (next: (db: Db) => Db) => void; note: Note | null; undo: () => void; settle: () => void };
export function useStore(first: () => Db): Store {
  const [db, setDb] = useState(first), [note, setNote] = useState<Note | null>(null), latest = useRef(db); latest.current = db;
  const change = useCallback((where: string, words: string, next: (d: Db) => Db) => { const before = latest.current, after = next(before); setNote({ where, words, before, saved: justSaved(before, after) }); setDb(after); }, []);
  const quietly = useCallback((next: (d: Db) => Db) => setDb((d) => next(d)), []);
  const undo = useCallback(() => setNote((n) => { if (n) setDb(n.before); return null; }), []);
  const settle = useCallback(() => setNote(null), []);
  return useMemo(() => ({ db, change, quietly, note, undo, settle }), [db, change, quietly, note, undo, settle]);
}
/** Large text can put the end of the advice behind the next reading's controls.
 * Give it the whole screen first, then leave the full-size text in place. */
function CareNotice() {
  const c = useSkin(), { fontScale } = useTextScale(), [closed, setClosed] = useState(false);
  if (closed || fontScale < k.large) return null;
  const scale = Math.min(fontScale, k.numberCap), type = c.type.small;
  const close = () => setClosed(true);
  return (
    <Modal visible onRequestClose={close}>
      <Screen footer={<Btn label="Continue" testID="bhn-care-continue" onPress={close} />}>
        <Box pt={c.gap}>
          <T drawn live testID="bhn-care-notice" style={{ fontSize: type.fontSize * scale, lineHeight: type.lineHeight * scale }}>{PREGNANT_LINE}</T>
        </Box>
      </Screen>
    </Modal>
  );
}

/** Beside a reading that is severe in pregnancy or soon after a birth: one line, the same in every version. */
export function CareLine({ r, center }: { r: readonly Reading[]; center?: boolean }) {
  return needsLine(r) ? <Shown up><CareNotice /><T testID="bhn-care" center={center} live>{PREGNANT_LINE}</T></Shown> : null;
}
/** What just changed, in words, with Undo beside it. Shows only where the change happened. */
export function Undo({ store, at: where, onUndo, style }: { store: Store; at: string; onUndo?: () => void; style?: StyleProp<ViewStyle> }) {
  const c = useSkin(), roomy = useRoomy();
  if (store.note?.where !== where) return null;
  const care = needsLine(store.note.saved), note = (
    <Ease on={store.note.words}>
      <Box px={16} py={roomy ? 10 : 4} bg={c.quiet} r={c.radius - 8} style={style}>
        <Box row={!roomy} middle={!roomy} between gap={roomy ? 0 : 12}>
          <T role="small" flex={!roomy} live>{store.note.words}</T>
          <Link label="Undo" icon="undo-2" testID={`bhn-undo-${where}`} onPress={() => { store.undo(); onUndo?.(); }} />
        </Box>
        {care ? <Box pb={10}>
          {where === 'new' || !needsLine(store.note.saved.slice(0, 1)) ? <CareNotice /> : null}
          <T testID="bhn-care" live>{PREGNANT_LINE}</T>
        </Box> : null}
      </Box>
    </Ease>
  );
  return care ? <Shown up on={store.note.words}>{note}</Shown> : note;
}

/* ---------------- the phone round it ---------------- */

export const TABS = [['today', 'Today', 'house'], ['plan', 'Plan', 'calendar-days'], ['workout', 'Workout', 'dumbbell'], ['coach', 'Coach', 'message-circle'], ['progress', 'Progress', 'chart-no-axes-combined']] as const;
export type TabId = (typeof TABS)[number][0];

function Status({ now }: { now: number }) {
  const c = useSkin(), short = useShort();
  if (short) return null;
  const [w, h, top] = k.island;
  return (
    <View pointerEvents="none" style={s.status} aria-hidden>
      <Box row middle between px={36} h={k.status} mt={6}>
        <T role="tab" style={s.clock}>{clock(now)}</T>
        <Box row middle gap={6}><StatusGlyph name="signal" color={c.ink} /><StatusGlyph name="wifi" color={c.ink} /><StatusGlyph name="battery" color={c.ink} /></Box>
      </Box>
      <View style={[s.island, { width: w, height: h, top, borderRadius: h / 2 }]} />
    </View>
  );
}
/** A whole screen: status bar, scrolling content, an optional footer that stays put, and the app's tabs. */
export function Screen({ children, footer, tab, onTab, bg, now = NOW, back, title, right, scrollKey, fixed, testID }: {
  children: ReactNode; footer?: ReactNode; tab?: TabId; onTab?: (t: TabId) => void; bg?: string; now?: number; back?: () => void; title?: string; right?: ReactNode; scrollKey?: string; fixed?: boolean; testID?: string;
}) {
  const c = useSkin(), short = useShort(), calm = useReduceMotion(), scroll = useRef<ScrollView>(null), frame = useRef<View>(null), offset = useRef(0);
  const reveal = useCallback((at: View | null, up?: boolean) => {
    if (!at || !frame.current) return;
    frame.current.measureInWindow((_x, top0, _w, high) => at.measureInWindow((_a, y, _b, h) => {
      const below = y + h + k.dot - (top0 + high), room = y - top0 - k.revealTop;
      if (below > 0 && room > 0) scroll.current?.scrollTo({ y: offset.current + Math.min(below, room), animated: !calm });
      else if (up && room < 0) scroll.current?.scrollTo({ y: Math.max(0, offset.current + room), animated: !calm });
    }));
  }, [calm]);
  const top = short ? k.shortTop : k.safeTop, bottom = short ? k.shortBottom : k.safeBottom;
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [scrollKey]);
  const inner = fixed ? <View style={[s.flex, { paddingHorizontal: c.gutter, paddingBottom: footer || tab ? c.gap : bottom }]}>{children}</View>
    : <View ref={frame} style={s.flex} collapsable={false}><ScrollView ref={scroll} scrollEventThrottle={16} onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }} style={s.flex} contentContainerStyle={{ paddingHorizontal: c.gutter, paddingBottom: c.gutter + 8, flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><Reveal.Provider value={reveal}>{children}</Reveal.Provider></ScrollView></View>;
  return (
    <View testID={testID ?? 'bhn-screen'} style={[s.fill, { backgroundColor: bg ?? c.paper }]}>
      <Status now={now} />
      <View style={{ height: top }} />
      {back || title || right ? (
        <Box row middle between px={c.gutter - 6} minH={k.target} gap={8}>
          {back ? <RoundBtn name="chevron-left" label="Back" onPress={back} testID="bhn-back" bare /> : null}
          <T role="strong" flex heading style={back ? null : s.inset}>{title ?? ''}</T>
          {right}
        </Box>
      ) : null}
      {inner}
      {footer ? <Box px={c.gutter} pt={12} pb={tab ? 12 : bottom} gap={8}>{footer}</Box> : null}
      {tab ? <Tabs tab={tab} onTab={onTab} bottom={bottom} /> : null}
      {short ? null : <View pointerEvents="none" style={[s.home, { backgroundColor: c.ink }]} />}
    </View>
  );
}
function Tabs({ tab, onTab, bottom }: { tab: TabId; onTab?: (t: TabId) => void; bottom: number }) {
  const c = useSkin();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { backgroundColor: c.panel, borderTopColor: c.line, paddingBottom: bottom - 4 }]}>
      {TABS.map(([id, label, icon]) => (
        <Tap key={id} role="tab" on={id === tab} label={label} testID={`bhn-tab-${id}`} onPress={() => onTab?.(id)} style={s.tab}>
          <View style={[s.tabPill, id === tab && { backgroundColor: c.quiet }]}><Ic name={icon} size={k.iconBig} color={id === tab ? c.accent : c.ink} /></View>
          <T role="tab" tint={id === tab ? 'accent' : 'ink'}>{label}</T>
        </Tap>
      ))}
    </View>
  );
}
/** Something over the whole phone. */
export function Over({ children }: { children: ReactNode }) { return <View style={StyleSheet.absoluteFill}>{children}</View>; }
/** Sideways, one thing at a time or a run of small ones. */
export function Sideways({ children, gap = 12, start, bleed }: { children: ReactNode; gap?: number; start?: 'end'; bleed?: boolean }) {
  const c = useSkin(), ref = useRef<ScrollView>(null), edge = bleed === false ? 0 : c.gutter;
  return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => { if (start === 'end') ref.current?.scrollToEnd({ animated: false }); }}
    style={{ marginHorizontal: -edge, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: edge, gap }}>{children}</ScrollView>;
}

const s = StyleSheet.create({
  icon: { flexShrink: 0 },
  fill: { flex: 1, overflow: 'hidden' }, flex: { flex: 1 }, center: { textAlign: 'center' }, struck: { textDecorationLine: 'line-through' }, tabular: { fontVariant: ['tabular-nums'] }, shrink: { flexShrink: 1 },
  row: { flexDirection: 'row' }, wrap: { flexWrap: 'wrap' }, middle: { alignItems: 'center' }, between: { justifyContent: 'space-between' }, centered: { alignItems: 'center', justifyContent: 'center' },
  pair: { flexDirection: 'row', alignItems: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: k.dot - 4, paddingVertical: k.dot - 2 },
  link: { flexDirection: 'row', alignItems: 'center', gap: k.dot - 4, minHeight: k.target, minWidth: k.target },
  chip: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: k.dot - 4, minHeight: k.target, paddingHorizontal: k.iconSmall, paddingVertical: k.dot - 4, borderRadius: k.iconBig, borderWidth: k.stroke },
  chipOn: { borderWidth: k.stroke },
  tap: { minHeight: k.target }, pressed: { opacity: k.faded + 0.3 }, faded: { opacity: k.faded },
  round: { width: k.target, height: k.target, borderRadius: k.target / 2, alignItems: 'center', justifyContent: 'center' },
  switchHost: { justifyContent: 'center', paddingLeft: k.dot }, track: { width: k.target + 4, height: k.tabPillHigh, borderRadius: k.tabPillHigh / 2, padding: k.stroke * 2, justifyContent: 'center' }, knob: { width: k.iconBig + 5, height: k.iconBig + 5, borderRadius: k.iconBig },
  field: { borderWidth: k.stroke, paddingHorizontal: k.iconSmall, paddingVertical: k.dot, minHeight: k.target + 4 },
  bigInput: { textAlign: 'center', padding: 0, borderWidth: 0, backgroundColor: k.clear },
  status: { position: 'absolute', top: 0, left: 0, right: 0 }, clock: { fontSize: k.iconSmall - 1, lineHeight: k.icon }, island: { position: 'absolute', alignSelf: 'center', backgroundColor: k.island0 },
  inset: { paddingLeft: k.dot / 2 },
  home: { position: 'absolute', bottom: k.dot - 4, alignSelf: 'center', width: k.homeWide, height: k.homeHigh, borderRadius: k.homeHigh },
  tabs: { flexDirection: 'row', borderTopWidth: k.hair, paddingTop: k.dot - 4 }, tab: { flex: 1, alignItems: 'center', gap: k.hair + 1 }, tabPill: { width: k.tabPill, height: k.tabPillHigh, borderRadius: k.tabPillHigh / 2, alignItems: 'center', justifyContent: 'center' },
});
