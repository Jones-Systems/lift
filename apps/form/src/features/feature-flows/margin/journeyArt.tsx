// Drawings for the note's journey: the hills, the path over them, the studio where the notes are read, the two people who work there
// and the envelope that travels. Everything is flat cut paper with a pale edge and a soft shadow, and the people have the proportions
// of the figure in the app. JourneyScene decides what moves.
import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Ladybug, LADYBUG_RATIO, type BugMood } from '../friendly/Ladybug';
import { journey } from './outcome-tokens';

const c = journey.color;
const o = journey.opacity;
const { box, cutEdge } = journey;

/* ---------------- the path ---------------- */

type Point = readonly [number, number];

/** The path's bends, from under the phone to the studio door. */
const BENDS: readonly Point[] = [
  [70, 256], [118, 272], [160, 286], [212, 292], [262, 285], [306, 269], [334, 247], [314, 230], [266, 218], [212, 210], [173, 199], [170, 186], [192, 177],
  [240, 169], [292, 159],
];

/** A ribbon along a smooth curve through the bends, narrower with distance. `spread` widens it and `drop` lowers it, for the paper edge under it. */
function ribbon(spread: number, drop: number): string {
  const line: Point[] = [];
  const at = (i: number) => BENDS[Math.min(BENDS.length - 1, Math.max(0, i))];
  for (let i = 0; i < BENDS.length - 1; i += 1) {
    const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let step = 0; step < 8; step += 1) {
      const u = step / 8;
      const mix = (k: 0 | 1) => 0.5 * (2 * b[k] + (d[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * u * u * u);
      line.push([mix(0), mix(1)]);
    }
  }
  line.push(BENDS[BENDS.length - 1]);
  const left: string[] = [];
  const right: string[] = [];
  line.forEach(([x, y], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)];
    const [bx, by] = line[Math.min(line.length - 1, i + 1)];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    // Seen at a low angle, so the ribbon is wide across the screen and thin up it.
    const near = Math.min(1, Math.max(0, (y - 177) / 115));
    const half = 5.5 + 8 * near + spread;
    const nx = (-(by - ay) / length) * half;
    const ny = ((bx - ax) / length) * half * 0.62;
    left.push(`${(x + nx).toFixed(1)} ${(y + ny + drop).toFixed(1)}`);
    right.unshift(`${(x - nx).toFixed(1)} ${(y - ny + drop).toFixed(1)}`);
  });
  return `M${left.join(' L')} L${right.join(' L')} Z`;
}
const PATH = ribbon(0, 0);
const PATH_EDGE = ribbon(0.8, 2.4);

/* ---------------- the frame ---------------- */

/** Where a scene unit lands on screen: `ox`, `oy` is the box's corner in points. */
export type Frame = { scale: number; ox: number; oy: number };
const viewOf = (f: Frame, width: number, height: number) => `${-f.ox / f.scale} ${-f.oy / f.scale} ${width / f.scale} ${height / f.scale}`;
/** Places a drawing of `w` by `h` scene units with its top left at `x`, `y`. */
export const placed = (f: Frame, x: number, y: number, w: number, h: number) => ({
  position: 'absolute' as const, left: f.ox + x * f.scale, top: f.oy + y * f.scale, width: w * f.scale, height: h * f.scale,
});

/* ---------------- the land ---------------- */

const EDGE = `L${box.width + box.reach} ${box.height + 4} L${-box.reach} ${box.height + 4} Z`;
const FAR = `M-260 128 C-180 92 -110 118 -40 116 C24 112 48 88 104 90 C168 92 192 128 250 122 C308 116 332 82 400 88 C480 94 520 128 650 108 ${EDGE}`;
const WHEAT = `M-260 176 C-180 140 -90 154 -24 146 C44 138 96 130 150 158 C206 186 262 196 340 200 C440 204 560 210 650 206 ${EDGE}`;
const STUDIO_HILL = `M-260 330 L30 300 C84 262 104 206 160 181 C206 161 270 147 340 147 C424 149 480 172 650 150 ${EDGE}`;
const MEADOW = `M-260 330 L98 322 C156 300 206 262 268 251 C320 242 352 232 402 214 C472 192 560 198 650 186 ${EDGE}`;
const NEAR = `M-260 204 C-180 196 -104 232 -30 233 C24 234 62 228 106 239 C160 252 204 274 252 299 C284 316 324 330 382 342 L-260 344 Z`;
/** The front hill carries the words, so it is drawn last, in the page's own colour. */
const FRONT = `M-260 322 C-160 298 -60 330 44 321 C130 313 204 304 292 314 C350 321 384 312 444 307 C522 301 600 320 650 315 ${EDGE}`;

