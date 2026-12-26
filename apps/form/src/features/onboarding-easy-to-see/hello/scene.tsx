// The still life behind the first page: lemons in a stoneware bowl, tea, tulips, a folded towel, a pair of trainers and
// one dumbbell in the light of a window to the left. Original drawing. The looking glass draws it again, larger.
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { stage, type Material, type ScenePalette } from './scenetokens';

type Pen = Readonly<{ stroke: string; strokeWidth: number; strokeLinejoin: 'round'; strokeLinecap: 'round' }>;
const penFor = (p: ScenePalette, times = 1): Pen => ({ stroke: p.lineWidth ? p.line : 'none', strokeWidth: p.lineWidth * times, strokeLinejoin: 'round', strokeLinecap: 'round' });

/** Every surface is lit from the left and turns into shade on the right. */
function Lit({ id, of }: { id: string; of: Material }) {
  return (
    <LinearGradient id={id} x1="0" y1="0.1" x2="1" y2="0.6">
      <Stop offset="0" stopColor={of[0]} /><Stop offset="0.46" stopColor={of[1]} /><Stop offset="1" stopColor={of[2]} />
    </LinearGradient>
  );
}

/** Shadows start where a thing stands and fade away from the window. */
function Shade({ p }: { p: ScenePalette }) {
  return <LinearGradient id="ets-cast" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={p.shadow} stopOpacity={p.shadowAt} /><Stop offset="0.5" stopColor={p.shadow} stopOpacity={p.shadowAt * 0.7} /><Stop offset="1" stopColor={p.shadow} stopOpacity={0} /></LinearGradient>;
}

function Cast({ x, y, w, long, deep = 9 }: { x: number; y: number; w: number; long: number; deep?: number }) {
  return <Path d={`M${x} ${y - deep * 0.5} C${x + w * 0.3} ${y - deep} ${x + w} ${y - deep} ${x + w + long} ${y + deep * 0.1} C${x + w} ${y + deep * 1.5} ${x + w * 0.3} ${y + deep * 1.2} ${x} ${y + deep * 0.5} Z`} fill="url(#ets-cast)" />;
}

/** A thick cord (a handle, a stem) that also carries the outline of the clear light. */
function Cord({ d, color, width, p }: { d: string; color: string; width: number; p: ScenePalette }) {
  return (
    <>
      {p.lineWidth ? <Path d={d} stroke={p.line} strokeWidth={width + p.lineWidth * 1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  );
}

const LEMON = 'M-37 2 C-38 -3 -33 -6 -30 -9 C-24 -20 -12 -25 1 -25 C16 -25 26 -17 31 -8 C34 -5 40 -4 41 0 C41 4 35 6 32 9 C26 19 14 25 0 25 C-14 25 -25 18 -30 8 C-32 5 -36 5 -37 2 Z';
const PORES = [[-18, -8], [-8, -15], [3, -10], [12, -16], [20, -5], [8, 0], [-4, 1], [-15, 5], [16, 8], [2, 12], [-9, 14], [24, 4]] as const;
function Lemon({ x, y, turn, size = 1, p }: { x: number; y: number; turn: number; size?: number; p: ScenePalette }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      {/* Its own shade on whatever lies under it keeps one lemon apart from the next. */}
      <Path d={LEMON} transform="translate(1.6 5) scale(1.02)" fill={p.lemonShade} fillOpacity={p.lineWidth ? 0 : 0.5} />
      <Path d={LEMON} fill="url(#ets-lemon)" stroke={p.lineWidth ? p.line : p.lemonShade} strokeWidth={p.lineWidth || 0.8} strokeOpacity={p.lineWidth ? 1 : 0.7} strokeLinejoin="round" />
      <Path d="M-27 9 C-20 19 -8 23 4 22 C16 21 26 14 32 6 C24 11 12 13 0 13 C-12 13 -21 12 -27 9 Z" fill={p.lemon[2]} fillOpacity={0.55} />
      <Path d="M-22 -10 C-16 -17 -8 -20 0 -20.5" stroke={p.lemonLit} strokeWidth={2.6} strokeOpacity={0.65} strokeLinecap="round" fill="none" />
      {PORES.map(([cx, cy]) => <Circle key={`${cx}${cy}`} cx={cx} cy={cy} r={0.55} fill={p.lemonShade} fillOpacity={0.45} />)}
    </G>
  );
}

/** Long, narrow lemon leaf with its rib and a few veins. */
function Leaf({ x, y, turn, size = 1, p }: { x: number; y: number; turn: number; size?: number; p: ScenePalette }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <Path d="M0 0 C8 -11 26 -15 50 -4 C32 7 12 9 0 0 Z" fill="url(#ets-leaf)" {...penFor(p)} />
      <Path d="M2 0 C18 -4 34 -5 48 -4" stroke={p.leaf[0]} strokeWidth={1.1} fill="none" />
      <Path d="M14 -2.6 L20 -8 M24 -3.8 L31 -8.6 M18 -3 L24 2.6 M29 -4 L35 0.6" stroke={p.leaf[0]} strokeWidth={0.6} strokeOpacity={0.8} fill="none" />
    </G>
  );
}

