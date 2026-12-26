// Step into view: the lifter walks into the picture and the camera says, in words big enough to read from three steps
// away, what it can now see. Each check lands when it becomes true. Nothing is filmed until the person asks, and then a
// hands-free count gives them time to walk back; the figure takes the bar while it counts.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { Land, Thread, usePen } from './motion';
import {
  ANKLE, CHECKS, clamp01, easeInOut, easeOut, foldRig, HOLDING, RACKED_BAR, standAt, STEP_LENGTH, takeBar, through, walkPose,
} from './scanModel';
import type { RoomLayout } from './scanLayout';
import { BarEnd, Bump, framePath, LifterLayer, Plate, Room, Sun } from './ScanStage';
import { Pill, SampleNote, TopRow, useClock, useStepName, Words } from './ScanParts';
import { scan } from './scan.tokens';

const M = scan.motion;
const STRIDES = 2;
const WALK_MS = (STRIDES + 1) * M.stepMs;
/** When each check becomes true: both feet in place, the body settled side-on, then the bar. */
const CHECK_AT = [WALK_MS + 80, WALK_MS + 80 + M.checkGapMs, WALK_MS + 80 + M.checkGapMs * 2] as const;
const CLEAR_AT = CHECK_AT[2] + M.checkGapMs * 0.8;
const OUTLINE_X = 107;
const OUTLINE_Y = 135;
const OUTLINE = framePath(0, 0, 60, 104);

type Phase = 'checking' | 'clear' | 'back' | 'counting';

export function ScanFrame({ layout, onStart, onClose }: { layout: RoomLayout; onStart: () => void; onClose: () => void }) {
  const reduce = useReduceMotion();
  const { gutter, large } = useFlowEnv();
  const [passed, setPassed] = useState(reduce ? CHECKS.length : 0);
  const [phase, setPhase] = useState<Phase>(reduce ? 'clear' : 'checking');
  const [left, setLeft] = useState(3);
  useStepName('Step into view');

  // The count: walk back, then three, two, one. Cancelling clears every timer at once.
  useEffect(() => {
    if (phase !== 'back' && phase !== 'counting') return undefined;
    const timer = setTimeout(() => {
      if (phase === 'back') { setLeft(3); setPhase('counting'); haptic('medium'); return; }
      if (left > 1) { setLeft(left - 1); haptic('medium'); return; }
      onStart();
    }, phase === 'back' ? M.walkBackMs : M.countMs);
    return () => clearTimeout(timer);
  }, [left, onStart, phase]);

  const counting = phase === 'back' || phase === 'counting';
  const { tall } = layout;
  const head = tall ? scan.words.frame : scan.words.frameShort;
  const check = tall ? scan.words.check : scan.words.checkShort;
  // A small screen with large text shows the check that landed last, so the lifter always keeps their place in view.
  const oneAtATime = large && !tall;
  const shown = CHECKS.map((label, index) => ({ label, index })).filter(({ index }) => !oneAtATime || index === Math.min(passed, CHECKS.length - 1));
  const title = phase === 'checking' ? 'Step into view' : phase === 'clear' ? 'Lovely, that’s a clear view.' : phase === 'back' ? 'Walk back to your spot' : 'Take the bar';

  return (
    <View testID="scan-frame" style={styles.fill}>
      <Room layout={layout} sun={<Sun layout={layout} notch={0} />} />
      <FrameScene layout={layout} phase={phase} left={left} onCheck={setPassed} onClear={() => setPhase((now) => (now === 'checking' ? 'clear' : now))} />

      <View style={[styles.words, { top: layout.wordsTop, paddingHorizontal: gutter }]}>
        <Words size={head.size} line={head.line} role="sectionTitle" accessibilityRole="header" accessibilityLiveRegion="polite" testID="scan-frame-title">{title}</Words>
        {phase === 'counting' && large ? null : counting ? (
          <Words size={check.size} line={check.line} role="body" tone="secondary" testID="scan-frame-note">
            {phase === 'back' ? 'The count starts when you’re back in view.' : 'First rep whenever you’re ready.'}
          </Words>
        ) : (
          <View style={styles.checks} accessibilityLabel={`${passed} of ${CHECKS.length} checks done`}>
            {shown.map(({ label, index }) => <Check key={label} label={label} done={index < passed} size={check} tall={tall} />)}
          </View>
        )}
      </View>
      {phase === 'counting' ? <Countdown layout={layout} left={left} /> : null}

      <View style={[styles.top, { top: layout.wordsTop - scan.room.topRow - scan.room.wordsGap }]}>
        <TopRow onClose={onClose}><View style={styles.fill} /><SampleNote /></TopRow>
      </View>
      <View style={[styles.controls, { bottom: layout.controlsBottom, paddingHorizontal: gutter }]}>
        {counting || oneAtATime ? null : (
          <Words size={scan.words.note.size} line={scan.words.note.line} role="meta" tone="secondary" style={styles.sideNote}>A side view, so the figure doesn’t turn.</Words>
        )}
        {counting
          ? <Pill kind="quiet" label="Cancel the count" icon="x" onPress={() => { setLeft(3); setPhase('clear'); }} testID="scan-cancel-count" />
          : phase === 'clear'
            ? <Pill label="Start filming" onPress={() => setPhase('back')} testID="scan-start" />
            : <Pill kind="quiet" label="Start without the checks" onPress={() => { setPassed(CHECKS.length); setPhase('back'); }} testID="scan-start" />}
      </View>
    </View>
  );
}

