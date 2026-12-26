// The garden's own controls: seed-shaped answers, one marigold action, small filled question marks, a vine that
// shows how far along you are, and a sheet that rises from the earth. All of them work at larger text sizes.
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, {
  Easing, ReduceMotion, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon, type IconName } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { displayScaleCap, font, layout as L, motion, palettes, seedCorners, space, type as T, type GardenPalette, type Look, type TextRole } from './tokens';

/* ---------------- environment ---------------- */

type Env = Readonly<{ look: Look; clear: boolean; color: GardenPalette; reduceMotion: boolean; large: boolean; short: boolean; scale: number; forced: boolean }>;
const EnvContext = createContext<Env | null>(null);

export function GardenUi({ look, children }: { look: Look; children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const forced = usePreviewTextScale();
  const { fontScale, height } = useWindowDimensions();
  // A small phone: seeds sit a little closer so a question still fits without scrolling.
  const short = height < L.window.mediumFrom;
  const scale = forced ?? fontScale;
  const env = useMemo<Env>(() => ({
    look, clear: look === 'clear', color: palettes[look], reduceMotion, scale, short, large: scale >= 1.3, forced: forced !== null,
  }), [look, reduceMotion, scale, short, forced]);
  return <EnvContext.Provider value={env}>{children}</EnvContext.Provider>;
}

export function useGardenUi(): Env {
  const env = useContext(EnvContext);
  if (!env) throw new Error('useGardenUi needs GardenUi above it');
  return env;
}

/* ---------------- text ---------------- */

export type TextTone = 'ink' | 'soft' | 'earth' | 'earthSoft' | 'care' | 'act';

export function Txt({ role = 'body', tone = 'ink', align, style, maxFontSizeMultiplier, ...rest }: Omit<TextProps, 'role'> & { role?: TextRole; tone?: TextTone; align?: TextStyle['textAlign'] }) {
  const { clear, color, scale, forced } = useGardenUi();
  const spec = T[role];
  const cap = maxFontSizeMultiplier ?? (spec.display ? displayScaleCap : undefined);
  const k = forced ? (cap ? Math.min(scale, cap) : scale) : 1;
  const tones: Record<TextTone, string> = { ink: color.ink, soft: color.inkSoft, earth: color.onEarth, earthSoft: color.onEarthSoft, care: color.care, act: color.onAct };
  const face = font[clear && spec.face === 'regular' ? 'semibold' : spec.face];
  return (
    <Text allowFontScaling={!forced} maxFontSizeMultiplier={cap} {...rest}
      style={[{
        fontFamily: face, color: tones[tone], textAlign: align, letterSpacing: spec.track,
        fontSize: (clear ? spec.clearSize : spec.size) * k, lineHeight: (clear ? spec.clearLine : spec.line) * k,
      }, style]} />
  );
}

/* ---------------- settling in ---------------- */

/** Drops into place like a seed from an open hand. The content is readable and tappable from the first frame. */
export function Settle({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useGardenUi();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) { at.value = 1; return; }
    at.value = withDelay(index * motion.settleStep, withSpring(1, { ...motion.settle, reduceMotion: ReduceMotion.Never }));
  }, [at, index, reduceMotion]);
  const tilt = (index % 2 ? 1 : -1) * L.settle.tilt;
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - at.value) * L.settle.drop }, { rotate: `${(1 - at.value) * tilt}deg` }],
  }));
  return <Reanimated.View style={[style, moved]}>{children}</Reanimated.View>;
}

/* ---------------- seeds ---------------- */

type SeedProps = {
  title: string; detail?: string; mark?: ReactNode; chosen: boolean; onPress: () => void; index?: number; testID?: string;
  /** One of several, or any number. */
  kind?: 'radio' | 'checkbox'; hint?: string; style?: StyleProp<ViewStyle>; compact?: boolean; centered?: boolean;
  /** The tick sits on the edge, so choosing never makes the words wrap differently. */
  cornerTick?: boolean;
};

