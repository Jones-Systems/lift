// The transport: one round button and one track. The track is the rep's own tempo, so its three parts carry their names
// and seconds right under them; tap a part to go there, drag anywhere along it to move through the rep. There is no
// speed control: the replay always runs at the rep's true speed, and a drag goes as slowly as the finger does.
import { useMemo, useRef } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Icon, semanticIcon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { PART_WORDS } from './FormStage';
import { Clock } from './ReviewStage';
import { review } from './review.tokens';
import { partStart, REP_PART_LABEL, REP_PARTS, repMoment, repSeconds, type RepPart, type RepReview } from './reviewModel';
import { usePlayer, type Player } from './reviewPlayer';

const R = review.transport;
const NBSP = '\u00a0';
const oneDecimal = (value: number) => value.toFixed(1);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const SIDEWAYS = (Platform.OS === 'web' ? { touchAction: 'pan-y', userSelect: 'none' } : null) as ViewStyle | null;

type Span = Readonly<{ part: RepPart; left: number; width: number; from: number; to: number }>;

/** Where each part sits on a track `width` wide: room for its name first, then the rest shared out by its seconds. `even` gives all three the same room, for large text. */
export function trackSpans(rep: RepReview, width: number, even = false): Span[] {
  const free = width - R.barGap * (REP_PARTS.length - 1);
  const least = even ? free / REP_PARTS.length : Math.min(R.partMin, free / REP_PARTS.length);
  const spare = Math.max(0, free - least * REP_PARTS.length);
  const total = repSeconds(rep);
  let left = 0;
  return REP_PARTS.map((part) => {
    const span = { part, left, width: least + (spare * rep.seconds[part]) / total, from: partStart(rep, part), to: partStart(rep, part) + rep.seconds[part] / total };
    left += span.width + R.barGap;
    return span;
  });
}

const placeOf = (spans: readonly Span[], progress: number) => {
  const span = spans.find((item) => progress < item.to) ?? spans[spans.length - 1];
  return span.left + span.width * clamp01((progress - span.from) / (span.to - span.from));
};

const progressAt = (spans: readonly Span[], x: number) => {
  const span = spans.find((item) => x <= item.left + item.width) ?? spans[spans.length - 1];
  return span.from + (span.to - span.from) * clamp01((x - span.left) / span.width);
};

/** Moves to `value` and ticks once when that crosses into another part of the rep. */
export function scrubTo(player: Player, value: number) {
  const before = player.get();
  const rep = player.reps[before.index];
  if (repMoment(rep, value).part !== repMoment(rep, before.progress).part) haptic('selection');
  player.seek(value);
}

export function ReviewTransport({ player, width, onTouch }: { player: Player; width: number; onTouch: () => void }) {
  const { large } = useFlowEnv();
  const reduce = useReduceMotion();
  const trackWidth = large ? width : width - R.play - R.gap;
  return (
    <View style={s.transport}>
      <View style={s.row}>
        <PlayButton player={player} reduce={reduce} onTouch={onTouch} />
        {large ? <Clock player={player} inline /> : <Track player={player} width={trackWidth} onTouch={onTouch} />}
      </View>
      {large ? <Track player={player} width={trackWidth} onTouch={onTouch} /> : null}
      {reduce ? (
        // Reduce Motion: the stage never sweeps, so say what the button does instead of leaving a bare skip glyph.
        <T role="caption" tone="secondary" testID="review-reduce-note">Reduce Motion is on, so the button steps to the next moment of the rep instead of playing it.</T>
      ) : null}
    </View>
  );
}

function PlayButton({ player, reduce, onTouch }: { player: Player; reduce: boolean; onTouch: () => void }) {
  const playing = usePlayer(player, (state) => state.playing);
  return (
    <Pressable testID="review-play" accessibilityRole="button" onPress={() => { haptic('light'); onTouch(); player.toggle(); }}
      accessibilityLabel={reduce ? 'Next moment of this rep' : playing ? 'Pause replay' : 'Play replay'}
      style={({ pressed }) => [s.play, pressed && s.playPressed]}>
      <Icon name={reduce ? 'skip-forward' : playing ? semanticIcon.pause : semanticIcon.play} color={review.color.onThread} />
    </Pressable>
  );
}

