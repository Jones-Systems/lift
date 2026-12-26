// The open pop-up book. The figure trains on its mat with what form gives everyone around it; each form plus extra is
// a piece hinged to the page that stands up when it is part of the picture and folds flat when it isn't. All movement
// is view transforms: the drawings never change while they move.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, {
  cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { PaperFigure } from '../../shared/illustration';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { friendly } from '../friendly/tokens';
import { useFlowEnv } from '../kit';
import { BugWalk } from './BugWalk';
import { book, type PieceBox } from './tokens';
import { BellArt, BubbleArt, CastShadow, CoachArt, GroupArt, HistoryArt, Landscape, PlanArt, ReviewArt, type ArtProps } from './paperArt';

export type ExtraId = 'coach' | 'review' | 'group';
export const EXTRA_IDS: readonly ExtraId[] = ['coach', 'review', 'group'];

const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
const { hinge, squat, stage } = book;
const spring = { ...hinge.spring };

/** The stage is as wide as the column, up to a limit. Everything on it scales together. */
export function useStageScale() {
  const { width } = useFlowEnv();
  return Math.min(width, stage.maxWidth) / stage.width;
}

/**
 * One piece hinged along its bottom edge. `up` stands it; otherwise it lies flat, or half raised in blank paper when
 * `unsure`. `nod` replays a small bow each time it changes. Reduced motion swaps the turn for a short fade.
 */
function Hinged({ box, k, up, unsure = false, delay = 0, foldDelay = 0, nod = 0, shadow, showAt = hinge.showAt, plain, children }: {
  box: PieceBox; k: number; up: boolean; unsure?: boolean; delay?: number; foldDelay?: number; nod?: number; shadow?: number;
  /** How far up it is before it shows in full; a piece hinged in mid-air fades sooner, so no edge hangs there. */
  showAt?: number;
  plain?: ReactNode; children: ReactNode;
}) {
  const reduced = useReduceMotion();
  const lift = useSharedValue(reduced ? (up ? 1 : unsure ? hinge.half : 1) : 0);
  const shown = useSharedValue(reduced && !up && !unsure ? 0 : 1);
  const colour = useSharedValue(up ? 1 : 0);
  // Read when the piece changes, not when only its place in the queue does.
  const wait = useRef({ delay, foldDelay });
  wait.current = { delay, foldDelay };

  useEffect(() => {
    if (reduced) {
      if (up || unsure) lift.value = up ? 1 : hinge.half;
      shown.value = withTiming(up || unsure ? 1 : 0, fadeTiming(true));
      colour.value = withTiming(up ? 1 : 0, fadeTiming(true));
      return;
    }
    shown.value = 1;
    if (up) {
      lift.value = withDelay(wait.current.delay, withSpring(1, spring));
      colour.value = withDelay(wait.current.delay, withTiming(1, timingConfig(hinge.foldMs, false)));
    } else if (unsure) {
      lift.value = withDelay(wait.current.delay, withSpring(hinge.half, spring));
      colour.value = 0;
    } else {
      lift.value = withDelay(wait.current.foldDelay, withTiming(0, timingConfig(hinge.foldMs, false, motionEasing.inOut)));
    }
  }, [up, unsure, reduced, lift, shown, colour]);

  const nods = useRef(nod);
  useEffect(() => {
    if (nods.current === nod) return;
    nods.current = nod;
    if (reduced || !up) return;
    lift.value = withSequence(withTiming(hinge.nodDip, timingConfig(hinge.nodMs, false)), withSpring(1, spring));
  }, [nod, up, reduced, lift]);

  const turn = useAnimatedStyle(() => ({
    opacity: shown.value * interpolate(lift.value, [showAt / 2, showAt], [0, 1], 'clamp'),
    transform: [{ perspective: hinge.perspective }, { rotateX: `${(1 - lift.value) * hinge.flat}deg` }],
  }));
  const ground = useAnimatedStyle(() => ({
    opacity: shown.value * hinge.shadowOpacity * interpolate(lift.value, [0, 1], [0, 1], 'clamp'),
    transform: [{ scaleX: interpolate(lift.value, [0, 1], [0.7, 1]) }],
  }));
  const inked = useAnimatedStyle(() => ({ opacity: colour.value }));
  const bare = useAnimatedStyle(() => ({ opacity: 1 - colour.value }));
  const width = box.w * k;
  const height = box.h * k;
  const cast = (shadow ?? box.w) * k;

  return (
    <View style={[s.piece, { left: box.x * k, top: box.y * k, width, height }]}>
      {shadow === 0 ? null : (
        <Reanimated.View style={[s.piece, ground, { width: cast, left: (width - cast) / 2, bottom: (-hinge.shadowHeight / 2) * k, height: hinge.shadowHeight * k }]}>
          <CastShadow />
        </Reanimated.View>
      )}
      <Reanimated.View style={[s.hinge, turn]}>
        {plain ? <Reanimated.View style={[s.fill, bare]}>{plain}</Reanimated.View> : null}
        <Reanimated.View style={plain ? [s.fill, inked] : s.fill}>{children}</Reanimated.View>
      </Reanimated.View>
    </View>
  );
}

