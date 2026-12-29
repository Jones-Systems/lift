// Filming: the set at its true speed, read from across the room. The count is the largest thing on the screen, the cue is
// above it, and five small steps fill as reps finish. While someone is lifting the app only counts; how a rep went waits for
// the replay. Pausing stands the body still. Nothing but "Carry on" goes on filming, and it starts with being in view again.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { readyPose, type Row } from './figure/poses';
import type { LiveSource } from './figure/types';
import { clock, filmedText, REP_LINES, repRow, REPS, repsText, SAY, setMoment, solved, solveSome, spoken, stillProgress, type Lines } from './scanModel';
import { setLayout } from './scanLayout';
import { ScanHelp, type HelpView } from './ScanHelp';
import { Count, Loud, Marks, Page, TopRow, useRoom, useStage, useStepName, useTall, VoiceKey } from './ScanParts';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Button, W } from './ui';

const M = scan.motion, C = tone.color, G = tone.space;

export function ScanLive({ voice, banked, cue, onDone, onCarryOn, onLeave, onGuide }: {
  voice: ScanVoice; banked: number;
  /** The cue on show while lifting: the one the person kept, or the set's own. */
  cue: Lines;
  onDone: (reps: number) => void;
  onCarryOn: (reps: number) => void;
  /** Leaves filming. `kept` is how many reps the person chose to keep; 0 keeps nothing. */
  onLeave: (kept: number) => void;
  onGuide: (reps: number) => void;
}) {
  const { width, gutter, compact, large } = useFlowEnv(), size = useTall(), stage = useStage(), [room, onRoom] = useRoom();
  const [done, setDone] = useState(banked), [seconds, setSeconds] = useState(0), [words, setWords] = useState<'begin' | 'lift' | 'said'>('begin');
  const [paused, setPaused] = useState(false), [help, setHelp] = useState<HelpView | null>(null);
  useStepName('Filming');
  const { say, hush } = voice, over = done >= REPS.length;

  // The set ends by itself a moment after the last rep, so that its words are read before the finish.
  useEffect(() => { if (!over || paused) return undefined; const timer = setTimeout(() => onDone(done), M.endMs); return () => clearTimeout(timer); }, [done, onDone, over, paused]);
  // The count's own words stay a moment, then the cue comes back for the next rep.
  useEffect(() => { if (words !== 'said' || over) return undefined; const timer = setTimeout(() => setWords('lift'), M.wordMs); return () => clearTimeout(timer); }, [done, over, words]);
  const lines: Lines = paused ? SAY.paused : words === 'begin' ? SAY.begin : words === 'said' ? REP_LINES[done - 1] : cue;
  // Spoken: when to begin, and the count. The cue stays on the screen without being repeated aloud.
  const aloud = paused || words === 'lift' ? '' : spoken(lines);
  useEffect(() => { if (aloud) say(aloud); }, [aloud, say]);

  const onRep = useCallback((count: number) => { setDone(count); setWords('said'); haptic(count >= REPS.length ? 'success' : 'medium'); }, []);
  const onLift = useCallback(() => setWords('lift'), []);
  const live = useSet({ banked, running: !paused, onSecond: setSeconds, onLift, onRep });
  const layout = useMemo(() => (room ? setLayout(room, gutter, width) : null), [gutter, room, width]);
  useEffect(() => {
    if (layout) stage.show({ ...(paused ? { pose: readyPose().row, breathe: true } : { live }), bar: true, view: layout.view, glideMs: M.backMs, still: paused ? 'ready' : 'low' });
  }, [layout, live, paused, stage]);

  const pause = (view: HelpView) => { if (over) { onDone(done); return; } hush(); setPaused(true); setHelp(view); };
  const carryOn = () => { voice.allow(); onCarryOn(done); };
  const tight = compact ? s.tight : null;
  return (
    <Page testID="scan-live">
      <TopRow onClose={() => pause('leave')} closeLabel="Stop filming">
        <View style={s.timer} accessible accessibilityLabel={`${paused ? 'Paused' : 'Filming'}, ${seconds} seconds`} testID="scan-timer">
          <View style={[s.dot, paused && s.dotPaused]} />
          <W kind="strong" cap={1.25} numberOfLines={1} style={s.tabular}>{compact && large ? clock(seconds * 1000) : `${paused ? 'Paused' : 'Filming'} ${clock(seconds * 1000)}`}</W>
        </View>
      </TopRow>
      <Loud lines={lines} testID="scan-words" />

      <View onLayout={onRoom} style={[s.room, { minHeight: scan.room.set[size] }]} accessible accessibilityRole="image" accessibilityLabel={paused ? 'Standing with the bar.' : 'A back squat at its real speed, seen from the side.'} />
      {layout ? (
        <>
          <Marks box={layout.marks} clear gone />
          <View style={[s.side, { left: layout.side.x, top: layout.side.y, width: layout.side.width, height: layout.side.height }]}>
            <Count value={done} width={layout.side.width} height={layout.side.height} label={`${done} of ${repsText(REPS.length)}`} testID="scan-rep-count">
              <W kind="title" ink="soft" cap={size === 'short' ? 1 : scan.count.noteCap} testID="scan-stops">{`of ${REPS.length} reps`}</W>
            </Count>
          </View>
        </>
      ) : null}

      <View style={[s.bottom, { minHeight: scan.bottom[size] }]}>
        {paused ? <W kind="small" ink="soft" cap={1.6}>{filmedText(done)}</W> : null}
        <Steps done={done} />
        <View style={[s.controls, large && s.wrap]}>
          {paused ? (
            <>
              <Button kind="quiet" label="Get help" onPress={() => setHelp('menu')} testID="scan-help-open" style={tight} />
              <Button label="Carry on" onPress={carryOn} testID="scan-paused-carry-on" style={[s.grow, tight]} />
            </>
          ) : (
            <>
              <VoiceKey voice={voice} />
              <Button kind="quiet" icon={compact ? undefined : 'pause'} label="Pause" onPress={() => pause('menu')} testID="scan-pause" style={tight} />
              <Button label="Finish set" onPress={() => (done > 0 ? onDone(done) : pause('none-yet'))} testID="scan-finish" style={[s.grow, tight]} />
            </>
          )}
        </View>
      </View>
      {help ? <ScanHelp view={help} reps={done} voice={voice} onView={setHelp} onCarryOn={carryOn} onDismiss={() => setHelp(null)} onLeave={onLeave} onGuide={() => onGuide(done)} /> : null}
    </Page>
  );
}

