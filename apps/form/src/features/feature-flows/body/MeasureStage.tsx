// The body with a tape round the part being measured, and beside it, on the same line as the tape, the number. Choosing
// another part moves the camera to it and lays the tape there; the words stay where they are.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { Figure } from './figure/Figure';
import { standPose } from './figure/poses';
import { useDialShown, type Dial } from './measureDial';
import { formatValue, kindLabel, MEASURE_KINDS, PART_GUIDE, unitName, UNITS, type LengthUnit, type MeasureKind } from './measureModel';
import { measure } from './measure.tokens';
import { Num } from './MeasureNumber';
import { stageShape } from './measureViews';
import { tone } from './tone.tokens';
import { Choices, W } from './ui';

const S = measure.stage, N = measure.number, C = measure.color, M = measure.motion;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
/** The body fades into the ground where the picture ends, at the top and at the bottom, so there is never a cut edge. */
const FADE = Platform.OS === 'web' ? { maskImage: `linear-gradient(180deg, transparent 0, #000 ${S.fadeTop}px, #000 ${100 - S.fadeBottom * 100}%, transparent 100%)` } as unknown as ViewStyle : null;

export function MeasureStage({ kind, dial, unit, onUnit, fresh, settle, link, least, moves }: {
  kind: MeasureKind; dial: Dial; unit: LengthUnit; onUnit: (unit: LengthUnit) => void;
  /** Nothing is saved for this part, so the number is only a place to start from. */ fresh: boolean;
  /** Changes when a number has just been saved: the number settles into its place. */ settle: string | null;
  /** The way to the trend, top right. */ link: ReactNode; least: number; /** The stage is about to grow after a first save: the words move to their new place instead of jumping there. */ moves: boolean;
}) {
  const { width, compact, large, gutter } = useFlowEnv();
  const [height, setHeight] = useState<number>(Math.max(least, S.guess));
  const shape = useMemo(() => stageShape(kind, width, height, compact, large), [kind, width, height, compact, large]);
  const pose = standPose().row, name = kindLabel(kind), guide = PART_GUIDE[kind];
  const from = shape.end, to = width - gutter, follow = useFollow(shape.y, moves);
  return (
    <View testID="measure-entry-card" style={[s.stage, { minHeight: least }]} onLayout={(event) => { const next = Math.round(event.nativeEvent.layout.height); if (next > 0 && next !== height) setHeight(next); }}>
      <View style={[StyleSheet.absoluteFill, s.picture, FADE]}>
        <Figure testID="measure-figure" still="front" pose={pose} view={shape.view} band={shape.band} breathe glideMs={M.glideMs}
          label={`A person standing, with a tape round the ${name.toLowerCase()}.`} />
        {FADE ? null : <PictureTape d={shape.tape} height={height} />}
      </View>
      <Reanimated.View style={[s.words, follow]}>
        <Leader key={kind} left={from} top={shape.y} width={to - from} again={settle} />
        <View style={[s.above, { left: shape.column, right: gutter, height: shape.y - N.lift }]}>
          {large ? null : <W kind="small" ink="soft" accessibilityRole="header" testID="measure-title">{fresh ? 'Slide to your number' : `${name} today`}</W>}
          <Settling playKey={settle} delay={M.leaderMs * 0.6}><BigNumber dial={dial} unit={unit} name={name} room={to - shape.column} /></Settling>
        </View>
        <View style={[s.below, { left: shape.column, right: gutter, top: shape.y }]}>
          <UnitToggle unit={unit} onChange={onUnit} testID="measure-unit" />
          {large ? null : <Guide place={guide.place} hold={height - shape.y > S.holdFrom ? guide.hold : null} />}
        </View>
      </Reanimated.View>
      <View style={[s.link, { right: gutter }]}>{link}</View>
    </View>
  );
}

