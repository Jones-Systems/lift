// Form review: a side-view replay of one recorded set, for the lifter to look at their own lift. The stage
// shows one moment; the transport scrubs through the rep, and its three segments are the rep's tempo. Every
// reading on the picture is repeated underneath as text. Copy rules: describe what happened in plain words,
// offer at most one cue per rep, and never score, diagnose or change the plan.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Icon, semanticIcon } from '../../shared/icons';
import { PaperFigure } from '../../shared/illustration';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { Card, Note, QuietButton, SectionTitle, Stack, T, Tag, useFlowEnv } from '../kit';
import { flow, t } from '../tokens';
import { FormStage, STAGE_LEGEND, StageKey } from './FormStage';
import {
  CM_PER_UNIT, DEPTH_WORDS, hipAgainstKnee, openingProgress, partStart, REP_PART_LABEL, REP_PARTS, repMoment, repReadout, repSeconds,
  REVIEW_LINE_X, reviewFrame, SAMPLE_SET, type RepPart, type RepReview,
} from './reviewModel';

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const oneDecimal = (value: number) => value.toFixed(1);

function driftWords(cm: number, side: 'ahead' | 'behind'): string {
  if (cm < 2) return `The bar stayed within ${oneDecimal(Math.max(cm, 0.5))} cm of your mid-foot line.`;
  return `The bar moved ${oneDecimal(cm)} cm ${side === 'ahead' ? 'ahead of' : 'behind'} your mid-foot line.`;
}

const PART_WORDS: Record<RepPart, string> = { down: 'lowering', pause: 'at the bottom', up: 'standing up' };

export function FormReview({ empty }: { empty?: boolean }) {
  if (empty) return <EmptyReview />;
  return <Review />;
}

function EmptyReview() {
  return (
    <Card testID="review-empty">
      <View style={s.emptyArt}><PaperFigure movement="squat" size={flow.rep.emptyFigure} /></View>
      <T role="sectionTitle" accessibilityRole="header">No set to review yet</T>
      <T tone="secondary">Film a set from the side with your whole body in view. It appears here as a replay you can move through, one rep at a time.</T>
      <Note tone="info" text="Form draws the replay as a paper figure. Your video stays on your phone and is never shown to anyone." />
      <QuietButton label="How to film a set" icon="circle-play" testID="review-empty-how" />
    </Card>
  );
}

