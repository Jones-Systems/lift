// The stage with everything a person touches or reads on it: drag sideways to move through the rep like a film, tap to
// play or stop, the rep's name and clock in the quiet corners, and the coach's mark that lands on the figure itself at
// the spot the cue is about. The words are real text beside the picture, never part of the image.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { typeStyles } from '../../../variants/a/theme';
import { T, useFlowEnv } from '../kit';
import { flow } from '../tokens';
import { FormStage, stageHeight, toStagePoint } from './FormStage';
import { Thread, usePen } from './motion';
import { review } from './review.tokens';
import {
  bodyPoint, CM_PER_UNIT, hipAgainstKnee, openingProgress, repMoment, repSeconds, REVIEW_ANCHOR, REVIEW_FLOOR_Y, REVIEW_LINE_X, reviewFrame,
  type Lens, type Point, type RepReview, type ReviewFrame,
} from './reviewModel';
import { usePlayer, type Player } from './reviewPlayer';
import { jointTags, stageOverlays } from './stageLayout';
import { body } from './tokens';

const R = review.stage;
const K = review.mark;
const VIEW = R.view;
const SHIFT = flow.stage.rigShift;
const NBSP = '\u00a0';
const oneDecimal = (value: number) => value.toFixed(1);

/** What the lens draws, in one short line. */
export const LENS_NOTE: Record<Lens, string> = {
  path: 'Dashed line: the middle of your foot.',
  depth: 'Dashed line: your knee height.',
  pace: 'Each dot is 0.2 s. Wider gaps are faster.',
  angles: 'Angles as they look from the side.',
};
/** The same on a small phone: two short lines, so the words stay clear of the legs at the bottom of a rep. */
const SHORT_LENS_NOTE: Record<Lens, string> = {
  path: 'Dashed line: your\u00a0mid-foot.',
  depth: 'Dashed line: your\u00a0knee height.',
  pace: 'One dot every\u00a00.2\u00a0s.',
  angles: 'As seen from\u00a0the\u00a0side.',
};

/** On the web the page keeps vertical drags for scrolling and hands sideways ones to the stage. */
const SIDEWAYS = (Platform.OS === 'web' ? { touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } : null) as ViewStyle | null;

/** The four live readings of this moment, as label and value. */
export function angleReadings(frame: ReviewFrame): { key: 'knee' | 'hip' | 'back' | 'bar'; label: string; value: string }[] {
  const cm = (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT;
  const away = oneDecimal(Math.abs(cm));
  return [
    { key: 'knee', label: 'Knee', value: `${frame.kneeAngle}°` },
    { key: 'hip', label: 'Hip', value: `${frame.hipAngle}°` },
    { key: 'back', label: 'Back lean', value: `${frame.backLean}°` },
    // "On line" only when the distance rounds to nothing, so a reading is never hidden.
    away === oneDecimal(0) ? { key: 'bar', label: 'Bar', value: 'On line' } : { key: 'bar', label: cm >= 0 ? 'Bar ahead' : 'Bar behind', value: `${away}${NBSP}cm` },
  ];
}

export function ReviewStage({ player, lens, onScrub }: { player: Player; lens: Lens; onScrub: () => void }) {
  const { width, large, compact, fontScale } = useFlowEnv();
  const height = stageHeight(width);
  const [scrubbed, setScrubbed] = useState(false);
  const live = useRef({ width, onScrub });
  live.current = { width, onScrub };
  const hold = useRef({ from: 0, moved: false, wasPlaying: false });
  const responder = useMemo(() => {
    const seek = (dx: number) => {
      const before = player.get();
      const rep = player.reps[before.index];
      const next = hold.current.from + dx / live.current.width;
      if (repMoment(rep, next).part !== repMoment(rep, before.progress).part) haptic('selection');
      player.seek(next);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: () => {
        const { playing, progress } = player.get();
        hold.current = { from: progress, moved: false, wasPlaying: playing };
        live.current.onScrub();
        player.pause();
      },
      onPanResponderMove: (_event, gesture) => {
        if (!hold.current.moved && Math.abs(gesture.dx) < TAP_SLOP) return;
        if (!hold.current.moved) { hold.current.moved = true; setScrubbed(true); }
        seek(gesture.dx);
      },
      onPanResponderRelease: () => { if (!hold.current.moved && !hold.current.wasPlaying) player.toggle(); },
      // Until a drag is clearly sideways the page may still take it to scroll.
      onPanResponderTerminationRequest: () => !hold.current.moved,
    });
  }, [player]);

  const padX = compact ? R.padXCompact : R.padX;
  const textPt = R.textPt * Math.min(fontScale, R.textMaxScale);

  return (
    <View style={[{ width, height }, SIDEWAYS]} {...responder.panHandlers}>
      <FormStage player={player} lens={lens} width={width} textPt={textPt} testID="review-stage" under={<Ripple player={player} width={width} />} />
      {lens === 'path' ? <DriftPill player={player} width={width} textPt={textPt} /> : null}
      {lens === 'depth' ? <DepthPill player={player} width={width} padX={padX} /> : null}
      {large ? null : (
        <>
          <View style={[s.corner, { left: padX, width: width * R.captionWidth }]}>
            <RepTitle player={player} />
            <GhostKey player={player} lens={lens} />
          </View>
          <View style={[s.foot, { left: padX, bottom: height * R.hintBottom, width: width * R.captionWidth }]}><LensNote lens={lens} /></View>
          <View style={[s.corner, s.cornerEnd, { right: padX }]}><Clock player={player} /></View>
          {scrubbed ? null : <View style={[s.foot, s.hint, { right: padX, bottom: height * R.hintBottom, width: width * R.hintWidth }]}><Hint arrows={!compact} /></View>}
          {lens === 'angles' ? <AngleTags player={player} width={width} /> : null}
        </>
      )}
      <CoachMark player={player} lens={lens} width={width} />
    </View>
  );
}

