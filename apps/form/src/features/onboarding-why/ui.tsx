// ON19 controls: lettering, buttons, choices, the small "?" and the sheet that explanations and sources open in.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { factOf, type FactId } from './facts';
import { DISPLAY_CAP, LOOK_SCALE, motion as M, palettes, size as Z, space as S, STACK_FROM, type, type LookId, type Palette, type TypeRole } from './tokens';

export type SheetContent = { title: string; body: ReactNode; /** A fixed row of buttons under the words. */ foot?: ReactNode; testID?: string };
type Ui = {
  look: LookId; setLook: (look: LookId) => void; c: Palette; scale: number; /** Large text: the two plans stand under each other. */ stacked: boolean;
  calm: boolean; openSheet: (sheet: SheetContent) => void; closeSheet: () => void;
};
const UiContext = createContext<Ui | null>(null);
export function useUi(): Ui {
  const ui = useContext(UiContext);
  if (!ui) throw new Error('useUi needs UiProvider');
  return ui;
}
export const EASE = Easing.bezier(0.22, 0.8, 0.2, 1);

/** On which plan's side a component stands. Text and controls take their colors from it. */
const SideContext = createContext<'paper' | 'field'>('paper');
export const OnField = ({ children }: { children: ReactNode }) => <SideContext.Provider value="field">{children}</SideContext.Provider>;
export const OnPaper = ({ children }: { children: ReactNode }) => <SideContext.Provider value="paper">{children}</SideContext.Provider>;
/** What a radio or a checkbox needs to say it is on, and to answer the space bar, on the web too. */
export function checkable(on: boolean, press: () => void): object {
  const web = { onKeyDown: (e: { key?: string; preventDefault?: () => void }) => { if (e.key === ' ') { e.preventDefault?.(); press(); } } };
  return { accessibilityState: { checked: on }, 'aria-checked': on, ...(Platform.OS === 'web' ? web : null) };
}
/** A ring that shows on paper and on green: ink inside, cream outside. */
const RING = '[data-testid="why-root"] :focus-visible{outline:3px solid #193d38;outline-offset:2px;box-shadow:0 0 0 8px #fff3d6}[data-testid="why-root"] [tabindex="-1"]:focus{outline:none;box-shadow:none}';
function useRing(): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const el = document.createElement('style'); el.textContent = RING; document.head.appendChild(el);
    return () => el.remove();
  }, []);
}
export const useField = (): boolean => useContext(SideContext) === 'field';

export function UiProvider({ children, look: first = 'standard' }: { children: ReactNode; look?: LookId }) {
  const [look, setLook] = useState<LookId>(first);
  const [sheet, setSheet] = useState<SheetContent | null>(null);
  const preview = usePreviewTextScale() ?? 1, calm = useReduceMotion();
  const scale = LOOK_SCALE[look] * preview;
  const value = useMemo<Ui>(() => ({ look, setLook, c: palettes[look], scale, stacked: scale >= STACK_FROM, calm, openSheet: setSheet, closeSheet: () => setSheet(null) }), [look, scale, calm]);
  useRing();
  return (
    <UiContext.Provider value={value}>
      <View testID="why-root" style={[s.fill, { backgroundColor: value.c.paper }]}>
        {children}
        {sheet ? <Sheet key={sheet.title} sheet={sheet} /> : null}
      </View>
    </UiContext.Provider>
  );
}

/* ---------------- lettering ---------------- */

export type Tone = 'ink' | 'soft' | 'light' | 'green';
export function T({ role = 'body', tone = 'ink', color, style, ...props }: Omit<TextProps, 'role'> & { role?: TypeRole; tone?: Tone; color?: string; style?: StyleProp<TextStyle> }) {
  const { c, scale } = useUi(), field = useField(), t = type[role];
  const k = role === 'display' || role === 'title' || role === 'heading' || role === 'figure' ? Math.min(scale, DISPLAY_CAP) : scale;
  const ink = color ?? (field ? { ink: c.onField, soft: c.onFieldSoft, light: c.light, green: c.light }[tone] : { ink: c.ink, soft: c.soft, light: c.ink, green: c.green }[tone]);
  return <Text {...props} style={[{ fontFamily: t.fontFamily, letterSpacing: t.letterSpacing, fontSize: t.fontSize * k, lineHeight: t.lineHeight * k, color: ink }, style]} />;
}
export const Title = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <T role="title" accessibilityRole="header" style={style}>{children}</T>;

