// The body with a tape round the part being measured, and beside it, on the same line as the tape, the number. Choosing
// another part moves the camera to it and lays the tape there; the words stay where they are.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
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
/** The body fades into the ground where the picture ends, so there is never a cut edge. */
const FADE = Platform.OS === 'web' ? {
  whole: { maskImage: `linear-gradient(180deg, #000 0%, #000 ${100 - S.fadeBottom * 100}%, transparent 100%)` } as unknown as ViewStyle,
  close: { maskImage: `linear-gradient(180deg, transparent 0%, #000 ${S.fadeTop * 200}%, #000 ${100 - S.fadeBottom * 100}%, transparent 100%)` } as unknown as ViewStyle,
} : { whole: null, close: null };

export function MeasureStage({ kind, dial, unit, onUnit, settle, link, least }: {
  kind: MeasureKind; dial: Dial; unit: LengthUnit; onUnit: (unit: LengthUnit) => void;
  /** Changes when a number has just been saved: the number settles into its place. */ settle: string | null;
  /** The way to the trend, top right. */ link: ReactNode; least: number;
}) {
  const { width, compact, large, gutter } = useFlowEnv();
  const [height, setHeight] = useState<number>(Math.max(least, S.guess));
  const shape = useMemo(() => stageShape(kind, width, height, compact, large), [kind, width, height, compact, large]);
  const pose = standPose().row, name = kindLabel(kind), guide = PART_GUIDE[kind];
  const from = shape.end, to = width - gutter;
  return (
    <View testID="measure-entry-card" style={[s.stage, { minHeight: least }]} onLayout={(event) => { const next = Math.round(event.nativeEvent.layout.height); if (next > 0 && next !== height) setHeight(next); }}>
      <View style={[StyleSheet.absoluteFill, shape.whole ? FADE.whole : FADE.close]}>
        <Figure testID="measure-figure" still="front" pose={pose} view={shape.view} band={shape.band} breathe glideMs={M.glideMs}
          label={`A person standing, with a tape round the ${name.toLowerCase()}.`} />
      </View>
      <Leader key={kind} left={from} top={shape.y} width={to - from} />
      <View style={[s.above, { left: shape.column, right: gutter, height: shape.y - N.lift }]}>
        <W kind="small" ink="soft" cap={large ? 1.3 : undefined} accessibilityRole="header" testID="measure-title">{`${name} today`}</W>
        <Settling playKey={settle}><BigNumber dial={dial} unit={unit} name={name} room={to - shape.column} /></Settling>
      </View>
      <View style={[s.below, { left: shape.column, right: gutter, top: shape.y }]}>
        <UnitToggle unit={unit} onChange={onUnit} testID="measure-unit" />
        {large ? null : <Guide place={guide.place} hold={height - shape.y > S.holdFrom ? guide.hold : null} />}
      </View>
      <View style={[s.link, { right: gutter }]}>{link}</View>
    </View>
  );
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
function Settling({ playKey, children }: { playKey: string | null; children: ReactNode }) {
  const reduce = useReduceMotion(), size = useSharedValue(1);
  useEffect(() => {
    if (reduce || !playKey) return undefined;
    size.value = withSequence(withTiming(N.from, { duration: 130, easing: Easing.out(Easing.quad) }), withSpring(1, measure.spring.land));
    return () => { cancelAnimation(size); size.value = 1; };
  }, [playKey, reduce, size]);
  const land = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Reanimated.View style={[s.settling, land]}>{children}</Reanimated.View>;
}

/** The line from the tape to the number. It is drawn once the camera has come to rest on the part. */
function Leader({ left, top, width }: { left: number; top: number; width: number }) {
  const reduce = useReduceMotion(), drawn = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) { drawn.value = 1; return undefined; }
    drawn.value = withDelay(M.leaderWaitMs, withTiming(1, { duration: M.leaderMs, easing: Easing.out(Easing.cubic) }));
    return () => cancelAnimation(drawn);
  }, [drawn, reduce]);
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
export function UnitToggle({ unit, onChange, testID }: { unit: LengthUnit; onChange: (unit: LengthUnit) => void; testID: string }) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel="Unit" style={s.units}>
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
export function SavedLink({ count, onPress, testID }: { count: number; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${count} saved. See the trend.`} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.saved, pressed && s.savedPressed]}>
      <W kind="strong" ink="cream" cap={1.5}>{`${count} saved`}</W>
      <Icon name="chevron-right" size={measure.space.s20} color={C.soft} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  stage: { flex: 1 },
  above: { position: 'absolute', top: 0, justifyContent: 'flex-end', pointerEvents: 'none' } as ViewStyle,
  below: { position: 'absolute' },
  link: { position: 'absolute', top: S.linkTop },
  settling: { transformOrigin: 'left bottom', alignSelf: 'flex-start' },
  guide: { gap: measure.space.s2 }, place: { fontFamily: tone.font.strong },
  leader: { position: 'absolute', height: S.dot * 2, pointerEvents: 'none' } as ViewStyle,
  line: { position: 'absolute', left: S.dot, right: 0, top: S.dot - S.line / 2, height: S.line, backgroundColor: C.brass, transformOrigin: 'left' },
  dot: { position: 'absolute', left: 0, top: 0, width: S.dot * 2, height: S.dot * 2, borderRadius: S.dot, backgroundColor: C.brass },
  units: { flexDirection: 'row', marginLeft: -measure.space.s10 },
  unit: { minWidth: measure.unit.width, minHeight: measure.target, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: measure.opacity.pressed }, plain: { fontFamily: tone.font.body },
  under: { height: measure.space.s2, borderRadius: measure.space.s2, marginTop: measure.space.s2, backgroundColor: C.clear }, underOn: { backgroundColor: C.brass },
  saved: { minHeight: measure.target, flexDirection: 'row', alignItems: 'center', gap: measure.space.s4, paddingLeft: measure.space.s16, paddingRight: measure.space.s10, borderRadius: measure.radius.pill, backgroundColor: C.raised, borderWidth: measure.hair, borderColor: C.faint },
  savedPressed: { backgroundColor: C.raisedPressed },
});
