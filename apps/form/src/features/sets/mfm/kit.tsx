// The controls all ten versions share: the app's type, buttons with a lip, tab bar, rows, fields and sheets, in three close
// skins. Layout and flow belong to each version; nothing here decides them.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { ScreenId } from '../../../types';
import { SimulatedChrome, TABS } from '../../../variants/a/frame';
import { useTextScale } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { day, find, money, PRICE, RENEWS, CREDIT, useFamily, YOU, type Person, type StateName } from './model';
import { motionMs, ROOMY, share, size, skins, u, type Role, type Skin, type Tone } from './tokens';

/* ---------- surroundings ---------- */
export const SkinContext = createContext<Skin>(skins.standard);
export const useSkin = () => useContext(SkinContext);
export const CalmContext = createContext(false);
/** Called on every change of screen, so a page that frames the preview knows which version shows. */
export const AnnounceContext = createContext<() => void>(() => undefined);
/** True inside a tinted panel, where a quiet control turns white so it still reads as one. */
const TintedContext = createContext(false);
export const Tinted = ({ children }: { children: ReactNode }) => <TintedContext.Provider value>{children}</TintedContext.Provider>;
const useQuiet = () => { const k = useSkin(); return useContext(TintedContext) ? k.raised : k.tint; };
export type VersionProps = { state: StateName | null };
export const useRoomy = () => useTextScale().fontScale > ROOMY;

/** The version's screens: which one shows, and a way to go to another. */
export function useScreens<V extends string>(first: V): [V, (to: V) => void] {
  const [at, setAt] = useState<V>(first), announce = useContext(AnnounceContext);
  useEffect(() => { announce(); }, [at, announce]);
  return [at, setAt];
}

/* ---------- text ---------- */
const HEADINGS: readonly Role[] = ['number', 'title', 'head'];
export type TProps = Omit<TextProps, 'role'> & { role?: Role; tone?: Tone; center?: boolean };
export function T({ role = 'body', tone = 'ink', center, style, ...rest }: TProps) {
  const k = useSkin(), { fontScale } = useTextScale(), spec = k.type[role], heading = HEADINGS.includes(role);
  const scale = role === 'tab' ? 1 : heading ? Math.min(fontScale, size.displayCap) : fontScale;
  const base: TextStyle = { ...spec, fontSize: spec.fontSize * scale, lineHeight: spec.lineHeight * scale, color: { ink: k.ink, soft: k.soft, accent: k.accent, onAccent: k.onAccent }[tone], textAlign: center ? 'center' : undefined, fontVariant: heading && k.id === 'clinical' ? undefined : ['tabular-nums'] };
  return <Text allowFontScaling={false} accessibilityRole={role === 'title' || role === 'head' ? 'header' : undefined} {...rest} style={[base, style]} />;
}

/* ---------- coming into place ---------- */
export function Enter({ children, order = 0, style, testID }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  const calm = useContext(CalmContext), v = useSharedValue(0);
  useEffect(() => { v.value = withDelay(calm ? 0 : order * 45, withTiming(1, { duration: calm ? motionMs.calm : motionMs.move, easing: Easing.out(Easing.cubic) })); }, [calm, order, v]);
  const moving = useAnimatedStyle(() => ({ opacity: v.value, transform: calm ? [] : [{ translateY: size.rise * (1 - v.value) }] }));
  return <Reanimated.View testID={testID} style={[moving, style]}>{children}</Reanimated.View>;
}

