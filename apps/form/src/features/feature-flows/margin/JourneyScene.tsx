// The note's journey: one paper landscape for sending, sent, not sure and offline. The person's phone stands on the near hill, a
// path winds over the land to a small workshop, and the ladybug carries the note along it. The scene stays mounted while the state
// changes, so the ladybug always goes on from where it is. It never shows how far a send has got, because the app cannot know: until
// there is an answer the ladybug ambles, stops to look about, and ambles on.
//
// Drawing: still land is one SVG. Everything that moves is a small view moved by transform and opacity.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence,
  withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { Ladybug, LADYBUG_RATIO, type BugMood } from '../friendly/Ladybug';
import { fadeTiming, haptic, motionSpring } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { journey } from './outcome-tokens';

export type JourneyState = 'sending' | 'sent' | 'failed' | 'offline';

const c = journey.color;
const { box, cutEdge } = journey;
const still = { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const LOOP = ReduceMotion.Never;

/* ---------------- the path ---------------- */

type Point = readonly [number, number];

/** The path's bends, from under the phone to the workshop door. */
const BENDS: readonly Point[] = [
  [70, 256], [118, 272], [160, 286], [212, 292], [262, 285], [306, 269], [334, 247], [314, 230], [266, 218], [212, 210], [173, 199], [170, 186], [192, 177],
  [240, 169], [297, 158],
];
const SAMPLES = 96;

/** Even steps along a smooth curve through the bends, so equal progress is equal walking. */
const TRAIL = (() => {
  const dense: Point[] = [];
  const at = (i: number) => BENDS[Math.min(BENDS.length - 1, Math.max(0, i))];
  for (let i = 0; i < BENDS.length - 1; i += 1) {
    const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let step = 0; step < 24; step += 1) {
      const u = step / 24;
      const mix = (k: 0 | 1) => 0.5 * (2 * b[k] + (d[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * u * u * u);
      dense.push([mix(0), mix(1)]);
    }
  }
  dense.push(BENDS[BENDS.length - 1]);
  const lengths = [0];
  for (let i = 1; i < dense.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const total = lengths[lengths.length - 1];
  const xs: number[] = [];
  const ys: number[] = [];
  const stops = BENDS.map((_, i) => lengths[Math.min(lengths.length - 1, i * 24)] / total);
  let k = 0;
  for (let i = 0; i < SAMPLES; i += 1) {
    const want = (total * i) / (SAMPLES - 1);
    while (k < lengths.length - 2 && lengths[k + 1] < want) k += 1;
    const span = lengths[k + 1] - lengths[k] || 1;
    const u = (want - lengths[k]) / span;
    xs.push(dense[k][0] + (dense[k + 1][0] - dense[k][0]) * u);
    ys.push(dense[k][1] + (dense[k + 1][1] - dense[k][1]) * u);
  }
  return { xs, ys, total, stops };
})();
/** Places along the path: beside the phone, by the signpost, and in front of the people at the workshop. */
const STOP = { phone: TRAIL.stops[1], halfway: TRAIL.stops[5] - 0.02, house: TRAIL.stops[12] - 0.012 } as const;


const FAR_Y = BENDS[12][1];
const NEAR_Y = 292;
/** 0 at the house, 1 at the front of the scene: how near a point is, for sizes. */
const nearness = (y: number) => { 'worklet'; return Math.min(1, Math.max(0, (y - FAR_Y) / (NEAR_Y - FAR_Y))); };

/** The path as a ribbon that narrows with distance. `spread` widens it and `drop` lowers it, for the paper edge under it. */
function ribbon(spread: number, drop: number): string {
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i < SAMPLES; i += 1) {
    const a = Math.max(0, i - 1);
    const b = Math.min(SAMPLES - 1, i + 1);
    const dx = TRAIL.xs[b] - TRAIL.xs[a];
    const dy = TRAIL.ys[b] - TRAIL.ys[a];
    const length = Math.hypot(dx, dy) || 1;
    // Seen at a low angle, so the ribbon is wide across the screen and thin up it.
    const half = (6.5 + 9 * nearness(TRAIL.ys[i])) + spread + Math.sin(i * 0.7) * 0.5;
    const nx = (-dy / length) * half;
    const ny = (dx / length) * half * 0.62;
    left.push(`${(TRAIL.xs[i] + nx).toFixed(1)} ${(TRAIL.ys[i] + ny + drop).toFixed(1)}`);
    right.unshift(`${(TRAIL.xs[i] - nx).toFixed(1)} ${(TRAIL.ys[i] - ny + drop).toFixed(1)}`);
  }
  return `M${left.join(' L')} L${right.join(' L')} Z`;
}
const PATH = ribbon(0, 0);
const PATH_EDGE = ribbon(0.8, 2.4);

type Spot = { x: number; y: number; size: number };

/** Where the ladybug's feet are at `p` along the path, and how big it looks there. */
function spotAt(p: number): Spot {
  'worklet';
  const { xs, ys } = TRAIL;
  const at = Math.min(1, Math.max(0, p)) * (xs.length - 1);
  const i = Math.min(xs.length - 2, Math.floor(at));
  const u = at - i;
  const x = xs[i] + (xs[i + 1] - xs[i]) * u;
  const y = ys[i] + (ys[i + 1] - ys[i]) * u;
  return { x, y, size: journey.bug.door + (journey.bug.near - journey.bug.door) * nearness(y) };
}

/* ---------------- the land ---------------- */

const EDGE = `L${box.width + box.reach} ${box.height + 4} L${-box.reach} ${box.height + 4} Z`;
const FAR = `M-260 128 C-180 92 -110 118 -40 116 C24 112 48 88 104 90 C168 92 192 128 250 122 C308 116 332 82 400 88 C480 94 520 128 650 108 ${EDGE}`;
const WHEAT = `M-260 176 C-180 140 -90 154 -24 146 C44 138 96 130 150 158 C206 186 262 196 340 200 C440 204 560 210 650 206 ${EDGE}`;
const HOUSE_HILL = `M-260 330 L30 300 C84 262 104 206 160 181 C206 161 270 147 340 147 C424 149 480 172 650 150 ${EDGE}`;
const MEADOW = `M-260 330 L98 322 C156 300 206 262 268 251 C320 242 352 232 402 214 C472 192 560 198 650 186 ${EDGE}`;
const NEAR = `M-260 204 C-180 196 -104 232 -30 233 C24 234 62 228 106 239 C160 252 204 274 252 299 C284 316 324 330 382 342 L-260 344 Z`;
/** The front hill carries the words, so it is drawn last, in the page's own colour. */
const FRONT = `M-260 322 C-160 298 -60 330 44 321 C130 313 204 304 292 314 C350 321 384 312 444 307 C522 301 600 320 650 315 ${EDGE}`;

/** One sheet of cut paper: a soft shadow on what is behind it, the sheet, a deeper band below its crest and its pale cut edge. */
function Sheet({ d, fill, band, bandDrop = 15 }: { d: string; fill: string; band?: string; bandDrop?: number }) {
  return (
    <>
      <Path d={d} fill={c.shade} opacity={journey.opacity.shadowFar} transform="translate(0 -6)" />
      <Path d={d} fill={c.shade} opacity={journey.opacity.shadowNear} transform="translate(0 -2)" />
      <Path d={d} fill={fill} stroke={c.cut} strokeWidth={cutEdge} />
      {band ? <Path d={d} fill={band} opacity={journey.opacity.band} transform={`translate(0 ${bandDrop})`} /> : null}
    </>
  );
}

const Cut = ({ d, fill }: { d: string; fill: string }) => <Path d={d} fill={fill} stroke={c.cut} strokeWidth={cutEdge} strokeLinejoin="round" />;

function RoundTree({ x, y, s = 1, warm }: { x: number; y: number; s?: number; warm?: boolean }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Ellipse cx={3} cy={0} rx={15} ry={3} fill={c.shade} opacity={journey.opacity.shadowNear} />
      <Cut d="M-3 1 C-2 -10 -2.5 -18 -2 -26 L2.4 -26 C2.5 -16 2.5 -8 4 1 Z" fill={c.trunk} />
      <Cut d="M-17 -30 C-22 -42 -13 -53 -3 -54 C8 -60 21 -49 18 -37 C21 -26 10 -17 0 -19 C-9 -16 -17 -21 -17 -30 Z" fill={warm ? c.canopyWarmDeep : c.canopyDeep} />
      <Cut d="M-13 -35 C-16 -45 -8 -52 0 -52 C9 -54 15 -46 13 -38 C13 -29 5 -25 -2 -27 C-8 -25 -13 -28 -13 -35 Z" fill={warm ? c.canopyWarm : c.canopy} />
    </G>
  );
}

function TallTree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Ellipse cx={3} cy={0} rx={11} ry={2.6} fill={c.shade} opacity={journey.opacity.shadowNear} />
      <Cut d="M-2 1 L-1.6 -14 L1.8 -14 L2.4 1 Z" fill={c.trunk} />
      <Cut d="M0 -66 C8 -54 12 -36 9 -22 C7 -11 -7 -11 -9 -22 C-12 -36 -7 -54 0 -66 Z" fill={c.leaf} />
      <Cut d="M1 -54 C5 -44 7 -32 5 -22 C3 -17 -2 -17 -2 -24 C-3 -34 -2 -46 1 -54 Z" fill={c.grass} />
    </G>
  );
}

