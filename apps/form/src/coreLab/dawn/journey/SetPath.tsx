import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { useStudioFontScale } from '../../typeScale';
import type { Entry, Plan } from '../../contract';
import { lift } from './motion';
import { countOf } from './model';
import { theme, useGutter } from './ui';
import { skippedOf } from './workout/change';
import { d, light, w } from './workout/tokens';

export type SetPathProps = {
  plan: Plan; entries: readonly Entry[];
  /** Tapping a movement's mark. Without it the marks are a picture only. */
  onMove?(moveId: string): void;
  compact?: boolean;
};

type Mark = { id: string; name: string; sets: number; done: number; skipped: number; x: number; from: number; to: number; steps: number[] };
type Ground = { base: number; span: number };

/** The horizon's height at `x`: a low hill across the whole path. */
function groundAt(x: number, { base, span }: Ground) {
  'worklet';
  return base - 4 * w.path.rise * (x / span) * (1 - x / span);
}

/** Places every sun and step along the width. Steps after a sun are that movement's sets. */
function layout(plan: Plan, entries: readonly Entry[], width: number, sun: number) {
  const doneOf = (id: string) => entries.filter(entry => entry.moveId === id).length;
  const count = plan.moves.length;
  const folded = count > w.path.open;
  const waiting = plan.moves.findIndex(move => doneOf(move.id) < move.sets);
  const now = waiting < 0 ? count - 1 : waiting;
  const stepsIn = (i: number) => folded && i !== now ? 0 : plan.moves[i].sets;
  const apart = folded ? 0.6 : 0.4;
  const loose = plan.moves.reduce((sum, _move, i) => sum + stepsIn(i) + apart, 0);
  const pitch = Math.max(w.path.tightPitch, (width - count * sun) / loose);
  let at = 0;
  const marks = plan.moves.map((move, i): Mark => {
    const from = at;
    const x = at + sun / 2;
    at += sun;
    const steps = Array.from({ length: stepsIn(i) }, (_, set) => at + pitch * (set + 0.7));
    at += pitch * (steps.length + apart);
    return { id: move.id, name: move.name, sets: move.sets, done: doneOf(move.id), skipped: skippedOf(plan, move.id), x, from, to: at, steps };
  });
  return { marks, waiting, span: Math.max(width, at) };
}

/** Suns for movements along a horizon, with small steps between them for sets. */
export function SetPath({ plan, entries, onMove, compact }: SetPathProps) {
  const { width: page, height } = useWindowDimensions();
  const gutter = useGutter();
  const [width, setWidth] = useState(page - gutter * 2);
  const scale = Math.min(1.25, Math.max(1, useStudioFontScale()));
  const small = compact || height < 640;
  const sun = Math.round((small ? w.path.sunSmall : w.path.sun) * scale);
  const { marks, waiting: now, span } = layout(plan, entries, width, sun);
  const crown = sun * 0.2;
  const base = sun + crown + w.path.rise;
  const ground = { base, span };
  const tall = Math.max(base + w.path.step * 0.7, onMove ? d.touch : 0);
  const scroll = useRef<ScrollView>(null);
  const current = marks[now];
  const near = current ? Math.max(0, current.x - width / 2) : span;
  useEffect(() => { if (span > width) scroll.current?.scrollTo({ x: near, animated: false }); }, [near, span, width]);

  const art = (
    <View style={{ width: span, height: tall }}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel="Confirmed sets" pointerEvents="none"
        accessibilityValue={{ min: 0, now: entries.length, max: plan.total }} style={StyleSheet.absoluteFill}>
        <Svg width={span} height={tall} style={StyleSheet.absoluteFill}>
          <Path d={`M0 ${base}Q${span / 2} ${base - 2 * w.path.rise} ${span} ${base}`} fill="none"
            stroke={light.unlitEdge} strokeWidth={v3.stroke.focus} strokeLinecap="round" opacity={v3.alpha.a62} />
        </Svg>
        {marks.map((mark, i) => mark.steps.map((x, set) => (
          <PathStep key={`${mark.id}-${set}`} x={x} y={groundAt(x, ground)} lit={set < mark.done} now={i === now && set === mark.done} />
        )))}
        {marks.map((mark, i) => (
          <PathSun key={mark.id} number={i + 1} size={sun} crown={crown} x={mark.x} ground={ground}
            level={mark.done / (mark.sets + mark.skipped)} current={i === now} />
        ))}
      </View>
      {onMove && marks.map((mark, i) => (
        <Pressable key={mark.id} accessibilityRole="button" onPress={() => onMove(mark.id)}
          accessibilityLabel={`Exercise ${i + 1}, ${mark.name}, ${mark.done} of ${countOf(mark.sets + mark.skipped, 'set')} done`}
          accessibilityHint="Shows how to do it and every set"
          style={[s.press, { left: mark.from, width: mark.to - mark.from, height: tall }]} />
      ))}
    </View>
  );
  return (
    <View style={s.full} onLayout={({ nativeEvent }) => { if (nativeEvent.layout.width) setWidth(nativeEvent.layout.width); }}>
      {span > width + 1 ? <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false}>{art}</ScrollView> : art}
    </View>
  );
}

