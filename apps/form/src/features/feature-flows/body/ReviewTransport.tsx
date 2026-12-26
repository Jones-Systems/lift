// The transport: one round button and one track. The track is the rep's own tempo: its three parts are as wide as they
// are long in time, with their names under them. Tap the bar to go to that spot, tap a name to go to where that part
// starts, or drag along either. There is no speed control: the replay always runs at the rep's true speed, and a drag
// goes as slowly as the finger does.
import { useMemo, useRef } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type GestureResponderEvent, type PanResponderGestureState, type ViewStyle } from 'react-native';
import { Icon, semanticIcon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { PART_WORDS } from './FormStage';
import { Clock, RepTitle, TAP_SLOP } from './ReviewStage';
import { review } from './review.tokens';
import { partStart, REP_PART_LABEL, REP_PARTS, repMoment, repSeconds, type RepPart, type RepReview } from './reviewModel';
import { scrubTo, usePlayer, type Player } from './reviewPlayer';

const R = review.transport;
const oneDecimal = (value: number) => value.toFixed(1);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const SIDEWAYS = (Platform.OS === 'web' ? { touchAction: 'pan-y', userSelect: 'none' } : null) as ViewStyle | null;

type Span = Readonly<{ part: RepPart; left: number; width: number; from: number; to: number }>;

/** Where each part sits on a track `width` wide: as wide as its share of the time, but at least `least`, so a short pause keeps its name. */
export function trackSpans(rep: RepReview, width: number, least: number = R.partMin): Span[] {
  const free = width - R.barGap * (REP_PARTS.length - 1);
  const floor = Math.min(least, free / REP_PARTS.length);
  const total = repSeconds(rep);
  // The parts that would be too narrow take the least width; the others share what is left by their seconds.
  const narrow = REP_PARTS.filter((part) => (free * rep.seconds[part]) / total < floor);
  const rest = REP_PARTS.filter((part) => !narrow.includes(part)).reduce((sum, part) => sum + rep.seconds[part], 0);
  const spare = free - floor * narrow.length;
  let left = 0;
  return REP_PARTS.map((part) => {
    const wide = narrow.includes(part) ? floor : Math.max(floor, (spare * rep.seconds[part]) / rest);
    const span = { part, left, width: wide, from: partStart(rep, part), to: partStart(rep, part) + rep.seconds[part] / total };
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

export function ReviewTransport({ player, width, onPlay, onTouch }: {
  player: Player; width: number;
  /** The play button, and anything else on the transport: a jump, or the start of a drag. */
  onPlay: () => void; onTouch: () => void;
}) {
  const { large, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const trackWidth = large ? width : width - R.play - R.gap;
  return (
    <View style={s.transport}>
      <View style={s.row}>
        <PlayButton player={player} reduce={reduce} onPlay={onPlay} />
        {large ? <View style={s.now}><RepTitle player={player} /><Clock player={player} inline /></View> : <Track player={player} width={trackWidth} onTouch={onTouch} />}
      </View>
      {large ? <Track player={player} width={trackWidth} onTouch={onTouch} /> : null}
      {reduce && (!compact || large) ? (
        // Reduce Motion: the stage never sweeps, so say what the button does instead of leaving a bare skip glyph. On a
        // small phone the picture's own caption says it, and the rep marks keep their place on the first screen.
        <T role="caption" tone="secondary" testID="review-reduce-note">Tap to step through the rep.</T>
      ) : null}
    </View>
  );
}

function PlayButton({ player, reduce, onPlay }: { player: Player; reduce: boolean; onPlay: () => void }) {
  const playing = usePlayer(player, (state) => state.playing);
  return (
    <Pressable testID="review-play" accessibilityRole="button" onPress={() => { haptic('light'); onPlay(); }}
      accessibilityLabel={reduce ? 'Next moment of this rep' : playing ? 'Pause replay' : 'Play replay'}
      style={({ pressed }) => [s.play, pressed && s.playPressed]}>
      <Icon name={reduce ? 'skip-forward' : playing ? semanticIcon.pause : semanticIcon.play} color={review.color.onThread} />
    </Pressable>
  );
}

function Track({ player, width, onTouch }: { player: Player; width: number; onTouch: () => void }) {
  const { fontScale } = useFlowEnv();
  const index = usePlayer(player, (state) => state.index);
  const part = usePlayer(player, (state) => repMoment(player.reps[state.index], state.progress).part);
  const rep = player.reps[index];
  const spans = useMemo(() => trackSpans(rep, width, R.partMin * fontScale), [rep, width, fontScale]);
  const live = useRef({ spans, onTouch });
  live.current = { spans, onTouch };
  const responder = useMemo(() => {
    const sideways = (_event: GestureResponderEvent, { dx, dy }: PanResponderGestureState) => Math.abs(dx) > TAP_SLOP && Math.abs(dx) > Math.abs(dy);
    /** Where along the track the finger came down, and where the playhead was when it first moved sideways. */
    let down: number | null = null;
    let from: number | null = null;
    return PanResponder.create({
      // The names are buttons and answer their own taps; everything above them is the bar.
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: sideways,
      onMoveShouldSetPanResponderCapture: sideways,
      onPanResponderGrant: (event, { dx }) => { down = dx ? null : event.nativeEvent.locationX; from = null; },
      onPanResponderMove: (event, gesture) => {
        if (from === null) {
          if (!sideways(event, gesture)) return;
          live.current.onTouch();
          player.pause();
          from = placeOf(live.current.spans, player.get().progress) - gesture.dx;
        }
        scrubTo(player, progressAt(live.current.spans, from + gesture.dx));
      },
      onPanResponderRelease: (_event, { dx, dy }) => {
        if (from !== null || down === null || Math.hypot(dx, dy) > TAP_SLOP) return;
        haptic('selection');
        live.current.onTouch();
        player.jump(progressAt(live.current.spans, down));
      },
      // Until a drag is clearly sideways the page may still take it to scroll.
      onPanResponderTerminationRequest: () => from === null,
    });
  }, [player]);
  return (
    <View style={[s.track, { width }, SIDEWAYS]} {...responder.panHandlers}>
      <Bar player={player} rep={rep} spans={spans} part={part} />
      <View style={s.parts}>
        {spans.map((span) => (
          <Pressable key={span.part} testID={`review-part-${span.part}`} accessibilityRole="button" accessibilityState={{ selected: part === span.part }}
            accessibilityLabel={`${REP_PART_LABEL[span.part]}, ${oneDecimal(rep.seconds[span.part])} seconds. Jump to this part.`} hitSlop={PART_REACH}
            onPress={() => { haptic('selection'); onTouch(); player.jump(partStart(rep, span.part) + 0.0001); }}
            style={[s.part, { width: span.width }]}>
            <T role="caption" tone={part === span.part ? 'action' : 'secondary'}>{REP_PART_LABEL[span.part]}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const PART_REACH = { bottom: R.reachOut };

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
  transport: { gap: R.gap },
  row: { flexDirection: 'row', alignItems: 'center', gap: R.gap },
  play: {
    width: R.play, height: R.play, borderRadius: R.radius, alignItems: 'center', justifyContent: 'center',
    backgroundColor: review.color.thread, boxShadow: review.shadow.disc,
  },
  playPressed: { backgroundColor: review.color.ink, boxShadow: review.shadow.discPressed },
  now: { flex: 1, minWidth: 0 },
  track: { minHeight: R.height, paddingTop: R.half },
  bar: { position: 'absolute', top: R.barTop, left: 0, right: 0, height: R.bar, pointerEvents: 'none' },
  segment: { position: 'absolute', top: 0, height: R.bar, borderRadius: R.radius, backgroundColor: R.empty, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: R.fill },
  head: {
    position: 'absolute', left: 0, top: (R.bar - R.head) / 2, width: R.head, height: R.head, borderRadius: R.radius, backgroundColor: review.color.paper,
    borderWidth: R.headBorder, borderColor: R.fill, boxShadow: review.shadow.chip,
  },
  parts: { flexDirection: 'row', gap: R.barGap },
  part: { minHeight: R.height - R.half, alignItems: 'flex-start', paddingLeft: R.labelInset, cursor: 'pointer' },
});
