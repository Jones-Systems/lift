// A landscape study in ink and wash, the picture behind a rest and behind a finished workout. While someone rests, the
// sun crosses it and the sky is painted in behind the sun; grass, trees, water and far birds move a drawing at a time.
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { blot, brushStroke, c, InkDraw, jitter, noise, paint, smooth, useFlip, useMotion, wobbleCircle, type Point } from './kit';
import { landing, stroke } from './ease';
import { useShowing } from './WorkoutParts';

/* ---------------- the land ---------------- */

type Land = { far: string; mid: string; shore: string; near: string };
/** Contours from the horizon to the foot of the page. `summit` raises the nearest hill in the middle for someone to stand on. */
function landOf(w: number, h: number, summit: boolean): Land {
  // A rest leaves a big sky for the time to be written in.
  const low = summit ? 0 : 0.09;
  const line = (points: readonly Point[]) => smooth(points.map(([x, y], i) => [x * w, (y + jitter(6, i) * 0.006) * h] as const));
  return {
    far: line([[-0.04, 0.6], [0.07, 0.53], [0.13, 0.555], [0.23, 0.465], [0.3, 0.52], [0.37, 0.5], [0.47, 0.585], [0.58, 0.56], [0.69, 0.485], [0.76, 0.53], [0.86, 0.47], [0.95, 0.545], [1.04, 0.53]].map(([x, y]): Point => [x, y + low])),
    mid: line([[-0.04, 0.65], [0.12, 0.61], [0.28, 0.635], [0.44, 0.665], [0.6, 0.64], [0.78, 0.6], [0.92, 0.625], [1.04, 0.6]].map(([x, y]): Point => [x, y + low * 0.8])),
    shore: line([[-0.04, 0.75], [0.2, 0.755], [0.5, 0.75], [0.8, 0.755], [1.04, 0.75]]),
    near: summit
      ? line([[-0.04, 0.93], [0.12, 0.89], [0.26, 0.8], [0.37, 0.755], [0.47, 0.745], [0.57, 0.77], [0.7, 0.84], [0.86, 0.88], [1.04, 0.86]])
      : line([[-0.04, 0.84], [0.12, 0.87], [0.3, 0.92], [0.48, 0.93], [0.64, 0.89], [0.8, 0.825], [0.92, 0.8], [1.04, 0.81]]),
  };
}
const below = (contour: string, w: number, h: number) => `${contour}L${w * 1.04} ${h * 1.05}L${-w * 0.04} ${h * 1.05}Z`;

/** A shape of thin paint with the darker rim it dries to. */
function Wash({ d, fill, opacity, rim }: { d: string; fill: string; opacity: number; rim: string }) {
  return <><Path d={d} fill={fill} fillOpacity={opacity} /><Path d={d} fill="none" stroke={rim} strokeWidth={4} strokeOpacity={0.14} /></>;
}

const LandWash = memo(function LandWash({ land, w, h, water }: { land: Land; w: number; h: number; water: boolean }) {
  return (
    <>
      <Path d={below(land.far, w, h)} fill={c.paper} />
      <Wash d={below(land.far, w, h)} fill={paint.plum.mid} opacity={0.34} rim={paint.plum.mid} />
      <Path d={below(land.mid, w, h)} fill={c.paper} />
      <Wash d={below(land.mid, w, h)} fill={paint.sky.mid} opacity={0.48} rim={paint.sky.deep} />
      {water ? <><Path d={below(land.shore, w, h)} fill={c.paper} /><Path d={below(land.shore, w, h)} fill={paint.sky.wash} fillOpacity={0.85} /></> : null}
      <Path d={below(land.near, w, h)} fill={c.paper} />
      <Wash d={below(land.near, w, h)} fill={paint.sage.mid} opacity={0.5} rim={paint.sage.deep} />
      <Path d={blot(w * 0.4, h * 0.16, 11, 0.2)} transform={`translate(${w * 0.62} ${h * 0.88})`} fill={paint.sage.deep} fillOpacity={0.13} />
      <Path d={blot(w * 0.34, h * 0.12, 4, 0.2)} transform={`translate(${w * 0.02} ${h * 0.9})`} fill={paint.honey.mid} fillOpacity={0.2} />
    </>
  );
});

