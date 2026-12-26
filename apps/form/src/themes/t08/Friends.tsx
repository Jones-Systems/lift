// The group, drawn in the margin: four small portrait studies and the vine they are growing together this week.
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useInView } from '../core/inview';
import { useBox, useMotion } from './base';
import { DECIDED, InkDraw } from './ink';
import { blot, jitter, smooth, type Point } from './paths';
import { PEOPLE } from './sketchArt';
import { c, paint, sp, time, type PaintName } from './tokens';

/* ---------------- portraits ---------------- */

type Line = readonly Point[];
/** A line of ink and how heavy the pen gets in its middle. */
type Stroke = readonly [weight: number, ...Line];
type Study = {
  tone: PaintName; skin: string; hair: string; /** Lines drawn through the hair. */ strand: string;
  /** Shapes, back to front. The head is always drawn. */
  back?: Line; neck: Line; /** Shoulder to shoulder: three points of each, with the collar between. */ shirt: Line; head: Line; ear?: Line; beard?: Line; top: Line;
  strands: readonly Stroke[]; ink: readonly Stroke[]; /** The lines years leave. */ years: readonly Stroke[]; eyes: readonly Point[]; pencil: readonly Line[]; shade: Line;
};

/** A pen stroke: thin where it lands and lifts, full in the middle. */
function pen([weight, ...line]: Stroke): string {
  const left: Point[] = [];
  const right: Point[] = [];
  line.forEach((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = (weight / 2) * (0.28 + 0.72 * Math.sin((Math.PI * (i + 0.35)) / (line.length - 0.3)));
    const out: Point = [(-(b[1] - a[1]) / long) * half, ((b[0] - a[0]) / long) * half];
    left.push([p[0] + out[0], p[1] + out[1]]);
    right.unshift([p[0] - out[0], p[1] - out[1]]);
  });
  return smooth([...left, ...right], true);
}
/** The rim of ink round a shape: heavy below and on the shaded side, almost nothing where the light falls. */
function rim(shape: Line): string {
  const mid: Point = [shape.reduce((sum, p) => sum + p[0], 0) / shape.length, shape.reduce((sum, p) => sum + p[1], 0) / shape.length];
  return smooth(shape.map((p) => {
    const long = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1;
    const out: Point = [(p[0] - mid[0]) / long, (p[1] - mid[1]) / long];
    const heavy = 1.5 + (out[1] * 0.8 - out[0] * 0.35) * 0.9;
    return [p[0] + out[0] * heavy, p[1] + out[1] * heavy] as const;
  }), true);
}

