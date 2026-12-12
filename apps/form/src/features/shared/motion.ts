// Shared motion language for Form screens: duration, easing and spring tokens plus haptic intents.
// Values follow the Open Mat motion rules (purposeful, brief, interruptible, never blocking input):
// feedback lands within ~100 ms, UI transitions settle in 150–400 ms, value animations may take up to
// 600 ms because they never hold up navigation. Reduce Motion replaces travel with an opacity change
// (see useReduceMotion in motionProvider.tsx); never branch on the OS setting directly in a screen.
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Easing, ReduceMotion, type WithSpringConfig, type WithTimingConfig } from 'react-native-reanimated';
import { tokens } from '../../variants/a/tokens';

/** Durations in milliseconds. `press`/`reduced` are feedback, not transitions, so they sit below 150 ms. */
export const motionDuration = {
  instant: tokens.motion.immediate,
  /** Press-in (scale and pressed colour). */
  press: 90,
  /** Reduce Motion crossfade, icon swap, check fade (Open Mat `motion.reduced`). */
  reduced: tokens.motion.reduced,
  /** Colour/opacity state changes and small exits. */
  quick: 160,
  /** Check draw (Open Mat `motion.confirm`), toast exit, inline error reveal. */
  confirm: tokens.motion.confirm,
  /** Block fade-in; tab fade-through total. */
  base: 240,
  /** Ceiling-adjacent page and sheet tween fallback. */
  page: 380,
  /** Upper bound for any UI transition. */
  ceiling: 400,
  /** Value animations (number roll, progress fill); never block navigation. */
  value: 600,
  /** One error shake, played only on a failed confirm/submit attempt. */
  shake: 360,
  /** Change highlight: hold, then fade. */
  highlightHold: 400,
  highlightFade: 1200,
  /** Entrance stagger step between groups, between list rows, and the maximum number of steps. */
  stagger: 40,
  staggerRow: 30,
  staggerMaxSteps: 5,
  /** Toast display times (actionable toasts persist until acted on or dismissed). */
  toastInfo: 4000,
  toastSuccess: 3600,
  toastWarning: 6000,
  toastError: 7000,
  /** Minimum time an actionable but non-persistent toast stays visible. */
  toastActionMin: 10000,
  /** One leg of the skeleton pulse (dim, then back); the loop is ambient, so it is static under Reduce Motion. */
  pulse: 1000,
  /** Soft keyboard travel when the platform does not report its own duration (Android, web). */
  keyboard: 250,
} as const;

/** Travel distances in points. Small amplitude for an audience reading between sets. */
export const motionDistance = {
  entrance: 8,
  toast: 16,
  push: 1, // fraction of the container width for push/pop
  pushUnder: 0.25, // outgoing page offset fraction under a pushed page
  tab: 8,
  valueTick: 6,
  shake: 6,
} as const;

/** Press feedback scales: buttons, rows and cards (cards/rows move less because they are larger). */
export const motionScale = {
  button: 0.97,
  row: 0.985,
  card: 0.98,
  pop: 0.6,
  enterCard: 0.98,
} as const;

/** Opacity steps for feedback that is not travel, so it stays under Reduce Motion. */
export const motionOpacity = {
  /** Press dip that replaces the scale under Reduce Motion. */
  pressed: 0.85,
  /** The faint dip that accompanies the press scale with full motion, so a tap reads even on a small target. */
  pressDim: 0.94,
  /** Low point of the skeleton pulse. */
  skeletonLow: 0.5,
} as const;

/** Tween easings (Reanimated easing functions). Springs below are preferred for position/size. */
export const motionEasing = {
  /** Default for entering, responding, fades and exits (Open Mat `motion.easeOut`). */
  out: Easing.bezier(...tokens.motion.easeOut),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  standard: Easing.bezier(0.2, 0, 0, 1),
  /** iOS-like sheet curve. */
  sheet: Easing.bezier(0.32, 0.72, 0, 1),
  /** Exits accelerate away (they leave the user's focus, so they never decelerate into it). */
  exit: Easing.bezier(0.4, 0, 1, 1),
  /** Approximates the iOS soft-keyboard curve so content riding above the keyboard moves with it. */
  keyboard: Easing.bezier(0.38, 0.7, 0.125, 1),
  /** Only for progress tied to a clock (rest timer drain) and indeterminate spinners. */
  linear: Easing.linear,
} as const;

type SpringPhysics = { stiffness: number; damping: number; mass: number };

/**
 * Spring presets (physics form, mass 1). Names match the Open Mat motion presets so screens cite names,
 * not numbers. The six roles every screen needs are `press`, `settle`, `reveal`, `sheet`, `gentle` and
 * `celebrate`; the rest are kept for existing consumers. Role values are derived from a response time and a
 * bounce (stiffness = (2π / response)², damping = 4π · (1 − bounce) / response): utilitarian roles are
 * critically damped and clamped (zero overshoot), and only `celebrate` (milestones) and the small-element
 * pops (`snappy`, `lively`) are allowed to overshoot.
 */