/** The workshop's window, which two moving pieces share: the light that comes on and the person who looks out. */
const WINDOW = journey.window;

function Workshop() {
  const lines = journey.opacity.roofLine;
  return (
    <G transform="translate(328 153) scale(1.22) translate(-336 -153)">
      <Ellipse cx={336} cy={154} rx={54} ry={5} fill={c.shade} opacity={journey.opacity.shadowNear} />
      <Cut d="M348 48 L361 47 L362 76 L349 76 Z" fill={c.door} />
      <Cut d="M294 102 L373 101 L375 153 C348 155 318 155.5 292 154 Z" fill={c.wall} />
      <Path d="M366 102 L372.5 102 L374.2 152.4 L367 153 Z" fill={c.wallShade} />
      <Cut d="M280 107 C290 92 299 77 307 65 C318 61 350 60 359 64 C369 77 379 92 388 105 C358 111 308 112 280 107 Z" fill={c.roof} />
      {['M300 80 Q306 85 312 80 Q318 85 324 80 Q330 85 336 80 Q342 85 348 80 Q354 85 360 80 Q364 84 368 80',
        'M291 93 Q297 98 303 93 Q309 98 315 93 Q321 98 327 93 Q333 98 339 93 Q345 98 351 93 Q357 98 363 93 Q369 98 377 93'].map((d) => (
        <Path key={d} d={d} fill="none" stroke={c.roofDeep} strokeWidth={1.8} strokeLinecap="round" opacity={lines} />
      ))}
      <Cut d="M300 154 L300 125 C300.5 113 319 113 319.5 125 L319.5 154 Z" fill={c.door} />
      <Path d="M304 154 L304 127 C304.5 118.5 315 118.5 315.5 127 L315.5 154 Z" fill={c.doorDeep} />
      <Circle cx={313} cy={137} r={1.7} fill={c.sun} />
      {/* A paper barbell on the roof: this is where the app is made. */}
      <Circle cx={334} cy={86} r={11} fill={c.wall} stroke={c.cut} strokeWidth={cutEdge} />
      <Path d="M327.5 86 H340.500" stroke={c.ink} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M328.2 82 V90 M339.8 82 V90" stroke={c.ink} strokeWidth={3} strokeLinecap="round" />
    </G>
  );
}

function Signpost() {
  return (
    <G transform="translate(366 246)">
      <Ellipse cx={2} cy={0} rx={9} ry={2.4} fill={c.shade} opacity={journey.opacity.shadowNear} />
      <Cut d="M-2 1 L-1.7 -42 L2 -42 L2.6 1 Z" fill={c.woodDeep} />
      <Cut d="M-22 -36 L6 -38 L6 -27 L-21 -25 L-26 -30.5 Z" fill={c.wood} />
      <Cut d="M-7 -23 L17 -21.5 L22 -16 L16.5 -11 L-7 -12.5 Z" fill={c.wood} />
    </G>
  );
}

/** Small cut tufts, scattered but fixed. */
const TUFTS: readonly (readonly [number, number, number])[] = [
  [24, 274, 1], [186, 268, 0.9], [138, 304, 1.1], [286, 304, 0.9], [252, 262, 0.8], [372, 288, 1], [160, 236, 0.7], [246, 190, 0.7], [128, 172, 0.6], [40, 166, 0.6],
  [-60, 260, 1], [-120, 230, 0.9], [440, 240, 1], [500, 215, 0.9], [470, 285, 1.1],
];

/** Where a scene unit lands on screen: `ox`, `oy` is the box's corner in points. */
type Frame = { scale: number; ox: number; oy: number };
const viewOf = (f: Frame, width: number, height: number) => `${-f.ox / f.scale} ${-f.oy / f.scale} ${width / f.scale} ${height / f.scale}`;

