// The cut-paper scenery of Quiet Editorial: windows, sun, hills, leaves, plates and the figure standing among them.
// Everything here is decoration unless it says otherwise, so it is hidden from assistive tech.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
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

/** Hand-cut outlines in a 100 by 100 box, stretched to fit whatever sits on them. */
const CUTS = {
  round: 'M50 1.500 C77 0 98 20 98.500 49 C99.500 78 79 98 51 98.500 C22 99.500 2 79 1.500 51 C0.500 23 22 2.500 50 1.500 Z',
  egg: 'M46 2 C74 -1 97 24 98 53 C99 81 77 99 49 98 C20 97.500 1 76 2 50 C3 26 20 5 46 2 Z',
  slab: 'M12 5 C36 1 66 3.500 87 2 C97 3 99 14 98 30 C100 52 97 72 98.500 86 C97 97 88 98.500 74 97 C50 99.500 28 97 12 98.500 C3 97 1 88 2 74 C0 50 2.500 30 1.500 16 C2 9 5 6 12 5 Z',
  leafy: 'M16 9 C34 -2 72 0 88 14 C100 30 100 68 97 85 C90 100 46 101 20 96 C3 90 -1 66 2 42 C3 26 6 15 16 9 Z',
} as const;
export type Cut = keyof typeof CUTS;
/** The paper itself: put it first inside any View and it fills that View. */
export function Paper({ tone = c.sage, cut = 'slab', flip = false }: { tone?: string; cut?: Cut; flip?: boolean }) {
  return (
    <View {...quiet} style={[s.fill, flip && { transform: [{ scaleX: -1 }] }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={CUTS[cut]} fill={tone} /></Svg>
    </View>
  );
}
export function Plate({ tone, cut = 'round', flip, style, children }: { tone?: string; cut?: Cut; flip?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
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
export function Sun({ size, tone = c.sun, glow = true }: { size: number; tone?: string; glow?: boolean }) {
  return (
    <Svg {...quiet} width={size} height={size} viewBox="0 0 100 100">
      {glow ? <Path d={SUN} fill={paper.glow} opacity={0.55} /> : null}
      <Path d={SUN} fill={tone} transform={glow ? 'translate(11 11) scale(0.78)' : undefined} />
    </Svg>
  );
}
export function Cloud({ width, tone = c.page }: { width: number; tone?: string }) {
  return <Svg {...quiet} width={width} height={width * 0.42} viewBox="0 0 100 42"><Path d="M6 40 C-2 36 2 24 13 25 C13 12 30 8 37 16 C44 1 68 2 71 18 C82 12 95 20 92 30 C100 33 98 41 90 40 C62 42 34 41 6 40 Z" fill={tone} /></Svg>;
}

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
  hills?: boolean; cloud?: boolean;
  /** Things inside the window, behind its cut edge. */
  inside?: ReactNode;
  /** Things in front of the window, free to step out over its edge. */
  children?: ReactNode; style?: StyleProp<ViewStyle>;
};
/** An arch cut into the page with weather behind it. The sun travels to `sun` along its arc whenever that changes. */
export function ArchWindow({ width, height, page = c.paper, sky = c.sky, sun = 0.35, hills = true, cloud = false, inside, children, style }: WindowProps) {
  const { reduceMotion } = useApp();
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
        {cloud ? <Drift style={{ left: width * 0.5, top: height * 0.34 }}><Cloud width={width * 0.36} /></Drift> : null}
        {hills ? (
          <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
            <Path d="M0 74 C16 58 34 58 50 70 C66 80 84 66 100 60 V100 H0 Z" fill={paper.hillFar} />
            <Path d="M0 86 C22 74 44 78 62 86 C78 92 90 84 100 80 V100 H0 Z" fill={paper.hillBack} />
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
/** Idle life: a cloud that wanders a few points and back, very slowly. Still under Reduce Motion. */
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

/** A crest is a height for each point across the page, so figures can stand exactly on the hill that is drawn. */
export type Crest = (t: number) => number;
/** `over` runs the paper past both page edges, so it can slide into place without showing where it was cut. */
export function Hill({ width, height, crest, tone, foot, over = 0 }: { width: number; height: number; crest: Crest; tone: string; foot?: Crest; over?: number }) {
  const steps = 40;
  const across = width + over * 2;
  const along = (f: Crest, back = false) => Array.from({ length: steps + 1 }, (_, i) => { const x = ((back ? steps - i : i) / steps) * across; return `L${x.toFixed(1)} ${f((x - over) / width).toFixed(1)}`; }).join(' ');
  return <Svg {...quiet} width={across} height={height} style={[s.free, { left: -over }]}><Path d={`${along(crest).replace('L', 'M')} ${along(foot ?? (() => height), true)} Z`} fill={tone} /></Svg>;
}

/* ---------------- leaves ---------------- */

const LEAF = 'M0 0 C-9.500 -6 -11 -20 0.500 -30 C10 -21 9.500 -7 0 0 Z';
/** One leaf, drawn from its stem end at the middle of its own box, so it always turns and grows from the stem. */
export function Leaf({ size = 22, turn = 0, tone = c.leaf, vein = c.sage, style }: { size?: number; turn?: number; tone?: string; vein?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View {...quiet} style={[{ width: size * 2, height: size * 2, transform: [{ rotate: `${turn}deg` }] }, style]}>
      <Svg width={size * 2} height={size * 2} viewBox="-30 -30 60 60"><Path d={LEAF} fill={tone} /><Path d="M0 -2 C0.500 -10 0.700 -16 0.300 -23" stroke={vein} strokeWidth={1.3} strokeLinecap="round" fill="none" /></Svg>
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

/** An ink line that draws itself along `points` once `shown`. */
export function InkLine({ points, shown, width, height, tone = paper.stem, weight = 2.4, delay = 0 }: { points: readonly (readonly [number, number])[]; shown: boolean; width: number; height: number; tone?: string; weight?: number; delay?: number }) {
  const { reduceMotion } = useApp();
  const length = points.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0), 0) + 2;
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = !shown ? 0 : reduceMotion ? 1 : withDelay(delay, withTiming(1, glide(motion.grow, drawEase))); }, [shown, reduceMotion, delay, p]);
  const draw = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value) }));
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <Svg {...quiet} width={width} height={height} style={s.free}>
      <AnimatedPath d={d} animatedProps={draw} strokeDasharray={[length, length]} stroke={tone} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** Petals and leaves tossed up from one spot, once per `beat`. */
export function Toss({ beat, tones = [c.clay, c.sun, c.leaf, paper.petal], reach = 66 }: { beat: number; tones?: readonly string[]; reach?: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(1);
  useEffect(() => { if (!beat || reduceMotion) return undefined; p.value = 0; p.value = withTiming(1, { duration: motion.grow, easing: Easing.linear, reduceMotion: ReduceMotion.Never }); return () => cancelAnimation(p); }, [beat, reduceMotion, p]);
  if (!beat || reduceMotion) return null;
  return <View {...quiet} style={s.free}>{Array.from({ length: 11 }, (_, i) => <Petal key={i} p={p} i={i} tone={tones[i % tones.length]} reach={reach} />)}</View>;
}
function Petal({ p, i, tone, reach }: { p: SharedValue<number>; i: number; tone: string; reach: number }) {
  const angle = -Math.PI * (0.06 + (i / 10) * 0.88);
  const far = reach * (0.7 + ((i * 37) % 10) / 22);
  const fly = useAnimatedStyle(() => {
    const t = p.value;
    const out = 1 - (1 - t) * (1 - t) * (1 - t);
    return { opacity: t < 0.6 ? 1 : (1 - t) / 0.4, transform: [{ translateX: Math.cos(angle) * far * out }, { translateY: Math.sin(angle) * far * out + t * t * 46 }, { rotate: `${i * 41 + t * 200}deg` }] };
  });
  return <Reanimated.View style={[s.free, fly]}><Leaf size={15} tone={tone} vein={tone} /></Reanimated.View>;
}

/* ---------------- small drawings ---------------- */

/** For rest days: a cup of something warm, with steam that wanders. */
export function TeaCup({ width }: { width: number }) {
  return (
    <Svg {...quiet} width={width} height={width * 0.96} viewBox="0 0 120 115">
      <Path d="M42 44 C32 34 50 26 42 12" stroke={paper.steam} strokeWidth={6} strokeLinecap="round" fill="none" />
      <Path d="M62 42 C53 30 72 22 62 6" stroke={paper.steam} strokeWidth={6} strokeLinecap="round" fill="none" />
      <Path d="M6 100 C26 93 90 92 114 99 C104 113 20 115 6 100 Z" fill={paper.saucer} />
      <Path d="M88 62 C108 56 112 84 84 86" stroke={paper.cup} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M18 52 C40 49 68 49 90 52 C91 78 82 99 55 100 C27 100 17 78 18 52 Z" fill={paper.cup} />
      <Path d="M70 51 L90 52 C91 78 82 99 55 100 C74 92 74 68 70 51 Z" fill={paper.cupShade} />
      <Ellipse cx={54} cy={53} rx={32} ry={4.6} fill={paper.tea} />
    </Svg>
  );
}

const FACES = {
  you: { plate: c.sageDeep, shirt: c.clay, skin: paper.skinWarm, hair: paper.hairDark, cut: 'M30 44 C24 20 44 8 60 14 C78 14 80 34 72 44 C70 30 56 32 48 28 C40 30 36 34 34 46 Z M24 24 C12 18 20 4 32 10 C30 16 28 20 24 24 Z' },
  g1: { plate: c.blush, shirt: c.leaf, skin: paper.skinDeep, hair: paper.hairDark, cut: 'M26 58 C12 30 32 6 54 12 C80 8 88 34 76 60 C80 40 70 32 58 30 C44 32 30 36 32 58 C31 61 28 62 26 58 Z' },
  g2: { plate: c.butter, shirt: '#5D7F95', skin: paper.skinFair, hair: paper.hairGrey, cut: 'M32 36 C30 18 48 12 60 18 C70 18 72 28 70 36 C64 28 44 26 32 36 Z M34 56 C36 76 64 78 68 56 C62 62 40 62 34 56 Z' },
  g3: { plate: c.sky, shirt: '#B98A2F', skin: paper.skinWarm, hair: paper.hairRust, cut: 'M28 48 C20 22 40 10 54 14 C74 12 82 30 74 48 C74 34 62 34 54 26 C46 36 32 32 32 48 Z M66 18 C70 4 88 8 82 22 C78 28 70 26 66 18 Z' },
} as const;
export type FaceId = keyof typeof FACES;
/** The colour that stands for a person: their shirt here and their leaves on the shared branch. */
export const faceTone = (id: string): string => FACES[(id in FACES ? id : 'you') as FaceId].shirt;
/** `bare` leaves out the plate, for someone looking over a hedge. */
export function Portrait({ id, size, bare = false }: { id: string; size: number; bare?: boolean }) {
  const face = FACES[(id in FACES ? id : 'you') as FaceId];
  return (
    <Svg {...quiet} width={size} height={size} viewBox="0 0 100 100">
      {bare ? null : <Path d={CUTS.egg} fill={face.plate} />}
      <Path d="M14 90 C20 70 38 68 52 68 C68 68 82 72 87 88 C70 102 30 102 14 90 Z" fill={face.shirt} />
      <Path d="M43 56 L59 56 L60 71 C55 78 47 78 42 71 Z" fill={face.skin} />
      <Path d="M32 42 C31 26 42 20 52 20 C64 20 71 28 70 43 C70 58 62 66 51 66 C40 66 33 57 32 42 Z" fill={face.skin} />
      <Path d={face.cut} fill={face.hair} />
      <Path d="M45 54 C49 58 54 58 58 53" stroke={c.page} strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** The hand that comes up beside a portrait when someone waves back. It keeps to the person's own skin and sleeve. */
export function WavingHand({ id, size }: { id: string; size: number }) {
  const face = FACES[(id in FACES ? id : 'you') as FaceId];
  return (
    <Svg {...quiet} width={size} height={size * 1.6} viewBox="0 0 50 80">
      <Path d="M17 80 C16 66 17 56 19 46 L33 46 C35 57 35 68 34 80 Z" fill={face.shirt} />
      <Path d="M18 50 C9 42 7 34 5 27 C5 22 10 22 12 27 L15 33 L12 12 C12 6 18 6 19 12 L21 26 L22 7 C23 1 29 1 29 7 L29 26 L33 11 C35 6 40 8 39 13 L36 32 C36 40 35 45 33 50 Z" fill={face.skin} />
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

const DAY_ARCH = 'M3 99 C1 74 2 52 4 42 C6 14 26 2 50 2 C76 1 95 16 97 42 C99 58 97 78 98 98 C70 100 30 98 3 99 Z';
/** Seven days across the page. The picked day stands in its own small window; today always has the sun. */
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
          <Svg width={cell} height={height} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={DAY_ARCH} fill={page ?? c.sage} /></Svg>
        </Reanimated.View>
        {WEEK.map((day) => <DayCell key={day.id} day={day} width={cell} on={day.id === picked} done={day.kind === 'done' || (day.kind === 'today' && doneToday)} onPress={() => onPick(day.id)} />)}
      </View>
    </ScrollView>
  );
}
function DayCell({ day, width, on, done, onPress }: { day: Day; width: number; on: boolean; done: boolean; onPress: () => void }) {
  const { large } = useDevice();
  const today = day.kind === 'today';
  const line = done ? 'Done' : today ? 'Today' : day.workout ? day.workout.title : 'Rest day';
  return (
    <Pressable testID={`t1-day-${day.id}`} accessibilityRole="button" aria-selected={on} accessibilityLabel={`${day.long}, October ${day.date}. ${line}`} onPress={onPress} style={[s.day, { width }]}>
      <Txt kind={on ? 'smallStrong' : 'small'} tone={on ? c.ink : c.soft} numberOfLines={1}>{day.short}</Txt>
      <View style={[s.dayNumber, large && s.dayNumberLarge]}>
        {today ? <View style={s.free}><Sun size={art.week.sun * (large ? 1.35 : 1)} glow={false} /></View> : null}
        <Txt kind="heading" tone={on || today || done ? c.ink : c.soft}>{day.date}</Txt>
      </View>
      <View {...quiet} style={s.dayMark}>
        {done ? <Svg width={22} height={14} viewBox="0 0 34 18"><Path d="M17 17C15 9 9 5 3 5c1 7 7 11 14 12Z" fill={c.leaf} /><Path d="M17 17c1-9 7-14 14-15 0 9-6 14-14 15Z" fill={c.leaf} /></Svg> : day.workout ? <Bud size={13} tone={c.leaf} /> : null}
      </View>
    </Pressable>
  );
}