/** An answer: a seed lying in the earth. Tapping presses it in; a chosen seed has split and sprouted. */
export function Seed({ title, detail, mark, chosen, onPress, index = 0, testID, kind = 'radio', hint, style, compact, centered, cornerTick = centered }: SeedProps) {
  const { color, clear, reduceMotion, short } = useGardenUi();
  const pop = useSharedValue(chosen ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; pop.value = chosen ? 1 : 0; return; }
    pop.value = reduceMotion ? (chosen ? 1 : 0) : withSpring(chosen ? 1 : 0, { ...motion.leaf, reduceMotion: ReduceMotion.Never });
  }, [chosen, pop, reduceMotion]);
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pop.value * 0.16 }, { rotate: `${pop.value * -8}deg` }] }));
  const [tl, tr, br, bl] = seedCorners[index % seedCorners.length];
  return (
    <Settle index={index} style={style}>
      <Pressable testID={testID} accessibilityRole={kind} accessibilityState={{ checked: chosen }} accessibilityHint={hint}
        accessibilityLabel={detail ? `${title}. ${detail}` : title} onPress={onPress}
        style={({ pressed }) => [s.seed, short && s.seedShort, compact && s.seedCompact, centered && s.seedCentered, {
          borderTopLeftRadius: tl, borderTopRightRadius: tr, borderBottomRightRadius: br, borderBottomLeftRadius: bl,
          backgroundColor: chosen ? color.chosen : pressed ? color.seedPressed : color.seed,
          borderColor: chosen ? color.chosenEdge : color.seedEdge,
          borderWidth: chosen || clear ? L.seed.chosenEdge : L.seed.edge,
          transform: pressed ? [{ translateY: L.press.sink }, { scale: L.press.scale }] : [],
        }]}>
        {mark ? <Reanimated.View pointerEvents="none" style={markStyle}>{mark}</Reanimated.View> : null}
        <View style={[centered ? s.seedTextCentered : s.shrink, !centered && !compact && s.fill]}>
          <Txt role="strong" align={centered ? 'center' : undefined}>{title}</Txt>
          {detail ? <Txt role="small" tone="soft" align={centered ? 'center' : undefined}>{detail}</Txt> : null}
        </View>
        {chosen ? <View pointerEvents="none" style={cornerTick ? s.tickCorner : undefined}><Tick /></View> : null}
      </Pressable>
    </Settle>
  );
}

/** A leaf-shaped tick, so "chosen" never depends on colour alone. */
export function Tick({ size = 22 }: { size?: number }) {
  const { color } = useGardenUi();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M3 13 C3 5 10 1.5 21.5 2.5 C22.5 14 19 21.5 11 21.5 C6.5 21.5 3 18 3 13 Z" fill={color.stem} />
      <Path d="M7.8 12.6 L11.2 16 L17 8.4" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/* ---------------- actions ---------------- */

type ActProps = { label: string; onPress: () => void; icon?: IconName; disabled?: boolean; reason?: string; testID?: string; style?: StyleProp<ViewStyle>; hint?: string };

/** The one main action on a screen. */
export function ActButton({ label, onPress, icon, disabled, reason, testID, style, hint }: ActProps) {
  const { color } = useGardenUi();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} accessibilityHint={hint}
      accessibilityLabel={disabled && reason ? `${label}. ${reason}` : label} onPress={onPress}
      style={({ pressed }) => [s.act, {
        backgroundColor: disabled ? color.earthLight : pressed ? color.actPressed : color.act,
        transform: pressed ? [{ translateY: L.press.sink }] : [],
      }, style]}>
      <Txt role="button" tone={disabled ? 'earthSoft' : 'act'} align="center" style={s.shrink}>{label}</Txt>
      {icon && !disabled ? <Icon name={icon} size="inline" color={color.onAct} /> : null}
    </Pressable>
  );
}

/** A second choice beside the main one: words with an outline. `on` says what it sits on. */
export function QuietButton({ label, onPress, icon, testID, on = 'earth', plain, style, hint }: Omit<ActProps, 'disabled' | 'reason'> & { on?: 'earth' | 'paper'; plain?: boolean }) {
  const { color } = useGardenUi();
  const ink = on === 'earth' ? color.onEarth : color.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [s.quiet, {
        borderColor: plain ? 'transparent' : ink, backgroundColor: pressed ? (on === 'earth' ? color.earthLight : color.paperDeep) : 'transparent',
      }, style]}>
      {icon ? <Icon name={icon} size="inline" color={ink} /> : null}
      <Txt role="button" tone={on === 'earth' ? 'earth' : 'ink'} align="center" style={[s.shrink, plain && s.underline]}>{label}</Txt>
    </Pressable>
  );
}