/** Drawn on a 100 grid, each head facing the middle of the row. */
const STUDIES: Readonly<Record<string, Study>> = {
  // Three-quarter view: cropped silver hair, a short beard, sixty or so.
  you: {
    tone: 'honey', skin: PEOPLE.you.skin, hair: PEOPLE.you.hair, strand: PEOPLE.you.strand,
    neck: [[36, 62], [37, 80], [46, 86], [60, 84], [62, 68], [50, 62]],
    shirt: [[19, 90], [29, 81.6], [37, 77], [44, 84], [55, 85], [62, 78], [72, 82], [81, 90]],
    head: [[30, 44], [31, 32], [40, 21], [54, 18], [66, 25], [69, 36], [67.6, 43], [69.6, 50], [67.4, 58], [66, 66], [61, 74], [52, 76], [42, 71], [35, 62]],
    ear: [[31.6, 44], [27.6, 42.6], [25.4, 46.6], [27, 53], [30.4, 56.4], [33.6, 54]],
    beard: [[33, 50], [33.4, 60], [38, 70], [47, 77], [56, 78.4], [63, 74.4], [67.6, 66], [68, 58], [64, 58.4], [58, 57.6], [50, 59], [45, 62], [39, 58], [36, 50]],
    top: [[32.4, 51], [28.4, 42], [28, 30], [35, 19], [47, 13], [60, 15.6], [67.6, 24], [68.6, 31], [63, 26.4], [55, 25.6], [47, 27.4], [40, 32], [37, 41]],
    strands: [[1.3, [32, 38], [34, 28], [42, 20]], [1.2, [38, 30], [45, 23], [54, 20]], [1.1, [56, 18.6], [61, 20], [64.4, 23]], [1.2, [40, 63], [43, 69], [48, 73]], [1.1, [50, 66], [52, 71], [55, 75]], [1, [60, 66.6], [61, 70], [60, 73]]],
    ink: [
      [2.3, [44, 44.8], [47.4, 42.2], [51.4, 42.6], [54, 45.4]], [2, [60, 44.6], [62.8, 42.6], [66.4, 44.6]],
      [2.4, [41.6, 38.2], [46, 35.2], [53.6, 36]], [2, [59.6, 36], [63.6, 34.8], [68, 37.6]],
      [2, [58, 43.6], [60, 50], [62.6, 54.4], [59.6, 56.6], [55.6, 55.4]], [2, [50, 63.4], [56, 65], [63.6, 63.2]], [1.4, [28.4, 46.6], [30.6, 48.4], [29.6, 52]],
    ],
    years: [[1, [40.8, 44], [38.4, 42.6]], [1, [40.8, 46.4], [38, 47.2]], [1.1, [45.6, 49.6], [49, 51], [52.4, 50]], [1.1, [54.4, 55.6], [51, 58]], [1, [47, 30.6], [54, 29.4], [62, 31]]],
    eyes: [[49.2, 45], [63.2, 45.2]],
    pencil: [[[25, 60], [24, 40], [31, 18], [47, 9.4], [62, 11.4]], [[70.6, 58], [70, 70], [60, 81]]],
    shade: [[32, 46], [34.4, 60], [41, 70], [50, 75], [46, 66], [39, 58], [37, 46]],
  },
  // Profile, chestnut hair pinned up; mid-forties.
  kit: {
    tone: 'sage', skin: '#EFC7A6', hair: c.hairChestnut, strand: '#C98A5E',
    back: [[20, 24], [12, 26], [8.4, 34], [12.6, 42], [21, 43], [27, 36]],
    neck: [[32, 58], [32, 72], [28, 84], [42, 90], [56, 84], [52, 74], [52, 66], [42, 58]],
    shirt: [[14, 91], [22, 83.6], [30, 78], [38, 85], [48, 85.6], [54, 79], [63, 83.6], [71, 91]],
    head: [[26, 40], [28, 26], [40, 17], [54, 17.6], [62.6, 26], [65.6, 35], [64.4, 41], [70, 50], [72.4, 53.6], [68, 56.4], [69, 60], [67, 62], [68, 65.6], [65, 68], [65.6, 72.6], [60, 77], [50, 74.6], [41, 67], [35, 58]],
    ear: [[38, 42.4], [42.6, 41], [45, 45], [43.4, 51], [39.6, 54.4], [37.6, 49]],
    top: [[36, 58], [29, 54], [23.4, 44], [22.8, 31], [30, 18.6], [43, 11.6], [55, 13.4], [63, 21], [65, 28.6], [58, 25.6], [52, 30], [47.6, 37], [45.4, 42], [40, 40.6], [37, 45], [38, 53]],
    strands: [[1.5, [26, 40], [30, 28], [40, 19], [52, 17]], [1.4, [31, 46], [34, 36], [42, 27], [55, 21.6]], [1.3, [12, 34], [16, 30], [22, 32]], [1.2, [13.6, 38.6], [18, 36.4], [24, 38]]],
    ink: [
      [2.4, [54.4, 43.2], [58, 41], [62.4, 43]], [2, [51.6, 36.4], [57, 33.4], [63, 34.4]], [1.5, [66.6, 55.4], [64.6, 53.4]],
      [2, [59.8, 61.4], [63.4, 62.6], [67.4, 62.2]], [1.4, [40.4, 45.4], [42.4, 47], [41, 50.6]], [1.4, [47, 43], [48.6, 50], [46.4, 56]], [1.2, [24, 46], [20.4, 52], [22, 57]],
    ],
    years: [[0.9, [51.8, 43], [49.8, 42]]],
    eyes: [[59.6, 44]],
    pencil: [[[19, 50], [17, 30], [27, 12.6], [44, 7], [58, 9.6]], [[70, 68], [66, 80], [54, 82]]],
    shade: [[34, 56], [41, 67], [52, 75], [52, 82], [40, 86], [34, 74]],
  },
  // Three-quarter view the other way: white waves and round glasses, past seventy.
  robin: {
    tone: 'coral', skin: PEOPLE.friend.skin, hair: '#CFCDD4', strand: '#8D8A94',
    back: [[70, 30], [78, 42], [77, 56], [70, 64], [58, 62], [60, 40]],
    neck: [[62, 62], [62, 80], [54, 87], [41, 85], [39, 70], [50, 62]],
    shirt: [[20, 90], [28, 82.6], [38, 78], [45, 86], [56, 85], [63, 77], [71, 81.6], [81, 90]],
    head: [[69, 46], [68, 32], [60, 22], [46, 19], [35, 26], [31.6, 36], [33, 43], [30.8, 50], [33, 58], [34, 66], [39, 73.6], [47, 76.4], [57, 71.4], [65, 62]],
    top: [[66, 62], [75, 58], [78, 47], [77, 33], [69, 20], [56, 12.4], [42, 13], [32, 20.6], [28, 32], [30, 41.6], [34, 34], [40, 28.4], [47, 25.4], [54, 30], [62, 34], [65, 43], [64.4, 52]],
    strands: [[1.5, [36, 27], [44, 20], [54, 19.4], [63, 25]], [1.4, [50, 24.6], [60, 26], [68, 33], [71, 43]], [1.3, [70, 46], [71.6, 53], [68.6, 58]], [1.2, [31.6, 34], [34, 28]]],
    ink: [
      [2.1, [56.4, 46], [52.8, 43.6], [48.4, 44.6]], [1.8, [39.6, 45.4], [37, 43.8], [34.4, 45.4]],
      [1.7, [59.6, 37.8], [54, 35.4], [47.6, 37.2]], [1.5, [40.6, 37.2], [36.8, 35.6], [33, 37.8]],
      [1.9, [43, 44.6], [40.6, 51], [37.8, 55], [40.6, 57.2], [44.6, 56]], [1.9, [38, 65.4], [43.4, 65.8], [50.4, 64]],
      [1.8, [46.4, 45.8], [48.4, 40.6], [54, 39.6], [59.2, 42.4], [59.6, 48], [55, 51.8], [49, 50.8], [46.4, 45.8]], [1.6, [41.4, 46], [39.6, 41], [35, 40.4], [32.2, 44.4], [33.2, 49.8], [37.4, 51.6], [41.4, 46]],
      [1.5, [46.4, 45], [43.8, 43.8], [41.4, 45]], [1.5, [59.6, 44.6], [65.4, 43.4]],
    ],
    years: [[1, [60.6, 52.6], [62.8, 54.4]], [1.1, [46, 57], [50, 60], [51.6, 64]], [1, [52, 54.6], [56.6, 54.4]], [1, [41, 71.6], [46, 72.2]], [1, [51, 78], [52, 83]], [1, [47, 77.6], [47.4, 82]]],
    eyes: [[51.8, 46.4], [37, 46.4]],
    pencil: [[[80, 60], [82, 40], [73, 16], [57, 8], [40, 8.6]], [[30, 60], [32, 72], [42, 81]]],
    shade: [[66, 50], [63, 62], [55, 71], [48, 75], [52, 66], [60, 58], [62, 48]],
  },
  // Profile the other way: tight dark curls going grey at the side, a trace of stubble; about fifty.
  sol: {
    tone: 'plum', skin: '#8E5B3E', hair: c.hairDark, strand: '#8D8A94',
    neck: [[69, 58], [69, 72], [73, 84], [58, 90], [45, 85], [48, 74], [48, 66], [58, 58]],
    shirt: [[86, 91], [78, 83.6], [71, 78], [62, 85], [52, 86], [46, 79], [37, 83.6], [29, 91]],
    head: [[74, 40], [72, 26], [60, 17], [46, 17.6], [37.4, 26], [35, 35], [36, 40.6], [30, 49], [27.4, 53.6], [31.4, 57], [29.8, 60.6], [32, 62.8], [30.4, 66], [34, 68.6], [33.4, 73.6], [39, 78.6], [51, 76], [60, 68], [66, 58]],
    ear: [[62, 42.4], [57.4, 41], [55, 45], [56.6, 51], [60.4, 54.4], [62.4, 49]],
    top: [[61, 55], [69, 56], [74.6, 50], [78, 43], [79, 34], [75, 27], [73, 20], [66, 16.6], [60, 11.4], [52, 12.6], [44, 11.4], [39.6, 16.6], [35.6, 21.4], [37, 28.4], [43.6, 26.6], [50, 29], [52.6, 36], [54.6, 42], [60, 40.6], [63, 45]],
    strands: [[1.3, [66, 52], [69, 48], [67, 44]], [1.3, [71, 48], [73, 43], [70.6, 39]], [1.3, [64, 41], [67, 37], [64.6, 33]], [1.1, [45, 17.6], [48, 20.4], [52, 18]], [1.1, [57, 19], [61, 22], [65, 20.4]], [1.1, [54, 27], [58, 29], [61, 26.6]], [1.1, [70, 30], [72.6, 33], [75, 31]]],
    ink: [
      [2.5, [45.6, 43.2], [42, 41], [37.6, 43]], [2.5, [48.4, 36.6], [43, 33.6], [36.8, 34.6]], [1.6, [33.4, 55.6], [35.8, 53.8]],
      [2, [40.4, 62], [36.6, 63.4], [32, 63]], [1.4, [59.6, 45.4], [57.6, 47], [59, 50.6]],
      [0.9, [38, 72], [38.6, 73.4]], [0.9, [42, 73.6], [42.8, 75]], [0.9, [46.6, 72.6], [47.4, 74]], [0.9, [42.6, 69], [43.2, 70.4]], [0.9, [50.6, 69.6], [51.4, 71]],
    ],
    years: [[1, [48.4, 43.4], [50.6, 42]], [1, [48.4, 45.4], [50.8, 45.8]], [1.1, [37.4, 56.4], [40.6, 60]], [1, [40, 29.6], [45, 30.6]]],
    eyes: [[40.6, 44.2]],
    pencil: [[[81, 52], [83, 32], [74, 12], [58, 6.6], [42, 7.6]], [[30.6, 72], [35, 82], [47, 84]]],
    shade: [[66, 56], [59, 67], [48, 76], [48, 82], [60, 86], [67, 74]],
  },
};