/* ---------------- buttons ---------------- */

export function Button({ label, say, on, onPress, kind = 'main', icon, disabled, waits, testID, style }: {
  label: string; /** Looks like it can’t go on yet, but a tap shows what is missing. */ waits?: boolean; /** What a reader says, when the label is only a mark. */ say?: string; /** For a button that stays pressed. */ on?: boolean; onPress: () => void; /** `main` is the cream button on green or the green one on paper; `plain` is words only. */ kind?: 'main' | 'second' | 'plain'; icon?: IconName; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const { c } = useUi(), field = useField();
  const back = kind === 'main' ? (field ? c.light : c.green) : kind === 'second' ? (field ? c.fieldRaised : c.quiet) : 'transparent';
  const ink = kind === 'main' ? (field ? c.onLight : c.onGreen) : field ? c.onField : c.ink;
  const quiet = disabled || waits;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={say ?? label} accessibilityState={{ disabled: !!disabled, ...(on === undefined ? null : { selected: on }) }} {...(on === undefined ? null : { 'aria-pressed': on } as object)} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [kind === 'plain' ? s.plain : s.button, { backgroundColor: back, opacity: pressed ? 0.82 : 1 }, quiet && { backgroundColor: field ? c.fieldRaised : c.quiet }, style]}>
      <T role="strong" color={quiet ? (field ? c.onFieldSoft : c.soft) : ink} style={[s.center, kind === 'plain' && s.underline]}>{label}</T>
      {icon ? <Icon name={icon} size="inline" color={quiet ? (field ? c.onFieldSoft : c.soft) : ink} /> : null}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, testID, disabled }: { icon: IconName; label: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  const { c } = useUi(), field = useField();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.iconButton, pressed && { backgroundColor: field ? c.fieldRaised : c.quiet }, disabled && s.faded]}>
      <Icon name={icon} size="standard" color={field ? c.onField : c.ink} />
    </Pressable>
  );
}

/** A small filled question mark that opens a short explanation. The target is 48 points, the mark is 24. */
export function Info({ title, children, label, testID }: { title: string; children: ReactNode; label?: string; testID?: string }) {
  const { c, openSheet } = useUi(), field = useField();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label ?? `More about: ${title}`} onPress={() => openSheet({ title, body: children })} style={({ pressed }) => [s.infoTarget, pressed && s.faded]}>
      <View style={[s.info, { backgroundColor: field ? c.onField : c.ink }]}><Text allowFontScaling={false} style={[s.infoMark, { color: field ? c.field : c.paper }]}>?</Text></View>
    </Pressable>
  );
}

/* ---------------- choices ---------------- */

