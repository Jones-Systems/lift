// The five flower heads. Each is a few paper-cut layers with three poses (tight bud, half open, full bloom), so the
// same drawing serves a moving plant, a still mark and the welcome border. Units: 100 is one head width; the origin is
// the tip of the stem.
import { memo, type ReactElement } from 'react';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { palettes, type FlowerKind, type GardenPalette } from '../tokens';
import { blob, petal, place, ring, str, type Shape } from './geom';
import { box, point } from './parts';
import { petalLight, petalShade, tones } from './scenetokens';

/** Turn (degrees), width and height of a layer. */
type Pose = readonly [number, number, number];
type Ink = Readonly<{ main: string; deep: string; heart: string; light: string; shade: string; stem: string; fine: boolean }>;
type Layer = Readonly<{ id: string; pivot: readonly [number, number]; poses: readonly [Pose, Pose, Pose]; draw: (ink: Ink) => ReactElement }>;
export type HeadSpec = Readonly<{
  /** left, top, width, height around the stem tip */
  box: readonly [number, number, number, number];
  /** How far the open flower reaches above the stem tip. */
  above: number;
  /** Natural nod of the head in degrees. */
  nod: number;
  layers: readonly Layer[];
}>;

const fan = (w: number, l: number): Shape => [
  ['M', 0, 0], ['C', -w * 0.3, -l * 0.06, -w * 0.62, -l * 0.5, -w * 0.52, -l * 0.84],
  ['Q', -w * 0.44, -l * 1.03, -w * 0.25, -l * 0.95], ['Q', -w * 0.1, -l * 1.08, w * 0.04, -l * 0.97],
  ['Q', w * 0.18, -l * 1.08, w * 0.3, -l * 0.95], ['Q', w * 0.47, -l * 1.0, w * 0.52, -l * 0.8],
  ['C', w * 0.62, -l * 0.48, w * 0.3, -l * 0.06, 0, 0], ['Z'],
];
const line = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): Shape => [['M', x0, y0], ['Q', cx, cy, x1, y1]];

function bud(id: string, len: number, w: number, tint: 'main' | 'deep'): Layer {
  const inner = str(petal(len, w * 0.8, 0.5, 0.25, 0.4));
  const side = str(place(petal(len * 0.82, w * 0.62, 0.42, 0.1, 0.5), { rot: -13, x: -w * 0.14 }), place(petal(len * 0.82, w * 0.62, 0.42, 0.1, 0.5), { rot: 13, x: w * 0.14 }));
  const front = str(petal(len * 0.74, w * 0.6, 0.4, 0.1, 0.5));
  return {
    id, pivot: [0, 0], poses: [[0, 1, 1], [0, 0, 0], [0, 0, 0]],
    draw: ink => <><Path d={inner} fill={ink[tint]} /><Path d={side} fill={tones.budDeep} /><Path d={front} fill={tones.budGreen} /></>,
  };
}

/* sunflower: broad rays, dark seeded heart, a heavy nod */
const sunC = [0, -9] as const;
const at = (c: readonly [number, number], shapes: readonly Shape[]) => str(...shapes.map(s => place(s, { x: c[0], y: c[1] })));
const sunSepal = at(sunC, ring(petal(25, 15, 0.42, 0.05, 0.5), 9, { r0: 14, start: 8, wobble: 5 }));
const sunBack = at(sunC, ring(petal(37, 18, 0.5, 0.12, 0.45), 13, { r0: 14, start: 14, wobble: 4 }));
const sunFront = at(sunC, ring(petal(33, 17, 0.5, 0.14, 0.5), 13, { r0: 12, wobble: 4 }));
const sunCrease = at(sunC, ring([['M', 0, -5], ['Q', 1.2, -14, 0, -23]], 13, { r0: 13, wobble: 4 }));
const sunDots = [...Array(26)].map((_, i) => { const r = 3.1 * Math.sqrt(i + 1.2), a = i * 2.39996; return [sunC[0] + r * Math.cos(a), sunC[1] + r * Math.sin(a), i > 15 ? 1.35 : 1.05] as const; });
const sunflower: HeadSpec = {
  box: [-58, -67, 116, 116], above: 59, nod: 7,
  layers: [
    { id: 'sepals', pivot: sunC, poses: [[-30, 0.5, 0.5], [-10, 1.06, 1.06], [0, 0.95, 0.95]], draw: () => <Path d={sunSepal} fill={tones.budDeep} /> },
    { id: 'back', pivot: sunC, poses: [[-50, 0.12, 0.12], [-18, 0.66, 0.66], [0, 1, 1]], draw: ink => <Path d={sunBack} fill={ink.deep} /> },
    { id: 'front', pivot: sunC, poses: [[-64, 0.12, 0.12], [-26, 0.62, 0.62], [0, 1, 1]], draw: ink => <><Path d={sunFront} fill={ink.main} />{ink.fine ? <Path d={sunCrease} stroke={ink.light} strokeWidth={2.6} strokeLinecap="round" fill="none" /> : null}</> },
    {
      id: 'heart', pivot: sunC, poses: [[0, 0.3, 0.3], [0, 0.74, 0.74], [0, 1, 1]], draw: ink => <>
        <Circle cx={sunC[0]} cy={sunC[1]} r={18.5} fill={ink.heart} />
        {ink.fine ? sunDots.map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} fill={i > 15 ? ink.deep : tones.seedDot} />) : <Circle cx={sunC[0]} cy={sunC[1]} r={8} fill={tones.seedDot} />}
      </>,
    },
    bud('bud', 38, 34, 'main'),
  ],
};