/** One sheet of cut paper: a soft shadow on what is behind it, the sheet, a deeper band below its crest and its pale cut edge. */
function Sheet({ d, fill, band, bandDrop = 15 }: { d: string; fill: string; band?: string; bandDrop?: number }) {
  return (
    <>
      <Path d={d} fill={c.shade} opacity={o.shadowFar} transform="translate(0 -6)" />
      <Path d={d} fill={c.shade} opacity={o.shadowNear} transform="translate(0 -2)" />
      <Path d={d} fill={fill} stroke={c.cut} strokeWidth={cutEdge} />
      {band ? <Path d={d} fill={band} opacity={o.band} transform={`translate(0 ${bandDrop})`} /> : null}
    </>
  );
}

const Cut = ({ d, fill, edge = cutEdge }: { d: string; fill: string; edge?: number }) => (
  <Path d={d} fill={fill} stroke={c.cut} strokeWidth={edge} strokeLinejoin="round" />
);

const CROWN = 'M0 -58 C13 -56 18 -42 15 -30 C12 -19 -11 -18 -15 -29 C-19 -42 -12 -57 0 -58 Z';
/** One leaf of paper on a thin trunk, like the trees of the membership scene. */
function Tree({ x, y, s, tone }: { x: number; y: number; s: number; tone: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Path d="M-2 0 L-1.6 -20 L1.8 -20 L2.4 0 Z" fill={c.trunk} />
      <Path d={CROWN} fill={c.shade} opacity={o.shadowNear} transform="translate(1 2.5)" />
      <Cut d={CROWN} fill={tone} edge={1.4} />
      <Path d="M0 -50 C1 -40 0 -30 0.6 -20" stroke={c.cut} strokeWidth={1.1} strokeOpacity={o.vein} fill="none" strokeLinecap="round" />
    </G>
  );
}

const W = journey.window;
const SEAMS = [290, 310, 330, 350, 370, 390, 410];
const BOARDS = [277, 386, 392, 398, 404, 410];

/** A small single-storey studio: a glazed door, one wide window, a calm metal roof and a planter. */
function Studio() {
  return (
    <G>
      <Ellipse cx={342} cy={157.5} rx={82} ry={4.5} fill={c.shade} opacity={o.shadowNear} />
      <Cut d="M272 86 L416 86 L416 156 L272 157 Z" fill={c.wall} />
      {BOARDS.map((x) => <Path key={x} d={`M${x} 90 V150`} stroke={c.wallShade} strokeWidth={0.9} opacity={o.boards} />)}
      <Path d="M273 150.5 H416 V156 L273 156.4 Z" fill={c.wallShade} />
      <Path d="M273 88 H416 V95 H273 Z" fill={c.shade} opacity={o.shadowNear} />
      <Cut d="M262 89.5 L275 62 L420 62 L420 89.5 Z" fill={c.roof} />
      {SEAMS.map((x) => <Path key={x} d={`M${x + 1.5} 64 L${x - 2} 88`} stroke={c.roofDeep} strokeWidth={1} opacity={o.roofLine} />)}
      <Path d="M264.5 84.5 H420 V88.7 H262.6 Z" fill={c.roofDeep} opacity={o.roofLine} />
      <Path d="M331.5 68 H352 L351 80 H329.5 Z" fill={c.glass} stroke={c.cut} strokeWidth={1.4} strokeLinejoin="round" />

      <Path d="M277 156 H309 V159.5 H277 Z" fill={c.pathEdge} />
      <Cut d="M281 101 H305 V156.2 H281 Z" fill={c.door} edge={1.4} />
      <Path d="M285 105.5 H301 V134 H285 Z" fill={c.glass} />
      <Path d="M296 105.5 H301 V112 L290 134 H285 V128 Z" fill={c.frame} opacity={o.pane} />
      <Circle cx={301.6} cy={140} r={1.4} fill={c.sun} />
      <Path d="M276 97.5 H310 V101 H276 Z" fill={c.ink} />

      <Rect x={W.x - 3} y={W.y - 3} width={W.width + 6} height={W.height + 6} rx={2.5} fill={c.frame} />
      <Rect x={W.x} y={W.y} width={W.width} height={W.height} fill={c.glass} />
      <Path d={`M${W.x - 5} ${W.y + W.height + 3} H${W.x + W.width + 5} V${W.y + W.height + 6} H${W.x - 5} Z`} fill={c.wood} />
      <Path d="M323 147 C323 142 328 140 331 143 C333 138 340 138 342 142 C345 138 351 138 353 142 C356 139 362 139 364 143 C368 140 374 142 374 147 Z" fill={c.crown} />
      <Cut d="M320 146 H377 L375.5 153.5 H321.5 Z" fill={c.wood} edge={1.2} />
      <Circle cx={300} cy={76} r={8} fill={c.wall} />
      <Path d="M295.6 76 H304.4 M296 73 V79 M304 73 V79" stroke={c.ink} strokeWidth={2} strokeLinecap="round" />
    </G>
  );
}

