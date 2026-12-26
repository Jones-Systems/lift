// The paper hill at the bottom of a screen. It holds the main action, and its crest is the path the ladybug follows from step to step.
// Three sheets of paper overlap; everything above them is clear, so the page scrolls behind the hills. The near crest is one
// function, used both to cut the paper and to say where feet stand on it.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, ClipPath, Defs, Path } from 'react-native-svg';
import Reanimated, {
  Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill, TextCap, useFlowEnv } from '../kit';
import { flow } from '../tokens';
import { hill } from './bug-tokens';
import { friendly } from './tokens';

/** Height of the curved part above the actions. */
export const CREST_HEIGHT = 48;

/* ---------------- the crests ---------------- */

/** Heights of a crest at uneven places along it: [part of the width, points from the top, slope]. */
type Knot = readonly [number, number, number];
const NEAR: readonly Knot[] = [[0, 38, -40], [0.17, 29, -62], [0.38, 20.5, 0], [0.62, 29, 52], [0.83, 37, 6], [1, 32, -52]];
const MID: readonly Knot[] = [[0, 16, 24], [0.15, 23, 52], [0.4, 31, -10], [0.6, 19, -78], [0.77, 10, 0], [1, 25, 108]];
const FAR: readonly Knot[] = [[0, 11, -62], [0.11, 6.5, 0], [0.32, 18, 72], [0.52, 23, -22], [0.72, 17, -10], [0.92, 11, -52], [1, 6, -56]];

function crestY(knots: readonly Knot[], progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  let i = 0;
  while (i < knots.length - 2 && p > knots[i + 1][0]) i += 1;
  const [x0, y0, m0] = knots[i];
  const [x1, y1, m1] = knots[i + 1];
  const span = x1 - x0;
  const q = (p - x0) / span;
  const q2 = q * q;
  const q3 = q2 * q;
  return (2 * q3 - 3 * q2 + 1) * y0 + (q3 - 2 * q2 + q) * span * m0 + (-2 * q3 + 3 * q2) * y1 + (q3 - q2) * span * m1;
}

/** The same curve as an SVG path (each span is exactly one cubic), closed `drop` points below the crest. */
function crestPath(knots: readonly Knot[], width: number, drop: number, lift = 0): string {
  const n = (value: number) => Math.round(value * 100) / 100;
  let d = `M${-2} ${n(knots[0][1] - lift)} L0 ${n(knots[0][1] - lift)}`;
  for (let i = 0; i < knots.length - 1; i += 1) {
    const [x0, y0, m0] = knots[i];
    const [x1, y1, m1] = knots[i + 1];
    const third = (x1 - x0) / 3;
    d += ` C${n((x0 + third) * width)} ${n(y0 + m0 * third - lift)} ${n((x1 - third) * width)} ${n(y1 - m1 * third - lift)} ${n(x1 * width)} ${n(y1 - lift)}`;
  }
  return `${d} L${n(width + 2)} ${n(knots[knots.length - 1][1] - lift)} L${n(width + 2)} ${drop} L-2 ${drop} Z`;
}

/** The point on the near hill's crest at `progress` (0 left – 1 right), in the Ground's own box: feet placed there stand on the paper. */
export function crestPoint(progress: number, width: number): { x: number; y: number } {
  return { x: width * progress, y: crestY(NEAR, progress) };
}

/** Where along the crest the ladybug stops for a step (1-based). Its flower grows just ahead of it. */
export function stepProgress(step: number, steps: number): number {
  if (steps <= 1) return 0.46;
  const p = Math.min(1, Math.max(0, (step - 1) / (steps - 1)));
  return 0.15 + p * 0.63;
}

/* ---------------- what grows on it ---------------- */

/** Points from the ladybug's stop to its flower. */
const FLOWER_AHEAD = 31;
const FLOWER_BOX = 34;

