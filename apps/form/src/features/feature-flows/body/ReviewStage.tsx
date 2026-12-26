// The stage with everything a person touches or reads on it: drag sideways to move through the rep like a film, tap to
// play or stop, the rep's name and clock in the top corners, and the coach's note that points at the spot on the body
// its cue is about. The words are real text beside the picture, never part of the image.
//
// Where words may stand is settled once: readings go down the open left side at the height of what they measure, the
// clock keeps the top right corner, and captions stand in the strip of sand under the feet. Nothing is ever laid over
// the face, the plate or the clock. When another rep stands on the left, the readings move to the open right side.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../shared/motionProvider';
import { typeStyles } from '../../../variants/a/theme';
import { T, useFlowEnv } from '../kit';
import { FormStage, stageHeight, toStagePoint } from './FormStage';
import { Thread, usePen } from './motion';
import { review } from './review.tokens';
import {
  barPath, bodyPoint, CM_PER_UNIT, hipAgainstKnee, openingProgress, partStart, repReadout, repSeconds, REVIEW_ANCHOR, REVIEW_FLOOR_Y, REVIEW_LINE_X,
  reviewFrame, type Lens, type RepReview, type ReviewFrame,
} from './reviewModel';
import { scrubTo, usePlayer, type Player } from './reviewPlayer';
import { elbowBack, jointTags, stageOverlays } from './stageLayout';

const R = review.stage;
const K = review.mark;
const L = review.light;
const VIEW = R.view;
const NBSP = '\u00a0';
const REFERENCE_WIDTH = 390;
/** A finger that moves less than this has tapped. */
export const TAP_SLOP = 6;
const oneDecimal = (value: number) => value.toFixed(1);
const lineHeight = (role: 'caption' | 'meta' | 'bodyStrong') => typeStyles[role].lineHeight ?? 0;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** What the lens draws, in one short line. */
const LENS_NOTE: Record<Lens, string> = {
  path: 'Dashed line: the middle of your foot.',
  depth: `Dashed line: knee${NBSP}height`,
  pace: `One dot every 0.2${NBSP}s. Wider is faster.`,
  angles: 'As seen from the side',
};
const SHORT_PACE_NOTE = `One dot every 0.2${NBSP}s`;

/** On the web the page keeps vertical drags for scrolling and hands sideways ones to the stage. */
const SIDEWAYS = (Platform.OS === 'web' ? { touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } : null) as ViewStyle | null;

