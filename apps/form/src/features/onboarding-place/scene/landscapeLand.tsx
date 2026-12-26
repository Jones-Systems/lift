// The land: far ranges, wooded hills, the lake and its shores, the meadow at our feet. Shapes are world units.
import { memo, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { Group, Holder, Lamp, Pools, Sprite, Wash, easeOut, rest, span, useIdle, usePresence } from './landscapeParts';
import { curve, dot, glint, hand, heightAt, joinCrowns, land, oak, outcrop, pine, range, shrub, tuft, uneven, walk, wedge, type Pt } from './landscapeShapes';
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
  [-350, -48], [-296, -80], [-240, -50], [-186, -88], [-124, -54], [-72, -82], [-20, -56], [30, -80], [70, -52], [98, -64], [130, -44], [160, -74],
  [196, -56], [226, -78], [262, -50], [298, -92], [340, -62], [386, -88], [436, -56], [492, -86], [560, -54], [632, -82], [740, -50],
], 30, 0.16, 11);
const MAIN = range([
  [-350, -32], [-282, -80], [-218, -34], [-150, -92], [-88, -40], [-36, -84], [14, -46], [50, -92], [84, -58], [100, -66], [118, -52], [178, -150],
  [232, -66], [246, -72], [268, -46], [312, -116], [356, -56], [406, -112], [458, -44], [520, -96], [590, -38], [660, -90], [740, -32],
], 20, 0.15, 5);

const pale = (p: Palette) => {
  const top = mix(p.hillFar, p.haze, 0.46);
  return <><Wash d={PALE.body} top={top} bottom={mix(p.haze, p.hillFar, 0.1)} />{p.look === 'clear' ? null : <Path d={PALE.ribs} fill={p.hillFar} opacity={0.2} />}<Path d={PALE.west} fill={p.haze} opacity={0.14} /></>;
};
const mainBody = (p: Palette) => (
  <>
    <Wash d={MAIN.body} top={p.hillFar} mid={[0.62, mix(p.hillFar, p.haze, 0.26)]} bottom={mix(p.hillFar, p.haze, 0.72)} />
    <Path d={MAIN.snow} fill={mix(p.cloud, p.sun, 0.25)} opacity={p.lamp > 0.6 ? 0.34 : 0.7} />
    {p.look === 'clear' ? null : (
      <><Wash d={MAIN.ribs} top={mix(p.hillMid, p.hillFar, 0.2)} bottom={p.hillFar} opacity={0.3} /><Wash d={MAIN.lit} top={mix(p.haze, p.sun, 0.4)} bottom={p.haze} fadeBottom={0} opacity={0.34} /></>
    )}
  </>
);
const faceLight = (d: string) => (p: Palette) => <Wash d={d} top={mix(p.sun, p.glow, 0.45)} bottom={p.haze} fadeBottom={0} opacity={0.46} />;
const faceDark = (d: string) => (p: Palette) => <Wash d={d} top={mix(p.hillMid, p.hillFar, 0.25)} bottom={p.hillFar} fadeBottom={0} opacity={0.46} />;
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
/** Forest lies in stands with open ground between them, and thins out toward the tops. */
let rollTrees = '';
for (let x = -340; x < 735; x += 2.4 + rollHand() * 3.4) {
  if (Math.sin(x * 0.052) + Math.sin(x * 0.121 + 1.3) * 0.7 < -0.25) { x += 4; continue; }
  rollTrees += pine(x, heightAt(rollLine, x) + 2.4, 4.6 + rollHand() ** 2 * 6, rollHand);
}
let rollStands = '';
for (let i = 0; i < 150; i += 1) {
  const x = -340 + rollHand() * 1075;
  if (Math.sin(x * 0.047 + 2) < -0.1) continue;
  rollStands += pine(x, heightAt(rollLine, x) + 7 + rollHand() * 15, 4 + rollHand() * 4.4, rollHand);
}
const rollFolds = Array.from({ length: 22 }, (_, i) => {
  const x = -330 + i * 49 + rollHand() * 26;
  return wedge(x, heightAt(rollLine, x) + 1.5, (rollHand() - 0.5) * 34, 18 + rollHand() * 12, 4 + rollHand() * 7, rollHand);
}).join('');
const roll = (p: Palette) => (
  <>
    <Path d={rollTrees} fill={mix(p.hillMid, p.tree, 0.26)} />
    <Wash d={land(uneven(ROLL, 0.5, 7), 6)} top={mix(p.hillMid, p.haze, 0.12)} bottom={mix(p.hillMid, p.haze, 0.5)} />
    <Path d={rollFolds} fill={mix(p.hillNear, p.haze, 0.35)} opacity={0.32} />
    <Path d={rollStands} fill={mix(p.hillMid, p.tree, 0.22)} opacity={0.72} />
  </>
);

