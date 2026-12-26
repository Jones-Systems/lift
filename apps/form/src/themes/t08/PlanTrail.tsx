// A day's movements as stops along a wandering pencil trail. A dab of paint on the way stands for each set. Tapping a
// stop tapes a larger piece of paper over it, in place.
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, G, Mask, Path } from 'react-native-svg';
import Reanimated, { Easing, LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { InViewSensor } from './PlanPage';
import { EXERCISES } from '../core/library';
import { itemSummary, type PlanItem } from '../core/model';
import { useThemeText } from '../core/useFormApp';
import {
  areaColor, areaPaint, Blot, blot, BrushButton, c, DECIDED, Doodle, InkDraw, jitter, PaperCard, size, Sketch, smooth, sp, Tap, Tape, time, Txt, useBox, useMotion, wobbleCircle, type Point,
} from './kit';
import { Piece, type PieceActions } from './PlanPiece';

/** How long each sketch shows its movement before the next one takes its turn. */
const TURN_MS = 2700;
const ROW = sp[72] + sp[6];
const GLIDE = LinearTransition.duration(time.turn).easing(Easing.bezier(0.2, 0.8, 0.2, 1));

export type Stop = Pick<PlanItem, 'key' | 'exerciseId' | 'sets'>;
export type EditActions = { onMove: (key: string, direction: 1 | -1) => void; onRemove: (key: string) => void; onAdd: () => void };

export function PlanTrail({ items, done = false, open = null, onOpen, piece, edit, frame }: {
  items: readonly Stop[];
  /** Already lifted: every dab is painted and nothing opens. */
  done?: boolean;
  open?: string | null;
  onOpen?: (key: string | null) => void;
  piece?: PieceActions;
  /** Present while the workout itself is being changed. */
  edit?: EditActions;
  /** The opened stop's place on the page, so the page can bring it into view. */
  frame?: RefObject<View | null>;
}) {
  const { reduceMotion } = useMotion();
  const [turn, setTurn] = useState(0);
  const resting = reduceMotion || open !== null || !!edit || turn >= items.length;
  // Each movement is shown once, one after another; then the page is quiet.
  useEffect(() => {
    if (resting) return undefined;
    const id = setTimeout(() => setTurn(turn + 1), TURN_MS);
    return () => clearTimeout(id);
  }, [resting, turn]);
  return (
    <View>
      {items.map((item, i) => (
        <StopView key={item.key} item={item} index={i} count={items.length} done={done} open={open === item.key} playing={!resting && turn === i}
          onOpen={onOpen} piece={piece} edit={edit} frame={frame} />
      ))}
      {edit ? <AddStop index={items.length} onAdd={edit.onAdd} /> : <TrailEnd index={items.length} done={done} />}
    </View>
  );
}

const side = (index: number): 'left' | 'right' => (index % 2 ? 'right' : 'left');
/** How far each drawing stands from the edge, so the trail wanders instead of zigzagging. */
const inset = (index: number, room: number) => Math.round(((Math.sin(index * 2.4 + 0.7) + 1) / 2) * room);

/** Keeps a range such as 8–10 on one line. */
const unbroken = (text: string) => text.replace(/–/g, '\u2060–\u2060');

function useArt() {
  const { width } = useWindowDimensions();
  const { large } = useThemeText();
  const narrow = width < sp[360] + sp[14];
  return { art: large ? sp[96] : narrow ? sp[112] : sp[120], room: large ? 0 : narrow ? sp[6] : sp[18] };
}

function StopView({ item, index, count, done, open, playing, onOpen, piece, edit, frame }: {
  item: Stop; index: number; count: number; done: boolean; open: boolean; playing: boolean;
  onOpen?: (key: string | null) => void; piece?: PieceActions; edit?: EditActions; frame?: RefObject<View | null>;
}) {
  const { reduceMotion } = useMotion();
  const { art, room } = useArt();
  const { large } = useThemeText();
  const exercise = EXERCISES[item.exerciseId];
  const right = side(index) === 'right';
  const gap = inset(index, room);
  // Neighbours glide to their new place; a stop changing its own shape does not, or its words would stretch.
  const shape = open ? 'open' : edit ? 'edit' : 'shut';
  const last = useRef(shape);
  const steady = last.current === shape;
  useEffect(() => { last.current = shape; }, [shape]);
  const laid = useLaid(`${open}-${open ? item.exerciseId : ''}`);
  const move = useAnimatedStyle(() => ({ transform: open
    ? [{ translateX: (1 - laid.value) * -34 }, { translateY: (1 - laid.value) * 40 }, { rotate: `${(1 - laid.value) * -6}deg` }, { scale: 1 + (1 - laid.value) * 0.05 }]
    : [{ translateX: (1 - laid.value) * 10 }, { translateY: 0 }, { rotate: `${(1 - laid.value) * 2.4}deg` }, { scale: 1 }] }));
  const words = (
    <View style={[styles.words, edit ? styles.wordsEdit : null, right ? styles.wordsRight : null]}>
      <Txt role="bodyStrong" align={right ? 'right' : 'left'}>{exercise.name}</Txt>
      {edit ? (large ? null : <View style={styles.room} />) : <Txt role="small" color={c.inkSoft} align={right ? 'right' : 'left'}>{unbroken(itemSummary(item))}</Txt>}
    </View>
  );
  const drawing = (
    <View style={[styles.art, { width: art }, right ? { marginRight: gap } : { marginLeft: gap }]}>
      <Blot w={art} h={sp[80]} tone={areaPaint(item.exerciseId)} seed={index * 4 + 5} rough={0.16} delay={index * time.stagger} style={styles.wash} />
      <Sketch exerciseId={item.exerciseId} size={art * 0.92} maxHeight={edit ? ROW : sp[96]} playing={playing} style={styles.figure} />
    </View>
  );
  const row = <View style={[styles.row, right ? styles.rowRight : null]}>{drawing}{words}</View>;
  return (
    <View ref={open ? frame : undefined} collapsable={false} style={open ? styles.opened : null}>
      <Reanimated.View layout={steady && !reduceMotion ? GLIDE : undefined}>
        {open || edit ? null : <Way from={side(index)} at={gap + art / 2} sets={item.sets.length} item={item} index={index} done={done} />}
        <Reanimated.View style={move}>
          {open ? <PaperCard seed={index + 7} tilt={index % 2 ? 0.7 : -0.7} rough={2} style={StyleSheet.absoluteFill} /> : null}
          {done ? <View accessible accessibilityLabel={`${exercise.name}, ${itemSummary(item)}`}>{row}</View> : (
            <Tap accessibilityLabel={`${exercise.name}, ${itemSummary(item)}`} accessibilityHint={open ? 'Folds the page away' : 'Shows how to do it and every set'} accessibilityState={{ expanded: open }} aria-expanded={open}
              onPress={() => onOpen?.(open ? null : item.key)}>
              {open ? (
                <View style={styles.head}>
                  <Txt role="title" style={styles.shrink}>{exercise.name}</Txt>
                  <Doodle name="close" size={sp[24]} color={c.pencil} />
                </View>
              ) : row}
            </Tap>
          )}
          {open && piece ? <Piece item={item} actions={piece} /> : null}
          {!open && edit ? (
            <View style={[styles.controls, large ? null : styles.controlsBeside, large ? null : right ? { alignSelf: 'flex-end', right: gap + art + sp[4] } : { left: gap + art + sp[4] }]}>
              <BrushButton variant="icon" icon="up" label={`Move ${exercise.name} earlier`} disabled={index === 0} color={index === 0 ? c.pencilPale : c.ink} onPress={() => edit.onMove(item.key, -1)} />
              <BrushButton variant="icon" icon="down" label={`Move ${exercise.name} later`} disabled={index === count - 1} color={index === count - 1 ? c.pencilPale : c.ink} onPress={() => edit.onMove(item.key, 1)} />
              {count > 1 ? <BrushButton variant="quiet" label="Take out" accessibilityLabel={`Take out ${exercise.name}`} seed={index + 2} color={areaColor(item.exerciseId).deep} onPress={() => edit.onRemove(item.key)} /> : null}
            </View>
          ) : null}
          {open ? <><Slap seed={3} delay={170} style={styles.tapeLeft} /><Slap seed={8} delay={270} style={styles.tapeRight} /></> : null}
        </Reanimated.View>
      </Reanimated.View>
    </View>
  );
}

/** 0 to 1 each time `id` changes: a sheet of paper dropping into its place. */
function useLaid(id: string) {
  const { reduceMotion } = useMotion();
  const laid = useSharedValue(1);
  const last = useRef<string | null>(null);
  useEffect(() => {
    const first = last.current === null && id.startsWith('false');
    last.current = id;
    if (first || reduceMotion) { laid.value = 1; return; }
    laid.value = 0;
    laid.value = withTiming(1, { duration: time.sheet, easing: DECIDED });
  }, [id, reduceMotion, laid]);
  return laid;
}

/** Tape pressed down a moment after the paper lands. */
function Slap({ seed, delay, style }: { seed: number; delay: number; style: object }) {
  const { reduceMotion } = useMotion();
  const down = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { down.value = reduceMotion ? 1 : withDelay(delay, withTiming(1, { duration: 150, easing: Easing.in(Easing.quad) })); }, [delay, down, reduceMotion]);
  const press = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - down.value) * -30 }, { rotate: `${(1 - down.value) * 38 + (seed % 2 ? -9 : 7)}deg` }, { scale: 1 + (1 - down.value) * 0.5 }] }));
  return <Reanimated.View pointerEvents="none" style={[styles.tape, style, press]}><Tape seed={seed} w={sp[72]} /></Reanimated.View>;
}

