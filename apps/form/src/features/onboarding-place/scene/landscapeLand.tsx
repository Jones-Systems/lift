// The land: far ranges, wooded hills, the lake and its shores, the meadow at our feet. Shapes are world units.
import { memo, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { Group, Holder, Lamp, Pools, Sprite, Wash, easeOut, rest, span, useIdle, usePresence } from './landscapeParts';
import { curve, dot, glint, hand, heightAt, joinCrowns, land, oak, pine, range, tuft, walk, type Pt } from './landscapeShapes';
import { along, level } from './landscapeSky';
import { amount, BY_MOMENT, EVENING, FAR_LEFT, FAR_RIGHT, SUN, WIDEST, time as T } from './landscapeTokens';
import { jetty } from './landscapeBoat';
import { TRAIL_EDGE, TRAIL_SHAPE } from './landscapeTrail';
import { Layer, Timed, useStage, type Box } from './stage';

/** How far a sheet at this depth must reach: past the widest camera, and no further, because sheets cost memory. */
export function useReach(depth: number): (y: number, h: number) => Box {
  const { width, unit } = useStage();
  return useMemo(() => {
    const seen = width / unit / 2 / (1 + (WIDEST.zoom - 1) * depth);
    const half = Math.min((FAR_RIGHT - FAR_LEFT) / 2, seen + WIDEST.pan * depth + WIDEST.spare);
    return (y: number, h: number) => ({ x: 195 - half, y, w: half * 2, h });
  }, [width, unit, depth]);
}
/** One full-width sheet of land. */
function Sheet({ y, h, depth, children }: { y: number; h: number; depth: number; children: (p: Palette) => ReactNode }) {
  const reach = useReach(depth);
  const box = useMemo(() => reach(y, h), [reach, y, h]);
  return <Layer box={box} depth={depth}>{children}</Layer>;
}

/* ---------------- far ranges ---------------- */

const PALE = range([
  [-350, -50], [-300, -84], [-244, -50], [-190, -92], [-128, -52], [-70, -88], [-22, -58], [24, -84], [66, -54], [92, -62], [126, -34], [166, -70],
  [196, -58], [222, -72], [250, -30], [296, -88], [330, -60], [376, -94], [430, -56], [490, -90], [560, -52], [630, -86], [740, -50],
], 30, 0.2, 11);
const MAIN = range([
  [-350, -30], [-280, -84], [-214, -30], [-150, -96], [-86, -34], [-34, -86], [6, -48], [48, -112], [100, -34], [116, -40], [128, -22], [184, -158],
  [230, -50], [238, -54], [254, -18], [306, -118], [352, -50], [404, -124], [458, -40], [520, -100], [590, -36], [660, -92], [740, -30],
], 20, 0.17, 5);

const pale = (p: Palette) => {
  const top = mix(p.hillFar, p.haze, 0.42);
  return <><Wash d={PALE.body} top={top} bottom={mix(p.haze, p.hillFar, 0.1)} /><Path d={PALE.west} fill={p.haze} opacity={0.16} /></>;
};
const mainBody = (p: Palette) => (
  <>
    <Wash d={MAIN.body} top={p.hillFar} mid={[0.62, mix(p.hillFar, p.haze, 0.26)]} bottom={mix(p.hillFar, p.haze, 0.72)} />
    {p.look === 'clear' ? null : <Path d={MAIN.folds} fill={p.hillMid} opacity={0.17} />}
    <Path d={MAIN.snow} fill={mix(p.cloud, p.sun, 0.25)} opacity={p.lamp > 0.6 ? 0.5 : 0.78} />
  </>
);
const faceLight = (d: string) => (p: Palette) => <Wash d={d} top={mix(p.sun, p.glow, 0.45)} bottom={p.haze} fadeBottom={0} opacity={0.62} />;
const faceDark = (d: string) => (p: Palette) => <Wash d={d} top={mix(p.hillMid, p.hillFar, 0.25)} bottom={p.hillFar} fadeBottom={0} opacity={0.5} />;
const westLight = faceLight(MAIN.west);
const eastLight = faceLight(MAIN.east);
const westDark = faceDark(MAIN.west);
const eastDark = faceDark(MAIN.east);
const litFrom = (light: typeof westLight, dark: typeof westDark) => (p: Palette) => <>{dark(p)}{light(p)}</>;
const morningFaces = litFrom(westLight, eastDark);
const eveningFaces = litFrom(eastLight, westDark);

/** The mountains. The light walks round their faces with the day, and they stand taller for "build muscle". */
export const Mountains = memo(function Mountains({ day, taller }: { day: SharedValue<number>; taller: boolean }) {
  const reach = useReach(0.24);
  const { t } = usePresence(taller, T.goal['build-muscle'], 900);
  const box = useMemo(() => reach(-176, 176), [reach]);
  const rise = useAnimatedStyle(() => ({ transform: [{ scaleY: amount.peakRest + (1 - amount.peakRest) * rest(easeOut(t.value)) }] }));
  const west = useAnimatedStyle(() => ({ opacity: level(BY_MOMENT.west, day.value) }));
  const east = useAnimatedStyle(() => ({ opacity: level(BY_MOMENT.east, day.value) }));
  const low = useMemo(() => [0.5, 1] as const, []);
  return (
    <>
      <Sheet y={-100} h={130} depth={0.16}>{pale}</Sheet>
      <Group depth={0.24}>
        <Sprite box={box} pivot={low} style={rise}>{mainBody}</Sprite>
        <Sprite box={box} pivot={low} style={[rise, west]}>{morningFaces}</Sprite>
        <Sprite box={box} pivot={low} style={[rise, east]}>{eveningFaces}</Sprite>
      </Group>
    </>
  );
});

const hutBox: Box = { x: 156, y: -92, w: 44, h: 44 };
const hut = (p: Palette) => <><Path d="M174.6 -67.6L178 -70.4L181.4 -67.6V-64.4H174.6Z" fill={mix(p.woodShade, p.shadow, 0.3)} /><Lamp x={178} y={-66} r={17} p={p} /></>;
/** For "build muscle", in the evening: someone is up at the hut on the high peak. */
export const PeakLight = memo(function PeakLight({ dusk }: { dusk: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: easeOut(span(dusk.value, EVENING.peak[0], EVENING.peak[1])) }));
  return <Group depth={0.24}><Sprite box={hutBox} style={style}>{hut}</Sprite></Group>;
});

