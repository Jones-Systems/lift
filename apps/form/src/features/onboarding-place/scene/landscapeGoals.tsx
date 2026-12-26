// What each hope adds to the view. Every one arrives, idles and leaves in its own way.
import { memo, useEffect, useRef } from 'react';
import { cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { easeInOut, easeOut, Group, Holder, Lamp, land, Pools, span, Sprite, Unroll, usePresence, Wash } from './landscapeParts';
import { Person, STRIDE, type Who } from './landscapePeople';
import { boulder, curve, ribbon, tuft, walk, hand, type Pt } from './landscapeShapes';
import { EVENING, time as T } from './landscapeTokens';
import { useStage, type Box } from './stage';

const FOOT = [0.5, 1] as const;
const lampOf = (p: Palette) => mix(p.marigold, p.sun, 0.3);

/** The evening's one clock, and whether it has begun. */
type Evening = { dusk: SharedValue<number>; evening: boolean };

/* ---------------- less pain: a smooth path down to the boat, and a place to sit ---------------- */

const WAY: Pt[] = [[-34, -45], [-14, -33], [14, -23], [40, -14], [46, -3], [27, 7], [18, 18], [46, 28.4], [88, 32], [116, 31], [134, 28.6]];
const WAY_SHAPE = ribbon(WAY, 2.4, 7.4, 0.6);
const WAY_EDGE = ribbon(WAY.map(([x, y]) => [x + 0.4, y + 1] as const), 3.2, 8.6, 0.64);
const way = (p: Palette) => <><Path d={WAY_EDGE} fill={mix(mix(p.hillNear, p.meadow, 0.3), p.tree, 0.3)} /><Path d={WAY_SHAPE} fill={mix(p.path, p.hillNear, 0.08)} /></>;
/** Uncovered in two sweeps: down the hill, then along the shore to the jetty. */
const downBox: Box = { x: -44, y: -52, w: 106, h: 76.4 };
const alongBox: Box = { x: 10, y: 24, w: 134, h: 15 };
const benchBox: Box = { x: 151, y: 31, w: 28, h: 17.5 };
const bench = (p: Palette) => (
  <>
    <Path d="M154 47A11.4 1.2 0 0 1 177 47A11.4 1.2 0 0 1 154 47Z" fill={p.shadow} opacity={0.2} />
    <Path d="M156.4 35.4V46.8M173.6 35.4V46.8M158.4 42V46.2M171.6 42V46.2" stroke={mix(p.metalShade, p.shadow, 0.55)} strokeWidth={0.8} strokeLinecap="round" />
    <Path d="M154.6 35.6H175.4M154.6 37.9H175.4" stroke={mix(p.wood, p.stoneShade, 0.25)} strokeWidth={1.3} strokeLinecap="round" />
    <Path d="M154 41.6H176" stroke={mix(p.wood, p.sun, 0.12)} strokeWidth={1.7} strokeLinecap="round" />
  </>
);
/** Low lamps beside the path, from the hill down to the water. */
const BOLLARDS = [[-3, -31], [27, -21.6], [52.6, -8.4], [14, 3.4], [9, 21.6], [66, 27.4], [111, 25.6]] as const;
const Bollard = memo(function Bollard({ index, dusk }: { index: number; dusk: SharedValue<number> }) {
  const [x, y] = BOLLARDS[index];
  const from = EVENING.path[0] + ((EVENING.path[1] - EVENING.path[0]) * index) / BOLLARDS.length;
  const style = useAnimatedStyle(() => ({ opacity: easeOut(span(dusk.value, from, from + 0.07)) }));
  const size = 0.6 + ((y + 31) / 58) * 0.4;
  return (
    <Sprite box={{ x: x - 15, y: y - 18, w: 30, h: 30 }} style={style}>
      {(p) => <><Path d={`M${x} ${y}V${y - 4.6 * size}`} stroke={mix(p.woodShade, p.shadow, 0.3)} strokeWidth={1.5 * size} strokeLinecap="round" /><Lamp x={x} y={y - 5.4 * size} r={14 * size} p={p} /></>}
    </Sprite>
  );
});
export const LessPain = memo(function LessPain({ on, dusk, evening }: { on: boolean } & Evening) {
  const { unit } = useStage();
  const { t, shown } = usePresence(on, T.goal['less-pain'], 620);
  const down = useDerivedValue(() => easeInOut(span(t.value, 0, 0.55)));
  const across = useDerivedValue(() => easeInOut(span(t.value, 0.46, 0.86)));
  const sit = useAnimatedStyle(() => {
    const k = easeOut(span(t.value, 0.74, 1));
    return { opacity: k, transform: [{ translateY: (1 - k) * 2.4 * unit }] };
  });
  if (!shown) return null;
  return (
    <Group depth={0.85}>
      <Unroll box={downBox} u={down} from="top">{way}</Unroll>
      <Unroll box={alongBox} u={across} from="left">{way}</Unroll>
      <Sprite box={benchBox} pivot={FOOT} style={sit}>{bench}</Sprite>
      {evening ? BOLLARDS.map((_, i) => <Bollard key={i} index={i} dusk={dusk} />) : null}
    </Group>
  );
});

/* ---------------- stronger: flat stones from the field, set one on another ---------------- */

const CX = 330;
let level = 62;
const STONES = [[29, 5.8, 0, 4], [23, 4.7, 1.4, 12], [25, 4, -1.2, 23], [17, 5, 0.8, 31], [18, 3.2, -0.6, 46], [11.6, 3.9, 0.9, 58], [7.4, 2.9, 0, 63]].map(([w, h, x, seed]) => {
  const y = level;
  level -= h * 0.93;
  return { y, art: boulder(CX + x, y, w, h, seed), box: { x: CX + x - w / 2 - 2, y: y - h - 2, w: w + 4, h: h + 4 } as Box };
});
const TOP = level;
const cairnHand = hand(88);
const cairnGrass = [-15, -11, -6, 9, 13, 17].map((x) => tuft(CX + x, 63.4 + cairnHand() * 1.6, 4 + cairnHand() * 3.4, 6, cairnHand)).join('');
const cairnShade: Box = { x: CX - 24, y: 54, w: 50, h: 14 };
const shade = (p: Palette) => <Path d={`M${CX - 17} 62A20 2.8 0 0 1 ${CX + 24} 62A20 2.8 0 0 1 ${CX - 17} 62Z`} fill={mix(p.meadowDeep, p.shadow, 0.35)} opacity={0.4} />;
const turfed = (p: Palette) => <Path d={cairnGrass} fill={mix(p.meadowDeep, p.tree, 0.15)} />;
const Stone = memo(function Stone({ index, t }: { index: number; t: SharedValue<number> }) {
  const { unit } = useStage();
  const q = STONES[index];
  const style = useAnimatedStyle(() => {
    const k = span(t.value, index * 0.115, index * 0.115 + 0.3);
    // Lowered the last hand's breadth, one edge first, then it lies flat and stays.
    const tilt = (index % 2 ? 1 : -1) * (1 - easeInOut(span(k, 0.55, 1))) * 4;
    return { opacity: Math.min(1, k * 4), transform: [{ translateY: (land(k) - 1) * 15 * unit }, { rotate: `${tilt}deg` }] };
  });
  return (
    <Sprite box={q.box} pivot={index % 2 ? RIGHT_EDGE : LEFT_EDGE} style={style}>
      {(p) => {
        const tone = mix(p.stone, index % 3 === 1 ? p.path : p.stoneShade, index % 3 === 2 ? 0.3 : 0.18);
        return <><Wash d={q.art.body} top={mix(tone, p.cloud, 0.12)} mid={[0.45, tone]} bottom={mix(p.stoneShade, p.shadow, 0.14)} /><Path d={q.art.under} fill={mix(p.stoneShade, p.shadow, 0.3)} opacity={0.34} /><Path d={q.art.top} fill={mix(p.stone, p.cloud, 0.5)} opacity={0.5} /></>;
      }}
    </Sprite>
  );
});
const LEFT_EDGE = [0.12, 0.8] as const;
const RIGHT_EDGE = [0.88, 0.8] as const;
const topLight: Box = { x: CX - 17, y: TOP - 20, w: 34, h: 34 };
const topLantern = (p: Palette) => {
  const iron = mix(p.metalShade, p.shadow, 0.6);
  return (
    <>
      <Path d={`M${CX - 1.7} ${TOP - 0.2}H${CX + 1.7}L${CX + 1.4} ${TOP - 4.6}H${CX - 1.4}Z`} fill={iron} />
      <Path d={`M${CX - 1.9} ${TOP - 4.5}L${CX} ${TOP - 6}L${CX + 1.9} ${TOP - 4.5}Z`} fill={iron} /><Path d={`M${CX - 1} ${TOP - 0.9}H${CX + 1}V${TOP - 4}H${CX - 1}Z`} fill={lampOf(p)} />
      <Lamp x={CX} y={TOP - 2.6} r={15} p={p} />
    </>
  );
};
export const Stronger = memo(function Stronger({ on, dusk, evening }: { on: boolean } & Evening) {
  const { unit } = useStage();
  const { t, shown } = usePresence(on, T.goal.stronger, 620);
  const ground = useAnimatedStyle(() => ({ opacity: span(t.value, 0.1, 0.24), transform: [{ scaleX: 0.5 + 0.5 * easeOut(span(t.value, 0.1, 0.3)) }] }));
  const set = useAnimatedStyle(() => {
    const k = easeOut(span(dusk.value, EVENING.cairn[0], EVENING.cairn[1]));
    return { opacity: k, transform: [{ translateY: (k - 1) * 5 * unit }] };
  });
  if (!shown) return null;
  return <Group><Sprite box={cairnShade} style={ground}>{shade}</Sprite>{STONES.map((_, i) => <Stone key={i} index={i} t={t} />)}<Sprite box={cairnShade} style={ground}>{turfed}</Sprite>{evening ? <Sprite box={topLight} style={set}>{topLantern}</Sprite> : null}</Group>;
});

/* ---------------- keep up with family: three of them, out for a walk by the water ---------------- */

/** Where they come to rest, then the way home: along the shore, up the stairs to the terrace. */
const HOMEWARD: Pt[] = [[196, 56], [172, 52.4], [140, 43.5], [108, 35.6], [97, 25.4], [87.5, 11.8], [76.5, -0.6], [66, -11.4], [59, -19.4], [54, -23.4]];
const PER = 6;
const homeLine = walk(HOMEWARD, PER);
/** The first three stretches are on the shore; from there on it is stairs. */
const SHORE = PER * 3;
const homeSize = homeLine.map((_, i) => (i <= SHORE ? 1 - (i / SHORE) * 0.16 : 0.84 - ((i - SHORE) / (homeLine.length - 1 - SHORE)) * 0.42));
let gone = 0;
let strides = 0;
const homeReach = homeLine.map(([x, y], i) => {
  const d = i ? Math.hypot(x - homeLine[i - 1][0], y - homeLine[i - 1][1]) : 0;
  gone += d;
  strides += (d / (STRIDE * homeSize[i])) * Math.PI * 2;
  return [gone, strides] as const;
});
const HOME = {
  at: homeReach.map((q) => q[0] / gone), beat: homeReach.map((q) => q[1]), x: homeLine.map((q) => q[0]), y: homeLine.map((q) => q[1]), size: homeSize,
  depth: homeLine.map((_, i) => 1 - 0.15 * Math.min(1, i / SHORE)),
};
const FAMILY: readonly { who: Who; size: number; /** Place in the group at rest. */ x: number; y: number; /** How far behind the first on the way home. */ lag: number; /** Place on the terrace. */ last: number }[] = [
  { who: 'parent', size: 1.03, x: -9.4, y: -1.2, lag: 0.09, last: 6.6 },
  { who: 'elder', size: 0.96, x: 0, y: 0, lag: 0.045, last: 2.2 },
  { who: 'child', size: 0.7, x: 5.6, y: 0.5, lag: 0, last: -1.6 },
];
const WALK_IN = 0.36;
const Relative = memo(function Relative({ index, walked, home, up }: { index: number; walked: SharedValue<number>; home: SharedValue<number>; up: boolean }) {
  const { cam, unit } = useStage();
  const me = FAMILY[index];
  const u = useDerivedValue(() => Math.max(WALK_IN * (1 - walked.value), Math.min(up ? 1 : 0.4, Math.max(0, home.value * 1.09 - me.lag))));
  const beat = useDerivedValue(() => interpolate(u.value, HOME.at, HOME.beat) / (0.55 + me.size * 0.45) + index * 1.9);
  const going = useDerivedValue(() => {
    if (walked.value < 1) return span(walked.value, 0, 0.04) * (1 - span(walked.value, 0.95, 1));
    const v = home.value * 1.09 - me.lag;
    return span(v, 0, 0.02) * (1 - span(v, up ? 0.98 : 0.39, up ? 1 : 0.4));
  });
  const place = useAnimatedStyle(() => {
    const d = interpolate(u.value, HOME.at, HOME.depth);
    const size = interpolate(u.value, HOME.at, HOME.size);
    // The group stands in the nearest layer, so a step into the distance is worked out against that layer's camera.
    const near = cam.zoom.value;
    const there = (1 + (near - 1) * d) / near;
    const pan = cam.x.value - 195;
    const inFile = walked.value < 1 ? 0 : span(home.value, 0.02, 0.22);
    const beside = me.x * (1 - inFile) + (me.last * span(u.value, 0.94, 1)) / size;
    const x = 195 + pan + (interpolate(u.value, HOME.at, HOME.x) + beside * size - 195 - pan * d) * there;
    const y = (interpolate(u.value, HOME.at, HOME.y) + me.y * (1 - inFile) * size) * there;
    const rise = Math.abs(Math.cos(beat.value)) * 0.42 * going.value;
    const turned = walked.value >= 1 && home.value > 0.004 + me.lag ? -1 : 1;
    return {
      opacity: up ? 1 : 1 - span(home.value, 0.3, 0.42),
      transform: [{ translateX: (x - 195) * unit }, { translateY: (y - rise) * unit }, { scale: size * me.size * there }, { scaleX: turned }],
    };
  });
  return <Holder style={place}><Person who={me.who} beat={beat} going={going} /></Holder>;
});
/** With no stairs on the hill they walk round the lake, and are seen again by the lit farmhouse. */
const roundBox: Box = { x: 186, y: -8, w: 14, h: 9 };
const round = (p: Palette) => {
  const one = (x: number, h: number, tone: string) => <Path d={`M${x - 0.7} 0L${x - 0.9} ${-h * 0.8}Q${x} ${-h * 0.92} ${x + 0.9} ${-h * 0.8}L${x + 0.7} 0ZM${x - 0.45} ${-h * 0.94}a0.45 0.55 0 1 1 0.9 0a0.45 0.55 0 1 1 -0.9 0Z`} fill={tone} />;
  return <>{one(191.4, 5.6, mix(p.leafDeep, p.stoneShade, 0.35))}{one(193.8, 5.3, mix(p.teal, p.shadow, 0.18))}{one(195.8, 3.9, mix(p.marigold, p.clay, 0.42))}</>;
};

export const Family = memo(function Family({ on, steps: up, dusk, evening }: { on: boolean; /** The stairs are there to climb. */ steps: boolean } & Evening) {
  const { calm } = useStage();
  const { t, shown } = usePresence(on, T.goal['keep-up-family'], 600);
  const walked = useSharedValue(on ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!on) return;
    cancelAnimation(walked);
    if (calm) { walked.value = 1; return; }
    // Coming back while still fading: carry on from where they stand.
    if (t.value < 0.05) walked.value = 0;
    walked.value = withTiming(1, { duration: T.stroll * (1 - walked.value), easing: Easing.bezier(0.3, 0.26, 0.55, 1), reduceMotion: ReduceMotion.Never });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, calm]);
  const home = useDerivedValue(() => span(dusk.value, EVENING.home[0], EVENING.home[1]));
  const seen = useAnimatedStyle(() => ({ opacity: easeInOut(t.value) }));
  const arrived = useAnimatedStyle(() => ({ opacity: easeOut(span(dusk.value, 0.7, 0.84)) }));
  if (!shown) return null;
  return (
    <>
      {evening && !up ? <Group depth={0.5}><Sprite box={roundBox} style={arrived}>{round}</Sprite></Group> : null}
      <Group><Holder style={seen}>{FAMILY.map((_, i) => <Relative key={i} index={i} walked={walked} home={home} up={up} />)}</Holder></Group>
    </>
  );
});