export const motionSpring = {
  /** Press release, drag catch-up, rubber-band return (critically damped, ~120 ms). */
  instant: { stiffness: 1755, damping: 83.8, mass: 1 },
  /** Role: press release and small control settle. Response 220 ms, no bounce. */
  press: { stiffness: 815.7, damping: 57.1, mass: 1 },
  /** Role: incoming small content (toasts, banners, chips) arrives briskly. Response 300 ms, no bounce. */
  reveal: { stiffness: 438.6, damping: 41.9, mass: 1 },
  /** Role: position/size settling after a gesture or a retarget. Response 360 ms, no bounce. */
  settle: { stiffness: 304.6, damping: 34.9, mass: 1 },
  /** Role: milestone moments only (completion badge, ring close). Response 320 ms, bounce 0.35 (~7% overshoot). */
  celebrate: { stiffness: 385.5, damping: 25.5, mass: 1 },
  /** Small elements: chips, toggles, tab pill, value ticks, row insert, scale pops. */
  snappy: { stiffness: 520, damping: 38, mass: 1 },
  /** Content entrances, crossfades, tab content, cards. */
  smooth: { stiffness: 260, damping: 30, mass: 1 },
  /** Role: number roll, progress fill, figure settle, celebration settle. */
  gentle: { stiffness: 170, damping: 24, mass: 1 },
  /** The single completion pop on small elements only (check badge, ring close). Low overshoot. */
  lively: { stiffness: 386, damping: 29.5, mass: 1 },
  /** Push/pop and depth. */
  page: { stiffness: 340, damping: 36, mass: 1 },
  /** Role: sheet rise and settle. */
  sheet: { stiffness: 300, damping: 32, mass: 1 },
  /** Shared-element (continuity) morph. */
  morph: { stiffness: 280, damping: 32, mass: 1 },
} as const satisfies Record<string, SpringPhysics>;

export type SpringPreset = keyof typeof motionSpring | 'standard' | 'bouncy';

const ALIAS: Record<'standard' | 'bouncy', keyof typeof motionSpring> = {
  standard: 'smooth',
  bouncy: 'lively',
};

/**
 * Presets that must never travel past their target: everything that moves utilitarian UI (position, size,
 * progress, containers). Scale pops and milestone moments are left free to overshoot.
 */
const CLAMPED: ReadonlySet<keyof typeof motionSpring> = new Set([
  'instant', 'press', 'reveal', 'settle', 'smooth', 'gentle', 'page', 'sheet', 'morph',
]);

function presetName(preset: SpringPreset): keyof typeof motionSpring {
  return preset === 'standard' || preset === 'bouncy' ? ALIAS[preset] : preset;
}

function physics(preset: SpringPreset): SpringPhysics {
  return motionSpring[presetName(preset)];
}

/** Damping ratio ζ of a preset: 1 is critically damped, below 1 overshoots. */
export function springDampingRatio(preset: SpringPreset): number {
  const { stiffness, damping, mass } = physics(preset);
  return damping / (2 * Math.sqrt(stiffness * mass));
}

/**
 * Fraction of the travel a preset overshoots its target when released from rest (0 for clamped or critically
 * damped presets). Used by tests and the foundation gallery to keep the utilitarian/celebratory split honest.
 */
export function springOvershoot(preset: SpringPreset): number {
  if (CLAMPED.has(presetName(preset))) return 0;
  const zeta = springDampingRatio(preset);
  if (zeta >= 1) return 0;
  return Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));
}

/**
 * Reanimated spring config for a preset. The caller's live Reduce Motion value is passed explicitly so a
 * system change made while the app runs is honoured (Reanimated alone only reads the launch-time value).
 * Under Reduce Motion the spring completes immediately; animate opacity with `fadeTiming` instead.
 * Utilitarian presets are clamped so they never overshoot, even when released with velocity.
 */
export function springConfig(preset: SpringPreset, reduceMotion: boolean, velocity?: number): WithSpringConfig {
  return {
    ...physics(preset),
    ...(velocity === undefined || !Number.isFinite(velocity) ? null : { velocity }),
    ...(CLAMPED.has(presetName(preset)) ? { overshootClamping: true } : null),
    reduceMotion: reduceMotion ? ReduceMotion.Always : ReduceMotion.Never,
  };
}

/** Tween config. Under Reduce Motion the tween completes immediately unless `keepUnderReducedMotion`. */
export function timingConfig(
  duration: number,
  reduceMotion: boolean,
  easing: WithTimingConfig['easing'] = motionEasing.out,
  keepUnderReducedMotion = false,
): WithTimingConfig {
  return {
    duration,
    easing,
    reduceMotion: reduceMotion && !keepUnderReducedMotion ? ReduceMotion.Always : ReduceMotion.Never,
  };
}

/**
 * Opacity fade that always plays (it is not movement): the normal duration with full motion, the short
 * Open Mat `motion.reduced` crossfade under Reduce Motion.
 */
export function fadeTiming(reduceMotion: boolean, duration: number = motionDuration.quick): WithTimingConfig {
  return {
    duration: reduceMotion ? motionDuration.reduced : duration,
    easing: reduceMotion ? motionEasing.linear : motionEasing.out,
    reduceMotion: ReduceMotion.Never,
  };
}

/** Stagger delay for the item at `index`, capped so the last group arrives by `staggerMaxSteps` steps. */
export function staggerDelay(index: number, reduceMotion: boolean, step: number = motionDuration.stagger): number {
  if (reduceMotion || index <= 0) return 0;
  return Math.min(index, motionDuration.staggerMaxSteps) * step;
}

/**
 * Haptic intents. One haptic per user action at most; none for passive events (background sync, timers
 * advancing) and none after the third tick of a long-press repeat. iOS only, like the existing selection
 * haptic; other platforms and failures are silent.
 */
export type HapticIntent = 'selection' | 'light' | 'medium' | 'success' | 'warning' | 'error';

export function haptic(intent: HapticIntent): void {
  if (Platform.OS !== 'ios') return;
  let pending: Promise<void>;
  switch (intent) {
    case 'selection': pending = Haptics.selectionAsync(); break;
    case 'light': pending = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); break;
    case 'medium': pending = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); break;
    case 'success': pending = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); break;
    case 'warning': pending = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); break;
    case 'error': pending = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); break;
  }
  void pending.catch(() => undefined);
}