/** Quick slanted shading on the lee side of the far hills. */
function hatch(w: number, h: number, low = 0): string {
  const slopes: readonly Point[] = [[0.25, 0.49], [0.7, 0.505], [0.875, 0.495], [0.085, 0.555]];
  return slopes.flatMap(([x, y], s) => Array.from({ length: 6 }, (_, i) => {
    const at: Point = [w * (x + i * 0.0135), h * (y + low + i * 0.0085)];
    const long = h * (0.052 - i * 0.004 + noise(s, i) * 0.012);
    return `M${at[0].toFixed(1)} ${at[1].toFixed(1)}l${(long * 0.42).toFixed(1)} ${long.toFixed(1)}`;
  })).join('');
}
/** Seedheads and blades along the bottom edge, leaning with the wind. */
function grass(w: number, h: number, wind: number): { blades: string; heads: string } {
  let blades = '';
  let heads = '';
  for (let i = 0; i < 26; i += 1) {
    const x = w * (0.02 + (i / 26) * 0.98 + jitter(12, i) * 0.012);
    const edge = Math.abs(i / 26 - 0.46);
    const tall = h * (0.05 + edge * 0.24 + noise(13, i) * 0.06);
    const lean = 4 + jitter(14, i) * 6 + wind * (1 + noise(15, i)) * (tall / 26);
    const foot = h * 1.01;
    blades += `M${x.toFixed(1)} ${foot.toFixed(1)}Q${(x + lean * 0.2).toFixed(1)} ${(foot - tall * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(foot - tall).toFixed(1)}`;
    if (i % 3 === 1) heads += `M${(x + lean).toFixed(1)} ${(foot - tall).toFixed(1)}l${(1.4 + wind * 0.3).toFixed(1)} ${(-h * 0.022).toFixed(1)}`;
  }
  return { blades, heads };
}

/** Tall field trees: a trunk, a loose crown of wash and a scribbled edge that never quite follows it. */
function Trees({ w, h, wind, foot = 0, still = true }: { w: number; h: number; wind: number; /** How much lower the ground is here. */ foot?: number; still?: boolean }) {
  const stand: readonly (readonly [number, number, number, number])[] = [[0.79, 0.805, 0.31, 3], [0.855, 0.79, 0.39, 5], [0.92, 0.785, 0.27, 8]];
  return (
    <G strokeLinecap="round" strokeLinejoin="round" fill="none">
      {stand.map(([x, y, tall, seed]) => {
        const [tx, ty, high] = [x * w, (y + foot) * h, tall * h];
        const wide = high * 0.27;
        const lean = wind * (high / 60);
        const crown = blot(wide, high * 0.88, seed, 0.13);
        const edge = blot(wide * 1.04, high * 0.86, seed + 1, 0.16);
        return (
          <G key={seed}>
            <Path d={`M${tx} ${ty + 3}Q${tx + lean * 0.2} ${ty - high * 0.4} ${tx + lean} ${ty - high * 0.82}`} stroke={c.ink} strokeWidth={1.8} />
            <G transform={`translate(${tx - wide / 2 + lean} ${ty - high})`}>
              <Path d={crown} fill={paint.sage.mid} fillOpacity={0.78} />
              <Path d={blot(wide * 0.6, high * 0.6, seed + 4, 0.18)} transform={`translate(${wide * 0.38} ${high * 0.22})`} fill={paint.sage.deep} fillOpacity={0.32} />
              <InkDraw d={edge} width={1.3} still={still} delay={900} />
            </G>
          </G>
        );
      })}
    </G>
  );
}

/* ---------------- a rest ---------------- */

/** Where the sun stands after `spent` (0..1) of the rest: up from the hills, over the top and down behind the trees, all of it to the right of `clear`, where the time is written. */
function sunAt(w: number, h: number, spent: number, clear: number) {
  const r = Math.max(13, Math.min(24, h * 0.08));
  const [from, to] = [Math.min(w * 0.86, Math.max(w * 0.58, clear + r * 2.3)), w * 0.88];
  const turn = Math.PI * (0.96 - 0.9 * spent);
  return { x: (from + to) / 2 + Math.cos(turn) * ((to - from) / 2), y: h * 0.62 - Math.sin(turn) * (h * 0.62 - r * 2), r };
}

/** Pages of the flipbook between one flight of birds and the next, and how many it takes them to cross. */
const FLOCK_EVERY = 190;
const FLOCK_CROSS = 120;

