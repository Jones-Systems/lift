// Things made of paper: cards and slips, pages that turn, the brush-stroke button, a stepper and the sheet from below.
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { ariaState } from '../core/aria';
import { useInView } from '../core/inview';
import { Tap, Txt, useBox, useGrow, useMotion } from './base';
import { Doodle, type DoodleName } from './doodles';
import { DECIDED, Underline } from './ink';
import { brushStroke, jitter, smooth, wobbleCircle, wobbleRect } from './paths';
import { c, layer, paint, size, sp, time, type PaintName } from './tokens';

/* ---------------- cards ---------------- */

export type PaperCardProps = {
  children?: ReactNode;
  seed?: number;
  /** Degrees. Keep between -2 and 2. */
  tilt?: number;
  /** Paper tinted with a wash; plain white paper without it. */
  tone?: PaintName;
  /** A strip of tape at the top. */
  tape?: 'left' | 'center' | 'right' | false;
  /** Lies flat on the page: no shadow. */
  flat?: boolean;
  /** Ink round the edge, for the one that is chosen. */
  outline?: string;
  rough?: number;
  style?: StyleProp<ViewStyle>;
};
/** A piece of cut paper that fits its content. Padding belongs in `style`. */
export function PaperCard({ children, seed = 1, tilt = 0, tone, tape = false, flat = false, outline, rough = 1.5, style }: PaperCardProps) {
  const [box, onLayout] = useBox();
  const fill = tone ? paint[tone].wash : c.card;
  const d = wobbleRect(box.w, box.h, seed, rough);
  return (
    <View onLayout={onLayout} style={[{ transform: [{ rotate: `${tilt}deg` }] }, box.w ? null : { backgroundColor: fill }, style]}>
      {box.w ? (
        <View pointerEvents="none" style={styles.behind}>
          <Svg width={box.w + 24} height={box.h + 28} viewBox={`-12 -10 ${box.w + 24} ${box.h + 28}`}>
            {flat ? null : <Path d={d} fill={c.shadeSoft} transform="translate(1 7)" />}
            {flat ? null : <Path d={d} fill={c.shade} transform="translate(0.5 3)" />}
            <Path d={d} fill={fill} stroke={outline ?? c.edge} strokeWidth={outline ? 2.2 : 0.9} strokeLinejoin="round" />
          </Svg>
        </View>
      ) : null}
      {children}
      {tape ? <Tape seed={seed} style={[styles.tape, tape === 'left' ? styles.tapeLeft : tape === 'right' ? styles.tapeRight : styles.tapeCenter]} /> : null}
    </View>
  );
}

/** A strip of masking tape with pinked ends. */
export function Tape({ seed = 1, w = 64, style }: { seed?: number; w?: number; style?: StyleProp<ViewStyle> }) {
  const h = 20;
  const teeth = [0, 1, 2, 3].map((i) => `L${w - (i % 2 ? 0 : 3)} ${(h / 4) * (i + 0.5)}`).join('');
  const back = [3, 2, 1, 0].map((i) => `L${i % 2 ? 3 : 0} ${(h / 4) * (i + 0.5)}`).join('');
  return (
    <View pointerEvents="none" style={[{ transform: [{ rotate: `${seed % 2 ? -4 : 3}deg` }] }, style]}>
      <Svg width={w} height={h}>
        <Path d={`M2 1L${w - 2} 0${teeth}L${w - 2} ${h}L2 ${h - 1}${back}Z`} fill={c.tape} />
        <Path d={`M6 ${h * 0.36}L${w - 8} ${h * 0.3}`} stroke={c.card} strokeWidth={3} strokeOpacity={0.35} />
      </Svg>
    </View>
  );
}