/* ---------- buttons ---------- */
export type BtnProps = { label: string; onPress?: () => void; kind?: 'main' | 'quiet'; icon?: IconName; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle> };
export function Btn({ label, onPress, kind = 'main', icon, disabled, testID, style }: BtnProps) {
  const k = useSkin(), quiet = useQuiet(), main = kind === 'main', lip = k.lip;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={style}>
      {({ pressed }) => (
        <View style={{ borderRadius: k.button, paddingBottom: lip, backgroundColor: main ? k.accentLip : lip ? k.tintLip : quiet, opacity: disabled ? size.faded : pressed && !lip ? size.pressed : 1 }}>
          <View style={[css.face, { borderRadius: k.button, backgroundColor: main ? k.accent : quiet, transform: pressed && lip ? [{ translateY: lip - 1 }] : [] }]}>
            {icon ? <View style={css.keep}><Icon name={icon} size={size.iconSmall} color={main ? k.onAccent : k.ink} /></View> : null}
            <T role="button" tone={main ? 'onAccent' : 'ink'} center style={css.shrink}>{label}</T>
          </View>
        </View>
      )}
    </Pressable>
  );
}
/** A text button. `expanded` for one that opens something in place. */
export function Link({ label, onPress, icon, expanded, testID, style, tone = 'accent' }: { label: string; onPress?: () => void; icon?: IconName; expanded?: boolean; testID?: string; style?: StyleProp<ViewStyle>; tone?: Tone }) {
  const k = useSkin();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded }} onPress={onPress} style={({ pressed }) => [css.link, label.length < 4 && css.brief, pressed && css.pressed, style]}>
      {icon ? <View style={css.keep}><Icon name={icon} size={size.iconSmall} color={k[tone]} /></View> : null}
      <T role="strong" tone={tone} style={css.shrink}>{label}</T>
      {expanded === undefined ? null : <View style={css.keep}><Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={size.iconSmall} color={k[tone]} /></View>}
    </Pressable>
  );
}
export function RoundBtn({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const k = useSkin();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [css.round, { backgroundColor: k.tint }, pressed && css.pressed]}><Icon name={icon} size={size.iconSmall} color={k.ink} /></Pressable>;
}
/** Detail that opens in place, under the words that ask for it. */
export function Fold({ label, children, testID, open: first = false }: { label: string; children: ReactNode; testID?: string; open?: boolean }) {
  const [open, setOpen] = useState(first), ref = useLand(first);
  return <View ref={ref}><Link testID={testID} label={label} expanded={open} onPress={() => setOpen(!open)} style={css.start} />{open ? <Enter style={css.foldBody}>{children}</Enter> : null}</View>;
}

/** A page that opens at a part below the fold brings that part into view, once. */
export function useLand(on: boolean) {
  const ref = useRef<View>(null), [first] = useState(on);
  useEffect(() => {
    if (!first) return undefined;
    const t = setTimeout(() => (ref.current as unknown as { scrollIntoView?: (o: { block: string }) => void } | null)?.scrollIntoView?.({ block: 'nearest' }), motionMs.land);
    return () => clearTimeout(t);
  }, [first]);
  return ref;
}

/* ---------- choices and fields ---------- */
export type Option<V extends string> = { value: V; label: string; detail?: string; icon?: IconName };
/** One of a few, side by side as pills. */
export function Pills<V extends string>({ label, value, options, onChange, testID }: { label: string; value: V | null; options: readonly Option<V>[]; onChange: (v: V) => void; testID?: string }) {
  const k = useSkin(), quiet = useQuiet();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={css.pills}>
      {options.map((o) => { const on = o.value === value; return (
        <Pressable key={o.value} testID={testID ? `${testID}-${o.value}` : undefined} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)}
          style={({ pressed }) => [css.pill, { backgroundColor: on ? k.accent : quiet, borderRadius: k.id === 'clinical' ? k.button : u(6) }, pressed && css.pressed]}>
          {o.icon ? <Icon name={o.icon} size={size.iconSmall} color={on ? k.onAccent : k.ink} /> : null}
          <T role="smallStrong" tone={on ? 'onAccent' : 'ink'}>{o.label}</T>
        </Pressable>); })}
    </View>
  );
}
/** One of a few, one under the other, each with its consequence. */
export function Choices<V extends string>({ label, value, options, onChange, testID }: { label: string; value: V | null; options: readonly Option<V>[]; onChange: (v: V) => void; testID?: string }) {
  const k = useSkin(), quiet = useQuiet();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={css.choices}>
      {options.map((o) => { const on = o.value === value; return (
        <Pressable key={o.value} testID={testID ? `${testID}-${o.value}` : undefined} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)}
          style={({ pressed }) => [css.choice, { borderRadius: k.radius, backgroundColor: on ? quiet : 'transparent' }, pressed && css.pressed]}>
          <View style={[css.ring, { borderColor: on ? k.accent : k.edge }]}>{on ? <View style={[css.ringDot, { backgroundColor: k.accent }]} /> : null}</View>
          <View style={css.fill}><T role="strong">{o.label}</T>{o.detail ? <T role="small" tone="soft">{o.detail}</T> : null}</View>
        </Pressable>); })}
    </View>
  );
}
/** About how many lines these words need in a full-width box, so a longer or larger text never hides its last line. */
export const linesOf = (words: string, scale: number, across = 25) => words.split('\n').reduce((n, x) => n + Math.max(1, Math.ceil(x.length * scale / across)), 0);
export function Field({ label, value, onChange, placeholder, lines, hideLabel, onSubmit, testID, style }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; lines?: number; hideLabel?: boolean; onSubmit?: () => void; testID?: string; style?: StyleProp<ViewStyle> }) {
  const k = useSkin(), { fontScale } = useTextScale(), [focus, setFocus] = useState(false), spec = k.type.body, tall = lines ? Math.max(lines, linesOf(value, fontScale)) : 0;
  return (
    <View style={style}>
      {hideLabel ? null : <T role="smallStrong" tone="soft" style={css.fieldLabel}>{label}</T>}
      <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={k.edge} multiline={!!lines} onSubmitEditing={onSubmit}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} allowFontScaling={false}
        style={[css.input, { ...spec, fontSize: spec.fontSize * fontScale, lineHeight: spec.lineHeight * fontScale, color: k.ink, backgroundColor: k.raised, borderColor: focus ? k.accent : k.edge, borderRadius: Math.min(k.radius, u(5)), minHeight: tall ? tall * spec.lineHeight * fontScale + u(8) : size.field }, NO_OUTLINE]} />
    </View>
  );
}
const NO_OUTLINE = (Platform.OS === 'web' ? { outlineStyle: 'none' } : null) as TextStyle | null;