/* poppy: a papery cup of ruffled petals round a dark heart */
const poppySideL = str(place(fan(60, 53), { rot: -52, x: -3, y: -3 })), poppySideR = str(place(fan(60, 53), { rot: 52, x: 3, y: -3 }));
const poppyBack = str(place(fan(76, 66), {}));
const poppyBackFold = str(line(-13, -40, -17, -50, -20, -57), line(0, -42, 0, -52, 1, -60), line(13, -40, 17, -50, 20, -57));
const poppyFront = str(fan(78, 27));
const poppyFold = str(line(-4, -4, -12, -11, -22, -18), line(0, -5, -1, -12, 0, -20), line(4, -4, 13, -11, 24, -17));
const poppySideFold = str(line(-12, -12, -26, -16, -38, -27), line(12, -12, 26, -16, 38, -27));
const poppyStamen = [...Array(13)].map((_, i) => { const a = -Math.PI * (1.12 - 1.24 * (i / 12)); return [Math.cos(a) * 17, -31 + Math.sin(a) * 13] as const; });
const poppy: HeadSpec = {
  box: [-58, -72, 116, 84], above: 66, nod: 5,
  layers: [
    { id: 'back', pivot: [0, 0], poses: [[0, 0.12, 0.3], [0, 0.56, 0.88], [0, 1, 1]], draw: ink => <><Path d={poppyBack} fill={ink.deep} />{ink.fine ? <Path d={poppyBackFold} stroke={ink.shade} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.7} /> : null}</> },
    { id: 'left', pivot: [0, 0], poses: [[44, 0.12, 0.3], [34, 0.82, 1.06], [0, 1, 1]], draw: ink => <Path d={poppySideL} fill={ink.main} /> },
    { id: 'right', pivot: [0, 0], poses: [[-44, 0.12, 0.3], [-34, 0.82, 1.06], [0, 1, 1]], draw: ink => <Path d={poppySideR} fill={ink.main} /> },
    {
      id: 'heart', pivot: [0, -20], poses: [[0, 0.1, 0.1], [0, 0.3, 0.3], [0, 1, 1]], draw: ink => <>
        {ink.fine ? <Path d={poppySideFold} stroke={ink.deep} strokeWidth={2.4} strokeLinecap="round" fill="none" /> : null}
        <Path d={str(blob(0, -27, 23, 17))} fill={ink.heart} />
        {poppyStamen.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={ink.fine ? 2.1 : 2.6} fill={tones.stamen} />)}
        <Path d={str(blob(0, -28, 8.6, 9))} fill={tones.pod} /><Path d={str(blob(0, -35, 9.2, 3.4))} fill={tones.podDeep} />
      </>,
    },
    {
      id: 'front', pivot: [0, 0], poses: [[0, 0.12, 0.3], [0, 0.58, 1.9], [0, 1, 1]], draw: ink => <>
        <Path d={poppyFront} fill={ink.light} />{ink.fine ? <Path d={poppyFold} stroke={ink.main} strokeWidth={2.4} strokeLinecap="round" fill="none" /> : null}
      </>,
    },
    bud('bud', 36, 28, 'main'),
  ],
};