/** Choices that sit beside each other and wrap. One of many, or several, by `multi`. */
export function Choices<Id extends string>({ options, selected, onPick, multi, testID, label, fill }: {
  options: readonly { id: Id; label: string; detail?: string }[]; selected: readonly Id[]; onPick: (id: Id) => void; multi?: boolean; testID: string; label: string; /** Equal widths in one row. */ fill?: boolean;
}) {
  const { c, scale } = useUi(), field = useField(), wide = scale >= STACK_FROM;
  return (
    <View accessibilityRole={multi ? undefined : 'radiogroup'} accessibilityLabel={label} style={[s.choices, fill && !wide && s.noWrap]}>
      {options.map((o) => {
        const on = selected.includes(o.id);
        const back = on ? (field ? c.light : c.green) : field ? c.fieldRaised : c.quiet, ink = on ? (field ? c.onLight : c.onGreen) : field ? c.onField : c.ink;
        return (
          <Pressable key={o.id} testID={`${testID}-${o.id}`} accessibilityRole={multi ? 'checkbox' : 'radio'} {...checkable(on, () => onPick(o.id))} accessibilityLabel={o.detail ? `${o.label}. ${o.detail}` : o.label} onPress={() => onPick(o.id)}
            style={({ pressed }) => [s.choice, fill && (wide ? s.choiceWide : s.choiceFill), { backgroundColor: pressed && !on ? (field ? c.field : c.pressed) : back }]}>
            <T role="strong" color={ink} style={fill && s.center}>{o.label}</T>
            {o.detail ? <T role="small" color={on ? ink : field ? c.onFieldSoft : c.soft} style={fill && s.center}>{o.detail}</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** What just changed, with the way back beside it. */
export function Changed({ text, onUndo }: { text: string | null; onUndo: () => void }) {
  if (!text) return null;
  return (
    <View style={s.changed} accessibilityLiveRegion="polite">
      <T role="small" tone="soft" style={s.shrink}>{text}</T>
      <Pressable testID="why-undo" accessibilityRole="button" accessibilityLabel={`Undo: ${text}`} onPress={onUndo} hitSlop={S.m} style={({ pressed }) => [s.undo, pressed && s.faded]}><T role="smallStrong" tone="green" style={s.underline}>Undo</T></Pressable>
    </View>
  );
}

/* ---------------- sources ---------------- */

export function FactBody({ id }: { id: FactId }) {
  const f = factOf(id), { c } = useUi();
  return (
    <View style={s.stack}>
      <T>{f.say}</T>
      <View style={s.tight}><T role="smallStrong">What kind of study</T><T>{f.kind}</T></View>
      <View style={s.tight}><T role="smallStrong">What it can’t tell you</T><T>{f.limit}</T></View>
      <View style={s.tight}>
        <T role="smallStrong">Read it yourself</T>
        {[{ source: f.source, url: f.url }, ...(f.more ?? [])].map((x) => (
          <Pressable key={x.url} accessibilityRole="link" accessibilityLabel={`${x.source} Opens the source.`} onPress={() => { void Linking.openURL(x.url); }} style={({ pressed }) => [s.link, { backgroundColor: pressed ? c.pressed : c.quiet }]}>
            <T style={s.shrink}>{x.source}</T><Icon name="arrow-right" size="inline" color={c.green} />
          </Pressable>
        ))}
      </View>
      <T role="small" tone="soft">Not a result of Form, and not an endorsement of it.</T>
    </View>
  );
}
export function useSource(): (id: FactId) => void {
  const { openSheet } = useUi();
  return (id) => openSheet({ title: 'Where this comes from', body: <FactBody id={id} />, testID: 'why-source' });
}
/** A finding in one or two lines, naming the kind of study. Tap for the whole source and its limit. */
export function Source({ id, short, testID }: { id: FactId; /** A shorter way to say it. It may leave things out but never add. */ short?: string; testID?: string }) {
  const f = factOf(id), open = useSource();
  return (
    <Pressable testID={testID ?? `why-fact-${id}`} accessibilityRole="button" accessibilityLabel={`${short ?? f.say} ${f.kind}. Open the source.`} onPress={() => open(id)} style={({ pressed }) => [s.source, pressed && s.faded]}>
      <T role="small">{short ?? f.say}</T>
      <T role="smallStrong" tone="green" style={s.underline}>{f.kind}</T>
    </Pressable>
  );
}

/* ---------------- sheet ---------------- */

function Sheet({ sheet }: { sheet: SheetContent }) {
  const { c, calm, closeSheet } = useUi(), insets = useSafeAreaInsets(), box = useRef<View | null>(null), y = useSharedValue(calm ? 1 : 0);
  useEffect(() => { y.value = withTiming(1, { duration: calm ? M.reduced : M.swap, easing: EASE }); }, [y, calm]);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const back = document.activeElement as HTMLElement | null; const own = box.current as unknown as HTMLElement | null; own?.focus?.({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSheet();
      if (e.key !== 'Tab' || !own) return;
      // Tab stays inside the sheet while it is open.
      const stops = Array.from(own.querySelectorAll<HTMLElement>('a[href],button,input,textarea,[tabindex="0"]')), first = stops[0], last = stops[stops.length - 1], now = document.activeElement;
      if (!first || !last) return;
      if (e.shiftKey ? now === first || now === own : now === last || !own.contains(now)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); back?.focus?.({ preventScroll: true }); };
  }, [closeSheet]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - y.value) * 60 }] })), dim = useAnimatedStyle(() => ({ opacity: y.value }));
  return (
    <OnPaper>
      <View style={StyleSheet.absoluteFill} accessibilityViewIsModal {...({ role: 'dialog', 'aria-modal': true, 'aria-label': sheet.title } as object)} testID={sheet.testID ?? 'why-sheet'}>
        <Reanimated.View style={[StyleSheet.absoluteFill, dim]}><Pressable accessibilityLabel="Close" onPress={closeSheet} style={[s.fill, { backgroundColor: c.scrim }]} /></Reanimated.View>
        <Reanimated.View ref={box as never} tabIndex={-1} style={[s.sheet, { backgroundColor: c.paper, paddingBottom: insets.bottom + S.l }, move, NO_RING]}>
          <View style={s.sheetHead}><T role="heading" accessibilityRole="header" style={s.shrink}>{sheet.title}</T><IconButton icon="x" label="Close" onPress={closeSheet} testID="why-sheet-close" /></View>
          <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody}>{typeof sheet.body === 'string' ? <T>{sheet.body}</T> : sheet.body}</ScrollView>
          {sheet.foot ? <View style={s.sheetFoot}>{sheet.foot}</View> : null}
        </Reanimated.View>
      </View>
    </OnPaper>
  );
}

