// The set as five hand-cut marks, sideways. Each carries its number and its own small trace: where the hip went over
// time, all five on one scale, so a quick rep is visibly narrower and a high one visibly shallower. Smooth reps are
// warm; a rep worth a look has one clay dot on its trace, at the moment the coach's words are about.
import { memo, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T } from '../kit';
import { Thread, threadLength, threadPath, type Pt } from './motion';
import { review } from './review.tokens';
import { frameAt, openingProgress, repSeconds, type RepReview } from './reviewModel';
import { usePlayer, type Player } from './reviewPlayer';
import { body } from './tokens';

const R = review.reps;

/** Hip height through a rep, inside a box: seconds run across, standing is at the top. The scale is the whole set's. */
export function hipTrace(rep: RepReview, reps: readonly RepReview[], width: number, height: number, pad: number, samples: number = review.waves.samples) {
  const longest = Math.max(...reps.map(repSeconds));
  const lows = reps.map((item) => frameAt(item, openingBottom(item)).hip[1]);
  const top = frameAt(rep, 0).hip[1];
  const low = Math.max(...lows);
  const wide = ((width - pad * 2) * repSeconds(rep)) / longest;
  const left = (width - wide) / 2;
  const place = (progress: number): Pt => [left + wide * progress, pad + ((frameAt(rep, progress).hip[1] - top) / (low - top)) * (height - pad * 2)];
  return { place, points: Array.from({ length: samples + 1 }, (_, index) => place(index / samples)) };
}

const openingBottom = (rep: RepReview) => rep.seconds.down / repSeconds(rep) + 0.0001;

/** A trace that starts drawn. The pen goes over it again when its rep is picked, and on arrival when the set is `fresh`. */
function useTrace({ picked, fresh, delayMs }: { picked: boolean; fresh: boolean; delayMs: number }) {
  const reduce = useReduceMotion();
  const drawn = useSharedValue(fresh && !reduce ? 0 : 1);
  const known = useRef<boolean | null>(fresh ? null : picked);
  useEffect(() => {
    const before = known.current;
    known.current = picked;
    if (reduce) { drawn.value = 1; return; }
    if (before === picked || (before === true && !picked)) return;
    drawn.value = 0;
    drawn.value = withDelay(before === null ? delayMs : 0, withTiming(1, { duration: body.motion.penShortMs }));
  }, [picked, reduce, delayMs, drawn]);
  useEffect(() => () => cancelAnimation(drawn), [drawn]);
  return drawn;
}

export function RepMarks({ player, fresh, onPick }: { player: Player; fresh: boolean; onPick: (index: number) => void }) {
  const selected = usePlayer(player, (state) => state.index);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Rep" style={s.row}>
      {player.reps.map((rep, index) => (
        <RepMark key={rep.id} player={player} rep={rep} index={index} selected={index === selected} fresh={fresh} onPick={onPick} />
      ))}
    </View>
  );
}

const RepMark = memo(function RepMark({ player, rep, index, selected, fresh, onPick }: {
  player: Player; rep: RepReview; index: number; selected: boolean; fresh: boolean; onPick: (index: number) => void;
}) {
  const reduce = useReduceMotion();
  const steady = rep.verdict === 'steady';
  const trace = useMemo(() => hipTrace(rep, player.reps, R.traceWidth, R.traceHeight, R.tracePad), [rep, player]);
  const drawn = useTrace({ picked: selected, fresh, delayMs: index * R.traceGapMs });
  const spot = trace.place(openingProgress(rep));
  const finished = usePlayer(player, (state) => (state.index === index ? state.finished : 0));

  // Being picked lifts the mark a little; finishing a smooth rep makes it hop, once.
  const lift = useSharedValue(selected ? 1 : 0);
  const hop = useSharedValue(0);
  useEffect(() => { lift.value = reduce ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, R.settle); }, [selected, reduce, lift]);
  const seen = useRef(finished);
  useEffect(() => {
    if (steady && finished > seen.current && !reduce) hop.value = withSequence(withTiming(1, { duration: body.motion.penShortMs / 2 }), withSpring(0, R.settle));
    seen.current = finished;
  }, [finished, steady, reduce, hop]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -R.lift * lift.value - R.hop * hop.value }] }));
  const [topLeft, topRight, bottomRight, bottomLeft] = R.cut[index % R.cut.length];
  const cut = { borderTopLeftRadius: topLeft, borderTopRightRadius: topRight, borderBottomRightRadius: bottomRight, borderBottomLeftRadius: bottomLeft };

  return (
    <Reanimated.View style={[s.host, motion]}>
      <Pressable testID={`review-rep-${rep.id}`} accessibilityRole="radio" accessibilityState={{ checked: selected }}
        accessibilityLabel={`Rep ${rep.id}, ${steady ? 'steady' : 'worth a look'}`} onPress={() => { haptic('selection'); onPick(index); }}
        style={({ pressed }) => [s.mark, cut, steady ? s.steady : s.look, pressed && !selected && s.pressed, selected && s.on]}>
        <T role="bodyStrong" style={s.tabular}>{String(rep.id)}</T>
        <View style={s.trace}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${R.traceWidth} ${R.traceHeight}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Thread d={threadPath(trace.points)} length={threadLength(trace.points)} drawn={drawn} stroke={selected ? review.color.thread : review.color.quiet} strokeWidth={R.trace} />
            {steady ? null : <Circle cx={spot[0]} cy={spot[1]} r={R.dot} fill={review.color.clay} stroke={review.color.paper} strokeWidth={1} />}
            {selected ? <LiveDot player={player} place={trace.place} /> : null}
          </Svg>
        </View>
      </Pressable>
    </Reanimated.View>
  );
});

/** Where the replay is, on the picked rep's own trace. */
function LiveDot({ player, place }: { player: Player; place: (progress: number) => Pt }) {
  const head = usePlayer(player, (state) => (state.playing ? Math.round(state.head * 100) : -1));
  if (head < 0) return null;
  const [x, y] = place(head / 100);
  return <Circle cx={x} cy={y} r={R.live} fill={review.color.ink} />;
}

const s = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', gap: R.gap, paddingTop: R.lift },
  host: { flex: 1, minWidth: 0 },
  mark: { minHeight: R.height, paddingVertical: R.padTop, alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous', cursor: 'pointer' },
  steady: { backgroundColor: review.color.sunGlow },
  look: { backgroundColor: review.color.paper, boxShadow: review.shadow.chip },
  on: { boxShadow: `inset 0 0 0 ${R.ring}px ${review.color.thread}, ${review.shadow.on}` },
  pressed: { backgroundColor: review.color.leaf },
  trace: { alignSelf: 'stretch', height: R.traceHeight, alignItems: 'center' },
});