/* ---------------- far shore ---------------- */

const BANK: Pt[] = [[-350, -9], [-240, -14], [-140, -8], [-40, -13], [40, -8], [100, -11], [146, -6], [190, -7], [232, -10], [280, -8], [360, -14], [460, -9], [580, -13], [740, -8]];
const bankLine = walk(BANK, 10);
const bankHand = hand(63);
const bankPines: string[] = [];
const bankOaks: ReturnType<typeof oak>[] = [];
for (let x = -340; x < 735; x += 3 + bankHand() * 5.4) {
  if (x > 158 && x < 190) continue;
  const stand = Math.sin(x * 0.083 + 0.6) + Math.sin(x * 0.031);
  if (stand < -0.9) { x += 6; continue; }
  const y = heightAt(bankLine, x) + 6.5;
  const near = 1 - Math.min(1, Math.abs(x - 186) / 130);
  if (bankHand() < 0.36 + stand * 0.16) bankPines.push(pine(x, y, 9 + bankHand() ** 1.6 * 11 - near * 2, bankHand));
  else bankOaks.push(oak(x, y, 7 + bankHand() * 6 - near, bankHand));
}
const bankCrowns = joinCrowns(bankOaks);
/** A long, low farmhouse and its boathouse on the far shore. */
const FARM = {
  wall: 'M164.6 -1.2V-6.6H181.6V-1.2Z', barn: 'M183.4 -1V-4.8L186 -6.6L188.6 -4.8V-1Z', roof: 'M163.6 -6.3L166.4 -10.4H179.8L182.6 -6.3Z',
  panes: 'M166.8 -5.2H168.2V-2.9H166.8ZM170.2 -5.2H171.6V-2.9H170.2ZM176.8 -5.2H178.2V-2.9H176.8Z', door: 'M173.4 -5.2H174.9V-1.2H173.4Z', barnDoor: 'M184.8 -4H187.2V-1H184.8Z',
};
const bankArt = (p: Palette, mirrored = false) => {
  const soft = mirrored ? 0 : 0.2;
  const lit = mix(p.marigold, p.sun, 0.35);
  return (
    <>
      <Path d={bankPines.join('')} fill={mix(p.tree, p.hillMid, 0.3 + soft)} />
      <Path d={bankCrowns.dark} fill={mix(p.tree, p.hillNear, 0.35 + soft)} />
      {mirrored ? null : <Path d={bankCrowns.light} fill={mix(p.treeLight, p.haze, 0.12)} opacity={0.42} />}
      <Wash d={land(BANK, 3)} top={mix(p.hillNear, p.treeLight, 0.4)} bottom={mix(p.hillNear, p.tree, 0.35)} />
      <Path d={FARM.barn} fill={mix(p.woodShade, p.hillMid, 0.45)} /><Path d={FARM.barnDoor} fill={mix(p.woodShade, p.shadow, 0.35)} />
      <Path d={FARM.wall} fill={mix(p.wall, p.haze, 0.2)} />
      <Path d={FARM.roof} fill={mix(mix(p.stoneShade, p.shadow, 0.35), p.hillMid, 0.3)} />
      <Path d={FARM.door} fill={mix(p.woodShade, p.hillMid, 0.2)} />
      <Path d={FARM.panes} fill={mix(mix(p.hillFar, p.shadow, 0.35), lit, Math.min(1, p.lamp * 1.4))} />
      {p.lamp > 0.4 ? <Path d={dot(168.8, -4, 4.4) + dot(177.5, -4, 4)} fill={lit} opacity={0.16 * p.lamp} /> : null}
    </>
  );
};
const bank = (p: Palette) => bankArt(p);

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
const lakeLines = Array.from({ length: 46 }, () => {
  const v = lakeHand() ** 0.8;
  return glint(-120 + lakeHand() * 620, 4 + v * 46, 14 + v * 42 + lakeHand() * 18, 0.3 + v * 0.55);
}).join('');
/** The high ground, upside down and pressed flat, the way still water shows it. */
const MAIN_IN_WATER = `${curve([[60, 2], [92, 14], [120, 15], [148, 27], [174, 41], [186, 38], [206, 25], [232, 16], [262, 13], [300, 25], [332, 12], [352, 2]])}Z`;
const water = (p: Palette) => (
  <>
    <Wash d="M-350 -1H740V64H-350Z" top={mix(p.lake, p.haze, 0.5)} mid={[0.42, p.lake]} bottom={mix(p.lake, p.skyMid, 0.3)} />
    <Wash d={MAIN_IN_WATER} top={mix(p.hillFar, p.hillMid, 0.3)} bottom={p.hillFar} fadeBottom={0} opacity={0.3} />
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
  return i % 2 === odd ? glint((pathHand() - 0.5) * (3 + v * 12), y, 7 + v * 34 * (0.7 + pathHand() * 0.5), 0.4 + v * 1.1) : '';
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
  return <Sprite box={{ x: x - w / 2, y: y - 2, w, h: 4 }} style={style}>{(p) => <Path d={glint(x, y, w, 0.7)} fill={p.lakeShine} />}</Sprite>;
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

const KNOLL: Pt[] = [[-350, -80], [-262, -68], [-176, -74], [-96, -59], [-40, -52], [6, -43], [36, -34], [62, -21], [86, -2], [106, 15], [130, 27], [160, 38], [190, 52]];
const knollHand = hand(52);
const knollLine = walk(KNOLL, 10);
const onKnoll = (x: number, sink: number) => heightAt(knollLine, x) + sink;
/** Trees stand in groups, tallest inside and scrub at the edge, with sky between one group and the next. */
const knollTrees = joinCrowns([
  oak(-6, onKnoll(-6, 5), 32, knollHand), oak(-22, onKnoll(-22, 6), 25, knollHand), oak(-64, onKnoll(-64, 6), 37, knollHand), oak(-79, onKnoll(-79, 7), 28, knollHand),
  oak(-128, onKnoll(-128, 6), 40, knollHand), oak(-146, onKnoll(-146, 7), 30, knollHand), oak(-206, onKnoll(-206, 6), 38, knollHand), oak(-270, onKnoll(-270, 6), 40, knollHand),
  shrub(6, onKnoll(6, 5), 11, knollHand), shrub(-46, onKnoll(-46, 6), 14, knollHand), shrub(-104, onKnoll(-104, 6), 16, knollHand),
]);
const knollPines = [[-34, 5, 45], [-43, 6, 34], [-15, 5, 40], [-92, 6, 44], [-112, 6, 36], [-162, 6, 46], [-176, 6, 35], [-236, 6, 44], [-290, 6, 42]].map(([x, sink, h]) => pine(x, onKnoll(x, sink), h, knollHand)).join('');
const knollBushes = joinCrowns([shrub(70, -9, 7, knollHand), shrub(78, -2, 5, knollHand), shrub(121, 27, 8, knollHand), shrub(-24, -18, 10, knollHand), shrub(-60, -2, 13, knollHand), shrub(-52, 3, 9, knollHand), oak(-88, 6, 24, knollHand), oak(-76, 9, 19, knollHand)]);
/** Short strokes that follow the fall of the ground, closer together lower down. */
const turf = (line: readonly Pt[], from: number, to: number, count: number, deep: number, rand: () => number) => {
  let d = '';
  for (let i = 0; i < count; i += 1) {
    const x = from + rand() * (to - from);
    const v = rand() ** 1.2;
    const slope = heightAt(line, x + 6) - heightAt(line, x - 6);
    const w = 3 + v * 9 + rand() * 4;
    const y = heightAt(line, x) + 5 + v * deep;
    d += `M${(x - w / 2).toFixed(1)} ${(y - (slope / 12) * w * 0.32).toFixed(1)}Q${x.toFixed(1)} ${(y - 0.7).toFixed(1)} ${(x + w / 2).toFixed(1)} ${(y + (slope / 12) * w * 0.32).toFixed(1)}`;
  }
  return d;
};
const knollGrass = turf(knollLine, -200, 128, 90, 46, knollHand);
const knollFolds = [[-8, 3, 26, 44, 13], [38, 3, 20, 44, 9], [66, 4, 12, 30, 6], [-58, 4, 24, 50, 15], [-112, 4, 20, 54, 14], [-180, 4, 26, 56, 18], [-250, 4, 24, 56, 16]].map(([x, sink, dx, dy, w]) => wedge(x, onKnoll(x, sink), dx, dy, w, knollHand)).join('');
const knollShade = `${curve([[-350, -30], [-200, -24], [-80, -14], [-10, -10], [40, 6], [80, 22], [120, 40]])}L120 80L-350 80Z`;
const knollRock = [outcrop(98, 9.5, 9, knollHand), outcrop(112, 21, 6, knollHand), outcrop(-36, -30, 11, knollHand), outcrop(143, 34.5, 7, knollHand)];
/** Light catching the very top of near land. */
const Rim = ({ d, p }: { d: string; p: Palette }) => <Path d={d} stroke={mix(p.sun, p.treeLight, 0.35)} strokeWidth={0.7} fill="none" opacity={0.34 - p.lamp * 0.2} />;
const Rock = ({ list, p }: { list: readonly { rock: string; shade: string }[]; p: Palette }) => (
  <><Path d={list.map((q) => q.rock).join('')} fill={mix(p.stone, p.hillNear, 0.42)} /><Path d={list.map((q) => q.shade).join('')} fill={mix(p.stoneShade, p.hillNear, 0.45)} opacity={0.7} /></>
);
const Leaves = ({ q, p, k = 0.2 }: { q: { dark: string; light: string }; p: Palette; k?: number }) => <><Path d={q.dark} fill={mix(p.tree, p.treeLight, k)} /><Path d={q.light} fill={mix(p.treeLight, p.tree, 0.18)} opacity={0.5} /></>;
const KNOLL_EDGE = uneven(KNOLL, 0.55, 3);
const knoll = (p: Palette) => (
  <>
    <Path d={knollPines} fill={mix(p.tree, p.hillNear, 0.16)} />
    <Leaves q={knollTrees} p={p} />
    <Wash d={land(KNOLL_EDGE, 80)} top={mix(p.treeLight, p.meadow, 0.42)} mid={[0.5, mix(p.hillNear, p.meadow, 0.34)]} bottom={mix(p.hillNear, p.meadow, 0.5)} />
    <Wash d={knollShade} top={mix(p.hillNear, p.tree, 0.25)} bottom={p.hillNear} fadeBottom={0} opacity={0.24} />
    <Wash d={knollFolds} top={mix(p.hillNear, p.tree, 0.3)} bottom={p.hillNear} fadeBottom={0} opacity={0.3} />
    <Rim d={curve(KNOLL_EDGE)} p={p} />
    {p.look === 'clear' ? null : <Path d={knollGrass} stroke={mix(p.hillNear, p.tree, 0.45)} strokeWidth={0.4} fill="none" opacity={0.28} />}
    <Rock list={knollRock} p={p} />
    <Leaves q={knollBushes} p={p} k={0.28} />
  </>
);

export const HILL: Pt[] = [[196, 56], [217, 46.5], [235, 36], [247, 22], [257, 4], [267, -13], [281, -28], [296, -38], [308, -53], [321, -69], [338, -81], [357, -89], [378, -91], [400, -87], [426, -90], [458, -101], [500, -108], [560, -103], [640, -111], [740, -105]];
const hillLine = walk(HILL, 12);
const hillHand = hand(90);
const onHill = (x: number, sink: number) => heightAt(hillLine, x) + sink;
const hillPines = [[392, 5, 26], [399, 6, 37], [408, 6, 30], [422, 6, 41], [431, 6, 33], [447, 5, 27], [468, 6, 43], [477, 6, 34], [504, 6, 40], [548, 6, 44], [560, 6, 33], [610, 6, 42], [668, 6, 40]].map(([x, sink, h]) => pine(x, onHill(x, sink), h, hillHand)).join('');
/** A wood on the flank: crowns first, then the slimmer trees standing among them. */
const hillGrove = joinCrowns([
  oak(396, -38, 26, hillHand), oak(410, -41, 31, hillHand), oak(384, -30, 20, hillHand), oak(424, -34, 28, hillHand), oak(402, -26, 23, hillHand), oak(446, -46, 32, hillHand), oak(470, -36, 34, hillHand), oak(560, -30, 36, hillHand),
  oak(388, 21, 25, hillHand), oak(404, 24, 31, hillHand), oak(376, 27, 17, hillHand), oak(430, 16, 30, hillHand), shrub(366, 29, 9, hillHand), shrub(374, -25, 9, hillHand),
]);
const hillGrovePines = pine(391, -34, 31, hillHand) + pine(417, -37, 36, hillHand) + pine(436, -40, 33, hillHand) + pine(396, 21, 34, hillHand) + pine(418, 20, 30, hillHand) + pine(376, -30, 22, hillHand);
const hillBushes = joinCrowns([shrub(264, 9, 7, hillHand), shrub(271, 13, 5, hillHand), shrub(359, -62, 8, hillHand), shrub(341, -4, 9, hillHand), shrub(349, -1, 6, hillHand), oak(355, -40, 17, hillHand), shrub(362, -39, 8, hillHand), shrub(300, 13, 6, hillHand), shrub(262, 26, 9, hillHand), shrub(254, 30, 6, hillHand), oak(268, 25, 17, hillHand)]);
const hillRock = [outcrop(288, -28, 13, hillHand), outcrop(299, -34, 9, hillHand), outcrop(326, -62, 12, hillHand), outcrop(260, 2, 8, hillHand), outcrop(369, -80, 10, hillHand), outcrop(306, -8, 7, hillHand)];
const hillGrass = turf(hillLine, 258, 480, 110, 120, hillHand);
const hillFolds = [[284, 5, -12, 52, 9], [306, 5, -8, 40, 8], [324, 5, 22, 66, 11], [348, 4, 14, 58, 10], [372, 4, 24, 74, 15], [404, 5, 22, 84, 18], [446, 5, 20, 88, 18], [500, 5, 24, 90, 22], [570, 5, 24, 90, 22], [650, 5, 24, 90, 24]].map(([x, sink, dx, dy, w]) => wedge(x, onHill(x, sink), dx, dy, w, hillHand)).join('');
const hillCrest = hillLine.filter(([x]) => x > 359).reverse().map(([x, y]) => `L${x.toFixed(1)} ${(y + 0.9).toFixed(1)}`).join('');
/** The far flank turns away from the light along a wandering spur. */
const hillShade = `${curve([[359, -88], [352, -74], [361, -60], [354, -44], [368, -28], [360, -10], [370, 8], [358, 28], [364, 60]])}L740 60${hillCrest}Z`;
const hillShoulder = curve([[269, -12], [282, -26], [296, -36], [304, -44], [306, -30], [296, -18], [304, -4], [288, 8], [268, 20], [252, 22], [258, 4], [269, -12]]);
const HILL_EDGE = uneven(HILL, 0.6, 21);
const hill = (p: Palette) => (
  <>
    <Path d={hillPines} fill={mix(p.tree, p.hillNear, 0.14)} />
    <Wash d={land(HILL_EDGE, 84)} top={mix(p.treeLight, p.hillNear, 0.35)} mid={[0.55, mix(p.hillNear, p.meadow, 0.28)]} bottom={mix(p.hillNear, p.meadow, 0.55)} />
    <Path d={hillShoulder} fill={mix(p.meadow, p.sun, 0.3)} opacity={0.16} />
    <Wash d={hillShade} top={mix(p.hillNear, p.tree, 0.3)} bottom={mix(p.hillNear, p.tree, 0.2)} fadeBottom={0} opacity={0.36} />
    <Wash d={hillFolds} top={mix(p.hillNear, p.tree, 0.36)} bottom={p.hillNear} fadeBottom={0} opacity={0.32} />
    <Rim d={curve(HILL_EDGE)} p={p} />
    {p.look === 'clear' ? null : <Path d={hillGrass} stroke={mix(p.hillNear, p.tree, 0.45)} strokeWidth={0.4} fill="none" opacity={0.28} />}
    <Path d={TRAIL_EDGE} fill={mix(p.hillNear, p.tree, 0.35)} opacity={0.4} />
    <Path d={TRAIL_SHAPE} fill={mix(p.path, p.hillNear, 0.1)} />
    <Rock list={hillRock} p={p} />
    <Path d={hillGrovePines} fill={mix(p.tree, p.hillNear, 0.1)} />
    <Leaves q={hillGrove} p={p} />
    <Leaves q={hillBushes} p={p} k={0.28} />
  </>
);

const EDGE: Pt[] = [[-350, 44], [-200, 38], [-80, 42], [10, 34], [70, 37], [116, 43], [160, 48], [204, 50], [244, 49], [296, 42], [352, 35], [420, 40], [560, 34], [740, 42]];
const edgeLine = walk(EDGE, 10);
const grassHand = hand(33);
let grassBack = '';
let grassFront = '';
let stems = '';
let seeds = '';
const blooms = { flower: '', gold: '', white: '' };
for (let x = -340; x < 735; x += 3.4 + grassHand() * 6) {
  const middle = x > 112 && x < 236;
  // Meadow plants grow in drifts, so most of the ground stays plain.
  const drift = Math.sin(x * 0.061 + 1.1) + Math.sin(x * 0.027);
  if ((middle && grassHand() < 0.66) || drift < -0.7) continue;
  const y = heightAt(edgeLine, x);
  grassBack += tuft(x, y + 2.2, (middle ? 4 : 5.4) + grassHand() * 5, 6, grassHand);
  if (!middle && grassHand() < 0.4) grassFront += tuft(x + 3, y + 7 + grassHand() * 10, 4.4 + grassHand() * 3.4, 6, grassHand);
  if (!middle && drift > 0.1 && grassHand() < 0.75) {
    const fx = x + grassHand() * 5;
    const fy = y + 2 + grassHand() * 8;
    const tall = 7 + grassHand() * 6;
    const bend = 0.6 + grassHand() * 1.8;
    stems += `M${fx.toFixed(1)} ${fy.toFixed(1)}q0.2 ${(-tall * 0.6).toFixed(1)} ${bend.toFixed(1)} ${(-tall).toFixed(1)}`;
    if (grassHand() < 0.62) {
      const [hx, hy] = [fx + bend, fy - tall];
      seeds += `M${(hx - 0.3).toFixed(1)} ${(hy + 1.6).toFixed(1)}q-0.7 -1.8 0.7 -3.8q0.9 2 -0.1 3.8Z`;
    } else {
      const kind = grassHand();
      const head = dot(fx + bend, fy - tall, 0.55 + grassHand() * 0.45);
      if (kind < 0.24) blooms.flower += head; else if (kind < 0.5) blooms.gold += head; else blooms.white += head;
    }
  }
}
const shoreStones = [[118, 43.6, 6], [127, 45, 4], [221, 49.6, 5], [231, 49.4, 7], [241, 48.6, 4], [186, 50, 4]].map(([x, y, w]) => outcrop(x, y, w, grassHand));
const reeds = tuft(133, 47.5, 9, 7, grassHand) + tuft(139, 48, 7, 6, grassHand) + tuft(236, 49.6, 9, 7, grassHand) + tuft(228, 50, 7, 5, grassHand);
const EDGE_LINE = uneven(EDGE, 0.35, 44);
const meadow = (p: Palette) => (
  <>
    <Path d={grassBack} fill={mix(p.meadowDeep, p.treeLight, 0.45)} /><Path d={reeds} fill={mix(p.meadowDeep, p.tree, 0.3)} />
    <Wash d={land(EDGE_LINE, 130)} top={mix(p.meadow, p.sun, 0.3)} mid={[0.4, p.meadow]} bottom={p.meadow} />
    <Rock list={shoreStones} p={p} />
    <Path d={grassFront} fill={mix(p.meadowDeep, p.meadow, 0.3)} opacity={0.8} />
    {p.look === 'clear' ? null : (
      <>
        <Path d={stems} stroke={mix(p.meadowDeep, p.tree, 0.3)} strokeWidth={0.4} fill="none" /><Path d={seeds} fill={mix(p.path, p.wood, 0.25)} />
        <Path d={blooms.flower} fill={p.flower} /><Path d={blooms.gold} fill={p.marigold} /><Path d={blooms.white} fill={mix(p.cloud, p.sun, 0.3)} />
      </>
    )}
  </>
);

export const FarLand = memo(function FarLand() {
  return <><Sheet y={-68} h={74} depth={0.38}>{roll}</Sheet><Sheet y={-32} h={35} depth={0.5}>{bank}</Sheet></>;
});
export const Knoll = memo(function Knoll() { return <Sheet y={-126} h={206} depth={0.85}>{knoll}</Sheet>; });
export const Hill = memo(function Hill() { return <Sheet y={-152} h={236} depth={1}>{hill}</Sheet>; });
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
/** Long grass gone to seed, leaning into the view, with a few small umbels among it. */
const spray = (x0: number, dir: 1 | -1) => {
  let blades = '';
  let stalks = '';
  let seeds = '';
  let umbels = '';
  for (let i = 0; i < 10; i += 1) blades += tuft(x0 + dir * (i * 3.1 - 8), 108, 26 + closeHand() * 38 - i * 2, 4, closeHand);
  for (let i = 0; i < 9; i += 1) {
    const x = x0 + dir * (i * 3.2 - 7);
    const tall = 50 + closeHand() * 42 - i * 5;
    const lean = dir * (5 + closeHand() * 13);
    const tx = x + lean;
    const ty = 108 - tall;
    stalks += `M${x.toFixed(1)} 108Q${(x + lean * 0.12).toFixed(1)} ${(108 - tall * 0.7).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    if (i % 4 === 2) {
      for (let k = 0; k < 7; k += 1) {
        const a = -Math.PI * (0.12 + (k / 6) * 0.76);
        const ex = tx + Math.cos(a) * 4.6;
        const ey = ty - 2.4 + Math.sin(a) * 1.5 - 1.2;
        stalks += `M${tx.toFixed(1)} ${ty.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`;
        umbels += dot(ex, ey, 0.45 + closeHand() * 0.3) + dot(ex + 0.9, ey + 0.5, 0.35 + closeHand() * 0.2) + dot(ex - 0.8, ey + 0.6, 0.35 + closeHand() * 0.2);
      }
    } else {
      for (let k = 0; k < 9; k += 1) {
        const u = k / 9;
        const sx = tx - lean * 0.34 * u;
        const sy = ty + u * 15;
        const out = (k % 2 ? 1 : -1) * (0.7 + u * 1.6);
        seeds += `M${sx.toFixed(1)} ${sy.toFixed(1)}q${out.toFixed(1)} -0.6 ${(out * 1.25).toFixed(1)} -3.2q${(-out * 0.9).toFixed(1)} 0.6 ${(-out * 1.25).toFixed(1)} 3.2Z`;
      }
    }
  }
  return { blades, stalks, seeds, umbels };
};
const sprayArt = (q: ReturnType<typeof spray>) => (p: Palette) => (
  <>
    <Wash d={q.stalks} line={0.7} top={mix(p.leafDeep, p.meadowDeep, 0.45)} mid={[0.55, mix(p.leafDeep, p.meadowDeep, 0.45)]} bottom={p.meadow} fadeBottom={0} />
    <Wash d={q.blades} top={mix(p.leafDeep, p.meadowDeep, 0.3)} mid={[0.4, mix(p.leafDeep, p.meadowDeep, 0.5)]} bottom={p.meadow} fadeBottom={0} />
    <Path d={q.seeds} fill={mix(p.path, p.wood, 0.35)} opacity={0.9} /><Path d={q.umbels} fill={mix(p.cloud, p.sun, 0.2)} opacity={0.8} />
  </>
);
const leftArt = sprayArt(spray(-10, 1));
const rightArt = sprayArt(spray(400, -1));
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