export function RestScene({ w, h, spent, clear }: { w: number; h: number; /** 0..1 of the rest gone. */ spent: number; /** How far from the left the written time reaches; the sun keeps off it. */ clear: number }) {
  const { reduceMotion } = useMotion();
  const { ref, showing } = useShowing(!reduceMotion);
  const page = useFlip(!reduceMotion && showing);
  // The calm version moves the sun only at each quarter.
  const share = reduceMotion ? Math.floor(spent * 4) / 4 : spent;
  const boil = Math.floor(page / 2) % 3;
  const { x, y, r } = sunAt(w, h, share, clear);
  const land = useMemo(() => landOf(w, h, false), [w, h]);
  const lee = useMemo(() => hatch(w, h, 0.09), [w, h]);
  // One broad loaded brush laid the whole picture down, so its far end runs dry.
  const sheet = useMemo(() => brushStroke(w, h, 4), [w, h]);
  const warm = Math.abs(share * 2 - 1);
  const wind = reduceMotion ? 0.6 : Math.round((Math.sin(page / 9) + Math.sin(page / 23) * 0.8) * 3) / 2;
  const { blades, heads } = grass(w, h, wind);
  const glints = Array.from({ length: 7 }, (_, i) => {
    const long = (r * 1.7 - i * 2.2) * (0.7 + noise(boil + 20, i) * 0.5);
    const at: Point = [x + jitter(boil + 30, i) * 5, h * (0.768 + i * 0.02)];
    return `M${(at[0] - long).toFixed(1)} ${at[1].toFixed(1)}L${(at[0] + long).toFixed(1)} ${at[1].toFixed(1)}`;
  }).join('');
  const drift = (Math.floor(page / 6) + w * 0.5) % (w * 1.4) - w * 0.3;
  return (
    <View ref={ref} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={h}>
        <Defs>
          <ClipPath id="t08-study"><Path d={sheet} /></ClipPath>
          <LinearGradient id="t08-blue" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={paint.sky.mid} stopOpacity={0.62} /><Stop offset="0.5" stopColor={paint.sky.mid} stopOpacity={0.2} /><Stop offset="1" stopColor={paint.sky.mid} stopOpacity={0} /></LinearGradient>
          <LinearGradient id="t08-glow" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={paint.honey.wash} stopOpacity={0} /><Stop offset="0.7" stopColor={paint.honey.wash} stopOpacity={1} /></LinearGradient>
        </Defs>
        <G clipPath="url(#t08-study)">
          <Path d={sheet} fill={paint.sky.wash} fillOpacity={0.55} />
          {/* The whole sky deepens toward the middle of the rest and warms at either end, too slowly to see it happen. */}
          <Rect width={w} height={h * 0.72} fill="url(#t08-blue)" fillOpacity={1 - warm * 0.5} />
          <Rect y={h * 0.2} width={w} height={h * 0.52} fill="url(#t08-glow)" fillOpacity={0.35 + warm * 0.6} />
          <Path d={blot(w * 0.36, h * 0.09, 15, 0.24)} transform={`translate(${drift} ${h * 0.12})`} fill={c.card} fillOpacity={0.8} />
          <Path d={blot(w * 0.24, h * 0.06, 21, 0.24)} transform={`translate(${(drift + w * 0.8) % (w * 1.4) - w * 0.3} ${h * 0.27})`} fill={c.card} fillOpacity={0.65} />
          <G transform={`translate(${x} ${y})`}>
            <Path d={blot(r * 4.4, r * 4.4, 5, 0.08)} transform={`translate(${-r * 2.2} ${-r * 2.2})`} fill={paint.honey.wash} fillOpacity={0.6} />
            <Path d={blot(r * 3, r * 3, 6 + boil, 0.05)} transform={`translate(${-r * 1.5} ${-r * 1.5})`} fill={paint.honey.mid} fillOpacity={0.3} />
            <Path d={blot(r * 2, r * 2, 8, 0.035, 12)} transform={`translate(${-r} ${-r})`} fill={paint.honey.mid} />
            <Path d={wobbleCircle(r * 2, r * 2, 8 + boil, 1.05)} transform={`translate(${-r + 1} ${-r - 1})`} fill="none" stroke={paint.honey.deep} strokeWidth={1.2} strokeOpacity={0.75} />
          </G>
          <LandWash land={land} w={w} h={h} water />
          <Path d={glints} stroke={paint.honey.mid} strokeWidth={2.6} strokeOpacity={0.85} strokeLinecap="round" clipPath="url(#t08-study)" />
          <Path d={below(land.near, w, h)} fill={c.paper} />
          <Path d={below(land.near, w, h)} fill={paint.sage.mid} fillOpacity={0.55} />
          <G fill="none" strokeLinecap="round">
            <Path d={lee} stroke={paint.plum.deep} strokeWidth={1.1} strokeOpacity={0.5} />
            <Path d={land.far} stroke={c.ink} strokeWidth={1.2} strokeOpacity={0.8} />
            <Path d={land.mid} stroke={c.ink} strokeWidth={1.3} strokeOpacity={0.85} />
            <Path d={ripples(w, h, boil)} stroke={paint.sky.deep} strokeWidth={1.2} strokeOpacity={0.55} />
            <Path d={land.near} stroke={c.ink} strokeWidth={1.8} />
          </G>
          <Trees w={w} h={h} wind={wind} foot={0.035} />
          <Path d={blades} fill="none" stroke={paint.sage.deep} strokeWidth={1.7} strokeLinecap="round" />
          <Path d={heads} fill="none" stroke={paint.honey.deep} strokeWidth={3.2} strokeLinecap="round" />
          {reduceMotion ? <Path d={flock(w, h, 30, true)} fill="none" stroke={c.ink} strokeWidth={1.7} strokeLinecap="round" />
            : page % FLOCK_EVERY > 12 && page % FLOCK_EVERY < 12 + FLOCK_CROSS ? <Path d={flock(w, h, (page % FLOCK_EVERY) - 12, true)} fill="none" stroke={c.ink} strokeWidth={1.7} strokeLinecap="round" /> : null}
        </G>
      </Svg>
    </View>
  );
}

