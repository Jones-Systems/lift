// Filming: the set at its true speed, read from across the room. One large message at a time at the top, the count in
// ink inside a ring that closes by a fifth per rep, the bar's own line drawn as it travels, and each rep's line drawn
// along the floor as it happens. While someone is lifting the app only counts; how a rep went waits for the replay.
// Pausing puts the bar back. Nothing but "Carry on" goes on filming, and it starts with being in view again.
import { memo, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import {
  cachedRep, clock, filmedText, INTRO_MS, liftFrame, putBack, putBackMs, REP_LINES, repDepth, REPS, repShape, repsText, SAY, setMoment, spoken, STOPS, takingBar, type Holding, type Lines,
} from './scanModel';
import type { RoomLayout } from './scanLayout';
import { partStart } from './reviewModel';
import { ScanHelp, type HelpView } from './ScanHelp';
import { BarEnd, LifterLayer, Plate, Room } from './ScanStage';
import { Caption, Counter, Pill, SampleNote, TopRow, useClock, useStepName, VoiceKey, Words } from './ScanParts';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';

const M = scan.motion;
/** Where the lifter was when filming ended, and how long they have already been putting the bar back. */
export type LastPose = Readonly<{ from: Holding; ms: number }>;

export function ScanLive({ layout, voice, banked, cue, lastPose, onDone, onCarryOn, onLeave, onGuide }: {
  layout: RoomLayout; voice: ScanVoice; banked: number;
  /** The cue on show while lifting: the one the person kept, or the set's own. */
  cue: Lines;
  lastPose: RefObject<LastPose | null>;
  onDone: (reps: number) => void;
  onCarryOn: (reps: number) => void;
  /** Leaves filming. `kept` is how many reps the person chose to keep; 0 keeps nothing. */
  onLeave: (kept: number) => void;
  onGuide: (reps: number) => void;
}) {
  const { compact, large } = useFlowEnv();
  const [done, setDone] = useState(banked);
  const [seconds, setSeconds] = useState(0);
  const [stage, setStage] = useState<'take' | 'lift' | 'said'>('take');
  const [paused, setPaused] = useState(false);
  const [help, setHelp] = useState<HelpView | null>(null);
  useStepName('Filming');
  const { say, hush } = voice;
  const over = done >= REPS.length;

  // The set ends by itself a moment after the last rep, so that its words are read before the finish.
  useEffect(() => {
    if (!over || paused) return undefined;
    const timer = setTimeout(() => onDone(done), M.endMs);
    return () => clearTimeout(timer);
  }, [done, onDone, over, paused]);
  // The count's own words stay a moment, then the cue comes back for the next rep.
  useEffect(() => {
    if (stage !== 'said' || over) return undefined;
    const timer = setTimeout(() => setStage('lift'), M.wordMs);
    return () => clearTimeout(timer);
  }, [done, over, stage]);

  const lines: Lines = paused ? SAY.paused : stage === 'take' ? SAY.take : stage === 'said' ? REP_LINES[done - 1] : cue;
  // Spoken: taking the bar and the count. The cue stays on the screen without being repeated aloud.
  const aloud = paused || stage === 'lift' ? '' : spoken(lines);
  useEffect(() => { if (aloud) say(aloud); }, [aloud, say]);

  const onLift = useCallback(() => setStage((now) => (now === 'take' ? 'lift' : now)), []);
  const onRep = useCallback((count: number) => { setDone(count); setStage('said'); haptic(count >= REPS.length ? 'success' : 'medium'); }, []);
  const pause = (view: HelpView) => {
    if (over) { onDone(done); return; }
    hush();
    setPaused(true);
    setHelp(view);
  };
  const finish = () => (done > 0 ? onDone(done) : pause('none-yet'));
  const carryOn = () => { voice.allow(); onCarryOn(done); };

  const { gutter, wordsTop } = layout;
  const timer = compact ? scan.control.timerTight : scan.control.timer;
  const cap = compact ? scan.words.pairCap : undefined;
  return (
    <View testID="scan-live" style={styles.fill}>
      <Room layout={layout} />
      <LiveScene layout={layout} banked={banked} running={!paused} done={done} onLift={onLift} onRep={onRep} onSecond={setSeconds} lastPose={lastPose} />

      <View style={[styles.top, { top: wordsTop - scan.room.topRow - scan.room.wordsGap }]}>
        <TopRow onClose={() => pause('leave')} closeLabel="Stop filming">
          <View style={styles.fill}>
            <View style={[styles.timer, compact && styles.timerTight]} accessible accessibilityLabel={`${paused ? 'Paused' : 'Filming'}, ${seconds} seconds`} testID="scan-timer">
              <View style={[styles.timerDot, paused ? styles.timerDotPaused : null]} />
              <Words size={timer.size} line={timer.line} cap={timer.cap} role="bodyStrong" numberOfLines={1} style={styles.tabular}>{`${paused ? 'Paused' : 'Filming'} ${clock(seconds * 1000)}`}</Words>
            </View>
          </View>
          <SampleNote />
        </TopRow>
      </View>
      <View style={[styles.words, { top: wordsTop, left: gutter, right: gutter }]}>
        <Caption lines={lines} width={layout.width - gutter * 2} height={layout.wordsEnd - wordsTop} testID="scan-words" />
      </View>
      <Counter layout={layout} value={done} share={done / REPS.length} spanMs={M.fillMs} label={`${done} of ${repsText(REPS.length)}`} testID="scan-rep-count">
        <Words size={scan.counter.note.size} line={scan.counter.note.line} cap={scan.words.noteCap} role="meta" style={styles.note} testID="scan-stops">
          {paused ? filmedText(done) : STOPS}
        </Words>
      </Counter>

      <View style={[styles.controls, { bottom: layout.controlsBottom, left: gutter, right: gutter }]}>
        {paused ? (
          <>
            <Pill kind="quiet" label="Get help" onPress={() => setHelp('menu')} cap={cap} testID="scan-help-open" style={styles.key} />
            <Pill label="Carry on" onPress={carryOn} cap={cap} testID="scan-paused-carry-on" style={styles.finish} />
          </>
        ) : (
          <>
            <VoiceKey voice={voice} layout={layout} />
            <Pill kind="quiet" label="Pause" icon={large || compact ? undefined : 'pause'} onPress={() => pause('menu')} cap={cap} testID="scan-pause" style={styles.key} />
            <Pill label="Finish set" onPress={finish} cap={cap} testID="scan-finish" style={styles.finish} />
          </>
        )}
      </View>

      {help ? (
        <ScanHelp view={help} reps={done} voice={voice} onView={setHelp} onCarryOn={carryOn} onDismiss={() => setHelp(null)} onLeave={onLeave} onGuide={() => onGuide(done)} />
      ) : null}
    </View>
  );
}

/** The part of filming that redraws every frame: the lifter, the bar's line and the rep being drawn along the floor. */
function LiveScene({ layout, banked, running, done, onLift, onRep, onSecond, lastPose }: {
  layout: RoomLayout; banked: number; running: boolean; done: number; onLift: () => void; onRep: (count: number) => void; onSecond: (seconds: number) => void;
  lastPose: RefObject<LastPose | null>;
}) {
  const reduce = useReduceMotion();
  const ended = done >= REPS.length;
  const ms = useClock(running && !ended);
  const backMs = useClock(!running || ended);
  const lifting = ms >= INTRO_MS;
  const moment = setMoment(ms - INTRO_MS, banked);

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
  useEffect(() => { if (lifting) onLift(); }, [lifting, onLift]);
  const told = useRef(banked);
  useEffect(() => { if (lifting && moment.done > told.current) { told.current = moment.done; onRep(moment.done); } }, [lifting, moment.done, onRep]);

  // Reduce Motion: two still poses per rep, the top and the bottom, instead of travel between them.
  const progress = reduce && moment.progress < 1 ? (repDepth(moment.rep, moment.progress) > 0.5 ? partStart(REPS[moment.rep], 'pause') + 0.001 : 0) : moment.progress;
  const lift = lifting ? liftFrame(moment.rep, progress) : null;
  const from: Holding = lift ?? takingBar(reduce ? INTRO_MS : ms);
  // Paused, or after the last rep: stand up, one step in, and the bar goes back onto its hooks.
  const putting = !running || ended;
  const since = putting ? Math.max(0, backMs - (ended ? M.settleMs * 0.6 : 0)) : 0;
  const shown = putting ? putBack(from, reduce ? putBackMs(from) : since) : from;
  useEffect(() => { lastPose.current = { from, ms: since }; });

  const slot = (layout.width - layout.gutter * 2) / REPS.length;
  const moving = lifting && !putting && moment.progress > 0 && moment.progress < 1;
  const trace = lift && !putting && moment.progress > 0 ? lift.trace : null;
  return (
    <>
      <LifterLayer layout={layout} solved={shown.solved}
        label={putting ? 'The paper figure puts the bar back on the stand.' : lifting ? 'The paper figure squats with the bar at its real speed.' : 'The paper figure takes the bar and steps back.'}
        behind={<Plate at={shown.bar} />}
        front={(
          <>
            {trace ? <Path d={trace} fill="none" stroke={scan.color.cut} strokeWidth={scan.line.thread + 2.4} strokeLinecap="round" strokeLinejoin="round" /> : null}
            {trace ? <Path d={trace} fill="none" stroke={scan.color.thread} strokeWidth={scan.line.thread} strokeLinecap="round" strokeLinejoin="round" /> : null}
            <BarEnd at={shown.bar} />
          </>
        )} />
      <View style={[styles.strip, { top: layout.stripTop, height: layout.stripHeight, left: layout.gutter, right: layout.gutter }]} testID="scan-strip"
        accessible accessibilityLabel={`${done} of ${REPS.length} reps filmed`}>
        {REPS.map((rep, index) => <RepLine key={rep.id} index={index} width={slot} height={layout.stripHeight} done={index < done} />)}
        {moving ? <LivePen index={moment.rep} progress={reduce ? 0 : moment.progress} width={slot} height={layout.stripHeight} /> : null}
      </View>
    </>
  );
}

const S = scan.strip;
/** One rep's own line: across is the time it took, down is how far the bar went. */
function repPoints(index: number, width: number, height: number, until = 1): [number, number][] {
  const shape = repShape(index);
  const last = shape.length - 1;
  const across = width - S.padX * 2;
  const deep = height - S.inset * 2;
  const points: [number, number][] = [];
  for (let i = 0; i <= last && i / last <= until; i += 1) points.push([S.padX + (i / last) * across, S.inset + shape[i] * deep]);
  if (until < 1) points.push([S.padX + until * across, S.inset + repDepth(index, until) * deep]);
  return points;
}
const line = (points: readonly (readonly [number, number])[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** A place for one rep: a dotted rest line while it waits, and once it is done its own line with a quiet tint under it. */
const RepLine = memo(function RepLine({ index, width, height, done }: { index: number; width: number; height: number; done: boolean }) {
  const d = useMemo(() => line(repPoints(index, width, height)), [height, index, width]);
  const reduce = useReduceMotion();
  const tint = useSharedValue(done ? 1 : 0);
  useEffect(() => { tint.value = reduce ? (done ? 1 : 0) : withTiming(done ? 1 : 0, { duration: M.tintMs }); }, [done, reduce, tint]);
  const tinted = useAnimatedStyle(() => ({ opacity: tint.value }));
  return (
    <View style={{ width, height }}>
      <Reanimated.View style={[styles.layer, tinted]}>
        <Svg width={width} height={height}><Path d={`${d}Z`} fill={scan.color.wash} /></Svg>
      </Reanimated.View>
      <View style={styles.layer}>
        <Svg width={width} height={height}>
          {done ? <Path d={d} fill="none" stroke={scan.color.thread} strokeWidth={S.line} strokeLinecap="round" strokeLinejoin="round" />
            : <Path d={`M${S.padX} ${S.inset} H${width - S.padX}`} fill="none" stroke={scan.color.quiet} strokeWidth={S.quiet} strokeDasharray={S.dash} strokeLinecap="round" />}
        </Svg>
      </View>
      <View style={styles.repNumber}>
        <Words size={S.label} line={S.labelLine} role="bodyStrong" tone={done ? 'ink' : 'secondary'}>{index + 1}</Words>
      </View>
    </View>
  );
});

function LivePen({ index, progress, width, height }: { index: number; progress: number; width: number; height: number }) {
  const points = repPoints(index, width, height, progress);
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
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  top: { position: 'absolute', left: 0, right: 0 },
  words: { position: 'absolute', pointerEvents: 'none' },
  note: { textAlign: 'center', alignSelf: 'center', maxWidth: scan.counter.noteWide },
  tabular: { fontVariant: ['tabular-nums'] },
  timer: {
    alignSelf: 'flex-start', minHeight: scan.control.chipHeight, flexDirection: 'row', alignItems: 'center', gap: scan.gap.tight,
    paddingHorizontal: scan.control.chipPadX, borderRadius: scan.control.radius, backgroundColor: scan.color.glass, boxShadow: scan.shadow.chip,
  },
  timerTight: { paddingHorizontal: scan.control.chipPadXTight },
  timerDot: { width: scan.control.timerDot, height: scan.control.timerDot, borderRadius: scan.control.radius, backgroundColor: scan.color.danger },
  timerDotPaused: { backgroundColor: scan.color.control },
  strip: { position: 'absolute', flexDirection: 'row' },
  repNumber: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingBottom: scan.strip.numberLift },
  pen: { position: 'absolute', top: 0, pointerEvents: 'none' },
  controls: { position: 'absolute', flexDirection: 'row', gap: scan.gap.tight },
  key: { flexShrink: 0, paddingHorizontal: scan.control.gap * 2 },
  finish: { flex: 1, paddingHorizontal: scan.gap.block },
});