function Tulip({ x, y, turn, size = 1, p }: { x: number; y: number; turn: number; size?: number; p: ScenePalette }) {
  const pen = penFor(p, 0.85);
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <Path d="M1 0 C11 -2 15 -14 11 -34 C5 -30 0 -23 -1 -12 Z" fill={p.tulip[2]} {...pen} />
      <Path d="M-1 0 C-11 -2 -16 -14 -11 -33 C-5 -30 0 -23 1 -12 Z" fill={p.tulip[1]} {...pen} />
      <Path d="M0 0.4 C-9 -5 -10 -24 -1 -37 C9 -25 9 -6 0 0.4 Z" fill="url(#ets-tulip)" {...pen} />
      <Path d="M-1 -4 C-4 -12 -4 -22 -1.6 -31" stroke={p.tulip[0]} strokeWidth={0.9} strokeOpacity={0.8} fill="none" />
    </G>
  );
}

/** Low running shoe seen from the side, toe to the right. */
function Trainer({ p, far }: { p: ScenePalette; far?: boolean }) {
  const pen = penFor(p);
  const thin = penFor(p, 0.7);
  return (
    <G>
      <Path d="M62 37 C65 28 71 21 79 20 C83 19.6 85.4 22.6 84.6 27 L76 37 Z" fill={p.suede[far ? 2 : 1]} {...pen} />
      <Path d="M15 71 C11 58 12 43 17 32 C18 26 25 24 29 28 C34 37 42 41 52 40 C60 39 66 33 71 27 L80 26 C92 36 106 46 122 51 C142 56 161 58 167 71 C150 77 60 77 15 71 Z" fill={far ? p.shoe[2] : 'url(#ets-shoe)'} {...pen} />
      <Path d="M29 28 C34 37 42 41 52 40 C60 39 66 33 71 27 C62 30 46 32 29 28 Z" fill={p.inner} />
      <Path d="M15 71 C11 58 12 43 17 32 C27 40 36 54 38 74 C29 73.6 21 72.6 15 71 Z" fill={p.suede[far ? 2 : 1]} {...thin} />
      <Path d="M126 52.4 C144 56.4 161 58 167 71 C155 75 136 76 116 75.6 C116 66 120 57 126 52.4 Z" fill={p.suede[far ? 2 : 0]} {...thin} />
      <Path d="M71 28 L80 26 C92 36 106 46 122 51 L111 60 C96 54 82 43 71 28 Z" fill={p.shoe[far ? 2 : 1]} {...thin} />
      <Path d="M75.6 24.4 L68.4 30.4 M81.4 29 L74.6 35 M88 34.6 L82 41.4 M95.6 40 L90 47.4 M103.6 44.8 L98.6 52.4 M112 48.6 L107.6 56.6" stroke={p.lace} strokeWidth={2.6} strokeLinecap="round" />
      <Path d="M44 71 C52 58 66 54 80 60 C92 65 102 66 112 63" stroke={p.accent} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      <Path d="M21 41 C28 49 33 60 34.4 70 M129.6 56 C143 59 155 61 160 68" stroke={p.stitch} strokeWidth={0.9} strokeDasharray="2.4 2" strokeLinecap="round" fill="none" />
      <Path d="M15 31 C10 28 9 21 14 20 C18 19.6 20 24 20 28" stroke={p.accent} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M7 82 C5 75 9 69.6 15 69.4 C44 73.6 74 75.4 104 75.4 C132 75.4 152 73 167 69.4 C173 70.6 175.6 76 173 81 C169 87.6 160 90 146 91 H24 C13 91 8.4 88.4 7 82 Z" fill={far ? p.shoe[2] : p.sole} {...pen} />
      <Path d="M8 82.6 C40 86.4 130 86.6 173 80.4" stroke={p.accent} strokeWidth={1.8} fill="none" />
      <Path d="M20 91 H146 C158 90 166 88 171 84" stroke={p.inner} strokeWidth={2.2} strokeOpacity={p.lineWidth ? 0 : 0.7} fill="none" />
    </G>
  );
}

