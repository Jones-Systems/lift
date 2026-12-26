import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { useStudioFontScale } from '../../typeScale';
import type { Entry, Plan } from '../../contract';
import { hop } from './motion';
import { countOf } from './model';
import { theme, useGutter } from './ui';
import { d, light, w } from './workout/tokens';

export type SetPathProps = {
  plan: Plan; entries: readonly Entry[];
  /** Tapping a movement's mark. Without it the marks are a picture only. */
  onMove?(moveId: string): void;
  compact?: boolean;
};

type Mark = { id: string; name: string; sets: number; done: number; x: number; from: number; to: number; steps: number[] };

/** Places every sun and step along the width. Steps after a sun are that movement's sets. */
function layout(plan: Plan, entries: readonly Entry[], width: number, sun: number) {
  const count = plan.moves.length;
  const loose = plan.total + count * 0.4;
  const pitch = Math.max(w.path.tightPitch, (width - count * sun) / loose);
  let at = 0;
  const marks = plan.moves.map((move): Mark => {
    const from = at;
    const x = at + sun / 2;
    at += sun;
    const steps = Array.from({ length: move.sets }, (_, i) => at + pitch * (i + 0.7));
    at += pitch * (move.sets + 0.4);
    return { id: move.id, name: move.name, sets: move.sets, done: entries.filter(entry => entry.moveId === move.id).length, x, from, to: at, steps };
  });
  return { marks, span: Math.max(width, at) };
}

/** Suns for movements along a horizon, with small steps between them for sets. */
export function SetPath({ plan, entries, onMove, compact }: SetPathProps) {
  const { width: page, height } = useWindowDimensions();
  const gutter = useGutter();
  const [width, setWidth] = useState(page - gutter * 2);
  const scale = Math.min(1.25, Math.max(1, useStudioFontScale()));
  const small = compact || height < 640;
  const sun = Math.round((small ? w.path.sunSmall : w.path.sun) * scale);
  const { marks, span } = layout(plan, entries, width, sun);
  const crown = sun * 0.2;
  const base = sun + crown + w.path.rise;
  const tall = Math.max(base + w.path.step * 0.7, onMove ? d.touch : 0);
  const line = (x: number) => base - 4 * w.path.rise * (x / span) * (1 - x / span);
  const now = marks.findIndex(mark => mark.done < mark.sets);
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
        {marks.map((mark, i) => (
          <View key={mark.id} style={StyleSheet.absoluteFill}>
            <PathSun number={i + 1} size={sun} crown={crown} x={mark.x} line={line(mark.x)} level={mark.done / mark.sets} current={i === now} />
            {mark.steps.map((x, set) => (
              <PathStep key={set} x={x} y={line(x)} lit={set < mark.done} now={i === now && set === mark.done} />
            ))}
          </View>
        ))}
      </View>
      {onMove && marks.map((mark, i) => (
        <Pressable key={mark.id} accessibilityRole="button" onPress={() => onMove(mark.id)}
          accessibilityLabel={`Exercise ${i + 1}, ${mark.name}, ${mark.done} of ${countOf(mark.sets, 'set')} done`}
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

const disc = 'M20 1.5C31 1.2 38.6 9.4 38.5 20C38.4 31 30.4 38.7 19.8 38.5C9 38.3 1.4 30.6 1.5 19.8C1.6 9 9.4 1.8 20 1.5Z';

/** One movement. It waits partly below the horizon and comes up as its sets are logged. */
function PathSun({ number, size, crown, x, line, level, current }: {
  number: number; size: number; crown: number; x: number; line: number; level: number; current: boolean;
}) {
  const reduced = useReduceMotion();
  const up = useSharedValue(level);
  const bump = useSharedValue(1);
  const before = useRef(level);
  useEffect(() => {
    const more = level > before.current;
    before.current = level;
    if (reduced) { up.value = level; return; }
    up.value = withDelay(more ? 140 : 0, withSpring(level, hop));
    if (more) bump.value = withDelay(140, withSequence(withTiming(1.16, { duration: 130 }), withSpring(1, hop)));
    return () => { cancelAnimation(up); cancelAnimation(bump); };
  }, [level, reduced, up, bump]);
  // Waiting suns show about four fifths of their face, so the number is always readable.
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * size * 0.2 }, { scale: bump.value }] }));
  const filled = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * size * 0.98 }] }));
  const done = level >= 1;
  const box = size + crown * 2;
  const digits = String(number).length;
  return (
    <View style={[s.clip, { left: x - box / 2, width: box, height: line }]}>
      <Animated.View style={[s.sun, { top: line - size - crown, width: box, height: box }, lifted]}>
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
    </View>
  );
}

function PathStep({ x, y, lit, now }: { x: number; y: number; lit: boolean; now: boolean }) {
  const reduced = useReduceMotion();
  const pop = useSharedValue(0);
  const before = useRef(lit);
  useEffect(() => {
    const landed = lit && !before.current;
    before.current = lit;
    if (!landed || reduced) return;
    pop.value = withSequence(withTiming(1, { duration: 150 }), withSpring(0, hop));
    return () => { cancelAnimation(pop); pop.value = 0; };
  }, [lit, reduced, pop]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -13 * pop.value }, { scale: 1 + 0.75 * pop.value }] }));
  const size = now ? w.path.stepNow : w.path.step;
  return (
    <Animated.View style={[s.step, { left: x - size / 2, top: y - size / 2, width: size, height: size }, motion]}>
      <Svg width={size} height={size} viewBox="0 0 16 16">
        <Circle cx={8} cy={8} r={now ? 6.4 : 6.8} fill={lit ? light.sunDeep : now ? light.rim : light.unlit}
          stroke={lit ? light.goldDeep : now ? theme.accent : light.unlitEdge} strokeWidth={now ? 2.6 : 1.8} />
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  full: { alignSelf: 'stretch' },
  press: { position: 'absolute', top: 0 },
  clip: { position: 'absolute', top: 0, overflow: 'hidden' },
  sun: { position: 'absolute', left: 0 },
  face: { position: 'absolute', overflow: 'hidden' },
  step: { position: 'absolute' },
});