const BLADES = [
  'M-1.8 1 C-3.2 -4 -6.6 -8.4 -10.4 -10.2 C-6 -10 -1.4 -6.4 1 1 Z',
  'M-1.8 1 C-2 -6 -1.4 -12 0.8 -16.4 C2.4 -11.6 2.4 -5 1.4 1 Z',
  'M-0.6 1 C0.8 -5 4.2 -9.6 8.6 -11.4 C5.8 -7.8 3.4 -3.4 2.4 1 Z',
];
const TUFTS = [
  { at: 0.055, size: 0.9, turn: -4 },
  { at: 0.345, size: 0.68, turn: -3 },
  { at: 0.64, size: 0.8, turn: 7 },
  { at: 0.945, size: 1.05, turn: 5 },
] as const;

/** Five petals round the flower's middle, each cut a little differently. */
const PETALS = [
  'M0 0 C-4.4 -1.8 -5.6 -8 0.2 -9.4 C5.4 -8.4 4.4 -2 0 0 Z',
  'M0 0 C1 -4.6 6.6 -7.4 9.4 -2.8 C9.8 2 4.4 3.4 0 0 Z',
  'M0 0 C4.6 -0.4 8.8 4 5.8 7.8 C1.8 10.4 -0.8 5 0 0 Z',
  'M0 0 C1 4.6 -2.2 9.8 -6.4 7.6 C-9.8 4.2 -4.8 0 0 0 Z',
  'M0 0 C-4 2.8 -9.8 1.2 -9 -3.4 C-7 -7.6 -1.6 -4.8 0 0 Z',
];

/** Turns a view about the middle of its bottom edge, where a plant stands. */
const fromBase = (box: number, turn: number, grow: number) => {
  'worklet';
  return [{ translateY: box / 2 }, { rotate: `${turn}deg` }, { scale: grow }, { translateY: -box / 2 }];
};

/** Only used once reduced motion has been ruled out. */
const loose = (name: keyof typeof hill.spring) => ({ ...hill.spring[name], reduceMotion: ReduceMotion.Never });

/** Grass bends when something lands or walks by, then springs back. */
function useNod(kick: number, strength: number, reduceMotion: boolean): SharedValue<number> {
  const nod = useSharedValue(0);
  const seen = useRef(kick);
  useEffect(() => {
    if (seen.current === kick) return;
    seen.current = kick;
    if (reduceMotion) return;
    nod.value = withDelay(180, withSequence(
      withTiming(strength, timingConfig(150, false)),
      withSpring(0, loose('nod')),
    ));
  }, [kick, nod, reduceMotion, strength]);
  return nod;
}

function Tuft({ x, y, size, turn, kick, strength }: { x: number; y: number; size: number; turn: number; kick: number; strength: number }) {
  const reduceMotion = useReduceMotion();
  const nod = useNod(kick, strength, reduceMotion);
  const box = FLOWER_BOX * size;
  const motion = useAnimatedStyle(() => ({ transform: fromBase(box, turn + nod.value, 1) }));
  return (
    <Reanimated.View style={[{ position: 'absolute', left: x - box / 2, top: y - box, width: box, height: box }, motion]}>
      <Svg width={box} height={box} viewBox="-17 -33 34 34">
        {BLADES.map((d) => <Path key={d} d={d} fill={hill.color.grass} />)}
      </Svg>
    </Reanimated.View>
  );
}

type Bloom = 'open' | 'here' | 'bud';