/** A small portrait study on a dab of paint, in the same pen as the figures. */
export const Face = memo(function Face({ id, size = 56 }: { id: string; size?: number }) {
  const { study, art } = useMemo(() => {
    const one = STUDIES[id] ?? STUDIES.you;
    const pens = (list: readonly Stroke[]) => list.map(pen).join('');
    // The shirt is brushed on and left unfinished below; only the shoulders and the collar are inked.
    const last = one.shirt.length;
    const [from, to] = [one.shirt[0][0], one.shirt[last - 1][0]];
    const hem = [1, 0.82, 0.62, 0.44, 0.26, 0.06].map((k, i): Point => [from + (to - from) * k, 93.6 + Math.sin(k * Math.PI) * 1.4 + jitter(id.length + 2, i) * 0.7]);
    const shape = (line?: Line) => (line ? { rim: rim(line), fill: smooth(line, true) } : null);
    return {
      study: one,
      art: {
        back: shape(one.back), neck: shape(one.neck), shirt: smooth([...one.shirt, ...hem], true), seams: pens([[2.6, ...one.shirt.slice(0, 3)], [2, ...one.shirt.slice(2, last - 2)], [2.6, ...one.shirt.slice(last - 3)]]), head: shape(one.head), ear: shape(one.ear), beard: shape(one.beard), top: shape(one.top),
        shade: smooth(one.shade, true), strands: pens(one.strands), ink: pens(one.ink), years: pens(one.years), pencil: one.pencil.map((line) => smooth(line)).join(''),
      },
    };
  }, [id]);
  const { tone, skin, hair, strand, eyes } = study;
  const filled = (part: { rim: string; fill: string } | null, fill: string) => (part ? <><Path d={part.rim} fill={c.ink} /><Path d={part.fill} fill={fill} /></> : null);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="6 6 90 90">
        <Path d={blot(88, 88, id.length * 7 + 2, 0.06)} transform="translate(7 7)" fill={paint[tone].wash} />
        <Path d={art.pencil} fill="none" stroke={c.pencil} strokeWidth={1} strokeOpacity={0.55} strokeLinecap="round" />
        {filled(art.back, hair)}
        {filled(art.neck, skin)}
        <Path d={art.shirt} fill={paint[tone].mid} />
        <Path d={art.seams} fill={c.ink} />
        {filled(art.head, skin)}
        <Path d={art.shade} fill={c.ink} fillOpacity={0.1} />
        {filled(art.beard, hair)}
        {filled(art.top, hair)}
        {filled(art.ear, skin)}
        <Path d={art.strands} fill={strand} />
        {eyes.map(([x, y]) => <Path key={x} d={`M${x - 1.5} ${y}a1.5 1.7 0 1 0 3 0a1.5 1.7 0 1 0 -3 0Z`} fill={c.ink} />)}
        <Path d={art.ink} fill={c.ink} />
        <Path d={art.years} fill={c.ink} fillOpacity={0.62} />
      </Svg>
    </View>
  );
});