/** The path from one drawing to the next, dotted in pencil as the page is read, with a dab of paint for each set. */
function Way({ from, at, sets, item, index, done }: { from: 'left' | 'right'; at: number; sets: number; item: Stop; index: number; done: boolean }) {
  const [box, onLayout] = useBox();
  const id = `way${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { art, room } = useArt();
  const { wash, mid, deep } = areaColor(item.exerciseId);
  const w = box.w;
  const h = sp[64];
  const x = (value: number) => (from === 'left' ? value : w - value);
  const end = w - inset(index + 1, room) - art / 2;
  const points: Point[] = [[at, 12], [at + (end - at) * 0.16, 27], [at + (end - at) * 0.4, 32 + jitter(index, 1) * 3], [at + (end - at) * 0.64, 31 + jitter(index, 2) * 3], [at + (end - at) * 0.86, 42], [end, 58]];
  const place = (t: number): Point => { const k = Math.min(points.length - 2, Math.floor(t * (points.length - 1))); const u = t * (points.length - 1) - k; return [points[k][0] + (points[k + 1][0] - points[k][0]) * u, points[k][1] + (points[k + 1][1] - points[k][1]) * u]; };
  const line = smooth(points.map(([px, py]) => [x(px), py] as const));
  return (
    <InViewSensor style={styles.way}>
      {(seen) => (
        <View onLayout={onLayout} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={w || 1} height={h}>
            <Defs><Mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={w || 1} height={h}><InkDraw d={line} color={c.onBrush} width={30} on={seen && w > 0} delay={120 + index * 150} duration={time.turn} /></Mask></Defs>
            {w ? (
              <G mask={`url(#${id})`}>
                <Path d={line} fill="none" stroke={c.pencil} strokeWidth={2.4} strokeLinecap="round" strokeDasharray={[0.5, 7]} />
                {Array.from({ length: sets }, (_, n) => {
                  const [px, py] = place(0.3 + n * 0.095);
                  return <Path key={n} d={blot(13, 13, index * 3 + n + 2, 0.09, 9)} transform={`translate(${x(px) - 6.5} ${py - 6.5})`} fill={done ? mid : wash} stroke={done ? deep : mid} strokeWidth={1.3} />;
                })}
              </G>
            ) : null}
          </Svg>
        </View>
      )}
    </InViewSensor>
  );
}