/* ---------------- middle hills ---------------- */

const ROLL: Pt[] = [[-350, -26], [-270, -50], [-180, -26], [-90, -52], [-10, -34], [50, -44], [104, -24], [150, -15], [196, -25], [244, -14], [300, -34], [372, -50], [450, -30], [540, -48], [640, -26], [740, -40]];
const rollLine = walk(ROLL, 12);
const rollHand = hand(19);
let rollTrees = '';
for (let x = -340; x < 735; x += 3.1 + rollHand() * 4.2) {
  if (rollHand() < 0.24) x += 7;
  rollTrees += pine(x, heightAt(rollLine, x) + 2.4, 5.5 + rollHand() ** 2 * 7.5, rollHand);
}
const rollPatch = [curve([[20, -30], [50, -36], [84, -26], [70, -18], [36, -20], [20, -30]]), curve([[268, -18], [300, -26], [332, -30], [322, -18], [288, -12], [268, -18]]), curve([[-60, -36], [-30, -34], [-8, -26], [-30, -20], [-62, -26], [-60, -36]])].join('');
const roll = (p: Palette) => (
  <>
    <Path d={rollTrees} fill={mix(p.hillMid, p.tree, 0.3)} />
    <Wash d={land(ROLL, 6)} top={mix(p.hillMid, p.haze, 0.12)} bottom={mix(p.hillMid, p.haze, 0.55)} />
    <Path d={rollPatch} fill={mix(p.hillNear, p.sun, 0.3)} opacity={0.32} />
  </>
);

/* ---------------- far shore ---------------- */