/** What can be seen through the studio's window, and its bars: over the light, so it reads as a room when the light comes on. */
export function WindowRoom() {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W.width} ${W.height}`}>
      <G fill={c.ink} opacity={o.room}>
        <Path d="M4 13 H25 V14.6 H4 Z M6 5 H9 V13 H6 Z M9.6 6.5 H12 V13 H9.6 Z M13 4.5 H16.5 V13 H13 Z M19 8 H23.5 V13 H19 Z" />
        <Path d="M28 27 H60 V29 H28 Z M31 29 H33 V34 H31 Z M55 29 H57 V34 H55 Z" />
        <Path d="M36 26.8 H43 V25.6 H40.3 L40.3 19 L45 13.5 L47.6 16 L50 11.8 L44.6 9.8 L44.2 12.4 L38.8 18.6 V25.6 H36 Z" />
        <Path d="M50 27 V22 H55 V27 Z" />
      </G>
      <Path d={`M${W.width / 3} 0 V${W.height} M${(W.width * 2) / 3} 0 V${W.height}`} stroke={c.frame} strokeWidth={2} />
    </Svg>
  );
}

function Signpost() {
  return (
    <G transform="translate(352 262)">
      <Ellipse cx={2} cy={0} rx={8} ry={2.2} fill={c.shade} opacity={o.shadowNear} />
      <Cut d="M-1.8 1 L-1.6 -44 L1.8 -44 L2.2 1 Z" fill={c.woodDeep} edge={1.2} />
      <Cut d="M-22 -40 H6 V-30 H-22 L-27 -35 Z" fill={c.wood} edge={1.2} />
    </G>
  );
}

/** Small cut tufts, and a few blades with seed heads, scattered but fixed. */
const TUFT = 'M-6 0 C-6 -5 -8 -7 -9 -9 C-5 -8 -4 -5 -3 -2 C-3 -7 -1 -11 1 -13 C1 -9 1 -5 1 -2 C3 -6 6 -8 9 -8 C6 -5 5 -3 5 0 Z';
const TUFTS: readonly (readonly [number, number, number])[] = [
  [24, 280, 0.8], [138, 308, 0.9], [286, 304, 0.7], [246, 262, 0.55], [374, 292, 0.8], [150, 236, 0.5], [-60, 260, 0.9], [440, 240, 0.8], [500, 215, 0.7],
];
const GRASSES: readonly (readonly [number, number, number])[] = [[176, 268, 0.72], [186, 270, 0.55], [350, 300, 0.95], [362, 303, 0.75], [-40, 268, 0.9]];

function SeedGrass({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s}) translate(-10 -28)`}>
      <Path d="M10 28 C9.5 20 7 13 3 9 M10 28 C10 18 10 10 11.2 4 M10.4 28 C11 20 13.5 14 17 11" fill="none" stroke={c.leaf} strokeWidth={1.3} strokeLinecap="round" />
      <Path d="M9.5 28 C8 24 6 22 3.5 21 M10.5 28 C12 25 14 23 16.5 22.5" fill="none" stroke={c.grass} strokeWidth={1.6} strokeLinecap="round" />
      <Ellipse cx={2.6} cy={8} rx={1.3} ry={2.8} fill={c.woodDeep} transform="rotate(-42 2.6 8)" />
      <Ellipse cx={11.5} cy={3.2} rx={1.3} ry={3} fill={c.woodDeep} transform="rotate(8 11.5 3.2)" />
      <Ellipse cx={17.5} cy={10.4} rx={1.2} ry={2.6} fill={c.woodDeep} transform="rotate(48 17.5 10.4)" />
    </G>
  );
}