/** Everything that stands at the back of the table. Pictures only: the page describes it once, in words. */
const Scene = memo(function Scene({ p, scale, bottom, patch, low }: { p: ScenePalette; scale: number; bottom: number; patch: number; low: number }) {
  const pen = penFor(p);
  const thin = penFor(p, 0.7);
  const high = stage.top + bottom;
  const lean = 0.2;
  const pane = (x0: number, x1: number, y0: number, y1: number) => `M${x0 - y0 * lean} ${y0} L${x1 - y0 * lean} ${y0} L${x1 - y1 * lean} ${y1} L${x0 - y1 * lean} ${y1} Z`;
  const half = -patch / 2;
  // With little room the tulips are cut shorter as well as set lower in the jug.
  const short = (low / stage.flowersLow) * stage.flowersCut;
  return (
    <Svg width={stage.width * scale} height={high * scale} viewBox={`0 ${-stage.top} ${stage.width} ${high}`}>
      <Defs>
        <Shade p={p} />
        <Lit id="ets-lemon" of={p.lemon} /><Lit id="ets-leaf" of={p.leaf} /><Lit id="ets-tulip" of={p.tulip} />
        <Lit id="ets-glaze" of={p.glaze} /><Lit id="ets-bowl" of={p.bowl} /><Lit id="ets-jug" of={p.jug} /><Lit id="ets-linen" of={p.linen} />
        <LinearGradient id="ets-cloth" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={p.cloth[1]} /><Stop offset="0.45" stopColor={p.cloth[0]} /><Stop offset="1" stopColor={p.cloth[0]} /></LinearGradient>
      </Defs>

      {/* Window light on the wall, four panes */}
      <Path d={pane(66, 176, -patch, half - 4)} fill={p.pane} /><Path d={pane(184, 294, -patch, half - 4)} fill={p.pane} />
      <Path d={pane(66, 176, half + 4, 14)} fill={p.pane} /><Path d={pane(184, 294, half + 4, 14)} fill={p.pane} />

      <Path d={`M-10 6 Q195 -8 400 6 V${bottom + 10} H-10 Z`} fill="url(#ets-cloth)" {...pen} />
      <Path d={`M-10 40 L150 20 L${bottom * 0.5 + 160} ${bottom + 10} H-10 Z`} fill={p.glow} />

      <Cast x={42} y={36} w={52} long={70} />
      <Cast x={174} y={60} w={52} long={150} deep={15} />
      <Cast x={330} y={42} w={60} long={60} />

      {/* Tulips in a stoneware jug */}
      <G transform={`translate(${358 * short} ${-78 * short + low - 128 * short}) scale(${1 - short})`}>
        <Path d="M352 -78 C344 -104 326 -112 316 -104 C330 -102 338 -90 344 -76 Z" fill={p.leaf[2]} {...thin} />
        <Cord d="M355 -76 C352 -102 342 -124 331 -138" color={p.leaf[1]} width={2.8} p={p} />
        <Cord d="M358 -76 C360 -108 361 -136 359 -160" color={p.leaf[1]} width={2.8} p={p} />
        <Cord d="M362 -76 C366 -96 374 -110 381 -120" color={p.leaf[2]} width={2.8} p={p} />
        <Path d="M360 -78 C362 -104 372 -126 366 -146 C354 -128 350 -100 354 -78 Z" fill="url(#ets-leaf)" {...thin} />
        <Tulip x={331} y={-136} turn={-30} size={0.96} p={p} />
        <Tulip x={381} y={-118} turn={28} size={0.92} p={p} />
        <Tulip x={359} y={-158} turn={-3} size={1.06} p={p} />
      </G>
      <Path d="M337 -82 C336 -70 330 -60 324 -48 C314 -28 314 4 321 24 H393 C400 4 400 -28 390 -48 C384 -60 379 -70 379 -82 Z" fill="url(#ets-jug)" {...pen} />
      <Path d="M322 -10 C340 -4 374 -4 395 -10" stroke={p.jug[0]} strokeWidth={1.6} strokeOpacity={0.7} fill="none" />
      <Path d="M334 -40 C330 -28 328 -14 330 0" stroke={p.jug[0]} strokeWidth={4} strokeOpacity={0.6} strokeLinecap="round" fill="none" />
      <Ellipse cx={358} cy={-82} rx={21} ry={4.6} fill={p.jug[2]} {...thin} />
      <Path d="M337 -82 A21 4.6 0 0 0 379 -82" stroke={p.lineWidth ? p.line : p.jug[0]} strokeWidth={p.lineWidth || 2} fill="none" />

      {/* Stoneware mug, bare clay at the foot */}
      <Cord d="M38 -16 C16 -22 14 18 42 17" color={p.glaze[1]} width={7} p={p} />
      <Path d="M36 -30 C36 -8 38 18 41 27 C43 34 51 37 67 37 C83 37 91 34 93 27 C96 18 98 -8 98 -30 Z" fill="url(#ets-glaze)" {...pen} />
      <Path d="M41 27 C43 34 51 37 67 37 C83 37 91 34 93 27 C86 31 76 32.4 67 32.4 C58 32.4 48 31 41 27 Z" fill={p.clay} />
      <Path d="M45 -16 C45 0 46 12 48 22" stroke={p.glaze[0]} strokeWidth={4} strokeOpacity={0.7} strokeLinecap="round" fill="none" />
      <Ellipse cx={67} cy={-30} rx={31} ry={7.6} fill={p.inside} {...pen} />
      <Ellipse cx={67} cy={-28.4} rx={26.4} ry={5} fill={p.tea} />
      <Path d="M47 -29.6 C54 -31.8 62 -32.4 70 -32.2" stroke={p.inside} strokeWidth={1} strokeOpacity={0.6} strokeLinecap="round" fill="none" />

      {/* Lemons in their bowl */}
      <Ellipse cx={200} cy={-20} rx={88} ry={11} fill={p.bowl[2]} {...pen} />
      <Leaf x={236} y={-74} turn={-42} size={1.02} p={p} />
      <Lemon x={160} y={-40} turn={-28} size={0.98} p={p} />
      <Lemon x={242} y={-42} turn={34} size={0.98} p={p} />
      <Leaf x={174} y={-64} turn={-162} size={0.86} p={p} />
      <Lemon x={204} y={-74} turn={-9} size={1.06} p={p} />
      <Lemon x={184} y={-28} turn={12} p={p} />
      <Lemon x={234} y={-22} turn={-16} size={0.94} p={p} />
      <Path d="M175 56 H225 L228 65 Q200 69 172 65 Z" fill={p.bowl[2]} {...thin} />
      <Path d="M112 -20 C114 22 148 54 178 58 H222 C252 54 286 22 288 -20 A88 11 0 0 1 112 -20 Z" fill="url(#ets-bowl)" {...pen} />
      <Path d="M114.6 -7 C148 6.6 252 6.6 285.4 -7 M116.4 0 C150 13.4 250 13.4 283.6 0" stroke={p.brush} strokeWidth={1.7} strokeLinecap="round" fill="none" />
      <Path d="M155 45 C180 52 220 52 245 45" stroke={p.brush} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      <Path d="M128 14 C134 28 144 38 154 44" stroke={p.bowlLit} strokeWidth={5} strokeOpacity={0.7} strokeLinecap="round" fill="none" />
      <Path d="M112 -20 A88 11 0 0 0 288 -20" stroke={p.bowlLit} strokeWidth={p.lineWidth ? 0 : 3} strokeLinecap="round" fill="none" />

      {/* Folded towel */}
      {[32, 19, 6].map((y) => <Path key={y} d={`M404 ${y} H328 C318 ${y} 318 ${y + 13.4} 328 ${y + 13.4} H404 Z`} fill="url(#ets-linen)" stroke={p.lineWidth ? p.line : p.linen[2]} strokeWidth={p.lineWidth * 0.8 || 1} />)}
      <Path d="M344 7 V45 M348.6 7 V45 M356 7 V45" stroke={p.brush} strokeWidth={1.5} strokeOpacity={0.75} />
      <Path d="M366 10 H398 M366 13 H398 M366 16 H398 M366 23 H398 M366 26 H398 M366 29 H398 M366 36 H398 M366 39 H398 M366 42 H398" stroke={p.linen[2]} strokeWidth={0.7} strokeDasharray="1.6 1.6" />
    </Svg>
  );
});