function Land({ f, width, height }: { f: Frame; width: number; height: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} viewBox={viewOf(f, width, height)}>
        <Defs>
          <ClipPath id={`${id}-house`}><Path d={HOUSE_HILL} /></ClipPath>
          <ClipPath id={`${id}-meadow`}><Path d={MEADOW} /></ClipPath>
          <ClipPath id={`${id}-near`}><Path d={NEAR} /></ClipPath>
        </Defs>
        <Sheet d={FAR} fill={c.far} band={c.farDeep} bandDrop={20} />
        <Sheet d={WHEAT} fill={c.wheat} band={c.wheatDeep} bandDrop={22} />
        <RoundTree x={116} y={151} s={0.78} warm />
        <RoundTree x={143} y={160} s={0.62} />
        <RoundTree x={-70} y={156} s={0.9} />
        <TallTree x={-104} y={158} s={0.8} />
        <Sheet d={HOUSE_HILL} fill={c.houseHill} band={c.houseHillDeep} />
        <TallTree x={232} y={158} s={0.86} />
        <TallTree x={410} y={152} s={1} />
        <RoundTree x={452} y={158} s={1} />
        <G clipPath={`url(#${id}-house)`}><Path d={PATH_EDGE} fill={c.pathEdge} /><Path d={PATH} fill={c.path} /></G>
        <Workshop />
        <Rect x={WINDOW.x - 3.5} y={WINDOW.y - 3.5} width={WINDOW.width + 7} height={WINDOW.height + 7} rx={6} fill={c.frame} />
        <Rect x={WINDOW.x} y={WINDOW.y} width={WINDOW.width} height={WINDOW.height} rx={3} fill={c.glass} />
        <Path d="M322 104 L334 104 L324 136 L320 136 L320 110 Z" fill={c.frame} opacity={journey.opacity.pane} />
        {[322, 331, 341, 351, 358].map((x, i) => <Circle key={x} cx={x} cy={139 - (i % 2) * 2} r={3.4} fill={i % 2 ? c.sun : c.roof} stroke={c.cut} strokeWidth={0.8} />)}
        <Cut d="M317 140 L362 140 L360 148 L319 148 Z" fill={c.wood} />
        <Cut d="M364 156 C360 146 366 139 373 141 C377 133 389 136 388 144 C394 147 393 156 388 157 Z" fill={c.canopyDeep} />
        <Sheet d={MEADOW} fill={c.meadow} band={c.meadowDeep} />
        <Signpost />
        <RoundTree x={490} y={222} s={1.2} warm />
        <G clipPath={`url(#${id}-meadow)`}><Path d={PATH_EDGE} fill={c.pathEdge} /><Path d={PATH} fill={c.path} /></G>
        <Sheet d={NEAR} fill={c.near} band={c.nearDeep} bandDrop={18} />
        <G clipPath={`url(#${id}-near)`}><Path d={PATH_EDGE} fill={c.pathEdge} /><Path d={PATH} fill={c.path} /></G>
        <RoundTree x={-52} y={250} s={1.35} />
        {TUFTS.map(([x, y, s]) => (
          <Path key={`${x}-${y}`} d="M-6 0 C-6 -5 -8 -7 -9 -9 C-5 -8 -4 -5 -3 -2 C-3 -7 -1 -11 1 -13 C1 -9 1 -5 1 -2 C3 -6 6 -8 9 -8 C6 -5 5 -3 5 0 Z"
            transform={`translate(${x} ${y}) scale(${s})`} fill={c.grass} opacity={journey.opacity.band} />
        ))}
      </Svg>
    </View>
  );
}

/** The hill in front of everything, in the colour of the page below it, so land and words are one piece of paper. */
function FrontHill({ f, width, height, color }: { f: Frame; width: number; height: number; color: string }) {
  return (
    <View style={[StyleSheet.absoluteFill, s.noTouch]}>
      <Svg width={width} height={height} viewBox={viewOf(f, width, height)}>
        <Sheet d={FRONT} fill={color} />
      </Svg>
    </View>
  );
}

