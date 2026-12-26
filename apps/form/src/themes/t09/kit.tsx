// T9 Clear Access building blocks. Its one way of moving is "coming closer": what matters grows toward you from where it
// already is, a press pushes down onto its lip, and nothing readable ever waits for an animation.
import { createContext, useContext, useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View, type AccessibilityRole, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import Reanimated, { runOnJS, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig } from '../../features/shared/figure/rig';
import { TextScaleOverride, useTextScale } from '../../variants/a/theme';
import { EXERCISES } from '../t09t10core/data';
import type { SheetFrameProps } from '../t09t10core/sheet';
import { clipFrame, useArrived, useClipAngles, useStage } from '../t09t10core/stage';
import { useDemo } from '../t09t10core/store';
import { areaTone, c, cap09, k, size09, spring09, type09, type Role09 } from './kit.tokens';

export { Icon, type IconName };

/* ---------------- text ---------------- */

/** The multiplier for a role: the phone's own text size times the in-app "Aa" choice. Reading text has no cap. */
export function useScale09() {
  const { fontScale } = useTextScale();
  return { scale: fontScale, large: fontScale >= 1.4, of: (role: Role09) => Math.min(fontScale, cap09[role] ?? Infinity) };
}
export function Txt({ role = 'body', color = c.ink, align, heading, lines, style, children, live, label }: {
  role?: Role09; color?: string; align?: TextStyle['textAlign']; heading?: boolean; lines?: number; style?: StyleProp<TextStyle>; children: ReactNode; live?: boolean; label?: string;
}) {
  const { of } = useScale09();
  const base = type09[role];
  const scale = of(role);
  return (
    <Text allowFontScaling={false} numberOfLines={lines} accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} accessibilityLabel={label}
      style={[base, { fontSize: base.fontSize * scale, lineHeight: base.lineHeight * scale, color, textAlign: align }, style]}>{children}</Text>
  );
}

const STEPS = [1, 1.2, 1.45] as const;
const AaContext = createContext<{ step: number; next: () => void }>({ step: 0, next: () => undefined });
/** An "Aa" button on every main screen makes all text bigger straight away, on top of the phone's own setting. */
export function AaProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState(0);
  const { fontScale } = useTextScale();
  const value = useMemo(() => ({ step, next: () => setStep((old) => (old + 1) % STEPS.length) }), [step]);
  return <AaContext.Provider value={value}><TextScaleOverride fontScale={fontScale * STEPS[step]}>{children}</TextScaleOverride></AaContext.Provider>;
}
export function AaButton({ tint = c.white }: { tint?: string }) {
  const { step, next } = useContext(AaContext);
  return (
    <Press onPress={next} label={`Text size ${step + 1} of ${STEPS.length}. Make text ${step === STEPS.length - 1 ? 'standard size' : 'bigger'}`} testID="t09-aa"
      style={[k.round, { backgroundColor: tint }]}>
      <Text allowFontScaling={false} style={[type09.button, { color: c.ink }]}>Aa</Text>
      <View style={k.aaRow}>{STEPS.map((_, index) => <View key={index} style={[k.aaDot, { width: index <= step ? 9 : 5, backgroundColor: index <= step ? c.blue : c.line }]} />)}</View>
    </Press>
  );
}

/* ---------------- pressing ---------------- */

export function Press({ onPress, label, hint, role = 'button', selected, expanded, checked, disabled, style, children, testID, sink = 0.96 }: {
  onPress?: () => void; label?: string; hint?: string; role?: AccessibilityRole; selected?: boolean; expanded?: boolean; checked?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string; sink?: number;
}) {
  const down = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const { reduce } = useStage();
  const move = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * (1 - sink) }] }));
  return (
    <Reanimated.View style={move}>
      <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected, expanded, disabled, checked }}
        aria-selected={selected} aria-expanded={expanded} aria-checked={checked} disabled={disabled} onPress={onPress}
        onFocus={(event) => setFocused(!!(event.nativeEvent as unknown as { target?: { matches?: (query: string) => boolean } }).target?.matches?.(':focus-visible'))} onBlur={() => setFocused(false)}
        onPressIn={() => { if (!reduce) down.value = withSpring(1, spring09.press); }} onPressOut={() => { down.value = withSpring(0, spring09.press); }}
        style={[style, focused && k.focus]}>{children}</Pressable>
    </Reanimated.View>
  );
}