function ripples(w: number, h: number, boil: number): string {
  return Array.from({ length: 9 }, (_, i) => {
    const x = w * (0.04 + noise(31, i) * 0.62) + jitter(boil + 40, i) * 4;
    const y = h * (0.77 + (i / 9) * 0.12);
    return `M${x.toFixed(1)} ${y.toFixed(1)}q${w * 0.03} ${-1.6} ${(w * (0.05 + noise(33, i) * 0.05)).toFixed(1)} 0`;
  }).join('');
}
/** Four far birds going over, wings a drawing at a time, a little out of step with each other. */
function flock(w: number, h: number, step: number, /** They climb away over the top instead of crossing. */ away = false): string {
  const gone = step / FLOCK_CROSS;
  const lead: Point = away ? [w * (1.04 - gone * 0.62), h * (0.34 - gone * 0.46)] : [w * (1.04 - gone * 1.14), h * (0.24 - Math.sin(gone * Math.PI) * 0.1)];
  return ([[0, 0, 1], [17, 9, 0.85], [30, -3, 0.8], [40, 12, 0.7]] as const).map(([dx, dy, k], i) => {
    // Three beats, then a glide.
    const beat = (step + i * 3) % 14;
    const lift = (beat < 9 ? [5, 1, -4][beat % 3] : 2) * k;
    const [x, y] = [lead[0] + dx, lead[1] + dy];
    return `M${(x - 9 * k).toFixed(1)} ${(y - lift).toFixed(1)}Q${(x - 4 * k).toFixed(1)} ${(y - lift * 1.2 - 1).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Q${(x + 4 * k).toFixed(1)} ${(y - lift * 1.2 - 1).toFixed(1)} ${(x + 9 * k).toFixed(1)} ${(y - lift).toFixed(1)}`;
  }).join('');
}

/* ---------------- a finished workout ---------------- */

