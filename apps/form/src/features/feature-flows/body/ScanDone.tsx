// Set filmed: the finish belongs to the lifter. One thread runs through every rep they have just done, in the reps' own
// shapes; the count climbs as it passes. The bar goes back on its hooks, the paper figure steps clear, dips and rises
// onto its toes, and the whole set goes up with its hands like bunting while the sun comes up behind. Then it is still.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { ConfirmSheet, T, useFlowEnv } from '../kit';
import { threadLength, threadPath, type Pt } from './motion';
import {
  cheer, CHEER_X, clamp01, easeInOut, easeOut, FILM, FILM_LINE, foldRig, HELD_AT, HOLDING, RACKED_BAR, REPS, repShape, standAt, stepClear,
  through, type LiftFrame,
} from './scanModel';
import type { RoomLayout } from './scanLayout';
import { Bump, LifterLayer, Plate, Room, Sun } from './ScanStage';
import { Pill, SampleNote, TopRow, useClock, useStepName, Words } from './ScanParts';
import { scan } from './scan.tokens';
import { body } from './tokens';

const M = scan.motion;
const G_ = scan.garland;
const RACK_MS = 420;
const THREAD_FROM = 160;
const AWAY_FROM = RACK_MS + 160;
const CHEER_FROM = Math.max(AWAY_FROM + M.stepAwayMs, THREAD_FROM + M.threadMs - 60);
/** The thread leaves the floor with the hands: from the bottom of the dip to the top of the rise. */
const LIFT_FROM = CHEER_FROM + M.riseMs * 0.3;
const LIFT_MS = M.riseMs * 0.36;
const END = LIFT_FROM + LIFT_MS + M.swayMs;

