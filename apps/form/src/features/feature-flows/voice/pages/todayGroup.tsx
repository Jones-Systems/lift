// The person's group, without names or ranks: five paper people behind a hill. The ones who have moved today
// climb up into the light when the hill comes into view; the others are still just peeking over it.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../../../shared/motionProvider';
import { T, useFlowEnv } from '../../kit';
import { t } from '../tokens';
import { Turn } from '../turn';
import { today } from './today.tokens';
import { decor, useSeen } from './todayParts';

const g = today.group;
const PEOPLE = 5;
/** Drawn on a 60 × 60 square; the hill hides everything below the shoulders. */
const HAIR = [
  'M17 23 C15 9 25 5 32 6 C42 6 46 14 43 23 C39 16 28 14 17 23 Z',
  'M16 30 C10 10 24 4 31 5 C43 5 50 14 44 32 C42 20 38 16 30 15 C22 16 18 20 16 30 Z',
  'M17 21 C17 9 24 6 30 6 C38 6 44 11 43 21 L17 21 Z M43 21 L50 22 L43 24 Z',
  'M18 20 C17 12 23 9 30 9 C38 9 43 13 42 20 C36 15 24 15 18 20 Z M25 8 A6 6 0 1 1 35 8 A6 6 0 1 1 25 8 Z',
  'M17 24 C13 12 22 5 30 6 C40 5 47 12 43 24 C41 17 36 18 31 14 C28 18 20 17 17 24 Z',
];
const SHOULDERS = 'M3 64 C3 46 15 39 30 39 C45 39 57 46 57 64 Z';

function Person({ index, moved, seen, size, x, y }: { index: number; moved: boolean; seen: boolean; size: number; x: number; y: number }) {
  const reduce = useReduceMotion();
  const up = useSharedValue(reduce && moved ? 1 : 0);
  useEffect(() => {
    const to = moved && (seen || reduce) ? 1 : 0;
    up.value = reduce ? to : withDelay(index * today.motion.rise, withSpring(to, today.motion.hop));
  }, [moved, seen, reduce, index, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * (size - g.peek) }, { rotate: `${(1 - up.value) * (index % 2 ? 9 : -9)}deg` }] }));
  return (
    <Animated.View style={[s.person, { left: x, top: y }, rise]}>
      <Svg width={size} height={size} viewBox="0 0 60 60">
        {moved ? (
          <>
            <Path d={SHOULDERS} fill={g.shirts[index]} />
            <Path d="M24 32 L36 32 L36 41 Q30 46 24 41 Z" fill={t.color.art.skin} />
            <Circle cx={30} cy={23} r={13} fill={t.color.art.skin} />
            <Path d={HAIR[index]} fill={g.hair[index]} />
            <Path d="M25.5 26.5 Q30 31 34.5 26.5" stroke={t.color.ink} strokeWidth={t.stroke.icon} strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <Path d={SHOULDERS} fill={g.waiting} />
            <Circle cx={30} cy={23} r={14} fill={g.waiting} stroke={g.waitingEdge} strokeWidth={g.stroke} strokeDasharray="4 4" />
          </>
        )}
      </Svg>
    </Animated.View>
  );
}

export function Group({ width, you }: { width: number; you: boolean }) {
  const { compact, large } = useFlowEnv();
  const node = useRef<View | null>(null);
  const seen = useSeen(node);
  const size = compact ? g.personCompact : g.person;
  const moved = [true, true, true, false, you];
  const count = moved.filter(Boolean).length;
  const step = (width - g.inset * 2 - size) / (PEOPLE - 1);
  const top = compact ? g.hillTopCompact : g.hillTop;
  // The hill's own curve, so nobody floats: low at the left, a rise past the middle, easing off at the right.
  const crest = (at: number) => top - g.swell * 0.4 - Math.sin(at * Math.PI * 0.9 + 0.2) * g.swell;
  const line = Array.from({ length: 13 }, (_unused, index) => `${index ? 'L' : 'M'}${(width / 12) * index} ${crest(index / 12)}`).join(' ');
  return (
    <View ref={node} collapsable={false} accessible accessibilityLabel={`${count} of ${PEOPLE} in your group have moved today`} testID="today-group">
      <View style={[s.sky, { height: top }]} {...decor}>
        {moved.map((yes, index) => {
          const x = g.inset + index * step;
          return <Person key={index} index={index} moved={yes} seen={seen} size={size} x={x} y={crest((x + size / 2) / width) - size + g.sink} />;
        })}
      </View>
      <View style={s.hill} {...decor}>
        <Svg width={width} height={top}><Path d={`${line} L${width} ${top + 1} L0 ${top + 1} Z`} fill={g.hill} /></Svg>
      </View>
      <View style={s.ground}>
        <Turn face={count}>
          <T role={large ? 'bodyStrong' : 'body'} style={s.words}><T role="bodyStrong">{`${count} of ${PEOPLE}`}</T>{' in your group have moved today'}</T>
        </Turn>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  sky: { overflow: 'hidden' },
  person: { position: 'absolute' },
  hill: { ...StyleSheet.absoluteFill },
  ground: {
    backgroundColor: g.hill, borderBottomLeftRadius: g.radius, borderBottomRightRadius: g.radius, borderCurve: 'continuous', paddingHorizontal: g.paddingX,
    paddingBottom: g.paddingBottom,
  },
  words: { textAlign: 'center' },
});