/** Lays its content on the page as it comes into view: a small slide and turn, always readable. */
export function Reveal({ children, index = 0, tilt = 1.4, rise = 14, style }: { children: ReactNode; /** Order among neighbours; each follows a beat later. */ index?: number; tilt?: number; rise?: number; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useMotion();
  const { ref, onLayout, seen } = useInView();
  const laid = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) laid.value = 1;
    else if (seen) laid.value = withDelay(Math.min(index, 6) * time.stagger, withTiming(1, { duration: time.turn, easing: DECIDED }));
  }, [seen, reduceMotion, laid, index]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - laid.value) * rise }, { rotate: `${(1 - laid.value) * tilt}deg` }] }));
  return <View ref={ref} onLayout={onLayout} style={style}><Reanimated.View style={moving}>{children}</Reanimated.View></View>;
}

/** When `id` changes, the new page is laid over the old one from the side it came from: 1 forward, -1 back. */
export function PageTurn({ id, direction = 1, children, style }: { id: string; direction?: 1 | -1; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useMotion();
  const shown = useRef({ id, node: children });
  const [under, setUnder] = useState<{ id: string; node: ReactNode } | null>(null);
  const turned = useSharedValue(1);
  const way = useSharedValue<number>(direction);
  if (shown.current.id !== id) {
    const old = shown.current;
    shown.current = { id, node: children };
    if (!reduceMotion) {
      turned.value = 0;
      way.value = direction;
      setUnder(old);
    }
  } else shown.current.node = children;
  useEffect(() => {
    if (!under) return;
    turned.value = withTiming(1, { duration: time.turn, easing: DECIDED }, (done) => { if (done) runOnJS(setUnder)(null); });
  }, [under, turned]);
  const old = under && under.id !== id ? under : null;
  // Both pages keep their own key, so the one being covered stays exactly as it was drawn.
  return (
    <View style={style}>
      {old ? <Leaf key={old.id} covered turned={turned} way={way}>{old.node}</Leaf> : null}
      <Leaf key={id} sheet={old !== null} turned={turned} way={way}>{children}</Leaf>
    </View>
  );
}
function Leaf({ covered = false, sheet = false, turned, way, children }: { covered?: boolean; /** Opaque paper while it slides over another page. */ sheet?: boolean; turned: SharedValue<number>; way: SharedValue<number>; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const travel = Math.min(width, sp[360] + sp[40]);
  const move = useAnimatedStyle(() => (covered
    ? { opacity: Math.max(0, 1 - turned.value * 1.25), transform: [{ translateX: 0 }, { rotate: '0deg' }] }
    : { opacity: 1, transform: [{ translateX: (1 - turned.value) * travel * way.value }, { rotate: `${(1 - turned.value) * 4 * way.value}deg` }] }));
  return (
    <Reanimated.View pointerEvents={covered ? 'none' : 'auto'} accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} aria-hidden={covered} style={[covered ? styles.old : null, move]}>
      {sheet ? <View pointerEvents="none" style={styles.leaf} /> : null}
      <View>{children}</View>
    </Reanimated.View>
  );
}

/* ---------------- controls ---------------- */

export type BrushButtonProps = {
  label: string;
  onPress: () => void;
  /** primary: a brush stroke of ink. soft: a pale wash. quiet: underlined pencil words. icon: a drawing with no words shown (`label` is spoken). */
  variant?: 'primary' | 'soft' | 'quiet' | 'icon';
  icon?: DoodleName;
  /** Puts the icon after the words. */
  iconEnd?: boolean;
  tone?: PaintName;
  /** Spoken instead of `label` when more context helps. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  selected?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  seed?: number;
  /** Colour of quiet words and icons. */
  color?: string;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
};
export function BrushButton({ label, onPress, variant = 'primary', icon, iconEnd = false, tone = 'honey', accessibilityLabel, accessibilityHint, selected, expanded, disabled = false, seed = 5, color, iconSize = 24, style }: BrushButtonProps) {
  const { reduceMotion } = useMotion();
  const grow = useGrow(1.5);
  const [box, onLayout] = useBox();
  const wet = useSharedValue(0);
  const loaded = variant === 'primary' || variant === 'soft';
  const spread = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + wet.value * 0.018 }, { scaleY: 1 - wet.value * 0.045 }] }));
  const bleed = useAnimatedStyle(() => ({ opacity: wet.value * 0.5, transform: [{ scaleX: 0.97 + wet.value * 0.055 }, { scaleY: 0.9 + wet.value * 0.24 }] }));
  const press = (down: boolean) => {
    if (reduceMotion) wet.value = down ? 0.4 : 0;
    else wet.value = down ? withTiming(1, { duration: time.press }) : withSequence(withTiming(1, { duration: 40 }), withTiming(0, { duration: time.settle, easing: Easing.out(Easing.quad) }));
  };
  const words = variant === 'primary' ? (disabled ? c.inkSoft : c.onBrush) : color ?? (variant === 'soft' ? paint[tone].deep : c.ink);
  const mark = icon ? <Doodle name={icon} size={iconSize * grow} color={words} /> : null;
  const fill = disabled ? c.dot : variant === 'primary' ? c.brush : paint[tone].wash;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={accessibilityHint} accessibilityState={{ disabled, selected, expanded }} {...ariaState('button', { disabled, selected, expanded })}
      disabled={disabled} onPress={onPress} onPressIn={() => press(true)} onPressOut={() => press(false)} onLayout={onLayout}
      style={[styles.button, loaded ? styles.loaded : variant === 'quiet' ? styles.quiet : styles.icon, loaded && !box.w ? { backgroundColor: fill, borderRadius: sp[8] } : null, style]}>
      {loaded && box.w ? (
        <>
          <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, bleed]}>
            <Svg width={box.w} height={box.h}><Path d={brushStroke(box.w, box.h, seed + 9)} fill={variant === 'primary' ? c.brush : paint[tone].mid} fillOpacity={0.45} /></Svg>
          </Reanimated.View>
          <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, spread]}>
            <Svg width={box.w} height={box.h}>
              <Path d={brushStroke(box.w, box.h, seed)} fill={fill} stroke={variant === 'soft' ? paint[tone].mid : 'none'} strokeWidth={1} strokeOpacity={0.5} />
              {disabled ? null : streaks(box.w, box.h, seed).map((streak, i) => (
                <Path key={i} d={streak.d} fill="none" strokeLinecap="round" stroke={streak.dry ? c.paper : variant === 'primary' ? c.brushDark : paint[tone].mid} strokeWidth={streak.heavy} strokeOpacity={streak.dry ? 0.3 : variant === 'primary' ? 0.4 : 0.24} />
              ))}
            </Svg>
          </Reanimated.View>
        </>
      ) : null}
      {variant === 'icon' ? mark : (
        <View style={styles.words}>
          {iconEnd ? null : mark}
          {variant === 'quiet'
            ? <Underline color={color ?? c.pencil} seed={seed} width={1.8} style={styles.shrink}><Txt role="label" color={words}>{label}</Txt></Underline>
            : <Txt role="button" color={words} align="center" style={styles.shrink}>{label}</Txt>}
          {iconEnd ? mark : null}
        </View>
      )}
    </Pressable>
  );
}

