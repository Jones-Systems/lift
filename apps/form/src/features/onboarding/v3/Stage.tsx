// The persistent stage above every question: the paper figure on its mat, the paper sun, and the week ribbon.
// It never takes part in the step transition. The figure is driven five ways: held still, played once, looped
// (Building), driven by practice reps (Try) or nodding on an answer. Reduce Motion forces a still figure (PaperFigure does it) and
// every flag falls back to a still figure too. Only one animated figure is ever on screen.
//
// The stage makes room (`stageRoom.ts`): on a short window it draws at its compact sizes, and while the keyboard is
// up it tucks away (the band closes on `smooth`, the figure fades and pauses) so the question and the footer keep
// their space. It opens again when the keyboard goes.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import Animated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { useTextScale } from '../../../variants/a/theme';
import { figureCycleMs, PaperFigure, type FigureMovement } from '../../shared/illustration';
import { fadeTiming, motionDistance, motionDuration, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { light, variantTheme } from '../../shared/tokens';
import { LightBackdrop } from '../../shared/light';
import type { Weekday } from '../flow';
import { DEFAULT_FEATURES, type OnboardingFeatures } from './flags';
import { advanceRep, repDriverShouldRun } from './repDriver';
import { stageCrowded, type StageRoom } from './stageRoom';
import { useAppActive } from './useAppActive';
import { WeekRibbon } from './WeekRibbon';

export type StageSize = 'hero' | 'compact' | 'building' | 'hidden';
export type StageMovement = Extract<FigureMovement, 'squat' | 'hinge' | 'stand'>;
export type StageDrive =
  | { kind: 'still' }
  /** Plays one rep after `startDelayMs`, then rests. A new `token` plays it again. */
  | { kind: 'once'; startDelayMs: number; token: number }
  | { kind: 'loop' }
  | { kind: 'reps'; reps: 0 | 1 | 2 | 3 }
  | { kind: 'celebrate' };
export type StageRibbon = { weekdays: readonly Weekday[]; today: Weekday; days?: number; minutes?: number; play?: boolean };

/** Figure width and band height, by size, at Standard and at Large. The rig is square. */
const SIZES = {
  standard: { hero: [200, 208], building: [160, 168], compact: [112, 128], hidden: [0, 0] },
  large: { hero: [160, 168], building: [120, 128], compact: [64, 72], hidden: [0, 0] },
} as const;

/** The flat paper sun: a disc of `light.color.glowWarm`, no blur and no gradient. Diameter is 0.9 x the figure. */
const SUN_RATIO = 0.9;

// `useFrameCallback` is absent from Reanimated's Jest mock; there the rep driver simply never runs.
type FrameInfo = { timeSincePreviousFrame: number | null };
type FrameHook = (callback: (info: FrameInfo) => void, autostart?: boolean) => { setActive(active: boolean): void };
const useFrame: FrameHook = typeof (Reanimated as { useFrameCallback?: FrameHook }).useFrameCallback === 'function'
  ? (Reanimated as unknown as { useFrameCallback: FrameHook }).useFrameCallback
  : () => ({ setActive: () => undefined });

/** Height of the page `PageLight` is drawn on; 0 until the page has measured itself. */
export const PageLightHeight = createContext(0);

/**
 * The page light continued through an opaque strip pinned over the page (the footer). The strip redraws the same
 * light at the page's size and clips it to itself, so its fill never cuts the aqua mat light with a hard edge.
 * `bottomEdge` is the strip's bottom edge measured from the page's top (the keyboard can lift the footer).
 */
export function PageLightStrip({ bottomEdge }: { bottomEdge: number | null }) {
  const height = useContext(PageLightHeight);
  if (variantTheme || height <= 0) return null;
  const below = bottomEdge === null ? 0 : Math.max(0, height - bottomEdge);
  return (
    <View testID="a-page-light-strip" style={s.strip} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.stripPage, { height, bottom: -below }]}><PageLight /></View>
    </View>
  );
}

