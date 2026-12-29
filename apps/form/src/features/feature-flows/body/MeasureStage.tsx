// The body with a tape round the part being measured, and beside it, on the same line as the tape, the number. Choosing
// another part moves the camera to it and lays the tape there; the words stay where they are. A tap on the number lets the
// person type it in the same place.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { Figure } from './figure/Figure';
import { standPose } from './figure/poses';
import { useDialReady, useDialValue, type Dial } from './measureDial';
import { liveBody } from './measureLive';
import { formatDay, formatValue, kindLabel, MEASURE_KINDS, PART_GUIDE, readTyped, unitName, UNIT_RANGE, UNITS, type LengthUnit, type MeasureKind } from './measureModel';
import { measure } from './measure.tokens';
import { Num } from './MeasureNumber';
import { stageShape } from './measureViews';
import { tone } from './tone.tokens';
import { Button, RoundButton, useGrown, W } from './ui';

const S = measure.stage, N = measure.number, C = measure.color, M = measure.motion;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
/** The body fades into the ground where the picture ends, so there is never a cut edge. */
const FADE = Platform.OS === 'web' ? { maskImage: `linear-gradient(180deg, #000 ${100 - S.fadeBottom * 100}%, transparent 100%)` } as unknown as ViewStyle : null;

/** The body with the tape, and two places for words beside it: above the tape's own line and below it. */
export function StageFrame({ kind, least, moves = false, again = null, link, strong, above, below }: {
  kind: MeasureKind; least: number; /** The stage is about to change its height: the words move to their new place instead of jumping there. */ moves?: boolean;
  /** Changes when the line is to be drawn once more. */ again?: string | null; /** Top right. */ link?: ReactNode; /** The line is under a number being typed. */ strong?: boolean;
  above: (room: number) => ReactNode; below: (height: number) => ReactNode;
}) {
  const { width, compact, large, gutter } = useFlowEnv();
  const [height, setHeight] = useState<number>(Math.max(least, S.guess));
  const shape = useMemo(() => stageShape(kind, width, height, compact, large), [kind, width, height, compact, large]);
  const live = liveBody(), [here, setHere] = useState(false), follow = useFollow(shape.y, moves);
  return (
    <View testID="measure-entry-card" style={[s.stage, { minHeight: least }]} onLayout={(event) => { const next = Math.round(event.nativeEvent.layout.height); if (next > 0 && next !== height) setHeight(next); }}>
      <View style={[StyleSheet.absoluteFill, s.picture, FADE]}>
        <Figure testID="measure-figure" still="front" pose={standPose().row} view={shape.view} band={shape.band} breathe glideMs={M.glideMs} onReady={() => setHere(true)}
          label={`A person standing, with a tape round the ${kindLabel(kind).toLowerCase()}.`} />
        {live && here ? null : <PictureTape d={shape.tape} thick={shape.thick} />}
      </View>
      <Reanimated.View style={[s.words, follow]}>
        <Leader key={kind} left={shape.from} top={shape.y} width={width - gutter - shape.from} dot={shape.atTape} again={again} strong={strong} />
        <View style={[s.above, { left: shape.column, right: gutter, height: shape.y - N.lift }]}>{above(width - gutter - shape.column)}</View>
        <View style={[s.below, { left: shape.column, right: gutter, top: shape.y }]}>{below(height - shape.y)}</View>
      </Reanimated.View>
      {link ? <View style={[s.link, { right: gutter }]}>{link}</View> : null}
    </View>
  );
}