/** The sheet takes focus so a reader lands in it. It isn't a control, so it shows no ring. */
const NO_RING = { outlineStyle: 'none' } as unknown as ViewStyle;
const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flex: 1 }, center: { textAlign: 'center' }, underline: { textDecorationLine: 'underline', textDecorationThickness: 1 } as TextStyle, faded: { opacity: Z.faded }, noWrap: { flexWrap: 'nowrap' },
  button: { minHeight: Z.button, borderRadius: Z.button / 2, paddingHorizontal: S.xl, paddingVertical: S.m, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.s },
  plain: { minHeight: Z.target, minWidth: Z.target, paddingHorizontal: S.m, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.s },
  iconButton: { width: Z.target, height: Z.target, borderRadius: Z.target / 2, alignItems: 'center', justifyContent: 'center' },
  /** The mark is 24, the target 48. The margins give the space back. */ infoTarget: { width: Z.target, height: Z.target, margin: (Z.mark - Z.target) / 2, alignItems: 'center', justifyContent: 'center' },
  info: { width: Z.mark, height: Z.mark, borderRadius: Z.mark / 2, alignItems: 'center', justifyContent: 'center' }, infoMark: { fontFamily: type.strong.fontFamily, fontSize: type.smallStrong.fontSize, lineHeight: type.smallStrong.lineHeight },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s }, choice: { minHeight: Z.target, maxWidth: '100%', borderRadius: Z.radius, paddingHorizontal: S.l, paddingVertical: S.s + S.hair, justifyContent: 'center' }, choiceFill: { flex: 1, paddingHorizontal: S.xs, alignItems: 'center' }, choiceWide: { flexGrow: 1, alignItems: 'center' },
  changed: { flexDirection: 'row', alignItems: 'center', gap: S.m }, undo: { minHeight: Z.target, minWidth: Z.target, alignItems: 'flex-end', justifyContent: 'center' },
  stack: { gap: S.l }, tight: { gap: S.xs }, link: { minHeight: Z.target, borderRadius: Z.radius, padding: S.m, flexDirection: 'row', alignItems: 'center', gap: S.m, marginTop: S.xs },
  source: { gap: S.hair, paddingVertical: S.xs },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: Z.sheetMost, borderTopLeftRadius: Z.sheetTop, borderTopRightRadius: Z.sheetTop, paddingTop: S.m },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: Z.gutter, paddingRight: S.s }, sheetScroll: { flexGrow: 0 }, sheetBody: { paddingHorizontal: Z.gutter, paddingTop: S.s, paddingBottom: S.l, gap: S.l }, sheetFoot: { paddingHorizontal: Z.gutter, paddingTop: S.s, gap: S.xs },
});