const TONES = {
  blue: { face: c.blue, lip: c.blueDeep, ink: c.white }, sun: { face: c.sun, lip: c.sunDeep, ink: c.ink }, white: { face: c.white, lip: '#C9BFA8', ink: c.ink },
  leaf: { face: c.leaf, lip: '#06281A', ink: c.white }, ink: { face: c.ink, lip: '#000A18', ink: c.white }, coral: { face: c.coralDeep, lip: '#74200F', ink: c.white },
} as const;
export type Tone09 = keyof typeof TONES;
/** A button that looks like you can push it, because it goes down when you do. */
export function Btn({ label, onPress, tone = 'blue', icon, iconEnd, small, disabled, hint, style, testID, a11y }: {
  label: string; onPress: () => void; tone?: Tone09; icon?: IconName; iconEnd?: IconName; small?: boolean; disabled?: boolean; hint?: string; style?: StyleProp<ViewStyle>; testID?: string; a11y?: string;
}) {
  const look = TONES[tone];
  const down = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * size09.lip }] }));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityHint={hint} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      onFocus={(event) => setFocused(!!(event.nativeEvent as unknown as { target?: { matches?: (query: string) => boolean } }).target?.matches?.(':focus-visible'))} onBlur={() => setFocused(false)}
      onPressIn={() => { down.value = withTiming(1, { duration: 60 }); }} onPressOut={() => { down.value = withSpring(0, spring09.press); }}
      style={[k.btnLip, { backgroundColor: look.lip, opacity: disabled ? 0.45 : 1 }, focused && k.focus, style]}>
      <Reanimated.View style={[k.btn, small && k.btnSmall, { backgroundColor: look.face }, sink]}>
        {icon ? <View style={k.keep}><Icon name={icon} size={size09.icon} color={look.ink} /></View> : null}
        <Txt role={small ? 'strong' : 'button'} color={look.ink} align="center" style={{ flexShrink: 1 }}>{label}</Txt>
        {iconEnd ? <View style={k.keep}><Icon name={iconEnd} size={size09.icon} color={look.ink} /></View> : null}
      </Reanimated.View>
    </Pressable>
  );
}
/** A round icon button with a spoken name. */
export function RoundBtn({ icon, label, onPress, tint = c.white, ink = c.ink, disabled, testID, size = size09.target }: {
  icon: IconName; label: string; onPress: () => void; tint?: string; ink?: string; disabled?: boolean; testID?: string; size?: number;
}) {
  return (
    <Press onPress={onPress} label={label} disabled={disabled} testID={testID} style={[k.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: tint, opacity: disabled ? 0.4 : 1 }]}>
      <Icon name={icon} size={size09.icon} color={ink} />
    </Press>
  );
}

/** A band of the page's own colour behind the clock, shown once the page has scrolled, so words never run through the time. */
export function useTopShade(color: string) {
  const { top } = useStage();
  const [scrolled, setScrolled] = useState(false);
  return {
    onScroll: (event: { nativeEvent: { contentOffset: { y: number } } }) => setScrolled(event.nativeEvent.contentOffset.y > 6),
    shade: scrolled && top >= size09.target - 12 ? <View pointerEvents="none" style={[k.shade, { height: top - 4, backgroundColor: color }]} /> : null,
  };
}

/* ---------------- motion: coming closer ---------------- */

/** Wraps something that steps toward you the first time it is seen. It is readable the whole time: only its size and place move. */
export function Closer({ children, delay = 0, from = 0.92, lift = 22, style }: { children: ReactNode; delay?: number; from?: number; lift?: number; style?: StyleProp<ViewStyle> }) {
  const [ref, arrived] = useArrived(0.15);
  const { reduce } = useStage();
  const near = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (arrived) near.value = reduce ? 1 : withDelay(delay, withSpring(1, spring09.closer)); }, [arrived, reduce, delay, near]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - near.value) * lift }, { scale: from + (1 - from) * near.value }] }));
  return <View ref={ref} style={style}><Reanimated.View style={move}>{children}</Reanimated.View></View>;
}
/** 0 → 1 with a springy approach each time `on` turns true (or `key` changes while on). Marks, dots and discs read it. */
export function useCloser(on: boolean, delay = 0): SharedValue<number> {
  const { reduce } = useStage();
  const value = useSharedValue(reduce && on ? 1 : 0);
  useEffect(() => { value.value = reduce ? (on ? 1 : 0) : withDelay(on ? delay : 0, withSpring(on ? 1 : 0, spring09.closer)); }, [on, delay, reduce, value]);
  return value;
}
/** A single bounce toward you whenever `beat` changes, for a number or mark that just updated. */
export function Bump({ beat, children, style }: { beat: number | string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduce } = useStage();
  const value = useSharedValue(1);
  const [first] = useState(beat);
  useEffect(() => { if (!reduce && beat !== first) value.value = withSequence(withTiming(1.16, { duration: 90 }), withSpring(1, spring09.closer)); }, [beat, first, reduce, value]);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: value.value }] }));
  return <Reanimated.View style={[style, move]}>{children}</Reanimated.View>;
}
/** A check that lands with a bounce. */
export function Tick({ size = 28, on = true, delay = 0, color = c.leaf }: { size?: number; on?: boolean; delay?: number; color?: string }) {
  const near = useCloser(on, delay);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: near.value }, { rotate: `${(1 - near.value) * -40}deg` }] }));
  return <Reanimated.View style={[k.tick, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }, move]}><Icon name="check" size={size * 0.68} color={c.white} /></Reanimated.View>;
}