/** The page key light and the aqua mat light: the approved v3 look behind everything. */
export function PageLight() {
  if (variantTheme) return <LightBackdrop />;
  const { pageSun, pageAqua } = light.gradient;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          {([['sun', pageSun], ['aqua', pageAqua]] as const).map(([id, g]) => (
            <RadialGradient key={id} id={id} cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry}>
              {g.stops.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
            </RadialGradient>
          ))}
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#sun)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#aqua)" />
      </Svg>
    </View>
  );
}

/**
 * One rep of the squat clip per practice rep, with a bounded catch-up when taps outrun the figure (`repDriver.ts`).
 * The frame callback runs only while the figure is behind: once it has caught up it stops itself, and the next
 * logged rep starts it again. Nothing ticks while the figure is at rest.
 */
function useRepDriver(reps: number, enabled: boolean, onComplete: () => void) {
  const repPhase = useSharedValue(0);
  const target = useSharedValue(0);
  const progress = useSharedValue(0);
  const resting = useSharedValue(true);
  const control = useRef<{ setActive(active: boolean): void } | null>(null);
  // On the JS thread, after the figure caught up. A rep logged in between has already raised the target and kept
  // the callback running, so this stops it only when there is truly nothing left to play.
  const rest = useCallback(() => {
    if (!repDriverShouldRun(true, target.value, repPhase.value)) control.current?.setActive(false);
  }, []);
  const step = useCallback((info: FrameInfo) => {
    'worklet';
    const next = advanceRep(repPhase.value, target.value, info.timeSincePreviousFrame);
    if (next) { repPhase.value = next.phase; progress.value = next.progress; }
    if ((!next || next.phase >= target.value) && !resting.value) {
      resting.value = true;
      scheduleOnRN(rest);
    }
  }, []);
  const frame = useFrame(step, false);
  control.current = frame;
  useEffect(() => {
    target.value = reps;
    if (reps === 0) { repPhase.value = 0; progress.value = 0; }
    const run = repDriverShouldRun(enabled, reps, repPhase.value);
    if (run) resting.value = false;
    frame.setActive(run);
  }, [reps, enabled]);
  useAnimatedReaction(() => repPhase.value >= 3, (done, previous) => {
    if (done && !previous) scheduleOnRN(onComplete);
  });
  return progress;
}