function Track({ player, width, onTouch }: { player: Player; width: number; onTouch: () => void }) {
  const { large } = useFlowEnv();
  const index = usePlayer(player, (state) => state.index);
  const part = usePlayer(player, (state) => repMoment(player.reps[state.index], state.progress).part);
  const rep = player.reps[index];
  const spans = useMemo(() => trackSpans(rep, width, large), [rep, width, large]);
  const live = useRef({ spans, onTouch, from: 0 });
  live.current = { ...live.current, spans, onTouch };
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dx) > SLOP && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderGrant: (_event, gesture) => {
      live.current.onTouch();
      player.pause();
      live.current.from = placeOf(live.current.spans, player.get().progress) - gesture.dx;
    },
    onPanResponderMove: (_event, gesture) => scrubTo(player, progressAt(live.current.spans, live.current.from + gesture.dx)),
    onPanResponderTerminationRequest: () => false,
  }), [player]);
  return (
    <View style={[s.track, { width }, SIDEWAYS]} {...responder.panHandlers}>
      <Bar player={player} rep={rep} spans={spans} part={part} />
      <View style={s.parts}>
        {spans.map((span) => (
          <Pressable key={span.part} testID={`review-part-${span.part}`} accessibilityRole="button" accessibilityState={{ selected: part === span.part }}
            accessibilityLabel={`${REP_PART_LABEL[span.part]}, ${oneDecimal(rep.seconds[span.part])} seconds. Jump to this part.`}
            onPress={() => { haptic('selection'); onTouch(); player.jump(partStart(rep, span.part) + 0.0001); }}
            style={[s.part, { width: span.width }]}>
            {large ? (
              <>
                <T role="caption" tone="secondary">{REP_PART_LABEL[span.part]}</T>
                <T role="caption" tone={part === span.part ? 'action' : 'ink'} style={s.tabular}>{`${oneDecimal(rep.seconds[span.part])}${NBSP}s`}</T>
              </>
            ) : (
              <T role="caption" tone={part === span.part ? 'action' : 'secondary'} style={s.tabular}>
                {`${REP_PART_LABEL[span.part]} ${oneDecimal(rep.seconds[span.part])}${NBSP}s`}
              </T>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const SLOP = 3;

/** The drawn track and its playhead; the one adjustable control for assistive tech. Touch goes to the parts and the drag. */
function Bar({ player, rep, spans, part }: { player: Player; rep: RepReview; spans: readonly Span[]; part: RepPart }) {
  const head = usePlayer(player, (state) => state.head);
  const progress = usePlayer(player, (state) => state.progress);
  const total = repSeconds(rep);
  return (
    <View testID="review-track" style={s.bar} accessible accessibilityRole="adjustable" accessibilityLabel="Replay position"
      accessibilityValue={{ text: `${oneDecimal(progress * total)} of ${oneDecimal(total)} seconds, ${PART_WORDS[part]}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => scrubTo(player, clamp01(progress + (event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)))}>
      {spans.map((span) => (
        <View key={span.part} style={[s.segment, { left: span.left, width: span.width }]}>
          <View style={[s.fill, { width: span.width * clamp01((head - span.from) / (span.to - span.from)) }]} />
        </View>
      ))}
      <View style={[s.head, { transform: [{ translateX: placeOf(spans, head) - R.head / 2 }] }]} />
    </View>
  );
}

const s = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  transport: { gap: R.gap },
  row: { flexDirection: 'row', alignItems: 'center', gap: R.gap },
  play: {
    width: R.play, height: R.play, borderRadius: R.radius, alignItems: 'center', justifyContent: 'center',
    backgroundColor: review.color.thread, boxShadow: review.shadow.disc,
  },
  playPressed: { backgroundColor: review.color.ink, boxShadow: review.shadow.discPressed },
  track: { minHeight: R.height },
  bar: { position: 'absolute', top: R.barTop, left: 0, right: 0, height: R.bar, pointerEvents: 'none' },
  segment: { position: 'absolute', top: 0, height: R.bar, borderRadius: R.radius, backgroundColor: R.empty, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: R.fill },
  head: {
    position: 'absolute', left: 0, top: (R.bar - R.head) / 2, width: R.head, height: R.head, borderRadius: R.radius, backgroundColor: review.color.paper,
    borderWidth: R.headBorder, borderColor: R.fill, boxShadow: review.shadow.chip,
  },
  parts: { flexDirection: 'row', gap: R.barGap },
  part: { minHeight: R.height, paddingTop: R.barTop + R.bar + R.labelTop, alignItems: 'flex-start', paddingLeft: R.labelInset, cursor: 'pointer' },
});