/** The far hills, which come up first when the scene builds itself. */
export function Hills({ f, width, height }: { f: Frame; width: number; height: number }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} viewBox={viewOf(f, width, height)}>
        <Sheet d={FAR} fill={c.far} band={c.farDeep} bandDrop={20} />
        <Tree x={44} y={122} s={0.34} tone={c.farTree} />
        <Tree x={57} y={118} s={0.44} tone={c.farTree} />
        <Sheet d={WHEAT} fill={c.wheat} band={c.wheatDeep} bandDrop={22} />
        <Tree x={128} y={155} s={0.62} tone={c.crown} />
        <Tree x={147} y={161} s={0.45} tone={c.leaf} />
        <Tree x={-70} y={156} s={0.8} tone={c.crown} />
      </Svg>
    </View>
  );
}

/** The land with the studio, the path and the near hill. */
export function Land({ f, width, height }: { f: Frame; width: number; height: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} viewBox={viewOf(f, width, height)}>
        <Defs>
          <ClipPath id={`${id}-studio`}><Path d={STUDIO_HILL} /></ClipPath>
          <ClipPath id={`${id}-meadow`}><Path d={MEADOW} /></ClipPath>
          <ClipPath id={`${id}-near`}><Path d={NEAR} /></ClipPath>
        </Defs>
        <Sheet d={STUDIO_HILL} fill={c.studioHill} band={c.studioHillDeep} />
        <Tree x={436} y={156} s={0.9} tone={c.crown} />
        <G clipPath={`url(#${id}-studio)`}><Path d={PATH_EDGE} fill={c.pathEdge} /><Path d={PATH} fill={c.path} /></G>
        <Studio />
        <Sheet d={MEADOW} fill={c.meadow} band={c.meadowDeep} />
        <Tree x={478} y={214} s={1.1} tone={c.crown} />
        <G clipPath={`url(#${id}-meadow)`}><Path d={PATH_EDGE} fill={c.pathEdge} /><Path d={PATH} fill={c.path} /></G>
        <Signpost />
        <Sheet d={NEAR} fill={c.near} band={c.nearDeep} bandDrop={18} />
        <G clipPath={`url(#${id}-near)`}><Path d={PATH_EDGE} fill={c.pathEdge} /><Path d={PATH} fill={c.path} /></G>
        {TUFTS.map(([x, y, s]) => <Path key={`${x}-${y}`} d={TUFT} transform={`translate(${x} ${y}) scale(${s})`} fill={c.grass} opacity={o.band} />)}
        {GRASSES.map(([x, y, s]) => <SeedGrass key={`${x}-${y}`} x={x} y={y} s={s} />)}
      </Svg>
    </View>
  );
}

/** The hill in front of everything, in the colour of the page below it, so land and words are one piece of paper. */
export function FrontHill({ f, width, height, color }: { f: Frame; width: number; height: number; color: string }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} viewBox={viewOf(f, width, height)}><Sheet d={FRONT} fill={color} /></Svg>
    </View>
  );
}

/** A quiet meadow edge: low tufts across the hill while there is nothing to press on it. */
export function MeadowEdge() {
  return (
    <Svg width="100%" height={journey.meadow.height} viewBox="0 0 350 44" preserveAspectRatio="xMidYMin slice">
      {([[18, 30, 0.8], [62, 38, 1], [112, 28, 0.7], [168, 37, 0.95], [214, 30, 0.75], [270, 38, 1], [322, 29, 0.8]] as const).map(([x, y, s]) => (
        <Path key={x} d={TUFT} transform={`translate(${x} ${y}) scale(${s})`} fill={c.grass} opacity={o.band} />
      ))}
    </Svg>
  );
}

