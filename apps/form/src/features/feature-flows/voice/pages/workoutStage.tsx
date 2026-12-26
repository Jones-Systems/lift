// The stage: the movement for the set in hand, shown on a piece of cut paper with its one cue beside it. Between
// sets it turns over into the rest, where a paper sun breathes in and out behind the figure and the light around
// it runs down. Pausing holds everything still, in place.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon, type IconName } from '../../../shared/icons';
import { PaperFigure } from '../../../shared/illustration';
import { haptic, motionEasing, timingConfig } from '../../../shared/motion';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { T, useFlowEnv, useGlyph } from '../../kit';
import { clock, MOVES, type Block, type MoveId, type SetItem } from '../model';
import { Turn } from '../turn';
import { changeRest, restLeft, useNow, type Rest } from './workoutRest';
import { amountWords, HeldFigure } from './workoutFigure';
import { workout as w } from './workout.tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

/** Small rounded action used on the stage. */
export function Pill({ label, full, icon, onPress, testID }: { label: string; full?: string; icon: IconName; onPress: () => void; testID: string }) {
  const glyph = useGlyph('inline');
  return (
    <PressFeedback testID={testID} accessibilityLabel={full ?? label} onPress={onPress} haptic="selection" style={s.pill}>
      <Icon name={icon} size={glyph} />
      <T role="bodyStrong" style={s.pillLabel}>{label}</T>
    </PressFeedback>
  );
}

/** Picture on one side, words on the other; one above the other when the text is large. */
function Split({ picture, words, art }: { picture: ReactNode; words: ReactNode; art: number }) {
  const { large, compact } = useFlowEnv();
  const height = compact ? w.stage.heightCompact : w.stage.height;
  return (
    <View style={large ? s.stacked : [s.split, { minHeight: height }]}>
      <View style={large ? s.artLarge : { width: art }}>{picture}</View>
      <View style={large ? s.wordsLarge : s.words}>{words}</View>
    </View>
  );
}

const artSize = (width: number, compact: boolean, large: boolean) => (large ? (compact ? w.stage.largeCompact : w.stage.large) : width * (compact ? w.stage.shareCompact : w.stage.share));

/* ---------------- moving ---------------- */

export function MoveStage({ moveId, block, set, setIndex, peek, paused, width }: {
  moveId: MoveId; block: Block; set: SetItem; setIndex: number;
  /** Looking at an exercise that is not the current one. */
  peek: 'earlier' | 'later' | null; paused: boolean; width: number;
}) {
  const { compact, large } = useFlowEnv();
  const reduce = useReduceMotion();
  const move = MOVES[moveId];
  const art = artSize(width, compact, large);
  const paper = art + (large ? 0 : w.stage.bleed);
  const k = w.stage;
  const kind = move.movement === 'hinge' || move.movement === 'push' ? move.movement : 'squat';
  const tall = art * k.figure[kind];
  const label = `${move.name}, shown by the paper figure`;
  const amount = amountWords(peek ? `${block.sets.length} sets of ${set.reps}` : `${set.reps} reps`, set.kg, peek !== null);
  const above = peek === 'earlier' ? 'You’ve finished this' : peek === 'later' ? 'Coming up' : `Set ${setIndex + 1} of ${block.sets.length}`;
  return (
    <Turn face={`${moveId}|${peek ? block.id : ''}`}>
      <Split art={art}
        picture={(
          <View style={[{ width: art, height: art }, large && s.centred]}>
            <View {...hidden} style={[s.paper, { width: paper, height: art, left: large ? 0 : -k.bleed }]}>
              <View style={[s.sunSpot, { width: k.sun.size, height: k.sun.size, left: paper * k.sun.left, top: k.sun.top }]} />
              <Svg width={paper} height={art} viewBox={`0 0 ${k.box} ${k.box}`} preserveAspectRatio="none">
                <Path d={k.blobs[kind]} fill={paused ? w.color.blobCalm : w.color.blob} />
              </Svg>
            </View>
            <View style={[s.figure, { left: (art - tall) / 2 }]}>
              {reduce || paused ? <HeldFigure movement={move.movement} size={tall} label={label} />
                : <PaperFigure testID="voice-stage-figure" movement={move.movement} state="demo" size={tall} label={label} />}
            </View>
          </View>
        )}
        words={(
          <Turn face={paused && !peek ? 'paused' : `${set.reps}|${set.kg}|${peek ?? ''}`}>
            {paused && !peek ? (
              <View style={s.lines}>
                <T role={compact ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">Paused</T>
                <T>Take all the time you need.</T>
                <T role="bodyStrong">{`Next, set ${setIndex + 1}: ${move.name}`}</T>
              </View>
            ) : (
              <View style={s.lines}>
                <T role="meta" tone="secondary">{above}</T>
                <T role={compact ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{move.name}</T>
                <T role="bodyStrong">{amount}</T>
                <T role={compact ? 'meta' : 'body'} style={s.cue}>{move.cue}</T>
              </View>
            )}
          </Turn>
        )} />
    </Turn>
  );
}

/* ---------------- resting ---------------- */

const Ring = Animated.createAnimatedComponent(Circle);

/** The light around the sun: full when the rest begins, gone when it ends. */
function Light({ rest, heldAt, over, size }: { rest: Rest; heldAt: number | null; over: boolean; size: number }) {
  const line = w.rest.ring;
  const radius = (size - line) / 2;
  const around = 2 * Math.PI * radius;
  const share = useSharedValue(restLeft(rest, heldAt, Date.now()) / rest.totalMs);
  const { endsAt, totalMs } = rest;
  // The words follow the real clock; if the app was away, the light catches up with them here.
  useEffect(() => { if (over) { cancelAnimation(share); share.value = 0; } }, [over, share]);
  useEffect(() => {
    const left = restLeft({ ...rest, endsAt, totalMs }, heldAt, Date.now());
    const now = left / totalMs;
    if (heldAt !== null) { cancelAnimation(share); share.value = now; return; }
    // Time added springs the light back first; then it keeps to the clock, also under Reduce Motion.
    const refill = Math.min(w.rest.refill, left);
    share.value = withSequence(
      withTiming(Math.max(0, left - refill) / totalMs, timingConfig(refill, false)),
      withTiming(0, timingConfig(left - refill, false, motionEasing.linear)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, totalMs, heldAt, share]);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - Math.min(1, Math.max(0, share.value))), strokeOpacity: share.value <= 0.004 ? 0 : 1 }));
  return (
    <Svg width={size} height={size} style={s.ring}>
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke={w.color.ringTrack} strokeWidth={line} fill="none" />
      <Ring cx={size / 2} cy={size / 2} r={radius} stroke={w.color.ring} strokeWidth={line} strokeLinecap="round" fill="none" strokeDasharray={around} animatedProps={drawn} />
    </Svg>
  );
}