function Sky({ stops, id }: { stops: readonly [string, string, string]; id: string }) {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={stops[0]} /><Stop offset="0.36" stopColor={stops[1]} /><Stop offset="0.66" stopColor={stops[2]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/* ---------------- pieces that move ---------------- */

/** Places a drawing of `w` by `h` scene units with its top left at `x`, `y`. */
const placed = (f: Frame, x: number, y: number, w: number, h: number) => ({
  position: 'absolute' as const, left: f.ox + x * f.scale, top: f.oy + y * f.scale, width: w * f.scale, height: h * f.scale,
});

function Phone({ f }: { f: Frame }) {
  return (
    <View style={placed(f, 16, 128, 92, 140)}>
      <Svg width="100%" height="100%" viewBox="16 128 92 140">
        <Ellipse cx={64} cy={258} rx={36} ry={6} fill={c.shade} opacity={journey.opacity.shadowNear + journey.opacity.shadowFar} />
        <Cut d="M70 252 L92 256 L82 214 Z" fill={c.woodDeep} />
        <G transform="rotate(-6 60 256)">
          <Rect x={29} y={141} width={64} height={116} rx={13} fill={c.shade} opacity={journey.opacity.shadowNear} transform="translate(3 2)" />
          <Rect x={28} y={140} width={64} height={116} rx={13} fill={c.phone} stroke={c.cut} strokeWidth={cutEdge} />
          <Rect x={32.5} y={145} width={55} height={106} rx={9} fill={c.phoneScreen} />
          <Path d="M32.5 154 a9 9 0 0 1 9 -9 h37 a9 9 0 0 1 9 9 v31 h-55 Z" fill={c.phoneHeader} />
          {/* The screen the note is about, in miniature: figure, sets, button. */}
          <Circle cx={60} cy={158} r={4} fill={c.trunk} />
          <Path d="M55.5 163 C58 161.5 62 161.5 64.5 163 L65.5 173 L54.5 173 Z" fill={c.sun} />
          <Path d="M54.5 173 L65.5 173 L67 182 L62 182 L60 176 L58 182 L53 182 Z" fill={c.door} />
          <Rect x={37} y={190} width={46} height={12} rx={6} fill={c.phoneCard} />
          <Rect x={37} y={205} width={46} height={12} rx={6} fill={c.phoneCard} />
          <Circle cx={44} cy={196} r={3} fill={c.grass} /><Circle cx={44} cy={211} r={3} fill={c.canopy} />
          <Rect x={51} y={194.5} width={22} height={3} rx={1.5} fill={c.canopy} /><Rect x={51} y={209.5} width={16} height={3} rx={1.5} fill={c.canopy} />
          <Rect x={37} y={226} width={46} height={16} rx={8} fill={c.leaf} />
        </G>
      </Svg>
    </View>
  );
}

const NOTE = journey.letter;

/** The sheet the person wrote: it slides up out of the phone, folds in half toward us and hops onto the ladybug's back. */
function Letter({ f, fold, shown }: { f: Frame; fold: SharedValue<number>; shown: SharedValue<number> }) {
  const w = NOTE.width * f.scale;
  const h = NOTE.height * f.scale;
  const start = { x: 42, y: 158 };
  const back = spotAt(STOP.phone);
  const body = useAnimatedStyle(() => {
    const rise = Math.min(1, fold.value);
    const hop = Math.min(1, Math.max(0, fold.value - 2));
    // The folded half sits low in the sheet's box, so aim that half at the ladybug's back.
    const tx = back.x - 4 - (start.x + NOTE.width / 2);
    const ty = back.y - back.size * 0.72 - (start.y + NOTE.height * 0.75);
    return {
      opacity: shown.value * Math.min(1, fold.value * 5),
      transform: [
        { translateX: tx * hop * f.scale },
        { translateY: ((-52 * rise) * (1 - hop) + ty * hop - Math.sin(Math.PI * hop) * 34) * f.scale },
        { rotate: `${-6 + hop * 14}deg` },
        { scale: 0.7 + 0.3 * rise - hop * 0.45 },
      ],
    };
  });
  const flap = useAnimatedStyle(() => ({
    transform: [{ perspective: 500 }, { translateY: h / 4 }, { rotateX: `${-178 * Math.min(1, Math.max(0, fold.value - 1))}deg` }, { translateY: -h / 4 }],
  }));
  return (
    <Reanimated.View style={[placed(f, start.x, start.y, NOTE.width, NOTE.height), body]}>
      <View style={[s.lowerHalf, { height: h / 2 }]}>
        <Svg width={w} height={h / 2} viewBox="0 26 40 26">
          <Path d="M1 26 L39 26 L39 47 Q39 51 35 51 L5 51 Q1 51 1 47 Z" fill={c.note} stroke={c.noteFold} strokeWidth={1} />
          <Path d="M8 33 H31 M8 40 H25" stroke={c.noteLine} strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      </View>
      <Reanimated.View style={[s.upperHalf, { height: h / 2 }, flap]}>
        <Svg width={w} height={h / 2} viewBox="0 0 40 26">
          <Path d="M1 26 L39 26 L39 5 Q39 1 35 1 L5 1 Q1 1 1 5 Z" fill={c.note} stroke={c.noteFold} strokeWidth={1} />
          <Circle cx={11} cy={10} r={4} fill={c.noteMark} /><Path d="M20 10 H32 M8 20 H32" stroke={c.noteLine} strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      </Reanimated.View>
    </Reanimated.View>
  );
}

function FoldedNote({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 0.76} viewBox="0 0 25 19">
      <Path d="M1.5 3 Q1.5 1.5 3 1.5 L22 1.5 Q23.5 1.5 23.5 3 L23.5 16 Q23.5 17.5 22 17.5 L3 17.5 Q1.5 17.5 1.5 16 Z" fill={c.note} stroke={c.noteFold} strokeWidth={1} />
      <Path d="M2 3 L12.5 11 L23 3" fill="none" stroke={c.noteLine} strokeWidth={1.6} strokeLinejoin="round" />
      <Circle cx={12.5} cy={11} r={2.6} fill={c.noteMark} />
    </Svg>
  );
}

type Look = { shirt: string; legs: string; skin: string; hair: string; shape: 'bun' | 'curls' | 'short'; apron?: string };
const PEOPLE: readonly Look[] = [
  { shirt: c.sun, legs: c.door, skin: c.trunk, hair: '#3a2a26', shape: 'curls' },
  { shirt: c.canopyDeep, legs: c.ink, skin: '#f0bfa0', hair: '#d9dee0', shape: 'bun', apron: c.wall },
  { shirt: c.roof, legs: c.ink, skin: '#da8c72', hair: '#5a3423', shape: 'short' },
];
const PERSON = journey.person;
const HAIR: Record<Look['shape'], string> = {
  bun: 'M15 13 C13 1 35 1 33 13 C30 7.5 18 7.5 15 13 Z M20.5 1.5 a3.7 3.7 0 1 1 7 0 Z',
  curls: 'M14.5 13 C11 9 14 4.5 17.5 4.5 C18.5 1 24 0.5 26 2.5 C30 1 33.5 4 32.8 7.5 C35.5 9.5 34.5 13 33.2 13.5 C32 9.5 29 8 24 8.2 C19 8 16 9.5 14.5 13 Z',
  short: 'M15 12 C13.5 2 29 -0.5 32.5 6.5 C33.8 9 33.5 11.5 33 13 C31 9.5 28 9.5 25 8.5 C21 10.5 17.5 9 15 12 Z',
};

/** One of the people who build the app. `cheer` raises the arms; `wag` waves them. */
function Person({ f, x, y, size, look, cheer, wag, held, reach = 0, delay = 0 }: {
  f: Frame; x: number; y: number; size: number; look: Look; cheer: SharedValue<number>; wag: SharedValue<number>;
  /** 1 while this person holds the note, in the hand nearer the path. */
  held?: SharedValue<number>;
  /** How far the near arm is held out while waiting, in degrees. */
  reach?: number;
  /** Which way this one leads with the wave, so the group is never in step. */
  delay?: number;
}) {
  const k = f.scale * size;
  const w = PERSON.width * size;
  const h = PERSON.height * size;
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.abs(Math.sin((wag.value + delay) * Math.PI)) * 4 * k * Math.min(1, Math.abs(wag.value) * 4) }] }));
  const near = useAnimatedStyle(() => ({ transform: [{ rotate: `${10 + reach + cheer.value * (138 - reach) + Math.sin((wag.value + delay) * Math.PI * 2) * 15}deg` }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ rotate: `${-10 - cheer.value * (held ? 34 : 128) - Math.sin((wag.value + delay) * Math.PI * 2 + 0.8) * 15}deg` }] }));
  const note = useAnimatedStyle(() => ({ opacity: held ? held.value : 0 }));
  const armBox = PERSON.arm * 2 * k;
  const arm = (
    <Svg width={armBox} height={armBox} viewBox="-25 -25 50 50">
      <Circle cx={0} cy={18.5} r={3.5} fill={look.skin} stroke={c.cut} strokeWidth={cutEdge} />
      <Path d="M-3.2 0 C-3.3 7 -3 12 -2.8 16 L2.8 16 C3 12 3.3 7 3.2 0 C2 -3.2 -2 -3.2 -3.2 0 Z" fill={look.shirt} stroke={c.cut} strokeWidth={cutEdge} strokeLinejoin="round" />
    </Svg>
  );
  const shoulder = (sx: number) => ({ position: 'absolute' as const, left: (sx - PERSON.arm) * k, top: (28 - PERSON.arm) * k, width: armBox, height: armBox });
  return (
    <Reanimated.View style={[placed(f, x - w / 2, y - h, w, h), hop]}>
      <Reanimated.View style={[shoulder(32), far]}>{arm}</Reanimated.View>
      <Svg width={w * f.scale} height={h * f.scale} viewBox={`0 0 ${PERSON.width} ${PERSON.height}`}>
        <Path d="M16.5 45 L23.3 45 L22.8 65 L17.3 65 Z M24.7 45 L31.5 45 L30.7 65 L25.2 65 Z" fill={look.legs} stroke={c.cut} strokeWidth={cutEdge} strokeLinejoin="round" />
        <Path d="M14 68.5 C14 64 18 63.5 23 64 L23 68.5 Z M25 68.5 L25 64 C30 63.5 34 64 34 68.5 Z" fill={c.ink} />
        <Path d="M15.5 25.5 C18 21.5 30 21.5 32.5 25.5 C34.5 33 34.5 42 33.5 49 L14.5 49 C13.5 42 13.5 33 15.5 25.5 Z" fill={look.shirt} stroke={c.cut} strokeWidth={cutEdge} />
        {look.apron ? <Path d="M19.5 30 L28.5 30 L31 34 L31.5 50.5 L16.5 50.5 L17 34 Z" fill={look.apron} /> : null}
        {look.apron ? <Path d="M20 40 h8 v5 h-8 Z" fill={c.wallShade} /> : null}
        <Circle cx={24} cy={13.5} r={9} fill={look.skin} stroke={c.cut} strokeWidth={cutEdge} />
        <Path d={HAIR[look.shape]} fill={look.hair} />
        <Circle cx={20.7} cy={14.5} r={1.15} fill={c.ink} /><Circle cx={27.3} cy={14.5} r={1.15} fill={c.ink} />
        <Path d="M20.8 17.8 Q24 20.8 27.2 17.8" fill="none" stroke={c.ink} strokeWidth={1.3} strokeLinecap="round" />
      </Svg>
      <Reanimated.View style={[shoulder(16), near]}>
        {arm}
        {held ? <Reanimated.View style={[s.inHand, { left: (PERSON.arm - 9) * k, top: (PERSON.arm + 15) * k }, note]}><FoldedNote size={18 * k} /></Reanimated.View> : null}
      </Reanimated.View>
    </Reanimated.View>
  );
}