/** Marks the bristles leave: thicker ink pooled along the lower edge, and dry gaps where the stroke runs out. */
function streaks(w: number, h: number, seed: number): { d: string; heavy: number; dry: boolean }[] {
  const line = (from: number, to: number, y: number, k: number) => smooth([0, 0.33, 0.66, 1].map((t) => [w * (from + (to - from) * t), y + jitter(seed + k, t * 9) * 1.2] as const));
  return [
    { d: line(0.05, 0.86, h * 0.84, 1), heavy: h * 0.13, dry: false },
    { d: line(0.12, 0.62, h * 0.7, 2), heavy: h * 0.05, dry: false },
    { d: line(0.8, 0.965, h * 0.27, 3), heavy: 1.6, dry: true },
    { d: line(0.86, 0.95, h * 0.4, 4), heavy: 1.2, dry: true },
    { d: line(0.9, 0.96, h * 0.66, 5), heavy: 1.4, dry: true },
  ];
}

/** A big minus, the value, a big plus. The value is written again each time it changes. */
export function Stepper({ label, value, spoken, unit, onChange, canLower = true, canRaise = true, tone = 'sky', compact = false, style }: {
  /** What is being changed: `Reps`, `Weight`. */ label: string; value: string; /** Full words for a screen reader: `12 kilograms each`. */ spoken?: string; unit?: string;
  onChange: (direction: 1 | -1) => void; canLower?: boolean; canRaise?: boolean; tone?: PaintName; compact?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { reduceMotion } = useMotion();
  const written = useSharedValue(1);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    if (reduceMotion) return;
    written.value = 0;
    written.value = withTiming(1, { duration: 200, easing: DECIDED });
  }, [value, reduceMotion, written]);
  const pen = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - written.value) * -6 }, { rotate: `${(1 - written.value) * -5}deg` }] }));
  return (
    <View accessible={false} style={[styles.stepper, style]}>
      <StepButton icon="minus" label={`Less, ${label.toLowerCase()}`} disabled={!canLower} onPress={() => onChange(-1)} tone={tone} seed={3} />
      <View accessible accessibilityLabel={`${label}: ${spoken ?? [value, unit].filter(Boolean).join(' ')}`} accessibilityLiveRegion="polite" style={styles.value}>
        <Reanimated.View style={pen}><Txt role={compact ? 'number' : 'numberBig'} align="center">{value}</Txt></Reanimated.View>
        {unit ? <Txt role="small" color={c.pencil} align="center">{unit}</Txt> : null}
      </View>
      <StepButton icon="plus" label={`More, ${label.toLowerCase()}`} disabled={!canRaise} onPress={() => onChange(1)} tone={tone} seed={8} />
    </View>
  );
}
function StepButton({ icon, label, disabled, onPress, tone, seed }: { icon: DoodleName; label: string; disabled: boolean; onPress: () => void; tone: PaintName; seed: number }) {
  const side = sp[48];
  return (
    <Tap accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.step}>
      <View style={styles.stepRing} pointerEvents="none">
        <Svg width={side} height={side} viewBox={`-3 -3 ${side + 6} ${side + 6}`}>
          {disabled ? null : <Path d={wobbleCircle(side - 5, side - 5, seed + 2, 1)} fill={paint[tone].wash} transform="translate(3 4)" />}
          <Path d={wobbleCircle(side - 2, side - 2, seed, 1.1)} fill="none" stroke={disabled ? c.pencilPale : c.ink} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </View>
      <Doodle name={icon} size={24} color={disabled ? c.pencilPale : c.ink} />
    </Tap>
  );
}

