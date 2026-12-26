// A person sketched in pencil and ink, moving like a flipbook: each pose is held for about a ninth of a second and traced
// a little differently each time. Every sketch on screen turns its pages on the same beat. A flat side view, so it plays
// but never turns.
import { memo, useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { EXERCISES, type ExerciseId } from '../core/library';
import { useInView } from '../core/inview';
import { useMotion } from './base';
import { jitter, smooth } from './paths';
import { cueSpot, GROUND, PEOPLE, personFor, sketchCrop, sketchFrame, type Person, type SketchLayer } from './sketchArt';
import { areaPaint, c, paint, time, type PaintName } from './tokens';

const LOOK_MS = 700;
const readers = new Set<() => void>();
let beat: ReturnType<typeof setInterval> | null = null;
/** Counts pages from 0 while `playing`. One clock for all, stopped when nothing is moving. */
export function useFlip(playing: boolean): number {
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (!playing) return undefined;
    setPage(0);
    const turn = () => setPage((value) => value + 1);
    readers.add(turn);
    beat ??= setInterval(() => readers.forEach((read) => read()), time.flip);
    return () => {
      readers.delete(turn);
      if (!readers.size && beat) { clearInterval(beat); beat = null; }
    };
  }, [playing]);
  return page;
}

/** The scribbled floor under a figure, and the wall for a movement that leans on one. */
const Scenery = memo(function Scenery({ id, x, w, line, tone, cheer }: { id: ExerciseId; x: number; w: number; line: number; tone: PaintName; cheer: boolean }) {
  const art = useMemo(() => {
    const y = GROUND + 1.6;
    const edge = (seed: number, from: number, to: number, dy: number) => smooth(Array.from({ length: 6 }, (_, i) => [x + w * (from + ((to - from) * i) / 5), y + dy + jitter(seed, i) * 0.9] as const));
    const zig = smooth(Array.from({ length: 15 }, (_, i) => [x + w * (0.2 + i * 0.043) + (i % 2 ? 4 : -4), y + (i % 2 ? 8.4 : 2.6) + jitter(4, i)] as const));
    return { floor: edge(1, 0.02, 0.98, 0), again: edge(2, 0.12, 0.84, 2.2), zig };
  }, [x, w]);
  const wall = !cheer && EXERCISES[id].clip.prop ? EXERCISES[id].clip.prop.x : null;
  return (
    <G fill="none" strokeLinecap="round">
      <Path d={art.zig} stroke={paint[tone].mid} strokeWidth={5} strokeOpacity={0.42} strokeLinejoin="round" />
      <Path d={art.again} stroke={c.pencil} strokeWidth={line * 0.5} strokeOpacity={0.5} />
      <Path d={art.floor} stroke={c.ink} strokeWidth={line * 0.8} />
      {wall === null ? null : (
        <>
          <Path d={`M${wall + 5} 224L${wall + 6} 26`} stroke={paint[tone].mid} strokeWidth={9} strokeOpacity={0.35} />
          <Path d={smooth([[wall + 0.6, 227], [wall + 1.2, 160], [wall + 0.2, 90], [wall + 1, 24]])} stroke={c.ink} strokeWidth={line} />
          <Path d={`M${wall + 2} 60L${wall + 11} 52M${wall + 2} 92L${wall + 11} 84M${wall + 2} 150L${wall + 11} 142M${wall + 2} 184L${wall + 11} 176`} stroke={c.pencil} strokeWidth={line * 0.6} strokeOpacity={0.6} />
        </>
      )}
    </G>
  );
});

function look(layer: SketchLayer['paint'], tone: PaintName, line: number, who: Person) {
  const person = PEOPLE[who];
  const other: PaintName = tone === 'coral' ? 'sky' : 'coral';
  switch (layer) {
    case 'ink': return { fill: c.ink };
    case 'paper': return { fill: c.card };
    case 'skin': return { fill: person.skin, fillOpacity: 0.92 };
    case 'shirt': return { fill: paint[tone].mid, fillOpacity: 0.82 };
    case 'trousers': return { fill: person.trousers, fillOpacity: 0.86 };
    case 'shoe': return { fill: paint[other].mid, fillOpacity: 0.95 };
    case 'hair': return { fill: person.hair };
    case 'strand': return { fill: 'none', stroke: person.strand, strokeWidth: line * 0.6, strokeOpacity: 0.85 };
    case 'steel': return { fill: c.steel };
    case 'shade': return { fill: paint[tone].deep, fillOpacity: 0.2 };
    case 'light': return { fill: c.card, fillOpacity: 0.3 };
    case 'hatch': return { fill: 'none', stroke: c.steel, strokeWidth: line * 0.5, strokeOpacity: 0.5 };
    case 'gleam': return { fill: 'none', stroke: c.card, strokeWidth: line * 0.7, strokeOpacity: 0.5 };
    case 'crease': return { fill: 'none', stroke: c.ink, strokeWidth: line * 0.4, strokeOpacity: 0.6 };
    case 'line': return { fill: 'none', stroke: c.ink, strokeWidth: line * 0.62 };
    default: return { fill: 'none', stroke: c.pencil, strokeWidth: line * 0.46, strokeOpacity: 0.55 };
  }
}