const LAID_MS = 1100;
/** Paper not yet reached by the brush: its left edge is the ragged front of the bristles. */
function unpainted(w: number, h: number): string {
  const teeth = Math.round(h / 9);
  const front = Array.from({ length: teeth + 1 }, (_, i) => `L${(6 + noise(41, i) * 18 + (i % 2 ? 12 : 0) + Math.sin((i / teeth) * Math.PI) * 16).toFixed(1)} ${((h * i) / teeth).toFixed(1)}`);
  return `M${w + 80} -2L20 -2${front.join('')}L${w + 80} ${h + 2}Z`;
}
/** The same land, painted in one go: washes brushed across it, the sun up over the hills, then the pen. */
export function FinishScene({ w, h }: { w: number; h: number }) {
  const { reduceMotion } = useMotion();
  const laid = useSharedValue(reduceMotion ? 1 : 0.1);
  const risen = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) { laid.value = 1; risen.value = 1; return; }
    laid.value = withTiming(1, { duration: LAID_MS, easing: stroke });
    risen.value = withDelay(260, withTiming(1, { duration: 1500, easing: landing }));
  }, [reduceMotion, laid, risen]);
  const { ref, showing } = useShowing(!reduceMotion);
  const page = useFlip(!reduceMotion && showing);
  const wind = reduceMotion ? 0.6 : Math.round((Math.sin(page / 9) + Math.sin(page / 23) * 0.8) * 3) / 2;
  const front = useAnimatedStyle(() => ({ opacity: laid.value >= 1 ? 0 : 1, transform: [{ translateX: laid.value * w }] }));
  const sun = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - risen.value) * h * 0.34 }, { scale: 0.86 + risen.value * 0.14 }] }));
  const land = useMemo(() => landOf(w, h, true), [w, h]);
  const sheet = useMemo(() => brushStroke(w, h, 7), [w, h]);
  const lee = useMemo(() => hatch(w, h), [w, h]);
  const { blades, heads } = grass(w, h, wind);
  const r = h * 0.25;
  const [x, y] = [w * 0.47, h * 0.34];
  return (
    <View ref={ref} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.pane]}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs><ClipPath id="t08-finish-sky"><Path d={sheet} /></ClipPath></Defs>
        <Path d={sheet} fill={paint.honey.wash} fillOpacity={0.9} />
        <G clipPath="url(#t08-finish-sky)">
          <Path d={blot(w * 1.3, h * 0.5, 7, 0.12)} transform={`translate(${-w * 0.15} ${-h * 0.2})`} fill={paint.sky.wash} />
          <Path d={blot(w * 1.2, h * 0.26, 9, 0.16)} transform={`translate(${-w * 0.1} ${h * 0.36})`} fill={paint.coral.wash} fillOpacity={0.8} />
        </G>
      </Svg>
      <Reanimated.View style={[styles.sun, { left: x - r * 1.5, top: y - r * 1.5 }, sun]}>
        <Svg width={r * 3} height={r * 3}>
          <Path d={blot(r * 3, r * 3, 5, 0.07)} fill={paint.honey.mid} fillOpacity={0.2} />
          <G transform={`translate(${r * 0.5} ${r * 0.5})`}>
            <Path d={blot(r * 2, r * 2, 8, 0.03)} fill={paint.honey.mid} fillOpacity={0.92} />
            <Path d={blot(r * 1.5, r * 1.4, 12, 0.14)} transform={`translate(${r * 0.2} ${r * 0.16})`} fill={paint.honey.wash} fillOpacity={0.5} />
            <InkDraw d={wobbleCircle(r * 2, r * 2, 8, 1.06)} color={paint.honey.deep} width={1.5} opacity={0.8} delay={700} duration={900} />
          </G>
        </Svg>
      </Reanimated.View>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs><ClipPath id="t08-finish"><Path d={sheet} /></ClipPath></Defs>
        <G clipPath="url(#t08-finish)">
          <LandWash land={land} w={w} h={h} water={false} />
          <Trees w={w} h={h} wind={wind} still={false} />
          <Path d={blades} fill="none" stroke={paint.sage.deep} strokeWidth={1.7} strokeLinecap="round" />
          <Path d={heads} fill="none" stroke={paint.honey.deep} strokeWidth={3.2} strokeLinecap="round" />
        </G>
      </Svg>
      <Reanimated.View style={[StyleSheet.absoluteFill, front]}><Svg width={w + 80} height={h}><Path d={unpainted(w, h)} fill={c.paper} /></Svg></Reanimated.View>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs><ClipPath id="t08-finish-ink"><Path d={sheet} /></ClipPath></Defs>
        <G clipPath="url(#t08-finish-ink)">
          <InkDraw d={land.near} width={1.9} delay={120} duration={800} />
          <InkDraw d={land.far} width={1.3} opacity={0.8} delay={420} duration={760} />
          <InkDraw d={land.mid} width={1.4} opacity={0.85} delay={620} duration={760} />
          <InkDraw d={lee} color={paint.plum.deep} width={1.1} opacity={0.5} delay={1100} duration={500} />
          {page > 14 || reduceMotion ? <Path d={flock(w, h, reduceMotion ? 26 : Math.min(FLOCK_CROSS, page - 14))} fill="none" stroke={c.ink} strokeWidth={1.7} strokeLinecap="round" /> : null}
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { overflow: 'hidden' },
  sun: { position: 'absolute' },
});