/** The light in the workshop window, and the person who comes to it. */
function LitWindow({ f, lit, cheer, wag }: { f: Frame; lit: SharedValue<number>; cheer: SharedValue<number>; wag: SharedValue<number> }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const glow = useAnimatedStyle(() => ({ opacity: lit.value * journey.opacity.glow, transform: [{ scale: 0.7 + 0.3 * lit.value }] }));
  const pane = useAnimatedStyle(() => ({ opacity: lit.value }));
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - cheer.value) * 30 * f.scale }] }));
  const inside: Frame = { scale: f.scale, ox: 0, oy: 0 };
  return (
    <>
      <Reanimated.View style={[placed(f, WINDOW.x - 30, WINDOW.y - 30, WINDOW.width + 60, WINDOW.height + 60), glow]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c.glow} stopOpacity="0.95" /><Stop offset="0.45" stopColor={c.glow} stopOpacity="0.5" /><Stop offset="1" stopColor={c.glow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill={`url(#${id}-glow)`} />
        </Svg>
      </Reanimated.View>
      <View style={[placed(f, WINDOW.x, WINDOW.y, WINDOW.width, WINDOW.height), s.window]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, s.lit, pane]} />
        <Reanimated.View style={[StyleSheet.absoluteFill, up]}>
          <Person f={inside} x={WINDOW.width / 2} y={53} size={0.72} look={PEOPLE[2]} cheer={cheer} wag={wag} delay={0.35} />
        </Reanimated.View>
      </View>
    </>
  );
}

const FLOWERS: readonly { x: number; y: number; s: number; color: string }[] = [
  { x: 164, y: 268, s: 1.05, color: c.roof }, { x: 184, y: 311, s: 1.2, color: c.sun }, { x: 232, y: 272, s: 1, color: c.frame },
  { x: 340, y: 292, s: 1.15, color: c.roof }, { x: 352, y: 296, s: 0.9, color: c.sun }, { x: 286, y: 209, s: 0.74, color: c.sun }, { x: 240, y: 228, s: 0.85, color: c.frame },
  { x: 154, y: 210, s: 0.78, color: c.roof },
];

export function FlowerArt({ color }: { color: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 18 28">
      <Path d="M9 28 C8.5 21 8.8 15 9.2 10" fill="none" stroke={c.leaf} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M9 23 C5 23 3 20 2.5 17 C6 17.5 8.5 19 9 23 Z M9 21 C12 21 14.5 18.5 15 15.5 C11.5 16 9.5 17.5 9 21 Z" fill={c.grass} />
      {[0, 72, 144, 216, 288].map((turn) => <Ellipse key={turn} cx={9} cy={4.3} rx={2.9} ry={3.6} fill={color} transform={`rotate(${turn} 9 8.2)`} />)}
      <Circle cx={9} cy={8.2} r={2.3} fill={color === c.sun ? c.roof : c.sun} />
    </Svg>
  );
}

/** A cut flower beside the path. It leans out of the ladybug's way as it goes by and swings back up behind it. */
function Flower({ f, x, y, s: size, color, bug }: { f: Frame; x: number; y: number; s: number; color: string; bug: SharedValue<Spot> }) {
  const w = 18 * size;
  const h = 28 * size;
  const lean = useAnimatedStyle(() => {
    const dx = (x - bug.value.x) / 30;
    const dy = (y - bug.value.y) / 26;
    const push = dx * Math.exp(-(dx * dx + dy * dy)) * 62;
    return { transform: [{ translateY: (h / 2) * f.scale }, { rotate: `${push}deg` }, { translateY: (-h / 2) * f.scale }] };
  });
  return (
    <Reanimated.View style={[placed(f, x - w / 2, y - h, w, h), lean]}>
      <FlowerArt color={color} />
    </Reanimated.View>
  );
}

/** Petals and leaves that lift off the hill once when the note arrives, then settle out of sight. */
function Petal({ f, index, burst }: { f: Frame; index: number; burst: SharedValue<number> }) {
  const count = journey.petals.length;
  const side = index % 2 ? 1 : -1;
  const from = { x: 196 + ((index * 37) % 120), y: 160 + ((index * 23) % 22) };
  const drift = side * (18 + ((index * 29) % 62));
  const height = 74 + ((index * 41) % 66);
  const size = 9 + (index % 3) * 2;
  const late = (index / count) * 0.22;
  const float = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (burst.value - late) / (1 - late)));
    const up = 1 - (1 - u) * (1 - u) * (1 - u);
    return {
      opacity: u <= 0 || u >= 1 ? 0 : Math.min(1, u * 8) * Math.min(1, (1 - u) * 3.4),
      transform: [
        { translateX: (drift * up + Math.sin(u * 9 + index) * 7) * f.scale }, { translateY: (-height * up + 46 * u * u) * f.scale },
        { rotate: `${index * 40 + side * u * 300}deg` }, { scaleY: 0.35 + 0.65 * Math.abs(Math.cos(u * 8 + index)) },
      ],
    };
  });
  return (
    <Reanimated.View style={[placed(f, from.x, from.y, size, size), float]}>
      <Svg width="100%" height="100%" viewBox="0 0 12 12"><Path d="M1 11 C0 4 5 0 11 1 C12 7 8 12 1 11 Z" fill={journey.petals[index]} stroke={c.cut} strokeWidth={0.8} /></Svg>
    </Reanimated.View>
  );
}