/* ---------------- the figure and its poster ---------------- */

const FIGURE_TONE = { skin: c.skin, shirt: c.blue, trousers: c.ink, shoe: c.coral } as const;
function FigureCard({ index, solved, scale, shirt }: { index: number; solved: SharedValue<number[]>; scale: number; shirt: string }) {
  const part = RIG_PARTS[index];
  const [px, py] = part.pivot;
  const { reach } = part;
  const move = useAnimatedStyle(() => ({ transform: [
    { translateX: (solved.value[index * 3] - px) * scale }, { translateY: (solved.value[index * 3 + 1] - py) * scale }, { rotate: `${solved.value[index * 3 + 2]}deg` },
  ] }));
  const box = reach * 2 * scale;
  const fill = part.tone === 'shirt' ? shirt : FIGURE_TONE[part.tone];
  return (
    <Reanimated.View pointerEvents="none" style={[k.absolute, { left: (px - reach) * scale, top: (py - reach) * scale, width: box, height: box }, move]}>
      <Svg width={box} height={box} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
        <Path d={part.path} fill={fill} stroke={c.white} strokeWidth={1.8} strokeLinejoin="round" opacity={1} />
        {part.side === 'far' ? <Path d={part.path} fill={c.ink} opacity={0.22} /> : null}
        {part.id === 'head' ? <Path d="M-11.5 -66 C-15 -80 -7 -87 2 -86.5 C11 -86 15.5 -80 13.5 -74.5 C8 -78.5 0 -77 -4.5 -72 C-5.5 -68 -8.5 -65 -11.5 -66 Z" fill={c.hair} /> : null}
      </Svg>
    </Reanimated.View>
  );
}
function Dumbbell({ solved, scale, part }: { solved: SharedValue<number[]>; scale: number; part: 5 | 8 }) {
  const size = 40 * scale;
  const move = useAnimatedStyle(() => {
    const turn = (solved.value[part * 3 + 2] * Math.PI) / 180;
    return { transform: [{ translateX: (solved.value[part * 3] - 9 * Math.sin(turn)) * scale - size / 2 }, { translateY: (solved.value[part * 3 + 1] + 9 * Math.cos(turn)) * scale - size / 2 }, { rotate: `${solved.value[part * 3 + 2]}deg` }] };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[k.absolute, { left: 0, top: 0, width: size, height: size }, move]}>
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Rect x={9} y={17.5} width={22} height={5} fill={c.soft} />
        <Rect x={3} y={9} width={9} height={22} rx={4} fill={c.ink} stroke={c.white} strokeWidth={1.4} /><Rect x={28} y={9} width={9} height={22} rx={4} fill={c.ink} stroke={c.white} strokeWidth={1.4} />
      </Svg>
    </Reanimated.View>
  );
}
/**
 * The person doing the move, drawn large with real skin, hair and a dumbbell in hand. A flat side view, so it does not
 * turn; it is shown big instead. Loops while `playing`; Reduce Motion holds the telling pose.
 */