/** On iPhone the body is a picture for now: the tape is drawn on it, and the ground comes over both its ends. */
function PictureTape({ d, height }: { d: string; height: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={C.seamTop} stopOpacity={1} /><Stop offset={S.fadeTop / height} stopColor={C.seamTop} stopOpacity={0} />
        <Stop offset={1 - S.fadeBottom} stopColor={C.seam} stopOpacity={0} /><Stop offset="1" stopColor={C.seam} stopOpacity={1} />
      </LinearGradient></Defs>
      <Path d={d} fill="none" stroke={C.brass} strokeWidth={S.tape} strokeLinecap="butt" />
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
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

/** Reads the dial itself, so that a slide redraws these few characters and not the screen. */
function BigNumber({ dial, unit, name, room }: { dial: Dial; unit: LengthUnit; name: string; room: number }) {
  const { compact } = useFlowEnv(), shown = useDialShown(dial), text = formatValue(shown);
  // As large as the column allows: a digit is a little over half as wide as it is tall.
  const cap = compact ? N.capCompact : N.cap, fits = room / ((text.length - 1) * 0.63 + 0.3) / tone.type.huge.size;
  const k = Math.min(1, fits / cap);
  return (
    <Num kind="huge" cap={cap} value={text} testID="measure-value" accessibilityLabel={`${name}, ${text} ${unitName(unit)}`}
      style={k < 1 ? { fontSize: tone.type.huge.size * Math.min(cap, fits), lineHeight: tone.type.huge.line * Math.min(cap, fits) } : null} />
  );
}

/** The number comes down onto its line once when it is saved. */
function Settling({ playKey, delay, children }: { playKey: string | null; delay: number; children: ReactNode }) {
  const reduce = useReduceMotion(), size = useSharedValue(1);
  useEffect(() => {
    if (reduce || !playKey) return undefined;
    size.value = withDelay(delay, withSequence(withTiming(N.from, { duration: M.liftMs, easing: Easing.out(Easing.quad) }), withSpring(1, measure.spring.land)));
    return () => { cancelAnimation(size); size.value = 1; };
  }, [delay, playKey, reduce, size]);
  const land = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Reanimated.View style={[s.settling, land]}>{children}</Reanimated.View>;
}

/** The line from the tape to the number. It is drawn once the camera has come to rest on the part, and once more when the number is saved. */
function Leader({ left, top, width, again }: { left: number; top: number; width: number; again: string | null }) {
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
      <Reanimated.View style={[s.line, draw]} />
      <Reanimated.View style={[s.dot, dot]} />
    </View>
  );
}

/** The five parts, all in view. Where the row is narrow, the last one is shorter; it is always read out in full. */
export function PartChoices({ kind, onKind }: { kind: MeasureKind; onKind: (kind: MeasureKind) => void }) {
  const { compact, large, gutter } = useFlowEnv();
  const items = useMemo(() => MEASURE_KINDS.map((item) => ({ value: item.value, label: item.value === 'upper_arm' && (compact || large) ? 'Arm' : item.label, spoken: item.label })), [compact, large]);
  return <Choices testID="measure-kinds" label="Part of the body" items={items} value={kind} onChange={onKind} spread style={{ paddingHorizontal: gutter }} />;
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
  above: { position: 'absolute', top: 0, justifyContent: 'flex-end', pointerEvents: 'none' } as ViewStyle,
  below: { position: 'absolute' },
  link: { position: 'absolute', top: S.linkTop },
  words: { ...StyleSheet.absoluteFill, pointerEvents: 'box-none' } as ViewStyle, settling: { transformOrigin: 'left bottom' },
  guide: { gap: measure.space.s2 }, place: { fontFamily: tone.font.strong },
  leader: { position: 'absolute', height: S.dot * 2, pointerEvents: 'none' } as ViewStyle,
  line: { position: 'absolute', left: S.dot, right: 0, top: S.dot - S.line / 2, height: S.line, backgroundColor: C.brass, transformOrigin: 'left' },
  dot: { position: 'absolute', left: 0, top: 0, width: S.dot * 2, height: S.dot * 2, borderRadius: S.dot, backgroundColor: C.brass },
  units: { flexDirection: 'row' }, unitsStart: { marginLeft: -measure.space.s12 }, unitsEnd: { marginRight: -measure.space.s16 },
  unit: { minWidth: measure.unit.width, minHeight: measure.target, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: measure.opacity.pressed }, plain: { fontFamily: tone.font.body },
  under: { height: measure.space.s2, borderRadius: measure.space.s2, marginTop: measure.space.s2, backgroundColor: C.clear }, underOn: { backgroundColor: C.brass },
  saved: { minHeight: measure.target, flexDirection: 'row', alignItems: 'center', gap: measure.space.s4, paddingLeft: measure.space.s16, paddingRight: measure.space.s10, borderRadius: measure.radius.pill, backgroundColor: C.raised, borderWidth: measure.hair, borderColor: C.faint },
  savedPressed: { backgroundColor: C.raisedPressed },
});