/** Small filled question mark that opens a short explanation. */
export function WhyButton({ label, onPress, on = 'sky', testID }: { label: string; onPress: () => void; on?: 'sky' | 'earth'; testID?: string }) {
  const { color, clear } = useGardenUi();
  const size = clear ? L.why.size + space.s6 : L.why.size;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Opens a short explanation" onPress={onPress}
      hitSlop={L.why.hit} style={({ pressed }) => [s.whyHit, { transform: pressed ? [{ scale: 0.9 }] : [] }]}>
      <Svg width={size} height={size} viewBox="0 0 26 26">
        <Circle cx={13} cy={13} r={13} fill={on === 'sky' ? color.why : color.onEarth} />
        <Path d="M9.2 10 C9.2 7.6 10.9 6.2 13.1 6.2 C15.4 6.2 17 7.6 17 9.7 C17 12.6 13.2 12.7 13.2 15.6" stroke={on === 'sky' ? color.onWhy : color.earth} strokeWidth={2.5} strokeLinecap="round" fill="none" />
        <Circle cx={13.2} cy={19.6} r={1.7} fill={on === 'sky' ? color.onWhy : color.earth} />
      </Svg>
    </Pressable>
  );
}

/** Round 48 pt button for the header. */
export function RoundButton({ label, onPress, children, testID }: { label: string; onPress: () => void; children: ReactNode; testID?: string }) {
  const { color } = useGardenUi();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.round, { backgroundColor: pressed ? color.paperDeep : 'transparent' }]}>
      {children}
    </Pressable>
  );
}

/* ---------------- progress ---------------- */

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const VINE = 'M4 12 C20 2 32 2 46 11 S74 21 88 12 S116 2 130 11 S158 21 172 12 S190 4 196 8';
const VINE_LENGTH = 224;
const NODES: readonly (readonly [number, number, 1 | -1])[] = [[14, 7, -1], [42, 9, 1], [70, 17, 1], [98, 7, -1], [126, 9, 1], [154, 17, 1], [184, 6, -1]];

/** The vine: one leaf per question. It draws itself forward, and back again if you go back. */
export function VineProgress({ step, total, label }: { step: number; total: number; label: string }) {
  const { color, reduceMotion } = useGardenUi();
  const at = useSharedValue(step / total);
  useEffect(() => {
    at.value = reduceMotion ? step / total : withTiming(step / total, { duration: motion.stem, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [at, step, total, reduceMotion]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: VINE_LENGTH * (1 - at.value) }));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: step }} style={s.vine}>
      <Svg width="100%" height={L.progress.height} viewBox="0 0 200 24">
        <Path d={VINE} stroke={color.ink} strokeOpacity={0.22} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        <AnimatedPath d={VINE} stroke={color.stem} strokeWidth={3.4} strokeLinecap="round" fill="none" strokeDasharray={VINE_LENGTH} animatedProps={props} />
        {NODES.slice(0, total).map(([x, y, side], i) => {
          const done = i < step;
          const d = `M${x} ${y} q${2 * side} ${-7 * side} ${10} ${-7 * side} q${1} ${7 * side} ${-10} ${7 * side} Z`;
          return done
            ? <Path key={x} d={d} fill={i === step - 1 ? color.sun : color.leaf} stroke={color.stem} strokeWidth={i === step - 1 ? 1.4 : 0} />
            : <Circle key={x} cx={x} cy={y} r={2.8} fill={color.ink} fillOpacity={0.35} />;
        })}
      </Svg>
    </View>
  );
}

/* ---------------- sheets ---------------- */

type SheetEntry = { title: string; body: ReactNode; footer?: ReactNode; onClose: () => void; testID?: string };
const SheetContext = createContext<((id: string, entry: SheetEntry | null) => void) | null>(null);

/** Hosts sheets above the whole screen while staying inside the phone frame. Mount once at the root. */
export function SheetHost({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<ReadonlyMap<string, SheetEntry>>(new Map());
  const set = useCallback((id: string, entry: SheetEntry | null) => setEntries((current) => {
    if (!entry && !current.has(id)) return current;
    const next = new Map(current);
    if (entry) next.set(id, entry); else next.delete(id);
    return next;
  }), []);
  const list = [...entries];
  return (
    <SheetContext.Provider value={set}>
      <View style={s.fill} accessibilityElementsHidden={list.length > 0} importantForAccessibility={list.length ? 'no-hide-descendants' : 'auto'}>{children}</View>
      {list.map(([id, entry]) => <SheetPanel key={id} entry={entry} />)}
    </SheetContext.Provider>
  );
}

/** A sheet that rises from the earth. Render it anywhere below SheetHost. */
export function Sheet({ visible, title, onClose, children, footer, testID }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testID?: string }) {
  const set = useContext(SheetContext);
  const id = useId();
  useEffect(() => { set?.(id, visible ? { title, body: children, footer, onClose, testID } : null); });
  useEffect(() => () => set?.(id, null), [set, id]);
  return null;
}