export function Figure({ exerciseId, size, playing = true, shirt = c.blue }: { exerciseId: string; size: number; playing?: boolean; shirt?: string }) {
  const exercise = EXERCISES[exerciseId];
  const { clip } = exercise;
  const angles = useClipAngles(clip, playing);
  const solved = useDerivedValue(() => solveRig(angles.value, clip.anchor, clip.at));
  const frame = clipFrame(clip);
  const scale = size / frame.size;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${exercise.name}, shown by a moving figure. ${exercise.steps.join(' ')}`} style={{ width: size, height: size }}>
      <View pointerEvents="none" style={[k.absolute, { left: -frame.x * scale, top: -frame.y * scale }]}>
      {clip.prop ? <Svg width={RIG_BOX.width * scale} height={RIG_BOX.height * scale} viewBox="0 0 240 240" style={k.absolute}><Rect x={clip.prop.x} y={24} width={14} height={203} rx={7} fill={c.white} /></Svg> : null}
      {RIG_PAINT_ORDER.map((index) => (
        <View key={RIG_PARTS[index].id} pointerEvents="none" style={k.absolute}>
          {index === 6 && exercise.load === 'each' ? <Dumbbell solved={solved} scale={scale} part={8} /> : null}
          <FigureCard index={index} solved={solved} scale={scale} shirt={shirt} />
        </View>
      ))}
      {exercise.load !== 'none' ? <Dumbbell solved={solved} scale={scale} part={5} /> : null}
      </View>
    </View>
  );
}
/** The figure in its own daylight: a sun that rises behind it and a hill to stand on, coloured by the kind of movement. */
export function Scene({ exerciseId, width, height, figure, playing = true, radius = 0, sunX = 0.5, style, children }: {
  exerciseId: string; width: number; height: number; figure?: number; playing?: boolean; radius?: number; sunX?: number; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const tone = areaTone[EXERCISES[exerciseId].area];
  const id = useId().replace(/\W/g, '');
  const rise = useCloser(true, 60);
  const sun = height * 0.86;
  const size = figure ?? height * 0.92;
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * height * 0.4 }, { scale: 0.8 + rise.value * 0.2 }] }));
  return (
    <View style={[k.scene, { width, height, borderRadius: radius, backgroundColor: tone.wash }, style]}>
      <Reanimated.View pointerEvents="none" style={[k.absolute, { width: sun, height: sun, borderRadius: sun / 2, backgroundColor: tone.shape, left: width * sunX - sun / 2, top: height * 0.1 }, up]} />
      <Svg pointerEvents="none" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={k.absolute}>
        <Defs><ClipPath id={id}><Rect width={width} height={height} rx={radius} /></ClipPath></Defs>
        <G clipPath={`url(#${id})`}><Ellipse cx={width * sunX} cy={height * 1.28} rx={width * 0.78} ry={height * 0.42} fill={c.white} /></G>
      </Svg>
      <View pointerEvents="none" style={[k.absolute, { left: width * sunX - size / 2, bottom: height * 0.03 }]}><Figure exerciseId={exerciseId} size={size} playing={playing} /></View>
      {children}
    </View>
  );
}

/* ---------------- sheet, notice ---------------- */

export function Sheet09({ title, open, onClose, onGone, children }: SheetFrameProps) {
  const { height, bottom, reduce } = useStage();
  const near = useSharedValue(0);
  useEffect(() => {
    if (open) near.value = reduce ? withTiming(1, { duration: 120 }) : withSpring(1, { damping: 19, stiffness: 210, mass: 0.8 });
    else near.value = withTiming(0, { duration: reduce ? 90 : 170 }, (done) => { if (done) runOnJS(onGone)(); });
  }, [open, reduce, near, onGone]);
  const veil = useAnimatedStyle(() => ({ opacity: Math.min(1, near.value) }));
  const rise = useAnimatedStyle(() => (reduce ? { opacity: near.value } : { transform: [{ translateY: (1 - near.value) * height * 0.7 }] }));
  return (
    <View style={k.cover} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}>
      <Reanimated.View style={[k.scrim, veil]}><Pressable accessibilityLabel="Close" style={k.fill} onPress={onClose} /></Reanimated.View>
      <Reanimated.View style={[k.sheet, { maxHeight: height * 0.9 }, rise]}>
        <View style={k.sheetHead}>
          <View style={k.fill}><Txt role="title" heading>{title}</Txt></View>
          <RoundBtn icon="x" label="Close" onPress={onClose} testID="t09-sheet-close" />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[k.gutter, { paddingBottom: bottom + 24 }]}>{children}</ScrollView>
      </Reanimated.View>
    </View>
  );
}
export function Notice09({ inline }: { /** Among the plan's rows while editing, so nothing is covered. */ inline?: boolean }) {
  const { state, act } = useDemo();
  const { top } = useStage();
  const { large } = useScale09();
  // Always at the top, so Start, the text box and the tabs stay free.
  const { notice } = state;
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => act({ type: 'dismiss-notice' }), 9000);
    return () => clearTimeout(timer);
  }, [notice, act]);
  if (!notice || state.editing !== !!inline) return null;
  return (
    <Closer key={notice.id} style={inline ? k.noticeInline : [k.absolute, { left: 0, right: 0, top: top + 4 }]}>
      <View style={[k.notice, large && k.noticeTall]} accessibilityLiveRegion="polite">
        <View style={large ? null : k.fill}><Txt role="strong" color={c.white}>{notice.text}</Txt></View>
        <View style={[k.row, k.noticeEnd]}>
          {notice.undo ? <Btn small tone="sun" label="Undo" onPress={() => act({ type: 'undo' })} testID="t09-undo" /> : notice.resume ? <Btn small tone="sun" label="Keep going" onPress={() => act({ type: 'tab', to: 'workout' })} /> : null}
          <RoundBtn icon="x" label="Close" tint={c.ink} ink={c.white} onPress={() => act({ type: 'dismiss-notice' })} />
        </View>
      </View>
    </Closer>
  );
}