type Part = { p: ScenePalette; scale: number };
const near = ({ scale }: Part) => ({ width: stage.width * scale, height: stage.near * scale, viewBox: `0 ${stage.nearTop} ${stage.width} ${stage.near}` });

/** The near edge of the table. When larger words need the room the trainers leave one way and the dumbbell the other. */
const NearLeft = memo(function NearLeft({ p, scale }: Part) {
  return (
    <Svg {...near({ p, scale })}>
      <Defs><Shade p={p} /><Lit id="ets-shoe" of={p.shoe} /></Defs>
      <Cast x={70} y={140} w={130} long={50} />
      <G transform="translate(56 58) scale(0.94)"><Trainer p={p} far /></G>
      <Cast x={24} y={166} w={150} long={56} deep={8} />
      <G transform="translate(10 77)"><Trainer p={p} /></G>
    </Svg>
  );
});

const NearRight = memo(function NearRight({ p, scale }: Part) {
  const pen = penFor(p);
  const thin = penFor(p, 0.6);
  return (
    <Svg {...near({ p, scale })}>
      <Defs><Shade p={p} /><LinearGradient id="ets-steel" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={p.steel[1]} /><Stop offset="0.3" stopColor={p.steel[0]} /><Stop offset="1" stopColor={p.steel[2]} /></LinearGradient></Defs>
      <Cast x={250} y={150} w={110} long={60} deep={12} />
      {/* Cast-iron handle, knurled, between two rubber hex heads */}
      <G transform="translate(310 122) rotate(-9)">
        <Path d="M-30 -5.4 C-14 -7.4 14 -7.4 30 -5.4 V5.4 C14 7.4 -14 7.4 -30 5.4 Z" fill="url(#ets-steel)" {...pen} />
        <Path d="M-19 -6 L-13 6 M-14 -6 L-8 6 M-9 -6 L-3 6 M-4 -6 L2 6 M1 -6 L7 6 M6 -6 L12 6 M11 -6 L17 6 M-13 -6 L-19 6 M-8 -6 L-14 6 M-3 -6 L-9 6 M2 -6 L-4 6 M7 -6 L1 6 M12 -6 L6 6 M17 -6 L11 6" stroke={p.steel[2]} strokeWidth={0.7} strokeOpacity={0.8} />
        {[-1, 1].map((side) => (
          <G key={side} transform={`translate(${side * 45} 0)`}>
            <Path d="M-14 -24 H13 L18 -20 V20 L13 24 H-14 L-18 20 V-20 Z" fill={p.rubber[1]} {...pen} />
            <Path d="M-14 -24 H13 L18 -20 V-11 H-18 V-20 Z" fill={p.rubber[0]} />
            <Path d="M-18 12 H18 V20 L13 24 H-14 L-18 20 Z" fill={p.rubber[2]} />
            <Path d="M-12 -20.6 H9" stroke={p.steel[0]} strokeWidth={1.2} strokeOpacity={0.5} strokeLinecap="round" />
            <Path d="M-14 -24 H13 L18 -20 V20 L13 24 H-14 L-18 20 V-20 Z" fill="none" {...thin} />
          </G>
        ))}
      </G>

      {/* Half a lemon */}
      <Cast x={196} y={160} w={36} long={28} deep={6} />
      <G transform="translate(214 150) rotate(-6)">
        <Path d="M-20 -1 C-20 14 -10 18 0 18 C10 18 20 14 20 -1 Z" fill={p.lemon[1]} {...pen} />
        <Path d="M4 17.8 C12 17 20 12 20 -1 L12 2 Z" fill={p.lemon[2]} fillOpacity={0.6} />
        <Ellipse cx={0} cy={-1.6} rx={20} ry={10} fill={p.pith} {...pen} />
        <Ellipse cx={0} cy={-1.6} rx={16.6} ry={7.8} fill={p.lemon[0]} />
        <Path d="M0 -1.6 L-16 -3 M0 -1.6 L-9 -8 M0 -1.6 L2 -9.4 M0 -1.6 L11 -7.4 M0 -1.6 L16.4 -0.6 M0 -1.6 L9 4.8 M0 -1.6 L-2 6 M0 -1.6 L-11 4" stroke={p.pith} strokeWidth={1.3} strokeLinecap="round" />
      </G>
    </Svg>
  );
});

