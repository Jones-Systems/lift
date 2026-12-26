// Step into view. One press, made while the person is still at the phone, starts everything: they walk to their spot,
// the phone says one thing at a time in words that fill the top of the screen, each check is ticked when it becomes
// true, and only a clear view that has been held starts the count. Nothing is filmed without that press, and calling
// it off goes back to checks that are not ticked.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { G, Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { PaperLifter } from './PaperLifter';
import {
  ANKLE, clamp01, COUNTED, CHECKS, easeInOut, easeOut, filmedText, foldRig, RACKED_BAR, SAY, sideStep, spoken, standAt, STEP_LENGTH, STOPS, through, walkPose, type Lines,
} from './scanModel';
import type { RoomLayout } from './scanLayout';
import { BarEnd, framePath, LifterLayer, Plate, Room } from './ScanStage';
import { Caption, CheckMarks, Counter, Pill, SampleNote, TopRow, useClock, useStepName, VoiceRow, Words } from './ScanParts';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';

const M = scan.motion;
const STRIDES = 3;
/** How much larger someone is who has stopped one step too close to the phone: their feet are out of the picture. */
const TOO_CLOSE = 1.15;
const COUNT = 3;
const OUTLINE = framePath(107, 135, 60, 104);

type Phase = 'walk' | 'closer' | 'feet' | 'side' | 'bar' | 'clear' | 'count';
/** `first` shows a correction before the first check passes; `again` is after a pause; `unchecked` only walks and counts. */
type Run = 'first' | 'again' | 'unchecked';
type Mark = readonly [Phase, number];

/** When each message comes, from the press. Every one stays long enough to be read from across the room. */
function plan(run: Run): { marks: readonly Mark[]; end: number } {
  if (run === 'unchecked') { const from = M.walkMs * 1.6; return { marks: [['walk', 0], ['count', from]], end: from + COUNT * M.countMs }; }
  const gap = run === 'first' ? M.checkMs : M.checkQuickMs;
  const feet = run === 'first' ? M.walkMs + M.closerMs : M.walkMs;
  const clear = feet + gap * 3;
  const count = clear + M.holdMs;
  const early: readonly Mark[] = run === 'first' ? [['walk', 0], ['closer', M.walkMs]] : [['walk', 0]];
  return { marks: [...early, ['feet', feet], ['side', feet + gap], ['bar', feet + gap * 2], ['clear', clear], ['count', count]], end: count + COUNT * M.countMs };
}
const PLANS: Record<Run, ReturnType<typeof plan>> = { first: plan('first'), again: plan('again'), unchecked: plan('unchecked') };

const PASSED: Record<Phase, number> = { walk: 0, closer: 0, feet: 1, side: 2, bar: 3, clear: 3, count: 3 };
const LINES: Record<Phase, Lines> = { walk: SAY.walk, closer: SAY.closer, feet: CHECKS[0].said, side: CHECKS[1].said, bar: CHECKS[2].said, clear: SAY.clear, count: SAY.count };