function Cloud({ over }: { over?: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 52">
      <Path d="M14 46 C2 46 0 31 12 29 C10 17 26 10 34 18 C39 3 62 3 66 17 C78 11 91 20 87 31 C99 33 97 47 85 47 Z" fill={c.shade} opacity={journey.opacity.shadowNear} transform="translate(2 3)" />
      <Path d="M14 46 C2 46 0 31 12 29 C10 17 26 10 34 18 C39 3 62 3 66 17 C78 11 91 20 87 31 C99 33 97 47 85 47 Z" fill={over ? c.cloudOverDeep : c.cloudShade} />
      <Path d="M20 43 C10 43 9 32 19 31 C18 22 31 17 37 25 C42 12 59 13 62 24 C72 19 82 26 78 35 C86 37 84 44 76 44 Z" fill={over ? c.cloudOver : c.cloud} />
    </Svg>
  );
}

/* ---------------- the scene ---------------- */

/** Where the ladybug ambles while there is no answer yet, and how it stands at each stop. It never comes to the house on its own. */
const AMBLE: readonly { to: number; rest: BugMood }[] = [
  { to: 0.26, rest: 'idle' }, { to: STOP.halfway, rest: 'search' }, { to: 0.62, rest: 'idle' }, { to: 0.5, rest: 'search' },
];