export function MeasureStage({ kind, dial, unit, onUnit, lastDay, settle, link, least, moves, typing, onTyping, onTyped }: {
  kind: MeasureKind; dial: Dial; unit: LengthUnit; onUnit: (unit: LengthUnit) => void;
  /** The day of the last number saved for this part, if there is one. */ lastDay: string | null;
  /** Changes when a number has just been saved: the number settles into its place. */ settle: string | null;
  /** The way to the trend, top right. */ link: ReactNode; least: number; moves: boolean;
  typing: boolean; onTyping: (on: boolean) => void; onTyped: (value: number) => void;
}) {
  const { large } = useFlowEnv(), name = kindLabel(kind), guide = PART_GUIDE[kind], [low, high] = UNIT_RANGE[unit];
  const [text, setText] = useState(''), [out, setOut] = useState(false), box = useRef<TextInput>(null);
  const open = () => { haptic('selection'); setText(dial.ready() ? formatValue(dial.value()) : ''); setOut(false); onTyping(true); };
  const done = () => {
    const value = readTyped(text, unit);
    if (value === null) { onTyping(false); return; }
    if (value === 'out') { haptic('warning'); setOut(true); box.current?.focus(); return; }
    onTyped(value);
  };
  return (
    <StageFrame kind={kind} least={least} moves={moves} again={settle} strong={typing} link={typing ? null : link}
      above={(room) => (
        <>
          {large && !typing ? null : typing ? <W kind="small" ink="soft" cap={measure.typing.note}>{`${name} in ${unit}`}</W> : <Title dial={dial} name={name} lastDay={lastDay} />}
          {typing ? <TypedNumber box={box} hint={lastDay && !dial.ready() ? formatValue(dial.value()) : ''} text={text} onText={(next) => { setText(next); setOut(false); }} onDone={done} onCancel={() => onTyping(false)} label={`${name} in ${unitName(unit)}`} room={room} />
            : <Settling column playKey={settle} delay={M.leaderMs * 0.6}><BigNumber dial={dial} unit={unit} name={name} room={room} known={!!lastDay} onPress={open} /></Settling>}
        </>
      )}
      below={(height) => (typing ? <TypingEnd out={out} low={low} high={high} unit={unit} onDone={done} onCancel={() => onTyping(false)} /> : (
        <>
          <View style={s.kindOfNumber}>
            <UnitToggle unit={unit} onChange={onUnit} testID="measure-unit" />
            <Pressable testID="measure-type" accessibilityRole="button" accessibilityLabel="Type the number" onPress={open} style={({ pressed }) => [s.pencil, pressed && s.pressed]}><Icon name="pencil" size={measure.typing.pencil} color={C.cream} /></Pressable>
          </View>
          {large ? null : <Guide place={guide.place} hold={height > S.holdFrom ? guide.hold : null} />}
        </>
      ))} />
  );
}

/** What the number is: today's, the last one saved, or not there yet. */
function Title({ dial, name, lastDay }: { dial: Dial; name: string; lastDay: string | null }) {
  const ready = useDialReady(dial);
  return <W kind="small" ink="soft" accessibilityRole="header" testID="measure-title">{ready ? `${name} today` : lastDay ? `Last time, ${formatDay(lastDay)}` : 'Slide to your number'}</W>;
}

/** The number's own place, with the keyboard for it. */
function TypedNumber({ box, hint, text, onText, onDone, onCancel, label, room }: { box: RefObject<TextInput | null>; text: string; onText: (text: string) => void; onDone: () => void; onCancel: () => void; label: string; room: number; /** The last number, faintly, until something is typed. */ hint: string }) {
  const { compact } = useFlowEnv(), grown = Math.min(useGrown('huge', compact ? N.capCompact : N.cap), room / N.widest / tone.type.huge.size), size = { fontSize: tone.type.huge.size * grown, lineHeight: tone.type.huge.line * grown, height: tone.type.huge.line * grown };
  return (
    <TextInput ref={box} testID="measure-type-input" value={text} onChangeText={(next) => onText(next.replace(/[^\d.,]/g, ''))} onSubmitEditing={onDone} accessibilityLabel={label} placeholder={hint} placeholderTextColor={C.grid} autoFocus selectTextOnFocus maxLength={5}
      keyboardType="decimal-pad" inputMode="decimal" returnKeyType="done" blurOnSubmit={false} autoComplete="off" allowFontScaling={false} selectionColor={C.brass} cursorColor={C.brass}
      onKeyPress={(event) => { if (event.nativeEvent.key === 'Escape') onCancel(); }} style={[s.typed, size, bare]} />
  );
}
/** Web only: the brass line under the number is its frame, so the browser's own is left out. */
const bare = Platform.OS === 'web' ? { outlineStyle: 'none', caretColor: C.brass } as unknown as TextStyle : null;

