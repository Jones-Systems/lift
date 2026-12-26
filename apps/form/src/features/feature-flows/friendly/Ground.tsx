// The paper hill at the bottom of a screen. It holds the main action, and its crest is the path the ladybug follows from step to step.
// Three sheets of paper overlap; everything above them is clear, so the page scrolls behind the hills. The near crest is one
// function, used both to cut the paper and to say where feet stand on it.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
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
const PLANT_BOX = 34;
const PLANT_VIEW = '-17 -33 34 34';

/** Blades of grass, each cut to a point. */
const BLADES = {
  behind: 'M-1.4 1 C-2.6 -4.4 -5.6 -8.4 -9.6 -10.4 C-5.6 -9.8 -1.6 -6 -0.2 1 Z',
  ahead: 'M0.2 1 C1.4 -4.8 4.4 -8.2 8.6 -9.6 C5.2 -7 2.6 -3.4 1.4 1 Z',
  tall: 'M-1 1 C-1.4 -6 -0.6 -12 2.2 -17 C1.8 -11 1.6 -5 0.6 1 Z',
};
/** A ripe grass head: [x, y, turn] of each grain up the stem. */
const GRAINS = [[0.9, -14.6, -30], [1.2, -16, 42], [1.7, -17.6, -26], [2, -18.8, 44], [2.6, -20.4, -18], [2.9, -21.4, 42], [3.3, -22.8, 13]] as const;
const GRAIN = 'M0 0 C1 -1 0.9 -2.6 0 -3.3 C-0.9 -2.6 -1 -1 0 0 Z';
const HERBS = {
  oat: { stem: 'M0 1 C-0.4 -8 0.4 -16 3.4 -23.4', blades: ['behind', 'ahead'] },
  plantain: { stem: 'M0 1 C0.2 -6 -0.4 -12 -2.4 -17.6', blades: ['behind', 'ahead'] },
  grass: { stem: '', blades: ['behind', 'tall', 'ahead'] },
} as const;
const PLANTAIN_HEAD = 'M-1.9 -15.4 C-0.5 -16.8 -1.5 -21.4 -3.6 -23 C-4.9 -21.4 -3.9 -16.2 -1.9 -15.4 Z';
/** What stands between the step flowers: a few stems gone to seed, never evenly spaced. */
const TUFTS: readonly Readonly<{ at: number; size: number; turn: number; kind: keyof typeof HERBS }>[] = [
  { at: 0.03, size: 0.72, turn: -7, kind: 'grass' },
  { at: 0.062, size: 0.98, turn: -5, kind: 'oat' },
  { at: 0.335, size: 0.84, turn: -2, kind: 'plantain' },
  { at: 0.372, size: 0.64, turn: 5, kind: 'grass' },
  { at: 0.648, size: 0.82, turn: 6, kind: 'oat' },
  { at: 0.925, size: 0.8, turn: -8, kind: 'oat' },
  { at: 0.962, size: 0.9, turn: 4, kind: 'plantain' },
];