/** The four live readings of this moment, as label and value. `short` is the label where the picture leaves little room. */
export function angleReadings(frame: ReviewFrame): { key: 'knee' | 'hip' | 'back' | 'bar'; label: string; short: string; value: string }[] {
  const cm = (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT;
  const away = oneDecimal(Math.abs(cm));
  return [
    { key: 'bar', short: 'Bar',
      // "On line" only when the distance rounds to nothing, so a reading is never hidden.
      ...(away === oneDecimal(0) ? { label: 'Bar', value: `On${NBSP}line` } : { label: cm >= 0 ? 'Bar ahead' : 'Bar behind', value: `${away}${NBSP}cm` }) },
    { key: 'back', label: 'Back lean', short: 'Back', value: `${frame.backLean}°` },
    { key: 'hip', label: 'Hip', short: 'Hip', value: `${frame.hipAngle}°` },
    { key: 'knee', label: 'Knee', short: 'Knee', value: `${frame.kneeAngle}°` },
  ];
}

/** How much the words on the picture have grown: with the text size, up to a cap, because the figure does not grow. */
function useStageScale(max: number = R.textMaxScale) {
  return Math.min(useFlowEnv().fontScale, max);
}

export function ReviewStage({ player, lens, onTap, onScrub }: {
  player: Player; lens: Lens;
  /** A tap on the picture, and the first sideways move of a drag. A swipe up or down is the page's and does neither. */
  onTap: () => void; onScrub: () => void;
}) {
  const { width, large, compact, fontScale } = useFlowEnv();
  const k = useStageScale();
  const height = stageHeight(width, k);
  const [scrubbed, setScrubbed] = useState(false);
  const comparing = usePlayer(player, (state) => state.ghost !== null);
  const live = useRef({ width, onTap, onScrub });
  live.current = { width, onTap, onScrub };
  const responder = useMemo(() => {
    // Where the rep was when the finger first moved sideways, or null while the touch could still be a tap or a scroll.
    let from: number | null = null;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_event, { dx, dy }) => Math.abs(dx) > TAP_SLOP && Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: () => { from = null; },
      onPanResponderMove: (_event, { dx, dy }) => {
        if (from === null) {
          if (Math.abs(dx) < TAP_SLOP || Math.abs(dx) < Math.abs(dy)) return;
          live.current.onScrub();
          from = player.get().progress - dx / live.current.width;
          setScrubbed(true);
        }
        scrubTo(player, from + dx / live.current.width);
      },
      onPanResponderRelease: (_event, { dx, dy }) => { if (from === null && Math.hypot(dx, dy) < TAP_SLOP) live.current.onTap(); },
      // Until a drag is clearly sideways the page may still take it to scroll.
      onPanResponderTerminationRequest: () => from === null,
    });
  }, [player]);

  const padX = compact ? R.padXCompact : R.padX;
  /** The lowest edge of the words in the two top corners: readings that climb with the bar stop under them. */
  const underTitle = large ? 0 : R.padTop + lineHeight('bodyStrong') * fontScale + R.captionGap / 2;
  const underClock = large ? 0 : R.padTop + (lineHeight('bodyStrong') + lineHeight('caption')) * fontScale + R.captionGap / 2;

  return (
    <View style={[{ width, height }, SIDEWAYS]} {...responder.panHandlers}>
      <FormStage player={player} lens={lens} width={width} textPt={R.textPt * k} textScale={k} testID="review-stage" />
      <Light player={player} width={width} />
      {lens === 'path' ? <DriftPill player={player} width={width} under={comparing ? underClock : underTitle} beside={comparing} /> : null}
      {lens === 'depth' ? <DepthPill player={player} width={width} short={compact || large} /> : null}
      {large ? null : (
        <>
          {/* Beside another rep both are named under their feet instead, so the left side belongs to that rep. */}
          <View style={[s.corner, { left: padX }, comparing && s.gone]}><RepTitle player={player} /></View>
          <View style={[s.corner, { right: padX }]}><Clock player={player} /></View>
          {lens === 'angles' ? <AngleTags player={player} width={width} padX={padX} underTitle={underTitle} underClock={underClock} beside={comparing} short={comparing || compact} /> : null}
        </>
      )}
      <Captions player={player} lens={lens} width={width} padX={padX} scrubbed={scrubbed} />
      {comparing ? null : <CoachNote player={player} lens={lens} width={width} />}
    </View>
  );
}

/* ---------------- words on the stage ---------------- */

/**
 * Words that ride on the picture. They grow with the text size up to a cap, because the figure they point at does not
 * grow; every one of them is also said at full size below the stage.
 */
function StageText({ role = 'caption', color, max, children }: { role?: 'caption' | 'meta' | 'bodyStrong'; color?: string; max?: number; children: string }) {
  const k = useStageScale(max);
  const base = typeStyles[role];
  return <T role={role} fixed style={[s.tabular, s.strong, { fontSize: (base.fontSize ?? 0) * k, lineHeight: (base.lineHeight ?? 0) * k }, color ? { color } : null]}>{children}</T>;
}

/**
 * The bar's distance from the mid-foot line, at the bar's own height and just clear of the plate: on the open side
 * behind the lifter, or in front when another rep stands there. Its edge nearest the plate is the one that is fixed, so
 * a wider typeface grows into the open air.
 */