/** Two thin wisps of steam, rising slowly. */
function Steam({ p, scale, tall, drift }: { p: ScenePalette; scale: number; tall: number; drift: SharedValue<number> }) {
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: tall }, { translateY: drift.value * -9 * scale }, { scaleX: 1 + drift.value * 0.05 }] }));
  return (
    <Reanimated.View style={[s.steam, { left: scale * 18, top: scale * (stage.top - 176) }, motion]}>
      <Svg width={90 * scale} height={136 * scale} viewBox="18 -176 90 136">
        <Defs>
          <LinearGradient id="ets-steam" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor={p.steam} stopOpacity={0} /><Stop offset="0.24" stopColor={p.steam} stopOpacity={p.steamAt} /><Stop offset="0.6" stopColor={p.steam} stopOpacity={p.steamAt * 0.6} /><Stop offset="1" stopColor={p.steam} stopOpacity={0.05} /></LinearGradient>
        </Defs>
        <Path d="M59 -36 C44 -62 70 -76 60 -98 C52 -114 66 -128 62 -150 C74 -130 64 -114 70 -98 C80 -74 54 -62 62 -36 Z" fill="url(#ets-steam)" />
        <Path d="M75.6 -36 C70 -56 86 -66 80 -82 C77 -92 84 -100 83 -112 C92 -98 86 -90 88 -80 C92 -64 76 -56 78 -36 Z" fill="url(#ets-steam)" />
      </Svg>
    </Reanimated.View>
  );
}