export function Sky({ stops, id }: { stops: readonly [string, string, string]; id: string }) {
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

const CLOUD = 'M14 46 C2 46 0 31 12 29 C10 17 26 10 34 18 C39 3 62 3 66 17 C78 11 91 20 87 31 C99 33 97 47 85 47 Z';
export function Cloud({ over }: { over?: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 52">
      <Path d={CLOUD} fill={c.shade} opacity={o.shadowNear} transform="translate(2 3)" />
      <Path d={CLOUD} fill={over ? c.cloudOver : c.cloud} stroke={c.cut} strokeWidth={1.2} />
    </Svg>
  );
}

export function Phone({ f }: { f: Frame }) {
  return (
    <View style={placed(f, 16, 128, 92, 140)}>
      <Svg width="100%" height="100%" viewBox="16 128 92 140">
        <Ellipse cx={62} cy={258} rx={36} ry={6} fill={c.shade} opacity={o.shadowNear + o.shadowFar} />
        <Cut d="M70 252 L91 256 L82 214 Z" fill={c.woodDeep} />
        <G transform="rotate(-3 60 256)">
          <Rect x={29} y={141} width={64} height={116} rx={12} fill={c.shade} opacity={o.shadowNear} transform="translate(3 2)" />
          <Rect x={28} y={140} width={64} height={116} rx={12} fill={c.phone} stroke={c.cut} strokeWidth={cutEdge} />
          <Rect x={32.5} y={145} width={55} height={106} rx={8} fill={c.phoneScreen} />
          <Path d="M32.5 153 a8 8 0 0 1 8 -8 h39 a8 8 0 0 1 8 8 v32 h-55 Z" fill={c.phoneHeader} />
          {/* The screen the note is about, in miniature: figure, sets, button. */}
          <Circle cx={60} cy={158} r={4} fill={c.trunk} />
          <Path d="M55.5 163 C58 161.5 62 161.5 64.5 163 L65.5 173 L54.5 173 Z" fill={c.sun} />
          <Path d="M54.5 173 L65.5 173 L67 182 L62 182 L60 176 L58 182 L53 182 Z" fill={c.door} />
          <Rect x={37} y={190} width={46} height={12} rx={6} fill={c.phoneCard} />
          <Rect x={37} y={205} width={46} height={12} rx={6} fill={c.phoneCard} />
          <Circle cx={44} cy={196} r={3} fill={c.grass} /><Circle cx={44} cy={211} r={3} fill={c.grass} />
          <Rect x={51} y={194.5} width={22} height={3} rx={1.5} fill={c.grass} /><Rect x={51} y={209.5} width={16} height={3} rx={1.5} fill={c.grass} />
          <Rect x={37} y={226} width={46} height={16} rx={8} fill={c.leaf} />
        </G>
      </Svg>
    </View>
  );
}

/* ---------------- the note, and who takes it ---------------- */

/** The closed envelope the note travels in: the same paper as the one on the letter step. Drawn 50 by 34. */
export function Envelope() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 50 34">
      <Path d="M1 4 Q1 1 4 1 H46 Q49 1 49 4 V30 Q49 33 46 33 H4 Q1 33 1 30 Z" fill={c.envelope} stroke={c.cut} strokeWidth={1.4} strokeLinejoin="round" />
      <Path d="M1.8 3 L22.4 19 Q25 21 27.6 19 L48.2 3 Q47.6 1 46 1 H4 Q2.4 1 1.8 3 Z" fill={c.envelopeFlap} stroke={c.cut} strokeWidth={1.2} strokeLinejoin="round" />
      <Circle cx={25} cy={18.6} r={2.9} fill={c.noteMark} />
    </Svg>
  );
}

const K = journey.courier;
/** The envelope with the ladybug settled on its top edge. They travel, wait and rest as one piece, `width` points wide. */
export function Courier({ width, mood, facing = 'right', gone, stand, fall = 0, aside = 0 }: {
  width: number; mood: BugMood; facing?: 'left' | 'right';
  /** 1 when somebody has taken the envelope, and 1 when the ladybug has come down to the ground, `fall` below and `aside` of it. */
  gone?: SharedValue<number>; stand?: SharedValue<number>; fall?: number; aside?: number;
}) {
  const size = width * K.bug;
  const high = width * K.ratio;
  const paper = useAnimatedStyle(() => ({ opacity: 1 - (gone ? gone.value : 0) }));
  const down = useAnimatedStyle(() => {
    const u = stand ? stand.value : 0;
    return { transform: [{ translateX: u * aside }, { translateY: u * (high - width * K.sink + fall) }] };
  });
  return (
    <View style={{ width, height: courierHeight(width) }}>
      <Reanimated.View style={[s.foot, { width, height: high }, paper]}><Envelope /></Reanimated.View>
      <Reanimated.View style={[s.free, { left: width * (0.5 + K.bugX) - size / 2 }, down]}><Ladybug size={size} mood={mood} facing={facing} /></Reanimated.View>
    </View>
  );
}
export const courierHeight = (width: number) => width * (K.ratio - K.sink + K.bug * LADYBUG_RATIO);

