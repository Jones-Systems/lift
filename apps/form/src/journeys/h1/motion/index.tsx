// Two ways of moving. Friendly things settle, like a sheet of paper laid on a table: up from below, a hair of tilt, a soft stop.
// Clinical things register: they slide in along their reading line and stop dead, and numbers roll until they are right.
// Nothing waits for an animation, and with reduced motion everything is simply there.
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';
import { useLight } from '../theme';
import { calm } from './crossLight';

export function useCalm(): boolean {
  const [on, set] = useState(Platform.OS === 'web' ? calm() : false);
  useEffect(() => { if (Platform.OS !== 'web') { AccessibilityInfo.isReduceMotionEnabled().then(set); } const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set); return () => sub?.remove?.(); }, []);
  return on;
}
const SETTLE: CSSAnimationKeyframes = { from: { opacity: 0.35, transform: [{ translateY: 26 }, { rotate: '-1.4deg' }, { scale: 0.975 }] }, '62%': { opacity: 1, transform: [{ translateY: -4 }, { rotate: '0.35deg' }, { scale: 1.004 }] }, to: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }, { scale: 1 }] } };
const REGISTER: CSSAnimationKeyframes = { from: { opacity: 0.35, transform: [{ translateX: -18 }] }, to: { opacity: 1, transform: [{ translateX: 0 }] } };

/** True once the view has come on screen. Charts, marks and figures wait for this so they come to life while watched. */
export function useSeen<T = View>(margin = '0px 0px -8% 0px') {
  const ref = useRef<T>(null), [seen, set] = useState(Platform.OS !== 'web');
  useEffect(() => {
    if (Platform.OS !== 'web' || seen || !ref.current) return;
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { set(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(ref.current as unknown as Element); return () => io.disconnect();
  }, [seen, margin]);
  return [ref, seen] as const;
}
/** Brings one thing in, in the manner of the light it is in. `order` spaces neighbours out a little. */
export function Arrive({ order = 0, style, children }: { order?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const light = useLight(), still = useCalm(), [ref, seen] = useSeen(), warm = light.id === 'friendly';
  return <View ref={ref} style={style}><Animated.View key={String(seen)} style={!still && seen ? { animationName: warm ? SETTLE : REGISTER, animationDuration: warm ? 620 : 240, animationDelay: Math.min(order, 6) * (warm ? 70 : 28), animationTimingFunction: warm ? 'ease-out' : 'cubic-bezier(0.2, 0.9, 0.25, 1)' as never, animationFillMode: 'both' } : undefined}>{children}</Animated.View></View>;
}
/** Eased 0 to 1 while `on`. Friendly runs a little past and comes back, clinical goes straight there. */
export function useRun(on: boolean, ms?: number, delay = 0): number {
  const light = useLight(), still = useCalm(), warm = light.id === 'friendly', [x, set] = useState(on && still ? 1 : 0);
  useEffect(() => {
    if (!on) return; if (still) { set(1); return; }
    let id = 0; const long = ms ?? (warm ? 900 : 520), t0 = performance.now() + delay;
    const step = (now: number) => { const p = Math.min(1, Math.max(0, (now - t0) / long)), q = 1 - p; set(warm ? 1 + 2.1 * (-q) ** 3 + 1.1 * q * q : 1 - q ** 4); if (p < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [on, still, warm, ms, delay]);
  return x;
}
/** The wall clock, ticking `every` milliseconds. */
export function useNow(every = 250): number { const [now, set] = useState(Date.now()); useEffect(() => { const id = setInterval(() => set(Date.now()), every); return () => clearInterval(id); }, [every]); return now; }