/* ---------------- independent: your own front door, and the stairs up to it ---------------- */

const CLIMB: Pt[] = [[100, 33], [97, 25.4], [92.5, 18.4], [87.5, 11.8], [82, 5.4], [76.5, -0.6], [71, -6.2], [66, -11.4], [61.6, -16.2], [57.6, -20.4], [54.6, -23.6]];
const flight = walk(CLIMB, 3);
const treads = flight.map(([x, y], i) => {
  const k = i / (flight.length - 1);
  const next = flight[Math.max(0, i - 1)];
  return { x, y, w: 11.6 - k * 5.6, deep: 1.05 - k * 0.45, drop: Math.max(0.6, next[1] - y) };
});
const tops = treads.map((q) => `M${(q.x - q.w / 2 + 0.7).toFixed(1)} ${(q.y - q.deep).toFixed(1)}H${(q.x + q.w / 2 - 0.1).toFixed(1)}L${(q.x + q.w / 2 + 0.3).toFixed(1)} ${q.y.toFixed(1)}H${(q.x - q.w / 2).toFixed(1)}Z`).join('');
const risers = treads.map((q) => `M${(q.x - q.w / 2).toFixed(1)} ${q.y.toFixed(1)}H${(q.x + q.w / 2 + 0.3).toFixed(1)}V${(q.y + q.drop).toFixed(1)}H${(q.x - q.w / 2).toFixed(1)}Z`).join('');
const post = treads.filter((_, i) => i % 5 === 0);
const tall = (q: { w: number }) => q.w * 0.92;
const railOn = (side: 1 | -1) => {
  const line: Pt[] = post.map((q) => [q.x + side * (q.w / 2 + 0.3), q.y - tall(q)]);
  const low: Pt[] = post.map((q) => [q.x + side * (q.w / 2 + 0.3), q.y - tall(q) * 0.52]);
  return { posts: post.map((q) => `M${(q.x + side * (q.w / 2 + 0.3)).toFixed(1)} ${(q.y + 0.4).toFixed(1)}V${(q.y - tall(q)).toFixed(1)}`).join(''), rail: curve(line), low: curve(low) };
};
const NEAR_RAIL = railOn(1);
const FAR_RAIL = railOn(-1);
const stairBox: Box = { x: 40, y: -28, w: 70, h: 66 };
const stairs = (p: Palette) => (
  <><Path d={risers} fill={mix(p.stoneShade, p.shadow, 0.08)} /><Path d={tops} fill={mix(p.stone, p.wallLight, 0.4)} /></>
);
const railBox: Box = { x: 40, y: -36, w: 70, h: 72 };
const rail = (p: Palette) => {
  const iron = mix(p.metalShade, p.shadow, 0.55);
  return (
    <>
      <Path d={FAR_RAIL.posts + NEAR_RAIL.posts} stroke={iron} strokeWidth={0.55} strokeLinecap="round" />
      <Path d={NEAR_RAIL.low} stroke={iron} strokeWidth={0.4} fill="none" />
      <Path d={FAR_RAIL.rail + NEAR_RAIL.rail} stroke={mix(p.wood, p.stoneShade, 0.2)} strokeWidth={1} strokeLinecap="round" fill="none" />
    </>
  );
};