/** A sun cut from paper: a round with soft points, as one path. */
const RAYS = (() => {
  const { box, points, pointDepth } = w.rest;
  const middle = box / 2;
  const reach = middle / (1 + pointDepth);
  const edge = Array.from({ length: points * 14 }, (_unused, index) => {
    const angle = (index / (points * 14)) * Math.PI * 2;
    const far = reach * (1 + pointDepth * Math.cos(angle * points));
    return `${index ? 'L' : 'M'}${(middle + Math.sin(angle) * far).toFixed(1)} ${(middle - Math.cos(angle) * far).toFixed(1)}`;
  });
  return `${edge.join(' ')} Z`;
})();

/** The sun opens and turns a little on each breath in; the round paper on it and the figure follow. */
function Breathing({ still, size }: { still: boolean; size: number }) {
  const r = w.rest;
  const breath = useSharedValue(0);
  const trail = useSharedValue(0);
  useEffect(() => {
    if (still) { breath.value = withTiming(0.5, timingConfig(400, false)); trail.value = withTiming(0.5, timingConfig(400, false)); return undefined; }
    const cycle = () => withRepeat(withSequence(withTiming(1, timingConfig(r.breathIn, false, motionEasing.inOut)), withTiming(0, timingConfig(r.breathOut, false, motionEasing.inOut))), -1);
    breath.value = 0;
    trail.value = 0;
    breath.value = cycle();
    trail.value = withDelay(160, cycle());
    return () => { cancelAnimation(breath); cancelAnimation(trail); };
  }, [still, breath, trail, r]);
  const rays = useAnimatedStyle(() => ({ transform: [{ scale: r.raysRest + trail.value * r.raysGrow }, { rotate: `${trail.value * r.raysTurn}deg` }] }));
  const sun = useAnimatedStyle(() => ({ transform: [{ scale: r.sunRest + breath.value * r.sunGrow }] }));
  const figure = useAnimatedStyle(() => ({ transformOrigin: 'bottom', transform: [{ scaleY: 1 + breath.value * r.figureGrow }, { scaleX: 1 + breath.value * r.figureGrow * 0.6 }] }));
  const disc = (share: number) => ({ width: size * share, height: size * share, left: (size * (1 - share)) / 2, top: (size * (1 - share)) / 2 });
  return (
    <>
      <Animated.View {...hidden} style={[s.disc, disc(r.rays), rays]}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${r.box} ${r.box}`}><Path d={RAYS} fill={w.color.sunCore} /></Svg>
      </Animated.View>
      <Animated.View {...hidden} style={[s.disc, s.sun, disc(r.sun), sun]} />
      <Animated.View {...hidden} style={[s.breather, figure]}><PaperFigure decorative movement="stand" size={size * r.figure} /></Animated.View>
    </>
  );
}

/** Pops gently once when the rest is over. */
function Ready({ on, children }: { on: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const p: SharedValue<number> = useSharedValue(0);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current) { haptic('success'); if (!reduce) p.value = withSequence(withTiming(1, timingConfig(160, false)), withSpring(0, w.motion.hop)); }
    was.current = on;
  }, [on, reduce, p]);
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: 1 + p.value * 0.06 }] }));
  return <Animated.View style={popped}>{children}</Animated.View>;
}

export function RestStage({ rest, heldAt, doneNumber, next, width, onUndo }: {
  rest: Rest; heldAt: number | null; doneNumber: number;
  next: { move: MoveId; number: number; sameMove: boolean }; width: number; onUndo: () => void;
}) {
  const { compact, large } = useFlowEnv();
  const reduce = useReduceMotion();
  const paused = heldAt !== null;
  const now = useNow(w.rest.tick, !paused);
  const left = restLeft(rest, heldAt, Math.max(now, rest.startedAt));
  const over = left <= 0;
  const beat = (Math.max(0, now - rest.startedAt)) % (w.rest.breathIn + w.rest.breathOut);
  const line = paused ? 'Paused' : over ? 'All rested' : beat < w.rest.breathIn ? 'Breathe in…' : '…and out';
  const art = artSize(width, compact, large);
  const then = next.sameMove ? `Then set ${next.number}` : `Then ${MOVES[next.move].name}`;
  return (
    <Split art={art}
      picture={(
        <View style={large ? s.centred : null}>
          <Ready on={over}>
            <View style={{ width: art, height: art }}>
              <Breathing still={reduce || paused} size={art} />
              <View {...hidden} style={[s.ringBox, { left: (art * (1 - w.rest.ringShare)) / 2, top: (art * (1 - w.rest.ringShare)) / 2 }]}><Light rest={rest} heldAt={heldAt} over={over} size={art * w.rest.ringShare} /></View>
            </View>
          </Ready>
        </View>
      )}
      words={(
        <View style={s.lines}>
          <Turn face={line}><T role="bodyStrong" tone="action">{line}</T></Turn>
          {over ? <T>Go whenever you feel ready.</T> : (
            <T role={compact || large ? 'pageTitle' : 'stat'} accessibilityRole="timer" accessibilityLabel={`${clock(Math.ceil(left / 1000))} of rest left`} style={s.count}>{clock(Math.ceil(left / 1000))}</T>
          )}
          <Turn face={then}><T role="bodyStrong">{then}</T></Turn>
          <View style={[s.pills, large && s.pillsLarge]}>
            <Pill testID="voice-rest-add" label="+30 sec" full="Add 30 seconds of rest" icon="timer" onPress={() => changeRest(w.rest.add)} />
            <Pill testID="voice-rest-undo" label={compact && !large ? 'Undo' : `Undo set ${doneNumber}`} full={`Undo set ${doneNumber}`} icon="undo-2" onPress={onUndo} />
          </View>
        </View>
      )} />
  );
}

const s = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'center', gap: w.stage.gap },
  stacked: { gap: w.gap.page },
  artLarge: { alignSelf: 'stretch' },
  centred: { alignSelf: 'center' },
  words: { flex: 1 },
  wordsLarge: { alignSelf: 'stretch' },
  lines: { gap: w.gap.hair },
  paper: { position: 'absolute', top: 0 },
  sunSpot: { position: 'absolute', borderRadius: w.capsule, backgroundColor: w.color.sun },
  figure: { position: 'absolute', bottom: 0 },
  cue: { marginTop: w.gap.hair },
  disc: { position: 'absolute', borderRadius: w.capsule },
  sun: { backgroundColor: w.color.sun },
  breather: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ringBox: { position: 'absolute' },
  ring: { transform: [{ rotate: '-90deg' }] },
  count: { fontVariant: ['tabular-nums'] },
  pills: { gap: w.gap.hair, marginTop: w.gap.hair },
  pillsLarge: { flexDirection: 'row', flexWrap: 'wrap', gap: w.gap.tight },
  pill: { minHeight: w.rest.button, flexDirection: 'row', alignItems: 'center', gap: w.gap.tight, paddingHorizontal: w.gap.page, borderRadius: w.capsule, backgroundColor: w.color.round, boxShadow: w.shadow.round, alignSelf: 'flex-start' },
  pillLabel: { flexShrink: 1 },
});