/** A step's flower: a bud while it is ahead, wide open and larger at the current step, open once it is behind. */
function StepFlower({ x, y, bloom, index, kick }: { x: number; y: number; bloom: Bloom; index: number; kick: number }) {
  const reduceMotion = useReduceMotion();
  const nod = useNod(kick, bloom === 'here' ? 14 : 5, reduceMotion);
  const grown = bloom === 'here' ? 1 : bloom === 'open' ? 0.78 : 0.72;
  const height = useSharedValue(grown);
  const open = useSharedValue(bloom === 'bud' ? 0 : 1);
  useEffect(() => {
    if (reduceMotion) { height.value = grown; open.value = bloom === 'bud' ? 0 : 1; return; }
    const wait = bloom === 'here' ? 240 : 0;
    height.value = withDelay(wait, withSpring(grown, loose('grow')));
    open.value = bloom === 'bud'
      ? withTiming(0, timingConfig(200, false, Easing.inOut(Easing.quad)))
      : withDelay(wait + 60, withSpring(1, loose('bloom')));
  }, [bloom, grown, height, open, reduceMotion]);
  const plant = useAnimatedStyle(() => ({ transform: fromBase(FLOWER_BOX, 4 + nod.value, height.value) }));
  const petals = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, open.value) * 3),
    transform: [{ rotate: `${(1 - open.value) * -70}deg` }, { scale: Math.max(0.01, open.value) }],
  }));
  const bud = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, open.value) * 3), transform: [{ scale: 1 - Math.max(0, open.value) * 0.4 }] }));
  const { petal, heart } = hill.color.flowers[index % hill.color.flowers.length];
  const head = { position: 'absolute', left: 0, top: -BLOOM_RISE, width: FLOWER_BOX, height: FLOWER_BOX } as const;
  return (
    <Reanimated.View style={[{ position: 'absolute', left: x - FLOWER_BOX / 2, top: y - FLOWER_BOX, width: FLOWER_BOX, height: FLOWER_BOX }, plant]}>
      <Svg width={FLOWER_BOX} height={FLOWER_BOX} viewBox="-17 -33 34 34">
        <Path d="M-1.2 1 C-1 -6 -1 -11 -0.8 -18 L0.8 -18 C0.9 -11 1.1 -6 1.2 1 Z" fill={hill.color.leaf} />
        <Path d="M0.4 -4 C3 -9.6 7.6 -11 10.8 -9.8 C9.4 -5.4 5 -2.8 0.4 -4 Z" fill={hill.color.leaf} />
        <Path d="M-0.4 -1.6 C-2.8 -6 -6.4 -7 -9 -6 C-7.8 -2.4 -4.4 -0.4 -0.4 -1.6 Z" fill={hill.color.grass} />
      </Svg>
      <Reanimated.View style={[head, bud]}>
        <Svg width={FLOWER_BOX} height={FLOWER_BOX} viewBox="-17 -17 34 34">
          <Path d="M0 6 C-5.4 3.4 -5 -3.4 0.2 -8 C5.2 -3.4 5.2 3.6 0 6 Z" fill={petal} stroke={hill.color.cut} strokeWidth={1.2} />
          <Path d="M0 6.4 C-4.6 5 -5.4 1.4 -5 -1.4 C-2.4 -0.8 -0.6 1 0 2.8 C0.8 0.8 2.6 -0.8 5 -1.2 C5.4 1.6 4.6 5 0 6.4 Z" fill={hill.color.grass} />
        </Svg>
      </Reanimated.View>
      <Reanimated.View style={[head, petals]}>
        <Svg width={FLOWER_BOX} height={FLOWER_BOX} viewBox="-17 -17 34 34">
          {PETALS.map((d) => <Path key={d} d={d} fill={petal} stroke={hill.color.cut} strokeWidth={1.2} strokeLinejoin="round" />)}
          <Circle cx={0} cy={0} r={3.4} fill={heart} />
        </Svg>
      </Reanimated.View>
    </Reanimated.View>
  );
}
/** How far the flower's middle sits above the middle of its box. */
const BLOOM_RISE = 2;

/* ---------------- the hill ---------------- */

/** The mist ends behind the lowest dip of the near crest, so it never shows below the paper. */
const MIST_FOOT = 40;