export function Stage({ size, movement, drive, sun = false, ribbon, paused = false, features = DEFAULT_FEATURES, nod = 0, room = 'full' }: {
  size: StageSize; movement: StageMovement; drive: StageDrive; sun?: boolean; ribbon?: StageRibbon | null; paused?: boolean;
  features?: OnboardingFeatures;
  /** Bumped by the flow when an answer lands; the figure nods once per change. */
  nod?: number;
  /** How much room the page can give the stage (`stageRoom.ts`). */
  room?: StageRoom;
}) {
  const reduce = useReduceMotion();
  const { large, fontScale } = useTextScale();
  const appActive = useAppActive();
  const tucked = room === 'tucked';
  // A short window draws the stage at the sizes Large text uses; tucked keeps the figure's size while the band closes.
  // Accessibility text on a short window (AX2 on a 4-inch phone) needs both savings: the figure steps down to its
  // compact size, so the question's title is never cut in half by the footer on arrival.
  const crowded = size !== 'hidden' && stageCrowded({ room, fontScale });
  const [figure, open] = SIZES[large || room !== 'full' ? 'large' : 'standard'][crowded ? 'compact' : size];
  const band = tucked ? 0 : open;
  const stopped = paused || !appActive || tucked;

  // Band height on `smooth`; the figure re-renders at its new size under a short crossfade (never scaled). Tucking
  // fades the figure out as the band closes; untucking fades it back in as the band opens.
  const height = useSharedValue(band);
  const fade = useSharedValue(tucked ? 0 : 1);
  useEffect(() => {
    height.value = withSpring(band, springConfig('smooth', reduce));
    if (tucked) { fade.value = withTiming(0, fadeTiming(reduce)); return; }
    fade.value = 0;
    fade.value = withTiming(1, fadeTiming(reduce));
  }, [band, reduce, tucked]);
  const bandStyle = useAnimatedStyle(() => ({ height: height.value }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  // Played-once driver: progress 0 to 1 over this movement's own clip length, then back to its first (still) pose.
  const once = drive.kind === 'once' && features.stageFigureDemos && !reduce && !stopped;
  const onceProgress = useSharedValue(0);
  const onceToken = drive.kind === 'once' ? drive.token : 0;
  const onceDelay = drive.kind === 'once' ? drive.startDelayMs : 0;
  useEffect(() => {
    cancelAnimation(onceProgress);
    onceProgress.value = 0;
    if (!once) return undefined;
    onceProgress.value = withDelay(onceDelay, withTiming(1, { duration: figureCycleMs(movement), easing: Easing.linear, reduceMotion: ReduceMotion.Never }, finished => {
      if (finished) onceProgress.value = 0;
    }));
    return () => cancelAnimation(onceProgress);
  }, [once, onceToken, onceDelay, movement]);

  // Rep-driven (Try).
  const reps = drive.kind === 'reps' ? drive.reps : 0;
  const repsEnabled = drive.kind === 'reps' && features.tryRepFigure && !reduce && !stopped;
  const [played, setPlayed] = useState(false);
  const repProgress = useRepDriver(reps, repsEnabled, () => setPlayed(true));
  useEffect(() => { if (reps < 3) setPlayed(false); }, [reps]);
  const celebratedTry = drive.kind === 'reps' && reps >= 3 && (reduce || !features.tryRepFigure || played);

  let state: 'still' | 'demo' | 'celebrate' = 'still';
  let progress = undefined as typeof onceProgress | undefined;
  if (drive.kind === 'once' && once) { state = 'demo'; progress = onceProgress; }
  else if (drive.kind === 'loop' && features.stageFigureDemos && !reduce) state = 'demo';
  else if (drive.kind === 'reps' && features.tryRepFigure) { state = celebratedTry ? 'celebrate' : reduce ? 'still' : 'demo'; progress = repProgress; }
  else if (drive.kind === 'celebrate') state = 'celebrate';

  const sunOn = features.paperSun && (sun || celebratedTry);

  if (size === 'hidden') return null;
  return (
    <View testID="a-stage">
      <Animated.View testID="a-stage-band" style={[s.band, bandStyle]} accessibilityElementsHidden={tucked}
        importantForAccessibility={tucked ? 'no-hide-descendants' : 'auto'}>
        <Animated.View style={[s.figure, fadeStyle]}>
          {sunOn ? <PaperSun size={figure} /> : null}
          <PaperFigure movement={movement} state={state} size={figure} progress={progress} paused={stopped} decorative testID="a-figure"
            reaction={features.figureNod && !reduce ? { kind: 'nod', key: nod } : undefined} />
        </Animated.View>
      </Animated.View>
      {ribbon && !tucked ? (
        <WeekRibbon weekdays={ribbon.weekdays} today={ribbon.today} days={ribbon.days} minutes={ribbon.minutes} play={ribbon.play} />
      ) : null}
    </View>
  );
}

/** A flat disc behind the torso. It fades in and rises 8 pt on `smooth`; under Reduce Motion it only fades. */
function PaperSun({ size }: { size: number }) {
  const reduce = useReduceMotion();
  const opacity = useSharedValue(0);
  const rise = useSharedValue(reduce ? 0 : motionDistance.entrance);
  useEffect(() => {
    opacity.value = withTiming(1, fadeTiming(reduce, motionDuration.base));
    rise.value = reduce ? 0 : withSpring(0, springConfig('smooth', reduce));
  }, [reduce]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: rise.value }] }));
  const diameter = size * SUN_RATIO;
  return (
    <Animated.View testID="a-sun" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[s.sun, { width: diameter, height: diameter, borderRadius: diameter / 2, top: size * 0.04, left: (size - diameter) / 2 }, style]} />
  );
}

const s = StyleSheet.create({
  band: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  figure: { position: 'relative' },
  sun: { position: 'absolute', backgroundColor: light.color.glowWarm },
  strip: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', pointerEvents: 'none' },
  stripPage: { position: 'absolute', left: 0, right: 0 },
});
