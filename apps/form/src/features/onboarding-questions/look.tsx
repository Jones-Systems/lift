// The page's setting: lettering, reading size, and whether the screen behind is deep or light. Text, buttons and
// marks read everything from here, so one choice restyles the whole flow at once.
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Platform, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewReducedMotion, usePreviewTextScale } from '../shared/previewEnvironment';
import { CLEAR_SCALE, color, DEFAULT_FACE, faces, g, motion, type, type Face, type TypeRole } from './tokens';

export type LookValue = Readonly<{
  face: Face; clear: boolean; deep: boolean; still: boolean; scale: number; /** Reading size with the phone's own text setting. */ reading: number; /** How far marks and icons grow with it. */ grow: number; narrow: boolean; squeeze: number; gutter: number;
  ink: string; soft: string; accent: string; fill: string; fillPressed: string; onFill: string; wash: string; /** Edges of controls. */ line: string; /** Tracks that only support a number beside them. */ faint: string;
}>;
const LookContext = createContext<LookValue | null>(null);

function chosenFace(): Face {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.location) return DEFAULT_FACE;
  const asked = new URLSearchParams(window.location.search).get('type');
  return asked === 'house' || asked === 'serif' ? asked : DEFAULT_FACE;
}

export function LookProvider({ clear, deep, children }: { clear: boolean; deep: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const previewReduce = usePreviewReducedMotion();
  const previewScale = usePreviewTextScale() ?? 1;
  const { width, height, fontScale } = useWindowDimensions();
  const face = useMemo(chosenFace, []);
  const scale = Math.max(previewScale, clear ? CLEAR_SCALE : 1) * (previewScale > 1 && clear ? 1.05 : 1);
  const reading = scale * (fontScale || 1);
  const value = useMemo<LookValue>(() => ({
    face, clear, deep, still: reduce || previewReduce, scale, reading, grow: Math.min(g.markGrow, Math.max(1, reading)),
    narrow: width < g.narrowBelow, squeeze: height < g.shortBelow || width < g.narrowBelow ? g.shortScale : 1, gutter: width < g.narrowBelow ? g.gutterNarrow : g.gutter,
    ink: deep ? color.onDeep : clear ? color.inkClear : color.ink,
    soft: deep ? (clear ? color.onDeep : color.onDeepSoft) : clear ? color.softClear : color.soft,
    accent: deep ? color.onDeepAccent : clear ? color.greenClear : color.green,
    fill: deep ? color.paper : clear ? color.inkClear : color.ink,
    fillPressed: deep ? color.onDeepSoft : color.greenPressed,
    onFill: deep ? color.ink : color.paper,
    wash: deep ? 'rgba(252,251,247,0.16)' : 'rgba(255,255,255,0.86)',
    line: deep ? 'rgba(252,251,247,0.5)' : clear ? 'rgba(10,33,30,0.7)' : 'rgba(25,61,56,0.58)',
    faint: deep ? 'rgba(252,251,247,0.3)' : 'rgba(25,61,56,0.24)',
  }), [face, clear, deep, reduce, previewReduce, scale, reading, width, height]);
  return <LookContext.Provider value={value}>{children}</LookContext.Provider>;
}
export function useLook(): LookValue {
  const value = useContext(LookContext);
  if (!value) throw new Error('useLook needs LookProvider');
  return value;
}

/** Without this, an underline runs on under the space where a line wraps on the web. */
const wrap = (Platform.OS === 'web' ? { whiteSpace: 'normal' } : {}) as object;

const DISPLAY: readonly TypeRole[] = ['hero', 'question', 'statement', 'passage', 'numeral', 'numeralSmall'];

export function textStyle(look: LookValue, role: TypeRole): TextStyle {
  const face = faces[look.face];
  const spec = type[role];
  const display = DISPLAY.includes(role);
  const size = Math.round(spec.size * Math.min(look.scale, spec.cap) * (display ? face.displayScale : 1) * (display ? look.squeeze : 1) * 10) / 10;
  return {
    fontFamily: display ? face.display : role === 'answer' || role === 'heading' ? face.answer : role === 'strong' ? face.strong : look.clear ? face.clearText : face.text,
    fontSize: size, lineHeight: Math.round(size * spec.line), letterSpacing: display ? size * face.displayTracking : 0,
  };
}

export type InkTone = 'ink' | 'soft' | 'accent' | 'onFill' | 'care';
export function Say({ role = 'body', tone = 'ink', style, children, header, lines, testID, label, live, center }: {
  role?: TypeRole; tone?: InkTone; style?: StyleProp<TextStyle>; children: ReactNode; header?: boolean; lines?: number; testID?: string; label?: string; live?: boolean; center?: boolean;
}) {
  const look = useLook();
  const ink = tone === 'care' ? (look.deep ? color.onDeepAccent : color.care) : look[tone];
  return (
    <Text testID={testID} numberOfLines={lines} accessibilityLabel={label} accessibilityRole={header ? 'header' : undefined}
      accessibilityLiveRegion={live ? 'polite' : undefined} maxFontSizeMultiplier={type[role].cap}
      style={[textStyle(look, role), wrap, { color: ink }, center && { textAlign: 'center' }, style]}>{children}</Text>
  );
}

/** Display type that sets itself word by word, in reading order. The whole line is one spoken sentence. */
export function Set({ role = 'question', tone = 'ink', text, header = true, delay = 0, testID, style, center }: {
  role?: TypeRole; tone?: InkTone; text: string; header?: boolean; delay?: number; testID?: string; style?: StyleProp<ViewStyle>; center?: boolean;
}) {
  const look = useLook();
  const words = useMemo(() => text.split(' '), [text]);
  const step = Math.min(motion.wordStep, motion.wordStepMax / words.length);
  const total = delay + step * words.length + motion.word;
  const clock = useSharedValue(look.still ? total : 0);
  useEffect(() => {
    if (look.still) { clock.value = total; return; }
    clock.value = 0;
    clock.value = withTiming(total, { duration: total, easing: Easing.linear });
  }, [text, look.still, total, clock]);
  return (
    <View testID={testID} accessible accessibilityRole={header ? 'header' : 'text'} accessibilityLabel={text}
      style={[{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: center ? 'center' : 'flex-start' }, style]}>
      {words.map((word, i) => <Word key={`${i}-${word}`} word={word} start={delay + i * step} clock={clock} role={role} tone={tone} last={i === words.length - 1} />)}
    </View>
  );
}

function Word({ word, start, clock, role, tone, last }: { word: string; start: number; clock: SharedValue<number>; role: TypeRole; tone: InkTone; last: boolean }) {
  const look = useLook();
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (clock.value - start) / motion.word));
    const eased = 1 - (1 - t) * (1 - t) * (1 - t);
    return { opacity: eased, transform: [{ translateY: interpolate(eased, [0, 1], [motion.rise, 0]) }] };
  });
  return (
    <Reanimated.View style={style} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      <Text maxFontSizeMultiplier={type[role].cap} style={[textStyle(look, role), { color: look[tone === 'care' ? 'accent' : tone] }]}>{last ? word : `${word}\u00a0`}</Text>
    </Reanimated.View>
  );
}

/** Content arriving under the question, in reading order. It can be tapped from the first frame. */
export function Arrive({ index = 0, soon, onPlace, children, style }: { /** Where it sits in its parent. */ onPlace?: (y: number, height: number) => void; index?: number; /** For a reply: begins at once. */ soon?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const t = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) { t.value = 1; return; }
    const wait = (soon ? 0 : motion.answerDelay) + index * motion.answerStep;
    t.value = 0;
    const id = setTimeout(() => { t.value = withTiming(1, { duration: motion.word, easing: Easing.out(Easing.cubic) }); }, wait);
    return () => clearTimeout(id);
  }, [index, soon, still, t]);
  const animated = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * motion.rise }] }));
  return <Reanimated.View style={[style, animated]} onLayout={onPlace ? (e) => onPlace(e.nativeEvent.layout.y, e.nativeEvent.layout.height) : undefined}>{children}</Reanimated.View>;
}