export function JourneyScene({ state, width, height, ground, testID }: {
  state: JourneyState; width: number; height: number;
  /** The colour of the page under the scene. */
  ground: string; testID?: string;
}) {
  const reduce = useReduceMotion();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const arrived = state === 'sent';

  const scale = Math.min(width / box.width, height / (box.height - journey.skyCrop));
  const top = box.height - height / scale;
  const f = useMemo<Frame>(() => ({ scale, ox: (width - box.width * scale) / 2, oy: -top * scale }), [scale, width, top]);

  // The ladybug is either on the path at `p`, or in the air between `from` and the path at `goal`.
  const place = state === 'sent' ? STOP.house : state === 'failed' ? STOP.halfway : STOP.phone;
  const p = useSharedValue(reduce && state === 'sending' ? AMBLE[0].to : place);
  const goal = useSharedValue(place);
  const from = useSharedValue<Spot>(spotAt(place));
  const air = useSharedValue(-1);
  const turn = useSharedValue(1);
  const heading = useSharedValue(1);

  const fold = useSharedValue(0);
  const sheet = useSharedValue(0);
  const pillow = useSharedValue(state === 'offline' ? 1 : 0);
  const slip = useSharedValue(0);
  const held = useSharedValue(arrived ? 1 : 0);
  const lit = useSharedValue(arrived && reduce ? 1 : 0);
  const cheer = useSharedValue(arrived && reduce ? 1 : 0);
  const wag = useSharedValue(0);
  const burst = useSharedValue(0);
  const early = useSharedValue(state === 'offline' ? 1 : 0);
  const drift = useSharedValue(reduce ? 1 : 0);
  const appear = useSharedValue(1);

  const [mood, setMood] = useState<BugMood>(state === 'offline' ? 'nap' : state === 'failed' ? 'puzzled' : 'idle');
  const [carrying, setCarrying] = useState(state === 'failed' || (state === 'sending' && reduce));
  const [petals, setPetals] = useState(false);
  const before = useRef<JourneyState | null>(null);
  const spot = useRef<number>(place);

  const bug = useDerivedValue<Spot>(() => {
    if (air.value < 0) return spotAt(p.value);
    const to = spotAt(goal.value);
    const a = from.value;
    const u = air.value;
    return { x: a.x + (to.x - a.x) * u, y: a.y + (to.y - a.y) * u, size: a.size + (to.size - a.size) * u };
  });
  const lift = useDerivedValue(() => (air.value < 0 ? 0 : Math.sin(Math.PI * air.value) * (34 + Math.hypot(spotAt(goal.value).x - from.value.x, spotAt(goal.value).y - from.value.y) * 0.24)));

  // On foot it faces the way the path goes, turning like a card. A flight picks its own side (see `fly`).
  useAnimatedReaction(() => bug.value.x, (x, last) => {
    if (last === null || air.value >= 0 || Math.abs(x - last) < 0.12) return;
    const next = x > last ? 1 : -1;
    if (next === heading.value) return;
    heading.value = next;
    turn.value = withTiming(next, { duration: journey.ms.turn, reduceMotion: LOOP });
  });

  useEffect(() => {
    const last = before.current;
    before.current = state;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, run: () => void) => { timers.push(setTimeout(run, ms)); };
    const stop = () => { for (const timer of timers) clearTimeout(timer); };
    const fade = fadeTiming(reduce, journey.ms.early);
    early.value = withTiming(state === 'offline' ? 1 : 0, fade);

    if (reduce) {
      // Calm version: the ladybug is simply in its new place, after one short fade.
      const at = state === 'sending' ? (last === 'failed' ? STOP.halfway : AMBLE[0].to) : place;
      if (last !== null && last !== state) { appear.value = 0; appear.value = withTiming(1, fade); }
      air.value = -1; p.value = at; spot.current = at; turn.value = 1; heading.value = 1; sheet.value = 0; wag.value = 0;
      pillow.value = state === 'offline' ? 1 : 0;
      held.value = state === 'sent' ? 1 : 0; slip.value = 0;
      lit.value = withTiming(state === 'sent' ? 1 : 0, fade); cheer.value = state === 'sent' ? 1 : 0;
      setCarrying(state === 'sending' || state === 'failed');
      setMood(state === 'offline' ? 'nap' : state === 'failed' ? 'puzzled' : state === 'sent' ? 'cheer' : 'idle');
      return stop;
    }

    const look = (way: 1 | -1) => {
      if (heading.value === way) return;
      heading.value = way;
      turn.value = withTiming(way, { duration: journey.ms.turn, reduceMotion: LOOP });
    };
    const pick = () => { sheet.value = 0; pillow.value = 0; setCarrying(true); };
    /** Along the path, at walking pace. */
    const walk = (to: number, then: () => void) => {
      const ms = (Math.abs(to - spot.current) * TRAIL.total * 1000) / journey.pace;
      setMood('walk');
      p.value = withTiming(to, { duration: ms, easing: Easing.bezier(0.3, 0.1, 0.7, 0.9), reduceMotion: LOOP });
      later(ms, () => { spot.current = to; then(); });
    };
    /** Through the air, from wherever it is this moment. */
    const fly = (to: number, then: () => void) => {
      const a = bug.value;
      const b = spotAt(to);
      const ms = journey.ms.flightBase + journey.ms.flightPer * Math.min(1, Math.hypot(b.x - a.x, b.y - a.y) / 200);
      from.value = { x: a.x, y: a.y, size: a.size };
      goal.value = to;
      cancelAnimation(p);
      setMood('fly');
      air.value = 0;
      air.value = withTiming(1, { duration: ms, easing: Easing.bezier(0.45, 0.05, 0.35, 1), reduceMotion: LOOP }, (done) => {
        'worklet';
        if (done) { p.value = to; air.value = -1; }
      });
      // A nearly upright flight keeps the side it had.
      if (Math.abs(b.x - a.x) > 24) look(b.x > a.x ? 1 : -1);
      spot.current = to;
      later(ms, () => { look(1); then(); });
    };
    const amble = (index: number) => {
      const leg = AMBLE[index % AMBLE.length];
      walk(leg.to, () => { setMood(leg.rest); later(journey.ms.pause, () => amble(index + 1)); });
    };
    const welcome = () => {
      setMood('idle');
      setCarrying(false);
      slip.value = 0;
      slip.value = withTiming(1, { duration: journey.ms.hand, easing: Easing.inOut(Easing.quad), reduceMotion: LOOP }, (done) => {
        'worklet';
        if (done) { held.value = 1; slip.value = 0; }
      });
      later(journey.ms.hand, () => {
        haptic('success');
        setMood('cheer');
        setPetals(true);
        lit.value = withSequence(withTiming(1, { duration: 140, reduceMotion: LOOP }), withTiming(0.7, { duration: 80, reduceMotion: LOOP }), withTiming(1, { duration: 200, reduceMotion: LOOP }));
        cheer.value = withSpring(1, { ...motionSpring.lively, reduceMotion: LOOP });
        wag.value = 0;
        wag.value = withDelay(120, withTiming(3, { duration: journey.ms.settle, easing: Easing.out(Easing.quad), reduceMotion: LOOP }));
        burst.value = 0;
        burst.value = withTiming(1, { duration: journey.ms.burst, easing: Easing.linear, reduceMotion: LOOP });
        later(journey.ms.settle, () => setMood('idle'));
        later(journey.ms.burst, () => setPetals(false));
      });
    };

    if (last === null) drift.value = withTiming(1, { duration: journey.ms.drift, easing: Easing.out(Easing.quad), reduceMotion: LOOP });
    if (state !== 'sent' && last === 'sent') {
      held.value = 0;
      cheer.value = withTiming(0, { duration: 200, reduceMotion: LOOP });
      lit.value = withTiming(0, { duration: 200, reduceMotion: LOOP });
    }

    if (state === 'sending') {
      if (last === 'failed') { pick(); amble(2); }
      else if (last === 'offline') {
        setMood('idle');
        pillow.value = withTiming(0, { duration: journey.ms.wake, easing: Easing.in(Easing.quad), reduceMotion: LOOP });
        later(journey.ms.wake, () => { pick(); amble(0); });
      } else {
        fold.value = 0;
        sheet.value = 1;
        fold.value = withSequence(
          withTiming(1, { duration: journey.ms.rise, easing: Easing.out(Easing.quad), reduceMotion: LOOP }),
          withTiming(2, { duration: journey.ms.fold, easing: Easing.inOut(Easing.quad), reduceMotion: LOOP }),
          withTiming(3, { duration: journey.ms.hop, easing: Easing.in(Easing.quad), reduceMotion: LOOP }),
        );
        later(journey.ms.rise + journey.ms.fold + journey.ms.hop, () => { pick(); amble(0); });
      }
    } else if (state === 'sent') {
      if (last === null) {
        held.value = 0;
        setCarrying(true);
        later(journey.ms.hop, welcome);
      } else { pick(); held.value = 0; fly(STOP.house, welcome); }
    } else if (state === 'failed') {
      pick();
      if (last !== null) fly(STOP.halfway, () => setMood('puzzled'));
    } else {
      sheet.value = 0;
      setCarrying(false);
      if (last === null) { pillow.value = 1; setMood('nap'); }
      else fly(STOP.phone, () => { pillow.value = withTiming(1, { duration: 200, reduceMotion: LOOP }); setMood('nap'); });
    }
    return stop;
    // Every shared value here is stable; only a new state or motion setting moves the ladybug.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, reduce]);

  useEffect(() => () => { for (const value of [p, air, fold, burst, wag, drift, early]) cancelAnimation(value); }, [air, burst, drift, early, fold, p, wag]);

  /* ---- styles that follow the shared values ---- */

  const bugBox = journey.bug.near;
  const bugStyle = useAnimatedStyle(() => {
    const at = bug.value;
    const grow = at.size / bugBox;
    return {
      opacity: appear.value,
      transform: [
        { translateX: f.ox + (at.x - bugBox / 2) * f.scale }, { translateY: f.oy + (at.y - lift.value - bugBox * LADYBUG_RATIO) * f.scale },
        // Feet stay on the path while it shrinks with distance.
        { translateY: (bugBox * LADYBUG_RATIO * f.scale * (1 - grow)) / 2 },
        { scaleX: grow * (Math.abs(turn.value) < 0.12 ? 0.12 : turn.value) }, { scaleY: grow },
      ],
    };
  });
  const shadowStyle = useAnimatedStyle(() => {
    const at = bug.value;
    const high = Math.min(1, lift.value / 70);
    return {
      opacity: appear.value * (1 - high * 0.6),
      transform: [
        { translateX: f.ox + (at.x - bugBox / 2) * f.scale }, { translateY: f.oy + (at.y - bugBox * journey.bug.shadowRatio * 0.6) * f.scale },
        { scale: (at.size / bugBox) * (1 - high * 0.45) },
      ],
    };
  });
  const sunRest = top + (100 - top) * 0.42;
  const sunStyle = useAnimatedStyle(() => ({ transform: [{ translateY: early.value * (112 - sunRest) * f.scale }, { scale: 1 + early.value * 0.15 }] }));
  const earlyStyle = useAnimatedStyle(() => ({ opacity: early.value }));
  const tintStyle = useAnimatedStyle(() => ({ opacity: early.value * journey.opacity.early }));
  const cloudOverPhone = useAnimatedStyle(() => ({ opacity: Math.min(1, early.value * 1.6), transform: [{ translateX: (early.value - 1) * 70 * f.scale }] }));
  const cloudOne = useAnimatedStyle(() => ({ transform: [{ translateX: (drift.value - 1) * 26 * f.scale }] }));
  const cloudTwo = useAnimatedStyle(() => ({ opacity: 1 - early.value, transform: [{ translateX: (1 - drift.value) * 18 * f.scale }] }));
  const pillowStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, pillow.value * 2) * appear.value, transform: [{ scale: 0.5 + 0.5 * pillow.value }] }));
  const slipStyle = useAnimatedStyle(() => {
    const u = slip.value;
    const a = spotAt(STOP.house);
    const start = { x: a.x - 2, y: a.y - a.size * 0.8 };
    const end = { x: 214, y: 141 };
    return {
      opacity: u > 0 ? 1 : 0,
      transform: [
        { translateX: f.ox + (start.x + (end.x - start.x) * u - 9) * f.scale }, { translateY: f.oy + (start.y + (end.y - start.y) * u - Math.sin(Math.PI * u) * 20 - 7) * f.scale },
        { rotate: `${u * 200 - 200}deg` },
      ],
    };
  });

  const bugWidth = bugBox * f.scale;
  const first = spotAt(STOP.phone);
  return (
    <View testID={testID} style={[s.scene, { width, height }]} {...still}>
      <View style={StyleSheet.absoluteFill}><Sky id={`${id}-day`} stops={[c.skyTop, c.skyMid, c.skyLow]} /></View>
      <Reanimated.View style={[StyleSheet.absoluteFill, earlyStyle]}><Sky id={`${id}-early`} stops={[c.dawnTop, c.dawnMid, c.dawnLow]} /></Reanimated.View>

      <Reanimated.View style={[placed(f, 156, sunRest - 46, 92, 92), sunStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 92 92">
          <Circle cx={46} cy={46} r={44} fill={c.sunHaloFar} /><Circle cx={46} cy={46} r={34} fill={c.sunHalo} /><Circle cx={46} cy={46} r={24} fill={c.sun} stroke={c.cut} strokeWidth={cutEdge} />
        </Svg>
      </Reanimated.View>
      <Reanimated.View style={[placed(f, 266, sunRest - 20, 84, 44), cloudOne]}><Cloud /></Reanimated.View>
      <Reanimated.View style={[placed(f, 26, sunRest + 14, 66, 34), cloudTwo]}><Cloud /></Reanimated.View>

      <Land f={f} width={width} height={height} />

      <LitWindow f={f} lit={lit} cheer={cheer} wag={wag} />
      <Person f={f} x={262} y={166} size={0.94} look={PEOPLE[1]} cheer={cheer} wag={wag} delay={0.5} />
      <Person f={f} x={232} y={171} size={0.96} look={PEOPLE[0]} cheer={cheer} wag={wag} held={held} reach={52} />
      <Phone f={f} />
      <Letter f={f} fold={fold} shown={sheet} />
      {FLOWERS.map((flower) => <Flower key={`${flower.x}`} f={f} {...flower} bug={bug} />)}

      <Reanimated.View style={[StyleSheet.absoluteFill, s.tint, tintStyle]} />
      <Reanimated.View style={[placed(f, 14, 96, 104, 54), cloudOverPhone]}><Cloud over /></Reanimated.View>

      <Reanimated.View style={[placed(f, first.x - 34, first.y - 11, 84, 22), pillowStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 84 22">
          <Path d="M14 2 L80 4 L70 20 L3 17 Z" fill={c.shade} opacity={journey.opacity.shadowNear} transform="translate(1 2)" />
          <Path d="M14 1 L80 3 L70 18 L3 15 Z" fill={c.note} stroke={c.noteFold} strokeWidth={1} strokeLinejoin="round" />
          <Path d="M56 7 H70 M52 12 H64" stroke={c.noteLine} strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      </Reanimated.View>
      <Reanimated.View style={[s.free, { width: bugWidth, height: bugWidth * journey.bug.shadowRatio }, shadowStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 12"><Ellipse cx={48} cy={6} rx={38} ry={5.5} fill={c.shade} opacity={journey.opacity.bugShadow} /></Svg>
      </Reanimated.View>
      <Reanimated.View testID={testID ? `${testID}-ladybug` : undefined} style={[s.free, { width: bugWidth, height: bugWidth * LADYBUG_RATIO }, bugStyle]}>
        <Ladybug size={bugWidth} mood={mood} carrying={carrying} />
      </Reanimated.View>
      <Reanimated.View style={[s.free, slipStyle]}><FoldedNote size={18 * f.scale} /></Reanimated.View>
      {petals ? journey.petals.map((_, index) => <Petal key={index} f={f} index={index} burst={burst} />) : null}

      <FrontHill f={f} width={width} height={height} color={ground} />
    </View>
  );
}

/** The workshop end of the same land, for the top of the list of notes: the light is on and somebody is in. */
export function WorkshopCorner({ width, height, ground }: { width: number; height: number; ground: string }) {
  const reduce = useReduceMotion();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  // Kept to the right edge, and small enough to show the whole roof and leave the title its room.
  const f = useMemo<Frame>(() => {
    const scale = Math.min(1, height / 190);
    return { scale, ox: width - (box.width + 4) * scale, oy: height - 196 * scale };
  }, [height, width]);
  // The front hill belongs lower down the land; here it comes up to meet the list.
  const front = useMemo<Frame>(() => ({ ...f, oy: height - (box.height - 2) * f.scale }), [f, height]);
  const on = useSharedValue(1);
  const wag = useSharedValue(0);
  useEffect(() => {
    if (!reduce) wag.value = withDelay(260, withTiming(2, { duration: journey.ms.settle, easing: Easing.out(Easing.quad), reduceMotion: LOOP }));
    return () => cancelAnimation(wag);
  }, [reduce, wag]);
  return (
    <View style={[s.scene, { width, height }]} {...still}>
      <View style={StyleSheet.absoluteFill}><Sky id={`${id}-day`} stops={[c.skyTop, c.skyMid, c.skyLow]} /></View>
      <Land f={f} width={width} height={height} />
      <LitWindow f={f} lit={on} cheer={on} wag={wag} />
      <FrontHill f={front} width={width} height={height} color={ground} />
    </View>
  );
}

const s = StyleSheet.create({
  scene: { overflow: 'hidden', pointerEvents: 'none' },
  noTouch: { pointerEvents: 'none' },
  free: { position: 'absolute', left: 0, top: 0 },
  tint: { backgroundColor: c.dawnTint },
  lit: { backgroundColor: c.glassLit },
  window: { overflow: 'hidden', borderRadius: journey.window.radius },
  inHand: { position: 'absolute' },
  lowerHalf: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  upperHalf: { position: 'absolute', left: 0, right: 0, top: 0 },
});