/** Follows a value smoothly once it changes, and starts where it stands. */
function useFollow(value: number, still: boolean, duration: number, wait = 0): SharedValue<number> {
  const shown = useSharedValue(value);
  useEffect(() => {
    shown.value = still ? value : withDelay(wait, withTiming(value, { duration, easing: lift }));
    return () => cancelAnimation(shown);
  }, [duration, shown, still, value, wait]);
  return shown;
}

const disc = 'M20 1.5C31 1.2 38.6 9.4 38.5 20C38.4 31 30.4 38.7 19.8 38.5C9 38.3 1.4 30.6 1.5 19.8C1.6 9 9.4 1.8 20 1.5Z';

/** One movement. It waits partly below the horizon and comes up as its sets are logged. */
function PathSun({ number, size, crown, x, ground, level, current }: {
  number: number; size: number; crown: number; x: number; ground: Ground; level: number; current: boolean;
}) {
  const reduced = useReduceMotion();
  const box = size + crown * 2;
  const { base, span } = ground;
  // A new width is a new page, not a move along the path.
  const widest = useRef(span);
  const resized = widest.current !== span;
  useEffect(() => { widest.current = span; }, [span]);
  const at = useFollow(x, reduced || resized, 520);
  const up = useFollow(level, reduced, 720, 120);
  const placed = useAnimatedStyle(() => ({
    transform: [{ translateX: at.value - box / 2 }, { translateY: groundAt(at.value, { base, span }) - size - crown }],
  }));
  // Waiting suns show about four fifths of their face, so the number is always readable.
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * size * 0.2 }] }));
  const filled = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * size * 0.98 }] }));
  const done = level >= 1;
  const digits = String(number).length;
  return (
    <Animated.View style={[s.clip, { width: box, height: size + crown }, placed]}>
      <Animated.View style={[s.sun, { width: box, height: box }, lifted]}>
        {current && (
          <Svg width={box} height={box} viewBox="-28 -28 56 56" style={StyleSheet.absoluteFill}>
            <G stroke={light.horizon} strokeWidth={3.4} strokeLinecap="round">
              {[-80, -53, -27, 0, 27, 53, 80].map(turn => <Path key={turn} d="M0 -23.6V-26" transform={`rotate(${turn})`} />)}
            </G>
          </Svg>
        )}
        <View style={[s.face, { left: crown, top: crown, width: size, height: size, borderRadius: size / 2 }]}>
          <Svg width={size} height={size} viewBox="0 0 40 40" style={StyleSheet.absoluteFill}>
            <Path d={disc} fill={current ? light.glow : light.unlit} />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, filled]}>
            <Svg width={size} height={size} viewBox="0 0 40 40">
              <Path d="M-2 4Q10 -1 20 2T42 3V44H-2Z" fill={light.sun} />
              <Path d="M-2 25Q18 30 42 18V44H-2Z" fill={light.sunDeep} />
            </Svg>
          </Animated.View>
          <Svg width={size} height={size} viewBox="0 0 40 40" style={StyleSheet.absoluteFill}>
            <Path d={disc} fill="none" strokeWidth={current ? 2.6 : 1.8} stroke={level > 0 || current ? light.goldDeep : light.unlitEdge}
              strokeDasharray={level > 0 || current ? undefined : '4 3'} />
            {done ? (
              <Path d="M12.4 20.6L17.8 26L28.2 14.4" fill="none" stroke={theme.ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <SvgText x={20} y={digits > 1 ? 25.6 : 26.4} textAnchor="middle" fontFamily={theme.bold} fontSize={digits > 1 ? 16 : 18.5} fill={current ? theme.ink : theme.muted}>
                {number}
              </SvgText>
            )}
          </Svg>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/** One set. Once logged it lifts a little while the light fills it. */
function PathStep({ x, y, lit, now }: { x: number; y: number; lit: boolean; now: boolean }) {
  const reduced = useReduceMotion();
  const fill = useFollow(lit ? 1 : 0, reduced, 460);
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * Math.sin(Math.PI * fill.value) }] }));
  const filled = useAnimatedStyle(() => ({ transform: [{ scale: fill.value }] }));
  const size = now ? w.path.stepNow : w.path.step;
  const box = { width: size, height: size };
  return (
    <Animated.View style={[s.step, { left: x - size / 2, top: y - size / 2 }, box, raised]}>
      <Svg {...box} viewBox="0 0 16 16">
        <Circle cx={8} cy={8} r={now ? 6.4 : 6.8} fill={now ? light.rim : light.unlit}
          stroke={lit ? light.goldDeep : now ? theme.accent : light.unlitEdge} strokeWidth={now ? 2.6 : 1.8} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, filled]}>
        <Svg {...box} viewBox="0 0 16 16"><Circle cx={8} cy={8} r={6.6} fill={light.sunDeep} stroke={light.goldDeep} strokeWidth={1.8} /></Svg>
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  full: { alignSelf: 'stretch' },
  press: { position: 'absolute', top: 0 },
  clip: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  sun: { position: 'absolute', left: 0, top: 0 },
  face: { position: 'absolute', overflow: 'hidden' },
  step: { position: 'absolute' },
});
