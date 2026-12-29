// Step into view. One press, made while the person is still at the phone, starts everything: they walk to their spot, the
// phone says one thing at a time in words that fill the top of the screen, each check is ticked when it becomes true, and
// only a clear view that has been held starts the count. Nothing is filmed without that press, and calling it off goes
// back to checks that are not ticked.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { readyPose } from './figure/poses';
import { CHECKS, COUNTED, filmedText, SAY, SET_LINE, spoken, STOPS, type Lines } from './scanModel';
import { onScreen, setLayout, shotOf } from './scanLayout';
import { Arrives, Checks, Count, Drawn, Loud, Marks, Page, TopRow, useDrawn, useRoom, useStage, useStepName, useTall, VoiceRow } from './ScanParts';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Button, Changed, W } from './ui';

const M = scan.motion, G = tone.space, COUNT = 3;

type Phase = 'walk' | 'closer' | 'feet' | 'side' | 'bar' | 'clear' | 'count';
/** `first` shows a correction before the first check passes; `again` is after a pause; `unchecked` only walks and counts. */
type Run = 'first' | 'again' | 'unchecked';
/** How the person is seen: how much nearer than their spot, and how far turned towards the phone. */
type Shot = Readonly<{ near: number; turn: number; ms: number }>;
type Moment = Readonly<{ at: number; phase?: Phase; left?: number; shot?: Shot }>;

const TURN = 0.38;
const THERE: Shot = { near: 1, turn: 0, ms: M.turnMs };
/** What happens when, from the press. Every message stays long enough to be read from across the room. */
function plan(run: Run): { moments: readonly Moment[]; end: number } {
  const count = (from: number): Moment[] => Array.from({ length: COUNT }, (_, i) => ({ at: from + i * M.countMs, phase: 'count' as const, left: COUNT - i }));
  if (run === 'unchecked') return { moments: [{ at: 0, phase: 'walk', shot: { near: 1.2, turn: TURN, ms: M.nearMs } }, { at: M.nearMs, shot: { ...THERE, ms: M.arriveMs } }, ...count(M.uncheckedMs)], end: M.uncheckedMs + COUNT * M.countMs };
  const first = run === 'first', gap = first ? M.checkMs : M.quickMs, feet = first ? M.walkMs + M.closerMs : M.nearMs + M.arriveMs, clear = feet + gap * 3, from = clear + M.holdMs;
  return {
    moments: [
      { at: 0, phase: 'walk', shot: { near: 1.2, turn: TURN, ms: M.nearMs } },
      { at: M.nearMs, shot: { near: first ? 1.1 : 1, turn: TURN, ms: M.arriveMs } },
      ...(first ? [{ at: M.walkMs, phase: 'closer' as const }, { at: M.walkMs + M.closerMs - M.backMs, shot: { near: 1, turn: TURN, ms: M.backMs } }] : []),
      { at: feet, phase: 'feet' }, { at: feet + gap - M.turnMs, shot: THERE },
      { at: feet + gap, phase: 'side' }, { at: feet + gap * 2, phase: 'bar' }, { at: clear, phase: 'clear' }, ...count(from),
    ],
    end: from + COUNT * M.countMs,
  };
}
const PLANS: Record<Run, ReturnType<typeof plan>> = { first: plan('first'), again: plan('again'), unchecked: plan('unchecked') };
const PASSED: Record<Phase, number> = { walk: 0, closer: 0, feet: 1, side: 2, bar: 3, clear: 3, count: 3 };
const LINES: Record<Phase, Lines> = { walk: SAY.walk, closer: SAY.closer, feet: CHECKS[0].said, side: CHECKS[1].said, bar: CHECKS[2].said, clear: SAY.clear, count: SAY.count };

