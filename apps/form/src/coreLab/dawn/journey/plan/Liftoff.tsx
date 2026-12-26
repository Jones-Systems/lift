import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Plan } from '../../../contract';
import { d } from '../ui';
import { SetSun, sunHeight } from './SetSun';

type Flight = { x: number; y: number; width: number; plan: Plan };
let send: ((flight: Flight) => void) | undefined;

/**
 * Lets the waiting sun leave with the page: `aim` it as the finger goes down, `leave` as the workout opens.
 * The workout is already there and usable underneath, so nothing waits for the sun.
 */
export function useLiftoff(plan: Plan) {
  const sun = useRef<View>(null);
  const from = useRef<Omit<Flight, 'plan'>>(undefined);
  return {
    sun,
    aim: () => sun.current?.measureInWindow((x, y, width) => { from.current = width ? { x, y, width } : undefined; }),
    leave: () => { if (from.current) send?.({ ...from.current, plan }); },
  };
}

/** Mounted once above every page. It draws nothing until a sun takes off. */
export function Liftoff() {
  const reduced = useReduceMotion();
  const [flight, fly] = useState<Flight>();
  useEffect(() => {
    if (reduced) return;
    send = fly;
    return () => { send = undefined; };
  }, [reduced]);
  return flight ? <Rising {...flight} done={() => fly(undefined)} /> : null;
}

const time = 540;
/** The sun lifts away and grows small on its way to the top, where the workout keeps its time. */
function Rising({ x, y, width, plan, done }: Flight & { done(): void }) {
  const page = useWindowDimensions();
  const up = useSharedValue(0);
  const out = useSharedValue(1);
  const finish = useRef(done);
  finish.current = done;
  useEffect(() => {
    up.value = withTiming(1, { duration: time, easing: Easing.bezier(0.3, 0, 0.2, 1) });
    const timer = setTimeout(() => finish.current(), time);
    return () => { clearTimeout(timer); cancelAnimation(up); };
  }, [up]);
  const across = page.width / 2 - x - width / 2, rise = d.gap.xxl - y - sunHeight(width);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: across * up.value }, { translateY: rise * up.value }, { scale: 0.04 + 0.96 * (1 - up.value) ** 1.5 }, { rotate: `${up.value * 40}deg` }],
  }));
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[s.sun, { left: x, top: y, width }, motion]}>
      <SetSun plan={plan} width={width} held="all" lift={out} air={false} />
    </Animated.View>
  );
}

const s = StyleSheet.create({ sun: { position: 'absolute', zIndex: d.solid } });