export function ScanDone({ layout, reps, lastPose, onReview, onAgain, onClose }: {
  layout: RoomLayout; reps: number; lastPose: RefObject<LiftFrame | null>; onReview: () => void; onAgain: () => void; onClose: () => void;
}) {
  const reduce = useReduceMotion();
  const { gutter, compact, large } = useFlowEnv();
  const [shown, setShown] = useState(reduce ? reps : 0);
  const [risen, setRisen] = useState(reduce);
  const [asking, setAsking] = useState(false);
  const [deleted, setDeleted] = useState(false);
  useStepName(deleted ? 'Film deleted' : `Set filmed. ${reps} reps.`);
  const { tall } = layout;
  const head = tall ? scan.words.finish : scan.words.finishShort;
  const sub = tall ? scan.words.sub : scan.words.subShort;
  const onRise = useCallback(() => { setRisen(true); haptic('success'); }, []);
  const noun = reps === 1 ? 'rep' : 'reps';
  const climbing = shown === 1 ? 'rep' : 'reps';

  return (
    <View testID="scan-done" style={styles.fill}>
      <Room layout={layout} sun={<Sun layout={layout} notch={reps} done={risen} />} />
      <DoneScene layout={layout} gutter={gutter} reps={reps} deleted={deleted} from={lastPose} onCount={setShown} onRise={onRise} />

      <View style={[styles.top, { top: layout.wordsTop - scan.room.topRow - scan.room.wordsGap }]}>
        <TopRow onClose={onClose} closeLabel="Close"><View style={styles.fill} /><SampleNote /></TopRow>
      </View>
      <View style={[styles.words, { top: layout.wordsTop, paddingHorizontal: gutter }]}>
        {deleted ? (
          <>
            <Words size={head.size} line={head.line} role="sectionTitle" accessibilityRole="header" accessibilityLiveRegion="polite">Film deleted</Words>
            <Words size={sub.size} line={sub.line} role="body">Your set still counts.</Words>
          </>
        ) : (
          <>
            <View style={styles.countRow} accessible accessibilityRole="header" accessibilityLabel={`${reps} ${noun} filmed`} testID="scan-done-title">
              <Bump playKey={shown} soft><Words size={head.size} line={head.line} role="sectionTitle" style={styles.tabular}>{shown}</Words></Bump>
              <Words size={head.size} line={head.line} role="sectionTitle">{`${climbing} filmed`}</Words>
            </View>
            <Words size={sub.size} line={sub.line} role="body">{large && !tall ? 'Your replay is ready.' : `Set ${FILM.set} done. Your replay is ready.`}</Words>
          </>
        )}
      </View>

      <View style={[styles.controls, { bottom: layout.controlsBottom - scan.gap.tight, paddingHorizontal: gutter }]}>
        {deleted ? (
          <>
            <Pill label="Film it again" onPress={onAgain} testID="scan-again" />
            <Pill kind="bare" label="Back to form review" onPress={onClose} testID="scan-back" />
          </>
        ) : (
          <>
            <Pill label="See your replay" onPress={onReview} testID="scan-review" />
            <View style={styles.row}>
              <Pill kind="bare" label="Film it again" onPress={onAgain} cap={compact ? scan.words.pairCap : undefined} testID="scan-again" style={styles.half} />
              <Pill kind="bare" label="Delete film" calm onPress={() => setAsking(true)} cap={compact ? scan.words.pairCap : undefined} testID="scan-delete" style={styles.half} />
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

const lerp = (from: number, to: number, u: number) => from + (to - from) * u;
const SHAPES: number[][] = [];
const shapeOf = (rep: number) => { SHAPES[rep] ??= repShape(rep, 28); return SHAPES[rep]; };

type Garland = Readonly<{ line: Pt[]; bowls: readonly { d: string; x: number; y: number }[]; ends: readonly number[]; length: number }>;

/**
 * The set on one thread. At `lift` 0 it lies on the floor (`up` takes it from the row that filming filled to clear of
 * the buttons); at 1 it hangs across the
 * whole room from the lifter's raised hand. Each bowl keeps its rep's shape all the way.
 */
function garland(layout: RoomLayout, gutter: number, reps: number, up: number, lift: number, hop: (rep: number) => number, sway: (rep: number) => number): Garland {
  const { width: W, tall, ox, oy, k } = layout;
  const S = scan.strip;
  const slot = (W - gutter * 2) / REPS.length;
  // A short set keeps its bowls bowl-shaped and hangs them in the middle, instead of stretching one across the room.
  const wide = (W * 0.98) / Math.max(reps, G_.fewest);
  const start = (W - wide * reps) / 2;
  const heldX = ox + HELD_AT[0] * k;
  const heldY = oy + HELD_AT[1] * k;
  const high = (x: number) => heldY + G_.sag * ((x - heldX) / (W / 2)) ** 2;
  const rest = layout.feetY + scan.garland.restDrop;
  const floor = lerp(layout.stripTop + S.inset, rest, up);
  const restDeep = layout.height - layout.controlsBottom - scan.room.controls.height - scan.room.controls.quietHeight - rest - scan.garland.restDrop;
  const lying = lerp(layout.stripHeight - S.inset * 2, restDeep, up);
  const line: Pt[] = [[-G_.off, lerp(floor, high(-G_.off), lift)]];
  const ends: number[] = [];
  let length = 0;
  const bowls = Array.from({ length: reps }, (_, rep) => {
    const from = lerp(gutter + slot * rep + S.padX, start + wide * (rep + 0.07), lift);
    const across = lerp(slot - S.padX * 2, wide * 0.86, lift);
    const deep = lerp(lying, G_.deep[tall ? 'tall' : 'short'], lift);
    const shape = shapeOf(rep);
    const points = shape.map((depth, i): Pt => {
      const x = from + (across * i) / (shape.length - 1);
      return [x + sway(rep) * depth, lerp(floor, high(x), lift) - hop(rep) + depth * deep];
    });
    length += threadLength([line[line.length - 1], ...points]);
    ends.push(length);
    line.push(...points);
    return { d: `${threadPath(points)}Z`, x: from + across / 2 + sway(rep) * 0.4, y: points[0][1] + deep * 0.5 };
  });
  const out: Pt = [W + G_.off, lerp(floor, high(W + G_.off), lift)];
  length += threadLength([line[line.length - 1], out]);
  line.push(out);
  return { line, bowls, ends, length };
}

function DoneScene({ layout, gutter, reps, deleted, from, onCount, onRise }: {
  layout: RoomLayout; gutter: number; reps: number; deleted: boolean; from: RefObject<LiftFrame | null>; onCount: (shown: number) => void; onRise: () => void;
}) {
  const reduce = useReduceMotion();
  const [running, setRunning] = useState(!reduce);
  const clockMs = useClock(running);
  const ms = running ? clockMs : END;
  const start = useRef(from.current ?? HOLDING);
  /** Straight from filming the bowls are already full; opened on its own, the thread fills them as it goes. */
  const filled = useRef(from.current !== null);

  // The bar goes back onto its hooks first; the hands leave it only when it is there.
  const settle = easeInOut(through(ms, 0, RACK_MS));
  const cheering = through(ms, CHEER_FROM, M.riseMs);
  const away = through(ms, AWAY_FROM, M.stepAwayMs);
  const solved = cheering > 0 ? cheer(cheering) : away > 0 ? stepClear(away) : foldRig(start.current.solved, HOLDING.solved, settle);
  const rack = easeInOut(clamp01((ms - RACK_MS * 0.6) / RACK_MS));
  const bar: [number, number] = [
    lerp(start.current.bar[0], HOLDING.bar[0], settle),
    lerp(start.current.bar[1], HOLDING.bar[1], settle) + (RACKED_BAR[1] - HOLDING.bar[1]) * rack,
  ];

  const calm = useDrop(deleted, reduce);
  const pen = through(ms, THREAD_FROM, M.threadMs);
  const rise = through(ms, LIFT_FROM, LIFT_MS);
  const lift = (rise < 1 ? easeOut(rise) : 1) * (1 - calm);
  const settling = through(ms, LIFT_FROM + LIFT_MS * 0.7, M.swayMs);
  const swing = settling > 0 && settling < 1 ? (1 - settling) ** 2 : 0;
  // While the thread passes, each bowl gives a small hop; once it hangs, the bowls swing out and come to rest.
  const passing = (rep: number) => (pen > 0 && pen < 1 ? Math.sin(Math.PI * clamp01((pen * (reps + 0.6) - rep) / 1.1)) : 0);
  const set = garland(layout, gutter, reps, filled.current ? easeInOut(through(ms, 0, THREAD_FROM)) : 1, lift, (rep) => G_.hop * passing(rep), (rep) => G_.sway * swing * Math.sin(settling * 15 + rep * 0.7));
  const drawn = set.length * pen;

  const count = pen >= 1 ? reps : set.ends.filter((end) => drawn >= end - 2).length;
  useEffect(() => { onCount(count); }, [count, onCount]);
  const up = ms >= LIFT_FROM;
  useEffect(() => { if (up) onRise(); }, [onRise, up]);
  useEffect(() => { if (clockMs >= END) setRunning(false); }, [clockMs]);

  const { k, ox, oy } = layout;
  const d = useMemo(() => threadPath(set.line), [set.line]);
  const dash = `${set.length + 20} ${set.length + 20}`;
  const offset = pen >= 1 ? 0 : (set.length + 20) * (1 - pen);
  return (
    <LifterLayer layout={layout} solved={calm > 0 ? foldRig(solved, standAt(CHEER_X), calm) : solved}
      label={deleted ? 'The paper figure stands by the bar.' : `The paper figure stands tall with both arms up, holding a thread with ${reps} ${reps === 1 ? 'bowl' : 'bowls'} on it, one for each rep you did.`}
      behind={(
        <>
          <Plate at={bar} />
          {calm < 1 ? (
            <G transform={`scale(${1 / k}) translate(${-ox} ${-oy})`} opacity={1 - calm}>
              {set.bowls.map((bowl, rep) => (filled.current || drawn >= set.ends[rep] - 2 || pen >= 1 ? <Path key={REPS[rep].id} d={bowl.d} fill={scan.color.sun} /> : null))}
              <Path d={d} fill="none" stroke={scan.color.cut} strokeWidth={G_.cased} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} strokeDashoffset={offset} />
              <Path d={d} fill="none" stroke={scan.color.thread} strokeWidth={G_.line} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} strokeDashoffset={offset} />
              {set.bowls.map((bowl, rep) => (
                <SvgText key={REPS[rep].id} x={bowl.x} y={bowl.y} fontSize={G_.number} fontFamily={body.font.numeral} textAnchor="middle" fill={scan.color.ink}>{rep + 1}</SvgText>
              ))}
            </G>
          ) : null}
        </>
      )}
      front={ms < RACK_MS ? <Circle cx={bar[0]} cy={bar[1]} r={3.8} fill={scan.color.thread} stroke={scan.color.cut} strokeWidth={scan.line.cut} /> : null} />
  );
}

/** Runs 0 to 1 once `on` turns true: the arms come down and the thread goes back to the floor. */
function useDrop(on: boolean, reduce: boolean): number {
  const ms = useClock(on && !reduce);
  return on ? (reduce ? 1 : easeInOut(through(ms, 0, M.stepMs))) : 0;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  top: { position: 'absolute', left: 0, right: 0 },
  words: { position: 'absolute', left: 0, right: 0, gap: scan.gap.hair, pointerEvents: 'none' },
  countRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: scan.gap.tight },
  tabular: { fontVariant: ['tabular-nums'] },
  controls: { position: 'absolute', left: 0, right: 0, gap: scan.gap.hair },
  row: { flexDirection: 'row', gap: scan.gap.tight },
  half: { flex: 1, minWidth: 0, paddingHorizontal: scan.gap.hair },
});