/* ---------- people ---------- */
export type Mark = 'you' | 'in' | 'waiting' | 'closed' | 'free';
export const markOf = (p: Person): Mark => (p.status === 'waiting' || p.status === 'held' ? 'waiting' : p.status === 'joined' || p.status === 'ending' ? 'in' : 'closed');
/** Initials, never a face: solid for someone in, a ring for someone asked, a broken ring for a free place. */
export function Avatar({ name, mark, d = u(12), selected }: { name?: string; mark: Mark; d?: number; selected?: boolean }) {
  const k = useSkin(), quiet = useQuiet(), solid = mark === 'you' || mark === 'in', glyph = d * 0.4;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[css.centre, selected && { borderRadius: d, padding: u(0.75), borderWidth: size.bold, borderColor: k.accent, margin: -u(1.25) }]}>
      <View style={[css.centre, { width: d, height: d, borderRadius: d, backgroundColor: mark === 'you' ? k.accent : mark === 'in' ? quiet : 'transparent', borderWidth: solid ? 0 : size.line, borderColor: mark === 'waiting' ? k.accent : k.edge, borderStyle: mark === 'free' || mark === 'closed' ? 'dashed' : 'solid' }]}>
        {name ? <Text allowFontScaling={false} style={{ ...k.type.button, fontSize: glyph, lineHeight: glyph * 1.3, color: mark === 'you' ? k.onAccent : mark === 'closed' ? k.soft : k.ink }}>{name.slice(0, 1)}</Text> : <Icon name="plus" size={Math.round(glyph)} color={k.accent} />}
      </View>
    </View>
  );
}