/* dahlia: a dense ball, ring over ring */
const dahC = [0, -12] as const;
const quill = (len: number, w: number) => petal(len, w, 0.66, 0.5, 0.5);
const crease = (r0: number, len: number, n: number, start = 0) => at(dahC, ring([['M', 0, -len * 0.3], ['L', 0, -len * 0.72]], n, { r0, start, wobble: 3 }));
const dahA = at(dahC, ring(quill(33, 21), 15, { r0: 18, wobble: 3 })), dahAc = crease(18, 33, 15);
const dahB = at(dahC, ring(quill(30, 19), 14, { r0: 12, start: 12, wobble: 3 })), dahBc = crease(12, 30, 14, 12);
const dahC1 = at(dahC, ring(quill(25, 16), 11, { r0: 6, wobble: 3 })), dahC1c = crease(6, 25, 11);
const dahD = at(dahC, ring(quill(18, 12.5), 8, { r0: 2, start: 20 })), dahE = at(dahC, ring(quill(11, 8), 5, { r0: 0 }));
const dahSepal = at(dahC, ring(petal(22, 14, 0.42, 0.05, 0.5), 8, { r0: 12, start: 10 }));
const dahlia: HeadSpec = {
  box: [-58, -70, 116, 116], above: 63, nod: 3,
  layers: [
    { id: 'a', pivot: dahC, poses: [[-40, 0.15, 0.15], [-18, 0.6, 0.6], [0, 1, 1]], draw: ink => <><Path d={dahSepal} fill={tones.budDeep} /><Path d={dahA} fill={ink.deep} />{ink.fine ? <Path d={dahAc} stroke={ink.shade} strokeWidth={2.4} strokeLinecap="round" fill="none" /> : null}</> },
    { id: 'b', pivot: dahC, poses: [[-60, 0.15, 0.15], [-30, 0.7, 0.7], [0, 1, 1]], draw: ink => <><Path d={dahB} fill={ink.main} />{ink.fine ? <Path d={dahBc} stroke={ink.deep} strokeWidth={2.4} strokeLinecap="round" fill="none" /> : null}</> },
    { id: 'c', pivot: dahC, poses: [[-80, 0.2, 0.2], [-36, 0.84, 0.84], [0, 1, 1]], draw: ink => <><Path d={dahC1} fill={ink.light} />{ink.fine ? <Path d={dahC1c} stroke={ink.main} strokeWidth={2.2} strokeLinecap="round" fill="none" /> : null}<Path d={dahD} fill={ink.main} /><Path d={dahE} fill={ink.deep} /><Circle cx={dahC[0]} cy={dahC[1]} r={3.6} fill={ink.heart} /></> },
    bud('bud', 34, 34, 'main'),
  ],
};