/** The two marks that ride the review pane's paths, in step with the figure. */
function Marker({ k, progress, xs, ys, fill }: { k: number; progress: SharedValue<number>; xs: readonly number[]; ys: readonly number[]; fill: string }) {
  const size = squat.marker * k;
  const ride = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(progress.value, squat.at, xs) * k - size / 2 },
      { translateY: interpolate(progress.value, squat.at, ys) * k - size / 2 },
    ],
  }));
  return <Reanimated.View style={[s.marker, { width: size, height: size, borderRadius: size, backgroundColor: fill }, ride]} />;
}

/** The figure: a couple of squats when the scene opens or is tapped, one cheer when `cheer` is set, then it stands easy. */
function Trainer({ k, progress, cheer }: { k: number; progress: SharedValue<number>; cheer: boolean }) {
  const reduced = useReduceMotion();
  const [cheering, setCheering] = useState(cheer && !reduced);
  const hop = useSharedValue(0);
  const arms = useSharedValue(1);
  const size = book.figure.size * k;
  useEffect(() => {
    if (!cheer || reduced) { setCheering(false); return undefined; }
    setCheering(true);
    arms.value = 1;
    hop.value = withSequence(withTiming(book.cheer.hop * k, timingConfig(book.cheer.hopMs, false)), withSpring(0, spring));
    // The raised arms come down as a short dissolve between the two poses, so the figure never snaps.
    arms.value = withDelay(book.cheer.holdMs, withTiming(0, timingConfig(book.cheer.fadeMs, false), (done) => { if (done) scheduleOnRN(setCheering, false); }));
    return () => { cancelAnimation(hop); cancelAnimation(arms); hop.value = 0; };
  }, [cheer, reduced, k, hop, arms]);
  const hopping = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }));
  const up = useAnimatedStyle(() => ({ opacity: arms.value }));
  const easy = useAnimatedStyle(() => ({ opacity: cheering ? 1 - arms.value : 1 }));
  return (
    <Reanimated.View style={[s.piece, { left: book.figure.x * k, top: book.figure.y * k }, hopping]}>
      <Reanimated.View style={easy}><PaperFigure movement="squat" state="demo" progress={progress} size={size} testID="membership-figure" /></Reanimated.View>
      {cheering ? <Reanimated.View style={[s.over, up]}><PaperFigure movement="squat" state="celebrate" size={size} /></Reanimated.View> : null}
    </Reanimated.View>
  );
}

export type SceneProps = {
  /** Which extras stand up. */
  up: Readonly<Record<ExtraId, boolean>>;
  /** We can't confirm Plus: the extras wait as blank, half-raised paper with the ladybug looking for them. */
  unsure?: boolean;
  /** The status is being checked right now, so the ladybug looks faster. */
  checking?: boolean;
  /** One short cheer from the figure. */
  cheer?: boolean;
  /** Bumped to make that piece bow. */
  nod?: Readonly<Record<ExtraId, number>>;
  label: string;
};

const NO_NOD = { coach: 0, review: 0, group: 0 } as const;
const NONE_UP: Readonly<Record<ExtraId, boolean>> = { coach: false, review: false, group: false };