/** The opened note in somebody's hand. */
function OpenNote() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 30 38">
      <Path d="M2 3 L28 2 L28.5 36 L2 36.5 Z" fill={c.note} stroke={c.noteFold} strokeWidth={1.4} strokeLinejoin="round" />
      <Path d="M7 11 H22 M7 18 H23 M7 25 H18" stroke={c.noteLine} strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}

type Look = { skin: string; shirt: string; trousers: string; shoe: string; hair: string; style: 'bun' | 'curly' };
export const READER: Look = { skin: c.skinDeep, shirt: c.sun, trousers: c.door, shoe: c.ink, hair: c.hairDark, style: 'curly' };
export const COLLEAGUE: Look = { skin: c.skinLight, shirt: c.leaf, trousers: c.ink, shoe: c.door, hair: c.hairGrey, style: 'bun' };

const LIMB = {
  upperArm: 'M-6 -56 C-7 -44 -6.5 -28 -5 -17 L5.5 -17 C6 -30 7 -44 6.5 -56 C3 -59.5 -3 -59 -6 -56 Z',
  forearm: 'M-4.5 -21 C-1.5 -22.5 2.5 -22 4.5 -20.5 C4.5 -8 4.2 4 3.8 12.5 L-4 12.5 C-4.4 4 -4.7 -8 -4.5 -21 Z',
  hand: 'M-4 10.5 C-6 16 -5 22 -1 25 C3 25.5 6 21 5 16 L4 10.5 Z',
  leg: 'M-9 -3 C-10.5 14 -8.5 34 -6.8 50 C-6 66 -5.4 80 -5 93 L5.2 93 C5.8 80 6.6 66 7.4 50 C8.5 34 10.5 14 9.5 -3 Z',
  shoe: 'M-6 87.5 L5.5 87.5 C9 91.5 18 91.5 23 93.5 C26.5 95 26 98 24 98 L-7 98 C-8.5 95 -8 91 -6 87.5 Z',
  torso: 'M-11 -2 C-13.5 -20 -14 -44 -10 -58 C-4 -63.5 6 -63 10.5 -57 C14.5 -46 13 -24 11.5 -2 Z',
  hips: 'M-12 -8 L12 -8 C14 -2 13.5 6 9.5 10.5 L-10 10 C-14 4 -14.5 -2 -12 -8 Z',
  head: 'M-5 -53 L-4.5 -58.5 C-14.5 -61 -13.5 -82.5 0.5 -82 C12 -81.5 14 -71 12.5 -67 L14.5 -63.5 L11.5 -62 C10.5 -58.5 7 -57.5 4.5 -57.5 L5 -53 Z',
};
const HAIR: Record<Look['style'], string> = {
  bun: 'M-12 -64 C-16 -70 -15 -76 -13 -78 C-21 -78 -23 -90 -14 -90.5 C-9 -91 -6 -88 -5.5 -85.5 C2 -88.5 13 -86 12.5 -74.5 C6 -79 0 -78 -4 -74 C-4 -69 -7 -65 -12 -64 Z',
  curly: 'M-12 -61 C-19 -63 -19 -70 -15.5 -73 C-20 -79 -14 -86 -8.5 -84.5 C-7 -91 3 -92 5.5 -87 C12 -89 17 -82 13 -76 C9 -74 6 -78 2.5 -76 C-1 -79 -4 -74 -3.5 -70 C-6 -69 -6 -62 -12 -61 Z',
};

/** A person's own box, in the units of the drawing above: the waist is at 0, the feet at 98. */
const BODY = journey.person;
const bodyView = `${-BODY.width / 2} ${-BODY.above} ${BODY.width} ${BODY.height}`;
const Limb = ({ d, fill }: { d: string; fill: string }) => <Path d={d} fill={fill} stroke={c.cut} strokeWidth={3.4} strokeLinejoin="round" />;
const Piece = ({ children }: { children: ReactNode }) => (
  <View style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" viewBox={bodyView}>{children}</Svg></View>
);

