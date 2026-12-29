// The small set of parts every screen is made of. Their shared idea is a measuring instrument: a mark that glides to
// the place you choose and settles there, and lines that are drawn from left to right.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Linking, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent, type StyleProp, type TextProps, type TextStyle, type ViewStyle, TextInput } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { fact, STUDY_NOTE, type FactId } from './facts';
import { CAP, cappedRoles, EASY_SCALE, face, gap, ms, needle, settle, size, toneOf, type, type LookId, type Tone, type ToneId, type TypeRole } from './settings';
import { dim } from './tokens';

/* ---------------- environment ---------------- */

export type SheetContent = Readonly<{ title: string; body: ReactNode; /** Stays in reach under the scrolling part. */ foot?: ReactNode; testID?: string }>;
type Env = Readonly<{ tone: Tone; look: LookId; scale: number; forced: boolean; calm: boolean; big: boolean; /** A narrow phone: titles are a little smaller. */ narrow: boolean; openSheet: (sheet: SheetContent | null) => void }>;
const EnvContext = createContext<Env | null>(null);
export function useEnv(): Env { const env = useContext(EnvContext); if (!env) throw new Error('ON16 parts need their provider'); return env; }

export function EnvProvider({ tone, look, openSheet, children }: { tone: ToneId; look: LookId; openSheet: Env['openSheet']; children: ReactNode }) {
  const preview = usePreviewTextScale(), calm = useReduceMotion(), { fontScale, width } = useWindowDimensions(), narrow = width < 350;
  const scale = (preview ?? 1) * (look === 'easy' ? EASY_SCALE : 1);
  const value = useMemo<Env>(() => ({ tone: toneOf(tone, look), look, scale, forced: preview !== null, calm, big: scale * (preview === null ? fontScale : 1) >= 1.5, narrow, openSheet }), [tone, look, scale, preview, calm, fontScale, narrow, openSheet]);
  return <EnvContext.Provider value={value}>{children}</EnvContext.Provider>;
}

export type TxtProps = Omit<TextProps, 'role'> & { role?: TypeRole; color?: string; soft?: boolean; /** Grows only a little: for labels in a bar of fixed height. */ cap?: boolean; align?: TextStyle['textAlign'] };
export function Txt({ role = 'body', color, soft, align, cap, style, ...rest }: TxtProps) {
  const { tone, scale, forced, narrow } = useEnv(), spec = type[role], capped = !!cap || cappedRoles.includes(role), k = (capped ? Math.min(scale, CAP) : scale) * (narrow && capped ? Math.max(0.87, Math.min(1, 14 / spec.size)) : 1);
  const display = spec.face === 'display' || spec.face === 'strong' || spec.face === 'figure';
  return (
    <Text allowFontScaling={!forced} maxFontSizeMultiplier={capped ? CAP : undefined} {...rest}
      style={[{ fontFamily: face[spec.face], fontSize: spec.size * k, lineHeight: spec.line * k, letterSpacing: display ? face.track * spec.size * k : 0, color: color ?? (soft ? tone.soft : tone.ink), textAlign: align, fontVariant: spec.face === 'figure' ? ['tabular-nums'] : undefined }, style]} />
  );
}

/* ---------------- the room: one quiet tone and one soft light ---------------- */