function DriftPill({ player, width, under, beside }: { player: Player; width: number; under: number; beside: boolean }) {
  const { compact } = useFlowEnv();
  const max = compact ? R.pillMaxScaleCompact : R.textMaxScale;
  const k = useStageScale(max);
  const state = usePlayer(player, (current) => current);
  const rep = player.reps[state.index];
  const { drift } = stageOverlays(rep, state.frame, state.progress, VIEW.width / width, { view: VIEW, lens: 'path' });
  const before = state.landed && rep.before && !beside ? rep.before : null;
  if (!drift && !before) return null;
  const [front, barY] = toStagePoint([state.frame.bar[0] + R.plate, state.frame.bar[1]], width);
  const [back] = toStagePoint([state.frame.bar[0] - R.plate, 0], width);
  // The arm reaches further back than the plate, so the reading under the first one starts clear of the elbow.
  const [elbow] = toStagePoint([elbowBack(state.frame), 0], width);
  const half = (lineHeight('meta') * k) / 2 + R.pillPadY;
  const top = Math.max(barY - half, under);
  const side = beside ? { left: Math.round(front + R.pillClear), alignItems: 'flex-start' as const }
    : { right: Math.round(width - back + R.pillClear), alignItems: 'flex-end' as const, maxWidth: Math.round(back - R.pillClear - R.pillEdge) };
  return (
    <View style={[s.readings, side, { top: Math.round(top) }]}>
      {drift ? <View testID="review-drift" style={s.pill}><StageText role="meta" max={max} color={review.color.onThread}>{drift.pill.text.replace(' ', NBSP)}</StageText></View> : null}
      {before ? <Before set={before.set} rep={before.rep} max={max} clear={Math.max(0, Math.round(back - elbow))} /> : null}
    </View>
  );
}

/** What the same rep read in the set before, with a piece of its pale line as the key. */
function Before({ set, rep, max, clear }: { set: number; rep: RepReview; max: number; clear: number }) {
  const { compact } = useFlowEnv();
  const cm = useMemo(() => oneDecimal(repReadout(rep).driftCm), [rep]);
  return (
    <Opening style={[s.tag, s.fromRight, { marginRight: clear }]}>
      <View testID="review-before" accessible accessibilityLabel={`In set ${set} the bar was ${cm} centimetres ahead here`} style={s.keyRow}>
        {/* A small phone has room for the words only; the pale line is the one other line on the picture. */}
        {compact ? null : <View style={s.beforeKey} />}
        <StageText max={max} color={review.color.quietText}>{`Set${NBSP}${set}:${NBSP}${cm}${NBSP}cm`}</StageText>
      </View>
    </Opening>
  );
}

/** Where the hip is against the knee line, resting on the open end of that line. */
function DepthPill({ player, width, short }: { player: Player; width: number; short: boolean }) {
  const { compact } = useFlowEnv();
  const top = usePlayer(player, (state) => Math.round(toStagePoint([0, state.frame.knee[1]], width)[1]));
  const words = usePlayer(player, (state) => {
    const hip = hipAgainstKnee(state.frame);
    return hip.side === 'level' ? 'Hip level' : `${short ? '' : 'Hip '}${hip.cm}${NBSP}cm ${hip.side}`;
  });
  return (
    <View style={[s.onLine, { right: compact ? R.pillEdge : R.padX, top: top - R.pillLift }]}>
      <View testID="review-depth" style={s.pill}><StageText role="meta" max={compact ? R.pillMaxScaleCompact : undefined} color={review.color.onThread}>{words}</StageText></View>
    </View>
  );
}

export function RepTitle({ player }: { player: Player }) {
  const id = usePlayer(player, (state) => player.reps[state.index].id);
  return <T role="bodyStrong" accessibilityRole="header" testID="review-rep-title">{`Rep ${id} of ${player.reps.length}`}</T>;
}

export function Clock({ player, inline }: { player: Player; inline?: boolean }) {
  const now = usePlayer(player, (state) => oneDecimal(state.progress * repSeconds(player.reps[state.index])));
  const total = usePlayer(player, (state) => oneDecimal(repSeconds(player.reps[state.index])));
  return (
    <View accessible accessibilityLabel={`${now} of ${total} seconds`} style={inline ? s.clockInline : s.clock}>
      <T role="bodyStrong" style={s.tabular} testID="review-clock">{`${now} s`}</T>
      <T role="caption" tone="secondary" style={s.tabular}>{`of ${total} s`}</T>
    </View>
  );
}

/* ---------------- the captions, in the sand ---------------- */

/** What the lines are, at full size under the stage, for large text. */
export function LensNote({ lens }: { lens: Lens }) {
  return <T role="caption" testID="review-lens-note">{LENS_NOTE[lens]}</T>;
}

/**
 * One line in the strip of sand. It names the mark under the foot, or says what the lens's lines are; the drag is
 * mentioned until the person has dragged. Beside another rep it names the two lifters instead.
 */