const BANK: Pt[] = [[-350, -9], [-240, -14], [-140, -8], [-40, -13], [40, -8], [100, -11], [146, -6], [190, -7], [232, -10], [280, -8], [360, -14], [460, -9], [580, -13], [740, -8]];
const bankLine = walk(BANK, 10);
const bankHand = hand(63);
const bankPines: string[] = [];
const bankOaks: ReturnType<typeof oak>[] = [];
for (let x = -340; x < 735; x += 4.6 + bankHand() * 7) {
  if (x > 160 && x < 187) continue;
  const y = heightAt(bankLine, x) + 6.5;
  const near = 1 - Math.min(1, Math.abs(x - 186) / 130);
  if (bankHand() < 0.42) bankPines.push(pine(x, y, 11 + bankHand() * 9 - near * 3, bankHand));
  else bankOaks.push(oak(x, y, 9 + bankHand() * 6 - near * 2, bankHand));
}
const bankCrowns = joinCrowns(bankOaks);
const COTTAGE = {
  wall: 'M167.5 -1.2V-7.4H180V-1.2Z', roof: 'M165.8 -7L169.8 -13H177.8L181.8 -7Z', chimney: 'M176 -15.4H178V-11.5H176Z',
  panes: 'M169.4 -5.8H171.6V-3.4H169.4ZM176 -5.8H178.2V-3.4H176Z', door: 'M172.7 -5.6H174.9V-1.2H172.7Z',
};
const bankArt = (p: Palette, mirrored = false) => {
  const soft = mirrored ? 0 : 0.2;
  const lit = mix(p.marigold, p.sun, 0.35);
  return (
    <>
      <Path d={bankPines.join('')} fill={mix(p.tree, p.hillMid, 0.3 + soft)} />
      <Path d={bankCrowns.dark} fill={mix(p.tree, p.hillNear, 0.35 + soft)} />
      {mirrored ? null : <Path d={bankCrowns.light} fill={mix(p.treeLight, p.haze, 0.12)} opacity={0.75} />}
      <Wash d={land(BANK, 3)} top={mix(p.hillNear, p.treeLight, 0.4)} bottom={mix(p.hillNear, p.tree, 0.35)} />
      <Path d={COTTAGE.wall} fill={mix(p.wall, p.haze, 0.2)} />
      <Path d={COTTAGE.roof} fill={mix(p.clay, p.hillMid, 0.2)} />
      <Path d={COTTAGE.chimney} fill={mix(p.clay, p.hillMid, 0.4)} />
      <Path d={COTTAGE.door} fill={mix(p.woodShade, p.hillMid, 0.2)} />
      <Path d={COTTAGE.panes} fill={mix(mix(p.hillFar, p.lake, 0.5), lit, Math.min(1, p.lamp * 1.4))} />
      {p.lamp > 0.4 ? <Path d={dot(170.5, -4.6, 5) + dot(177.1, -4.6, 5)} fill={lit} opacity={0.2 * p.lamp} /> : null}
    </>
  );
};
const bank = (p: Palette) => bankArt(p);