/* ---------- small parts ---------- */
export const Line = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[{ height: size.hair, backgroundColor: useSkin().line }, style]} />;
export function Points({ items, icon = 'check' }: { items: readonly string[]; icon?: IconName }) {
  const k = useSkin();
  return <View style={css.points}>{items.map((x) => <View key={x} style={css.point}><View style={css.pointIcon}><Icon name={icon} size={size.iconSmall} color={k.accent} /></View><T style={css.fill}>{x}</T></View>)}</View>;
}
/** The promise about privacy, always in full words. */
export function Private({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  const k = useSkin();
  return <View testID="mfm-private" style={[css.private, { backgroundColor: k.wash, borderRadius: k.radius }, style]}><View style={css.pointIcon}><Icon name="lock" size={size.iconSmall} color={k.accent} /></View><T role="small" style={css.fill}>{text}</T></View>;
}
/** What just changed, beside where it changed, with its way back. */
export function Changed({ at, text, style }: { at: string; /** Other words for the same change. */ text?: string; style?: StyleProp<ViewStyle> }) {
  const { s, act } = useFamily(), k = useSkin(), quiet = useQuiet();
  if (s.undo?.at !== at) return null;
  return (
    <Enter key={s.undo.text} style={style}>
      <View accessibilityLiveRegion="polite" style={[css.changed, { backgroundColor: quiet, borderRadius: k.radius }]}>
        <T role="small" style={css.fill}>{text ?? s.undo.text}</T>
        <Link testID="mfm-undo" label="Undo" icon="undo-2" onPress={() => act({ type: 'undo' })} />
      </View>
    </Enter>
  );
}
/** Part of the sample, not the app: whose phone this is, and the way to the other one. */
export function OtherPhone({ name, onBack, label }: { name: string; onBack: () => void; label?: string }) {
  const k = useSkin();
  return (
    <View style={[css.other, { backgroundColor: k.tint }]}>
      <T role="smallStrong" style={css.fill}>{`${name}’s phone`}</T>
      <Pressable testID="mfm-back-to-yours" accessibilityRole="button" onPress={onBack} style={({ pressed }) => [css.otherLink, pressed && css.pressed]}><T role="smallStrong" tone="accent">{label ?? `Back to ${YOU}’s`}</T><Icon name="arrow-right" size={size.iconSmall} color={k.accent} /></Pressable>
    </View>
  );
}
/** Also part of the sample: seeing the other side, or letting time pass. */
export function Sample({ children }: { children: ReactNode }) {
  const k = useSkin();
  return <View style={[css.sample, { borderColor: k.edge }]}><T role="small" tone="soft">In this sample</T><View style={css.sampleRow}>{children}</View></View>;
}
export function SampleLink({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return <Link testID={testID} label={label} icon="arrow-right" onPress={onPress} style={css.start} />;
}

/* ---------- the phone ---------- */
/** One screen: a bar that stays, what scrolls, an optional foot, and the app's tab bar where the app shows it. */
export function Page({ id, back, onBack, right, tab, onTab, foot, top, children, flush }: {
  id: string; back?: string; onBack?: () => void; right?: ReactNode; tab?: ScreenId; onTab?: () => void; foot?: ReactNode; /** A strip above the bar. */ top?: ReactNode; children: ReactNode; flush?: boolean;
}) {
  const k = useSkin(), { height } = useWindowDimensions(), short = height < size.shortPhone, scroll = useRef<ScrollView | null>(null), [away, setAway] = useState<string | null>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); setAway(null); }, [id]);
  return (
    <View testID={`mfm-${id}`} style={[css.fill, { backgroundColor: k.paper, paddingTop: short ? size.topShort : size.top }]}>
      {top}
      {back || right ? (
        <View style={[css.nav, { paddingHorizontal: k.gutter - u(2) }]}>
          {back ? <Pressable testID="mfm-back" accessibilityRole="button" accessibilityLabel={`Back to ${back}`} onPress={onBack ?? (() => setAway(back))} style={({ pressed }) => [css.back, pressed && css.pressed]}><Icon name="chevron-left" size={size.icon} color={k.accent} /><T role="body" tone="accent">{back}</T></Pressable> : <View />}
          {right}
        </View>
      ) : null}
      {away ? <View testID="mfm-away" accessibilityLiveRegion="polite" style={[css.changed, { backgroundColor: k.tint, paddingLeft: k.gutter, paddingRight: k.gutter }]}><T role="small" style={css.fill}>{`${away} is another screen, not part of this sample.`}</T><Link label="OK" onPress={() => setAway(null)} /></View> : null}
      <ScrollView ref={scroll} style={css.fill} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: flush ? 0 : k.gutter, paddingTop: u(2), paddingBottom: u(8) }}>
        <Enter key={id}>{children}</Enter>
      </ScrollView>
      {foot ? <View style={[css.foot, { backgroundColor: k.paper, borderColor: k.line, paddingHorizontal: k.gutter }]}>{foot}</View> : null}
      {tab ? <Tabs at={tab} onSelect={onTab} onAway={setAway} /> : null}
      <View style={{ height: short ? size.bottomShort : size.bottom }} />
    </View>
  );
}
/** The app's five tabs. Only the tab this feature sits under opens; the others say that they are other screens. */
function Tabs({ at, onSelect, onAway }: { at: ScreenId; onSelect?: () => void; onAway: (label: string) => void }) {
  const k = useSkin();
  return (
    <View accessibilityRole="tablist" style={[css.tabs, { borderColor: k.line }]}>
      {TABS.map((x) => { const on = x.id === at; return (
        <Pressable key={x.id} accessibilityRole="tab" accessibilityLabel={x.label} accessibilityState={{ selected: on }} onPress={on ? onSelect : () => onAway(x.label)} style={css.tab}>
          <View style={[css.tabPill, on && { backgroundColor: k.tint }]}><Icon name={x.icon} size={size.icon} color={on ? k.accent : k.ink} /></View>
          <T role="tab" tone={on ? 'accent' : 'ink'}>{x.label}</T>
        </Pressable>); })}
    </View>
  );
}
export function Phone({ children }: { children: ReactNode }) {
  const k = useSkin();
  return <View style={[css.fill, css.centre, { backgroundColor: k.wash }]}><View testID="mfm-phone" style={[css.phone, { backgroundColor: k.paper }]}>{children}<SimulatedChrome /></View></View>;
}
/** Something short over the screen. It closes by its button, a tap outside or Escape. */
export function Sheet({ title, onClose, children, testID }: { title: string; onClose: () => void; children: ReactNode; testID?: string }) {
  const k = useSkin(), calm = useContext(CalmContext), v = useSharedValue(0);
  useEffect(() => { v.value = withTiming(1, { duration: calm ? motionMs.calm : motionMs.sheet, easing: Easing.out(Easing.cubic) }); }, [calm, v]);
  const close = useCallback(() => onClose(), [onClose]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, [close]);
  const scrim = useAnimatedStyle(() => ({ opacity: v.value })), panel = useAnimatedStyle(() => ({ opacity: calm ? v.value : 1, transform: calm ? [] : [{ translateY: 420 * (1 - v.value) }] }));
  return (
    <View testID={testID} style={css.layer} accessibilityViewIsModal onAccessibilityEscape={close}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: size.scrim }, scrim]}><Pressable accessible={false} onPress={close} style={css.fill} /></Reanimated.View>
      <Reanimated.View style={[css.sheet, { backgroundColor: k.paper, borderTopLeftRadius: u(8), borderTopRightRadius: u(8) }, panel]}>
        <View style={[css.sheetHead, { paddingHorizontal: k.gutter }]}><T role="head" style={css.fill}>{title}</T><RoundBtn testID="mfm-sheet-close" icon="x" label="Close" onPress={close} /></View>
        <ScrollView style={css.sheetBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: k.gutter, paddingBottom: u(10) }}>{children}</ScrollView>
      </Reanimated.View>
    </View>
  );
}