function Captions({ player, lens, width, padX, scrubbed }: { player: Player; lens: Lens; width: number; padX: number; scrubbed: boolean }) {
  const { compact, large } = useFlowEnv();
  const reduce = useReduceMotion();
  const k = useStageScale();
  const id = usePlayer(player, (state) => player.reps[state.index].id);
  const other = usePlayer(player, (state) => (state.ghost === null ? 0 : player.reps[state.ghost].id));
  const row = { bottom: review.lens.lift, height: Math.round(R.band * k) - review.lens.lift };
  const [foot] = toStagePoint([REVIEW_LINE_X, 0], width);
  const [otherFoot] = toStagePoint([REVIEW_LINE_X - R.beside.step, 0], width);
  if (other) {
    return (
      <View style={[s.captions, row]} testID="review-beside">
        <Under x={otherFoot}>{`Rep${NBSP}${other}`}</Under>
        <Under x={foot}>{`Rep${NBSP}${id}`}</Under>
      </View>
    );
  }
  const hint = !scrubbed && !(lens === 'pace' && !compact);
  const note = lens === 'pace' && compact ? SHORT_PACE_NOTE : LENS_NOTE[lens];
  return (
    <View style={[s.captions, row, { paddingHorizontal: padX }]}>
      {lens === 'path' ? <Under x={foot}>Mid-foot</Under> : large ? null : <Passing key={lens} stays={!compact}><T role="caption" testID="review-lens-note">{note}</T></Passing>}
      {!large && reduce && compact ? <T role="caption" style={s.hint} testID="review-reduce-note">Tap to step</T>
        : hint && !large ? <T role="caption" style={s.hint}>Drag to move</T> : null}
    </View>
  );
}

/** A word centred under a foot, however wide its letters are. */
const Under = ({ x, children }: { x: number; children: string }) => (
  <View style={[s.under, { left: x - R.band * 3, width: R.band * 6 }]}><StageText>{children}</StageText></View>
);