/** A thread of smoke from the cottage across the water. */
const SMOKE = 'M177 -15C175 -19 180 -22 178 -26C176 -30 181 -33 179.5 -38';
const smoke = (p: Palette) => <Path d={SMOKE} stroke={mix(p.cloud, p.haze, 0.4)} strokeWidth={1.5} strokeLinecap="round" fill="none" opacity={0.55} />;
const smokeBox: Box = { x: 166, y: -42, w: 24, h: 28 };
const Smoke = memo(function Smoke() {
  const idle = useIdle(T.smoke);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${(idle.value - 0.5) * 9}deg` }, { scaleY: 0.9 + idle.value * 0.16 }] }));
  return <Group depth={0.5}><Sprite box={smokeBox} pivot={[0.46, 1]} style={style}>{smoke}</Sprite></Group>;
});

/* ---------------- mist ---------------- */

const MIST_A = [[-150, -6, 190, 13], [110, -5, 170, 14], [330, -9, 180, 15], [560, -6, 180, 13]] as const;
const MIST_B = [[-20, 6, 130, 7], [180, 4, 120, 8], [300, 9, 130, 7], [520, 5, 140, 8]] as const;
const mistA = (p: Palette) => <Pools at={MIST_A} tone={mix(p.haze, p.cloud, 0.25)} strong={0.9} />;
const mistB = (p: Palette) => <Pools at={MIST_B} tone={mix(p.cloud, p.haze, 0.3)} strong={0.75} />;
export const Mist = memo(function Mist({ day }: { day: SharedValue<number> }) {
  const { unit } = useStage();
  const idle = useIdle(T.mist);
  const a = useAnimatedStyle(() => ({ opacity: level(BY_MOMENT.mist, day.value), transform: [{ translateX: (idle.value - 0.5) * 60 * unit }] }));
  const b = useAnimatedStyle(() => ({ opacity: level(BY_MOMENT.mist, day.value), transform: [{ translateX: (0.5 - idle.value) * 80 * unit }] }));
  return (
    <Group depth={0.55}>
      <Sprite box={{ x: -340, y: -26, w: 1080, h: 38 }} style={a}>{mistA}</Sprite>
      <Sprite box={{ x: -160, y: -6, w: 830, h: 24 }} style={b}>{mistB}</Sprite>
    </Group>
  );
});

/* ---------------- lake ---------------- */

const lakeHand = hand(8);
const lakeLines = Array.from({ length: 30 }, () => {
  const v = lakeHand() ** 0.8;
  return glint(-120 + lakeHand() * 620, 4 + v * 46, 16 + v * 40 + lakeHand() * 16, 0.5 + v * 0.9);
}).join('');
const water = (p: Palette) => (
  <>
    <Wash d="M-350 -1H740V64H-350Z" top={mix(p.lake, p.haze, 0.5)} mid={[0.42, p.lake]} bottom={mix(p.lake, p.skyMid, 0.3)} />
    <G opacity={0.34} transform="scale(1 -0.92)">{bankArt(p, true)}</G>
    <Wash d="M-350 6H740V26H-350Z" top={p.lake} bottom={p.lake} fadeTop={0} fadeBottom={0.75} />
    {p.look === 'clear' ? null : <Path d={lakeLines} fill={p.lakeShine} opacity={0.3} />}
    {jetty(p)}
  </>
);
const pathHand = hand(29);
const dashes = (odd: number) => Array.from({ length: 11 }, (_, i) => {
  const v = i / 10;
  const y = 2 + v * 46;
  return i % 2 === odd ? glint((pathHand() - 0.5) * (3 + v * 12), y, 7 + v * 34 * (0.7 + pathHand() * 0.5), 0.7 + v * 1.7) : '';
}).join('');
const PATH_A = dashes(0);
const PATH_B = dashes(1);
const sunPath = (d: string) => (p: Palette) => <Path d={d} fill={mix(p.sun, p.lakeShine, 0.3)} opacity={0.92} />;
const pathA = sunPath(PATH_A);
const pathB = sunPath(PATH_B);
const PATH_BOX: Box = { x: -34, y: 0, w: 68, h: 52 };
const GLINTS = [[128, 12, 12], [204, 9, 9], [166, 22, 16], [222, 25, 14], [140, 33, 18], [190, 37, 20], [156, 8, 8], [232, 15, 10]] as const;

const Glint = memo(function Glint({ index }: { index: number }) {
  const [x, y, w] = GLINTS[index];
  const idle = useIdle(T.glint + index * 370, { rest: 0.7 });
  const style = useAnimatedStyle(() => ({ opacity: idle.value ** 2, transform: [{ scaleX: 0.4 + idle.value * 0.6 }] }));
  return <Sprite box={{ x: x - w / 2, y: y - 2, w, h: 4 }} style={style}>{(p) => <Path d={glint(x, y, w, 1.1)} fill={p.lakeShine} />}</Sprite>;
});
const SX = SUN.map((q, i) => (i === SUN.length - 1 ? 232 : Math.max(136, Math.min(236, q[0]))));

export const Lake = memo(function Lake({ day, wet, few }: { day: SharedValue<number>; wet: SharedValue<number>; few: boolean }) {
  const { unit } = useStage();
  const shimmer = useIdle(T.shimmer);
  const a = useAnimatedStyle(() => ({ opacity: level(BY_MOMENT.path, day.value) * (0.55 + shimmer.value * 0.45) * (1 - wet.value * 0.8), transform: [{ translateX: along(SX, day.value) * unit }] }));
  const b = useAnimatedStyle(() => ({ opacity: level(BY_MOMENT.path, day.value) * (1 - shimmer.value * 0.5) * (1 - wet.value * 0.8), transform: [{ translateX: along(SX, day.value) * unit }] }));
  return (
    <>
      <Sheet y={-1} h={65} depth={0.6}>{water}</Sheet>
      <Group depth={0.6}>
        <Sprite box={PATH_BOX} style={a}>{pathA}</Sprite>
        <Sprite box={PATH_BOX} style={b}>{pathB}</Sprite>
        {(few ? [1, 4] : GLINTS.map((_, i) => i)).map((i) => <Glint key={i} index={i} />)}
      </Group>
    </>
  );
});

const RINGS = [[140, 14, 9], [176, 26, 13], [214, 13, 9], [150, 35, 15], [205, 34, 14], [228, 22, 10], [168, 11, 8]] as const;
const Ring = memo(function Ring({ index }: { index: number }) {
  const [x, y, w] = RINGS[index];
  const idle = useIdle(T.ripple + index * 210, { there: false, rest: 0.45 });
  const style = useAnimatedStyle(() => ({ opacity: 1 - idle.value, transform: [{ scale: 0.15 + idle.value * 0.85 }] }));
  const d = `M${x - w + 1} ${y}a${w - 1} ${w * 0.26} 0 1 0 ${w * 2 - 2} 0a${w - 1} ${w * 0.26} 0 1 0 ${-(w * 2 - 2)} 0`;
  return <Sprite box={{ x: x - w, y: y - w * 0.34, w: w * 2, h: w * 0.68 }} style={style}>{(p) => <Path d={d} stroke={p.lakeShine} strokeWidth={0.9} fill="none" />}</Sprite>;
});
export const Ripples = memo(function Ripples({ wet, on }: { wet: SharedValue<number>; on: boolean }) {
  const style = useAnimatedStyle(() => ({ opacity: wet.value }));
  if (!on) return null;
  return <Group depth={0.6}><Holder style={style}>{RINGS.map((_, i) => <Ring key={i} index={i} />)}</Holder></Group>;
});

/** The first few drops: one here, one there, each leaving its ring. */
const FIRST = [[150, 20, 11, 0], [203, 25, 13, 0.36], [177, 33, 14, 0.7], [222, 12, 8, 0.15], [188, 14, 9, 0.52]] as const;
const FirstDrop = memo(function FirstDrop({ index, fall }: { index: number; fall: SharedValue<number> }) {
  const { unit, calm } = useStage();
  const [x, y, w, late] = FIRST[index];
  const ring = useAnimatedStyle(() => {
    const k = calm ? 0.45 : span((fall.value + late) % 1, 0.2, 0.75);
    return { opacity: k <= 0 ? 0 : 1 - k, transform: [{ scale: 0.12 + easeOut(k) * 0.88 }] };
  });
  const bead = useAnimatedStyle(() => {
    const k = span((fall.value + late) % 1, 0, 0.2);
    return { opacity: calm || k <= 0 || k >= 1 ? 0 : 0.9, transform: [{ translateX: (1 - k) * 12 * unit }, { translateY: (k - 1) * 54 * unit }] };
  });
  const d = `M${x - w + 1} ${y}a${w - 1} ${w * 0.26} 0 1 0 ${w * 2 - 2} 0a${w - 1} ${w * 0.26} 0 1 0 ${-(w * 2 - 2)} 0`;
  return (
    <>
      <Sprite box={{ x: x - w, y: y - w * 0.34, w: w * 2, h: w * 0.68 }} style={ring}>{(p) => <Path d={d} stroke={p.lakeShine} strokeWidth={1.1} fill="none" />}</Sprite>
      <Sprite box={{ x: x - 2, y: y - 12, w: 6, h: 13 }} style={bead}>{(p) => <Path d={`M${x + 2.4} ${y - 11}L${x} ${y}`} stroke={p.lakeShine} strokeWidth={1.2} strokeLinecap="round" />}</Sprite>
    </>
  );
});
export const FirstDrops = memo(function FirstDrops({ on }: { on: boolean }) {
  const { t, shown } = usePresence(on, T.hush, T.leave);
  const fall = useIdle(T.drip, { there: false, on: shown });
  const style = useAnimatedStyle(() => ({ opacity: span(t.value, 0.35, 0.8) }));
  if (!shown) return null;
  return <Group depth={0.6}><Holder style={style}>{FIRST.map((_, i) => <FirstDrop key={i} index={i} fall={fall} />)}</Holder></Group>;
});

/* ---------------- near land ---------------- */

const KNOLL: Pt[] = [[-350, -76], [-250, -62], [-160, -70], [-70, -54], [-10, -44], [34, -36], [64, -20], [88, 0], [108, 16], [132, 28], [160, 38], [190, 52]];
const knollHand = hand(52);
const knollTrees = joinCrowns([
  oak(-34, -46, 44, knollHand), oak(-8, -40, 52, knollHand), oak(15, -34, 36, knollHand), oak(-70, -50, 48, knollHand), oak(-120, -58, 50, knollHand), oak(-190, -62, 46, knollHand), oak(-260, -58, 52, knollHand),
]);
const knollPines = pine(-52, -46, 56, knollHand) + pine(3, -34, 58, knollHand) + pine(-96, -54, 50, knollHand) + pine(-150, -64, 54, knollHand) + pine(-230, -60, 50, knollHand);
const knollBushes = joinCrowns([oak(96, 13, 9, knollHand), oak(104, 17, 7, knollHand), oak(74, -8, 8, knollHand)]);
const SPECKS = (line: readonly Pt[], from: number, to: number, count: number, deep: number, rand: () => number) => {
  let d = '';
  for (let i = 0; i < count; i += 1) {
    const x = from + rand() * (to - from);
    const y = heightAt(line, x) + 5 + rand() ** 1.3 * deep;
    d += tuft(x, y, 2 + rand() * 2.2, 3, rand);
  }
  return d;
};
const knollLine = walk(KNOLL, 10);
const knollGrass = SPECKS(knollLine, -140, 112, 44, 44, knollHand);
const knollShade = `${curve([[-350, -30], [-200, -24], [-80, -14], [-10, -10], [40, 6], [80, 22], [120, 40]])}L120 80L-350 80Z`;
/** The sunlit rim that runs along the top of near land. */
const Rim = ({ d, p }: { d: string; p: Palette }) => <Path d={d} stroke={mix(p.sun, p.treeLight, 0.3)} strokeWidth={1.3} fill="none" opacity={0.5} />;
const knoll = (p: Palette) => (
  <>
    <Path d={knollPines} fill={mix(p.tree, p.hillNear, 0.12)} />
    <Path d={knollTrees.dark} fill={mix(p.tree, p.treeLight, 0.16)} />
    <Path d={knollTrees.light} fill={p.treeLight} opacity={0.7} />
    <Wash d={land(KNOLL, 80)} top={mix(p.treeLight, p.meadow, 0.42)} mid={[0.5, mix(p.hillNear, p.meadow, 0.34)]} bottom={mix(p.hillNear, p.meadow, 0.5)} />
    <Wash d={knollShade} top={mix(p.hillNear, p.tree, 0.25)} bottom={p.hillNear} fadeBottom={0} opacity={0.3} />
    <Rim d={curve(KNOLL)} p={p} />
    {p.look === 'clear' ? null : <Path d={knollGrass} fill={mix(p.treeLight, p.sun, 0.3)} opacity={0.6} />}
    <Path d={knollBushes.dark} fill={mix(p.tree, p.treeLight, 0.3)} />
    <Path d={knollBushes.light} fill={p.treeLight} opacity={0.8} />
  </>
);

export const HILL: Pt[] = [[196, 56], [218, 45], [237, 29], [250, 10], [260, -14], [273, -33], [291, -45], [303, -57], [311, -76], [321, -96], [335, -110], [352, -117], [372, -113], [396, -99], [426, -92], [462, -102], [524, -94], [620, -84], [740, -72]];
const hillLine = walk(HILL, 12);
const hillHand = hand(90);
const onHill = (x: number, sink: number) => heightAt(hillLine, x) + sink;
const hillPines = [[376, 5, 30], [388, 4, 40], [401, 5, 33], [414, 5, 44], [430, 5, 36], [446, 4, 42], [470, 5, 38], [500, 5, 44], [540, 5, 38], [600, 5, 42], [660, 5, 38]].map(([x, sink, h]) => pine(x, onHill(x, sink), h, hillHand)).join('');
const hillGrove = joinCrowns([oak(378, -52, 26, hillHand), oak(392, -46, 30, hillHand), oak(410, -52, 28, hillHand), oak(372, -2, 22, hillHand), oak(388, 4, 28, hillHand), oak(406, 0, 26, hillHand), oak(470, -30, 34, hillHand), oak(560, -20, 36, hillHand)]);
const hillBushes = joinCrowns([oak(262, 2, 8, hillHand), oak(364, -78, 9, hillHand), oak(303, -38, 7, hillHand), oak(336, 20, 9, hillHand), oak(272, 20, 7, hillHand)]);
const hillGrass = SPECKS(hillLine, 262, 470, 64, 120, hillHand);
const hillCrest = hillLine.filter(([x]) => x > 353).reverse().map(([x, y]) => `L${x.toFixed(1)} ${(y + 0.8).toFixed(1)}`).join('');
const hillShade = `${curve([[353, -115], [344, -98], [356, -76], [350, -56], [366, -36], [352, -14], [358, 8], [344, 30], [352, 60]])}L740 60${hillCrest}Z`;
const hillShoulder = curve([[273, -33], [291, -45], [303, -57], [308, -42], [300, -26], [306, -10], [286, 6], [262, 18], [250, 10], [260, -14], [273, -33]]);
const hill = (p: Palette) => (
  <>
    <Path d={hillPines} fill={mix(p.tree, p.hillNear, 0.1)} />
    <Wash d={land(HILL, 84)} top={mix(p.treeLight, p.hillNear, 0.35)} mid={[0.55, mix(p.hillNear, p.meadow, 0.28)]} bottom={mix(p.hillNear, p.meadow, 0.55)} />
    <Path d={hillShoulder} fill={mix(p.meadow, p.sun, 0.3)} opacity={0.22} />
    <Wash d={hillShade} top={mix(p.hillNear, p.tree, 0.3)} bottom={mix(p.hillNear, p.tree, 0.2)} fadeBottom={0} opacity={0.42} />
    <Rim d={curve(HILL)} p={p} />
    {p.look === 'clear' ? null : <Path d={hillGrass} fill={mix(p.treeLight, p.sun, 0.28)} opacity={0.55} />}
    <Path d={TRAIL_EDGE} fill={mix(p.hillNear, p.tree, 0.35)} opacity={0.55} />
    <Path d={TRAIL_SHAPE} fill={mix(p.path, p.sun, 0.2)} />
    <Path d={hillGrove.dark} fill={mix(p.tree, p.treeLight, 0.2)} />
    <Path d={hillGrove.light} fill={p.treeLight} opacity={0.7} />
    <Path d={hillBushes.dark} fill={mix(p.tree, p.treeLight, 0.3)} />
    <Path d={hillBushes.light} fill={p.treeLight} opacity={0.8} />
  </>
);

const EDGE: Pt[] = [[-350, 44], [-200, 38], [-80, 42], [10, 34], [70, 37], [116, 43], [160, 48], [204, 50], [244, 49], [296, 42], [352, 35], [420, 40], [560, 34], [740, 42]];
const edgeLine = walk(EDGE, 10);
const grassHand = hand(33);
let grassBack = '';
let grassFront = '';
let stems = '';
const blooms = { flower: '', gold: '', white: '' };
for (let x = -340; x < 735; x += 5 + grassHand() * 8) {
  const middle = x > 112 && x < 236;
  if (middle && grassHand() < 0.72) continue;
  const y = heightAt(edgeLine, x);
  grassBack += tuft(x, y + 2.4, (middle ? 4 : 7) + grassHand() * 5, 5, grassHand);
  if (!middle && grassHand() < 0.6) grassFront += tuft(x + 3, y + 8 + grassHand() * 8, 6 + grassHand() * 4, 4, grassHand);
  if (!middle && grassHand() < 0.62) {
    const fx = x + grassHand() * 6;
    const fy = y + 3 + grassHand() * 9;
    const tall = 6 + grassHand() * 6;
    stems += `M${fx.toFixed(1)} ${fy.toFixed(1)}q${(grassHand() * 2 - 1).toFixed(1)} ${(-tall * 0.6).toFixed(1)} 0 ${(-tall).toFixed(1)}`;
    const kind = grassHand();
    const head = dot(fx, fy - tall, 1.3 + grassHand() * 0.9);
    if (kind < 0.4) blooms.flower += head; else if (kind < 0.72) blooms.gold += head; else blooms.white += head;
  }
}
const meadow = (p: Palette) => (
  <>
    <Path d={grassBack} fill={mix(p.meadowDeep, p.treeLight, 0.4)} />
    <Wash d={land(EDGE, 130)} top={mix(p.meadow, p.sun, 0.34)} mid={[0.4, p.meadow]} bottom={p.meadow} />
    <Path d={grassFront} fill={mix(p.meadowDeep, p.meadow, 0.25)} opacity={0.85} />
    {p.look === 'clear' ? null : (
      <>
        <Path d={stems} stroke={mix(p.meadowDeep, p.tree, 0.3)} strokeWidth={0.7} fill="none" />
        <Path d={blooms.flower} fill={p.flower} /><Path d={blooms.gold} fill={p.marigold} /><Path d={blooms.white} fill={mix(p.cloud, p.sun, 0.3)} />
      </>
    )}
  </>
);

export const FarLand = memo(function FarLand() {
  return <><Sheet y={-68} h={74} depth={0.38}>{roll}</Sheet><Sheet y={-32} h={35} depth={0.5}>{bank}</Sheet><Smoke /></>;
});
export const Knoll = memo(function Knoll() { return <Sheet y={-134} h={214} depth={0.85}>{knoll}</Sheet>; });
export const Hill = memo(function Hill() { return <Sheet y={-156} h={240} depth={1}>{hill}</Sheet>; });
/** The quiet ground the questions sit on: plain colour from the meadow's edge to the bottom of the screen. */
const Ground = memo(function Ground() {
  const { cam, unit, height } = useStage();
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: cam.horizon.value + 100 * unit * cam.zoom.value }] }));
  return <Reanimated.View pointerEvents="none" style={[g.ground, { height }, style]}><Timed>{(p) => <View style={[StyleSheet.absoluteFill, { backgroundColor: p.meadow }]} />}</Timed></Reanimated.View>;
});
const g = StyleSheet.create({ ground: { position: 'absolute', left: 0, right: 0, top: 0 } });
export const Meadow = memo(function Meadow() { return <><Ground /><Sheet y={22} h={108} depth={1}>{meadow}</Sheet></>; });

/* ---------------- close by, at the edges ---------------- */

const closeHand = hand(17);
const spray = (x0: number, dir: 1 | -1) => {
  let blades = '';
  let stalks = '';
  let heads = '';
  let buds = '';
  for (let i = 0; i < 9; i += 1) blades += tuft(x0 + dir * (i * 3.4 - 6), 108, 34 + closeHand() * 40 - i * 2.4, 3, closeHand);
  for (let i = 0; i < 5; i += 1) {
    const x = x0 + dir * (i * 4.6 - 4);
    const tall = 58 + closeHand() * 34 - i * 7;
    const lean = dir * (1 + closeHand() * 6);
    const tx = x + lean;
    const ty = 108 - tall;
    stalks += `M${x.toFixed(1)} 108Q${(x + lean * 0.1).toFixed(1)} ${(108 - tall * 0.6).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    if (i % 2 === 0) {
      for (let k = 0; k < 6; k += 1) { const a = (k / 6) * Math.PI * 2; heads += dot(tx + Math.cos(a) * 3, ty + Math.sin(a) * 2.7, 1.9); }
      buds += dot(tx, ty, 1.9);
    } else for (let k = 0; k < 6; k += 1) stalks += `M${(tx - lean * 0.04 * k).toFixed(1)} ${(ty + k * 2.8).toFixed(1)}l${k % 2 ? 2.8 : -2.8} -2.4`;
  }
  return { blades, stalks, heads, buds };
};
const sprayArt = (q: ReturnType<typeof spray>, right: boolean) => (p: Palette) => (
  <>
    <Wash d={q.stalks} line={1.1} top={mix(p.leafDeep, p.meadowDeep, 0.2)} mid={[0.55, mix(p.leafDeep, p.meadowDeep, 0.3)]} bottom={p.meadow} fadeBottom={0} />
    <Wash d={q.blades} top={mix(p.leafDeep, p.meadowDeep, 0.15)} mid={[0.4, mix(p.leafDeep, p.meadowDeep, 0.35)]} bottom={p.meadow} fadeBottom={0} />
    <Path d={q.heads} fill={right ? p.flower : mix(p.cloud, p.sun, 0.2)} /><Path d={q.buds} fill={p.marigold} />
  </>
);
const leftArt = sprayArt(spray(-10, 1), false);
const rightArt = sprayArt(spray(400, -1), true);
const CLOSE = 1.22;
/** Grasses and flowers at the very edges of the screen, wherever the camera goes. */
export const Close = memo(function Close() {
  const { cam, width, unit } = useStage();
  const idle = useIdle(T.sway);
  const left = useAnimatedStyle(() => {
    const edge = 195 + (cam.x.value - 195) * CLOSE - width / 2 / unit / (1 + (cam.zoom.value - 1) * CLOSE);
    return { transform: [{ translateX: edge * unit }, { rotate: `${(idle.value - 0.5) * 2 * amount.sway}deg` }] };
  });
  const right = useAnimatedStyle(() => {
    const edge = (cam.x.value - 195) * CLOSE + width / 2 / unit / (1 + (cam.zoom.value - 1) * CLOSE) - 195;
    return { transform: [{ translateX: edge * unit }, { rotate: `${(0.5 - idle.value) * 1.6 * amount.sway}deg` }] };
  });
  return (
    <Group depth={CLOSE}>
      <Sprite box={{ x: -44, y: 4, w: 84, h: 106 }} pivot={[0.3, 1]} style={left}>{leftArt}</Sprite>
      <Sprite box={{ x: 350, y: 4, w: 84, h: 106 }} pivot={[0.7, 1]} style={right}>{rightArt}</Sprite>
    </Group>
  );
});