/** Turns what it holds about a joint of the body, by `turn` degrees. */
function Joint({ x, y, k, turn, children }: { x: number; y: number; k: number; turn: SharedValue<number>; children: ReactNode }) {
  const px = x * k;
  const py = (y + BODY.above - BODY.height / 2) * k;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: px }, { translateY: py }, { rotate: `${turn.value}deg` }, { translateX: -px }, { translateY: -py }] }));
  return <Reanimated.View style={[StyleSheet.absoluteFill, style]}>{children}</Reanimated.View>;
}

/**
 * Somebody who works at the studio, standing with their feet at `x`, `y`. `facing` is 1 to the right and -1 to the left; in between, the
 * paper is turning round.
 */
export function Adult({ f, x, y, look, facing, raise, bend, bow, holds }: {
  f: Frame; x: number; y: number; look: Look; facing: SharedValue<number>;
  /** Turns of the near arm at the shoulder and at the elbow, and of the head at the neck, in degrees. */
  raise: SharedValue<number>; bend: SharedValue<number>; bow: SharedValue<number>;
  /** What the near hand holds. */
  holds?: ReactNode;
}) {
  const size = BODY.scale;
  const k = size * f.scale;
  const turn = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.abs(facing.value) < 0.12 ? 0.12 : facing.value }] }));
  return (
    <Reanimated.View style={[placed(f, x - (BODY.width / 2) * size, y - (BODY.above + BODY.feet) * size, BODY.width * size, BODY.height * size), turn]}>
      <Piece>
        <Ellipse cx={4} cy={98} rx={26} ry={5} fill={c.shade} opacity={o.shadowNear} />
        <G transform="rotate(5 0 -52)"><G transform="rotate(-8 0 -18)"><Limb d={LIMB.forearm} fill={look.skin} /><Limb d={LIMB.hand} fill={look.skin} /></G><Limb d={LIMB.upperArm} fill={look.shirt} /></G>
        <G transform="rotate(-6 0 2)"><Limb d={LIMB.leg} fill={look.trousers} /><Limb d={LIMB.shoe} fill={look.shoe} /></G>
        <Limb d={LIMB.torso} fill={look.shirt} />
        <Limb d={LIMB.hips} fill={look.trousers} />
        <G transform="rotate(4 0 2)"><Limb d={LIMB.leg} fill={look.trousers} /><Limb d={LIMB.shoe} fill={look.shoe} /></G>
      </Piece>
      <Joint x={0} y={-56} k={k} turn={bow}><Piece><Limb d={LIMB.head} fill={look.skin} /><Limb d={HAIR[look.style]} fill={look.hair} /></Piece></Joint>
      <Joint x={0} y={-52} k={k} turn={raise}>
        <Joint x={0} y={-18} k={k} turn={bend}>
          {holds}
          <Piece><Limb d={LIMB.forearm} fill={look.skin} /><Limb d={LIMB.hand} fill={look.skin} /></Piece>
        </Joint>
        <Piece><Limb d={LIMB.upperArm} fill={look.shirt} /></Piece>
      </Joint>
    </Reanimated.View>
  );
}

/** What the reader's hand holds: the envelope as it is taken, then the note itself, held up to be read. */
export function InHand({ f, held, read }: { f: Frame; held: SharedValue<number>; read: SharedValue<number> }) {
  const k = BODY.scale * f.scale;
  const { hand } = BODY;
  const spot = (w: number, h: number) => ({
    left: (BODY.width / 2) * k - (w * f.scale) / 2, top: (BODY.above + hand.y) * k - (h * f.scale) / 2, width: w * f.scale, height: h * f.scale,
  });
  // Upright in the hand, whichever way the arm is bent by then.
  const closed = useAnimatedStyle(() => ({ opacity: held.value * (1 - Math.min(1, read.value * 2.5)), transform: [{ rotate: `${hand.taking}deg` }] }));
  const opened = useAnimatedStyle(() => ({ opacity: held.value * Math.min(1, read.value * 2.5), transform: [{ rotate: `${hand.reading}deg` }] }));
  const wide = journey.spot.studio.size * K.width;
  return (
    <>
      <Reanimated.View style={[s.piece, spot(wide, wide * K.ratio), closed]}><Envelope /></Reanimated.View>
      <Reanimated.View style={[s.piece, spot(BODY.sheet.width, BODY.sheet.height), opened]}><OpenNote /></Reanimated.View>
    </>
  );
}

const s = StyleSheet.create({
  piece: { position: 'absolute' },
  free: { position: 'absolute', top: 0 },
  foot: { position: 'absolute', left: 0, bottom: 0 },
});