/** Where the trail stops, marked the way a map marks a place. */
function TrailEnd({ index, done }: { index: number; done: boolean }) {
  const { art, room } = useArt();
  const right = side(index) === 'right';
  const gap = inset(index, room) + art / 2 - sp[36] / 2;
  return (
    <View style={[styles.end, right ? styles.rowRight : null, right ? { paddingRight: gap } : { paddingLeft: gap }]}>
      <InViewSensor>
        {(seen) => (
          <Svg width={sp[36]} height={sp[36]}>
            <InkDraw d="M9 10C14 15 21 21 27 28" color={c.ink} width={2.6} on={seen} delay={500} duration={160} />
            <InkDraw d="M27 9C21 15 14 21 8 28" color={c.ink} width={2.6} on={seen} delay={680} duration={160} />
          </Svg>
        )}
      </InViewSensor>
      <Txt role="handSmall" color={c.pencil} style={styles.shrink}>{done ? 'All done.' : 'Then you’re done.'}</Txt>
    </View>
  );
}

/** The next stop, not drawn yet. */
function AddStop({ index, onAdd }: { index: number; onAdd: () => void }) {
  const { art, room } = useArt();
  const right = side(index) === 'right';
  const gap = inset(index, room);
  return (
    <Tap accessibilityLabel="Add a movement" onPress={onAdd} style={[styles.row, right ? styles.rowRight : null]}>
      <View style={[styles.art, styles.addArt, { width: art }, right ? { marginRight: gap } : { marginLeft: gap }]}>
        <Svg width={sp[80]} height={sp[72]}><G transform="translate(4 4)"><Path d={wobbleCircle(72, 62, 4, 1)} fill="none" stroke={c.pencil} strokeWidth={2} strokeDasharray={[7, 7]} strokeLinecap="round" /></G></Svg>
        <View style={styles.plus}><Doodle name="plus" size={sp[32]} /></View>
      </View>
      <View style={[styles.words, right ? styles.wordsRight : null]}><Txt role="bodyStrong" align={right ? 'right' : 'left'}>Add a movement</Txt></View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[10] },
  rowRight: { flexDirection: 'row-reverse' },
  art: { alignSelf: 'stretch', minHeight: ROW, alignItems: 'center', justifyContent: 'flex-end' },
  wash: { position: 'absolute', bottom: -sp[2] },
  /** Taller than its row: heads reach up into the space the stop before leaves on this side. */
  figure: { position: 'absolute', bottom: 0 },
  words: { flex: 1, paddingVertical: sp[4] },
  wordsRight: { paddingLeft: sp[4] },
  wordsEdit: { alignSelf: 'stretch', justifyContent: 'flex-end' },
  room: { minHeight: size.target },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  controlsBeside: { position: 'absolute', bottom: 0 },
  way: { position: 'absolute', left: 0, right: 0, bottom: -sp[32], minHeight: sp[64] },
  opened: { marginHorizontal: -sp[8], marginTop: sp[20], marginBottom: sp[12] },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[2], paddingLeft: sp[16], paddingRight: sp[12], paddingTop: sp[18] },
  shrink: { flexShrink: 1 },
  tape: { position: 'absolute', top: -sp[10] },
  tapeLeft: { left: sp[14] },
  tapeRight: { right: sp[14] },
  end: { flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingTop: sp[18] },
  addArt: { justifyContent: 'center' },
  plus: { position: 'absolute' },
});
