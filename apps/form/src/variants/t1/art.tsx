// The plates of Quiet Editorial: arched windows on engraved hills, a flat sun, specimen branches, portrait medallions and
// the figure standing among them. Everything here is decoration unless it says otherwise, so assistive tech skips it.
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { contactPoint, RIG_BOX, RIG_PARTS } from '../../features/shared/figure/rig';
import { useApp } from '../lab/app';
import { WEEK, type Day, type DayId, type MoveId } from '../lab/data';
import { useDevice } from '../lab/device';
import { clipOf, poseAt, stillPose, type FigureMode } from '../lab/figure';
import { art, artStyles as s, paper } from './art.tokens';
import { Figure } from './figure';
import { drawEase, ease, glide, Txt } from './kit';
import { c, move as motion } from './tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const quiet = { pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

/* ---------------- words ---------------- */

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'] as const;
/** Small counts read as words, the way a magazine sets them. */
export const inWords = (n: number): string => WORDS[n] ?? String(n);
export const plural = (n: number, one: string, many = `${one}s`): string => `${inWords(n)} ${n === 1 ? one : many}`;
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/* ---------------- plates ---------------- */

/** One plate for the whole design, cut two ways in a 100 by 100 box: a small arch for a figure, a deckled slip for words. */
const ARCH = 'M2.500 98.500 C1.600 80 2.600 62 2 45 C2.500 17 23 2 50 1.600 C77 1.400 97.600 17 98 45 C97.600 62 98.600 80 97.600 98.600 C66 97.800 34 99 2.500 98.500 Z';
const DECKLE = 'M10 2.400 C30 1.400 48 3 66 2 C76 1.600 84 2.200 90 2.400 C95.500 2.800 97.800 6 97.800 12 C98.600 30 97.200 46 98.200 64 C98.600 74 98 84 97.600 89 C97 95 94 97.600 88.500 97.800 C70 98.800 50 97.200 32 98.200 C24 98.600 16 98 11 97.800 C5.500 97.400 2.600 94.500 2.200 88 C1.400 70 2.800 52 1.800 34 C1.600 24 2 16 2.400 11 C2.800 5.500 5 2.800 10 2.400 Z';
const CUTS = { arch: ARCH, deckle: DECKLE, round: ARCH, egg: ARCH, slab: DECKLE, leafy: DECKLE } as const;
export type Cut = keyof typeof CUTS;
/** The paper itself, with a hairline edge: put it first inside any View and it fills that View. */
export function Paper({ tone = c.sage, cut = 'arch', flip = false, edge = paper.edge }: { tone?: string; cut?: Cut; flip?: boolean; edge?: string }) {
  return (
    <View {...quiet} style={[s.fill, flip && { transform: [{ scaleX: -1 }] }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={CUTS[cut]} fill={tone} stroke={edge} strokeWidth={art.hairline} vectorEffect="non-scaling-stroke" /></Svg>
    </View>
  );
}
export function Plate({ tone, cut = 'arch', flip, style, children }: { tone?: string; cut?: Cut; flip?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return <View style={style}><Paper tone={tone} cut={cut} flip={flip} />{children}</View>;
}

/** The uneven top edge of a full-width tinted band; `under` turns it into the bottom edge. */
export function BandEdge({ tone, height = 22, under = false }: { tone: string; height?: number; under?: boolean }) {
  const { width } = useDevice();
  const d = under ? 'M0 0 H100 V30 C84 96 66 40 46 62 C28 84 12 96 0 52 Z' : 'M0 100 V46 C14 4 30 22 48 40 C68 60 82 -8 100 30 V100 Z';
  return <View {...quiet} style={s.edge}><Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={d} fill={tone} /></Svg></View>;
}

/* ---------------- the figure, fitted ---------------- */

const POINTS = RIG_PARTS.map((part) => (part.path.match(/-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?/g) ?? []).map((pair): readonly [number, number] => {
  const [x, y] = pair.split(/\s+/).map(Number);
  return [x - part.pivot[0], y - part.pivot[1]];
}));
type Box = { left: number; right: number; top: number };
const boxes = new Map<string, Box>();
/** The space a movement really uses inside the rig's square, so a lying figure can be drawn as large as a standing one. */
function boxOf(move: MoveId, moving: boolean): Box {
  const key = `${move}${moving}`;
  const known = boxes.get(key);
  if (known) return known;
  const clip = clipOf(move);
  const poses = moving ? Array.from({ length: 12 }, (_, i) => poseAt(clip, i / 12)) : [stillPose(clip)];
  const box: Box = { left: RIG_BOX.width, right: 0, top: RIG_BOX.height };
  for (const pose of poses) {
    POINTS.forEach((points, part) => points.forEach((point) => {
      const [x, y] = contactPoint(pose, part, point);
      box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.top = Math.min(box.top, y);
    }));
  }
  boxes.set(key, box);
  return box;
}
/** The figure sized to its own pose and standing on the bottom edge of a `width` by `height` space. */
export function Posed({ move, width, height, mode = 'still', weight = false }: { move: MoveId; width: number; height: number; mode?: FigureMode; weight?: boolean }) {
  const box = useMemo(() => boxOf(move, mode === 'loop'), [move, mode]);
  const pad = weight ? 9 : 2;
  const across = box.right - box.left + pad * 2;
  const scale = Math.min(width / across, height / (RIG_BOX.ground - box.top + pad));
  const at: ViewStyle = { left: (width - across * scale) / 2 - (box.left - pad) * scale, top: height - RIG_BOX.ground * scale };
  return <View style={{ width, height }}><View style={[s.free, at]}><Figure move={move} size={RIG_BOX.width * scale} mode={mode} weight={weight} /></View></View>;
}

/* ---------------- sun, cloud, window ---------------- */

const SUN = 'M50 2 C62 0 74 6 82 15 C93 24 99 38 98 51 C99 65 92 79 82 87 C73 96 61 99 49 98 C36 99 24 93 15 84 C6 75 1 63 2 50 C1 37 7 25 16 16 C25 7 37 1 50 2 Z';
/** A flat disc of ochre, cut by hand. One to a screen. */
export function Sun({ size, tone = c.sun }: { size: number; tone?: string; glow?: boolean }) {
  return <Svg {...quiet} width={size} height={size} viewBox="0 0 100 100"><Path d={SUN} fill={tone} /></Svg>;
}
/** Weather the way an engraver draws it: a few fine lines of high cloud. */
export function Cloud({ width, tone = c.page }: { width: number; tone?: string }) {
  return (
    <Svg {...quiet} width={width} height={width * 0.3} viewBox="0 0 100 30">
      <Path d="M20 5 C36 3.600 52 6 70 4.600 M4 14 C28 12.400 60 15.400 96 13 M30 23 C44 22 58 24 78 22.600" stroke={tone} strokeWidth={2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** A crest is a height for each point across the page, so figures can stand exactly on the hill that is drawn. */
export type Crest = (t: number) => number;
/** Contour lines under a crest: each starts and stops in its own place and flattens as it goes down, as if cut with a burin. */
const CONTOURS = [[0.02, 0.3, 0.36, 0.7], [0.1, 0.52, 0.6, 0.94], [0.24, 0.44, 0.5, 0.86], [0.04, 0.22, 0.56, 0.78], [0.3, 0.62, 0.68, 0.98]] as const;
const contours = (crest: Crest, width: number, lines: number, gap: number): string => {
  const mean = Array.from({ length: 9 }, (_, i) => crest(i / 8)).reduce((sum, y) => sum + y, 0) / 9;
  const run = (a: number, b: number, k: number) => Array.from({ length: 13 }, (_, i) => {
    const t = a + (b - a) * (i / 12);
    const y = crest(t) + (mean - crest(t)) * 0.1 * k + (k + 1) * gap + k * k * 0.5;
    return `${i ? 'L' : 'M'}${(t * width).toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  return CONTOURS.slice(0, lines).map(([a, b, d, e], k) => `${run(a, b, k)} ${run(d, e, k)}`).join(' ');
};
const under = (crest: Crest, width: number, height: number): string => `${Array.from({ length: 25 }, (_, i) => `${i ? 'L' : 'M'}${((i / 24) * width).toFixed(1)} ${crest(i / 24).toFixed(1)}`).join(' ')} L${width} ${height} L0 ${height} Z`;

const archPath = (w: number, h: number, i: number, dx = 0, dy = 0): string => {
  const r = w * 0.52;
  const p = (x: number, y: number) => `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
  return `M${p(i + 1, h)} C${p(i + 2.4, h * 0.76)} ${p(i - 0.6, h * 0.6)} ${p(i + 0.6, r)} C${p(i - 0.4, r * 0.43)} ${p(w * 0.23, i + 1)} ${p(w * 0.5, i)} `
    + `C${p(w * 0.78, i - 0.8)} ${p(w - i + 0.6, r * 0.4)} ${p(w - i - 0.6, r + 3)} C${p(w - i + 0.8, h * 0.62)} ${p(w - i - 2, h * 0.8)} ${p(w - i, h)} Z`;
};
export type WindowProps = {
  width: number; height: number;
  /** The colour of the page around the window. */
  page?: string; sky?: string;
  /** Where the sun stands on its way across, from 0 (rising, left) to 1 (setting, right). Null leaves it out. */
  sun?: number | null;
  hills?: boolean;
  /** A few lines of high cloud that drift. */
  cloud?: boolean;
  /** Things inside the window, behind its cut edge. */
  inside?: ReactNode;
  /** Things in front of the window, free to step out over its edge. */
  children?: ReactNode; style?: StyleProp<ViewStyle>;
};
/** An arch cut into the page with weather behind it. The sun travels to `sun` along its arc whenever that changes. */
export function ArchWindow({ width, height, page = c.paper, sky = c.sky, sun = 0.35, hills = true, cloud = false, inside, children, style }: WindowProps) {
  const { reduceMotion } = useApp();
  const far: Crest = (t) => height * (0.68 - 0.07 * Math.sin(t * 5.4 + 0.3));
  const near: Crest = (t) => height * (0.83 - 0.045 * Math.sin(t * 4.6 + 0.2) - 0.03 * t);
  const size = width * art.sunShare;
  const goal = sun ?? 0;
  const at = useSharedValue(reduceMotion ? goal : goal - 0.34);
  useEffect(() => { at.value = reduceMotion ? goal : withTiming(goal, glide(motion.grow, drawEase)); return () => cancelAnimation(at); }, [goal, reduceMotion, at]);
  const travel = useAnimatedStyle(() => {
    const t = at.value;
    return { transform: [{ translateX: width * (0.06 + t * 0.88) - size / 2 }, { translateY: height * (0.1 + 1.9 * (t - 0.5) * (t - 0.5)) }, { rotate: `${t * 60}deg` }] };
  });
  return (
    <View style={[{ width, height }, style]}>
      <View {...quiet} style={[s.fill, s.sky, { backgroundColor: sky, borderTopLeftRadius: width / 2, borderTopRightRadius: width / 2 }]}>
        {sun === null ? null : <Reanimated.View style={[s.free, travel]}><Sun size={size} /></Reanimated.View>}
        {cloud ? <Drift style={{ left: width * 0.46, top: height * 0.4 }}><Cloud width={width * 0.4} /></Drift> : null}
        {hills ? (
          <Svg width={width} height={height}>
            <Path d={under(far, width, height)} fill={paper.hillFar} />
            <Path d={contours(far, width, 3, art.contour)} stroke={paper.cutFar} strokeWidth={art.hairline} strokeLinecap="round" fill="none" />
            <Path d={under(near, width, height)} fill={paper.hillBack} />
            <Path d={contours(near, width, 4, art.contour)} stroke={paper.cutNear} strokeWidth={art.hairline} strokeLinecap="round" fill="none" />
          </Svg>
        ) : null}
        {inside}
      </View>
      <View {...quiet} style={s.fill}>
        <Svg width={width} height={height}>
          <Path d={`${archPath(width, height, art.cut)} ${archPath(width, height, art.cut, 4, 5)}`} fill={paper.shade} fillRule="evenodd" />
          <Path d={`M-1 -1 H${width + 1} V${height + 1} H-1 Z ${archPath(width, height + 2, art.cut)}`} fill={page} fillRule="evenodd" />
        </Svg>
      </View>
      {children}
    </View>
  );
}
/** Idle life: something in the sky that wanders a few points and back, very slowly. Still under Reduce Motion. */
export function Drift({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) p.value = withRepeat(withTiming(1, { duration: motion.sway * 1.6, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true);
    return () => cancelAnimation(p);
  }, [reduceMotion, p]);
  const drift = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * art.cloudDrift }] }));
  return <Reanimated.View style={[s.free, style, drift]}>{children}</Reanimated.View>;
}

/* ---------------- hills ---------------- */

/** `over` runs the paper past both page edges, so it can slide into place without showing where it was cut. `lines` are its contours. */
export function Hill({ width, height, crest, tone, foot, over = 0, lines = 0 }: { width: number; height: number; crest: Crest; tone: string; foot?: Crest; over?: number; lines?: number }) {
  const steps = 40;
  const across = width + over * 2;
  const along = (f: Crest, back = false) => Array.from({ length: steps + 1 }, (_, i) => { const x = ((back ? steps - i : i) / steps) * across; return `L${x.toFixed(1)} ${f((x - over) / width).toFixed(1)}`; }).join(' ');
  return (
    <Svg {...quiet} width={across} height={height} style={[s.free, { left: -over }]}>
      <Path d={`${along(crest).replace('L', 'M')} ${along(foot ?? (() => height), true)} Z`} fill={tone} />
      {lines ? <Path d={contours((t) => crest((t * across - over) / width), across, lines, art.contourWide)} stroke={paper.cutNear} strokeWidth={art.hairline} strokeLinecap="round" fill="none" /> : null}
    </Svg>
  );
}

/* ---------------- leaves ---------------- */

/** A pressed leaf, 36 units long from the end of its stalk to its tip, with the veins an engraver would leave as paper. */
const LEAF = 'M0 0 C-1.500 -3 -7.500 -8 -8 -17 C-8.300 -25 -3.500 -31.500 0.500 -36 C4 -31 8.400 -25 8 -16.500 C7.600 -8 1.500 -3 0 0 Z';
const MIDRIB = 'M0 -1.500 C0.400 -12 0.500 -22 0.300 -31';
const VEINS = 'M0.200 -8 L-4.600 -13 M0.200 -8 L4.600 -13 M0.300 -14 L-5.600 -19.500 M0.300 -14 L5.600 -19.500 M0.300 -20 L-4.900 -25 M0.300 -20 L4.900 -25 M0.300 -25.500 L-2.900 -28.800 M0.300 -25.500 L3 -28.800';
/** One leaf, drawn from its stem end at the middle of its own box, so it always turns and grows from the stem. `line` draws only its outline: a leaf still to come. */
export function Leaf({ size = 22, turn = 0, tone = c.leaf, vein = c.sage, line = false, style }: { size?: number; turn?: number; tone?: string; vein?: string; line?: boolean; style?: StyleProp<ViewStyle> }) {
  // Lines keep their weight on the page however small the leaf is drawn.
  const unit = 36 / size;
  return (
    <View {...quiet} style={[{ width: size * 2, height: size * 2, transform: [{ rotate: `${turn}deg` }] }, style]}>
      <Svg width={size * 2} height={size * 2} viewBox="-36 -36 72 72">
        <Path d={LEAF} fill={line ? 'none' : tone} stroke={tone} strokeWidth={line ? unit * art.hairline : 0} strokeLinejoin="round" />
        <Path d={MIDRIB} stroke={line ? tone : vein} strokeWidth={unit * (line ? 0.8 : art.hairline)} strokeLinecap="round" fill="none" />
        {line || size < art.veined ? null : <Path d={VEINS} stroke={vein} strokeWidth={unit * 0.7} fill="none" />}
      </Svg>
    </View>
  );
}
/** An outlined leaf that fills with ink from its stalk to its tip once `inked`. */
export function InkLeaf({ inked, order = 0, delay = 0, size = 24, turn = 0, tone = c.green, vein = c.wash, style }: { inked: boolean; order?: number; delay?: number; size?: number; turn?: number; tone?: string; vein?: string; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion && inked ? 1 : 0);
  useEffect(() => { p.value = !inked ? 0 : reduceMotion ? 1 : withDelay(delay + order * motion.stagger, withTiming(1, glide(motion.ink, drawEase))); }, [inked, reduceMotion, order, delay, p]);
  const ink = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value ? 0.4 + p.value * 0.6 : 0 }, { scaleY: p.value }] }));
  return (
    <View {...quiet} style={[{ width: size * 2, height: size * 2, transform: [{ rotate: `${turn}deg` }] }, style]}>
      <Leaf size={size} tone={tone} line style={s.free} />
      <Reanimated.View style={[s.free, ink]}><Leaf size={size} tone={tone} vein={vein} /></Reanimated.View>
    </View>
  );
}
/** A leaf that unfurls from its stem once `shown`. Give each its own `order`. */
export function Unfurl({ shown, order = 0, turn = 0, delay = 0, ...leaf }: { shown: boolean; order?: number; delay?: number; size?: number; turn?: number; tone?: string; vein?: string; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = !shown ? 0 : reduceMotion ? 1 : withDelay(delay + order * motion.stagger, withTiming(1, glide(motion.rise))); }, [shown, reduceMotion, order, delay, p]);
  const open = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn * p.value}deg` }, { scaleX: 0.15 + p.value * 0.85 }, { scaleY: p.value }] }));
  const { style, ...rest } = leaf;
  return <Reanimated.View style={[style, open]}><Leaf {...rest} /></Reanimated.View>;
}
/** A closed bud: something still to come. */
export function Bud({ size = 12, tone = paper.bud }: { size?: number; tone?: string }) {
  return <Svg {...quiet} width={size} height={size} viewBox="0 0 12 12"><Path d="M6 11.500 C1.800 9.500 1.500 5 6 0.500 C10.500 5 10.200 9.500 6 11.500 Z" fill="none" stroke={tone} strokeWidth={1.7} strokeLinejoin="round" /></Svg>;
}

const trace = (points: readonly (readonly [number, number])[]): string => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
/** An ink line that draws itself along `points` once `shown`. */
export function InkLine({ points, shown, width, height, tone = paper.stem, weight = 2.4, delay = 0 }: { points: readonly (readonly [number, number])[]; shown: boolean; width: number; height: number; tone?: string; weight?: number; delay?: number }) {
  const { reduceMotion } = useApp();
  const length = points.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0), 0) + 2;
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = !shown ? 0 : reduceMotion ? 1 : withDelay(delay, withTiming(1, glide(motion.grow, drawEase))); }, [shown, reduceMotion, delay, p]);
  const draw = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value) }));
  return (
    <Svg {...quiet} width={width} height={height} style={s.free}>
      <AnimatedPath d={trace(points)} animatedProps={draw} strokeDasharray={[length, length]} stroke={tone} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/* ---------------- specimens ---------------- */

type Stem = (t: number) => readonly [number, number];
type TwigProps = { stem: Stem; width: number; height: number; count: number; inked: number; shown: boolean; size: number; spread?: number; taper?: number; berries?: boolean; vein?: string; delay?: number; style?: StyleProp<ViewStyle> };
/**
 * A real branch: leaves take turns on either side of the stem, in two greens, and one closes the tip. The first `inked`
 * leaves fill with ink once the stem has drawn itself; the rest stay fine outlines.
 */
export function Twig({ stem, width, height, count, inked, shown, size, spread = 50, taper = 0.02, berries = false, vein, delay = 260, style }: TwigProps) {
  const points = Array.from({ length: 33 }, (_, i) => stem(i / 32));
  const leaves = Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 1 : (i + 0.8) / (count - 0.2);
    const [x, y] = stem(t); const [x0, y0] = stem(t - 0.01);
    const along = (Math.atan2(y - y0, x - x0) * 180) / Math.PI + 90;
    const side = i % 2 ? 1 : -1;
    return { x, y, long: size * (1 - taper * i), turn: along + (i === count - 1 ? 0 : side * spread), tone: i % 2 ? c.leaf : c.green, side };
  });
  return (
    <View {...quiet} style={[{ width, height }, style]}>
      <Svg width={width} height={height} style={s.free}><Path d={trace(points)} stroke={c.green} strokeWidth={1} strokeLinecap="round" fill="none" /></Svg>
      <InkLine points={points} shown={shown} width={width} height={height} tone={c.green} weight={2} />
      {leaves.map(({ x, y, long, turn, tone, side }, i) => (
        <Fragment key={i}>
          <InkLeaf inked={shown && i < inked} order={i} delay={delay} size={long} turn={turn} tone={tone} vein={vein} style={[s.free, { left: x - long, top: y - long }]} />
          {berries && i > 0 && i < count - 2 && i % 2 ? <Svg width={art.berry * 3} height={art.berry * 3} style={[s.free, { left: x - side * art.berry * 1.6 - art.berry * 1.5, top: y - art.berry * 2.4 }]}><Circle cx={art.berry * 1.5} cy={art.berry * 1.5} r={art.berry} fill={c.clay} /></Svg> : null}
        </Fragment>
      ))}
    </View>
  );
}
/** Idle life for something growing: it leans a degree or so from its root and back, very slowly. Still under Reduce Motion. */
export function Sway({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) p.value = withRepeat(withTiming(1, { duration: motion.sway, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true);
    return () => cancelAnimation(p);
  }, [reduceMotion, p]);
  const lean = useAnimatedStyle(() => ({ transform: [{ rotate: `${p.value * art.lean}deg` }] }));
  return <Reanimated.View style={[style, s.rooted, lean]}>{children}</Reanimated.View>;
}

/* ---------------- portraits ---------------- */

/** One profile, engraved in a single ink; hair, age and collar tell people apart. The box is 100 by 120. */
const PROFILE = 'M57 22 C65 24 69.500 31 69 39 C68.800 42 68.300 43.500 69 45.500 C70.500 50 74 54.500 75.500 57.500 C76.300 59.500 74 60.700 71.500 61 C71.300 62.600 72.300 64 72.200 65.200 C72.100 66.300 70.900 66.700 70.900 67.400 C70.900 68.100 71.700 68.700 71.400 70 C71.100 71.500 69.700 72.200 69.700 74 C69.700 76.500 70.200 79.500 67.800 81.500 C65 84 59.500 82.500 55.500 81.500 C54 85 54 90 55.500 95 L30 96 C32.500 88 32 80 29.500 72 C24 62 23 48 27.500 37 C32 26 44 19 57 22 Z';
const BUST = 'M31 92 C28 97 24 100 20 101.400 A46 56 0 0 0 80 101.400 C71 99.500 62 97.500 56 92 C50 99 38 99 31 92 Z';
const EAR = 'M41 50 C45 48 48 51 46.500 55.500 C45.500 59 43 61 41 59 C40 56 40 53 41 50 Z';
const FEATURES = 'M61 48.500 C63 46.800 65.500 46.800 67 48 M59.500 43 C62 40.800 65.500 40.500 68 42 M69 59.500 C69.800 58.300 70.800 58.300 71.500 59';
const MOUTH = 'M71 67.500 C69 68.300 67 68.300 65.500 67.300';
const SHADE = 'M33.500 85.500 L48 79.500 M33.500 89.500 L53 81.500 M36 93 L53.500 85.500 M43.500 94.500 L54 89.500';
const CHEEK = 'M39 67 L47 77.500 M43.500 67 L51 77';
type Sitter = { hair: string; strands: string; grey?: boolean; covered?: boolean; beard?: string; whiskers?: string; collar: string; shirt?: string; extra?: string };
const SITTERS: Record<string, Sitter> = {
  you: {
    hair: 'M69 36 C68 27 62 20 52 19 C40 17.500 29 23 25 34 C21.500 44 23 56 27.500 64 C31 67.500 36 67 38.500 62 C37 57 38 51 43 48.500 C44.500 42 52 40 57 36 C61 33.500 66 34 69 36 Z M31 32 C22 32.500 17 25.500 19.500 19 C22 12.500 31.500 11.500 35.500 17 C38.500 21.500 37 28.500 31 32 Z',
    strands: 'M60 26 C50 25 38 30 31 42 M64 31 C54 30 43 35 36 45 M52 22 C44 21.500 36 25 31 31 M22.500 20.500 C25.500 16.500 30.500 16.500 33 20.500 M22 26 C25 22.500 29.500 22.500 32 25.500 M31 58 C30 54 30 50 31 46',
    collar: 'M31 95 C40 103 50 102 57 95',
  },
  g1: {
    hair: 'M68 34 C72 26 66 17 58 16 C55 9.500 45 8 40 12 C32 9.500 24 14 23.500 21 C16.500 24 14 33 18 39 C14 45 16 54 21.500 57 C22 64 28 69 34 67.500 C38 66 39 62 38.500 60 C37 56 39 51 43 49 C43 45 46 42.500 49 42.500 C50 38.500 55 36.500 58 37 C61 34 65 33 68 34 Z',
    strands: 'M57 21 C53 18 49 20 49 24 M43 17 C38 16 35 20 37 24 M29 21 C25 23 25 28 28 30 M23 36 C20 39 21 44 25 45 M50 30 C46 28 42 31 43 35 M37 32 C33 31 30 35 32 39 M34 46 C30 46 28 50 30 53 M27 58 C28 62 32 63 34 61 M61 28 C58 27 56 29 56 32',
    collar: 'M30 95 C38 106 50 106 57 95 M46 103 L49 115.500', extra: 'M40.400 64 A2.600 2.600 0 1 0 45.600 64 A2.600 2.600 0 1 0 40.400 64',
  },
  g2: {
    hair: 'M55 21 C44 17 32 22 27 32 C23 42 24 54 28 63 C31 66 35 64 37 60 C36 55 38 50 42 48.500 C42 42 40 38 42 33 C45 27 50 24 55 21 Z', grey: true,
    strands: 'M46 22 C38 26 32 34 30 44 M41 28 C36 34 34 41 34 49 M38 38 C36 44 35 50 32 58',
    beard: 'M44 60 C46 66 52 68 58 65.500 C62 63.500 66 62 71 62.500 C72 64 72.500 65 71.500 66 C68 66 64 67.500 62.500 69.500 C66 71.500 70 70.500 71.500 71 C72.500 78 71 88 63 91 C54 93 45 84 43 74 C42 69 42.500 64 44 60 Z',
    whiskers: 'M48 68 C49 75 52 82 57 87 M53 69.500 C54 76 57 82 62 87 M58 70 C59 76 62 81 66 84 M64 74 C65 77 67 79 69 80',
    collar: 'M55 107 L57 115', shirt: 'M31 92 L28 101 L48 108 L58 104 L57 93 C50 100 38 100 31 92 Z',
    extra: 'M59 49.500 A5.500 5 0 1 0 70 49.500 A5.500 5 0 1 0 59 49.500 M59 48.500 L43 50.500',
  },
  g3: {
    hair: 'M69 37 C70 27 62 18 51 17.500 C36 17 24 26 22 41 C20 55 22 68 27 77 C33 80 42 80 47 76 C44 70 43 62 45 55 C46 47 52 41 60 38.500 C63 37.500 67 37 69 37 Z', grey: true, covered: true,
    strands: 'M61 24 C46 21 32 30 28 46 C26 56 28 67 31 76 M65 29 C50 27 38 35 34 49 C32 59 34 68 37 77 M66 34 C54 33 44 39 40 52 C38 62 40 70 43 76 M50 20 C38 21 28 29 25 42',
    collar: 'M27 101 C38 110 54 109 63 100.500',
  },
};
/** A medallion: head and shoulders in ink green on tinted paper. `size` is its width. */
export function Portrait({ id, size }: { id: string; size: number }) {
  const { hair, strands, grey, covered, beard, whiskers, collar, shirt, extra } = SITTERS[id] ?? SITTERS.you;
  const ink = { stroke: c.greenDeep, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg {...quiet} width={size} height={size * 1.2} viewBox="0 0 100 120">
      <Ellipse cx={50} cy={60} rx={49} ry={59} fill={paper.medal} stroke={c.greenDeep} strokeWidth={1} />
      <Path d={BUST} fill={c.greenDeep} />
      <Path d={PROFILE} fill={paper.face} {...ink} strokeWidth={1.7} />
      <Path d={beard ? SHADE : `${SHADE} ${CHEEK}`} {...ink} strokeWidth={1.2} fill="none" />
      <Path d={beard ? FEATURES : `${FEATURES} ${MOUTH}`} {...ink} strokeWidth={1.6} fill="none" />
      {covered ? null : <Path d={EAR} fill={paper.face} {...ink} strokeWidth={1.4} />}
      <Path d={hair} fill={grey ? paper.medal : c.greenDeep} {...ink} strokeWidth={grey ? 1.6 : 0} />
      <Path d={strands} {...ink} stroke={grey ? c.greenDeep : paper.medal} strokeWidth={1.4} fill="none" />
      {beard ? <Path d={beard} fill={paper.medal} {...ink} strokeWidth={1.5} /> : null}
      {whiskers ? <Path d={whiskers} {...ink} strokeWidth={1.4} fill="none" /> : null}
      {shirt ? <Path d={shirt} fill={paper.medal} {...ink} strokeWidth={1.4} /> : null}
      <Path d={collar} {...ink} stroke={paper.medal} strokeWidth={1.5} fill="none" />
      {extra ? <Path d={extra} {...ink} strokeWidth={1.5} fill="none" /> : null}
      <Ellipse cx={50} cy={60} rx={46} ry={56} fill="none" stroke={c.greenDeep} strokeWidth={0.8} />
    </Svg>
  );
}

/** A pen line drawn once round a medallion of the same `size`: this person has been noticed. */
export function InkRing({ size, shown }: { size: number; shown: boolean }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(shown ? 1 : 0);
  useEffect(() => { p.value = !shown ? 0 : reduceMotion ? 1 : withTiming(1, glide(motion.ink, drawEase)); }, [shown, reduceMotion, p]);
  const { length, room } = art.ring;
  const draw = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value), strokeOpacity: p.value ? 1 : 0 }));
  return (
    <Svg {...quiet} width={size * room} height={size * 1.2 * room} viewBox="-8 -9.600 116 139.200" style={[s.free, { left: (size - size * room) / 2, top: (size - size * room) * 0.6 }]}>
      <AnimatedPath animatedProps={draw} strokeDasharray={[length, length]} d="M34 2 C66 -12 104 18 105 60 C106 100 80 126 49 125 C18 124 -6 98 -5 58 C-4 28 14 5 44 -4" stroke={c.clay} strokeWidth={3.2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/* ---------------- unfolding ---------------- */

/** Opens and closes in place like a folded page. Its content keeps its natural height, and the space follows it. */
export function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
  const { reduceMotion } = useApp();
  const [mounted, setMounted] = useState(open);
  // Open on arrival: take the space straight away instead of unfolding.
  const [wasOpen] = useState(open);
  const [tall, setTall] = useState(0);
  const height = useSharedValue(0);
  const p = useSharedValue(open ? 1 : 0);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (!mounted) return;
    if (open) {
      if (!tall) return;
      const settled = p.value === 1 && height.value === 0 && wasOpen;
      if (reduceMotion || settled) { height.value = tall; p.value = 1; } else { height.value = withTiming(tall, glide(art.unfold, ease)); p.value = withTiming(1, glide(art.unfold, ease)); }
      return;
    }
    const gone = (finished?: boolean) => { 'worklet'; if (finished) runOnJS(setMounted)(false); };
    if (reduceMotion) { height.value = 0; p.value = 0; setMounted(false); return; }
    p.value = withTiming(0, glide(art.unfold * 0.7, ease));
    height.value = withTiming(0, glide(art.unfold * 0.7, ease), gone);
  }, [open, tall, mounted, reduceMotion, wasOpen, height, p]);
  useEffect(() => { if (!mounted) setTall(0); }, [mounted]);
  const space = useAnimatedStyle(() => ({ height: height.value }));
  const page = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { translateY: (1 - p.value) * -26 }, { rotateX: `${(1 - p.value) * -14}deg` }] }));
  if (!mounted) return null;
  const measure = (event: LayoutChangeEvent) => { const next = Math.round(event.nativeEvent.layout.height); if (next > 0) setTall(next); };
  return (
    <Reanimated.View style={[s.unfold, space]}>
      <Reanimated.View onLayout={measure} style={[s.unfoldInner, page]}>{children}</Reanimated.View>
    </Reanimated.View>
  );
}

/* ---------------- the week ---------------- */

/** Seven days across the page. The picked day stands in its own small window; today is the one on butter paper. */
export function Week({ picked, onPick, doneToday = false, page }: { picked: DayId; onPick: (day: DayId) => void; doneToday?: boolean; page?: string }) {
  const { reduceMotion } = useApp();
  const { width, large } = useDevice();
  const cell = large ? art.week.wide : (width - art.week.pad * 2) / 7;
  const index = WEEK.findIndex((day) => day.id === picked);
  const x = useSharedValue(index * cell);
  useEffect(() => { x.value = reduceMotion ? index * cell : withTiming(index * cell, glide(520)); }, [index, cell, reduceMotion, x]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const height = large ? art.week.height * 1.42 : art.week.height;
  return (
    <ScrollView horizontal scrollEnabled={large} showsHorizontalScrollIndicator={false} contentOffset={{ x: large ? Math.max(0, (index - 1) * cell) : 0, y: 0 }} contentContainerStyle={{ paddingHorizontal: art.week.pad }}>
      <View style={s.week}>
        <Reanimated.View {...quiet} style={[s.picked, slide]}>
          <Svg width={cell} height={height} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={ARCH} fill={page ?? c.sage} stroke={paper.edge} strokeWidth={art.hairline} vectorEffect="non-scaling-stroke" /></Svg>
        </Reanimated.View>
        {WEEK.map((day) => <DayCell key={day.id} day={day} width={cell} on={day.id === picked} done={day.kind === 'done' || (day.kind === 'today' && doneToday)} onPress={() => onPick(day.id)} />)}
      </View>
    </ScrollView>
  );
}
function DayCell({ day, width, on, done, onPress }: { day: Day; width: number; on: boolean; done: boolean; onPress: () => void }) {
  const { large } = useDevice();
  const today = day.kind === 'today';
  const grow = large ? art.week.grow : 1;
  const line = done ? 'Done' : today ? 'Today' : day.workout ? day.workout.title : 'Rest day';
  return (
    <Pressable testID={`t1-day-${day.id}`} accessibilityRole="button" aria-selected={on} accessibilityLabel={`${day.long}, October ${day.date}. ${line}`} onPress={onPress} style={[s.day, { width }]}>
      <Txt kind={on ? 'smallStrong' : 'small'} tone={on ? c.ink : c.soft} numberOfLines={1}>{day.short}</Txt>
      <View style={[s.dayNumber, large && s.dayNumberLarge]}>
        {today ? <View style={[s.free, { width: art.week.today.width * grow, height: art.week.today.height * grow }]}><Paper tone={c.butter} /></View> : null}
        <Txt kind="heading" tone={on || today || done ? c.ink : c.soft}>{day.date}</Txt>
      </View>
      <View {...quiet} style={s.dayMark}>
        {done ? <Svg width={22} height={14} viewBox="0 0 34 18"><Path d="M17 17C15 9 9 5 3 5c1 7 7 11 14 12Z" fill={c.leaf} /><Path d="M17 17c1-9 7-14 14-15 0 9-6 14-14 15Z" fill={c.leaf} /></Svg> : day.workout ? <Bud size={13} tone={c.leaf} /> : null}
      </View>
    </Pressable>
  );
}