/* A plain long house with a gabled entrance: pale walls, a slate roof, tall windows and a narrow terrace. */
const houseBox: Box = { x: 0, y: -58, w: 74, h: 48 };
const PANES = 'M13.4 -37H18.8V-27.6H13.4ZM21.6 -37H27V-27.6H21.6ZM29.8 -37H35.2V-27.6H29.8Z';
const BARS = 'M16.1 -37V-27.6M24.3 -37V-27.6M32.5 -37V-27.6M13.4 -33.6H18.8M21.6 -33.6H27M29.8 -33.6H35.2';
const GABLE_PANE = 'M48.4 -42.4V-45.2L52 -48.6L55.6 -45.2V-42.4Z';
const DOORWAY = 'M49 -38.4H55.2V-25.4H49Z';
const SIDELIGHT = 'M56 -38.4H58.2V-25.4H56Z';
const house = (p: Palette) => {
  const slate = mix(p.stoneShade, p.shadow, 0.42);
  const iron = mix(p.metalShade, p.shadow, 0.55);
  const glass = mix(mix(p.lake, p.shadow, 0.34), lampOf(p), p.lamp * 0.85);
  const timber = mix(p.woodShade, p.stoneShade, 0.25);
  return (
    <>
      <Path d="M3.4 -24H70L68.6 -13.6L56 -14.4L40 -18.4L22 -21.4L4.6 -22.6Z" fill={mix(p.stoneShade, p.stone, 0.35)} />
      <Path d="M5 -22.4H69.4M20 -20.4H69.2M36 -18.4H69M50 -16.4H68.8" stroke={mix(p.stoneShade, p.shadow, 0.3)} strokeWidth={0.3} opacity={0.6} />
      <Path d="M9 -25.2V-41H42V-25.2Z" fill={mix(p.wallLight, p.wallShade, 0.16)} />
      <Path d="M9 -41H42V-38.8H9Z" fill={p.wallShade} opacity={0.8} />
      <Wash d="M6.4 -40L10.8 -50.6H50L43 -40Z" top={mix(slate, p.haze, 0.2)} bottom={slate} />
      <Path d="M9.6 -47.6H46M8.2 -44.2H44" stroke={mix(slate, p.shadow, 0.3)} strokeWidth={0.3} opacity={0.6} />
      <Path d="M41 -25.2V-42.6L52 -53L63 -42.6V-25.2Z" fill={p.wallLight} />
      <Path d="M41 -42.6L52 -53L52 -51L41 -40.6Z" fill={p.wallShade} opacity={0.75} /><Path d="M63 -42.6L52 -53L52 -51L63 -40.6Z" fill={p.wallShade} opacity={0.75} />
      <Path d="M38.6 -40.6L52 -54.9L65.4 -40.6L64.2 -40.6L52 -53.3L39.8 -40.6Z" fill={slate} />
      <Path d={PANES + SIDELIGHT + GABLE_PANE} fill={glass} />
      <Path d={BARS} stroke={mix(p.wallLight, p.stoneShade, 0.35)} strokeWidth={0.4} />
      <Path d={DOORWAY} fill={timber} /><Path d="M50.6 -38.4V-25.4M52.1 -38.4V-25.4M53.6 -38.4V-25.4" stroke={mix(timber, p.shadow, 0.35)} strokeWidth={0.28} />
      <Path d="M54.3 -32.6V-30.4" stroke={mix(p.metal, p.cloud, 0.3)} strokeWidth={0.45} strokeLinecap="round" />
      <Path d="M46.6 -39.6H60.6" stroke={iron} strokeWidth={0.7} />
      <Path d="M2.8 -25.4H70.6V-23.9H2.8Z" fill={mix(p.stone, p.wallLight, 0.45)} />
      <Path d="M4 -25.4V-31.4M10 -25.4V-31.4M16 -25.4V-31.4M22 -25.4V-31.4M28 -25.4V-31.4M34 -25.4V-31.4M40 -25.4V-31.4M64 -25.4V-31.4M69.6 -25.4V-31.4M4 -28.4H40M64 -28.4H69.6" stroke={iron} strokeWidth={0.36} />
      <Path d="M3.6 -31.4H40.4M63.6 -31.4H70" stroke={mix(p.wood, p.stoneShade, 0.2)} strokeWidth={0.8} strokeLinecap="round" />
    </>
  );
};
const eveningBox: Box = { x: -12, y: -72, w: 112, h: 80 };
const eveningGlow = (p: Palette) => {
  const light = mix(p.sun, p.marigold, 0.4);
  return (
    <>
      <Pools at={[[52, -33, 38, 30], [24, -32, 32, 18]]} tone={lampOf(p)} strong={0.42} />
      <Path d={PANES + SIDELIGHT + GABLE_PANE} fill={light} /><Path d={BARS} stroke={mix(p.woodShade, p.shadow, 0.2)} strokeWidth={0.4} />
      <Path d="M49 -24H58.4L70 -8Q61 -5.6 54 -9Z" fill={lampOf(p)} opacity={0.16} />
    </>
  );
};
export const Independent = memo(function Independent({ on, dusk, evening }: { on: boolean } & Evening) {
  const { t, shown } = usePresence(on, T.goal.independent, 700);
  const climb = useDerivedValue(() => easeInOut(span(t.value, 0, 0.5)));
  const railUp = useDerivedValue(() => easeInOut(span(t.value, 0.16, 0.64)));
  const raise = useDerivedValue(() => easeInOut(span(t.value, 0.4, 1)));
  const home = useAnimatedStyle(() => ({ opacity: easeInOut(span(dusk.value, EVENING.house[0], EVENING.house[1])) }));
  if (!shown) return null;
  return (
    <Group depth={0.85}>
      <Unroll box={houseBox} u={raise}>{house}</Unroll>
      {evening ? <Sprite box={eveningBox} style={home}>{eveningGlow}</Sprite> : null}
      <Unroll box={stairBox} u={climb}>{stairs}</Unroll>
      <Unroll box={railBox} u={railUp}>{rail}</Unroll>
    </Group>
  );
});