export type SketchProps = {
  exerciseId: ExerciseId;
  /** Width in points, and the tallest it gets. A lying figure makes a low, wide drawing; a standing one is centred. */
  size: number;
  /** Always a full square, the figure standing on its bottom edge: for a row of drawings on one floor. */
  square?: boolean;
  /** Lets a standing figure be taller (or shorter) than `size`. */
  maxHeight?: number;
  /** Moves when true and on screen. Reduced motion always holds the telling pose. */
  playing?: boolean;
  /** Shirt colour; the exercise area's paint by default. */
  tone?: PaintName;
  /** Arms up for a finished workout, instead of the movement. */
  cheer?: boolean;
  floor?: boolean;
  /** Set when the drawing says something the words around it do not. Hidden from screen readers otherwise. */
  label?: string;
  style?: StyleProp<ViewStyle>;
};
type Fit = { cheer?: boolean; square?: boolean; maxHeight?: number };
/** The window onto the figure's page that fills a drawing `size` wide. */
function view(id: ExerciseId, size: number, { cheer = false, square = false, maxHeight }: Fit) {
  const crop = sketchCrop(id, cheer);
  let { x, y, w, h } = crop;
  const height = square ? size : Math.min((size * h) / w, maxHeight ?? size);
  // Widen or heighten the view so the figure stands centred on the floor, never cropped.
  const shape = size / height;
  if (w / h < shape) { x -= (h * shape - w) / 2; w = h * shape; } else { y -= w / shape - h; h = w / shape; }
  // A narrow figure in a wide drawing gets a floor to match.
  const ground = Math.max(crop.w, Math.min(w * 0.72, crop.w * 1.9));
  return { x, y, w, h, height, floorX: crop.x - (ground - crop.w) / 2, floorW: ground, line: Math.max(1.5, 1.15 / (size / w)) };
}
/** Where an arrow for the cue ends, in points from the drawing's top left corner; null when the cue has no one place. */
export function sketchCueSpot(id: ExerciseId, size: number, fit: Fit = {}): { x: number; y: number } | null {
  const spot = cueSpot(id);
  if (!spot) return null;
  const { x, y, w } = view(id, size, fit);
  return { x: ((spot[0] - x) * size) / w, y: ((spot[1] - y) * size) / w };
}

export const Sketch = memo(function Sketch({ exerciseId, size, square = false, maxHeight, playing = false, tone, cheer = false, floor = true, label, style }: SketchProps) {
  const { reduceMotion } = useMotion();
  const { ref, onLayout, visible } = useOnScreen((playing || cheer) && !reduceMotion);
  const moving = (playing || cheer) && !reduceMotion && visible;
  const page = useFlip(moving);
  const wash = tone ?? areaPaint(exerciseId);
  const who = personFor(exerciseId, cheer);
  const box = useMemo(() => view(exerciseId, size, { cheer, square, maxHeight }), [exerciseId, cheer, size, square, maxHeight]);
  const frame = sketchFrame(exerciseId, reduceMotion && cheer ? 4 : page, cheer ? 'cheer' : moving ? 'play' : 'still', box.line);
  return (
    <View ref={ref} onLayout={onLayout} pointerEvents="none" style={[{ width: size, height: box.height }, style]}
      {...(label ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label } : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const })}>
      <Svg width={size} height={box.height} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}>
        {floor ? <Scenery id={exerciseId} x={box.floorX} w={box.floorW} line={box.line} tone={wash} cheer={cheer} /> : null}
        {frame.map((layer, i) => <Path key={i} d={layer.d} strokeLinecap="round" strokeLinejoin="round" {...look(layer.paint, wash, box.line, who)} />)}
      </Svg>
    </View>
  );
});

/** Seen once, and still on screen now: a figure scrolled away stops until it is back. */
function useOnScreen(moves: boolean) {
  const { ref, onLayout, seen } = useInView();
  const { height } = useWindowDimensions();
  const [here, setHere] = useState(true);
  useEffect(() => {
    if (!seen || !moves) return undefined;
    const check = () => ref.current?.measureInWindow((_x, y, _w, h) => { if (Number.isFinite(y)) setHere(y < height && y + h > 0); });
    const id = setInterval(check, LOOK_MS);
    return () => clearInterval(id);
  }, [seen, moves, ref, height]);
  return { ref, onLayout, visible: seen && here };
}

/** The height `Sketch` will take at a size, before it is drawn. */
export const sketchHeight = (exerciseId: ExerciseId, width: number, cheer = false, maxHeight = width) => { const crop = sketchCrop(exerciseId, cheer); return Math.min((width * crop.h) / crop.w, maxHeight); };