export function Ground({ children, step, steps, onLayout, testID }: {
  children?: ReactNode;
  /** Current step (1-based) and how many there are: small markers along the crest. Omit for none. */
  step?: number; steps?: number;
  onLayout?: (event: LayoutChangeEvent) => void; testID?: string;
}) {
  const { gutter, width: column, large } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [measured, setMeasured] = useState<number>();
  const width = measured ?? column;
  const paths = useMemo(() => ({
    far: crestPath(FAR, width, CREST_HEIGHT + 1),
    mid: crestPath(MID, width, CREST_HEIGHT + 1), midShade: crestPath(MID, width, CREST_HEIGHT + 1, 3),
    near: crestPath(NEAR, width, CREST_HEIGHT + 1), nearShade: crestPath(NEAR, width, CREST_HEIGHT + 1, 3),
  }), [width]);
  const clip = useId().replace(/[^A-Za-z0-9]/g, '');
  const marked = step !== undefined && steps !== undefined && steps > 0;
  const kick = step ?? 0;
  const here = marked ? stepProgress(step, steps) : undefined;

  return (
    <View testID={testID} style={{ paddingTop: CREST_HEIGHT }}
      onLayout={(event) => {
        const next = event.nativeEvent.layout.width;
        if (next > 0 && next !== measured) setMeasured(next);
        onLayout?.(event);
      }}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: CREST_HEIGHT }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: -hill.mist.reach, height: hill.mist.reach + MIST_FOOT }}>
          <GradientFill stops={hill.mist.stops} />
        </View>
        <View style={StyleSheet.absoluteFill}>
          <Svg width={width} height={CREST_HEIGHT} viewBox={`0 0 ${width} ${CREST_HEIGHT}`}>
            <Defs><ClipPath id={`far${clip}`}><Path d={paths.far} /></ClipPath></Defs>
            <Path d={paths.far} fill={hill.color.far} stroke={hill.color.cut} strokeWidth={hill.edge} />
            <Path d={paths.midShade} fill={hill.color.shade} fillOpacity={hill.opacity.shade} clipPath={`url(#far${clip})`} />
            <Path d={paths.mid} fill={hill.color.mid} stroke={hill.color.cut} strokeWidth={hill.edge} />
          </Svg>
        </View>
        {TUFTS.map((tuft) => {
          const spot = crestPoint(tuft.at, width);
          const near = here === undefined ? 0 : Math.max(0, 1 - Math.abs(tuft.at - here) * 1.8);
          return <Tuft key={tuft.at} x={spot.x} y={spot.y + 3} size={tuft.size} turn={tuft.turn} kick={kick} strength={(tuft.at < (here ?? 0) ? -1 : 1) * (6 + near * 18)} />;
        })}
        {marked ? Array.from({ length: steps }, (_, index) => {
          const spot = crestPoint(stepProgress(index + 1, steps) + FLOWER_AHEAD / width, width);
          return <StepFlower key={index} index={index} x={spot.x} y={spot.y + 3} kick={kick}
            bloom={index + 1 === step ? 'here' : index + 1 < step ? 'open' : 'bud'} />;
        }) : null}
        <View style={StyleSheet.absoluteFill}>
          <Svg width={width} height={CREST_HEIGHT} viewBox={`0 0 ${width} ${CREST_HEIGHT}`}>
            {/* A sheet's shade falls only on the paper behind it, never on the page. */}
            <Defs><ClipPath id={`back${clip}`}><Path d={paths.far} /><Path d={paths.mid} /></ClipPath></Defs>
            <Path d={paths.nearShade} fill={hill.color.shade} fillOpacity={hill.opacity.shade} clipPath={`url(#back${clip})`} />
            <Path d={paths.near} fill={hill.color.near} stroke={hill.color.cut} strokeWidth={hill.edge} />
          </Svg>
        </View>
      </View>
      {marked ? (
        <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of ${steps}`}
          accessibilityValue={{ min: 1, max: steps, now: step }} testID={testID ? `${testID}-steps` : undefined}
          pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: CREST_HEIGHT }} />
      ) : null}
      <View style={{
        backgroundColor: hill.color.near, paddingHorizontal: gutter,
        paddingBottom: (large ? friendly.space.tight : flow.dock.paddingBottom) + insets.bottom, gap: large ? friendly.space.hair : friendly.space.tight,
      }}>
        <TextCap.Provider value={flow.dock.textMaxScale}>{children}</TextCap.Provider>
      </View>
    </View>
  );
}