const TAP_SLOP = 5;

/* ---------------- words on the stage ---------------- */

/**
 * Words that ride on the picture. They grow with the text size up to a cap, because the figure they point at does not
 * grow; every one of them is also said at full size below the stage.
 */
function StageText({ role = 'caption', color, children }: { role?: 'caption' | 'meta' | 'bodyStrong'; color?: string; children: string }) {
  const { fontScale } = useFlowEnv();
  const k = Math.min(fontScale, R.textMaxScale);
  const base = typeStyles[role];
  return <T role={role} fixed style={[s.tabular, s.strong, { fontSize: (base.fontSize ?? 0) * k, lineHeight: (base.lineHeight ?? 0) * k }, color ? { color } : null]}>{children}</T>;
}

/** The bar's distance from the mid-foot line, beside the bracket that measures it. */
function DriftPill({ player, width, textPt }: { player: Player; width: number; textPt: number }) {
  const state = usePlayer(player, (current) => current);
  const { drift } = stageOverlays(player.reps[state.index], state.frame, state.progress, VIEW.width / width, { view: VIEW, lens: 'path', textPt });
  if (!drift) return null;
  const k = width / VIEW.width;
  const { box, text } = drift.pill;
  // Anchored on the bracket's side, so a wider typeface grows into the open air and never back over the bar.
  const side = box.x >= drift.x1 ? { left: Math.round((box.x - VIEW.x) * k) } : { right: Math.round(width - (box.x + box.w - VIEW.x) * k) };
  return <View style={[s.level, side, { top: Math.round((drift.y - VIEW.y) * k) }]}><View style={s.pill}><StageText role="meta" color={review.color.onThread}>{text}</StageText></View></View>;
}

/** Where the hip is against the knee line, at the end of that line. */
function DepthPill({ player, width, padX }: { player: Player; width: number; padX: number }) {
  const top = usePlayer(player, (state) => Math.round((state.frame.knee[1] - VIEW.y) * (width / VIEW.width)));
  const words = usePlayer(player, (state) => { const hip = hipAgainstKnee(state.frame); return hip.side === 'level' ? 'Hip level' : `Hip ${hip.cm}${NBSP}cm ${hip.side}`; });
  // It rests on the line rather than across it, so it never covers the knee.
  return <View style={[s.level, s.above, { right: padX, top: top - R.pillLift }]}><View style={s.pill}><StageText role="meta" color={review.color.onThread}>{words}</StageText></View></View>;
}

export function RepTitle({ player }: { player: Player }) {
  const id = usePlayer(player, (state) => player.reps[state.index].id);
  return <T role="bodyStrong" accessibilityRole="header" testID="review-rep-title">{`Rep ${id} of ${player.reps.length}`}</T>;
}

/** What the lines on the picture are. */
export function LensNote({ lens }: { lens: Lens }) {
  const { compact, large } = useFlowEnv();
  // Large text sets the note under the stage, where there is room for every word.
  return <T role="caption" testID="review-lens-note">{(compact && !large ? SHORT_LENS_NOTE : LENS_NOTE)[lens]}</T>;
}