function TypingEnd({ out, low, high, unit, onDone, onCancel }: { out: boolean; low: number; high: number; unit: LengthUnit; onDone: () => void; onCancel: () => void }) {
  const { compact } = useFlowEnv();
  return (
    <View style={s.typing}>
      <View style={s.typingEnd}>
        <Button small label="Done" testID="measure-type-done" onPress={onDone} />
        {compact ? <RoundButton icon="x" label="Cancel" testID="measure-type-cancel" onPress={onCancel} /> : <Button small kind="word" label="Cancel" testID="measure-type-cancel" onPress={onCancel} />}
      </View>
      <View accessibilityLiveRegion="polite"><W kind="small" ink={out ? 'cream' : 'soft'} cap={measure.typing.note} testID="measure-type-note">{compact ? `${out ? 'Use ' : ''}${low} to ${high}` : out ? `A tape reads ${low} to ${high} ${unit}. Please check it.` : `From ${low} to ${high} ${unit}`}</W></View>
    </View>
  );
}

/** Where there is no live body, the tape is drawn on its picture. On iPhone the ground then comes up over its end. */
function PictureTape({ d, thick }: { d: string; thick: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset={1 - S.fadeBottom} stopColor={C.seam} stopOpacity={0} /><Stop offset="1" stopColor={C.seam} stopOpacity={1} /></LinearGradient></Defs>
      <Path d={d} fill="none" stroke={C.tape} strokeWidth={thick} strokeLinecap="butt" />
      {FADE ? null : <Rect width="100%" height="100%" fill={`url(#${id})`} />}
    </Svg>
  );
}

/** Starts from where it was when its place changes, and moves over to the new one. `y` is that place, once it is known. */
export function useFollow(y: number | null, on: boolean) {
  const last = useRef(y), lift = useSharedValue(0);
  useLayoutEffect(() => {
    const was = last.current; last.current = y;
    if (!on || was === null || y === null || was === y) return;
    lift.value = was - y; lift.value = withTiming(0, { duration: M.glideMs, easing: Easing.inOut(Easing.cubic) });
  }, [lift, on, y]);
  return useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
}

/** Where the tape goes and how to hold it. */
export function Guide({ place, hold }: { place: string; /** Left out where there is no room for it. */ hold: string | null }) {
  return (
    <View testID="measure-guide" accessibilityLiveRegion="polite" style={s.guide}>
      <W kind="small" ink="cream" style={s.place}>{place}</W>
      {hold ? <W kind="small" ink="soft">{hold}</W> : null}
    </View>
  );
}

/** Reads the dial itself, so that a slide redraws these few characters and not the screen. A tap on it types it. */
function BigNumber({ dial, unit, name, room, known, onPress }: { dial: Dial; unit: LengthUnit; name: string; room: number; /** There is a last number to show until today's is set. */ known: boolean; onPress: () => void }) {
  const { compact } = useFlowEnv(), value = useDialValue(dial), ready = useDialReady(dial), text = ready || known ? formatValue(value) : N.none;
  // As large as the column allows.
  const cap = compact ? N.capCompact : N.cap, fits = room / (text.length > 4 ? N.widest : N.wide) / tone.type.huge.size;
  const k = Math.min(1, fits / cap);
  return (
    <Pressable testID="measure-number" accessibilityRole="button" accessibilityLabel={text === N.none ? `${name}, no number yet` : `${name}, ${text} ${unitName(unit)}${ready ? '' : ', from last time'}`} accessibilityHint="Opens the keyboard to type it."
      onPress={onPress} style={({ pressed }) => (pressed ? s.pressed : null)}>
      <Num kind="huge" cap={cap} ink={ready ? 'cream' : 'soft'} value={text} testID="measure-value"
        style={k < 1 ? { fontSize: tone.type.huge.size * Math.min(cap, fits), lineHeight: tone.type.huge.line * Math.min(cap, fits) } : null} />
    </Pressable>
  );
}

