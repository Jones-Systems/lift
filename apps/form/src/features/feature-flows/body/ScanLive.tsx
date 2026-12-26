// Filming: the set at its true speed. Three things read from across the room: the count, carried up by the sun one
// notch per finished rep; the bar's own line, drawn as it travels; and five bowls along the floor that fill as each
// rep's shape is drawn into them. While someone is lifting the app only counts and is kind; anything about how a rep
// went waits for the replay.
import { memo, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import {
  cachedRep, clock, FILM, liftFrame, REP_WORDS, repDepth, REPS, repShape, setMoment, SET_MS, type LiftFrame,
} from './scanModel';
import type { RoomLayout } from './scanLayout';
import { partStart } from './reviewModel';
import { ScanHelp, type HelpView } from './ScanHelp';
import { Bump, LifterLayer, Plate, Room, Sun } from './ScanStage';
import { Pill, SampleNote, TopRow, useClock, useStepName, Words } from './ScanParts';
import { scan } from './scan.tokens';

export function ScanLive({ layout, lastPose, onDone, onClose, onGuide }: {
  layout: RoomLayout; lastPose: RefObject<LiftFrame | null>; onDone: (reps: number) => void; onClose: () => void; onGuide: () => void;
}) {
  const { gutter, large } = useFlowEnv();
  const [done, setDone] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [help, setHelp] = useState<HelpView | null>(null);
  useStepName('Filming');

  // The set ends by itself a moment after the last rep, so the last count is seen before the finish.
  useEffect(() => {
    if (done < REPS.length || help) return undefined;
    const timer = setTimeout(() => onDone(done), scan.motion.endMs);
    return () => clearTimeout(timer);
  }, [done, help, onDone]);

  const onRep = useCallback((count: number) => { setDone(count); haptic(count >= REPS.length ? 'success' : 'medium'); }, []);
  const finish = () => (done > 0 ? onDone(done) : setHelp('none-yet'));
  const { tall } = layout;
  const head = tall ? scan.words.head : scan.words.headShort;
  const check = tall ? scan.words.check : scan.words.checkShort;
  const count = scan.words.count[tall ? 'tall' : 'short'];

  return (
    <View testID="scan-live" style={styles.fill}>
      <Room layout={layout} sun={(
        <Sun layout={layout} notch={done}>
          {done > 0 ? (
            <Bump playKey={done}>
              <T fixed role="stat" testID="scan-rep-count" accessibilityLabel={`${done} ${done === 1 ? 'rep' : 'reps'}`} style={[styles.count, { fontSize: count, lineHeight: count * 1.06 }]}>{done}</T>
            </Bump>
          ) : null}
        </Sun>
      )} />
      <LiveScene layout={layout} gutter={gutter} running={!help} done={done} onRep={onRep} onSecond={setSeconds} lastPose={lastPose} />

      <View style={[styles.top, { top: layout.wordsTop - scan.room.topRow - scan.room.wordsGap }]}>
        <TopRow onClose={() => setHelp('leave')} closeLabel="Stop filming and close">
          <View style={styles.fill}>
            <View style={styles.timer} accessible accessibilityLabel={`Filming, ${seconds} seconds`} testID="scan-timer">
              <View style={[styles.timerDot, help ? styles.timerDotPaused : null]} />
              <T fixed role="bodyStrong" style={styles.tabular}>{`${help ? 'Paused' : 'Filming'} ${clock(seconds * 1000)}`}</T>
            </View>
          </View>
          {layout.width >= scan.control.sampleFrom ? <SampleNote /> : null}
        </TopRow>
      </View>
      <View style={[styles.words, { top: layout.wordsTop, paddingHorizontal: gutter }]}>
        <Words size={head.size} line={head.line} role="sectionTitle" accessibilityRole="header" testID="scan-cue">{FILM.cue}</Words>
        <Words size={check.size} line={check.line} role="body" tone="secondary" accessibilityLiveRegion="polite" testID="scan-words" style={tall ? null : styles.clearOfSun}>
          {done > 0 ? REP_WORDS[done - 1] : `${FILM.exercise}, set ${FILM.set}`}
        </Words>
      </View>
      {layout.width < scan.control.sampleFrom ? <View style={[styles.sampleLow, { bottom: layout.height - layout.stripTop + scan.gap.tight, right: gutter }]}><SampleNote /></View> : null}

      <View style={[styles.controls, { bottom: layout.controlsBottom, paddingHorizontal: gutter }]}>
        <Pill kind="quiet" label="Pause" icon={large ? undefined : 'pause'} onPress={() => setHelp('menu')} testID="scan-pause" style={styles.pause} />
        <Pill label="Finish set" onPress={finish} testID="scan-finish" style={styles.finish} />
      </View>

      {help ? (
        <ScanHelp view={help} reps={done} onView={setHelp} onCarryOn={() => setHelp(null)} onClose={onClose} onGuide={onGuide} />
      ) : null}
    </View>
  );
}

/** The part of filming that redraws every frame: the lifter, the bar's line and the rep being drawn into its bowl. */
function LiveScene({ layout, gutter, running, done, onRep, onSecond, lastPose }: {
  layout: RoomLayout; gutter: number; running: boolean; done: number; onRep: (count: number) => void; onSecond: (seconds: number) => void;
  lastPose: RefObject<LiftFrame | null>;
}) {
  const reduce = useReduceMotion();
  const ms = useClock(running && done < REPS.length);
  const moment = setMoment(Math.min(ms, SET_MS));

  // Solve every rep before the first one starts, a rep at a time, so no frame of the lift has to wait for it.
  useEffect(() => {
    let index = 0;
    let timer = setTimeout(function next() {
      if (index >= REPS.length) return;
      cachedRep(index);
      index += 1;
      timer = setTimeout(next, 0);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const second = Math.floor(ms / 1000);
  useEffect(() => { onSecond(second); }, [onSecond, second]);
  const told = useRef(0);
  useEffect(() => { if (moment.done > told.current) { told.current = moment.done; onRep(moment.done); } }, [moment.done, onRep]);

  // Reduce Motion: two still poses per rep, the top and the bottom, instead of travel between them.
  const progress = reduce && moment.progress < 1 ? (repDepth(moment.rep, moment.progress) > 0.5 ? partStart(REPS[moment.rep], 'pause') + 0.001 : 0) : moment.progress;
  const frame = liftFrame(moment.rep, progress);
  useEffect(() => { lastPose.current = frame; });

  const slot = (layout.width - gutter * 2) / REPS.length;
  const moving = moment.progress > 0 && moment.progress < 1;
  return (
    <>
      <LifterLayer layout={layout} solved={frame.solved} label={`The paper figure squats with the bar at its real speed. ${moment.done} of ${REPS.length} reps done.`}
        front={(
          <>
            {moment.rep > 0 ? <Path d={cachedRep(moment.rep - 1).trace.at(-1)} fill="none" stroke={scan.color.threadQuiet} strokeWidth={scan.line.guide} strokeLinecap="round" strokeDasharray="1 4" /> : null}
            <Plate at={frame.bar} />
            {moment.progress > 0 ? <Path d={frame.trace} fill="none" stroke={scan.color.cut} strokeWidth={scan.line.thread + 2.4} strokeLinecap="round" strokeLinejoin="round" /> : null}
            {moment.progress > 0 ? <Path d={frame.trace} fill="none" stroke={scan.color.thread} strokeWidth={scan.line.thread} strokeLinecap="round" strokeLinejoin="round" /> : null}
            <Circle cx={frame.bar[0]} cy={frame.bar[1]} r={3.6} fill={scan.color.thread} stroke={scan.color.cut} strokeWidth={scan.line.cut} />
          </>
        )} />
      <View style={[styles.strip, { top: layout.stripTop, height: layout.stripHeight, left: gutter, right: gutter }]} testID="scan-strip"
        accessible accessibilityLabel={`${moment.done} of ${REPS.length} reps filmed`}>
        {REPS.map((rep, index) => <Bowl key={rep.id} index={index} width={slot} height={layout.stripHeight} done={index < done} />)}
        {moving ? <LivePen index={moment.rep} progress={reduce ? 0 : moment.progress} width={slot} height={layout.stripHeight} /> : null}
      </View>
    </>
  );
}

const S = scan.strip;
/** One rep's own line: across is the time it took, down is how far the bar went. */
export function bowlPoints(index: number, width: number, height: number, until = 1): [number, number][] {
  const shape = repShapes(index);
  const last = shape.length - 1;
  const points: [number, number][] = [];
  const across = width - S.padX * 2;
  const deep = height - S.inset * 2;
  for (let i = 0; i <= last; i += 1) {
    const u = i / last;
    if (u > until) break;
    points.push([S.padX + u * across, S.inset + shape[i] * deep]);
  }
  if (until < 1) points.push([S.padX + until * across, S.inset + repDepth(index, until) * deep]);
  return points;
}
const shapes: number[][] = [];
const repShapes = (index: number) => { shapes[index] ??= repShape(index, 32); return shapes[index]; };
const line = (points: readonly (readonly [number, number])[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** A place for one rep: a dashed rest line while it waits, a sun-filled bowl in the rep's own shape once it is done. */
const Bowl = memo(function Bowl({ index, width, height, done }: { index: number; width: number; height: number; done: boolean }) {
  const d = useMemo(() => line(bowlPoints(index, width, height)), [height, index, width]);
  return (
    <View style={{ width, height }}>
      <Bump playKey={done ? 1 : 0}>
        <View style={{ width, height }}>
          <Svg width={width} height={height}>
            {done ? (
              <G>
                <Path d={`${d}Z`} fill={scan.color.sun} />
                <Path d={d} fill="none" stroke={scan.color.thread} strokeWidth={S.line} strokeLinecap="round" strokeLinejoin="round" />
              </G>
            ) : (
              <Path d={`M${S.padX} ${S.inset} H${width - S.padX}`} fill="none" stroke={scan.color.rackDeep} strokeWidth={S.quiet} strokeDasharray={S.dash} strokeLinecap="round" />
            )}
          </Svg>
          <View style={styles.bowlNumber}>
            <Words size={S.label} line={S.labelLine} role="bodyStrong" tone={done ? 'ink' : 'secondary'}>{index + 1}</Words>
          </View>
        </View>
      </Bump>
    </View>
  );
});

function LivePen({ index, progress, width, height }: { index: number; progress: number; width: number; height: number }) {
  const points = bowlPoints(index, width, height, progress);
  const [x, y] = points[points.length - 1];
  return (
    <View style={[styles.pen, { left: index * width, width, height }]}>
      <Svg width={width} height={height}>
        <Path d={line(points)} fill="none" stroke={scan.color.thread} strokeWidth={S.line} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={x} cy={y} r={S.dot} fill={scan.color.thread} stroke={scan.color.cut} strokeWidth={scan.line.cut} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  top: { position: 'absolute', left: 0, right: 0 },
  words: { position: 'absolute', left: 0, right: 0, gap: scan.gap.hair, pointerEvents: 'none' },
  clearOfSun: { marginTop: 0 },
  count: { textAlign: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  timer: {
    alignSelf: 'flex-start', minHeight: scan.control.chipHeight, flexDirection: 'row', alignItems: 'center', gap: scan.gap.tight,
    paddingHorizontal: scan.control.chipPadX, borderRadius: scan.control.radius, backgroundColor: scan.color.glass, boxShadow: scan.shadow.chip,
  },
  timerDot: { width: scan.control.timerDot, height: scan.control.timerDot, borderRadius: scan.control.radius, backgroundColor: scan.color.danger },
  timerDotPaused: { backgroundColor: scan.color.control },
  sampleLow: { position: 'absolute' },
  strip: { position: 'absolute', flexDirection: 'row' },
  bowlNumber: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pen: { position: 'absolute', top: 0, pointerEvents: 'none' },
  controls: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', gap: scan.room.controls.gap },
  pause: { flexShrink: 0 },
  finish: { flex: 1 },
});
