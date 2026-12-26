// The still life behind the first page: lemons, a steaming mug, trainers, a towel and one dumbbell with the sun low
// behind them. Original drawing, flat shapes. The looking glass draws it a second time, larger.
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { stage, type ScenePalette } from './scenetokens';

type Pen = Readonly<{ stroke: string; strokeWidth: number; strokeLinejoin: 'round'; strokeLinecap: 'round' }>;
const penFor = (p: ScenePalette): Pen => ({ stroke: p.lineWidth ? p.line : 'none', strokeWidth: p.lineWidth, strokeLinejoin: 'round', strokeLinecap: 'round' });

/** A thick cord (a handle, a lace) that also carries the outline of the clear light. */
function Cord({ d, color, width, p }: { d: string; color: string; width: number; p: ScenePalette }) {
  return (
    <>
      {p.lineWidth ? <Path d={d} stroke={p.line} strokeWidth={width + p.lineWidth * 1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  );
}

/** Long morning shadow, falling away from the sun. */
function Cast({ x, y, w, long, p }: { x: number; y: number; w: number; long: number; p: ScenePalette }) {
  const dx = ((x - stage.sunX) / 260) * long;
  const wide = w * 0.54;
  return <Path d={`M${x - w / 2} ${y} H${x + w / 2} L${x + wide + dx} ${y + long - 14} Q${x + wide + dx} ${y + long} ${x + dx} ${y + long} Q${x - wide + dx} ${y + long} ${x - wide + dx} ${y + long - 14} Z`} fill={p.shadow} />;
}

function Lemon({ x, y, turn, size = 1, p, back }: { x: number; y: number; turn: number; size?: number; p: ScenePalette; back?: boolean }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <Path d="M-36 1 C-35 -8 -28 -27 0 -27 C22 -27 30 -12 36 -7 C42 -5 43 5 37 7 C30 13 22 27 0 27 C-28 27 -34 10 -36 1 Z" fill={back ? p.lemonBack : p.lemon} />
      <Path d="M-36 1 C-34 10 -28 27 0 27 C22 27 30 13 37 7 C22 17 6 20 -8 17 C-22 14 -31 8 -36 1 Z" fill={p.lemonDeep} />
      <Path d="M-20 -13 C-14 -20 -6 -22 2 -22" stroke={p.lemonLit} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Circle cx={12} cy={-10} r={1.1} fill={p.lemonDeep} /><Circle cx={18} cy={-2} r={1.1} fill={p.lemonDeep} /><Circle cx={6} cy={-2} r={1.1} fill={p.lemonDeep} /><Circle cx={-8} cy={-6} r={1.1} fill={p.lemonDeep} /><Circle cx={-18} cy={1} r={1.1} fill={p.lemonDeep} />
      <Path d="M-36 1 C-35 -8 -28 -27 0 -27 C22 -27 30 -12 36 -7 C42 -5 43 5 37 7 C30 13 22 27 0 27 C-28 27 -34 10 -36 1 Z" fill="none" {...penFor(p)} />
    </G>
  );
}

function Leaf({ x, y, turn, size = 1, p }: { x: number; y: number; turn: number; size?: number; p: ScenePalette }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <Path d="M0 0 C8 -18 30 -22 46 -8 C36 10 14 14 0 0 Z" fill={p.leaf} {...penFor(p)} />
      <Path d="M0 0 C14 -4 30 -8 46 -8 C36 10 14 14 0 0 Z" fill={p.leafDeep} />
      <Path d="M0 0 C8 -18 30 -22 46 -8 C36 10 14 14 0 0 Z" fill="none" {...penFor(p)} />
    </G>
  );
}

function Flower({ x, y, size, turn, p }: { x: number; y: number; size: number; turn: number; p: ScenePalette }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      {[0, 60, 120, 180, 240, 300].map((angle) => <G key={angle} transform={`rotate(${angle})`}><Path d="M-4 -4 C-14 -16 -10 -28 0 -28 C10 -28 14 -16 4 -4 Z" fill={angle % 120 ? p.petalDeep : p.petal} {...penFor(p)} /></G>)}
      <Circle cx={0} cy={0} r={7.6} fill={p.ferrule} stroke={p.lineWidth ? p.line : 'none'} strokeWidth={p.lineWidth * 0.7} />
      <Circle cx={-2} cy={-1.6} r={1.2} fill={p.lemonDeep} /><Circle cx={2.4} cy={-0.6} r={1.2} fill={p.lemonDeep} /><Circle cx={0} cy={2.8} r={1.2} fill={p.lemonDeep} />
    </G>
  );
}