function Light({ tone, id, x }: { tone: Tone; id: string; x: number }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx={`${x * 100}%`} cy="6%" r="50%">
          <Stop offset="0" stopColor={tone.light} stopOpacity={tone.glow} /><Stop offset="0.45" stopColor={tone.light} stopOpacity={tone.glow * 0.42} /><Stop offset="1" stopColor={tone.light} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={tone.room} /><Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
const TONE_IDS: readonly ToneId[] = ['paper', 'mist', 'sand', 'deep'];
/** The light changes slowly from one room to the next, and moves a little to the right as the flow goes on. Between a
 * light and a dark room the color itself changes at once, so words can be read from the first frame; then the light comes up. */
export function Room({ tone, look, along, calm }: { tone: ToneId; look: LookId; along: number; calm: boolean }) {
  const drift = useSharedValue(along);
  useEffect(() => { drift.value = calm ? along : withTiming(along, { duration: ms.light * 1.6, easing: Easing.inOut(Easing.cubic) }); }, [along, calm, drift]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: `${(drift.value - 0.5) * 34}%` }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.clip, { backgroundColor: toneOf(tone, look).room }]}>
      <Reanimated.View style={[s.wide, move]}>{TONE_IDS.map((id) => <Layer key={id} on={id === tone} quick={(id === 'deep') !== (tone === 'deep')} calm={calm}><Light tone={toneOf(id, look)} id={`on16-${id}`} x={0.5} /></Layer>)}</Reanimated.View>
    </View>
  );
}
function Layer({ on, quick, calm, children }: { on: boolean; quick: boolean; calm: boolean; children: ReactNode }) {
  const seen = useSharedValue(on ? 1 : 0);
  useEffect(() => { if (!on && (quick || calm)) seen.value = 0; else seen.value = withTiming(on ? 1 : 0, { duration: calm ? 0 : ms.light, easing: Easing.inOut(Easing.quad) }); }, [on, quick, calm, seen]);
  const style = useAnimatedStyle(() => ({ opacity: seen.value }));
  return <Reanimated.View style={[StyleSheet.absoluteFill, style]}>{children}</Reanimated.View>;
}

/* ---------------- buttons ---------------- */

export type ButtonProps = { label: string; onPress: () => void; kind?: 'main' | 'soft' | 'plain'; icon?: IconName; disabled?: boolean; note?: string | null; testID?: string; a11y?: string; fill?: boolean; style?: StyleProp<ViewStyle> };
export function Button({ label, onPress, kind = 'main', icon, disabled, note, testID, a11y, fill, style }: ButtonProps) {
  const { tone } = useEnv(), main = kind === 'main';
  const fg = disabled ? tone.soft : main ? tone.onAction : kind === 'plain' ? (tone.dark ? tone.ink : tone.action) : tone.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y ?? (disabled && note ? `${label}. ${note}` : label)} aria-disabled={!!disabled} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, kind === 'plain' && s.plain, fill && s.fill, { backgroundColor: disabled ? tone.lift : main ? (pressed ? tone.actionDown : tone.action) : kind === 'soft' ? (pressed ? tone.liftOn : tone.lift) : pressed ? tone.lift : 'transparent' }, style]}>
      {icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <Txt role={kind === 'plain' ? 'smallStrong' : 'button'} color={fg} align="center" style={s.shrink}>{label}</Txt>
    </Pressable>
  );
}
export function IconButton({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const { tone } = useEnv();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.iconButton, { backgroundColor: pressed ? tone.liftOn : 'transparent' }]}><Icon name={icon} size={24} color={tone.ink} /></Pressable>;
}
/** The small filled question mark. It always opens a short explanation. */
export function Help({ title, children, testID }: { title: string; children: string | readonly string[]; testID?: string }) {
  const { tone, openSheet } = useEnv(), lines = typeof children === 'string' ? [children] : children;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`More about: ${title}`} onPress={() => openSheet({ title, body: <View style={{ gap: gap.s12 }}>{lines.map((line) => <Txt key={line}>{line}</Txt>)}</View> })}
      style={s.helpRoom}>{({ pressed }) => <View style={[s.help, { backgroundColor: pressed ? tone.actionDown : tone.action }]}><Text style={{ fontFamily: face.bodyBold, fontSize: dim.ui.inline.fontSize, lineHeight: dim.ui.inline.lineHeight, color: tone.onAction }} allowFontScaling={false}>?</Text></View>}</Pressable>
  );
}
/** Undo sits beside the thing that changed. */
export function Undo({ onPress, label = 'Undo', testID }: { onPress: () => void; label?: string; testID?: string }) {
  const { tone } = useEnv(), fg = tone.dark ? tone.ink : tone.action;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [s.undo, { backgroundColor: pressed ? tone.liftOn : 'transparent' }]}><Icon name="undo-2" size={18} color={fg} /><Txt role="smallStrong" color={fg}>{label}</Txt></Pressable>;
}