const TALL = 58;
const LEAF = 26;
/** A vine with a leaf for every workout the group hopes for; the ones already done are painted. */
export function Vine({ goal, done }: { goal: number; done: number }) {
  const [box, measure] = useBox();
  const { ref, onLayout, seen } = useInView();
  const stem = useMemo(() => Array.from({ length: goal + 2 }, (_, i): Point => [(box.w * i) / (goal + 1), TALL / 2 + Math.sin(i * 1.05) * 5 + jitter(8, i) * 1.6]), [box.w, goal]);
  return (
    <View ref={ref} onLayout={(event) => { measure(event); onLayout(); }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: TALL }}>
      {box.w ? (
        <>
          <Svg width={box.w} height={TALL} style={StyleSheet.absoluteFill}><InkDraw d={smooth(stem)} color={paint.sage.deep} width={2} on={seen} duration={900} /></Svg>
          {stem.slice(1, goal + 1).map((at, i) => <Leaf key={i} at={at} up={i % 2 === 0} painted={i < done} seen={seen} index={i} />)}
        </>
      ) : null}
    </View>
  );
}
function Leaf({ at, up, painted, seen, index }: { at: Point; up: boolean; painted: boolean; seen: boolean; index: number }) {
  const { reduceMotion } = useMotion();
  const grown = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) grown.value = 1;
    else if (seen) grown.value = withDelay(120 + index * 66, withTiming(1, { duration: time.draw, easing: DECIDED }));
  }, [seen, reduceMotion, grown, index]);
  const turn = (up ? 24 : 150) + jitter(9, index) * 12;
  // Leaves unfurl from the stem; an unpainted one is only a pencil outline.
  const unfurl = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn + (1 - grown.value) * -40}deg` }, { scale: 0.2 + grown.value * 0.8 }] }));
  return (
    <Reanimated.View style={[styles.leaf, { left: at[0] - LEAF, top: at[1] - LEAF }, unfurl]}>
      <Svg width={LEAF * 2} height={LEAF * 2} viewBox={`${-LEAF} ${-LEAF} ${LEAF * 2} ${LEAF * 2}`}>
        <G>
          {painted ? <Path d="M1 -1C-7 -7 -7 -17 1.4 -24C8.6 -17 9 -7 1 -1Z" fill={paint.sage.mid} fillOpacity={index % 3 === 2 ? 0.62 : 0.95} /> : null}
          <Path d="M0 0C-7 -6 -7.4 -16 0 -23.4C7.4 -16 7 -6 0 0Z" fill="none" stroke={painted ? paint.sage.deep : c.pencil} strokeWidth={painted ? 1.5 : 1} strokeLinejoin="round" />
          <Path d="M0 0C0.6 -6 -0.4 -11 0.4 -16" fill="none" stroke={painted ? paint.sage.deep : c.pencil} strokeWidth={painted ? 1.1 : 0.8} />
        </G>
      </Svg>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({ leaf: { position: 'absolute', width: sp[52], height: sp[52] } });
