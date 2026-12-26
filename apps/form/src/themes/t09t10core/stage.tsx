// Shared, look-free plumbing for the T9 and T10 theme apps: the frame's size and safe areas, Reduce Motion, "this just
// came into view", and the authored exercise motion sampled as joint angles. Each theme owns every visual choice.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cancelAnimation, Easing, ReduceMotion, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { sampleClip, type CompiledClip } from '../../features/shared/figure/clip';
import { clampAngles, contactAt, PART_COUNT, solveRig } from '../../features/shared/figure/rig';
import { useAccessibilityPrefs } from '../../variants/a/theme';
import { chromeStyle, stageFill, stageSize } from './stage.tokens';

export type Stage = {
  width: number;
  height: number;
  /** Space the status bar and home indicator need. */
  top: number;
  bottom: number;
  /** A short phone: tighten, never shrink text. */
  compact: boolean;
  /** A narrow phone. */
  narrow: boolean;
  /** True when the preview should draw a stand-in status bar. */
  chrome: boolean;
  reduce: boolean;
};
const StageContext = createContext<Stage>({ ...stageSize.start, top: 0, bottom: 0, compact: false, narrow: false, chrome: false, reduce: false });
export const useStage = () => useContext(StageContext);

/** Measures the app's own box, so a phone, a small phone and a preview frame all lay out from their true size. */
export function StageProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { reduceMotion } = useAccessibilityPrefs();
  const [size, setSize] = useState<{ width: number; height: number }>(() => (Platform.OS === 'web' && typeof window !== 'undefined'
    ? { width: Math.min(window.innerWidth, stageSize.maxWidth), height: Math.min(window.innerHeight, stageSize.maxHeight) } : stageSize.start));
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
  }, []);
  const web = Platform.OS === 'web';
  const compact = size.height < stageSize.compactBelow;
  const chrome = web && !compact;
  const stage = useMemo<Stage>(() => ({
    ...size, compact, narrow: size.width < stageSize.narrowBelow, chrome, reduce: reduceMotion,
    top: web ? (compact ? stageSize.webTopCompact : stageSize.webTop) : insets.top,
    bottom: web ? (compact ? stageSize.webBottomCompact : stageSize.webBottom) : insets.bottom,
  }), [size, compact, chrome, reduceMotion, web, insets.top, insets.bottom]);
  return (
    <StageContext.Provider value={stage}>
      <View style={stageFill} onLayout={onLayout}>{children}</View>
    </StageContext.Provider>
  );
}

/**
 * True once the view has scrolled into sight, and it stays true. Use it to start a flourish (bars growing, marks landing),
 * never to hide words: content must be readable before it fires. Native has no observer here, so it is true on mount.
 */
export function useArrived(share = 0.25): [ref: (node: View | null) => void, arrived: boolean] {
  const { reduce } = useStage();
  const [arrived, setArrived] = useState(Platform.OS !== 'web' || typeof IntersectionObserver === 'undefined');
  const observer = useRef<IntersectionObserver | null>(null);
  const ref = useCallback((node: View | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node || Platform.OS !== 'web' || typeof IntersectionObserver === 'undefined') return;
    observer.current = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= share - 0.01)) return;
      setArrived(true);
      observer.current?.disconnect();
    }, { threshold: share });
    observer.current.observe(node as unknown as Element);
  }, [share]);
  // Under Reduce Motion everything is simply there.
  return [ref, arrived || reduce];
}

/** True after the first frame has painted; lets an entrance start from its first pose. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return mounted;
}

/**
 * The exercise's joint angles right now (JOINTS order). Loops while `playing`; under Reduce Motion, or when not playing,
 * holds the one pose that says what the exercise is. Feed it to `solveRig` for the flat figure or to a theme's own rig.
 */
export function useClipAngles(clip: CompiledClip, playing: boolean): SharedValue<number[]> {
  const { reduce } = useStage();
  const phase = useSharedValue(0);
  const moving = playing && !reduce;
  useEffect(() => {
    cancelAnimation(phase);
    phase.value = 0;
    if (moving) phase.value = withRepeat(withTiming(1, { duration: clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [moving, clip, phase]);
  const still = clip.keys[clip.keyPoseIndex];
  return useDerivedValue(() => clampAngles(moving ? sampleClip(clip, phase.value) : still));
}

/** The part of the figure's 240-unit canvas an exercise really uses, so lying-down moves can be drawn as large as standing ones. */
const frames = new Map<string, { x: number; y: number; size: number }>();
export function clipFrame(clip: CompiledClip): { x: number; y: number; size: number } {
  const known = frames.get(clip.id);
  if (known) return known;
  let left = 240; let right = 0; let top = 240;
  for (let step = 0; step < 24; step += 1) {
    const solved = solveRig(clampAngles(sampleClip(clip, step / 24)), clip.anchor, clip.at);
    for (let part = 0; part < PART_COUNT; part += 1) {
      left = Math.min(left, solved[part * 3]); right = Math.max(right, solved[part * 3]); top = Math.min(top, solved[part * 3 + 1]);
    }
    const [hx, hy] = contactAt(solved, 'headTop');
    left = Math.min(left, hx); right = Math.max(right, hx); top = Math.min(top, hy);
  }
  if (clip.prop) right = Math.max(right, clip.prop.x + 6);
  const pad = 26;
  const size = Math.min(240, Math.max(150, right - left + pad * 2, 236 - top + 14));
  const frame = { x: Math.max(0, Math.min(240 - size, (left + right) / 2 - size / 2)), y: 238 - size, size };
  frames.set(clip.id, frame);
  return frame;
}

/** The stand-in clock and battery shown in web previews on tall phones. */
export function PreviewChrome({ ink, foot = ink }: { ink: string; foot?: string }) {
  const { chrome } = useStage();
  if (!chrome) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={chromeStyle.cover}>
      <View style={chromeStyle.time}><Text allowFontScaling={false} style={[chromeStyle.clock, { color: ink }]}>9:41</Text></View>
      <View style={chromeStyle.island} />
      <View style={chromeStyle.icons}>
        <Svg width={48} height={14} viewBox="0 0 48 14">
          {[0, 1, 2, 3].map((bar) => <Rect key={bar} x={bar * 4.6} y={9 - bar * 2.4} width={3.2} height={4 + bar * 2.4} rx={1} fill={ink} />)}
          <Rect x={24.5} y={1.5} width={19} height={10.5} rx={3.2} fill="none" stroke={ink} strokeWidth={1.2} opacity={0.6} /><Rect x={26.2} y={3.2} width={15.6} height={7.1} rx={2} fill={ink} />
        </Svg>
      </View>
      <View style={[chromeStyle.home, { backgroundColor: foot }]} />
    </View>
  );
}