/** A line that has said what it has to say after a few seconds, and then leaves the picture alone. */
function Passing({ stays, children }: { stays: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const shown = useSharedValue(1);
  useEffect(() => {
    shown.value = 1;
    if (stays) return undefined;
    // A timer, not an animation delay: Reduce Motion skips those, and the line would be gone before it could be read.
    const timer = setTimeout(() => { shown.value = reduce ? 0 : withTiming(0, { duration: review.time.noteFadeMs }); }, review.time.noteMs);
    return () => { clearTimeout(timer); cancelAnimation(shown); };
  }, [stays, reduce, shown]);
  const motion = useAnimatedStyle(() => ({ opacity: shown.value }));
  return <Reanimated.View style={motion}>{children}</Reanimated.View>;
}

/* ---------------- the angles ---------------- */

/** The angles lens in words: each reading sits beside the part of the body it measures and moves with it. */
function AngleTags({ player, width, padX, underTitle, underClock, beside, short }: {
  player: Player; width: number; padX: number; underTitle: number; underClock: number; beside: boolean; short: boolean;
}) {
  const { fontScale } = useFlowEnv();
  const frame = usePlayer(player, (state) => state.frame);
  const readings = angleReadings(frame);
  const tagHeight = lineHeight('caption') * fontScale + R.pillPadY * 2;
  if (beside) {
    // Another rep has the left side: the four readings stand still in a column on the open right.
    return (
      <View style={[s.column, { right: padX, top: underClock }]} testID="review-angles">
        {readings.map((reading) => <AngleTag key={reading.key} reading={reading} short={short} />)}
      </View>
    );
  }
  const tags = jointTags(frame, VIEW, VIEW.width / width, { spacePt: tagHeight + R.captionGap / 2, topPt: underTitle + tagHeight / 2, plateRadius: R.plate });
  return (
    <View style={s.tags} testID="review-angles">
      {tags.map((tag) => {
        const reading = readings.find((item) => item.key === tag.key)!;
        const side = tag.side === 'right' ? { left: Math.round(tag.x + R.pillClear) } : { right: Math.round(width - tag.x + R.pillClear) };
        return <View key={tag.key} style={[s.level, side, { top: Math.round(tag.y) }]}><AngleTag reading={reading} short={short} /></View>;
      })}
    </View>
  );
}

function AngleTag({ reading, short }: { reading: ReturnType<typeof angleReadings>[number]; short: boolean }) {
  return (
    <View testID={`review-angle-${reading.key}`} accessible accessibilityLabel={`${reading.label} ${reading.value}`} style={[s.tag, s.keyRow]}>
      <StageText color={review.color.quietText}>{short || reading.key === 'bar' ? reading.short : reading.label}</StageText>
      <StageText>{reading.value}</StageText>
    </View>
  );
}

/** The same four readings under the stage, where the largest text has room. */
export function AngleList({ player }: { player: Player }) {
  const frame = usePlayer(player, (state) => state.frame);
  return (
    <View style={s.list} testID="review-angles">
      {angleReadings(frame).map((reading) => (
        <View key={reading.key} accessible accessibilityLabel={`${reading.label} ${reading.value}`} style={s.listRow}>
          <T tone="secondary" style={s.shrink}>{reading.label}</T>
          <T role="bodyStrong" style={s.tabular}>{reading.value}</T>
        </View>
      ))}
    </View>
  );
}

/* ---------------- the coach's note ---------------- */

function CoachNote({ player, lens, width }: { player: Player; lens: Lens; width: number }) {
  const landed = usePlayer(player, (state) => state.landed);
  const index = usePlayer(player, (state) => state.index);
  const rep = player.reps[index];
  // It belongs to the lens the cue is about; someone looking at another reading gets a clear view of that one.
  if (!landed || !rep.mark || lens !== rep.focus) return null;
  return <Note key={rep.id} rep={rep} width={width} />;
}

/** A dot on the body, a fine line out from it, and then a small note that opens from the end of the line. */
function Note({ rep, width }: { rep: RepReview; width: number }) {
  const { words, at } = rep.mark!;
  const drawn = usePen({ durationMs: K.leaderMs });
  const [x, y] = useMemo(() => toStagePoint(bodyPoint(reviewFrame(rep, openingProgress(rep)), at), width), [rep, at, width]);
  const [acrossPt, upPt] = K.reach[at];
  const k = width / REFERENCE_WIDTH;
  const endX = x + acrossPt * k;
  const endY = y + upPt * k;
  const side = acrossPt > 0 ? { left: endX, maxWidth: width - endX - K.edge } : { right: width - endX, maxWidth: endX - K.edge };
  return (
    <View style={s.tags} testID="review-mark">
      <Svg width={width} height={stageHeight(width)} style={s.tags} {...hidden}>
        <Thread d={`M ${x} ${y} L ${endX} ${endY}`} length={Math.hypot(endX - x, endY - y)} drawn={drawn} stroke={review.color.clay} strokeWidth={K.leaderWidth} />
      </Svg>
      <View style={[s.noteDot, { left: x - K.dot / 2, top: y - K.dot / 2 }]} />
      <View style={[s.level, side, { top: endY }]}>
        <Opening delayMs={K.leaderMs} style={[s.note, acrossPt > 0 ? s.fromLeft : s.fromRight]}><StageText role="bodyStrong">{words}</StageText></Opening>
      </View>
    </View>
  );
}

/** Opens from the edge its style names as the origin, once, without passing its full size. */
function Opening({ delayMs = 0, style, children }: { delayMs?: number; style: ViewStyle | (ViewStyle | false)[]; children: ReactNode }) {
  const reduce = useReduceMotion();
  const open = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    open.value = reduce ? 1 : withDelay(delayMs, withTiming(1, { duration: K.openMs, easing: Easing.out(Easing.cubic) }));
    return () => cancelAnimation(open);
  }, [open, reduce, delayMs]);
  const motion = useAnimatedStyle(() => ({ opacity: Math.min(1, open.value * 3), transform: [{ scale: K.openFrom + (1 - K.openFrom) * open.value }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

/* ---------------- a smooth rep, answered ---------------- */

/** When a smooth rep has played out, one soft light goes up the bar's path once and comes to rest where the bar is. */
export function Light({ player, width }: { player: Player; width: number }) {
  const index = usePlayer(player, (state) => state.index);
  const smooth = usePlayer(player, (state) => (player.reps[state.index].verdict === 'steady' ? state.finished : 0));
  const reduce = useReduceMotion();
  // Only a finish that happens while this rep is on the stage is answered; coming back to a rep is not a finish.
  const seen = useRef(smooth);
  const [round, setRound] = useState(0);
  useEffect(() => {
    setRound(smooth > seen.current && !reduce ? smooth : 0);
    seen.current = smooth;
  }, [smooth, reduce]);
  if (!round) return null;
  return <Glow key={`${index}-${round}`} rep={player.reps[index]} width={width} />;
}

function Glow({ rep, width }: { rep: RepReview; width: number }) {
  // A rep with a moment to look at folds back to it, so its light rests there; any other ends standing.
  const until = rep.before ? openingProgress(rep) : 1;
  const [xs, ys, steps] = useMemo(() => {
    const up = partStart(rep, 'up');
    const path = barPath(rep, L.samples * 2);
    const points = path.filter((_, index) => { const progress = index / (path.length - 1); return progress >= up && progress <= until; }).map((point) => toStagePoint(point, width));
    return [points.map(([x]) => x), points.map(([, y]) => y), points.map((_, index) => index / Math.max(1, points.length - 1))];
  }, [rep, width, until]);
  const run = useSharedValue(0);
  useEffect(() => {
    run.value = withTiming(1, { duration: L.ms, easing: Easing.inOut(Easing.quad) });
    return () => cancelAnimation(run);
  }, [run]);
  const { rise, settle, size } = L;
  const motion = useAnimatedStyle(() => {
    const along = Math.min(1, run.value / rise);
    return {
      opacity: interpolate(run.value, [0, 0.12, rise, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: interpolate(along, steps, xs) - size / 2 }, { translateY: interpolate(along, steps, ys) - size / 2 },
        { scale: interpolate(run.value, [rise, 1], [1, settle], 'clamp') },
      ],
    };
  });
  return (
    <Reanimated.View style={[s.light, motion]} {...hidden}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <RadialGradient id="review-light" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={review.color.paper} stopOpacity={1} /><Stop offset="0.28" stopColor={review.color.sunGlow} stopOpacity={0.9} />
            <Stop offset="1" stopColor={review.color.sun} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={32} cy={32} r={32} fill="url(#review-light)" />
      </Svg>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  strong: { fontFamily: review.font.strong },
  shrink: { flexShrink: 1 },
  gone: { opacity: 0 },
  corner: { position: 'absolute', top: R.padTop, pointerEvents: 'none' },
  clock: { alignItems: 'flex-end' },
  clockInline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: review.transport.clockGap },
  captions: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: R.captionGap, pointerEvents: 'none' },
  hint: { marginLeft: 'auto' },
  under: { position: 'absolute', alignItems: 'center' },
  tags: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  column: { position: 'absolute', alignItems: 'flex-end', gap: R.captionGap / 2, pointerEvents: 'none' },
  // A point at some height on the stage: whatever sits in it is centred on that height, however tall its words are.
  level: { position: 'absolute', height: 0, justifyContent: 'center', alignItems: 'flex-start', overflow: 'visible', pointerEvents: 'none' },
  onLine: { position: 'absolute', height: 0, justifyContent: 'flex-end', overflow: 'visible', pointerEvents: 'none' },
  readings: { position: 'absolute', gap: R.captionGap / 2, pointerEvents: 'none' },
  pill: { paddingHorizontal: R.pillPadX, paddingVertical: R.pillPadY, borderRadius: R.tagRadius, backgroundColor: review.color.thread },
  tag: { paddingHorizontal: R.tagPadX, paddingVertical: R.pillPadY, borderRadius: R.tagRadius, backgroundColor: review.color.tag },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: R.tagLabelGap },
  beforeKey: { width: R.before.key, height: R.before.keyHeight, borderRadius: R.before.keyHeight, borderWidth: R.before.keyEdge, borderColor: review.color.quiet, backgroundColor: review.color.paper },
  list: { gap: R.tagGap },
  listRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: R.tagGap },
  noteDot: {
    position: 'absolute', width: K.dot, height: K.dot, borderRadius: K.dot, backgroundColor: review.color.clay, borderWidth: K.dotRing, borderColor: review.color.paper,
  },
  note: { paddingHorizontal: K.padX, paddingVertical: K.padY, borderRadius: K.radius, borderCurve: 'continuous', backgroundColor: review.color.paper, boxShadow: review.shadow.chip },
  fromLeft: { transformOrigin: 'left center' },
  fromRight: { transformOrigin: 'right center' },
  light: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
});