/* tulip: a tall closed cup */
const tulBack = str(place(petal(62, 30, 0.46, 0.1, 0.5), { rot: -8, x: -5 }), place(petal(62, 30, 0.46, 0.1, 0.5), { rot: 8, x: 5 }));
const tulL = str([['M', 0, 0], ['C', -20, 0, -33, -16, -32, -34], ['C', -32, -47, -33, -56, -30, -68], ['C', -17, -60, -4, -48, -2, -30], ['Z']]);
const tulR = str([['M', 0, 0], ['C', 20, 0, 33, -16, 32, -34], ['C', 32, -47, 33, -56, 30, -68], ['C', 17, -60, 4, -48, 2, -30], ['Z']]);
const tulMid = str([['M', 0, 1], ['C', -18, 0, -24, -18, -21, -34], ['C', -18, -49, -8, -58, 0, -66], ['C', 8, -58, 18, -49, 21, -34], ['C', 24, -18, 18, 0, 0, 1], ['Z']]);
const tulFlame = str([['M', 0, -6], ['C', -7, -18, -6, -34, 0, -50], ['C', 6, -34, 7, -18, 0, -6], ['Z']]);
const tulGreen = str([['M', 0, 1], ['C', -17, 0, -20, -14, -15, -30], ['Q', -8, -16, 0, -40], ['Q', 8, -16, 15, -30], ['C', 20, -14, 17, 0, 0, 1], ['Z']]);
const tulip: HeadSpec = {
  box: [-46, -76, 92, 84], above: 69, nod: -4,
  layers: [
    { id: 'back', pivot: [0, 0], poses: [[0, 0.5, 0.62], [0, 0.8, 0.98], [0, 1.18, 1.05]], draw: ink => <Path d={tulBack} fill={ink.deep} /> },
    { id: 'left', pivot: [0, 0], poses: [[8, 0.5, 0.6], [5, 0.84, 0.98], [-7, 1.04, 1]], draw: ink => <Path d={tulL} fill={ink.main} /> },
    { id: 'right', pivot: [0, 0], poses: [[-8, 0.5, 0.6], [-5, 0.84, 0.98], [7, 1.04, 1]], draw: ink => <Path d={tulR} fill={ink.main} /> },
    { id: 'mid', pivot: [0, 0], poses: [[0, 0.6, 0.66], [0, 0.94, 1], [0, 1.02, 0.94]], draw: ink => <><Path d={tulMid} fill={ink.light} /><Path d={tulFlame} fill={ink.heart} /></> },
    { id: 'green', pivot: [0, 0], poses: [[0, 0.72, 0.9], [0, 0.6, 0.12], [0, 0.4, 0.06]], draw: () => <Path d={tulGreen} fill={tones.budGreen} /> },
  ],
};

/* bellflower: a spire of hanging bells, opening from the bottom up */
const bell: Shape = [
  ['M', 0, -1], ['C', -11, -1, -13, 8, -13, 15], ['C', -13, 21, -16, 25, -20, 29], ['Q', -12, 29, -9, 25.5], ['Q', -5.5, 32, 0, 33.5],
  ['Q', 5.5, 32, 9, 25.5], ['Q', 12, 29, 20, 29], ['C', 16, 25, 13, 21, 13, 15], ['C', 13, 8, 11, -1, 0, -1], ['Z'],
];
const bellMouth: Shape = [['M', -9, 25.5], ['Q', 0, 21, 9, 25.5], ['Q', 5.5, 32, 0, 33.5], ['Q', -5.5, 32, -9, 25.5], ['Z']];
const bellShine: Shape = [['M', -5, 3], ['Q', -8.5, 11, -8, 20]];
const cap: Shape = [['M', -6, 3], ['Q', -5, -5, 0, -5], ['Q', 5, -5, 6, 3], ['Q', 3, 1, 0, 5], ['Q', -3, 1, -6, 3], ['Z']];
type Hung = readonly [number, number, number, number]; // x, y, turn, size
function bells(id: string, pivot: readonly [number, number], hung: readonly Hung[], poses: Layer['poses']): Layer {
  const part = (s: Shape) => str(...hung.map(([x, y, rot, k]) => place(s, { x, y, rot, sx: k, sy: k })));
  const shell = part(bell), mouth = part(bellMouth), shine = part(bellShine), caps = part(cap);
  const stalks = str(...hung.map(([x, y]) => line(0, y - 1, x * 0.6, y - 9, x, y - 2)));
  return {
    id, pivot, poses, draw: ink => <>
      <Path d={stalks} stroke={ink.stem} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <Path d={shell} fill={ink.main} /><Path d={mouth} fill={ink.shade} />
      {ink.fine ? <Path d={shine} stroke={ink.light} strokeWidth={3.4} strokeLinecap="round" fill="none" /> : null}
      <Path d={caps} fill={tones.budDeep} />
      {hung.map(([x, y, rot, k], i) => { const a = (rot * Math.PI) / 180; return <Circle key={i} cx={x - Math.sin(a) * 31 * k} cy={y + Math.cos(a) * 31 * k} r={2.6 * k} fill={ink.heart} />; })}
    </>,
  };
}
const bellTip = str(place(petal(12, 9, 0.5, 0.2), { x: 0, y: -92 }), place(petal(10, 8, 0.5, 0.2), { x: -4, y: -86, rot: -48 }), place(petal(10, 8, 0.5, 0.2), { x: 4, y: -84, rot: 48 }));
const bellSpine = 'M-4.2 3C-3.4 -30 -1.6 -62 -1.3 -95L1.3 -95C2.6 -62 4.6 -30 4.2 3Z';
const bellflower: HeadSpec = {
  box: [-46, -106, 92, 134], above: 104, nod: 2,
  layers: [
    { id: 'spine', pivot: [0, 0], poses: [[0, 1, 0.9], [0, 1, 1], [0, 1, 1]], draw: ink => <><Path d={bellSpine} fill={ink.stem} /><Path d={bellTip} fill={ink.deep} /></> },
    bells('up', [0, -74], [[-10, -74, 30, 0.6], [10, -80, -30, 0.54]], [[0, 0.5, 0.5], [0, 0.66, 0.66], [0, 1, 1]]),
    bells('mid', [0, -48], [[-13, -47, 26, 0.84], [13, -57, -27, 0.78]], [[0, 0.36, 0.36], [0, 0.72, 0.72], [0, 1, 1]]),
    bells('low', [0, -20], [[-16, -15, 22, 1], [16, -28, -23, 0.96]], [[0, 0.28, 0.28], [0, 0.98, 0.98], [0, 1.02, 1.02]]),
  ],
};