function Review() {
  const reps = SAMPLE_SET.reps as readonly RepReview[];
  const reduce = useReduceMotion();
  const { stacked } = useFlowEnv();
  const [repIndex, setRepIndex] = useState(3);
  const rep = reps[repIndex];
  const [progress, setProgress] = useState(() => openingProgress(rep));
  const [playing, setPlaying] = useState(false);

  const select = useCallback((index: number) => {
    setPlaying(false);
    setRepIndex(index);
    setProgress(openingProgress(reps[index]));
  }, [reps]);

  // Clock-driven replay: progress is elapsed time over the rep's own length, so every refresh rate agrees.
  useEffect(() => {
    if (!playing || reduce) return undefined;
    const total = repSeconds(rep) * 1000;
    let last: number | null = null;
    let frame = requestAnimationFrame(function tick(now: number) {
      const elapsed = last === null ? 0 : now - last;
      last = now;
      let done = false;
      setProgress((value) => {
        const next = value + elapsed / total;
        done = next >= 1;
        return done ? 1 : next;
      });
      if (done) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, reduce, rep]);

  const stops = useMemo(() => [0, partStart(rep, 'pause') + 0.0001, partStart(rep, 'up') + (1 - partStart(rep, 'up')) * 0.5, 1], [rep]);
  const toggle = () => {
    haptic('light');
    if (reduce) {
      // Reduce Motion: no sweep. Each press steps to the next named moment of the rep.
      const next = stops.find((stop) => stop > progress + 0.001);
      setProgress(next ?? 0);
      return;
    }
    if (!playing && progress >= 1) setProgress(0);
    setPlaying((value) => !value);
  };
  const seek = useCallback((value: number) => { setPlaying(false); setProgress(clamp01(value)); }, []);

  const frame = useMemo(() => reviewFrame(rep, progress), [rep, progress]);
  const readout = useMemo(() => repReadout(rep), [rep]);
  const moment = repMoment(rep, progress);
  const offsetCm = (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT;
  const hipDepth = hipAgainstKnee(frame);
  const stageLabel = `Rep ${rep.id} of ${reps.length}, ${PART_WORDS[moment.part]}. Knee ${frame.kneeAngle} degrees, hip ${frame.hipAngle} degrees, `
    + `back leaning ${frame.backLean} degrees. Bar ${oneDecimal(Math.abs(offsetCm))} centimetres ${offsetCm >= 0 ? 'ahead of' : 'behind'} the mid-foot line. `
    + (hipDepth.side === 'level' ? 'Hip level with the knee line.' : `Hip ${hipDepth.cm} centimetres ${hipDepth.side} the knee line.`);
  const steady = reps.filter((item) => item.verdict === 'steady').length;

  return (
    <>
      <Card level="e2" testID="review-stage-card">
        <View style={s.stageHead}>
          <View style={s.stageTitle}>
            <T role="bodyStrong" accessibilityRole="header" testID="review-rep-title">{`Rep ${rep.id} of ${reps.length}`}</T>
            <T role="meta" tone="secondary">{rep.headline}</T>
          </View>
          <Verdict verdict={rep.verdict} />
        </View>
        <FormStage rep={rep} progress={progress} label={stageLabel} testID="review-stage" />
        <View style={s.legend}>
          {STAGE_LEGEND.map((item) => (
            <View key={item.key} style={s.legendItem}>
              <StageKey kind={item.key} />
              <T role="caption" tone="secondary">{item.label}</T>
            </View>
          ))}
        </View>
        <Transport rep={rep} progress={progress} playing={playing} reduce={reduce} part={moment.part} onToggle={toggle} onSeek={seek} />
        <View style={[s.angles, stacked && s.anglesStacked]} testID="review-angles">
          <Angle label="Knee" value={`${frame.kneeAngle}°`} />
          <Angle label="Hip" value={`${frame.hipAngle}°`} />
          <Angle label="Back lean" value={`${frame.backLean}°`} />
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Rep" style={s.repStrip}>
          {reps.map((item, index) => (
            <Pressable key={item.id} testID={`review-rep-${item.id}`} accessibilityRole="radio" accessibilityState={{ checked: index === repIndex }}
              accessibilityLabel={`Rep ${item.id}, ${item.verdict === 'steady' ? 'steady' : 'worth a look'}`} onPress={() => { haptic('selection'); select(index); }}
              style={({ pressed }) => [s.repChip, index === repIndex && s.repChipOn, pressed && index !== repIndex && s.repChipPressed]}>
              <T role="bodyStrong">{String(item.id)}</T>
              <View style={[s.repMark, item.verdict === 'steady' ? s.repMarkSteady : s.repMarkLook]} />
            </Pressable>
          ))}
        </View>
      </Card>

      <View style={[s.readouts, stacked && s.readoutsStacked]} testID="review-readouts">
        <Readout stacked={stacked} label="Bar path" value={`${oneDecimal(readout.driftCm)} cm ${readout.driftSide}`} detail="furthest from mid-foot" />
        <Readout stacked={stacked} label="Depth" value={readout.depth === 'below' ? 'Below knee' : readout.depth === 'above' ? 'Above knee' : 'Level with knee'} detail="hip crease at the bottom" />
        <Readout stacked={stacked} label="Tempo" value={`${readout.tempo} s`} detail="down · pause · up" />
      </View>

      <Stack gap="block">
        <SectionTitle text="Rep by rep" detail={`${steady} steady, ${reps.length - steady} worth a look. Tap a rep to replay it.`} />
        {reps.map((item, index) => (
          <RepCard key={item.id} rep={item} selected={index === repIndex} onPress={() => select(index)} />
        ))}
      </Stack>

      <Note tone="info" testID="review-scope"
        text="This is a replay of the set you recorded, for you to look at. It isn’t a score, and it doesn’t change your plan." />
    </>
  );
}

function Verdict({ verdict }: { verdict: RepReview['verdict'] }) {
  return verdict === 'steady'
    ? <Tag label="Steady" tone="success" icon="check" />
    : <Tag label="Worth a look" tone="proposed" icon="eye" />;
}

function Angle({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.angle} accessible accessibilityLabel={`${label} ${value}`}>
      <T role="caption" tone="secondary">{label}</T>
      <T role="bodyStrong" style={s.tabular}>{value}</T>
    </View>
  );
}

function Readout({ label, value, detail, stacked }: { label: string; value: string; detail: string; stacked: boolean }) {
  return (
    <View style={[s.readout, stacked && s.readoutStacked]} accessible accessibilityLabel={`${label}: ${value}, ${detail}`}>
      <T role="caption" tone="secondary">{label}</T>
      <T role="bodyStrong">{value}</T>
      <T role="meta" tone="secondary">{detail}</T>
    </View>
  );
}

/* ---------------- transport ---------------- */

function Transport({ rep, progress, playing, reduce, part, onToggle, onSeek }: {
  rep: RepReview; progress: number; playing: boolean; reduce: boolean; part: RepPart; onToggle: () => void; onSeek: (value: number) => void;
}) {
  const width = useRef(1);
  const start = useRef(0);
  const live = useRef({ progress, onSeek });
  live.current = { progress, onSeek };
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderGrant: (event) => {
      start.current = clamp01(event.nativeEvent.locationX / width.current);
      live.current.onSeek(start.current);
    },
    onPanResponderMove: (_event, gesture) => live.current.onSeek(start.current + gesture.dx / width.current),
    onPanResponderTerminationRequest: () => false,
  }), []);
  const onLayout = (event: LayoutChangeEvent) => { width.current = Math.max(1, event.nativeEvent.layout.width); };
  const total = repSeconds(rep);
  const seconds = progress * total;
  const { stacked } = useFlowEnv();
  let before = 0;
  return (
    <View style={s.transport}>
      <View style={s.transportRow}>
        <Pressable testID="review-play" accessibilityRole="button" onPress={onToggle}
          accessibilityLabel={reduce ? 'Next moment of this rep' : playing ? 'Pause replay' : 'Play replay'}
          style={({ pressed }) => [s.play, pressed && s.playPressed]}>
          <Icon name={reduce ? 'skip-forward' : playing ? semanticIcon.pause : semanticIcon.play} color={t.color.onAction} />
        </Pressable>
        <View style={s.trackHost} testID="review-track" onLayout={onLayout} {...responder.panHandlers}
          accessible accessibilityRole="adjustable" accessibilityLabel="Replay position"
          accessibilityValue={{ text: `${oneDecimal(seconds)} of ${oneDecimal(total)} seconds, ${PART_WORDS[part]}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => onSeek(progress + (event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))}>
          <View style={s.track}>
            {REP_PARTS.map((name) => {
              const share = rep.seconds[name] / total;
              const filled = clamp01((progress - before) / share);
              before += share;
              return (
                <View key={name} style={[s.segment, { flexGrow: rep.seconds[name] }]}>
                  <View style={[s.segmentFill, { width: `${Math.round(filled * 100)}%` }]} />
                </View>
              );
            })}
          </View>
          <View style={[s.playhead, { left: `${Math.round(progress * 1000) / 10}%` }]} />
        </View>
      </View>
      {reduce ? (
        // Reduce Motion: the stage never sweeps, so say what the button does instead of leaving a bare skip glyph.
        <T role="caption" tone="secondary" testID="review-reduce-note">Reduce Motion is on, so the button steps to the next moment of the rep instead of playing it.</T>
      ) : null}
      <View style={[s.parts, stacked && s.partsStacked]}>
        {REP_PARTS.map((name) => (
          <Pressable key={name} testID={`review-part-${name}`} accessibilityRole="button" accessibilityState={{ selected: part === name }}
            accessibilityLabel={`${REP_PART_LABEL[name]}, ${oneDecimal(rep.seconds[name])} seconds. Jump to this part.`}
            onPress={() => { haptic('selection'); onSeek(partStart(rep, name) + 0.0001); }}
            style={({ pressed }) => [s.part, stacked && s.partStacked, part === name && s.partOn, pressed && part !== name && s.partPressed]}>
            <T role="caption" tone="secondary">{REP_PART_LABEL[name]}</T>
            <T role="bodyStrong" style={s.tabular}>{`${oneDecimal(rep.seconds[name])} s`}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ---------------- per-rep feedback ---------------- */

function RepCard({ rep, selected, onPress }: { rep: RepReview; selected: boolean; onPress: () => void }) {
  const readout = useMemo(() => repReadout(rep), [rep]);
  return (
    <Pressable testID={`review-card-${rep.id}`} accessibilityRole="button" accessibilityState={{ selected, expanded: selected }}
      accessibilityLabel={`Rep ${rep.id}. ${rep.headline}. ${rep.detail}`} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.repCard, selected && s.repCardOn, pressed && !selected && s.repCardPressed]}>
      <View style={s.repCardHead}>
        <View style={[s.repBadge, rep.verdict === 'steady' ? s.repBadgeSteady : s.repBadgeLook]}>
          <Icon name={rep.verdict === 'steady' ? 'check' : 'eye'} size="inline" color={rep.verdict === 'steady' ? t.color.success : t.color.action} />
        </View>
        <View style={s.repCardText}>
          <T role="caption" tone="secondary">{`Rep ${rep.id}`}</T>
          <T role="bodyStrong">{rep.headline}</T>
        </View>
        <Icon name={selected ? 'chevron-up' : 'chevron-down'} size="inline" color={t.color.secondary} />
      </View>
      {selected ? (
        <View style={s.repBody} testID={`review-card-${rep.id}-body`}>
          <T tone="secondary">{rep.detail}</T>
          <Fact icon="target" text={driftWords(readout.driftCm, readout.driftSide)} />
          <Fact icon="chevrons-down" text={DEPTH_WORDS[readout.depth]} />
          <Fact icon="timer" text={`${oneDecimal(rep.seconds.down)} s down, ${oneDecimal(rep.seconds.pause)} s pause, ${oneDecimal(rep.seconds.up)} s up.`} />
          {rep.cue ? (
            <View style={s.cue}>
              <T role="caption" tone="action">Try next set</T>
              <T role="bodyStrong">{rep.cue}</T>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function Fact({ icon, text }: { icon: 'target' | 'chevrons-down' | 'timer'; text: string }) {
  return (
    <View style={s.fact}>
      <View style={s.factIcon}><Icon name={icon} size="inline" color={t.color.secondary} /></View>
      <T role="meta" style={s.factText}>{text}</T>
    </View>
  );
}

const s = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  emptyArt: { alignItems: 'center' },
  stageHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: flow.frame.tightGap },
  stageTitle: { flexShrink: 1, minWidth: flow.readout.minWidth, gap: flow.readout.textGap },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: flow.stage.legendGap, rowGap: flow.frame.hairGap },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: flow.stage.legendItemGap },

  transport: { gap: flow.transport.gap },
  transportRow: { flexDirection: 'row', alignItems: 'center', gap: flow.transport.gap },
  play: {
    width: flow.transport.button, height: flow.transport.button, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.color.ink,
  },
  playPressed: { backgroundColor: t.color.secondary },
  trackHost: { flex: 1, minHeight: flow.frame.target, justifyContent: 'center', cursor: 'pointer', userSelect: 'none' },
  track: { flexDirection: 'row', gap: flow.transport.trackGap, height: flow.transport.trackHeight },
  segment: { flexBasis: 0, borderRadius: flow.transport.trackRadius, backgroundColor: t.color.line, overflow: 'hidden' },
  segmentFill: { height: '100%', backgroundColor: t.color.action },
  playhead: {
    position: 'absolute', width: flow.transport.playhead, height: flow.transport.playhead, marginLeft: -flow.transport.playhead / 2,
    borderRadius: t.radius.capsule, backgroundColor: t.color.surface, borderWidth: flow.transport.playheadBorder, borderColor: t.color.action,
    boxShadow: flow.shadow.card, pointerEvents: 'none',
  },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: flow.frame.tightGap },
  part: {
    flexGrow: 1, flexBasis: flow.transport.segmentMinWidth, minHeight: flow.frame.target, paddingHorizontal: flow.readout.padding,
    paddingVertical: flow.frame.tightGap, borderRadius: flow.readout.radius, borderCurve: 'continuous', borderWidth: t.stroke.control,
    borderColor: t.color.line, backgroundColor: t.color.surface, gap: flow.readout.textGap,
  },
  partsStacked: { flexDirection: 'column' },
  // A part is a labelled value: label left and value right once the row is the full width.
  partStacked: { flexBasis: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: flow.readout.gap },
  partOn: { borderColor: t.color.ink, backgroundColor: t.color.selection },
  partPressed: { backgroundColor: t.color.selection },

  angles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: flow.frame.sectionGap, rowGap: flow.frame.tightGap },
  anglesStacked: { columnGap: flow.frame.blockGap },
  angle: { gap: flow.readout.textGap },

  repStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: flow.rep.gap },
  repChip: {
    width: flow.rep.chip, height: flow.rep.chip + flow.rep.mark, borderRadius: t.radius.small, borderCurve: 'continuous', alignItems: 'center',
    justifyContent: 'center', gap: flow.frame.hairGap, borderWidth: t.stroke.control, borderColor: t.color.line, backgroundColor: t.color.surface,
  },
  repChipOn: { borderColor: t.color.ink, backgroundColor: t.color.selection, boxShadow: `inset 0 0 0 ${t.stroke.control}px ${t.color.ink}` },
  repChipPressed: { backgroundColor: t.color.selection },
  repMark: { width: flow.rep.mark, height: flow.rep.mark / 3, borderRadius: t.radius.capsule },
  repMarkSteady: { backgroundColor: t.color.success },
  repMarkLook: { backgroundColor: t.color.action, width: flow.rep.mark * 2 },

  readouts: { flexDirection: 'row', flexWrap: 'wrap', gap: flow.readout.gap },
  readoutsStacked: { flexDirection: 'column' },
  // In a column the basis would be a height, so cards must size to their text instead.
  readoutStacked: { flexBasis: 'auto' },
  readout: {
    flexGrow: 1, flexBasis: flow.readout.minWidth, padding: flow.readout.padding, borderRadius: flow.readout.radius, borderCurve: 'continuous',
    backgroundColor: t.color.surface, boxShadow: flow.shadow.card, gap: flow.readout.textGap,
  },

  repCard: {
    padding: flow.rep.cardPadding, borderRadius: flow.rep.cardRadius, borderCurve: 'continuous', backgroundColor: t.color.surface,
    boxShadow: flow.shadow.card, gap: flow.rep.cardGap,
  },
  repCardOn: { boxShadow: `${flow.shadow.raised}, inset 0 0 0 ${flow.rep.selectedWidth}px ${t.color.ink}` },
  repCardPressed: { backgroundColor: t.color.selection },
  repCardHead: { flexDirection: 'row', alignItems: 'center', gap: flow.row.gap },
  repCardText: { flex: 1, minWidth: 0, gap: flow.readout.textGap },
  repBadge: { width: flow.rep.badge, height: flow.rep.badge, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center' },
  repBadgeSteady: { backgroundColor: t.color.successSurface },
  repBadgeLook: { backgroundColor: t.color.selection },
  repBody: { gap: flow.rep.cardGap, paddingTop: flow.frame.hairGap },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.tightGap },
  factIcon: { marginTop: flow.note.iconTop },
  factText: { flex: 1, minWidth: 0 },
  cue: { padding: flow.rep.cuePadding, borderRadius: flow.rep.cueRadius, borderCurve: 'continuous', backgroundColor: t.color.selection, gap: flow.readout.textGap },
});