export type Setting = Readonly<{
  p: ScenePalette; scale: number; line: SharedValue<number>;
  /** 0 with the front of the table in view, 1 when it has slid away. */
  away: SharedValue<number>; drift: SharedValue<number>;
  /** Scene units between the words and the table. Tall things duck under it, so nothing stands behind a letter. */
  head: number;
}>;

/** Wall, table and still life in page coordinates: `line` is where the table begins. */
export function Backdrop({ p, scale, line, away, drift, head, height, reach, by = 1 }: Setting & {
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
    <View style={[s.root, { width: stage.width * full, height: height * by, backgroundColor: p.wall }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none">
      <Reanimated.View style={[s.layer, stand]}>
        <Scene p={p} scale={full} bottom={reach} patch={between(head - stage.patchGap, stage.patchLeast, stage.patch)} low={between(stage.flowers - head, 0, stage.flowersLow)} />
        <Steam p={p} scale={full} tall={between((head - stage.steamFrom) / stage.steam, stage.steamLeast, 1)} drift={drift} />
        <Reanimated.View style={[s.layer, { top: (stage.top + stage.nearTop) * full }, left]}><NearLeft p={p} scale={full} /></Reanimated.View>
        <Reanimated.View style={[s.layer, { top: (stage.top + stage.nearTop) * full }, right]}><NearRight p={p} scale={full} /></Reanimated.View>
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({ root: { overflow: 'hidden' }, layer: { position: 'absolute', left: 0, top: 0 }, steam: { position: 'absolute', transformOrigin: 'bottom' } });