/* ---------- the two moments Apple owns ---------- */
/** Apple's own confirmation, sketched in plain words. Cancelling changes nothing, and the version says so. */
export function AppleBuy({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  return (
    <Sheet title="Apple asks you to confirm" onClose={onCancel} testID="mfm-apple">
      <View style={css.stack}>
        <Sum rows={[['Family plan, one year', money(PRICE.family)], ['Back for your single membership', `−${money(CREDIT)}`]]} total={['About, for this first year', money(PRICE.family - CREDIT)]} />
        <T role="small" tone="soft">{`Example prices. Apple charges the family plan today and refunds the unused part of your single membership separately. Renews ${day(RENEWS)} until you stop it.`}</T>
        <Btn testID="mfm-apple-ok" label="Confirm" onPress={onDone} />
        <Link testID="mfm-apple-no" label="Not now" onPress={onCancel} style={css.self} />
      </View>
    </Sheet>
  );
}
export function Sum({ rows, total }: { rows: readonly (readonly [string, string])[]; total?: readonly [string, string] }) {
  const roomy = useRoomy();
  const row = ([a, b]: readonly [string, string], strong?: boolean) => <View key={a} style={[css.sumRow, roomy && css.sumRoomy]}><T role={strong ? 'strong' : 'body'} style={roomy ? null : css.fill}>{a}</T><T role="strong">{b}</T></View>;
  return <View style={css.sum}>{rows.map((r) => row(r))}{total ? <><Line />{row(total, true)}</> : null}</View>;
}
/** The person whose phone shows, or null once they are gone from the plan. */
export function useGuest(id: string) { const { s } = useFamily(); return find(s, id) ?? null; }

export const css = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, keep: { flexShrink: 0 }, brief: { minWidth: size.target, justifyContent: 'flex-end' }, centre: { alignItems: 'center', justifyContent: 'center' }, start: { alignSelf: 'flex-start' }, self: { alignSelf: 'center' }, row: { flexDirection: 'row', alignItems: 'center', gap: u(3) }, wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: u(4) }, between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: u(3) },
  stack: { gap: u(4) }, tight: { gap: u(2) }, close: { gap: u(1) }, loose: { gap: u(6) },
  pressed: { opacity: size.pressed }, face: { minHeight: u(13.5), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: u(2), paddingHorizontal: u(5), paddingVertical: u(3) },
  link: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: u(1.5) }, round: { width: size.target, height: size.target, borderRadius: size.target, alignItems: 'center', justifyContent: 'center' },
  foldBody: { paddingBottom: u(3), gap: u(3) },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: u(2) }, pill: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: u(1.5), paddingHorizontal: u(4), paddingVertical: u(2) },
  choices: { gap: u(1) }, choice: { minHeight: u(14), flexDirection: 'row', alignItems: 'center', gap: u(3), paddingHorizontal: u(3), paddingVertical: u(2.5), marginHorizontal: -u(3) },
  ring: { width: u(6), height: u(6), borderRadius: u(3), borderWidth: size.bold, alignItems: 'center', justifyContent: 'center' }, ringDot: { width: u(3), height: u(3), borderRadius: u(2) },
  fieldLabel: { marginBottom: u(1.5) }, input: { borderWidth: size.line, paddingHorizontal: u(4), paddingVertical: u(3.5) },
  points: { gap: u(2.5) }, point: { flexDirection: 'row', gap: u(2.5) }, pointIcon: { paddingTop: u(0.75) },
  private: { flexDirection: 'row', gap: u(2.5), padding: u(4) }, changed: { flexDirection: 'row', alignItems: 'center', gap: u(2), paddingLeft: u(4), paddingRight: u(3), paddingVertical: u(1) },
  other: { flexDirection: 'row', alignItems: 'center', gap: u(2), paddingHorizontal: u(5), minHeight: u(11), marginTop: u(1) }, otherLink: { minHeight: u(11), flexDirection: 'row', alignItems: 'center', gap: u(1) },
  sample: { borderTopWidth: size.line, borderStyle: 'dashed', marginTop: u(7), paddingTop: u(3) }, sampleRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: u(5) },
  nav: { minHeight: size.nav, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, back: { minHeight: size.nav, flexDirection: 'row', alignItems: 'center', gap: u(1), paddingRight: u(3) },
  foot: { borderTopWidth: size.hair, paddingTop: u(3), paddingBottom: u(1.5), gap: u(1) },
  tabs: { flexDirection: 'row', borderTopWidth: size.hair, paddingTop: u(1.5), paddingHorizontal: u(1) }, tab: { flex: 1, minHeight: size.tab, alignItems: 'center', gap: u(0.75) }, tabPill: { width: u(13), height: u(8), borderRadius: u(4), alignItems: 'center', justifyContent: 'center' },
  phone: { flex: 1, width: '100%', maxWidth: size.phoneWidth, maxHeight: size.phoneHeight, overflow: 'hidden' },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' }, sheet: { maxHeight: share.sheet }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: u(3), paddingTop: u(5), paddingBottom: u(2) }, sheetBody: { flexGrow: 0 },
  sum: { gap: u(2.5) }, sumRow: { flexDirection: 'row', alignItems: 'baseline', gap: u(3) }, sumRoomy: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
});

/** A setting that is on or off, with the whole row as its target. */
export function Toggle({ label, detail, on, onChange, testID }: { label: string; detail?: string; on: boolean; onChange: (v: boolean) => void; testID?: string }) {
  const k = useSkin();
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => onChange(!on)} style={({ pressed }) => [css.row, { minHeight: u(14), paddingVertical: u(1.5) }, pressed && css.pressed]}>
      <View style={css.fill}><T role="strong">{label}</T>{detail ? <T role="small" tone="soft">{detail}</T> : null}</View>
      <View style={{ width: u(12.5), height: u(7.5), borderRadius: u(4), padding: u(0.75), backgroundColor: on ? k.accent : k.edge, alignItems: on ? 'flex-end' : 'flex-start' }}><View style={{ width: u(6), height: u(6), borderRadius: u(3), backgroundColor: k.raised }} /></View>
    </Pressable>
  );
}
