// The open pop-up book. The figure trains on its mat with what form gives everyone around it. Each form plus extra is a piece
// hinged to the page: it stands up when it is part of the picture and folds flat when it isn't, and the figure steps back to make
// room for it. All movement is view transforms: the drawings never change while they move.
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
import { BugWalk } from './BugWalk';
import { book, type PieceBox } from './tokens';
import { BellArt, BubbleArt, CastShadow, CoachArt, GroupArt, HillArt, HistoryArt, LandArt, MatArt, PathArt, PlanArt, ReviewArt, RidgeArt, type ArtProps } from './paperArt';

export type ExtraId = 'coach' | 'review' | 'group';
export const EXTRA_IDS: readonly ExtraId[] = ['coach', 'review', 'group'];

const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
const { hinge, squat, stage } = book;
const spring = { ...hinge.spring };

/** Everything that makes room moves to this one beat. */
export const roomTiming = () => timingConfig(book.roomMs, false, motionEasing.standard);

/** Follows `to` in the scene's own beat, from wherever it is; at once when motion is reduced. */
function useBeat(to: number): SharedValue<number> {
  const reduced = useReduceMotion();
  const value = useSharedValue(to);
  useEffect(() => { value.value = reduced ? to : withTiming(to, roomTiming()); }, [to, reduced, value]);
  return value;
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

/** Drawn at its size up close, and set further back on the page, smaller, as `close` goes to 0. */
function StepBack({ near, far, k, close, children }: { near: PieceBox; far: PieceBox; k: number; close: SharedValue<number>; children: ReactNode }) {
  const across = (far.x + far.w / 2 - near.x - near.w / 2) * k;
  const down = (far.y + far.h - near.y - near.h) * k;
  const placed = useAnimatedStyle(() => ({
    transform: [
      { translateX: (1 - close.value) * across }, { translateY: (1 - close.value) * down },
      { scale: interpolate(close.value, [0, 1], [far.w / near.w, 1]) },
    ],
  }));
  return <Reanimated.View style={[s.hinged, { left: near.x * k, top: near.y * k, width: near.w * k, height: near.h * k }, placed]}>{children}</Reanimated.View>;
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

export type SceneProps = {
  /** Points per stage unit, how big the book is shown, and how tall the scene is. */
  k: number; shown: number; width: number; height: number;
  /** Which extras stand up. */
  up: Readonly<Record<ExtraId, boolean>>;
  /** We can't confirm Plus: the extras lie as blank card, just off the page. */
  unsure?: boolean;
  /** form plus is there: the figure does one unhurried rep. */
  active?: boolean;
  /** The ladybug is on the page, and it looks while a check is running. */
  bug?: boolean; checking?: boolean;
  /** Bumped to make that piece bow. */
  nod?: Readonly<Record<ExtraId, number>>;
  label: string;
};

const NO_NOD = { coach: 0, review: 0, group: 0 } as const;
const NONE_UP: Readonly<Record<ExtraId, boolean>> = { coach: false, review: false, group: false };
const { own, piece, figure } = book;

export function PopUpScene({ k, shown, width, height, up, unsure = false, active = false, bug = false, checking = false, nod = NO_NOD, label }: SceneProps) {
  const reduced = useReduceMotion();
  const progress = useSharedValue(0);
  // Blank paper is only drawn for a book that opened without knowing; it stays underneath while the colour comes in.
  const [blanks] = useState(unsure);
  // A blank pane is solid, so it lies behind the figure's legs until its card has turned to clear glass.
  const [clear, setClear] = useState(!unsure);
  useEffect(() => {
    if (unsure || clear) return undefined;
    const timer = setTimeout(() => setClear(true), hinge.stepMs + hinge.foldMs);
    return () => clearTimeout(timer);
  }, [unsure, clear]);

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
    if (unsure) return;
    if (!opened.current || reviewed) train(active ? squat.activeReps : squat.arriveReps, squat.settleMs);
    opened.current = true;
  }, [reviewed, unsure, active, train]);
  useEffect(() => () => cancelAnimation(progress), [progress]);

  // The figure is up close while it has the book to itself, and steps back for anything that stands beside it.
  const close = useBeat(unsure || up.coach || up.review || up.group ? 0 : 1);
  const scale = useBeat(shown);
  const spare = useBeat(Math.max(0, height / (k * shown) - stage.step));
  const sized = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ translateY: -spare.value * book.ridge * k }] }));
  const mid = useAnimatedStyle(() => ({ transform: [{ translateY: -spare.value * book.hill * k }] }));
  const bent = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, squat.bent.at, squat.bent.shown) }));

  // Extras that change together go one after another; a single one goes at once.
  const before = useRef(NONE_UP);
  const moving = EXTRA_IDS.filter((id) => before.current[id] !== up[id]);
  useEffect(() => { before.current = up; }, [up]);
  const rise = (id: ExtraId) => Math.max(0, moving.indexOf(id)) * hinge.stepMs;
  const fold = (id: ExtraId) => Math.max(0, moving.length - 1 - moving.indexOf(id)) * hinge.foldStepMs;
  const extra = (id: ExtraId) => ({ k, up: up[id], unsure, delay: rise(id), foldDelay: fold(id), nod: nod[id] });
  const size = ({ w, h }: PieceBox): ArtProps => ({ width: w * k, height: h * k });
  const standing = (id: keyof typeof own) => ({ near: own[id].near, far: own[id].far, k, close });
  const inPlace = (box: PieceBox): PieceBox => ({ x: 0, y: 0, w: box.w, h: box.h });
  const land = { width: (stage.width + book.reach * 2) * k, height: stage.height * k };
  const beside = { left: -book.reach * k, top: 0, ...land };

  return (
    <Pressable testID="membership-scene" accessibilityRole={reduced ? 'image' : 'button'} accessibilityLabel={label}
      accessibilityHint={reduced ? undefined : 'Shows the squat again.'} disabled={reduced || unsure} onPress={() => train(squat.againReps)} style={{ width, height }}>
      <Reanimated.View pointerEvents="none" {...HIDDEN}
        style={[s.hinged, { left: (width - stage.width * k) / 2, top: height - stage.height * k, width: stage.width * k, height: stage.height * k }, sized]}>
        <Reanimated.View style={[s.piece, beside, far]}><RidgeArt {...land} /></Reanimated.View>
        <Reanimated.View style={[s.piece, beside, mid]}><HillArt {...land} /></Reanimated.View>
        <View style={[s.piece, beside]}><LandArt {...land} /></View>
        <Hinged box={piece.group} {...extra('group')} plain={blanks ? <GroupArt {...size(piece.group)} plain /> : undefined}><GroupArt {...size(piece.group)} /></Hinged>
        <Hinged box={piece.coach} {...extra('coach')} shadow={piece.coach.w * 0.5} plain={blanks ? <CoachArt {...size(piece.coach)} plain /> : undefined}><CoachArt {...size(piece.coach)} /></Hinged>
        <View style={[s.whole, clear ? s.front : s.behind]}>
          <Hinged box={piece.review} {...extra('review')} shadow={piece.review.w * 0.8} plain={blanks ? <ReviewArt {...size(piece.review)} plain /> : undefined}>
            <ReviewArt {...size(piece.review)} />
            <Reanimated.View style={[s.fill, bent]}><PathArt {...size(piece.review)} /></Reanimated.View>
            <Marker k={k} progress={progress} xs={squat.hipX} ys={squat.hipY} fill={friendly.color.leaf} />
            <Marker k={k} progress={progress} xs={squat.kneeX} ys={squat.kneeY} fill={friendly.color.coral} />
          </Hinged>
        </View>
        <View style={[s.whole, s.middle]}>
          <StepBack near={figure.near} far={figure.far} k={k} close={close}>
            <View style={s.fill}><MatArt size={figure.near.w * k} /></View>
            <PaperFigure movement="squat" state="demo" progress={progress} size={figure.near.w * k} testID="membership-figure" />
          </StepBack>
        </View>
        <View style={[s.whole, s.nearest]}>
          <StepBack {...standing('plan')}><Hinged box={inPlace(own.plan.near)} k={k} up><PlanArt {...size(own.plan.near)} /></Hinged></StepBack>
          <StepBack {...standing('bell')}><Hinged box={inPlace(own.bell.near)} k={k} up delay={hinge.stepMs}><BellArt {...size(own.bell.near)} /></Hinged></StepBack>
          <StepBack {...standing('history')}><Hinged box={inPlace(own.history.near)} k={k} up delay={hinge.stepMs * 2}><HistoryArt {...size(own.history.near)} /></Hinged></StepBack>
          <Hinged box={piece.bubble} {...extra('coach')} unsure={false} delay={rise('coach') + hinge.stepMs} foldDelay={0} shadow={0} showAt={hinge.airShowAt}><BubbleArt {...size(piece.bubble)} /></Hinged>
          {bug ? <BugWalk k={k} checking={checking} /> : null}
        </View>
      </Reanimated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  piece: { position: 'absolute' },
  /** Turned, or scaled, about the bottom edge. */
  hinged: { position: 'absolute', transformOrigin: 'bottom center' },
  hinge: { ...StyleSheet.absoluteFill, transformOrigin: 'bottom center' },
  whole: { ...StyleSheet.absoluteFill },
  behind: { zIndex: 0 },
  middle: { zIndex: 1 },
  front: { zIndex: 2 },
  nearest: { zIndex: 3 },
  marker: { position: 'absolute', left: 0, top: 0, borderWidth: hinge.markerEdge, borderColor: friendly.color.white },
});
