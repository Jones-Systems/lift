// Shared pieces of this onboarding: lettering, light, choices, the thread that ties an answer to its reply, sheets, sources.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated, Easing, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon, iconSize, type IconName, type IconSize } from '../shared/icons';
import { FACTS, type Fact, type FactId } from './facts';
import { GROUNDS, LIGHT_PATH, MOTION, PAPER, R, role, S, SCRIM, TYPE_SETS, type Ground, type Role, type TypeSetId } from './tokens';
import { STEP_IDS, type StepId } from './model';

export type Skin = Readonly<{ g: Ground; scale: number; typeSet: TypeSetId; calm: boolean; easy: boolean; narrow: boolean; low: boolean; large: boolean }>;
const SkinContext = createContext<Skin>({ g: PAPER, scale: 1, typeSet: 'formal', calm: true, easy: false, narrow: false, low: false, large: false });
export const SkinProvider = SkinContext.Provider;
export const useSkin = (): Skin => useContext(SkinContext);
/** Sheets are always paper, whatever the page behind them. */
export function OnPaper({ children }: { children: ReactNode }) { const skin = useSkin(); return <SkinContext.Provider value={{ ...skin, g: skin.easy ? { ...PAPER, soft: '#24433e', line: 'rgba(12,37,33,0.7)' } : { ...PAPER, rest: '#f1f3ec' } }}>{children}</SkinContext.Provider>; }

type TxtProps = { as?: Role; tone?: 'ink' | 'soft' | 'accent' | 'action' | 'onChosen' | 'onChosenSoft' | 'onAction'; color?: string; header?: boolean; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; testID?: string; numberOfLines?: number; live?: boolean };
export function Txt({ as = 'body', tone = 'ink', color, header, center, style, children, testID, numberOfLines, live }: TxtProps) {
  const { g, scale, typeSet } = useSkin(), r = role[as], set = TYPE_SETS[typeSet], k = Math.min(scale, r.cap), big = as === 'display' || as === 'title';
  return (
    <Text testID={testID} numberOfLines={numberOfLines} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} maxFontSizeMultiplier={r.cap}
      style={[{ fontFamily: set[r.font], fontSize: r.size * k, lineHeight: r.line * k, letterSpacing: big ? r.size * k * set.tighten : 0, color: color ?? g[tone], textAlign: center ? 'center' : undefined }, style]}>
      {children}
    </Text>
  );
}

/* ---------------- light ---------------- */