/** One thing the camera can see. Its words are always there; the tick lands when it is true. */
const Check = memo(function Check({ label, done, size, tall }: { label: string; done: boolean; size: { size: number; line: number }; tall: boolean }) {
  const mark = tall ? scan.words.tick : scan.words.tickShort;
  return (
    <View accessible accessibilityLabel={`${label}: ${done ? 'yes' : 'not yet'}`} accessibilityLiveRegion="polite"
      style={[styles.check, { minHeight: tall ? scan.words.checkRow : scan.words.checkRowShort }]}>
      <Land playKey={done ? 1 : 0}>
        <View style={[styles.tick, { width: mark, height: mark }, done ? styles.tickDone : styles.tickWaiting]}>
          {done ? <Icon name="check" size={mark * scan.words.tickGlyph} color={scan.color.onAction} /> : null}
        </View>
      </Land>
      <Words size={size.size} line={size.line} role="sectionTitle" tone={done ? 'ink' : 'secondary'} style={styles.fill}>{label}</Words>
    </View>
  );
});

/** A giant number with a ring drawn round it like a pen, once a second. It stands where the rep count will be. */
function Countdown({ layout, left }: { layout: RoomLayout; left: number }) {
  const reduce = useReduceMotion();
  const size = scan.words.countdown[layout.tall ? 'tall' : 'short'];
  const drawn = usePen({ playKey: left, durationMs: scan.motion.countMs });
  const r = (size - scan.words.ring) / 2;
  const ring = { d: `M0 ${-r} A${r} ${r} 0 1 1 -0.01 ${-r}`, length: 2 * Math.PI * r };
  return (
    <View style={[styles.countdown, { left: layout.sun.x - size / 2, top: layout.sun.topY - size / 2 }]}>
      <Bump playKey={reduce ? 0 : left}>
        <View style={{ width: size, height: size }}>
          <View style={styles.countDisc} />
          <View style={styles.countRing}>
            <Svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}>
              <Thread drawn={drawn} length={ring.length} d={ring.d} stroke={scan.color.thread} strokeWidth={scan.words.ring} />
            </Svg>
          </View>
          <View style={styles.countNumber}>
            <T fixed role="stat" accessibilityLiveRegion="assertive" style={{ fontSize: size * 0.72, lineHeight: size * 0.8 }} testID="scan-count">{left}</T>
          </View>
        </View>
      </Bump>
    </View>
  );
}