/** Lemon, jug, towel, shoe (only while the front of the table is in view), and lower on the lemon for a small glass. */
export const SPOTS: readonly (readonly [number, number, number])[] = [[208, -92, -32], [352, -36, -70], [344, -22, 8], [142, 134, 14], [207, -66, -32]];
export const FRONT_SPOT = 3;
export const LOW_SPOT = 4;

/** Easy to miss without the glass, and she walks on while nobody is looking. */
function Ladybird({ p, spot }: { p: ScenePalette; spot: number }) {
  const [x, y, turn] = SPOTS[spot];
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn}) scale(1.05)`}>
      <Path d="M-5 0 L-7 3 M0 0 L0 4 M5 0 L7 3" stroke={p.bugInk} strokeWidth={1.4} strokeLinecap="round" />
      <Circle cx={7.4} cy={-2.4} r={3.6} fill={p.bugInk} />
      <Path d="M9 -5.4 C10 -8 11.4 -8.6 12.6 -8.4 M7 -6 C7 -9 8 -10.4 9.2 -10.8" stroke={p.bugInk} strokeWidth={0.9} strokeLinecap="round" fill="none" />
      <Path d="M-9 1 C-9 -11 7 -11 7 1 Z" fill={p.bug} stroke={p.bugInk} strokeWidth={p.lineWidth ? 1.2 : 0} />
      <Path d="M-1 -7.9 L-1 1" stroke={p.bugInk} strokeWidth={0.9} />
      <Circle cx={-4.6} cy={-3.4} r={1.5} fill={p.bugInk} /><Circle cx={2.8} cy={-4.4} r={1.4} fill={p.bugInk} /><Circle cx={3.6} cy={-0.8} r={1.1} fill={p.bugInk} /><Circle cx={-6} cy={-0.4} r={1} fill={p.bugInk} />
      <Circle cx={8.8} cy={-3} r={0.8} fill={p.lemonLit} />
    </G>
  );
}

const UPPER = 'M14 66 C8 48 12 26 20 12 C24 4 35 5 39 13 C43 24 54 24 61 15 L66 8 C70 3 77 4 81 9 L104 34 C112 43 130 45 146 49 C160 53 168 58 168 68 Z';
function Trainer({ p, far }: { p: ScenePalette; far?: boolean }) {
  const pen = penFor(p);
  return (
    <G>
      <Path d="M60 16 C56 2 66 -13 79 -11 C89 -9 90 4 85 14 Z" fill={far ? p.laceDeep : p.lace} {...pen} />
      <Path d={UPPER} fill={far ? p.shoeDeep : p.shoe} {...pen} />
      <Path d="M14 66 C8 48 12 30 17 19 C32 27 41 44 41 66 Z" fill={far ? p.panelDeep : p.panel} {...pen} />
      <Path d="M122 68 C122 56 130 48 140 47.5 C158 51 168 57 168 68 Z" fill={far ? p.panelDeep : p.panel} {...pen} />
      <Path d="M50 58 C60 38 70 40 76 50 C82 60 92 58 98 46 C102 39 108 41 116 46" stroke={p.wave} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M36 61 C35 46 29 34 19 26 M128 62 C129 56 134 53 140 53 C150 55 158 58 161 63" stroke={p.stitch} strokeWidth={1.6} strokeDasharray="3.2 3" strokeLinecap="round" fill="none" />
      <Cord d="M71 24 L87 13 M80 33 L96 22 M90 42 L105 31" color={far ? p.laceDeep : p.lace} width={5.4} p={p} />
      {far ? null : <Cord d="M80 14 C66 2 60 -12 70 -14 C80 -15 82 0 81 13 C88 0 102 -8 106 0 C109 8 94 14 82 14" color={p.lace} width={4.2} p={p} />}
      <Path d="M5 74 C5 66 9 63 16 63 L154 63 C167 63 173 69 173 76 C173 87 165 91 152 91 H24 C11 91 5 85 5 74 Z" fill={far ? p.soleDeep : p.sole} {...pen} />
      <Path d="M8 80 H171" stroke={far ? p.panelDeep : p.wave} strokeWidth={5} strokeLinecap="round" />
      {far ? null : (
        <G transform="translate(6 2) rotate(-14) scale(0.74)">
          <Path d="M2 0 H31 Q35 0 35 4 V13 Q35 17 31 17 H2 Q-2 17 -2 13 V4 Q-2 0 2 0 Z" fill={p.tag} stroke={p.lineWidth ? p.line : 'none'} strokeWidth={1.8} />
          <Path d="M5 5.8 H27 M5 11 H20" stroke={p.tagInk} strokeWidth={1.4} strokeLinecap="round" />
        </G>
      )}
    </G>
  );
}

/** Everything that stands on the table. Pictures only: the page describes it once, in words. */
const Scene = memo(function Scene({ p, scale, bottom, sunR, low, bug }: { p: ScenePalette; scale: number; bottom: number; sunR: number; low: number; bug: number }) {
  const pen = penFor(p);
  const high = stage.top + bottom;
  return (
    <Svg width={stage.width * scale} height={high * scale} viewBox={`0 ${-stage.top} ${stage.width} ${high}`}>
      <Circle cx={stage.sunX} cy={stage.sunY} r={sunR + stage.halo} fill={p.halo} />
      <Circle cx={stage.sunX} cy={stage.sunY} r={sunR} fill={p.sun} {...pen} />

      <Path d={`M-10 20 Q195 -22 400 20 V${bottom + 10} H-10 Z`} fill={p.table} {...pen} />
      <Path d={`M118 0 Q195 -4 282 0 L${392} ${bottom + 10} H${8} Z`} fill={p.glow} />

      <Cast x={68} y={36} w={62} long={150} p={p} />
      <Cast x={200} y={62} w={96} long={90} p={p} />
      <Cast x={372} y={36} w={90} long={90} p={p} />

      {/* Mug */}
      <Cord d="M34 -22 C2 -34 0 24 36 16" color={p.mugDeep} width={13} p={p} />
      <Path d="M30 -46 H106 V14 Q106 42 80 42 H56 Q30 42 30 14 Z" fill={p.mug} {...pen} />
      <Path d="M30 -46 H44 V42 Q30 40 30 14 Z" fill={p.mugDeep} />
      <Path d="M97 -30 V14 C97 22 94 28 90 31" stroke={p.mugLit} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M45 -26 H104" stroke={p.mugDot} strokeWidth={3} />
      <Path d="M66 32 C65 14 68 0 76 -14" stroke={p.mugDot} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M67 12 C56 12 51 5 50 -3 C60 -3 66 3 67 12 Z M70 2 C80 3 87 -2 89 -11 C79 -11 72 -6 70 2 Z M66 26 C77 26 84 20 85 11 C75 12 68 17 66 26 Z" fill={p.mugDot} />
      <Path d="M30 -46 H106 V14 Q106 42 80 42 H56 Q30 42 30 14 Z" fill="none" {...pen} />
      <Ellipse cx={68} cy={-46} rx={38} ry={10.5} fill={p.inside} {...pen} />
      <Ellipse cx={68} cy={-44} rx={30} ry={6.6} fill={p.coffee} />

      {/* Lemons in their bowl */}
      <Leaf x={236} y={-88} turn={-34} size={0.95} p={p} />
      <Leaf x={238} y={-84} turn={12} size={0.66} p={p} />
      <Lemon x={157} y={-46} turn={-26} p={p} back />
      <Lemon x={245} y={-46} turn={24} p={p} back />
      <Leaf x={170} y={-70} turn={-158} size={0.7} p={p} />
      <Lemon x={200} y={-34} turn={6} p={p} back />
      <Path d="M170 -64 C178 -42 224 -40 234 -66 Z" fill={p.lemonDeep} />
      <Lemon x={200} y={-80} turn={-8} size={1.08} p={p} />
      <Path d="M174 58 H228 L234 72 Q201 78 168 72 Z" fill={p.bowlDeep} {...pen} />
      <Path d="M112 -22 C112 28 146 62 178 64 H224 C256 62 290 28 290 -22 Z" fill={p.bowl} {...pen} />
      <Path d="M112 -22 C112 28 146 62 178 64 H206 C170 56 138 24 134 -22 Z" fill={p.bowlDeep} />
      <Path d="M116 -18 a12.2 12.2 0 0 0 24.4 0 a12.2 12.2 0 0 0 24.4 0 a12.2 12.2 0 0 0 24.4 0 a12.2 12.2 0 0 0 24.4 0 a12.2 12.2 0 0 0 24.4 0 a12.2 12.2 0 0 0 24.4 0 a11.6 11.6 0 0 0 23.2 0 Z" fill={p.bowlBand} />
      <Path d="M121 9 C156 19 246 19 281 9" stroke={p.bowlDot} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M112 -22 C112 28 146 62 178 64 H224 C256 62 290 28 290 -22 Z" fill="none" {...pen} />
      <Path d="M112 -30 H290 Q298 -30 298 -23 Q298 -16 290 -16 H112 Q104 -16 104 -23 Q104 -30 112 -30 Z" fill={p.bowl} {...pen} />

      {/* A jug of flowers */}
      <G transform={`translate(0 ${low})`}>
      <Path d="M352 -70 C348 -100 330 -118 324 -136 M356 -70 C358 -110 360 -130 358 -158 M362 -70 C368 -92 380 -100 386 -112" stroke={p.leafDeep} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Leaf x={350} y={-96} turn={-150} size={0.62} p={p} />
      <Leaf x={360} y={-112} turn={-20} size={0.62} p={p} />
      <Flower x={322} y={-140} size={0.92} turn={12} p={p} />
      <Flower x={386} y={-116} size={0.86} turn={30} p={p} />
      <Flower x={358} y={-170} size={1.12} turn={0} p={p} />
      </G>
      <Path d="M338 -78 H374 C372 -62 390 -52 390 -26 V20 H322 V-26 C322 -52 340 -62 338 -78 Z" fill={p.jug} {...pen} />
      <Path d="M338 -78 H350 C350 -58 336 -48 336 -24 V20 H322 V-26 C322 -52 340 -62 338 -78 Z" fill={p.jugDeep} />
      <Path d="M334 -80 H378" stroke={p.lineWidth ? p.line : p.jugDeep} strokeWidth={6} strokeLinecap="round" />

      {/* Towel, rolled */}
      <Path d="M336 -28 H420 V44 H336 Z" fill={p.towel} {...pen} />
      <Path d="M336 22 H420 V44 H336 Z" fill={p.towelDeep} />
      <Path d="M366 -28 C374 -10 374 24 366 44 H378 C386 24 386 -10 378 -28 Z" fill={p.stripe} />
      <Path d="M385 -28 C392 -10 392 24 385 44" stroke={p.bowlBand} strokeWidth={4} fill="none" />
      <Path d="M359 -24 C366 -8 366 22 359 41" stroke={p.stripe} strokeWidth={1.8} strokeDasharray="4 4" strokeLinecap="round" fill="none" />
      <Ellipse cx={336} cy={8} rx={25} ry={36} fill={p.towel} {...pen} />
      <Path d="M336 8 C341 4 345 14 338 18 C328 22 323 8 328 0 C335 -10 351 -2 350 12 C349 30 330 36 322 24" stroke={p.stripe} strokeWidth={4.6} strokeLinecap="round" fill="none" />

      {bug !== FRONT_SPOT ? <Ladybird p={p} spot={bug} /> : null}
    </Svg>
  );
});

/** The near edge of the table. When larger words need the room the trainers leave one way and the dumbbell the other. */
const NearLeft = memo(function NearLeft({ p, scale, bug }: { p: ScenePalette; scale: number; bug: number }) {
  return (
    <Svg width={stage.width * scale} height={stage.near * scale} viewBox={`0 ${stage.nearTop} ${stage.width} ${stage.near}`}>
      <Cast x={118} y={146} w={176} long={64} p={p} />
      <G transform="translate(52 44) rotate(-4 90 60) scale(0.96)"><Trainer p={p} far /></G>
      <G transform="translate(8 76)"><Trainer p={p} /></G>
      {bug === FRONT_SPOT ? <Ladybird p={p} spot={bug} /> : null}
    </Svg>
  );
});

const NearRight = memo(function NearRight({ p, scale }: { p: ScenePalette; scale: number }) {
  const pen = penFor(p);
  return (
    <Svg width={stage.width * scale} height={stage.near * scale} viewBox={`0 ${stage.nearTop} ${stage.width} ${stage.near}`}>
      <Cast x={304} y={140} w={128} long={60} p={p} />
      {/* One dumbbell */}
      <G transform="translate(306 116) rotate(-13)">
        <Path d="M-34 -9 H34 V9 H-34 Z" fill={p.grip} {...pen} />
        <Path d="M-22 -9 V9 M-11 -9 V9 M0 -9 V9 M11 -9 V9 M22 -9 V9" stroke={p.bellLit} strokeWidth={2} />
        {[-1, 1].map((side) => (
          <G key={side} transform={`scale(${side} 1)`}>
            <Path d="M52 -20 H62 Q69 -20 69 -13 V13 Q69 20 62 20 H52 Z" fill={p.bellDeep} {...pen} />
            <Path d="M38 -31 H50 Q57 -31 57 -24 V24 Q57 31 50 31 H38 Q31 31 31 24 V-24 Q31 -31 38 -31 Z" fill={p.bell} {...pen} />
            <Path d="M39 -22 V8" stroke={p.bellLit} strokeWidth={5} strokeLinecap="round" />
          </G>
        ))}
      </G>

      {/* Half a lemon, cut for the water */}
      <G transform="translate(219 148) rotate(-10)">
        <Path d="M-23 -2 C-23 17 23 17 23 -2 Z" fill={p.lemonDeep} {...pen} />
        <Ellipse cx={0} cy={-3} rx={23} ry={13} fill={p.lemon} {...pen} />
        <Ellipse cx={0} cy={-3} rx={18.6} ry={9.6} fill={p.pith} />
        <Path d="M0 -3 L-15 -6 M0 -3 L-6 -11 M0 -3 L8 -11 M0 -3 L16 -5 M0 -3 L10 4 M0 -3 L-9 4" stroke={p.lemonDeep} strokeWidth={2} strokeLinecap="round" />
      </G>
    </Svg>
  );
});

/** Steam rises slowly and thins as it goes. */
function Steam({ p, scale, tall, drift }: { p: ScenePalette; scale: number; tall: number; drift: SharedValue<number> }) {
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: tall }, { translateY: drift.value * -9 * scale }, { scaleX: 1 + drift.value * 0.05 }] }));
  return (
    <Reanimated.View style={[s.steam, { left: scale * 18, top: scale * (stage.top - 188) }, motion]}>
      <Svg width={90 * scale} height={132 * scale} viewBox="18 -188 90 132">
        <Cord d="M58 -66 C42 -84 78 -98 60 -122 C54 -132 56 -140 62 -146" color={p.steam} width={11} p={p} />
        <Cord d="M80 -64 C70 -78 94 -88 84 -106" color={p.steam} width={8} p={p} />
        <Cord d="M62 -146 C76 -156 60 -166 70 -180" color={p.steam} width={6} p={p} />
      </Svg>
    </Reanimated.View>
  );
}

export type Setting = Readonly<{
  p: ScenePalette; scale: number; line: SharedValue<number>;
  /** 0 with the front of the table in view, 1 when it has slid away. */
  away: SharedValue<number>; drift: SharedValue<number>;
  /** Scene units between the words and the table. Tall things duck under it, so nothing stands behind a letter. */
  head: number; bug: number;
}>;

/** Sky, table and still life in page coordinates: `line` is where the table begins. */
export function Backdrop({ p, scale, line, away, drift, head, bug, height, reach, by = 1 }: Setting & {
  height: number;
  /** How far down the table is drawn, in scene units. */
  reach: number;
  /** Enlargement, for the copy inside the looking glass. */
  by?: number;
}) {
  const full = scale * by;
  const stand = useAnimatedStyle(() => ({ transform: [{ translateY: (line.value - stage.top * scale) * by }] }));
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: away.value * -stage.leave * full }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: away.value * stage.leave * full }] }));
  const between = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
  return (
    <View style={[s.root, { width: stage.width * full, height: height * by, backgroundColor: p.sky }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none">
      <Reanimated.View style={[s.layer, stand]}>
        <Scene p={p} scale={full} bottom={reach} bug={bug} sunR={between(head + stage.sunY - stage.sunGap, stage.sunLeast, stage.sunR)} low={between(stage.flowers - head, 0, stage.flowersLow)} />
        <Steam p={p} scale={full} tall={between((head - stage.steamFrom) / stage.steam, stage.steamLeast, 1)} drift={drift} />
        <Reanimated.View style={[s.layer, { top: (stage.top + stage.nearTop) * full }, left]}><NearLeft p={p} scale={full} bug={bug} /></Reanimated.View>
        <Reanimated.View style={[s.layer, { top: (stage.top + stage.nearTop) * full }, right]}><NearRight p={p} scale={full} /></Reanimated.View>
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({ root: { overflow: 'hidden' }, layer: { position: 'absolute', left: 0, top: 0 }, steam: { position: 'absolute', transformOrigin: 'bottom' } });
