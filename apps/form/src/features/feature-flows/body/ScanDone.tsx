// Set filmed: the finish belongs to the lifter. The reps they have just done are drawn once more, one after another,
// as a single line right across the room behind them; the count climbs with the pen; the bar goes back on its hooks
// and the paper figure rises onto its toes with both arms up, in front of the sun their reps lifted. Then it is still.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import { Circle, G, Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { ConfirmSheet, T, useFlowEnv } from '../kit';
import { threadLength, type Pt } from './motion';
import {
  cheer, clamp01, easeInOut, easeOut, FILM, FILM_LINE, foldRig, HOLDING, RACKED_BAR, repShape, standAt, ANKLE, through, type LiftFrame,
} from './scanModel';
import type { RoomLayout } from './scanLayout';
import { Bump, LifterLayer, Plate, Room, Sun } from './ScanStage';
import { Pill, SampleNote, TopRow, useClock, useStepName, Words } from './ScanParts';
import { scan } from './scan.tokens';

const M = scan.motion;
const RACK_MS = 420;
const DRAW_FROM = 260;
const CHEER_FROM = DRAW_FROM + M.flourishMs * 0.62;
const END = CHEER_FROM + M.riseMs + 200;

export function ScanDone({ layout, reps, lastPose, onReview, onAgain, onClose }: {
  layout: RoomLayout; reps: number; lastPose: RefObject<LiftFrame | null>; onReview: () => void; onAgain: () => void; onClose: () => void;
}) {
  const reduce = useReduceMotion();
  const { gutter } = useFlowEnv();
  const [shown, setShown] = useState(reduce ? reps : 0);
  const [risen, setRisen] = useState(reduce);
  const [asking, setAsking] = useState(false);
  const [deleted, setDeleted] = useState(false);
  useStepName(deleted ? 'Film deleted' : `Set filmed. ${reps} reps.`);
  const { tall } = layout;
  const head = tall ? scan.words.finish : scan.words.finishShort;
  const check = tall ? scan.words.check : scan.words.checkShort;
  const onRise = useCallback(() => { setRisen(true); haptic('success'); }, []);
  const noun = reps === 1 ? 'rep' : 'reps';

  return (
    <View testID="scan-done" style={styles.fill}>
      <Room layout={layout} sun={<Sun layout={layout} notch={reps} done={risen} />} />
      <DoneScene layout={layout} reps={reps} deleted={deleted} from={lastPose} onCount={setShown} onRise={onRise} />

      <View style={[styles.top, { top: layout.wordsTop - scan.room.topRow - scan.room.wordsGap }]}>
        <TopRow onClose={onClose} closeLabel="Close"><View style={styles.fill} /><SampleNote /></TopRow>
      </View>
      <View style={[styles.words, { top: layout.wordsTop, paddingHorizontal: gutter }]}>
        {deleted ? (
          <>
            <Words size={head.size} line={head.line} role="sectionTitle" accessibilityRole="header" accessibilityLiveRegion="polite">Film deleted</Words>
            <Words size={check.size} line={check.line} role="body" tone="secondary">Your set still counts.</Words>
          </>
        ) : (
          <>
            <View style={styles.countRow} accessible accessibilityRole="header" accessibilityLabel={`${reps} ${noun} filmed`} testID="scan-done-title">
              <Bump playKey={shown}><Words size={head.size} line={head.line} role="sectionTitle" style={styles.tabular}>{shown}</Words></Bump>
              <Words size={head.size} line={head.line} role="sectionTitle">{`${noun} filmed`}</Words>
            </View>
            <Words size={check.size} line={check.line} role="body" style={styles.sub}>{`Set ${FILM.set} done. Your replay is ready.`}</Words>
          </>
        )}
      </View>

      <View style={[styles.controls, { bottom: layout.controlsBottom - scan.gap.tight, paddingHorizontal: gutter }]}>
        {deleted ? (
          <>
            <Pill label="Film it again" onPress={onAgain} testID="scan-again" />
            <Pill kind="bare" label="Back to Body" onPress={onClose} testID="scan-back" />
          </>
        ) : (
          <>
            <Pill label="See your replay" onPress={onReview} testID="scan-review" />
            <View style={styles.row}>
              <Pill kind="bare" label="Film it again" onPress={onAgain} testID="scan-again" style={styles.half} />
              <Pill kind="bare" label="Delete this film" danger onPress={() => setAsking(true)} testID="scan-delete" style={styles.half} />
            </View>
          </>
        )}
      </View>

      {asking ? (
        <ConfirmSheet testID="scan-delete-sheet" title="Delete this film?" confirmLabel="Delete the film" cancelLabel="Keep it"
          summary={<><T role="bodyStrong">{FILM.exercise}</T><T role="meta" tone="secondary">{`${FILM_LINE} · ${reps} ${noun}`}</T></>}
          text="The film and its replay go for good. The set itself still counts." onCancel={() => setAsking(false)}
          onConfirm={() => { setAsking(false); setDeleted(true); }} />
      ) : null}
    </View>
  );
}