export function ScanFrame({ layout, voice, banked, goesOn, onStart, onClose }: {
  layout: RoomLayout; voice: ScanVoice;
  /** Reps already filmed of this set, before a pause. */
  banked: number;
  /** Arrived from "Carry on": that press was the start, so the walk back begins at once. */
  goesOn: boolean;
  onStart: () => void; onClose: () => void;
}) {
  const { compact } = useFlowEnv();
  const [run, setRun] = useState<Run | null>(goesOn ? 'again' : null);
  const [phase, setPhase] = useState<Phase>('walk');
  const [left, setLeft] = useState(COUNT);
  useStepName('Step into view');

  const { say, allow, hush } = voice;
  const { size, wordsTop, gutter } = layout;
  const start = (next: Run) => { allow(); setPhase('walk'); setLeft(COUNT); setRun(next); };
  const cancel = () => { hush(); setRun(null); };

  // What is spoken is exactly what is written large; the digits are spoken as the ring counts them.
  const counting = run !== null && phase === 'count';
  useEffect(() => { if (run && phase !== 'count') say(spoken(LINES[phase])); }, [phase, run, say]);
  useEffect(() => { if (counting) say(COUNTED[COUNT - left]); }, [counting, left, say]);

  const onPhase = useCallback((next: Phase) => { setPhase(next); haptic(next === 'count' ? 'medium' : 'light'); }, []);
  const width = layout.width - gutter * 2;
  const box = layout.wordsEnd - wordsTop;
  const title = scan.words.title[size];
  const lead = scan.words.lead[size];
  const cap = compact ? scan.words.pairCap : undefined;
  const passed = run === null || run === 'unchecked' ? 0 : PASSED[phase];

  return (
    <View testID="scan-frame" style={styles.fill}>
      <Room layout={layout} />
      <FrameScene key={run ?? 'setup'} layout={layout} run={run} onPhase={onPhase} onLeft={setLeft} onEnd={onStart} />

      <View style={[styles.top, { top: wordsTop - scan.room.topRow - scan.room.wordsGap }]}>
        <TopRow onClose={onClose}><View style={styles.fill} /><SampleNote /></TopRow>
      </View>
      <View style={[styles.words, { top: wordsTop, left: gutter, right: gutter }]}>
        {run === null ? (
          <>
            <Words size={title.size} line={title.line} role="sectionTitle" accessibilityRole="header" testID="scan-frame-title">Step into view</Words>
            <CheckMarks passed={0} layout={layout} names />
            <Words size={lead.size} line={lead.line} role="body" testID="scan-frame-lead">
              {`${banked > 0 ? `${filmedText(banked)} ` : ''}Tap start, then walk to your spot. ${STOPS}`}
            </Words>
          </>
        ) : (
          <>
            <Caption lines={LINES[phase]} width={width} height={box} testID="scan-words" />
            {counting || run === 'unchecked' ? null : <CheckMarks passed={passed} layout={layout} names={false} />}
          </>
        )}
      </View>
      {counting ? <Counter layout={layout} value={left} share={1} spanMs={COUNT * M.countMs} steady label={`Filming in ${left}`} testID="scan-count" /> : null}

      <View style={[styles.controls, { bottom: layout.controlsBottom, left: gutter, right: gutter }]}>
        {run === null ? (
          <>
            <VoiceRow voice={voice} />
            <Pill label="Start when I’m in view" onPress={() => start(banked > 0 ? 'again' : 'first')} testID="scan-start" />
          </>
        ) : (
          <>
            <View style={styles.row}>
              <Pill kind="quiet" label="Cancel" onPress={cancel} cap={cap} testID="scan-cancel-count" />
              {run === 'unchecked' || phase === 'clear' || phase === 'count' ? null
                : <Pill kind="bare" label="Start without the checks" onPress={() => start('unchecked')} cap={cap} testID="scan-start-unchecked" style={styles.share} />}
            </View>
            {/* Nothing to press where Start was: a second tap in the same spot must not change anything. */}
            <View style={styles.stops}>
              <Words size={scan.words.setLine.size} line={scan.words.setLine.line} role="bodyStrong" style={styles.centred} testID="scan-stops">{STOPS}</Words>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

/** Where to stand, before anyone does: the shape of a person in the outline. */
const Ghost = memo(function Ghost() { return <PaperLifter solved={standAt(ANKLE[0])} ghost={scan.color.ghost} opacity={scan.opacity.ghost} />; });

/** The walk to the spot, the step back and the outline being drawn round them. It keeps the time for the whole step. */
function FrameScene({ layout, run, onPhase, onLeft, onEnd }: {
  layout: RoomLayout; run: Run | null; onPhase: (phase: Phase) => void; onLeft: (left: number) => void; onEnd: () => void;
}) {
  const reduce = useReduceMotion();
  const ms = useClock(run !== null);
  const { marks, end } = PLANS[run ?? 'first'];
  const phase = marks.reduce<Phase>((now, [name, at]) => (ms >= at ? name : now), 'walk');
  const from = (name: Phase) => marks.find(([mark]) => mark === name)?.[1] ?? Infinity;

  const told = useRef<Phase>('walk');
  useEffect(() => { if (run && told.current !== phase) { told.current = phase; onPhase(phase); } }, [onPhase, phase, run]);
  const left = Math.min(COUNT, Math.max(1, COUNT - Math.floor((ms - from('count')) / M.countMs)));
  useEffect(() => { if (run && phase === 'count') onLeft(left); }, [left, onLeft, phase, run]);
  const ended = run !== null && ms >= end;
  useEffect(() => { if (ended) onEnd(); }, [ended, onEnd]);

  // From outside the left edge to the spot under the bar, feet planted all the way; then, the first time, one step back.
  const walk = reduce ? (phase === 'walk' ? 0 : 1) : through(ms, 0, M.walkMs - 180);
  const back = run !== 'first' ? 1 : reduce ? (phase === 'walk' || phase === 'closer' ? 0 : 1) : through(ms, M.walkMs + M.closerMs * 0.48, M.closerMs * 0.46);
  const startX = ANKLE[0] - STRIDES * STEP_LENGTH;
  const solved = useMemo(() => {
    if (walk < 1) return walkPose(walk, STRIDES, startX, 1).solved;
    if (back > 0 && back < 1) return sideStep(back);
    return foldRig(walkPose(1, STRIDES, startX, 1).solved, standAt(ANKLE[0]), reduce ? 1 : easeOut(through(ms, M.walkMs - 180, 240)));
  }, [back, ms, reduce, startX, walk]);
  const near = 1 + (TOO_CLOSE - 1) * (1 - easeInOut(back));

  const drawn = run === null || run === 'unchecked' ? 0 : reduce ? (ms >= from('feet') ? 1 : 0) : easeInOut(through(ms, from('feet') - 200, M.drawMs));
  const clear = run === null ? 0 : reduce ? (ms >= from('clear') ? 1 : 0) : clamp01((ms - from('clear')) / M.fadeMs);
  const here = run !== null && !(reduce && phase === 'walk');
  return (
    <LifterLayer layout={layout} solved={here ? solved : null} near={near}
      label={run === null ? 'The stand with the bar on it, and the outline of where to stand.' : 'The paper figure walks to the bar and stands side-on inside the outline.'}
      behind={(
        <>
          <Plate at={RACKED_BAR} />
          {here && walk > 0.62 ? null : <Ghost />}
          <Outline drawn={drawn} clear={clear} />
        </>
      )}
      front={walk >= 1 && here ? <BarEnd at={RACKED_BAR} /> : null} />
  );
}

/** Where the phone needs to see you: a quiet dashed line, then one thread drawn round the lifter when they fit it. */
function Outline({ drawn, clear }: { drawn: number; clear: number }) {
  return (
    <G>
      {clear > 0 ? <Path d={OUTLINE.d} fill="none" stroke={scan.color.sun} strokeOpacity={scan.opacity.sunUnder * clear} strokeWidth={scan.line.outline + scan.line.underline} /> : null}
      {drawn < 1 ? <Path d={OUTLINE.d} fill="none" stroke={scan.color.quiet} strokeWidth={scan.line.guide} strokeDasharray="1 5" strokeLinecap="round" /> : null}
      {drawn > 0 ? (
        <Path d={OUTLINE.d} fill="none" stroke={scan.color.thread} strokeWidth={scan.line.outline} strokeLinecap="round"
          strokeDasharray={`${OUTLINE.length} ${OUTLINE.length}`} strokeDashoffset={OUTLINE.length * (1 - drawn)} />
      ) : null}
    </G>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  top: { position: 'absolute', left: 0, right: 0 },
  words: { position: 'absolute', gap: scan.gap.tight, pointerEvents: 'none' },
  controls: { position: 'absolute', gap: scan.gap.tight },
  row: { flexDirection: 'row', alignItems: 'center', gap: scan.gap.tight },
  share: { flex: 1, minWidth: 0, minHeight: scan.room.controls.height, paddingHorizontal: scan.gap.tight },
  stops: { minHeight: scan.room.controls.quietHeight, justifyContent: 'center' },
  centred: { textAlign: 'center' },
});