/* ---------------- sheet ---------------- */

export type SheetProps = { open: boolean; title: string; onClose: () => void; children: ReactNode };
type SheetStore = { sheets: ReadonlyMap<string, SheetProps>; listeners: Set<() => void> };
const store: SheetStore = { sheets: new Map(), listeners: new Set() };
const change = (edit: (sheets: Map<string, SheetProps>) => void) => { const next = new Map(store.sheets); edit(next); store.sheets = next; store.listeners.forEach((tell) => tell()); };
const listen = (tell: () => void) => { store.listeners.add(tell); return () => { store.listeners.delete(tell); }; };

/** A sheet of paper slid up from below for choices. Closes by its button, the page behind it, Escape or Back. It is shown over the tabs from wherever it is used. */
export function Sheet(props: SheetProps) {
  const id = useId();
  useLayoutEffect(() => { change((sheets) => sheets.set(id, props)); });
  useEffect(() => () => change((sheets) => sheets.delete(id)), [id]);
  return null;
}
/** Where sheets appear. The shell renders one, above everything else. */
export function SheetHost() {
  const sheets = useSyncExternalStore(listen, () => store.sheets, () => store.sheets);
  return <>{[...sheets].map(([id, props]) => <SheetView key={id} {...props} />)}</>;
}

function SheetView({ open, title, onClose, children }: SheetProps) {
  const { reduceMotion } = useMotion();
  const { height } = useWindowDimensions();
  const [there, setThere] = useState(open);
  const [box, onLayout] = useBox();
  const up = useSharedValue(0);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (open) setThere(true);
    if (reduceMotion) { up.value = open ? 1 : 0; if (!open) setThere(false); return; }
    up.value = withTiming(open ? 1 : 0, { duration: open ? time.sheet : 200, easing: DECIDED }, (done) => { if (done && !open) runOnJS(setThere)(false); });
  }, [open, reduceMotion, up]);
  useEffect(() => {
    if (!open) return undefined;
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    const back = BackHandler.addEventListener('hardwareBackPress', () => { close.current(); return true; });
    return () => back.remove();
  }, [open]);
  // On the web, reading and tabbing move into the sheet and go back to where they were.
  const sheet = useRef<View | null>(null);
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return undefined;
    const before = document.activeElement;
    const frame = requestAnimationFrame(() => sheet.current?.focus());
    return () => { cancelAnimationFrame(frame); if (before instanceof HTMLElement && before.isConnected) before.focus(); };
  }, [open]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.7 }, { rotate: `${(1 - up.value) * -2}deg` }] }));
  const dim = useAnimatedStyle(() => ({ opacity: up.value }));
  if (!there) return null;
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.sheetLayer]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, dim]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} />
      </Reanimated.View>
      <Reanimated.View style={[styles.sheet, { maxHeight: height * 0.86 }, slide]}>
        <View ref={sheet} role="dialog" aria-modal aria-label={title} tabIndex={-1} onLayout={onLayout} style={styles.sheetBody}>
          {box.w ? <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={box.w} height={box.h}><Path d={wobbleRect(box.w + 20, box.h + 30, 12, 2)} transform="translate(-10 4)" fill={c.paper} stroke={c.edge} strokeWidth={1} /></Svg></View> : null}
          <View style={styles.sheetHead}>
            <Txt role="heading" heading style={styles.shrink}>{title}</Txt>
            <BrushButton variant="icon" icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.sheetScroll} contentContainerStyle={styles.sheetContent}>{children}</ScrollView>
        </View>
      </Reanimated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  behind: { position: 'absolute', left: -sp[12], top: -sp[10], zIndex: -1 },
  tape: { position: 'absolute', top: -sp[10] },
  tapeLeft: { left: sp[16] },
  tapeRight: { right: sp[16] },
  tapeCenter: { left: 0, right: 0, alignItems: 'center' },
  old: { position: 'absolute', left: 0, right: 0, top: 0 },
  leaf: { position: 'absolute', left: -sp[14], right: -sp[14], top: -sp[8], bottom: -sp[8], backgroundColor: c.paper, borderWidth: sp[1], borderColor: c.edge, borderRadius: sp[3], boxShadow: `0px 4px 18px ${c.edge}` },
  button: { alignItems: 'center', justifyContent: 'center', flexShrink: 1, maxWidth: '100%' },
  loaded: { minHeight: size.button, paddingHorizontal: sp[24], paddingVertical: sp[14] },
  quiet: { minHeight: size.target, paddingHorizontal: sp[8], paddingVertical: sp[10] },
  icon: { minHeight: size.target, minWidth: size.target },
  words: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[8], maxWidth: '100%' },
  shrink: { flexShrink: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[6] },
  value: { flexGrow: 1, flexShrink: 1, alignItems: 'center', minWidth: sp[56] },
  step: { alignItems: 'center', justifyContent: 'center' },
  stepRing: { position: 'absolute', left: 0, top: 0 },
  sheetLayer: { zIndex: layer.sheet, justifyContent: 'flex-end' },
  sheet: { justifyContent: 'flex-end' },
  sheetBody: { flexShrink: 1, paddingTop: sp[16], outlineWidth: 0 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[12], paddingHorizontal: size.page },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetContent: { paddingHorizontal: size.page, paddingTop: sp[8], paddingBottom: sp[36] },
});
