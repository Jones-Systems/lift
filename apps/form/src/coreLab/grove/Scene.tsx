import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { figureCycleMs, figureDemoCycles, PaperFigure, type FigureMovement } from '../../features/shared/illustration';
import { MotionProvider, useReduceMotion } from '../../features/shared/motionProvider';
import { useAppActive } from '../../features/onboarding/v3/useAppActive';
import type { SceneProps } from '../contract';
import { MeadowEdge, Sky, Swifts, Valley } from './Vista';
import { Tree } from './Tree';
import { Walker } from './Walker';

function Flight({ height, glide, orchard }: { height: number; glide: boolean; orchard: boolean }) {
  const distance = useSharedValue(glide ? 1 : 0);
  useEffect(() => {
    distance.value = glide ? withTiming(0, { duration: 920, easing: Easing.out(Easing.cubic) }) : 0;
    return () => cancelAnimation(distance);
  }, [distance, glide]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: -22 * distance.value }, { translateY: 14 * distance.value }],
  }));
  return (
    <Animated.View style={[{
      position: 'absolute', height: height * 0.122, width: height * 0.23, left: orchard ? '46%' : '29%', top: `${v3.percent.p7}%` as const,
    }, motion]}>
      <Swifts />
    </Animated.View>
  );
}

function Exercise({ movement, kind, reduced, height, count }: SceneProps & { movement: FigureMovement }) {
  const practice = kind === 'practice';
  const size = height * (kind === 'workout' || practice ? 0.88 : 0.82);
  const phase = useSharedValue(0);
  const progress = useDerivedValue(() => practice ? phase.value % 1 : phase.value);
  const active = useAppActive();
  const rep = practice ? count ?? 0 : 0;
  const lastRep = useRef(rep);
  const demo = active && !reduced && (practice ? rep > 0 : kind !== 'plan' && kind !== 'ready');
  useEffect(() => {
    const added = rep > lastRep.current;
    lastRep.current = rep;
    if (!demo || (practice && !added)) {
      phase.value = rep;
      return;
    }
    if (practice) {
      const duration = Math.min(1200, 830 * (rep - phase.value));
      phase.value = withTiming(rep, { duration, easing: Easing.linear });
    } else {
      phase.value = 0;
      const cycle = withTiming(1, { duration: figureCycleMs(movement), easing: Easing.linear });
      phase.value = kind === 'workout' ? withRepeat(cycle, figureDemoCycles(movement) ?? 2) : cycle;
    }
    return () => cancelAnimation(phase);
  }, [demo, kind, movement, phase, practice, rep]);

  return (
    <View style={{ position: 'absolute', left: `${v3.percent.p50}%` as const, marginLeft: -size / 2, bottom: `${v3.percent.p12}%` as const }}>
      <MotionProvider reduceMotion={reduced || kind === 'plan' || kind === 'ready'}>
        <PaperFigure movement={movement} size={size} decorative progress={progress} state={demo ? 'demo' : 'still'} />
      </MotionProvider>
    </View>
  );
}

export const Scene = memo(function Scene(props: SceneProps) {
  const { kind, height, movement, count = 0, total = 0 } = props;
  const systemReduced = useReduceMotion();
  const reduced = props.reduced || systemReduced;
  const growth = Math.min(1, Math.max(0, count / Math.max(1, total)));
  const recap = kind === 'recap';
  const scenic = kind === 'welcome' || kind === 'community';
  const orchard = recap || kind === 'progress';
  const time = recap ? 'evening' : scenic || kind === 'ready' ? 'morning' : 'noon';
  const exercise = !scenic && !orchard && (movement || (kind === 'practice' ? 'squat' : undefined));

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ height, width: '100%', overflow: 'hidden' }}>
      <Sky time={time} height={height} />
      <Valley time={time} />
      <Flight height={height} glide={kind === 'welcome' && !reduced} orchard={orchard} />
      {scenic ? <Tree height={height} center="4%" growth={0.95} /> : null}
      {orchard ? (
        <Tree height={height} center={recap ? '29%' : '38%'} growth={growth} glow={recap ? growth : 0}
          animate={recap && count > 0 && !reduced} />
      ) : null}
      {!scenic && !orchard ? (
        <Tree height={height} center={kind === 'workout' ? '4%' : '13%'} growth={growth} />
      ) : null}
      {kind === 'community' ? <Walker companion height={height * 0.54} center="36%" /> : null}
      {scenic ? <Walker center={kind === 'community' ? '59%' : '48%'} height={height * 0.64} /> : null}
      {recap ? <Walker center="62%" height={height * 0.46} /> : null}
      {kind === 'ready' && !movement ? <Walker center="52%" height={height * 0.64} /> : null}
      <MeadowEdge lush={scenic || growth >= 0.5} />
      {exercise ? <Exercise {...props} movement={exercise} reduced={reduced} /> : null}
    </View>
  );
});
