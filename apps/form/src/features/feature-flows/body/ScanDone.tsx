// Set filmed. The bar goes back, the lifter steps clear, breathes out and stands tall, and the set they have just done
// is printed across the wall as one line: every rep in its own shape, drawn once from left to right. Warm light opens
// out behind it as the line is completed, and a low sun comes up. Then everything is still. The words are there from
// the first frame, and the film is already where the review will find it, whichever way the person leaves.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { Thread, threadPath, usePen, type Pt } from './motion';
import type { LastPose } from './ScanLive';
import { FILM, FILM_LINE, finishPose, FINISH_POSE_MS, HOLDING, putBack, putBackMs, REPS, repShape, repsText } from './scanModel';
import type { RoomLayout } from './scanLayout';
import { BarEnd, LifterLayer, Plate, Room } from './ScanStage';
import { Caption, Pill, SampleNote, Sheet, TopRow, useClock, useStepName, Words } from './ScanParts';
import { scan } from './scan.tokens';

const M = scan.motion;
const P = scan.print;
const AMOUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

export function ScanDone({ layout, reps, lastPose, onReview, onAnother, onClose, onDeleted }: {
  layout: RoomLayout; reps: number; lastPose: RefObject<LastPose | null>; onReview: () => void; onAnother: () => void; onClose: () => void; onDeleted: () => void;
}) {
  const { compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const [asking, setAsking] = useState(false);
  const [gone, setGone] = useState(false);
  // The sun starts low, where filming left it, and rises from there.
  const [risen, setRisen] = useState(reduce);
  useEffect(() => { setRisen(true); }, []);
  const { size, tall, gutter, wordsTop } = layout;
  const [wordsHeight, setWordsHeight] = useState<number>(scan.caption.box[size]);
  const count = reps >= REPS.length ? `All ${AMOUNT[reps] ?? reps}.` : `${repsText(reps)}.`;
  const title = gone ? ['Film deleted.'] : tall ? ['Well done.', count] : [`Well done. ${count}`];
  useStepName(gone ? 'Film deleted' : `Well done. ${count} Your replay is ready.`);
  const cap = compact ? scan.words.pairCap : undefined;
  const sub = scan.words.sub[size];

  // One light touch when the line has been drawn to its end.
  useEffect(() => {
    if (reduce) return undefined;
    const timer = setTimeout(() => haptic('light'), M.printMs);
    return () => clearTimeout(timer);
  }, [reduce]);

  return (
    <View testID="scan-done" style={styles.fill}>
      <Room layout={layout} risen={risen && !gone} />
      <Print layout={layout} top={wordsTop + wordsHeight} reps={reps} gone={gone} />
      <DoneFigure layout={layout} from={lastPose} />

      <View style={[styles.top, { top: wordsTop - scan.room.topRow - scan.room.wordsGap }]}>
        <TopRow onClose={onClose} closeLabel="Close"><View style={styles.fill} /><SampleNote /></TopRow>
      </View>
      <View style={[styles.words, { top: wordsTop, left: gutter, right: gutter }]} onLayout={(event) => setWordsHeight(event.nativeEvent.layout.height)}>
        <Caption lines={title} width={layout.width - gutter * 2} height={scan.caption.finish[size]} testID="scan-done-title" />
        <Words size={sub.size} line={sub.line} role="body" testID="scan-done-sub">{gone ? 'You still did the set.' : 'Your replay is ready.'}</Words>
      </View>

      <View style={[styles.controls, { bottom: layout.controlsBottom - scan.gap.tight, left: gutter, right: gutter }]}>
        {gone ? (
          <>
            <Pill label="Film another set" onPress={onAnother} testID="scan-again" />
            <Pill kind="bare" label="Back to form review" onPress={onClose} testID="scan-back" />
          </>
        ) : (
          <>
            <Pill label="See your replay" onPress={onReview} testID="scan-review" />
            <View style={styles.row}>
              <Pill kind="bare" label="Film another set" onPress={onAnother} cap={cap} testID="scan-again" style={styles.share} />
              <Pill kind="bare" label={compact ? 'Delete' : 'Delete film'} accessibilityLabel="Delete this film" calm onPress={() => setAsking(true)} cap={cap} testID="scan-delete" style={styles.share} />
            </View>
          </>
        )}
      </View>

      {asking ? (
        <Sheet testID="scan-delete-sheet" title="Delete this film?" closeLabel="Keep the film" onClose={() => setAsking(false)}
          footer={(
            <View style={styles.sheetActions}>
              <Pill kind="danger" label="Delete the film" onPress={() => { setAsking(false); setGone(true); onDeleted(); }} testID="scan-delete-sheet-confirm" />
              <Pill kind="quiet" label="Keep it" onPress={() => setAsking(false)} testID="scan-delete-sheet-cancel" />
            </View>
          )}>
          <T role="bodyStrong">{`${FILM.exercise} · ${FILM_LINE} · ${repsText(reps)}`}</T>
          <T>The film and its replay are removed from your phone. This can’t be undone.</T>
        </Sheet>
      ) : null}
    </View>
  );
}

/* ---------------- the printed line ---------------- */

type Printed = Readonly<{ line: string; length: number; washes: readonly string[]; centres: readonly number[]; along: readonly number[]; across: readonly number[] }>;

/** The whole set as one thread from edge to edge: flat between the reps, and each rep's own depth and pace within it. */
function printed(width: number, deep: number, reps: number): Printed {
  // A short set keeps its curves the shape they had, in the middle of the page, instead of stretching across it.
  const slot = width / Math.max(reps, P.widest);
  const start = (width - slot * reps) / 2;
  const points: Pt[] = [[-P.off, P.line]];
  const washes: string[] = [];
  const centres: number[] = [];
  for (let rep = 0; rep < reps; rep += 1) {
    const shape = repShape(rep);
    const from = start + slot * (rep + P.padShare);
    const wide = slot * (1 - P.padShare * 2);
    const curve = shape.map((depth, i): Pt => [from + (wide * i) / (shape.length - 1), P.line + depth * deep]);
    points.push(...curve);
    washes.push(`${threadPath(curve)}Z`);
    centres.push(from + wide / 2);
  }
  points.push([width + P.off, P.line]);
  // Where the pen is across the page for how far along the line it has come, so that the tint keeps pace with it.
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = lengths[lengths.length - 1];
  return { line: threadPath(points), length, washes, centres, along: lengths.map((value) => value / length), across: points.map(([x]) => Math.max(0, x)) };
}

function Print({ layout, top, reps, gone }: { layout: RoomLayout; top: number; reps: number; gone: boolean }) {
  const reduce = useReduceMotion();
  const { width, size, feetY, k } = layout;
  // As deep as the space between the words and the lifter's head allows.
  const from = top + scan.room.clearance;
  const deep = Math.max(0, Math.min(P.deep[size], feetY - scan.room.headU * k - scan.room.clearance - from - P.line * 2));
  const height = deep + P.line * 3;
  const print = useMemo(() => printed(width, deep, reps), [deep, reps, width]);
  const drawn = usePen({ durationMs: M.printMs, delayMs: M.fadeMs / 2 });
  const { along, across } = print;
  const reveal = useAnimatedStyle(() => ({ width: interpolate(drawn.value, along as number[], across as number[]) }));
  const there = useSharedValue(1);
  useEffect(() => { const to = gone ? 0 : 1; there.value = reduce ? to : withTiming(to, { duration: M.fadeMs }); }, [gone, reduce, there]);
  const present = useAnimatedStyle(() => ({ opacity: there.value }));
  const number = { fontSize: P.number[size], lineHeight: P.numberLine[size] };
  return (
    <Reanimated.View style={[styles.print, { top: from, height }, present]} testID="scan-print" accessible={!gone} accessibilityRole="image"
      accessibilityElementsHidden={gone} accessibilityLabel={`Your set as one line, with ${reps === 1 ? 'one curve for the rep' : `${reps} curves, one for each rep`} you did.`}>
      <Reanimated.View style={[styles.printReveal, { height }, reveal]}>
        <View style={{ width, height }}>
          <Svg width={width} height={height}>{print.washes.map((d) => <Path key={d} d={d} fill={scan.color.wash} />)}</Svg>
          {print.centres.map((x, index) => (
            <View key={x} style={[styles.printNumber, { left: x - width / 2, width, top: P.line + deep * P.numberAt - P.numberLine[size] / 2 }]}>
              <T fixed role="bodyStrong" style={number}>{index + 1}</T>
            </View>
          ))}
        </View>
      </Reanimated.View>
      <View style={styles.layer}>
        <Svg width={width} height={height}><Thread drawn={drawn} length={print.length} d={print.line} stroke={scan.color.thread} strokeWidth={P.line} /></Svg>
      </View>
    </Reanimated.View>
  );
}

/* ---------------- the lifter ---------------- */

function DoneFigure({ layout, from }: { layout: RoomLayout; from: RefObject<LastPose | null> }) {
  const reduce = useReduceMotion();
  // Straight from filming, the bar is already on its way back; opened on its own, it starts on its way to the hooks.
  const [start] = useState<LastPose>(() => from.current ?? { from: HOLDING, ms: putBackMs(HOLDING) - M.rackMs });
  const rackedAt = Math.max(0, putBackMs(start.from) - start.ms);
  const end = rackedAt + FINISH_POSE_MS;
  const finished = useRef(false);
  const [running, setRunning] = useState(!reduce);
  const clockMs = useClock(running);
  const ms = running ? Math.min(end, clockMs) : end;
  useEffect(() => { if (clockMs >= end && !finished.current) { finished.current = true; setRunning(false); } }, [clockMs, end]);
  const back = putBack(start.from, start.ms + Math.min(ms, rackedAt));
  const solved = ms < rackedAt ? back.solved : finishPose(ms - rackedAt);
  return (
    <LifterLayer layout={layout} solved={solved} label="The bar is back on the stand. The paper figure steps clear and stands tall."
      behind={<Plate at={back.bar} />} front={<BarEnd at={back.bar} />} />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  top: { position: 'absolute', left: 0, right: 0 },
  words: { position: 'absolute', gap: scan.gap.hair, pointerEvents: 'none' },
  print: { position: 'absolute', left: 0, right: 0, pointerEvents: 'none' },
  printReveal: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  printNumber: { position: 'absolute', alignItems: 'center' },
  controls: { position: 'absolute', gap: scan.gap.hair },
  row: { flexDirection: 'row', gap: scan.gap.tight },
  share: { flexGrow: 1, flexShrink: 1, minWidth: 0, paddingHorizontal: scan.gap.hair },
  sheetActions: { gap: scan.sheet.tight },
});