/** Runs the set's clock outside React: the body reads its pose from here on every frame, and the screen only hears about whole seconds and finished reps. */
function useSet({ banked, running, onSecond, onLift, onRep }: { banked: number; running: boolean; onSecond: (seconds: number) => void; onLift: () => void; onRep: (count: number) => void }): LiveSource {
  const reduce = useReduceMotion(), [ready, setReady] = useState(solved);
  const [set] = useState(() => {
    const listeners = new Set<() => void>(), out: Row = readyPose().row.slice(), now: { ms: number; row: Row } = { ms: 0, row: out };
    const source: LiveSource = { get: () => ({ row: now.row, ghost: null, ghostStrength: 0 }), subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; } };
    return { now, out, source, tell: () => listeners.forEach((listener) => listener()) };
  });
  // Opened straight on this screen the reps are not ready yet. They are worked out while the body still stands.
  useEffect(() => {
    if (ready) return undefined;
    let timer = setTimeout(function more() { if (solveSome() === null) setReady(true); else timer = setTimeout(more, M.solveStepMs); }, M.solveRestMs);
    return () => clearTimeout(timer);
  }, [ready]);
  useEffect(() => {
    if (!running) return undefined;
    let last: number | null = null, told = banked, second = -1, lifting = false, frame = requestAnimationFrame(function tick(now: number) {
      // The first rep waits for the poses, never the other way round.
      const passed = last === null ? 0 : Math.min(500, now - last), next = set.now.ms + passed; last = now;
      const ms = set.now.ms = ready ? next : Math.min(next, M.introMs - 1);
      if (Math.floor(ms / 1000) !== second) { second = Math.floor(ms / 1000); onSecond(second); }
      if (ms >= M.introMs) {
        if (!lifting) { lifting = true; onLift(); }
        const { rep, progress, done } = setMoment(ms - M.introMs, banked);
        set.now.row = repRow(rep, reduce ? stillProgress(rep, progress) : progress, set.out); set.tell();
        if (done > told) { told = done; onRep(done); }
        if (done >= REPS.length) return;
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [banked, onLift, onRep, onSecond, ready, reduce, running, set]);
  return set.source;
}

/** One step for each rep. It fills when the rep is finished. */
function Steps({ done }: { done: number }) {
  return (
    <View style={s.steps} accessible accessibilityLabel={`${done} of ${REPS.length} reps filmed`} testID="scan-strip">
      {REPS.map((rep, index) => <Step key={rep.id} done={index < done} />)}
    </View>
  );
}
function Step({ done }: { done: boolean }) {
  const reduce = useReduceMotion(), full = useSharedValue(done ? 1 : 0);
  useEffect(() => { full.value = reduce ? (done ? 1 : 0) : withTiming(done ? 1 : 0, { duration: M.fillMs }); }, [done, full, reduce]);
  const fill = useAnimatedStyle(() => ({ width: `${full.value * 100}%` }));
  return <View style={s.step}><Reanimated.View style={[s.stepFull, fill]} /></View>;
}

const s = StyleSheet.create({
  room: { flex: 1, pointerEvents: 'none' }, side: { position: 'absolute', justifyContent: 'center', pointerEvents: 'none' }, grow: { flexGrow: 1 }, tight: { paddingHorizontal: G.s16 }, tabular: { fontVariant: ['tabular-nums'] },
  timer: { flexDirection: 'row', alignItems: 'center', gap: G.s8 }, dot: { width: scan.dot, height: scan.dot, borderRadius: tone.radius.pill, backgroundColor: C.dangerSoft }, dotPaused: { backgroundColor: C.line },
  bottom: { justifyContent: 'flex-end', gap: G.s16 }, controls: { flexDirection: 'row', alignItems: 'center', gap: G.s8 }, wrap: { flexWrap: 'wrap' },
  steps: { flexDirection: 'row', gap: scan.steps.gap }, step: { flex: 1, height: scan.steps.height, borderRadius: tone.radius.pill, backgroundColor: C.faint, overflow: 'hidden' }, stepFull: { height: '100%', borderRadius: tone.radius.pill, backgroundColor: C.brass },
});
