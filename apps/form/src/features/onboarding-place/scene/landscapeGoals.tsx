// What each hope adds to the view. Every one arrives, idles and leaves in its own way.
import { memo } from 'react';
import { interpolate, useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { easeInOut, easeOut, Group, Holder, Lamp, land, Pools, rest, span, Sprite, Unroll, useIdle, usePresence, Wash } from './landscapeParts';
import { boulder, curve, glint, ribbon, walk, type Pt } from './landscapeShapes';
import { amount, EVENING, time as T } from './landscapeTokens';
import { useStage, type Box } from './stage';

const FOOT = [0.5, 1] as const;
const skin = (p: Palette) => mix(p.wood, p.wallLight, 0.42);
const night = (p: Palette) => mix(p.leafDeep, p.shadow, 0.55);
const lampOf = (p: Palette) => mix(p.marigold, p.sun, 0.3);

/** The evening's one clock, and whether it has begun. */
type Evening = { dusk: SharedValue<number>; evening: boolean };

/* ---------------- less pain: a smooth path down to the boat, and a place to sit ---------------- */

const WAY: Pt[] = [[-34, -45], [-14, -33], [14, -23], [40, -14], [46, -3], [27, 7], [18, 18], [46, 28.4], [88, 32], [116, 31], [134, 28.6]];
const WAY_SHAPE = ribbon(WAY, 3.8, 10.5, 0.6);
const WAY_EDGE = ribbon(WAY.map(([x, y]) => [x + 0.4, y + 1] as const), 5, 12, 0.64);
const way = (p: Palette) => <><Path d={WAY_EDGE} fill={mix(mix(p.hillNear, p.meadow, 0.3), p.tree, 0.3)} /><Path d={WAY_SHAPE} fill={mix(p.path, p.sun, 0.25)} /></>;
/** Uncovered in two sweeps: down the hill, then along the shore to the jetty. */
const downBox: Box = { x: -44, y: -52, w: 106, h: 76.4 };
const alongBox: Box = { x: 10, y: 24, w: 134, h: 15 };
const benchBox: Box = { x: 151, y: 31, w: 28, h: 17.5 };
const bench = (p: Palette) => (
  <>
    <Path d="M153 47A12 1.5 0 0 1 177 47A12 1.5 0 0 1 153 47Z" fill={p.shadow} opacity={0.2} />
    <Path d="M156 34.6V46.8M174 34.6V46.8" stroke={mix(p.woodShade, p.shadow, 0.25)} strokeWidth={1.5} strokeLinecap="round" />
    <Path d="M154 34.4H176" stroke={mix(p.wood, p.sun, 0.18)} strokeWidth={2.1} strokeLinecap="round" />
    <Path d="M154 37.5H176" stroke={p.wood} strokeWidth={2} strokeLinecap="round" />
    <Path d="M153.4 41.8H176.6" stroke={mix(p.wood, p.sun, 0.3)} strokeWidth={2.4} strokeLinecap="round" />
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

/* ---------------- stronger: big stones, balanced ---------------- */

const CX = 330;
const STONES = [
  { w: 42, h: 15, x: 0, y: 66, seed: 4, lean: 0 }, { w: 32, h: 12.5, x: 1.6, y: 52, seed: 12, lean: -2 }, { w: 26, h: 14, x: -1.4, y: 40.4, seed: 23, lean: 2.5 },
  { w: 18, h: 9.5, x: 1.2, y: 27.4, seed: 31, lean: -3 }, { w: 12, h: 9.5, x: 0, y: 18.6, seed: 46, lean: 4 },
].map((q) => ({
  ...q, d: boulder(CX + q.x, q.y, q.w, q.h, q.seed), shine: glint(CX + q.x - q.w * 0.1, q.y - q.h * 0.76, q.w * 0.5, q.h * 0.17),
  box: { x: CX + q.x - q.w / 2 - 3, y: q.y - q.h - 3, w: q.w + 6, h: q.h + 6 } as Box,
}));
const cairnShade: Box = { x: CX - 30, y: 58, w: 62, h: 14 };
const shade = (p: Palette) => <Path d={`M${CX - 26} 65.6A28 4.6 0 0 1 ${CX + 30} 65.6A28 4.6 0 0 1 ${CX - 26} 65.6Z`} fill={mix(p.meadowDeep, p.shadow, 0.35)} opacity={0.42} />;
const Stone = memo(function Stone({ index, t }: { index: number; t: SharedValue<number> }) {
  const { unit } = useStage();
  const q = STONES[index];
  const style = useAnimatedStyle(() => {
    const k = span(t.value, index * 0.15, index * 0.15 + 0.4);
    const fall = land(k);
    // It lands on one edge and lies down flat, once.
    const tilt = (index % 2 ? 1 : -1) * (1 - easeInOut(span(k, 0.55, 1))) * 5;
    return { opacity: Math.min(1, k * 6), transform: [{ translateY: (fall - 1) * (58 - index * 4) * unit }, { rotate: `${q.lean + tilt}deg` }] };
  });
  return (
    <Sprite box={q.box} pivot={[0.5, 0.8]} style={style}>
      {(p) => <><Wash d={q.d} top={mix(p.stone, p.cloud, 0.22)} mid={[0.5, p.stone]} bottom={mix(p.stoneShade, p.shadow, 0.12)} /><Path d={q.shine} fill={mix(p.cloud, p.sun, 0.3)} opacity={0.5} />{index === 2 ? <Path d={`M${CX - 10} 35.6Q${CX - 2} 33.4 ${CX + 8} 35.4`} stroke={p.stoneShade} strokeWidth={0.8} fill="none" opacity={0.6} /> : null}</>}
    </Sprite>
  );
});
const topLight: Box = { x: CX - 22, y: -18, w: 44, h: 44 };
const topLantern = (p: Palette) => (
  <>
    <Path d={`M${CX - 3} 9.6H${CX + 3}L${CX + 2.5} 1.6H${CX - 2.5}Z`} fill={mix(p.woodShade, p.shadow, 0.4)} />
    <Path d={`M${CX - 3} 1.6L${CX} -1L${CX + 3} 1.6ZM${CX - 1.6} -0.8A1.8 1.8 0 0 1 ${CX + 1.6} -0.8`} fill={mix(p.woodShade, p.shadow, 0.4)} stroke={mix(p.woodShade, p.shadow, 0.4)} strokeWidth={0.5} />
    <Path d={`M${CX - 1.7} 8.2H${CX + 1.7}V2.8H${CX - 1.7}Z`} fill={lampOf(p)} /><Lamp x={CX} y={5.4} r={20} p={p} />
  </>
);
export const Stronger = memo(function Stronger({ on, dusk, evening }: { on: boolean } & Evening) {
  const { unit } = useStage();
  const { t, shown } = usePresence(on, T.goal.stronger, 620);
  const ground = useAnimatedStyle(() => ({ opacity: span(t.value, 0.1, 0.24), transform: [{ scaleX: 0.5 + 0.5 * easeOut(span(t.value, 0.1, 0.3)) }] }));
  const set = useAnimatedStyle(() => {
    const k = easeOut(span(dusk.value, EVENING.cairn[0], EVENING.cairn[1]));
    return { opacity: k, transform: [{ translateY: (k - 1) * 5 * unit }] };
  });
  if (!shown) return null;
  return <Group><Sprite box={cairnShade} style={ground}>{shade}</Sprite>{STONES.map((_, i) => <Stone key={i} index={i} t={t} />)}{evening ? <Sprite box={topLight} style={set}>{topLantern}</Sprite> : null}</Group>;
});

/* ---------------- keep up with family: a kite over the lake ---------------- */

const HAND = [199.6, 27.6] as const;
const KITE = [124, -113] as const;
const [kx, ky] = KITE;
const stringBox: Box = { x: kx, y: ky, w: HAND[0] - kx, h: HAND[1] - ky };
const string = (p: Palette) => <Path d={`M${HAND[0]} ${HAND[1]}Q182 -58 ${kx} ${ky}`} stroke={mix(p.cloud, p.wood, p.lamp > 0.5 ? 0.2 : 0.35)} strokeWidth={0.8} fill="none" opacity={0.85} />;
const kiteBox: Box = { x: kx - 18, y: ky - 24, w: 36, h: 48 };
const kite = (p: Palette) => (
  <G transform={`rotate(-26 ${kx} ${ky})`}>
    <Path d={`M${kx} ${ky - 18}L${kx - 9} ${ky - 5}L${kx} ${ky + 21}Z`} fill={p.coral} /><Path d={`M${kx} ${ky - 18}L${kx + 9} ${ky - 5}L${kx} ${ky + 21}Z`} fill={mix(p.coral, p.clay, 0.6)} />
    <Path d={`M${kx} ${ky - 18}L${kx - 4.2} ${ky - 11.9}H${kx + 4.2}Z`} fill={mix(p.marigold, p.cloud, 0.25)} />
  </G>
);
/** One long, thin ribbon. */
const tailBox: Box = { x: kx + 2, y: ky + 14, w: 30, h: 56 };
const tail = (p: Palette) => <Path d={`M${kx + 9.2} ${ky + 18.8}C${kx + 17} ${ky + 30} ${kx + 6.4} ${ky + 38} ${kx + 13.4} ${ky + 50}C${kx + 17} ${ky + 56} ${kx + 16} ${ky + 61} ${kx + 20} ${ky + 66}`} stroke={mix(p.marigold, p.coral, 0.25)} strokeWidth={1.2} fill="none" strokeLinecap="round" />;

/* Two people hand in hand, drawn at the size of the view: a grown-up and a child of eight or so. */
const PAIR = [210, 58] as const;
const pairBox: Box = { x: 198, y: 26, w: 26, h: 34 };
const pair = (p: Palette) => {
  const hair = mix(p.woodShade, p.shadow, 0.25);
  return (
    <>
      <Path d="M200.6 58.3A10 1.3 0 0 1 221.4 58.3A10 1.3 0 0 1 200.6 58.3Z" fill={p.shadow} opacity={0.2} />
      <Path d="M203.4 44.4L203 57.8H205.2L206.5 48.4L208 57.8H210.2L209.5 44.4Z" fill={night(p)} />
      <Path d="M209 36.4C210.2 39 210.9 42 211 45.4" stroke={mix(p.teal, p.leafDeep, 0.5)} strokeWidth={1.9} strokeLinecap="round" fill="none" />
      <Path d="M203.2 36.6C203.5 34.8 204.8 34.3 206.4 34.3C208 34.3 209.3 34.8 209.7 36.6L210 45.6C207.7 46.3 205.3 46.3 203 45.6Z" fill={mix(p.teal, p.leafDeep, 0.15)} />
      <Path d="M205.6 32H207.3V35H205.6Z" fill={skin(p)} /><Ellipse cx={206.3} cy={30.7} rx={2} ry={2.4} fill={skin(p)} />
      <Path d="M204.2 30.6C203.8 27.4 208.7 27.2 208.8 30.8C208.8 32.2 208.3 33 207.7 33.2C207.9 31.6 207.4 30.4 206.5 29.8C205.8 30.2 204.9 30.4 204.2 30.6Z" fill={hair} />
      <Path d="M214.7 50.6L214.4 58.2H216L216.9 52.8L217.9 58.2H219.5L219.1 50.6Z" fill={mix(night(p), p.teal, 0.3)} />
      <Path d="M215.2 46.4L211.4 45.8" stroke={mix(p.marigold, p.clay, 0.5)} strokeWidth={1.6} strokeLinecap="round" /><Circle cx={211.2} cy={45.9} r={0.95} fill={skin(p)} />
      <Path d="M214.6 46.2C214.9 45 215.8 44.6 216.9 44.6C218 44.6 218.9 45 219.2 46.2L219.6 51.4C217.8 52 216 52 214.2 51.4Z" fill={mix(p.marigold, p.clay, 0.2)} />
      <Path d="M219 46.6L220.4 50.6" stroke={mix(p.marigold, p.clay, 0.5)} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M216.3 43H217.6V45.2H216.3Z" fill={skin(p)} /><Ellipse cx={216.8} cy={41.8} rx={1.75} ry={2} fill={skin(p)} />
      <Path d="M215 41.6C214.7 38.9 218.9 38.8 218.9 41.8C218.9 43.2 218.5 44 218 44.2C218.1 42.8 217.7 41.7 217 41.1C216.4 41.5 215.6 41.6 215 41.6Z" fill={mix(p.woodShade, p.clay, 0.35)} />
    </>
  );
};
const armBox: Box = { x: 197, y: 26, w: 10, h: 13 };
const SHOULDER = [(204.4 - armBox.x) / armBox.w, (36.6 - armBox.y) / armBox.h] as const;
const arm = (p: Palette) => <><Path d="M204.4 36.6L201.4 33L200 29" stroke={mix(p.teal, p.leafDeep, 0.35)} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" /><Circle cx={199.7} cy={28} r={1} fill={skin(p)} /></>;

/* The way home: along the shore, up the steps to the door. Each place has its own depth, so the walk lands right. */
const HOMEWARD: Pt[] = [[210, 58], [172, 52.4], [132, 40], [104, 34], [97, 25.4], [87.5, 11.6], [76.5, -0.8], [66, -11.6], [60.4, -19], [62.4, -23]];
const homeLine = walk(HOMEWARD, 6);
let homeLong = 0;
const homeReach = homeLine.map(([x, y], i) => { if (i) homeLong += Math.hypot(x - homeLine[i - 1][0], y - homeLine[i - 1][1]); return homeLong; });
const HOME = {
  at: homeReach.map((d) => d / homeLong), x: homeLine.map((q) => q[0]), y: homeLine.map((q) => q[1]),
  depth: homeLine.map((_, i) => 1 - 0.15 * Math.min(1, i / 18)), size: homeLine.map((_, i) => (i <= 18 ? 1 - (i / 18) * 0.2 : 0.8 - ((i - 18) / (homeLine.length - 19)) * 0.38)),
};
/** With no steps on the hill they walk round the lake, and are seen again beside the lit cottage. */
const roundBox: Box = { x: 182, y: -10, w: 12, h: 11 };
const round = (p: Palette) => <G transform="translate(187 0) scale(0.27) translate(-210 -58)">{pair(p)}</G>;

export const Family = memo(function Family({ on, steps: up, dusk, evening }: { on: boolean; /** The steps are there to climb. */ steps: boolean } & Evening) {
  const { cam, unit } = useStage();
  const { t, shown } = usePresence(on, T.goal['keep-up-family'], 700);
  const air = useIdle(T.kite, { on: shown && !evening });
  const high = useDerivedValue(() => easeInOut(span(t.value, 0.26, 1)) * (1 - easeInOut(span(dusk.value, EVENING.kite[0], EVENING.kite[1]))));
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${(air.value - 0.5) * 2 * amount.kiteSway + (1 - high.value) * 7}deg` }] }));
  const line = useAnimatedStyle(() => ({ opacity: Math.min(1, high.value * 5), transform: [{ scale: Math.max(0.001, high.value) }] }));
  const climb = (turn: (v: number, k: number) => number) => () => {
    'worklet';
    return {
      opacity: Math.min(1, high.value * 5),
      transform: [
        { translateX: (1 - high.value) * (HAND[0] - kx) * unit }, { translateY: (1 - high.value) * (HAND[1] - ky) * unit },
        { scale: 0.35 + high.value * 0.65 }, { rotate: `${turn(air.value, high.value)}deg` },
      ],
    };
  };
  const fly = useAnimatedStyle(climb((v, k) => { 'worklet'; return (0.5 - v) * 2 * amount.kiteTilt + (1 - k) * 18; }));
  const trailing = useAnimatedStyle(climb((v, k) => { 'worklet'; return (v - 0.5) * 11 + (1 - k) * 26; }));
  const reel = useAnimatedStyle(() => ({ transform: [{ rotate: `${-138 * easeInOut(span(dusk.value, EVENING.kite[1] - 0.04, EVENING.kite[1] + 0.04))}deg` }] }));
  const go = useAnimatedStyle(() => {
    const k = easeOut(span(t.value, 0, 0.3));
    const u = up ? span(dusk.value, EVENING.home[0], EVENING.home[1]) : span(dusk.value, EVENING.home[0], EVENING.home[1]) * 0.4;
    const d = interpolate(u, HOME.at, HOME.depth);
    const near = cam.zoom.value;
    const there = (1 + (near - 1) * d) / near;
    const pan = cam.x.value - 195;
    const x = 195 + pan + (interpolate(u, HOME.at, HOME.x) - 195 - pan * d) * there;
    const y = interpolate(u, HOME.at, HOME.y) * there;
    const tread = Math.abs(Math.sin(u * 60)) * 0.7 * (u > 0 && u < 1 ? 1 : 0) + Math.abs(Math.sin(k * 9)) * 0.7 * (1 - k);
    return {
      opacity: k * (up ? 1 : 1 - span(u, 0.24, 0.38)),
      transform: [
        { translateX: (x - PAIR[0] + (1 - k) * 26) * unit }, { translateY: (y - PAIR[1] - tread) * unit },
        { scale: interpolate(u, HOME.at, HOME.size) * there },
      ],
    };
  });
  const arrived = useAnimatedStyle(() => ({ opacity: easeOut(span(dusk.value, 0.66, 0.8)) }));
  if (!shown) return null;
  return (
    <>
      {evening && !up ? <Group depth={0.5}><Sprite box={roundBox} style={arrived}>{round}</Sprite></Group> : null}
      <Group>
        <Holder style={swing} around={HAND}>
          <Sprite box={stringBox} pivot={CORNER} style={line}>{string}</Sprite>
          <Sprite box={tailBox} pivot={TAIL_ROOT} style={trailing}>{tail}</Sprite>
          <Sprite box={kiteBox} style={fly}>{kite}</Sprite>
        </Holder>
        <Holder style={go} around={PAIR}>
          <Sprite box={armBox} pivot={SHOULDER} style={reel}>{arm}</Sprite>
          <Sprite box={pairBox}>{pair}</Sprite>
        </Holder>
      </Group>
    </>
  );
});
const CORNER = [1, 1] as const;
const TAIL_ROOT = [(kx - tailBox.x) / tailBox.w, (ky - tailBox.y) / tailBox.h] as const;

/* ---------------- independent: steps up to your own front door ---------------- */

const CLIMB: Pt[] = [[100, 33], [97, 25.5], [92.5, 18.5], [87.5, 11.8], [82, 5.4], [76.5, -0.6], [71, -6.2], [66, -11.4], [61.4, -16.2], [57.4, -20.6], [54.2, -24.6]];
const steps = CLIMB.map(([x, y], i) => {
  const k = i / (CLIMB.length - 1);
  const w = 17 - k * 8.5;
  const h = 3.2 - k * 1.3;
  return { x, y, w, h, box: { x: x - w / 2 - 2, y: y - h - 2, w: w + 4, h: h * 2 + 5 } as Box };
});
const Step = memo(function Step({ index, t }: { index: number; t: SharedValue<number> }) {
  const { unit } = useStage();
  const q = steps[index];
  const style = useAnimatedStyle(() => {
    const k = span(t.value, index * 0.042, index * 0.042 + 0.13);
    return { opacity: easeOut(k), transform: [{ translateY: (1 - rest(k)) * 4 * unit }] };
  });
  const top = `M${q.x - q.w / 2 + 1.4} ${q.y - q.h}H${q.x + q.w / 2 - 0.4}L${q.x + q.w / 2 + 0.4} ${q.y}H${q.x - q.w / 2}Z`;
  const front = `M${q.x - q.w / 2} ${q.y - 0.2}H${q.x + q.w / 2 + 0.4}V${q.y + q.h * 0.86}Q${q.x} ${q.y + q.h * 1.1} ${q.x - q.w / 2} ${q.y + q.h * 0.86}Z`;
  return <Sprite box={q.box} style={style}>{(p) => <><Path d={front} fill={mix(p.stoneShade, p.shadow, 0.12)} /><Path d={top} fill={mix(p.stone, p.cloud, 0.45)} stroke={mix(p.stone, p.cloud, 0.45)} strokeWidth={0.6} strokeLinejoin="round" /></>}</Sprite>;
});
const RAIL: Pt[] = steps.filter((_, i) => i % 2 === 0).map((q, i) => [q.x + q.w / 2 + 1.6, q.y - 13 + i * 1.1]);
const posts = steps.filter((_, i) => i % 2 === 0).map((q, i) => `M${q.x + q.w / 2 + 1.6} ${q.y + 0.6}V${q.y - 13 + i * 1.1}`).join('');
const railBox: Box = { x: 52, y: -40, w: 64, h: 78 };
const rail = (p: Palette) => (
  <>
    <Path d={posts} stroke={mix(p.woodShade, p.shadow, 0.1)} strokeWidth={1.5} strokeLinecap="round" />
    <Path d={curve(RAIL)} stroke={mix(p.wood, p.sun, 0.22)} strokeWidth={2.1} strokeLinecap="round" fill="none" />
  </>
);
const houseBox: Box = { x: 20, y: -76, w: 46, h: 52 };
const DOOR = { x: 49, y: -40, w: 8.4, h: 14.4 };
const doorHole = `M${DOOR.x} ${DOOR.y + DOOR.h}V${DOOR.y + 2.4}Q${DOOR.x + DOOR.w / 2} ${DOOR.y - 1.6} ${DOOR.x + DOOR.w} ${DOOR.y + 2.4}V${DOOR.y + DOOR.h}Z`;
const house = (p: Palette) => (
  <>
    <Path d="M52.5 -70.5H57V-58H52.5Z" fill={mix(p.clay, p.stoneShade, 0.35)} />
    <Path d="M26.6 -25.4V-46H60.6V-25.4Q44 -23.6 26.6 -25.4Z" fill={p.wallLight} />
    <Path d="M26.6 -46H60.6V-41.6H26.6Z" fill={p.wallShade} opacity={0.7} />
    <Path d="M22.6 -44.6L32.4 -62.4Q33 -63.4 34.4 -63.4H52.8Q54.2 -63.4 54.8 -62.4L64.6 -44.6Q65.2 -43.2 63.4 -43.2H23.8Q22 -43.2 22.6 -44.6Z" fill={p.clay} />
    <Path d="M32.4 -62.4Q33 -63.4 34.4 -63.4H52.8Q54.2 -63.4 54.8 -62.4L57.4 -57.6H29.8Z" fill={mix(p.clay, p.sun, 0.22)} />
    <Path d="M31 -38.6H43V-29.8H31Z" fill={mix(p.wood, p.wallLight, 0.15)} />
    <Path d="M32.2 -37.6H36.4V-30.8H32.2ZM37.6 -37.6H41.8V-30.8H37.6Z" fill={mix(mix(p.lake, p.cloud, 0.35), lampOf(p), p.lamp)} />
    <Path d={doorHole} fill={lampOf(p)} />
    <Path d="M30.4 -28.6H43.6" stroke={p.leaf} strokeWidth={2.6} strokeLinecap="round" /><Path d="M32.4 -30h0.1M37 -30.2h0.1M41.4 -30h0.1" stroke={p.flower} strokeWidth={2.2} strokeLinecap="round" />
  </>
);
const doorBox: Box = { x: DOOR.x, y: DOOR.y - 1, w: DOOR.w, h: DOOR.h + 1 };
const door = (p: Palette) => <><Path d={doorHole} fill={p.teal} /><Circle cx={DOOR.x + DOOR.w - 1.9} cy={DOOR.y + 8.6} r={0.8} fill={p.marigold} /></>;
const glowBox: Box = { x: 26, y: -58, w: 62, h: 52 };
const DOOR_GLOW = [[53.2, -32, 24, 22]] as const;
const doorGlow = (p: Palette) => (
  <>
    <Pools at={DOOR_GLOW} tone={lampOf(p)} strong={0.3 + p.lamp * 0.4} />
    <Path d="M49.4 -25.4H57.2L66 -13.6Q58 -10.6 49 -13.6Z" fill={lampOf(p)} opacity={0.3 + p.lamp * 0.14} />
  </>
);
const eveningBox: Box = { x: 4, y: -78, w: 96, h: 80 };
const eveningGlow = (p: Palette) => (
  <>
    <Pools at={[[53.2, -30, 40, 34], [37, -34, 26, 22]]} tone={lampOf(p)} strong={0.5} />
    <Path d="M32.2 -37.6H36.4V-30.8H32.2ZM37.6 -37.6H41.8V-30.8H37.6Z" fill={mix(p.sun, p.marigold, 0.45)} />
    <Path d="M50.6 -25.6H57L74 -4Q62 -0.6 53 -5Z" fill={lampOf(p)} opacity={0.26} />
  </>
);
export const Independent = memo(function Independent({ on, dusk, evening }: { on: boolean } & Evening) {
  const { t, shown } = usePresence(on, T.goal.independent, 700);
  const railUp = useDerivedValue(() => easeInOut(span(t.value, 0.3, 0.6)));
  const raise = useDerivedValue(() => easeInOut(span(t.value, 0.42, 0.78)));
  const open = useAnimatedStyle(() => {
    const k = easeInOut(span(t.value, 0.8, 1));
    return { opacity: span(t.value, 0.56, 0.62), transform: [{ scaleX: 1 - 0.7 * k }, { skewY: `${-10 * k}deg` }] };
  });
  const light = useAnimatedStyle(() => ({ opacity: easeOut(span(t.value, 0.84, 1)) }));
  const home = useAnimatedStyle(() => ({ opacity: easeInOut(span(dusk.value, EVENING.house[0], EVENING.house[1])) }));
  if (!shown) return null;
  return (
    <Group depth={0.85}>
      <Unroll box={houseBox} u={raise}>{house}</Unroll>
      <Sprite box={doorBox} pivot={HINGE} style={open}>{door}</Sprite>
      <Sprite box={glowBox} style={light}>{doorGlow}</Sprite>
      {evening ? <Sprite box={eveningBox} style={home}>{eveningGlow}</Sprite> : null}
      {steps.map((_, i) => <Step key={i} index={i} t={t} />)}
      <Unroll box={railBox} u={railUp}>{rail}</Unroll>
    </Group>
  );
});
const HINGE = [0, 1] as const;