/** The number comes down onto its line once when it is saved. */
function Settling({ playKey, delay, column, children }: { playKey: string | null; delay: number; column?: boolean; children: ReactNode }) {
  const reduce = useReduceMotion(), size = useSharedValue(1);
  useEffect(() => {
    if (reduce || !playKey) return undefined;
    size.value = withDelay(delay, withSequence(withTiming(N.from, { duration: M.liftMs, easing: Easing.out(Easing.quad) }), withSpring(1, measure.spring.land)));
    return () => { cancelAnimation(size); size.value = 1; };
  }, [delay, playKey, reduce, size]);
  const land = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Reanimated.View style={[s.settling, column && s.column, land]}>{children}</Reanimated.View>;
}

/** The line from the tape to the number. It is drawn once the camera has come to rest on the part, and once more when the number is saved. */
function Leader({ left, top, width, again, dot: tied, strong }: { left: number; top: number; width: number; again: string | null; /** It starts at the tape. */ dot: boolean; strong?: boolean }) {
  const reduce = useReduceMotion(), drawn = useSharedValue(reduce ? 1 : 0), opened = useRef(false);
  useEffect(() => {
    if (reduce || (opened.current && !again)) { drawn.value = 1; return undefined; }
    const draw = withTiming(1, { duration: M.leaderMs, easing: Easing.out(Easing.cubic) });
    drawn.value = 0; drawn.value = opened.current ? draw : withDelay(M.leaderWaitMs, draw); opened.current = true;
    return () => cancelAnimation(drawn);
  }, [again, drawn, reduce]);
  const draw = useAnimatedStyle(() => ({ transform: [{ scaleX: drawn.value }] }));
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: Math.min(1, drawn.value * 4) }] }));
  return (
    <View style={[s.leader, { left, top: top - S.dot, width }]} {...hidden}>
      <Reanimated.View style={[s.line, strong && s.lineTyping, draw]} />
      {tied ? <Reanimated.View style={[s.dot, dot]} /> : null}
    </View>
  );
}