/** The top of a flower's stem, which its bud and its petals open from. */
const STEM = 'M0 1 C-0.6 -6 0.4 -12 1.4 -18.6';
const TIP = { x: 1.4, y: -18.6 };
const HEAD_BOX = 22;
const HEAD_VIEW = '-11 -11 22 22';
const LEAF_LEFT = 'M-0.3 -2.6 C-2.8 -5.6 -5.6 -7.4 -8.8 -7.8 C-7 -4.8 -3.8 -2.2 -0.3 -2.6 Z';
const LEAF_RIGHT = 'M0 -6.4 C1.6 -9 4 -10.8 6.8 -11.4 C5.8 -8.6 3.2 -6 0 -6.4 Z';
const BUD_TIP = 'M0 -0.6 C-1.8 -2.2 -1.4 -4.6 0 -6 C1.4 -4.6 1.8 -2.2 0 -0.6 Z';
const BUD_CUP = 'M0 0.5 C-2.1 -0.2 -2.1 -2.6 -1.2 -4 C-0.8 -3 -0.3 -2.6 0 -2.6 C0.3 -2.6 0.8 -3 1.2 -4 C2.1 -2.6 2.1 -0.2 0 0.5 Z';
/** Each flower seen from the side, back petals first, then the green cup they sit in. */
const FLOWERS: readonly Readonly<{ petals: readonly (readonly [d: string, tone: 'petal' | 'shaded'])[]; cup: string }>[] = [
  {
    petals: [
      ['M-0.6 0 C-5 0 -7 -2.8 -6.4 -5.8 C-3.6 -6.4 -0.8 -4 0 -0.4 Z', 'shaded'],
      ['M0.6 0 C5 0 7 -2.8 6.4 -5.8 C3.6 -6.4 0.8 -4 0 -0.4 Z', 'shaded'],
      ['M0 0.4 C-4.2 -0.6 -4.8 -4.6 -2.4 -6.4 C-0.8 -7 0.8 -7 2.4 -6.4 C4.8 -4.6 4.2 -0.6 0 0.4 Z', 'petal'],
    ],
    cup: 'M-1.6 -0.4 C-0.8 0.9 0.8 0.9 1.6 -0.4 C0.6 -1.3 -0.6 -1.3 -1.6 -0.4 Z',
  },
  {
    petals: [
      ['M0 0 C-3.4 -0.8 -5 -4 -4.6 -7.2 C-1.8 -8.6 1.8 -8.6 4.6 -7.2 C5 -4 3.4 -0.8 0 0 Z', 'shaded'],
      ['M0.4 0.3 C-3.8 0.6 -7.2 -2.2 -7 -6.2 C-3.6 -6.4 0.2 -4.4 1 -0.8 Z', 'petal'],
      ['M-0.6 0.4 C-1.6 -2.8 1 -5.6 7 -6.4 C7.4 -2 3.8 0.8 -0.6 0.4 Z', 'petal'],
    ],
    cup: 'M-1.2 0 C-0.6 0.9 0.6 0.9 1.2 0 C0.5 -0.8 -0.5 -0.8 -1.2 0 Z',
  },
  {
    petals: [
      ['M-0.4 -2.6 C-3.4 -3 -6 -4.4 -6.6 -6.6 L-4.6 -6.6 L-4.4 -8.6 L-2.6 -7.4 L-1.8 -9.4 L0 -7.6 L1.8 -9.4 L2.6 -7.4 L4.4 -8.6 L4.6 -6.6 L6.6 -6.6 C6 -4.4 3.4 -3 0.4 -2.6 Z', 'petal'],
      ['M-1.9 -5.4 L-1 -7 L0 -5.6 L1 -7 L1.9 -5.4 L1 -2.8 L-1 -2.8 Z', 'shaded'],
    ],
    cup: 'M0 0.4 C-2.3 -0.2 -2.2 -2.6 -1.1 -3.6 L1.1 -3.6 C2.2 -2.6 2.3 -0.2 0 0.4 Z',
  },
];

/** Turns a view about the middle of its bottom edge, where a plant stands. */
const fromBase = (box: number, turn: number, grow: number) => {
  'worklet';
  return [{ translateY: box / 2 }, { rotate: `${turn}deg` }, { scale: grow }, { translateY: -box / 2 }];
};

/** Only used once reduced motion has been ruled out. */
const loose = (name: keyof typeof hill.spring) => ({ ...hill.spring[name], reduceMotion: ReduceMotion.Never });

/** Stems lean when something lands or walks by, then come back. */
function useNod(kick: number, strength: number, reduceMotion: boolean): SharedValue<number> {
  const nod = useSharedValue(0);
  const seen = useRef(kick);
  useEffect(() => {
    if (seen.current === kick) return;
    seen.current = kick;
    if (reduceMotion) return;
    nod.value = withDelay(180, withSequence(
      withTiming(strength, timingConfig(220, false, Easing.out(Easing.quad))),
      withSpring(0, loose('nod')),
    ));
  }, [kick, nod, reduceMotion, strength]);
  return nod;
}

function Tuft({ x, y, size, turn, kind, kick, strength }: {
  x: number; y: number; size: number; turn: number; kind: keyof typeof HERBS; kick: number; strength: number;
}) {
  const reduceMotion = useReduceMotion();
  const nod = useNod(kick, strength, reduceMotion);
  const box = PLANT_BOX * size;
  const motion = useAnimatedStyle(() => ({ transform: fromBase(box, turn + nod.value, 1) }));
  const { stem, blades } = HERBS[kind];
  return (
    <Reanimated.View style={[{ position: 'absolute', left: x - box / 2, top: y - box, width: box, height: box }, motion]}>
      <Svg width={box} height={box} viewBox={PLANT_VIEW}>
        {stem ? <Path d={stem} fill="none" stroke={hill.color.leaf} strokeWidth={0.8} strokeLinecap="round" /> : null}
        {blades.map((blade) => <Path key={blade} d={BLADES[blade]} fill={hill.color.grass} />)}
        {kind === 'oat' ? GRAINS.map(([gx, gy, tilt]) => <G key={gy} x={gx} y={gy} rotation={tilt}><Path d={GRAIN} fill={hill.color.seed} /></G>) : null}
        {kind === 'plantain' ? <Path d={PLANTAIN_HEAD} fill={hill.color.seedDark} /> : null}
      </Svg>
    </Reanimated.View>
  );
}