/** The full-screen tone. Tones cross-fade and the light moves on; there is no picture in it. */
export function LightField({ step, shift = 0 }: { step: StepId; shift?: number }) {
  const { g, calm, easy } = useSkin(), { width, height } = useWindowDimensions(), index = STEP_IDS.indexOf(step);
  const [layers, setLayers] = useState<{ from: Ground; to: Ground }>({ from: g, to: g });
  const shown = useRef(g), fade = useRef(new Animated.Value(1)).current, at = useRef(new Animated.ValueXY({ x: LIGHT_PATH[index][0] * width, y: LIGHT_PATH[index][1] * height })).current;
  useLayoutEffect(() => {
    // Words change colour at once, so a page that goes from light to deep has to change its tone almost as fast to stay readable.
    const flip = shown.current.deep !== g.deep; shown.current = g;
    setLayers((now) => (now.to === g ? now : { from: now.to, to: g })); fade.setValue(calm ? 1 : flip ? 0.5 : 0);
    if (!calm) Animated.timing(fade, { toValue: 1, duration: flip ? MOTION.flip : MOTION.light, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [g, calm, fade]);
  useEffect(() => {
    const [x, y] = LIGHT_PATH[index], to = { x: Math.min(1, x + shift * 0.4) * width, y: Math.max(0, y - shift * 0.05) * height };
    if (calm) at.setValue(to); else Animated.timing(at, { toValue: to, duration: MOTION.light, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [index, shift, width, height, calm, at]);
  const size = Math.max(width, height) * 1.7;
  const glow = (color: string, id: string) => (
    <Svg width={size} height={size}><Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={color} stopOpacity="0.95" /><Stop offset="0.45" stopColor={color} stopOpacity="0.5" /><Stop offset="1" stopColor={color} stopOpacity="0" /></RadialGradient></Defs><Rect width={size} height={size} fill={`url(#${id})`} /></Svg>
  );
  const layer = (ground: Ground, id: string) => (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: ground.base }]}>
      {easy ? null : <Animated.View style={[s.glow, { marginLeft: -size / 2, marginTop: -size / 2, transform: at.getTranslateTransform() }]}>{glow(ground.glow, id)}</Animated.View>}
    </View>
  );
  return (
    <View style={[StyleSheet.absoluteFill, s.clip]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {layer(layers.from, 'ow-light-a')}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: layers.to === g ? fade : 0 }]}>{layer(layers.to, 'ow-light-b')}</Animated.View>
    </View>
  );
}

/** A line that grows to a share of its width. */
export function Fill({ share, color, style }: { share: number; color: string; style?: StyleProp<ViewStyle> }) {
  const { calm } = useSkin(), t = useRef(new Animated.Value(share)).current;
  useEffect(() => { if (calm) t.setValue(share); else Animated.timing(t, { toValue: share, duration: MOTION.thread, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [share, calm, t]);
  return <Animated.View style={[style, { backgroundColor: color, width: t.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />;
}

/* ---------------- movement ---------------- */

/** Content is readable from the first frame and settles from the side the person is travelling toward. */
export function Settle({ order = 0, from = 1, children, style }: { order?: number; from?: 1 | -1; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useSkin(), t = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) t.setValue(1); else Animated.timing(t, { toValue: 1, duration: MOTION.enter, delay: order * MOTION.step, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [calm, order, t]);
  return <Animated.View style={[style, { opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1] }), transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [MOTION.travel * from, 0] }) }] }]}>{children}</Animated.View>;
}

/** The thread: a fine line that grows from an answer down to what follows from it. */
export function Thread({ children, id, testID }: { children: ReactNode; id: string; testID?: string }) {
  const { g, calm } = useSkin(), t = useRef(new Animated.Value(calm ? 1 : 0)).current;
  // Before the new words are drawn, so a reply never flashes in full and then fades in again.
  useLayoutEffect(() => { if (calm) { t.setValue(1); return; } t.setValue(0); Animated.timing(t, { toValue: 1, duration: MOTION.thread, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [id, calm, t]);
  return (
    <View style={s.thread} testID={testID} accessibilityLiveRegion="polite">
      <View style={s.threadRail}><Animated.View style={[s.threadLine, { backgroundColor: g.accent, height: t.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
      <Animated.View style={[s.grow, { opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }]}>{children}</Animated.View>
    </View>
  );
}

/* ---------------- controls ---------------- */

type TapProps = Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: ReactNode };
/** An icon that grows with the text beside it. */
export function Glyph({ size = 'inline', ...rest }: { name: IconName; size?: IconSize; color?: string }) {
  const { scale } = useSkin();
  return <Icon size={iconSize[size] * Math.min(1.6, scale)} {...rest} />;
}
export function Tap({ style, children, ...rest }: TapProps) {
  return <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [style, pressed && s.pressed]}>{children}</Pressable>;
}

export function Button({ label, onPress, quiet, testID, icon, hint }: { label: string; onPress: () => void; quiet?: boolean; testID?: string; icon?: IconName; hint?: string }) {
  const { g } = useSkin();
  return (
    <Tap onPress={onPress} testID={testID} accessibilityHint={hint} style={[s.button, quiet ? { backgroundColor: g.rest } : { backgroundColor: g.action }]}>
      <Txt as="button" color={quiet ? g.ink : g.onAction} center>{label}</Txt>
      {icon ? <Glyph name={icon} size="inline" color={quiet ? g.ink : g.onAction} /> : null}
    </Tap>
  );
}
export function TextButton({ label, onPress, testID, icon, a11y, center, tone = 'accent' }: { center?: boolean; label: string; onPress: () => void; testID?: string; icon?: IconName; a11y?: string; tone?: 'accent' | 'ink' }) {
  const { g } = useSkin();
  return <Tap onPress={onPress} testID={testID} accessibilityLabel={a11y ?? label} style={[s.textButton, center && s.centered]}>{icon ? <Glyph name={icon} size="inline" color={g[tone]} /> : null}<Txt as="smallStrong" tone={tone} style={[s.underline, s.shrink]}>{label}</Txt></Tap>;
}

/** A choice. It takes the full width, says its state in shape and colour, and may show what it leads to underneath. */
export function Choice({ title, detail, on, onPress, testID, multi, children, order }: { title: string; detail?: string; on: boolean; onPress: () => void; testID?: string; multi?: boolean; children?: ReactNode; order?: string }) {
  const { g, easy } = useSkin();
  return (
    <Tap onPress={onPress} testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} aria-checked={on}
      style={[s.choice, { backgroundColor: on ? g.chosen : g.rest }, easy && { borderWidth: S.x2, borderColor: on ? g.chosen : g.line }]}>
      <View style={s.grow}>
        <Txt as="strong" color={on ? g.onChosen : g.ink}>{title}</Txt>
        {detail ? <Txt as="small" color={on ? g.onChosenSoft : g.soft}>{detail}</Txt> : null}
        {children}
      </View>
      {on && order ? <Txt as="smallStrong" color={g.onChosenSoft}>{order}</Txt> : null}
      <View style={[s.mark, { borderColor: on ? g.onChosen : g.soft }, on && { backgroundColor: g.onChosen }]}>{on ? <Glyph name="check" size="status" color={g.chosen} /> : null}</View>
    </Tap>
  );
}

/** A choice set as a line of type. When chosen it takes a band of colour that runs on to the edge of the page. */
export function TypeLine({ title, detail, on, mark, multi, onPress, testID, a11y }: { title: string; detail?: string; on: boolean; /** A number for an ordered choice. */ mark?: number; multi?: boolean; onPress: () => void; testID?: string; a11y?: string }) {
  const { g, easy } = useSkin();
  return (
    <Tap onPress={onPress} testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={a11y ?? (detail ? `${title}. ${detail}` : title)} style={[s.typeLine, on && { backgroundColor: g.chosen }, easy && !on && { borderColor: g.line, borderWidth: S.x2 }]}>
      <View style={[s.mark, { borderColor: on ? g.onChosen : g.soft }, on && { backgroundColor: g.onChosen }]}>{on ? mark ? <Txt as="smallStrong" color={g.chosen}>{mark}</Txt> : <Glyph name="check" size="status" color={g.chosen} /> : null}</View>
      <View style={s.grow}><Txt as="heading" color={on ? g.onChosen : g.ink}>{title}</Txt>{detail ? <Txt as="small" color={on ? g.onChosenSoft : g.soft}>{detail}</Txt> : null}</View>
    </Tap>
  );
}

/** An answer that finishes a sentence: the words sit in the line, and the chosen one is lit. */
export function Words<T extends string>({ options, value, onChange, label, testID }: { options: readonly { id: T; label: string }[]; value: T | null | undefined; onChange: (id: T) => void; label: string; testID: string }) {
  const { g, easy, narrow } = useSkin();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.words}>
      {options.map((o) => { const on = o.id === value; return (
        <Tap key={o.id} testID={`${testID}-${o.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={o.label} onPress={() => onChange(o.id)} style={[s.word, { backgroundColor: on ? g.chosen : g.rest }, narrow && s.wordNarrow, easy && { borderColor: on ? g.chosen : g.line, borderWidth: S.x2 }]}>
          <Txt as="strong" color={on ? g.onChosen : g.ink}>{o.label}</Txt>
        </Tap>); })}
    </View>
  );
}

/** Side-by-side options that share one soft track. Wraps when the text is large. */
export function Segments<T extends string | number>({ options, value, onChange, label, testID }: { options: readonly { id: T; label: string; a11y?: string }[]; value: T | null | undefined; onChange: (id: T) => void; label: string; testID?: string }) {
  const { g, easy, large } = useSkin();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.segments, { backgroundColor: g.rest }, large && s.column, easy && { borderWidth: S.x2, borderColor: g.line }]}>
      {options.map((o) => {
        const on = o.id === value;
        return <Tap key={String(o.id)} testID={testID ? `${testID}-${o.id}` : undefined} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={o.a11y ?? o.label} onPress={() => onChange(o.id)} style={[s.segment, large && s.segmentTall, on && { backgroundColor: g.chosen }]}><Txt as="smallStrong" color={on ? g.onChosen : g.ink} center>{o.label}</Txt></Tap>;
      })}
    </View>
  );
}
export function Chip({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  const { g, easy } = useSkin();
  return <Tap onPress={onPress} testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} style={[s.chip, { backgroundColor: on ? g.chosen : g.rest }, easy && { borderWidth: S.x2, borderColor: on ? g.chosen : g.line }]}><Txt as="strong" color={on ? g.onChosen : g.ink}>{label}</Txt></Tap>;
}

/** The small filled question mark. */
export function Help({ about, onPress, testID }: { about: string; onPress: () => void; testID?: string }) {
  const { g, scale } = useSkin();
  const size = S.help * Math.min(1.6, scale);
  return <Tap onPress={onPress} testID={testID} accessibilityLabel={`About ${about}`} style={s.helpTarget}><View style={[s.help, { backgroundColor: g.accent, width: size, height: size }]}><Txt as="smallStrong" color={g.deep ? g.base : PAPER.base}>?</Txt></View></Tap>;
}

/** Undo sits next to the thing that changed and says what it was. */
export function UndoLine({ text, onUndo, testID }: { text: string; onUndo: () => void; testID?: string }) {
  return <View style={s.undo} accessibilityLiveRegion="polite"><Txt as="small" tone="soft" style={s.shrink}>{text}</Txt><TextButton label="Undo" onPress={onUndo} testID={testID ?? 'purpose-undo'} /></View>;
}

/* ---------------- sheets ---------------- */

export function Sheet({ title, onClose, children, footer, testID }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testID?: string }) {
  const { calm } = useSkin(), t = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (!calm) Animated.timing(t, { toValue: 1, duration: MOTION.sheet, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [calm, t]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.addEventListener) return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const box = useRef<View>(null);
  useEffect(() => {
    // A sheet takes the keyboard while it is open and gives it back afterwards.
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const el = box.current as unknown as HTMLElement | null, before = document.activeElement as HTMLElement | null;
    if (!el?.querySelectorAll) return undefined;
    const stops = () => [...el.querySelectorAll<HTMLElement>('[tabindex="0"], a[href], button')];
    stops()[0]?.focus({ preventScroll: true });
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return; const all = stops(); if (!all.length) return; const at = all.indexOf(document.activeElement as HTMLElement);
      if (at < 0 || (e.shiftKey ? at === 0 : at === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
    };
    document.addEventListener('keydown', tab); return () => { document.removeEventListener('keydown', tab); before?.focus?.({ preventScroll: true }); };
  }, []);
  const inner = (
    <View style={s.sheetRoot} testID={testID}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
      <OnPaper>
        <Animated.View ref={box} role="dialog" aria-modal aria-label={title} accessibilityViewIsModal style={[s.sheet, { backgroundColor: PAPER.sheet, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [S.x64, 0] }) }] }]}>
          <View style={s.sheetHead}><Txt as="heading" header style={s.grow}>{title}</Txt><Tap onPress={onClose} accessibilityLabel="Close" testID="purpose-sheet-close" style={s.round}><Glyph name="x" size="notice" color={PAPER.ink} /></Tap></View>
          <ScrollView style={s.shrink} contentContainerStyle={s.sheetBody}>{children}</ScrollView>
          {footer ? <View style={s.sheetFoot}>{footer}</View> : null}
        </Animated.View>
      </OnPaper>
    </View>
  );
  // On web the sheet stays inside the phone frame; a native Modal would cover the whole browser window.
  return Platform.OS === 'web' ? <View style={StyleSheet.absoluteFill}>{inner}</View> : <Modal transparent visible animationType="none" onRequestClose={onClose}>{inner}</Modal>;
}

/** One finding with the kind of study, its limit and a way to the paper itself. */
export function FactBlock({ fact }: { fact: Fact }) {
  return (
    <View style={s.fact}>
      <Txt as="strong">{fact.says}</Txt>
      <Txt as="small" tone="soft">{fact.kind}. {fact.limit}</Txt>
      {fact.sources.map((x) => <SourceLink key={x.url} cite={x.cite} url={x.url} />)}
    </View>
  );
}
function SourceLink({ cite, url }: { cite: string; url: string }) {
  const { g } = useSkin();
  return <Tap accessibilityRole="link" accessibilityLabel={`Open the source: ${cite}`} onPress={() => { void Linking.openURL(url); }} style={s.source}><Txt as="small" tone="accent" style={[s.underline, s.shrink]}>{cite}</Txt><Glyph name="external-link" size="status" color={g.accent} /></Tap>;
}
export type OpenSheet = (sheet: { title: string; body?: readonly string[]; facts?: readonly FactId[] }) => void;
export function Evidence({ sheet, onClose }: { sheet: { title: string; body?: readonly string[]; facts?: readonly FactId[] }; onClose: () => void }) {
  return (
    <Sheet title={sheet.title} onClose={onClose} testID="purpose-evidence">
      {sheet.body?.map((p) => <Txt key={p}>{p}</Txt>)}
      {sheet.facts?.map((id) => <FactBlock key={id} fact={FACTS[id]} />)}
      {sheet.facts?.length ? <Txt as="small" tone="soft">These are results from studies. They are not a promise, and not results of Form.</Txt> : null}
    </Sheet>
  );
}

export const groundOf = (step: StepId): Ground => GROUNDS[step];

export const s = StyleSheet.create({
  grow: { flex: 1 }, shrink: { flexShrink: 1 }, clip: { overflow: 'hidden' }, wrap: { flexWrap: 'wrap' }, pressed: { opacity: S.pressed }, centered: { alignSelf: 'center' }, underline: { textDecorationLine: 'underline' },
  glow: { position: 'absolute', left: 0, top: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.x12 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.x12 }, wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: S.x8 },
  thread: { flexDirection: 'row', gap: S.x16 }, threadRail: { width: S.thread, alignItems: 'stretch' }, threadLine: { borderRadius: R.pill },
  button: { minHeight: S.button, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: S.x8, paddingHorizontal: S.x24, paddingVertical: S.x12 },
  textButton: { minWidth: S.target, minHeight: S.target, flexDirection: 'row', alignItems: 'center', gap: S.x6, alignSelf: 'flex-start' },
  choice: { minHeight: S.row, borderRadius: R.row, paddingLeft: S.x20, paddingRight: S.x16, paddingVertical: S.x10, flexDirection: 'row', alignItems: 'center', gap: S.x12 },
  typeLine: { minHeight: S.x56, flexDirection: 'row', alignItems: 'center', gap: S.x16, paddingVertical: S.x8, paddingLeft: S.x12, paddingRight: S.gutter, marginLeft: -S.x12, marginRight: -S.gutter, borderTopLeftRadius: R.row, borderBottomLeftRadius: R.row },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: S.x8 }, word: { minHeight: S.target, borderRadius: R.pill, paddingHorizontal: S.x20, flexDirection: 'row', alignItems: 'center', gap: S.x6 },
  wordNarrow: { paddingHorizontal: S.x16 },
  mark: { width: S.mark, height: S.mark, borderRadius: R.pill, borderWidth: S.x2, alignItems: 'center', justifyContent: 'center' },
  segments: { flexDirection: 'row', borderRadius: R.row, padding: S.x4 }, column: { flexDirection: 'column' }, segmentTall: { flexGrow: 0, flexBasis: 'auto', alignSelf: 'stretch' }, segment: { flexGrow: 1, flexBasis: 0, minWidth: S.x64, minHeight: S.target, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.x8, paddingVertical: S.x6 },
  chip: { minHeight: S.target, borderRadius: R.pill, paddingHorizontal: S.x20, paddingVertical: S.x8, justifyContent: 'center' },
  helpTarget: { width: S.target, height: S.target, alignItems: 'center', justifyContent: 'center', margin: -S.x8 }, help: { width: S.help, height: S.help, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: S.x16 },
  round: { width: S.target, height: S.target, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' }, sheet: { maxHeight: S.sheetMax, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: S.x12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingLeft: S.gutter, paddingRight: S.x12 }, sheetBody: { paddingHorizontal: S.gutter, paddingTop: S.x4, paddingBottom: S.x32, gap: S.x16 }, sheetFoot: { paddingHorizontal: S.gutter, paddingBottom: S.x20, paddingTop: S.x8, gap: S.x4 },
  fact: { gap: S.x6 }, source: { minHeight: S.target, flexDirection: 'row', alignItems: 'center', gap: S.x8 },
});