/** The five parts share the whole row, so there is no dead space between them. Where it is narrow the last one is shorter; it is always read out in full. */
export function PartChoices({ kind, onKind }: { kind: MeasureKind; onKind: (kind: MeasureKind) => void }) {
  const { compact, large } = useFlowEnv(), P = measure.part;
  return (
    <View testID="measure-kinds" accessibilityRole="radiogroup" accessibilityLabel="Part of the body" style={s.parts}>
      {MEASURE_KINDS.map((item) => {
        const on = item.value === kind;
        return (
          <Pressable key={item.value} testID={`measure-kinds-${item.value}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={item.label}
            onPress={() => { haptic('selection'); onKind(item.value); }} style={({ pressed }) => [s.part, pressed && s.pressed]}>
            <View>
              <W kind="strong" ink={on ? 'cream' : 'soft'} cap={compact ? P.capTight : P.cap} numberOfLines={1} style={on ? null : s.plain}>{item.value === 'upper_arm' && (compact || large) ? 'Arm' : item.label}</W>
              <View style={[s.under, on && s.underOn]} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Centimetres or inches: two words with room round each, the chosen one underlined like every other choice here. */
export function UnitToggle({ unit, onChange, atEnd, testID }: { /** The row ends at the right margin instead of starting at the left. */ atEnd?: boolean; unit: LengthUnit; onChange: (unit: LengthUnit) => void; testID: string }) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel="Unit" style={[s.units, atEnd ? s.unitsEnd : s.unitsStart]}>
      {UNITS.map((item) => {
        const on = item.value === unit;
        return (
          <Pressable key={item.value} testID={`${testID}-${item.value}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={item.name}
            onPress={() => { haptic('selection'); onChange(item.value); }} style={({ pressed }) => [s.unit, pressed && s.pressed]}>
            <View>
              <W kind="strong" ink={on ? 'cream' : 'soft'} cap={1.5} style={on ? null : s.plain}>{item.label}</W>
              <View style={[s.under, on && s.underOn]} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The way to the trend: how many are saved, and an arrow. */
export function SavedLink({ count, settle, onPress, testID }: { count: number; settle: string | null; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${count} saved. See the trend.`} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.saved, pressed && s.savedPressed]}>
      <Settling playKey={settle} delay={M.countMs}><W kind="strong" ink="cream" cap={1.5}>{`${count} saved`}</W></Settling>
      <Icon name="chevron-right" size={measure.space.s20} color={C.soft} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  stage: { flex: 1 }, picture: { overflow: 'hidden' },
  above: { position: 'absolute', top: 0, justifyContent: 'flex-end', alignItems: 'flex-start', pointerEvents: 'box-none' } as ViewStyle,
  below: { position: 'absolute' },
  parts: { flexDirection: 'row', paddingHorizontal: measure.space.s4 }, part: { flexGrow: 1, minWidth: measure.part.width, minHeight: measure.target, alignItems: 'center', justifyContent: 'center' },
  typed: { width: '100%', padding: 0, margin: 0, borderWidth: 0, backgroundColor: C.clear, color: C.cream, fontFamily: tone.font.number, letterSpacing: tone.tight } as TextStyle,
  typing: { gap: measure.space.s6, paddingTop: measure.space.s10 }, typingEnd: { flexDirection: 'row', alignItems: 'center', gap: measure.space.s8 },
  kindOfNumber: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, pencil: { width: measure.target, height: measure.target, alignItems: 'center', justifyContent: 'center', marginRight: -measure.space.s14 },
  link: { position: 'absolute', top: S.linkTop },
  words: { ...StyleSheet.absoluteFill, pointerEvents: 'box-none' } as ViewStyle, /** The whole column beside the body is the number's own tap area, also while it is only a dash. */ column: { alignSelf: 'stretch' }, settling: { transformOrigin: 'left bottom' },
  guide: { gap: measure.space.s2 }, place: { fontFamily: tone.font.strong },
  leader: { position: 'absolute', height: S.dot * 2, pointerEvents: 'none' } as ViewStyle,
  line: { position: 'absolute', left: S.dot, right: 0, top: S.dot - S.line / 2, height: S.line, backgroundColor: C.brass, transformOrigin: 'left' }, lineTyping: { height: S.lineTyping, top: S.dot - S.lineTyping / 2 },
  dot: { position: 'absolute', left: 0, top: 0, width: S.dot * 2, height: S.dot * 2, borderRadius: S.dot, backgroundColor: C.brass },
  units: { flexDirection: 'row' }, unitsStart: { marginLeft: -measure.space.s12 }, unitsEnd: { marginRight: -measure.space.s16 },
  unit: { minWidth: measure.unit.width, minHeight: measure.target, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: measure.opacity.pressed }, plain: { fontFamily: tone.font.body },
  under: { height: measure.space.s2, borderRadius: measure.space.s2, marginTop: measure.space.s2, backgroundColor: C.clear }, underOn: { backgroundColor: C.brass },
  saved: { minHeight: measure.target, flexDirection: 'row', alignItems: 'center', gap: measure.space.s4, paddingLeft: measure.space.s16, paddingRight: measure.space.s10, borderRadius: measure.radius.pill, backgroundColor: C.raised, borderWidth: measure.hair, borderColor: C.faint },
  savedPressed: { backgroundColor: C.raisedPressed },
});