/** Who the pale figure is, while there is one. */
export function GhostKey({ player, lens }: { player: Player; lens: Lens }) {
  const ghost = usePlayer(player, (state) => (state.ghost !== null && state.ghost !== state.index ? player.reps[state.ghost].id : 0));
  if (!ghost) return null;
  return (
    <View style={s.legend} testID="review-ghost-key">
      <View style={s.legendKey} />
      <T role="caption" style={s.legendText}>{lens === 'pace' ? `Pale figure: rep\u00a0${ghost}, same second` : `Pale figure: rep\u00a0${ghost}`}</T>
    </View>
  );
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

/** Said once, and gone as soon as the person has done it. */
function Hint({ arrows }: { arrows: boolean }) {
  const { width, height, stroke } = R.hintKey;
  const mid = height / 2;
  return (
    <>
      {arrows ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          <Path d={`M ${stroke} ${mid} H ${width - stroke} M ${mid} ${stroke} L ${stroke} ${mid} L ${mid} ${height - stroke} M ${width - mid} ${stroke} L ${width - stroke} ${mid} L ${width - mid} ${height - stroke}`}
            fill="none" stroke={review.color.thread} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View> : null}
      <T role="caption" style={s.end}>Drag to move through the rep</T>
    </>
  );
}

/** The angles lens in words: each reading sits beside the part of the body it measures and moves with it. */
function AngleTags({ player, width }: { player: Player; width: number }) {
  const frame = usePlayer(player, (state) => state.frame);
  const readings = angleReadings(frame);
  const tags = jointTags(frame, VIEW, VIEW.width / width, R.tagHeight + R.tagGap / 2, R.plate);
  return (
    <View style={s.tags} testID="review-angles">
      {tags.map((tag) => {
        const reading = readings.find((item) => item.key === tag.key)!;
        const side = tag.side === 'right' ? { left: Math.round(tag.x + R.tagGap) } : { right: Math.round(width - tag.x + R.tagGap) };
        return (
          <View key={tag.key} style={[s.level, side, { top: Math.round(tag.y) }]}>
            <View accessible accessibilityLabel={`${reading.label} ${reading.value}`} style={[s.tag, tag.key === 'bar' && s.tagStacked]}>
              <StageText color={review.color.quietText}>{reading.label}</StageText>
              <StageText>{reading.value}</StageText>
            </View>
          </View>
        );
      })}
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
          <T tone="secondary" style={s.legendText}>{reading.label}</T>
          <T role="bodyStrong" style={s.tabular}>{reading.value}</T>
        </View>
      ))}
    </View>
  );
}

/* ---------------- the coach's mark ---------------- */

function CoachMark({ player, lens, width }: { player: Player; lens: Lens; width: number }) {
  const landed = usePlayer(player, (state) => state.landed);
  const index = usePlayer(player, (state) => state.index);
  const rep = player.reps[index];
  // It belongs to the lens the cue is about; someone looking at another reading gets a clear view of that one.
  if (!landed || !rep.mark || lens !== rep.focus) return null;
  return <Mark key={rep.id} rep={rep} width={width} />;
}

function Mark({ rep, width }: { rep: RepReview; width: number }) {
  const { words, at } = rep.mark!;
  const drawn = usePen({ durationMs: review.time.restartMs });
  const [x, y] = useMemo(() => toStagePoint(bodyPoint(reviewFrame(rep, openingProgress(rep)), at), width), [rep, at, width]);
  const [acrossPt, upPt] = K.reach[at];
  const k = width / REFERENCE_WIDTH;
  const endX = x + acrossPt * k;
  const endY = y + upPt * k;
  const length = Math.hypot(endX - x, endY - y);
  const side = acrossPt > 0 ? { left: endX, maxWidth: width - endX - K.edge } : { right: width - endX, maxWidth: endX - K.edge };
  return (
    <View style={s.markLayer} testID="review-mark">
      <Svg width={width} height={stageHeight(width)} style={s.markLayer} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Thread d={`M ${x} ${y} L ${endX} ${endY}`} length={length} drawn={drawn} stroke={review.color.clay} strokeWidth={K.leaderWidth} />
      </Svg>
      <Lands style={[s.markDot, { left: x - K.dot / 2, top: y - K.dot / 2 }]} />
      <View style={[s.level, side, { top: endY }]}>
        <Lands delayMs={K.landDelayMs} style={[s.markWords, acrossPt > 0 ? s.markWordsRight : s.markWordsLeft]}>
          <StageText role="bodyStrong">{words}</StageText>
        </Lands>
      </View>
    </View>
  );
}