/** The set as one line: level, a valley per rep in that rep's own shape, then a loop off the right edge. */
function flourish(layout: RoomLayout, reps: number) {
  const { width: W, k, oy, tall } = layout;
  const top = oy + 112 * k;
  const deep = scan.flourish.depth[tall ? 'tall' : 'short'];
  const from = W * 0.03;
  const slot = (W * 0.94) / reps;
  const points: Pt[] = [[-12, top - 10], [from - slot * 0.02, top]];
  const ends: number[] = [];
  let length = threadLength(points);
  for (let rep = 0; rep < reps; rep += 1) {
    const shape = repShape(rep, 40);
    const last = points.length - 1;
    shape.forEach((depth, i) => points.push([from + slot * (rep + 0.04 + (i / 40) * 0.92), top + depth * deep]));
    length += threadLength(points.slice(last));
    ends.push(length);
  }
  const [x, y] = points[points.length - 1];
  points.push([x + W * 0.05, y - deep * 0.16], [W + 14, y - deep * 0.5]);
  length += threadLength(points.slice(-3));
  // Corners are eased into curves so the whole thing reads as one stroke of a pen.
  const d = points.map(([px, py], i) => {
    if (i === 0) return `M${px.toFixed(1)} ${py.toFixed(1)}`;
    const [qx, qy] = points[i - 1];
    return `Q${qx.toFixed(1)} ${qy.toFixed(1)} ${((px + qx) / 2).toFixed(1)} ${((py + qy) / 2).toFixed(1)}`;
  }).join('');
  return { d, length, ends };
}

function DoneScene({ layout, reps, deleted, from, onCount, onRise }: {
  layout: RoomLayout; reps: number; deleted: boolean; from: RefObject<LiftFrame | null>; onCount: (shown: number) => void; onRise: () => void;
}) {
  const reduce = useReduceMotion();
  const [running, setRunning] = useState(!reduce);
  const clockMs = useClock(running);
  const ms = running ? clockMs : END;
  const start = useRef(from.current ?? HOLDING);
  const line = useMemo(() => flourish(layout, reps), [layout, reps]);

  const drawn = line.length * easeOutSoft(through(ms, DRAW_FROM, M.flourishMs));
  const count = reduce ? reps : line.ends.filter((end) => drawn >= end - 1).length;
  useEffect(() => { onCount(count); }, [count, onCount]);
  const up = ms >= CHEER_FROM + M.riseMs * 0.28;
  useEffect(() => { if (up) onRise(); }, [onRise, up]);
  useEffect(() => { if (clockMs >= END) setRunning(false); }, [clockMs]);

  // The bar goes back onto its hooks first; the hands leave it only when it is there.
  const settle = easeInOut(through(ms, 0, RACK_MS));
  const cheering = through(ms, CHEER_FROM, M.riseMs);
  const solved = cheering > 0 ? cheer(cheering) : foldRig(start.current.solved, HOLDING.solved, settle);
  const rack = easeInOut(clamp01((ms - RACK_MS * 0.6) / RACK_MS));
  const bar: [number, number] = [
    start.current.bar[0] + (HOLDING.bar[0] - start.current.bar[0]) * settle,
    start.current.bar[1] + (HOLDING.bar[1] - start.current.bar[1]) * settle + (RACKED_BAR[1] - HOLDING.bar[1]) * rack,
  ];
  const calm = useDrop(deleted, reduce);
  const { k, ox, oy } = layout;
  return (
    <LifterLayer layout={layout} solved={calm > 0 ? foldRig(solved, standAt(ANKLE[0]), calm) : solved}
      label={deleted ? 'The paper figure stands by the bar.' : 'The paper figure stands tall with both arms up. The line behind it is your set, one dip for each rep.'}
      behind={calm < 1 ? (
        <G transform={`scale(${1 / k}) translate(${-ox} ${-oy})`}>
          {[{ width: scan.flourish.under, color: scan.color.cut }, { width: scan.flourish.line, color: scan.color.thread }].map((stroke) => (
            <Path key={stroke.width} d={line.d} fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray={`${line.length + 40} ${line.length + 40}`} strokeDashoffset={(line.length + 40) * (1 - (drawn / line.length) * (1 - calm))} />
          ))}
        </G>
      ) : null}
      front={<><Plate at={bar} /><Circle cx={bar[0]} cy={bar[1]} r={3.4} fill={scan.color.thread} stroke={scan.color.cut} strokeWidth={scan.line.cut} /></>} />
  );
}

const easeOutSoft = (u: number) => 0.5 * u + 0.5 * easeOut(u);

/** Runs 0 to 1 once `on` turns true: the arms come down and the line is wound back in. */
function useDrop(on: boolean, reduce: boolean): number {
  const ms = useClock(on && !reduce);
  return on ? (reduce ? 1 : easeInOut(through(ms, 0, M.stepMs))) : 0;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  top: { position: 'absolute', left: 0, right: 0 },
  words: { position: 'absolute', left: 0, right: 0, gap: scan.gap.hair, pointerEvents: 'none' },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: scan.gap.tight },
  sub: { maxWidth: scan.words.finishSub },
  tabular: { fontVariant: ['tabular-nums'] },
  controls: { position: 'absolute', left: 0, right: 0, gap: scan.gap.hair },
  row: { flexDirection: 'row', gap: scan.gap.tight },
  half: { flex: 1, minWidth: 0, paddingHorizontal: scan.gap.hair },
});