type Bloom = 'open' | 'here' | 'bud';

/** A step's wildflower: a bud while the step is ahead; it opens as the ladybug reaches it and stays open. */
function StepFlower({ x, y, bloom, index, kick }: { x: number; y: number; bloom: Bloom; index: number; kick: number }) {
  const reduceMotion = useReduceMotion();
  const nod = useNod(kick, bloom === 'here' ? 7 : 3, reduceMotion);
  const grown = bloom === 'here' ? 1 : bloom === 'open' ? 0.9 : 0.84;
  const height = useSharedValue(grown);
  const open = useSharedValue(bloom === 'bud' ? 0 : 1);
  useEffect(() => {
    if (reduceMotion) { height.value = grown; open.value = bloom === 'bud' ? 0 : 1; return; }
    const wait = bloom === 'here' ? 260 : 0;
    height.value = withDelay(wait, withSpring(grown, loose('grow')));
    open.value = bloom === 'bud'
      ? withTiming(0, timingConfig(240, false, Easing.inOut(Easing.quad)))
      : withDelay(wait, withTiming(1, timingConfig(hill.bloomMs, false, Easing.out(Easing.cubic))));
  }, [bloom, grown, height, open, reduceMotion]);
  const plant = useAnimatedStyle(() => ({ transform: fromBase(PLANT_BOX, 2 + nod.value, height.value) }));
  const petals = useAnimatedStyle(() => ({
    opacity: Math.min(1, open.value * 4),
    // Narrow first, like a bud letting go, then as wide as it is tall.
    transform: [{ rotate: '8deg' }, { scaleX: 0.3 + open.value * 0.7 }, { scaleY: 0.62 + open.value * 0.38 }],
  }));
  const bud = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, open.value * 4), transform: [{ rotate: '8deg' }] }));
  const { petal, shaded } = hill.color.flowers[index % hill.color.flowers.length];
  const flower = FLOWERS[index % FLOWERS.length];
  const head = {
    position: 'absolute', left: (PLANT_BOX - HEAD_BOX) / 2 + TIP.x, top: PLANT_BOX - 1 + TIP.y - HEAD_BOX / 2, width: HEAD_BOX, height: HEAD_BOX,
  } as const;
  return (
    <Reanimated.View style={[{ position: 'absolute', left: x - PLANT_BOX / 2, top: y - PLANT_BOX, width: PLANT_BOX, height: PLANT_BOX }, plant]}>
      <Svg width={PLANT_BOX} height={PLANT_BOX} viewBox={PLANT_VIEW}>
        <Path d={STEM} fill="none" stroke={hill.color.leaf} strokeWidth={0.9} strokeLinecap="round" />
        <Path d={LEAF_LEFT} fill={hill.color.grass} />
        <Path d={LEAF_RIGHT} fill={hill.color.leaf} />
      </Svg>
      <Reanimated.View style={[head, bud]}>
        <Svg width={HEAD_BOX} height={HEAD_BOX} viewBox={HEAD_VIEW}>
          <Path d={BUD_TIP} fill={petal} />
          <Path d={BUD_CUP} fill={hill.color.leaf} />
        </Svg>
      </Reanimated.View>
      <Reanimated.View style={[head, petals]}>
        <Svg width={HEAD_BOX} height={HEAD_BOX} viewBox={HEAD_VIEW}>
          {flower.petals.map(([d, tone]) => (
            <Path key={d} d={d} fill={tone === 'petal' ? petal : shaded} stroke={hill.color.cut} strokeWidth={0.6} strokeLinejoin="round" />
          ))}
          <Path d={flower.cup} fill={hill.color.leaf} />
        </Svg>
      </Reanimated.View>
    </Reanimated.View>
  );
}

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
          return <Tuft key={tuft.at} x={spot.x} y={spot.y + 3} size={tuft.size} turn={tuft.turn} kind={tuft.kind} kick={kick}
            strength={(tuft.at < (here ?? 0) ? -1 : 1) * (3 + near * 7)} />;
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