export function ScanFrame({ voice, lift, changed, banked, goesOn, onStart, onClose }: {
  voice: ScanVoice;
  /** What is lifted, in a few words. */
  lift: string;
  /** What was just changed about the set, with the way back. */
  changed: Readonly<{ text: string; onUndo: () => void }> | null;
  /** Reps already filmed of this set, before a pause. */
  banked: number;
  /** Arrived from "Carry on": that press was the start, so the checks begin at once. */
  goesOn: boolean;
  onStart: () => void; onClose: () => void;
}) {
  const { width, gutter, compact, large } = useFlowEnv(), size = useTall(), stage = useStage();
  const [run, setRun] = useState<Run | null>(goesOn ? 'again' : null);
  const [phase, setPhase] = useState<Phase>('walk'), [left, setLeft] = useState(COUNT), [shot, setShot] = useState<Shot>(THERE);
  const [room, onRoom] = useRoom();
  const layout = useMemo(() => (room ? setLayout(room, gutter, width) : null), [gutter, room, width]);
  useStepName('Step into view');

  useEffect(() => {
    if (!run) return undefined;
    const { moments, end } = PLANS[run];
    const timers = moments.map((moment) => setTimeout(() => {
      if (moment.phase) { setPhase(moment.phase); if (moment.at) haptic(moment.phase === 'count' ? 'medium' : 'light'); }
      if (moment.left) setLeft(moment.left);
      if (moment.shot) setShot(moment.shot);
    }, moment.at));
    timers.push(setTimeout(onStart, end));
    return () => timers.forEach(clearTimeout);
  }, [onStart, run]);

  const { say, allow, hush } = voice;
  const start = (next: Run) => { allow(); setPhase('walk'); setLeft(COUNT); setRun(next); };
  const cancel = () => { hush(); setRun(null); setShot(THERE); };
  // What is spoken is exactly what is written large; the figures are spoken as they come.
  const counting = run !== null && phase === 'count';
  useEffect(() => { if (run && phase !== 'count') say(spoken(LINES[phase])); }, [phase, run, say]);
  useEffect(() => { if (counting) say(COUNTED[COUNT - left]); }, [counting, left, say]);

  useEffect(() => {
    if (layout) stage.show({ pose: readyPose().row, bar: true, view: shotOf(layout.view, shot.near, shot.turn), breathe: true, glideMs: shot.ms, still: 'ready' });
  }, [layout, shot, stage]);

  const checked = run !== null && run !== 'unchecked', passed = checked ? PASSED[phase] : 0;
  const bar = useMemo(() => (layout ? onScreen(layout.view, [0, readyPose().bar[1], readyPose().row[readyPose().row.length - 22]]) : null), [layout]);
  return (
    <Page testID="scan-frame">
      <TopRow onClose={onClose}><W kind="small" ink="soft" cap={1.3} testID="scan-lift">{compact && large ? lift : `${SET_LINE} · ${lift}`}</W></TopRow>
      {run === null ? (
        <View style={{ minHeight: scan.loud.most[size] * scan.loud.line * scan.loud.lines + G.s8 }}>
          <Loud kept={false} lines={['Step into view']} testID="scan-frame-title" />
          <W ink="soft" cap={1.5} testID="scan-frame-lead">{`${banked > 0 ? `${filmedText(banked)} ` : ''}Tap start, then walk to your spot.${banked > 0 || changed ? '' : ` ${STOPS}`}`}</W>
        </View>
      ) : <Loud lines={LINES[phase]} testID="scan-words" />}

      <View onLayout={onRoom} style={[s.room, { minHeight: scan.room.set[size] }]} accessible accessibilityRole="image"
        accessibilityLabel={run === null ? 'What the phone looks for: you, side-on, from head to feet, with the bar.' : 'You, side-on, between the four corners of the picture.'} />
      {layout ? (
        <>
          <Marks box={layout.marks} clear={checked ? passed === CHECKS.length : counting} />
          {passed === CHECKS.length && bar && !counting ? <BarRing at={bar} /> : null}
          <View style={[s.side, { left: layout.side.x, top: layout.side.y, width: layout.side.width, height: layout.side.height }]}>
            {counting ? <Count key="count" value={left} width={layout.side.width} height={layout.side.height} brass label={`Filming in ${left}`} testID="scan-count" />
              : run === 'unchecked' ? null : (
                <>
                  <Checks passed={passed} />
                  {checked && phase !== 'clear' ? <Button kind="word" small label="Skip checks" accessibilityHint="Goes straight to the count once you have walked to your spot" onPress={() => start('unchecked')} testID="scan-start-unchecked" style={s.skip} /> : null}
                </>
              )}
          </View>
        </>
      ) : null}

      <View style={[s.bottom, { minHeight: scan.bottom[size] }]}>
        {changed ? <Changed text={changed.text} onUndo={changed.onUndo} testID="scan-change-undo" /> : null}
        {run === null ? (
          <>
            <VoiceRow voice={voice} />
            <Button label="Start when I’m in view" onPress={() => start(banked > 0 ? 'again' : 'first')} testID="scan-start" />
          </>
        ) : (
          <>
            {/* Nothing to press where Start was: a second tap in the same spot must not change anything. */}
            <Button kind="quiet" label="Cancel" onPress={cancel} testID="scan-cancel-count" style={s.cancel} />
            {changed ? null : <View style={s.stops}><W kind="small" ink="soft" cap={1.5} testID="scan-stops">{STOPS}</W></View>}
          </>
        )}
      </View>
    </Page>
  );
}

/** The bar has been found: one thin ring drawn round its end. */
function BarRing({ at: [cx, cy] }: { at: readonly [number, number] }) {
  const drawn = useDrawn({ ms: 500 }), r = scan.mark.ring;
  return (
    <Arrives drawn={drawn} at={0.1} style={s.layer}>
      <Svg width="100%" height="100%"><Drawn drawn={drawn} d={`M${cx} ${cy - r} a${r} ${r} 0 1 1 -0.01 0`} length={2 * Math.PI * r} /></Svg>
    </Arrives>
  );
}

const s = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' }, room: { flex: 1, pointerEvents: 'none' }, side: { position: 'absolute', justifyContent: 'center', pointerEvents: 'box-none' },
  bottom: { justifyContent: 'flex-end', gap: G.s10 }, cancel: { alignSelf: 'flex-start' }, skip: { alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: G.s12 },
  stops: { minHeight: tone.button, justifyContent: 'center' },
});