/** Walks in, stands under the bar, and (while the count runs) takes it. Redraws alone. */
function FrameScene({ layout, phase, left, onCheck, onClear }: {
  layout: RoomLayout; phase: Phase; left: number; onCheck: (passed: number) => void; onClear: () => void;
}) {
  const reduce = useReduceMotion();
  const counting = phase === 'counting';
  const arriving = phase === 'checking';
  const ms = useClock(!reduce && (arriving || phase === 'clear'));
  const takeMs = useClock(!reduce && counting);
  const at = reduce || counting || phase === 'back' ? CLEAR_AT + M.drawMs : ms;

  const landed = useRef(reduce ? CHECKS.length : 0);
  useEffect(() => {
    if (!arriving) return;
    const passed = CHECK_AT.filter((when) => at >= when).length;
    if (passed !== landed.current) { landed.current = passed; onCheck(passed); haptic('light'); }
    if (at >= CLEAR_AT) onClear();
  }, [arriving, at, onCheck, onClear]);

  // From just outside the left edge to the spot under the bar, feet planted all the way.
  const startX = ANKLE[0] - STRIDES * STEP_LENGTH;
  const figure = useMemo(() => {
    if (counting) return reduce ? { solved: left > 1 ? standAt(ANKLE[0]) : HOLDING.solved, bar: left > 1 ? RACKED_BAR : HOLDING.bar } : takeBar(clamp01(takeMs / (M.countMs * 1.9)));
    const walk = through(at, 0, WALK_MS);
    if (walk >= 1) return { solved: foldRig(walkPose(1, STRIDES, startX, 1).solved, standAt(ANKLE[0]), easeOut(through(at, WALK_MS, 240))), bar: RACKED_BAR };
    return { solved: walkPose(walk, STRIDES, startX, 1).solved, bar: RACKED_BAR };
  }, [at, counting, left, reduce, startX, takeMs]);

  const drawn = easeOut(through(at, WALK_MS - 260, M.drawMs));
  const glow = through(at, CHECK_AT[2], 420);
  const spark = glow > 0 && glow < 1 ? Math.sin(Math.PI * glow) : 0;
  const label = counting ? 'The paper figure takes the bar from the stand.' : 'The paper figure stands side-on under the bar, with head and feet inside the outline.';
  return (
    <LifterLayer layout={layout} solved={figure.solved} label={label}
      behind={<>{counting ? null : <Outline closing={easeInOut(through(at, WALK_MS * 0.4, WALK_MS * 0.6))} drawn={drawn} clear={clamp01((at - CLEAR_AT) / 380)} />}<Plate at={figure.bar} glow={spark} /></>}
      front={at >= WALK_MS ? <BarEnd at={figure.bar} /> : null} />
  );
}

/** The framing outline: a quiet dashed mount closes in as the lifter arrives, then one thread is drawn round them. */
function Outline({ closing, drawn, clear }: { closing: number; drawn: number; clear: number }) {
  const wide = 1.14 - 0.14 * closing;
  return (
    <G transform={`translate(${OUTLINE_X} ${OUTLINE_Y}) scale(${wide} 1)`}>
      {clear > 0 ? <Path d={OUTLINE.d} fill="none" stroke={scan.color.sun} strokeOpacity={scan.opacity.sunUnder} strokeWidth={scan.line.outline + scan.line.underline * clear} /> : null}
      <Path d={OUTLINE.d} fill="none" stroke={scan.color.rackDeep} strokeWidth={scan.line.guide} strokeDasharray="1 5" strokeLinecap="round" />
      {drawn > 0 ? (
        <Path d={OUTLINE.d} fill="none" stroke={scan.color.thread} strokeWidth={scan.line.outline} strokeLinecap="round"
          strokeDasharray={`${OUTLINE.length} ${OUTLINE.length}`} strokeDashoffset={OUTLINE.length * (1 - drawn)} />
      ) : null}
    </G>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  words: { position: 'absolute', left: 0, right: 0, gap: scan.gap.hair },
  checks: { gap: 0, marginTop: scan.gap.hair },
  check: { flexDirection: 'row', alignItems: 'center', gap: scan.words.tickGap },
  tick: { borderRadius: scan.control.radius, alignItems: 'center', justifyContent: 'center' },
  tickDone: { backgroundColor: scan.color.action },
  tickWaiting: { borderWidth: scan.words.tickRing, borderColor: scan.color.control, borderStyle: 'dashed' },
  top: { position: 'absolute', left: 0, right: 0 },
  controls: { position: 'absolute', left: 0, right: 0, gap: scan.gap.block },
  sideNote: { textAlign: 'center' },
  countdown: { position: 'absolute', alignItems: 'center', pointerEvents: 'none' },
  countDisc: { ...StyleSheet.absoluteFill, borderRadius: scan.control.radius, backgroundColor: scan.color.glass, borderWidth: scan.words.ring, borderColor: scan.color.sun },
  countRing: { ...StyleSheet.absoluteFill },
  countNumber: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