export function PopUpScene({ up, unsure = false, checking = false, cheer = false, nod = NO_NOD, label }: SceneProps) {
  const k = useStageScale();
  const reduced = useReduceMotion();
  const width = stage.width * k;
  const height = stage.height * k;
  const progress = useSharedValue(0);
  // Blank paper is only drawn for a book that opened without knowing; it stays underneath while the colour comes in.
  const [blanks] = useState(unsure);

  // One set at a time: asking again mid-rep lets the rep finish, so the figure never jumps back to standing.
  const training = useRef(false);
  const queued = useRef(0);
  const train = useCallback((reps: number, delay = 0) => {
    if (reduced) return;
    if (training.current) { queued.current = reps; return; }
    training.current = true;
    const rested = () => {
      training.current = false;
      const next = queued.current;
      queued.current = 0;
      if (next) train(next);
    };
    progress.value = 0;
    progress.value = withDelay(delay, withRepeat(withTiming(1, timingConfig(squat.cycleMs, false, motionEasing.linear)), reps, false,
      (done) => { if (done) scheduleOnRN(rested); }));
  }, [progress, reduced]);

  // It trains when the scene opens, and again when the review pane stands up so there is a path to watch. Then it rests.
  const reviewed = up.review;
  const opened = useRef(false);
  useEffect(() => {
    if (unsure || cheer) return;
    if (!opened.current || reviewed) train(squat.arriveReps, squat.settleMs);
    opened.current = true;
  }, [reviewed, unsure, cheer, train]);
  useEffect(() => () => cancelAnimation(progress), [progress]);

  // Extras that change together go one after another; a single one goes at once.
  const before = useRef(NONE_UP);
  const moving = EXTRA_IDS.filter((id) => before.current[id] !== up[id]);
  useEffect(() => { before.current = up; }, [up]);
  const rise = (id: ExtraId) => Math.max(0, moving.indexOf(id)) * hinge.stepMs;
  const fold = (id: ExtraId) => Math.max(0, moving.length - 1 - moving.indexOf(id)) * hinge.foldStepMs;
  const extra = (id: ExtraId) => ({ k, up: up[id], unsure, delay: rise(id), foldDelay: fold(id), nod: nod[id] });
  const size = (id: keyof typeof book.piece): ArtProps => ({ width: book.piece[id].w * k, height: book.piece[id].h * k });

  return (
    <Pressable testID="membership-scene" accessibilityRole={reduced ? 'image' : 'button'} accessibilityLabel={label}
      accessibilityHint={reduced ? undefined : 'Shows the squat again.'} disabled={reduced || unsure} onPress={() => train(squat.againReps)}
      style={[s.scene, { width, height }]}>
      <View style={s.fill} pointerEvents="none" {...HIDDEN}>
        <View style={s.fill}><Landscape width={width} height={height} /></View>
        <Hinged box={book.piece.group} {...extra('group')} plain={blanks ? <GroupArt {...size('group')} plain /> : undefined}><GroupArt {...size('group')} /></Hinged>
        <Hinged box={book.piece.coach} {...extra('coach')} shadow={book.piece.coach.w * 0.6} plain={blanks ? <CoachArt {...size('coach')} plain /> : undefined}><CoachArt {...size('coach')} /></Hinged>
        <Trainer k={k} progress={progress} cheer={cheer} />
        <Hinged box={book.piece.review} {...extra('review')} shadow={book.piece.review.w * 0.8} plain={blanks ? <ReviewArt {...size('review')} plain /> : undefined}>
          <ReviewArt {...size('review')} />
          <Marker k={k} progress={progress} xs={squat.hipX} ys={squat.hipY} fill={friendly.color.leaf} />
          <Marker k={k} progress={progress} xs={squat.kneeX} ys={squat.kneeY} fill={friendly.color.coral} />
        </Hinged>
        <Hinged box={book.piece.plan} k={k} up delay={0}><PlanArt {...size('plan')} /></Hinged>
        <Hinged box={book.piece.bell} k={k} up delay={hinge.stepMs}><BellArt {...size('bell')} /></Hinged>
        <Hinged box={book.piece.history} k={k} up delay={hinge.stepMs * 2}><HistoryArt {...size('history')} /></Hinged>
        <Hinged box={book.piece.bubble} {...extra('coach')} delay={rise('coach') + hinge.stepMs} foldDelay={0} shadow={0} showAt={hinge.airShowAt}
          plain={blanks ? <BubbleArt {...size('bubble')} plain /> : undefined}><BubbleArt {...size('bubble')} /></Hinged>
        {unsure ? <BugWalk k={k} quick={checking} /> : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  scene: { alignSelf: 'center' },
  fill: { ...StyleSheet.absoluteFill },
  piece: { position: 'absolute' },
  hinge: { ...StyleSheet.absoluteFill, transformOrigin: 'bottom center' },
  over: { position: 'absolute', left: 0, top: 0 },
  marker: { position: 'absolute', left: 0, top: 0, borderWidth: hinge.markerEdge, borderColor: friendly.color.white },
});