/** One plain question before something is erased. Keeping it is the main choice. */
export function Ask({ text, yes, no, onYes, onNo }: { text: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  return <View style={{ gap: gap.s16 }}><Txt soft>{text}</Txt><View style={{ gap: gap.s4 }}><Button label={no} onPress={onNo} testID="on16-ask-no" /><Button kind="plain" label={yes} onPress={onYes} testID="on16-ask-yes" /></View></View>;
}

/* ---------------- choosing ---------------- */

export type StopOption<T extends string> = Readonly<{ id: T; title: string; below?: ReactNode }>;
/** One choice from a few, hung on a fine line. One mark glides to the choice and settles; what follows from it opens there. */
export function Stops<T extends string>({ options, value, onChange, label, testID }: { options: readonly StopOption<T>[]; value: T | null; onChange: (id: T) => void; label: string; testID: string }) {
  const { tone, calm, look } = useEnv(), [rows, setRows] = useState<Record<string, number>>({}), [first, last] = [options[0].id, options[options.length - 1].id];
  const y = useSharedValue(0), seen = useSharedValue(0), at = value === null ? undefined : rows[value];
  useEffect(() => {
    if (at === undefined) { seen.value = 0; return; }
    y.value = calm || seen.value === 0 ? at : withSpring(at, needle);
    seen.value = calm ? 1 : withSpring(1, needle);
  }, [at, calm, seen, y]);
  const mark = useAnimatedStyle(() => ({ opacity: Math.min(1, seen.value * 2), transform: [{ translateY: y.value }, { scale: 0.5 + seen.value * 0.5 }] }));
  const thick = look === 'easy' ? 3 : 2;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.stops}>
      {rows[first] !== undefined && rows[last] !== undefined ? <View style={[s.stem, { top: rows[first] + 14, height: rows[last] - rows[first], width: thick, left: 14 - thick / 2, backgroundColor: tone.faint }]} /> : null}
      {options.map((o) => {
        const on = o.id === value;
        return (
          <View key={o.id} onLayout={(e: LayoutChangeEvent) => { const top = e.nativeEvent.layout.y + 13; setRows((r) => (r[o.id] === top ? r : { ...r, [o.id]: top })); }}>
            <Pressable testID={`${testID}-${o.id}`} accessibilityRole="radio" aria-checked={on} accessibilityLabel={o.title} onPress={() => onChange(o.id)}
              style={({ pressed }) => [s.stop, { backgroundColor: pressed ? tone.lift : 'transparent' }]}>
              <View style={[s.dot, { borderColor: on ? 'transparent' : tone.line, backgroundColor: tone.room, borderWidth: thick }]} />
              <Txt role={on ? 'heading' : 'body'} style={s.fill}>{o.title}</Txt>
            </Pressable>
            {on && o.below ? <View style={s.below}>{o.below}</View> : null}
          </View>
        );
      })}
      <Reanimated.View pointerEvents="none" style={[s.mark, { backgroundColor: tone.mark }, mark]}><View style={[s.pip, { backgroundColor: tone.dark ? tone.room : '#ffffff' }]} /></Reanimated.View>
    </View>
  );
}

export function Chips<T extends string>({ options, selected, onToggle, testID, single, label, row }: { options: readonly { id: T; title: string }[]; selected: readonly T[]; onToggle: (id: T) => void; testID: string; single?: boolean; label: string; /** Equal parts on one line, for a short scale of choices. */ row?: boolean }) {
  const { big, narrow } = useEnv(), line = row && !big && !(narrow && options.reduce((n, o) => n + o.title.length + 2, 0) > 34);
  return <View style={[s.chips, line && s.chipRow]} accessibilityLabel={label} accessibilityRole={single ? 'radiogroup' : undefined}>{options.map((o) => <Chip key={o.id} title={o.title} on={selected.includes(o.id)} onPress={() => onToggle(o.id)} testID={`${testID}-${o.id}`} single={single} grow={line} />)}</View>;
}
export function Chip({ title, on, onPress, testID, single, grow, a11y }: { title: string; on: boolean; onPress: () => void; testID?: string; single?: boolean; grow?: boolean; a11y?: string }) {
  const { tone, calm, look } = useEnv(), full = useSharedValue(on ? 1 : 0);
  useEffect(() => { full.value = calm ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: 260, easing: Easing.out(Easing.cubic) }); }, [on, calm, full]);
  const fill = useAnimatedStyle(() => ({ opacity: full.value, transform: [{ scaleX: 0.86 + full.value * 0.14 }] }));
  return (
    <Pressable testID={testID} accessibilityRole={single ? 'radio' : 'checkbox'} aria-checked={on} accessibilityLabel={a11y ?? title} onPress={onPress}
      style={[s.chip, grow && s.chipGrow, { backgroundColor: tone.lift, borderColor: look === 'easy' ? tone.line : 'transparent' }]}>
      <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.chipFill, { backgroundColor: tone.action }, fill]} />
      <Txt role="smallStrong" align="center" color={on ? tone.onAction : tone.ink}>{title}</Txt>
    </Pressable>
  );
}