/** Lands from small on its first showing. The mark is new each time, so it starts small instead of shrinking first. */
function Lands({ delayMs = 0, style, children }: { delayMs?: number; style: StyleProp<ViewStyle>; children?: ReactNode }) {
  const reduce = useReduceMotion();
  const size = useSharedValue(reduce ? 1 : K.landFrom);
  useEffect(() => {
    size.value = reduce ? 1 : withDelay(delayMs, withSpring(1, body.motion.land));
    return () => cancelAnimation(size);
  }, [size, reduce, delayMs]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

const REFERENCE_WIDTH = 390;

/* ---------------- a smooth rep, answered by the floor ---------------- */

/** When a smooth rep has played out, warm rings run out from the feet, once. */
export function Ripple({ player, width }: { player: Player; width: number }) {
  const smooth = usePlayer(player, (state) => (player.reps[state.index].verdict === 'steady' ? state.finished : 0));
  const reduce = useReduceMotion();
  // Only a finish that happens while this rep is on the stage is answered; coming back to a rep is not a finish.
  const seen = useRef(smooth);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (smooth > seen.current && !reduce) setRound(smooth);
    seen.current = smooth;
  }, [smooth, reduce]);
  if (!round) return null;
  const { size, squash, count, sun, sunRing, sunFrom, ring, from } = review.ripple;
  const feet = toStagePoint([REVIEW_ANCHOR[0] + 5, REVIEW_FLOOR_Y], width);
  const sky = toStagePoint([R.sunX - SHIFT, R.sunY], width);
  return (
    <View key={round} style={s.ripples}>
      <Ring centre={sky} size={sun} squash={1} from={sunFrom} line={sunRing} color={review.color.sunGlow} />
      {Array.from({ length: count }, (_, index) => (
        <Ring key={index} centre={feet} size={size} squash={squash} from={from} line={ring} color={index % 2 ? review.color.sun : review.color.sunDeep} delayMs={index * review.ripple.gapMs} />
      ))}
    </View>
  );
}

function Ring({ centre, size, squash, from, line, color, delayMs = 0 }: {
  centre: Point; size: number; squash: number; from: number; line: number; color: string; delayMs?: number;
}) {
  const spread = useSharedValue(0);
  useEffect(() => {
    spread.value = withDelay(delayMs, withTiming(1, { duration: review.ripple.ms, easing: Easing.out(Easing.cubic) }));
    return () => cancelAnimation(spread);
  }, [spread, delayMs]);
  const motion = useAnimatedStyle(() => ({
    opacity: spread.value === 0 ? 0 : review.ripple.opacity * (1 - spread.value ** 3),
    transform: [{ scaleY: squash }, { scale: from + (1 - from) * spread.value }],
  }));
  const place = { left: centre[0] - size / 2, top: centre[1] - size / 2, width: size, height: size, borderRadius: size / 2, borderWidth: line, borderColor: color };
  return <Reanimated.View style={[s.ring, place, motion]} />;
}

const s = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  strong: { fontFamily: review.font.strong },
  end: { textAlign: 'right' },
  corner: { position: 'absolute', top: R.padTop, gap: R.captionGap, pointerEvents: 'none' },
  cornerEnd: { alignItems: 'flex-end' },
  clock: { alignItems: 'flex-end' },
  clockInline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: review.transport.clockGap },
  // On the sand and water at the lifter's feet: the one part of the picture no pose ever reaches.
  foot: { position: 'absolute', pointerEvents: 'none' },
  hint: { alignItems: 'flex-end', gap: R.hintGap },
  legend: { flexDirection: 'row', alignItems: 'flex-start', gap: R.tagLabelGap },
  legendKey: { marginTop: R.legendTop, width: R.legendKey, height: R.legendKey, borderRadius: R.legendKey, backgroundColor: review.color.ghost, opacity: R.ghostOpacity * 1.6 },
  legendText: { flexShrink: 1 },
  tags: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  // A point at some height on the stage: whatever sits in it is centred on that height, however tall its words are.
  level: { position: 'absolute', height: 0, justifyContent: 'center', alignItems: 'flex-start', overflow: 'visible', pointerEvents: 'none' },
  above: { justifyContent: 'flex-end' },
  pill: { paddingHorizontal: R.pillPadX, paddingVertical: R.pillPadY, borderRadius: R.tagRadius, backgroundColor: review.color.thread },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: R.tagLabelGap, paddingHorizontal: R.tagPadX, paddingVertical: R.pillPadY,
    borderRadius: R.tagRadius, backgroundColor: review.color.tag,
  },
  tagStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  list: { gap: R.tagGap },
  listRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: R.tagGap },
  markLayer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  markDot: {
    position: 'absolute', width: K.dot, height: K.dot, borderRadius: K.dot, backgroundColor: review.color.clay, borderWidth: K.dotRing,
    borderColor: review.color.paper, boxShadow: review.shadow.chip,
  },
  markWords: {
    minHeight: K.minHeight, justifyContent: 'center', paddingHorizontal: K.padX, paddingVertical: K.padY,
    borderRadius: K.radius, borderCurve: 'continuous', backgroundColor: review.color.paper, boxShadow: review.shadow.on,
  },
  // The corner nearest the body is the point of the leaf.
  markWordsRight: { borderBottomLeftRadius: K.tip },
  markWordsLeft: { borderBottomRightRadius: K.tip },
  ripples: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  ring: { position: 'absolute' },
});