function SheetPanel({ entry }: { entry: SheetEntry }) {
  const { color, reduceMotion } = useGardenUi();
  const insets = useSafeAreaInsets();
  const rise = useSharedValue(reduceMotion ? 1 : 0);
  const close = useRef(entry.onClose);
  close.current = entry.onClose;
  const finish = useCallback(() => close.current(), []);
  useEffect(() => {
    rise.value = reduceMotion ? 1 : withTiming(1, { duration: motion.sheet, easing: Easing.out(Easing.back(1.15)), reduceMotion: ReduceMotion.Never });
  }, [rise, reduceMotion]);
  const dismiss = useCallback(() => {
    if (reduceMotion) { finish(); return; }
    rise.value = withTiming(0, { duration: motion.calm, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(finish)(); });
  }, [finish, reduceMotion, rise]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.addEventListener) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dismiss]);
  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, rise.value) }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * 420 }] }));
  return (
    <View style={s.sheetRoot} accessibilityViewIsModal>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: L.scrim }, scrim]}>
        <Pressable style={s.fill} accessibilityRole="button" accessibilityLabel="Close" onPress={dismiss} />
      </Reanimated.View>
      <Reanimated.View testID={entry.testID} style={[s.sheet, { backgroundColor: color.paper, paddingBottom: Math.max(insets.bottom, space.s16) + space.s40 }, panel]}>
        <View style={[s.handle, { backgroundColor: color.paperEdge }]} />
        <View style={s.sheetHead}>
          <Txt role="heading" accessibilityRole="header" style={s.fill}>{entry.title}</Txt>
          <RoundButton label="Close" onPress={dismiss} testID="garden-sheet-close"><Icon name="x" size="nav" color={color.ink} /></RoundButton>
        </View>
        <ScrollView style={s.shrink} contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>{entry.body}</ScrollView>
        {entry.footer ? <View style={s.sheetFooter}>{entry.footer}</View> : null}
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  underline: { textDecorationLine: 'underline' },
  seed: { minHeight: L.seed.minHeight, flexDirection: 'row', alignItems: 'center', gap: space.s10, paddingHorizontal: L.seed.padX, paddingVertical: L.seed.padY },
  seedShort: { minHeight: L.seed.shortHeight, paddingVertical: space.s4, paddingHorizontal: space.s12, gap: space.s8 },
  tickCorner: { position: 'absolute', top: -space.s6, right: -space.s2 },
  seedCompact: { minHeight: L.chip.minHeight, gap: space.s6 },
  seedCentered: { flexDirection: 'column', justifyContent: 'center', gap: space.s2, paddingHorizontal: space.s8 },
  seedTextCentered: { alignItems: 'center' },
  act: { minHeight: L.act.minHeight, borderRadius: L.act.radius, paddingHorizontal: L.act.padX, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8, flexGrow: 1, flexShrink: 1 },
  quiet: { minHeight: L.target, borderRadius: L.act.radius, paddingHorizontal: space.s16, paddingVertical: space.s8, borderWidth: L.seed.edge, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 },
  whyHit: { alignItems: 'center', justifyContent: 'center' },
  round: { width: L.target, height: L.target, borderRadius: L.target / 2, alignItems: 'center', justifyContent: 'center' },
  vine: { flex: 1, justifyContent: 'center' },
  sheetRoot: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' },
  // Extends past the bottom edge so its small bounce never shows a gap.
  sheet: { marginBottom: -space.s40, maxHeight: `${L.sheet.maxShare * 100}%`, borderTopLeftRadius: L.sheet.radius + space.s8, borderTopRightRadius: L.sheet.radius, paddingHorizontal: space.s20, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  handle: { alignSelf: 'center', width: L.sheet.handleW, height: L.sheet.handleH, borderRadius: L.sheet.handleH, marginTop: space.s10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8, marginTop: space.s6 },
  sheetBody: { gap: space.s12, paddingTop: space.s4, paddingBottom: space.s12 },
  sheetFooter: { paddingTop: space.s10, gap: space.s10 },
});