export const heads: Readonly<Record<FlowerKind, HeadSpec>> = { sunflower, bellflower, poppy, dahlia, tulip };

export function inkOf(kind: FlowerKind, palette: GardenPalette, fine: boolean): Ink {
  const [main, deep, heart] = palette.flower[kind];
  return { main, deep, heart, light: petalLight[kind], shade: petalShade[kind], stem: palette.stem, fine };
}

const mix = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };
/** Pose at any openness; goes a little past full bloom so a spring can overshoot. */
export function poseAt(poses: Layer['poses'], open: number, k: 0 | 1 | 2): number {
  'worklet';
  if (open <= 0.4) return mix(poses[0][k], poses[1][k], Math.max(0, open) / 0.4);
  return mix(poses[1][k], poses[2][k], Math.min(1.25, (open - 0.4) / 0.6));
}

/** One still head as SVG content, drawn round the stem tip. */
export function HeadArt({ kind, open, palette, fine }: { kind: FlowerKind; open: number; palette: GardenPalette; fine: boolean }) {
  const ink = inkOf(kind, palette, fine);
  return <>{heads[kind].layers.map(({ id, pivot, poses, draw }) => {
    const sx = poseAt(poses, open, 1), sy = poseAt(poses, open, 2);
    if (sx < 0.02 || sy < 0.02) return null;
    return <G key={id} transform={`translate(${pivot[0]} ${pivot[1]}) rotate(${poseAt(poses, open, 0)}) scale(${sx} ${sy}) translate(${-pivot[0]} ${-pivot[1]})`}>{draw(ink)}</G>;
  })}</>;
}

const LiveLayer = memo(function LiveLayer({ kind, index, scale, open, clear }: { kind: FlowerKind; index: number; scale: number; open: SharedValue<number>; clear: boolean }) {
  const spec = heads[kind], { pivot, poses, draw } = spec.layers[index]!, [bx, by, bw, bh] = spec.box;
  // The moving view has no size of its own and sits on the pivot, so it turns and grows about that point.
  const turn = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${poseAt(poses, open.value, 0)}deg` },
      { scaleX: Math.max(0.001, poseAt(poses, open.value, 1)) }, { scaleY: Math.max(0.001, poseAt(poses, open.value, 2)) },
    ],
  }), [poses, open]);
  return <Animated.View style={[point(pivot[0] * scale, pivot[1] * scale), turn]}>
    <Svg style={box((bx - pivot[0]) * scale, (by - pivot[1]) * scale)} width={bw * scale} height={bh * scale} viewBox={spec.box.join(' ')}>{draw(inkOf(kind, palettes[clear ? 'clear' : 'standard'], !clear))}</Svg>
  </Animated.View>;
});

/** A head whose openness is a shared value. `size` is 100 units in points. The parent's origin is the stem tip. */
export const HeadLive = memo(function HeadLive({ kind, size, open, clear }: { kind: FlowerKind; size: number; open: SharedValue<number>; clear: boolean }) {
  return <>{heads[kind].layers.map((layer, i) => <LiveLayer key={layer.id} kind={kind} index={i} scale={size / 100} open={open} clear={clear} />)}</>;
});