/* ---------------- the ruler: a number you set by sliding a scale under a fixed needle ---------------- */

export function Ruler({ value, min, max, step = 1, spacing = 14, labelEvery = 5, onChange, unit, label, testID, blank, typed }: { /** No number has been given yet: the scale waits at `value` and the reading shows a dash. */ blank?: boolean; /** The number can also be typed. */ typed?: boolean; value: number; min: number; max: number; step?: number; spacing?: number; labelEvery?: number; onChange: (n: number) => void; unit: string; label: string; testID: string }) {
  const { tone, calm, scale } = useEnv(), [width, setWidth] = useState(300), offset = useSharedValue(-value * spacing), from = useRef(0), held = useRef(false), live = useRef({ value, min, max, spacing, step, onChange });
  live.current = { value, min, max, spacing, step, onChange };
  useEffect(() => { if (!held.current) offset.value = calm ? (-value / step) * spacing : withSpring((-value / step) * spacing, needle); }, [value, spacing, step, calm, offset]);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { held.current = true; from.current = (-live.current.value / live.current.step) * live.current.spacing; },
    onPanResponderMove: (_, g) => {
      const l = live.current, lo = (-l.max / l.step) * l.spacing, hi = (-l.min / l.step) * l.spacing, x = Math.min(hi + 18, Math.max(lo - 18, from.current + g.dx)); offset.value = x;
      const n = Math.min(l.max, Math.max(l.min, Math.round(-x / l.spacing) * l.step)); if (n !== l.value) l.onChange(n);
    },
    onPanResponderRelease: () => { held.current = false; const l = live.current; offset.value = withSpring((-l.value / l.step) * l.spacing, needle); },
    onPanResponderTerminate: () => { held.current = false; },
  }), [offset]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));
  const near = Math.ceil(width / 2 / spacing) + 12, here = Math.round(value / step), ticks: number[] = []; for (let n = Math.max(min / step, here - near); n <= Math.min(max / step, here + near); n += 1) ticks.push(n);
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  return (
    <View style={s.ruler} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value, text: `${value} ${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))} testID={testID}>
      <View style={s.rulerTop}>
        <Pressable testID={`${testID}-less`} accessibilityRole="button" accessibilityLabel="One less" onPress={() => set(value - step)} disabled={value <= min} style={({ pressed }) => [s.stepper, { backgroundColor: pressed ? tone.liftOn : tone.lift, opacity: value <= min ? 0.4 : 1 }]}><Icon name="minus" size={24} color={tone.ink} /></Pressable>
        <View style={s.rulerValue}>{typed ? <Typed value={blank ? null : value} min={min} max={max} onChange={onChange} label={label} testID={`${testID}-value`} /> : <Txt role="reading" align="center" style={{ fontSize: 58 * Math.min(scale, CAP), lineHeight: 64 * Math.min(scale, CAP) }} testID={`${testID}-value`}>{blank ? '–' : value}</Txt>}<Txt role="small" soft align="center">{unit}</Txt></View>
        <Pressable testID={`${testID}-more`} accessibilityRole="button" accessibilityLabel="One more" onPress={() => set(value + step)} disabled={value >= max} style={({ pressed }) => [s.stepper, { backgroundColor: pressed ? tone.liftOn : tone.lift, opacity: value >= max ? 0.4 : 1 }]}><Icon name="plus" size={24} color={tone.ink} /></Pressable>
      </View>
      <View {...pan.panHandlers} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[s.rulerScale, Platform.OS === 'web' && ({ touchAction: 'pan-y', cursor: 'ew-resize', userSelect: 'none' } as unknown as ViewStyle)]}>
        <Reanimated.View style={[s.ticks, { left: width / 2 }, move]}>
          {ticks.map((n) => { const major = n % labelEvery === 0; return (
            <View key={n} style={[s.tick, { left: n * spacing - 24 }]}><View style={{ width: major ? 2.5 : 1.5, height: major ? 26 : 15, borderRadius: dim.ui.inline.borderRadius, backgroundColor: major ? tone.soft : tone.line }} />{major ? <Text allowFontScaling={false} style={{ fontFamily: face.bodyStrong, fontSize: dim.ui.inline.fontSize2, lineHeight: dim.ui.inline.lineHeight2, color: tone.soft }}>{n * step}</Text> : null}</View>
          ); })}
        </Reanimated.View>
        <View pointerEvents="none" style={[s.needle, { left: width / 2 - 2, backgroundColor: tone.mark }]} />
      </View>
    </View>
  );
}

/** The same large number, open for typing. It keeps what was typed only when it lies on the scale. */
function Typed({ value, min, max, onChange, label, testID }: { value: number | null; min: number; max: number; onChange: (n: number) => void; label: string; testID: string }) {
  const { tone, scale } = useEnv(), k = Math.min(scale, CAP), [draft, setDraft] = useState<string | null>(null);
  const end = () => { const n = Number(draft); if (draft !== null && draft !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, Math.round(n)))); setDraft(null); };
  return <TextInput testID={testID} accessibilityLabel={`${label}. Type a number`} value={draft ?? (value === null ? '' : String(value))} placeholder="–" placeholderTextColor={tone.soft} keyboardType="number-pad" inputMode="numeric" maxLength={3} selectTextOnFocus allowFontScaling={false} onFocus={() => setDraft(value === null ? '' : String(value))} onChangeText={(t) => setDraft(t.replace(/[^0-9]/g, ''))} onBlur={end} onSubmitEditing={end}
    style={[{ width: dim.ui.inline.width, height: 68 * k, textAlign: 'center', fontFamily: face.figure, fontSize: 58 * k, color: tone.ink, borderBottomWidth: dim.ui.inline.borderBottomWidth, borderBottomColor: draft === null ? tone.faint : tone.mark, padding: 0 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as unknown as TextStyle)]} />;
}

/* ---------------- information ---------------- */

/** One research statement: the finding, the kind of study, its limit and a way to open it. */
export function FactSheetBody({ id }: { id: FactId }) {
  const { tone } = useEnv(), f = fact(id);
  return (
    <View style={{ gap: gap.s16 }}>
      <Txt role="heading">{f.says}</Txt>
      <View style={{ gap: gap.s4 }}><Txt role="smallStrong">What it is</Txt><Txt soft>{f.kind}</Txt></View>
      <View style={{ gap: gap.s4 }}><Txt role="smallStrong">Keep in mind</Txt><Txt soft>{f.limit}</Txt></View>
      <View style={{ gap: gap.s4 }}><Txt role="smallStrong">{f.links.length > 1 ? 'The papers' : 'The paper'}</Txt>
        {f.links.map((l) => <Pressable key={l.url} accessibilityRole="link" accessibilityLabel={`Open: ${l.label}`} onPress={() => void Linking.openURL(l.url)} style={({ pressed }) => [s.paper, { backgroundColor: pressed ? tone.liftOn : tone.lift }]}><Txt role="small" color={tone.action} style={s.fill}>{l.label}</Txt><Icon name="external-link" size={18} color={tone.action} /></Pressable>)}
      </View>
      <Txt role="small" soft>{STUDY_NOTE}</Txt>
    </View>
  );
}
export function SourceButton({ id, label = 'See the source', testID }: { id: FactId; label?: string; testID?: string }) {
  const { tone, openSheet } = useEnv(), fg = tone.dark ? tone.ink : tone.action;
  return <Pressable testID={testID ?? `source-${id}`} accessibilityRole="button" accessibilityLabel={`${label}: ${fact(id).says}`} onPress={() => openSheet({ title: 'Where this comes from', body: <FactSheetBody id={id} />, testID: 'fact-sheet' })} style={({ pressed }) => [s.source, { opacity: pressed ? 0.6 : 1 }]}><Txt role="smallStrong" color={fg} style={{ textDecorationLine: 'underline' }}>{label}</Txt></Pressable>;
}

/** Opens downward from where it stands, and draws its short line first. Content is readable from the first frame. */
export function Opens({ children, style, delay = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; delay?: number }) {
  const { calm } = useEnv(), k = useSharedValue(calm ? 1 : 0);
  useEffect(() => { if (!calm) { const id = setTimeout(() => { k.value = withSpring(1, settle); }, delay); return () => clearTimeout(id); } k.value = 1; return undefined; }, [calm, delay, k]);
  const move = useAnimatedStyle(() => ({ opacity: 0.35 + Math.min(1, k.value) * 0.65, transform: [{ translateY: (1 - k.value) * -10 }] }));
  return <Reanimated.View style={[move, style]}>{children}</Reanimated.View>;
}

/** A range from a study, drawn to scale: a mark at each end of what was found and a fine line between, never a filled bar. */
export type SpanData = Readonly<{ scale: number; from: number; to: number; low: string; high: string; typical?: { at: number; text: string }; says: string }>;
export function Span({ data }: { data: SpanData }) {
  const { tone, calm } = useEnv(), [w, setW] = useState(0), k = useSharedValue(calm ? 1 : 0), a = data.from / data.scale, b = data.to / data.scale;
  useEffect(() => { k.value = calm ? 1 : withSpring(1, { ...settle, stiffness: 70, damping: 14 }); }, [calm, k]);
  const run = useAnimatedStyle(() => ({ left: a * w, width: Math.max(0, (b - a) * w * Math.min(1.02, k.value)) })), dot = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, k.value * 2 - 0.8)) })), far = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(w - 4, a * w + (b - a) * w * k.value - 4) }] }));
  return (
    <View accessible accessibilityLabel={data.says} style={s.span} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {data.typical ? <View style={[s.typical, { left: Math.max(0, (data.typical.at / data.scale) * w - 20) }]}><Txt role="smallStrong">{data.typical.text}</Txt></View> : null}
      <View style={s.spanLine}><View style={[s.reachBase, { height: dim.ui.inline.height, backgroundColor: tone.line }]} /><Reanimated.View style={[s.spanRun, { backgroundColor: tone.mark }, run]} /><View style={[s.spanEnd, { left: Math.max(0, a * w - 2), backgroundColor: tone.mark }]} /><Reanimated.View style={[s.spanEnd, { left: 0, backgroundColor: tone.mark }, far]} />{data.typical ? <Reanimated.View style={[s.reachMark, { left: (data.typical.at / data.scale) * w - 9, width: dim.ui.inline.width2, height: dim.ui.inline.height2, borderRadius: dim.ui.inline.borderRadius2, borderWidth: dim.ui.inline.borderWidth, borderColor: tone.mark, backgroundColor: tone.room }, dot]} /> : null}</View>
      <View style={s.spanEnds}><Txt role="smallStrong" style={{ marginLeft: Math.max(0, a * w - 10) }}>{data.low}</Txt><Txt role="smallStrong" style={{ marginRight: Math.max(0, (1 - b) * w - 30) }}>{data.high}</Txt></View>
    </View>
  );
}

/** Words side by side with one mark under the chosen one. The mark glides across and settles. */
export function Tabs({ options, value, onChange, testID, label }: { options: readonly { id: string; title: string }[]; value: string; onChange: (id: string) => void; testID: string; label: string }) {
  const { tone, calm, scale, look, narrow } = useEnv(), wrap = scale > 1.02 || look === 'easy' || narrow, [spots, setSpots] = useState<Record<string, [number, number, number]>>({}), x = useSharedValue(0), wide = useSharedValue(0), y = useSharedValue(0), at = spots[value];
  useEffect(() => { if (!at) return; if (calm || wide.value === 0) { x.value = at[0]; wide.value = at[1]; y.value = at[2]; } else { x.value = withSpring(at[0], needle); wide.value = withSpring(at[1], needle); y.value = withSpring(at[2], needle); } }, [at, calm, x, wide, y]);
  const mark = useAnimatedStyle(() => ({ width: Math.max(0, wide.value), transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={[s.tabs, wrap && { flexWrap: 'wrap', columnGap: gap.s24, justifyContent: 'flex-start' }]}>
      {options.map((o) => <Pressable key={o.id} testID={`${testID}-${o.id}`} accessibilityRole="tab" aria-selected={o.id === value} accessibilityLabel={o.title} onPress={() => onChange(o.id)} style={s.tab}
        onLayout={(e) => { const l = e.nativeEvent.layout; setSpots((old) => ({ ...old, [o.id]: [l.x, l.width, l.y + l.height - 5] })); }}><Txt role={o.id === value ? 'smallStrong' : 'small'} soft={o.id !== value}>{o.title}</Txt></Pressable>)}
      <Reanimated.View pointerEvents="none" style={[s.tabMark, { backgroundColor: tone.mark }, mark]} />
    </View>
  );
}

/* ---------------- sheet ---------------- */

export function Sheet({ sheet, onClose, look }: { sheet: SheetContent | null; onClose: () => void; look: LookId }) {
  const parent = useEnv(), { height } = useWindowDimensions(), insets = useSafeAreaInsets(), up = useSharedValue(parent.calm ? 1 : 0), open = !!sheet, light = useMemo<Env>(() => ({ ...parent, tone: toneOf('paper', look) }), [parent, look]);
  useEffect(() => { up.value = open ? (parent.calm ? 1 : withSpring(1, settle)) : 0; }, [open, parent.calm, up]);
  useEffect(() => { if (!open || Platform.OS !== 'web') return undefined; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [open, onClose]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 90 }] }));
  if (!sheet) return null;
  return (
    <EnvContext.Provider value={light}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[StyleSheet.absoluteFill, s.sheetRoom]} role="dialog" aria-modal accessibilityViewIsModal testID={sheet.testID ?? 'on16-sheet'}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: dim.ui.inline.backgroundColor }]} />
        <Reanimated.View style={[s.sheet, { maxHeight: height * 0.88, backgroundColor: light.tone.sheet, paddingBottom: insets.bottom + gap.s16 }, rise]}>
          <View style={s.sheetHead}><Txt role="heading" accessibilityRole="header" style={s.fill}>{sheet.title}</Txt><IconButton icon="x" label="Close" onPress={onClose} testID="on16-sheet-close" /></View>
          <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>{sheet.body}{sheet.foot && parent.big ? <View style={s.sheetFootIn}>{sheet.foot}</View> : null}</ScrollView>
          {sheet.foot && !parent.big ? <View style={s.sheetFoot}>{sheet.foot}</View> : null}
        </Reanimated.View>
      </KeyboardAvoidingView>
    </EnvContext.Provider>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, clip: { overflow: 'hidden' }, wide: { position: 'absolute', left: dim.ui.wide.left, right: dim.ui.wide.right, top: 0, bottom: 0 },
  button: { minHeight: size.button, borderRadius: size.button / 2, paddingHorizontal: gap.s24, paddingVertical: gap.s12, flexDirection: 'row', gap: gap.s8, alignItems: 'center', justifyContent: 'center' },
  plain: { minHeight: size.target, paddingHorizontal: gap.s12, paddingVertical: gap.s8 },
  iconButton: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center' },
  helpRoom: { width: size.target, height: size.target, margin: dim.ui.helpRoom.margin, alignItems: 'center', justifyContent: 'center' }, help: { width: dim.ui.help.width, height: dim.ui.help.height, borderRadius: dim.ui.help.borderRadius, alignItems: 'center', justifyContent: 'center' },
  undo: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: dim.ui.undo.gap, paddingHorizontal: gap.s8, borderRadius: size.round },
  stops: { position: 'relative' }, stem: { position: 'absolute', borderRadius: dim.ui.stem.borderRadius },
  stop: { minHeight: dim.ui.stop.minHeight, flexDirection: 'row', alignItems: 'center', gap: gap.s16, borderRadius: size.round, paddingVertical: gap.s8 },
  dot: { width: dim.ui.dot.width, height: dim.ui.dot.height, borderRadius: dim.ui.dot.borderRadius }, below: { paddingLeft: dim.ui.below.paddingLeft, paddingBottom: gap.s16 },
  mark: { position: 'absolute', left: 0, top: 0, width: dim.ui.mark.width, height: dim.ui.mark.height, borderRadius: dim.ui.mark.borderRadius, alignItems: 'center', justifyContent: 'center' }, pip: { width: dim.ui.pip.width, height: dim.ui.pip.height, borderRadius: dim.ui.pip.borderRadius },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.s8 }, chip: { minHeight: size.target, borderRadius: size.target / 2, paddingHorizontal: gap.s16, paddingVertical: gap.s8, justifyContent: 'center', overflow: 'hidden', borderWidth: dim.ui.chip.borderWidth }, chipRow: { flexWrap: 'nowrap', gap: dim.ui.chipRow.gap }, chipGrow: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: gap.s4 }, chipFill: { borderRadius: size.target / 2, margin: dim.ui.chipFill.margin },
  ruler: { gap: gap.s12 }, rulerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: gap.s12 }, rulerValue: { minWidth: dim.ui.rulerValue.minWidth, flexShrink: 1 }, stepper: { width: dim.ui.stepper.width, height: dim.ui.stepper.height, borderRadius: dim.ui.stepper.borderRadius, alignItems: 'center', justifyContent: 'center' },
  rulerScale: { height: dim.ui.rulerScale.height, overflow: 'hidden' }, ticks: { position: 'absolute', top: dim.ui.ticks.top }, tick: { position: 'absolute', width: dim.ui.tick.width, alignItems: 'center', gap: gap.s4 }, needle: { position: 'absolute', top: 0, width: dim.ui.needle.width, height: dim.ui.needle.height, borderRadius: dim.ui.needle.borderRadius },
  paper: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: gap.s12, borderRadius: dim.ui.paper.borderRadius, paddingHorizontal: gap.s16, paddingVertical: gap.s12 },
  source: { minHeight: size.target, justifyContent: 'center', alignSelf: 'flex-start', marginVertical: -gap.s8 },
  span: { gap: dim.ui.span.gap }, typical: { marginBottom: dim.ui.typical.marginBottom, position: 'relative', alignSelf: 'flex-start' }, spanLine: { height: dim.ui.spanLine.height, justifyContent: 'center' }, spanRun: { position: 'absolute', height: dim.ui.spanRun.height }, spanEnd: { position: 'absolute', width: dim.ui.spanEnd.width, height: dim.ui.spanEnd.height, borderRadius: dim.ui.spanEnd.borderRadius }, spanEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  tabs: { flexDirection: 'row', justifyContent: 'space-between' }, tab: { minHeight: size.target, justifyContent: 'center' }, tabMark: { position: 'absolute', left: 0, top: 0, height: dim.ui.tabMark.height, borderRadius: dim.ui.tabMark.borderRadius },
  reachBase: { position: 'absolute', left: 0, right: 0, borderRadius: dim.ui.reachBase.borderRadius }, reachMark: { position: 'absolute', left: 0, width: dim.ui.reachMark.width, height: dim.ui.reachMark.height, borderRadius: dim.ui.reachMark.borderRadius },
  sheetRoom: { justifyContent: 'flex-end', zIndex: 20 }, sheet: { borderTopLeftRadius: size.sheet, borderTopRightRadius: size.sheet, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: size.gutter, paddingRight: gap.s12, paddingTop: gap.s16, gap: gap.s8 }, sheetScroll: { flexGrow: 0, flexShrink: 1 }, sheetFootIn: { paddingTop: gap.s16, gap: gap.s4 }, sheetFoot: { paddingHorizontal: size.gutter, paddingTop: gap.s8, gap: gap.s4 }, sheetBody: { paddingHorizontal: size.gutter, paddingTop: gap.s8, paddingBottom: gap.s16 },
});
