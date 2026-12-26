// Small paper cut-outs for the onboarding choices, in the same flat papers and pale cut edge as the paper figure.
// They are pictures, not icons: decorative, hidden from assistive tech, and never the only way a choice is told apart.
import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import Reanimated, { useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSeen } from '../shared/arrive';
import { motionDuration, timingConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import type { Equipment, Goal, Reminder, StartingPoint } from './model';
import { onboardingColor } from './tokens';

const P = onboardingColor.cut;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };
/** Every drawing shares a 48-unit square; `cut` is the pale edge of a cut card. */
const cut = { stroke: P.edge, strokeWidth: 1.2, strokeLinejoin: 'round' as const };
const wire = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

function Leaf({ x, y, turn, size = 1, tone = P.green }: { x: number; y: number; turn: number; size?: number; tone?: string }) {
  return <Path d="M0 0 C3 -6 10 -8 15 -5 C12 0 6 3 0 0 Z" fill={tone} {...cut} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />;
}

function Weight({ y = 0 }: { y?: number }) {
  return (
    <G transform={`translate(0 ${y})`}>
      <Rect x={12} y={21.5} width={24} height={5} rx={2.5} fill={P.ink} />
      <Rect x={5} y={16} width={7} height={16} rx={2.6} fill={P.navy} {...cut} />
      <Rect x={11} y={12} width={8} height={24} rx={3} fill={P.navy} {...cut} />
      <Rect x={29} y={12} width={8} height={24} rx={3} fill={P.navy} {...cut} />
      <Rect x={36} y={16} width={7} height={16} rx={2.6} fill={P.navy} {...cut} />
    </G>
  );
}

const GOAL: Record<Goal, ReactNode> = {
  // The weekly shop, greens on top.
  everyday: (
    <>
      <Leaf x={20} y={20} turn={-75} size={1.05} />
      <Leaf x={24} y={20} turn={-38} size={0.95} tone={P.ink} />
      <Path d="M29 21 L33 7 C34 4.5 38 5.5 37.4 8.2 L34 21 Z" fill={P.coral} {...cut} />
      <Path d="M9.5 18 L38.5 18 L36 43 C35.9 44 35 44.5 34 44.5 L14 44.5 C13 44.5 12.1 44 12 43 Z" fill={P.yellow} {...cut} />
      <Path d="M17.5 25 C17.5 33 30.5 33 30.5 25" stroke={P.ink} strokeWidth={2.2} {...wire} />
    </>
  ),
  // Stones balanced one on another: steady and controlled.
  joints: (
    <>
      <Ellipse cx={24} cy={39.5} rx={16.5} ry={6} fill={P.navy} {...cut} />
      <Ellipse cx={22.5} cy={29} rx={12.5} ry={5.6} fill={P.coral} {...cut} />
      <Ellipse cx={25} cy={19.4} rx={9} ry={4.9} fill={P.yellow} {...cut} />
      <Ellipse cx={24} cy={11.6} rx={5.4} ry={3.7} fill={P.green} {...cut} />
    </>
  ),
  // A kite to run after.
  keepUp: (
    <>
      <Path d="M24 33 C20 38 28 40 23 45.5" stroke={P.navy} strokeWidth={2} {...wire} />
      <Path d="M29 3.5 L41 17.5 L24 33 L14.5 14 Z" fill={P.yellow} {...cut} />
      <Path d="M29 3.5 L24 33 L14.5 14 Z" fill={P.coral} {...cut} />
      <Path d="M20.4 38.2 L25.8 36 L25 40.4 Z" fill={P.green} />
    </>
  ),
  muscle: <Weight />,
  // The sun coming back over the hill.
  comeback: (
    <>
      <Circle cx={26} cy={25} r={12} fill={P.yellow} {...cut} />
      <Path d="M26 5.5 V9 M8.5 25 H11 M41 25 H43.5 M13.4 12.4 L15.4 14.4 M38.6 12.4 L36.6 14.4" stroke={P.yellow} strokeWidth={2.4} {...wire} />
      <Path d="M2.5 40 C10 27 19 27 27 33 C33 37 39 36 45.5 32 L45.5 44.5 L2.5 44.5 Z" fill={P.green} {...cut} />
    </>
  ),
};

/** The same plant at three ages. */
const START: Record<StartingPoint, ReactNode> = {
  new: (
    <>
      <Path d="M24 42 L24 31" stroke={P.green} strokeWidth={2.6} {...wire} />
      <Leaf x={24} y={32} turn={-28} size={0.72} />
      <Leaf x={24} y={32} turn={-128} size={0.72} />
      <Ellipse cx={24} cy={42.5} rx={12} ry={3.2} fill={P.coral} {...cut} />
    </>
  ),
  returning: (
    <>
      <Path d="M24 42 C24 34 23 26 24 17" stroke={P.green} strokeWidth={2.6} {...wire} />
      <Leaf x={24} y={33} turn={-18} size={0.9} />
      <Leaf x={23.6} y={29} turn={-150} size={0.9} />
      <Leaf x={24} y={18} turn={-40} size={0.8} />
      <Leaf x={24} y={18} turn={-125} size={0.8} />
      <Ellipse cx={24} cy={42.5} rx={13} ry={3.4} fill={P.coral} {...cut} />
    </>
  ),
  regular: (
    <>
      <Path d="M24 42 C24 33 23.4 24 24 14" stroke={P.green} strokeWidth={2.8} {...wire} />
      <Leaf x={24} y={35} turn={-14} size={1.05} />
      <Leaf x={23.6} y={31} turn={-158} size={1.05} />
      <Leaf x={24} y={25} turn={-24} size={0.85} />
      {[0, 60, 120, 180, 240, 300].map((turn) => (
        <Ellipse key={turn} cx={24} cy={6.6} rx={3.9} ry={5.2} fill={P.yellow} {...cut} transform={`rotate(${turn} 24 12.5)`} />
      ))}
      <Circle cx={24} cy={12.5} r={3.8} fill={P.coral} {...cut} />
      <Ellipse cx={24} cy={42.5} rx={14} ry={3.6} fill={P.coral} {...cut} />
    </>
  ),
};

const REMINDER: Record<Reminder, ReactNode> = {
  morning: (
    <>
      <Circle cx={24} cy={27} r={10.5} fill={P.yellow} {...cut} />
      <Path d="M24 8 V12 M9.8 13 L12.6 15.8 M38.2 13 L35.4 15.8 M4.5 27 H8.5 M39.5 27 H43.5" stroke={P.yellow} strokeWidth={2.6} {...wire} />
      <Path d="M4 31 C14 27 32 34 44 30 L44 41 C32 44 14 44 4 41 Z" fill={P.aqua} {...cut} />
    </>
  ),
  evening: (
    <>
      <Circle cx={24} cy={24} r={18.5} fill={P.navy} {...cut} />
      <Path d="M27 12 C18 13 14.5 23 20 30 C24 35 32 34.5 35 29.5 C26 31 21.5 21 27 12 Z" fill={P.yellow} />
      <Circle cx={32.5} cy={17} r={1.7} fill={P.edge} />
      <Circle cx={36} cy={23.4} r={1.1} fill={P.edge} />
    </>
  ),
  // The plan itself, waiting on Today.
  none: (
    <>
      <Rect x={10} y={8} width={28} height={33} rx={4} fill={P.pale} {...cut} />
      <Path d="M10 12 C10 9.8 11.8 8 14 8 L34 8 C36.2 8 38 9.8 38 12 L38 17 L10 17 Z" fill={P.coral} {...cut} />
      <Path d="M17 25 H31 M17 32 H26" stroke={P.green} strokeWidth={2.6} {...wire} />
    </>
  ),
};

const EQUIPMENT: Record<Equipment, ReactNode> = {
  dumbbells: (
    <>
      <G transform="translate(24 24) scale(0.82) rotate(-14) translate(-22 -32)"><Weight /></G>
      <G transform="translate(24 24) scale(0.82) rotate(-14) translate(-28 -12)"><Weight /></G>
    </>
  ),
  kettlebell: (
    <>
      <Path d="M17 21 C12 5 36 5 31 21" stroke={P.ink} strokeWidth={4.6} {...wire} />
      <Path d="M24 17 C35 17 40 25 38.6 33 C37.6 38.6 34.5 42.5 31 43 L17 43 C13.5 42.5 10.4 38.6 9.4 33 C8 25 13 17 24 17 Z" fill={P.coral} {...cut} />
      <Path d="M16 29 C16.4 25.6 18.4 23.4 21 22.6" stroke={P.edge} strokeWidth={2} strokeOpacity={0.75} {...wire} />
    </>
  ),
  bands: (
    <>
      <Path d="M12 13 C2 25 14 44 25 35 C35 27 24 14 32 9 C41 4 47 20 37 32" stroke={P.edge} strokeWidth={8} {...wire} />
      <Path d="M12 13 C2 25 14 44 25 35 C35 27 24 14 32 9 C41 4 47 20 37 32" stroke={P.green} strokeWidth={5.6} {...wire} />
      <Circle cx={12} cy={13} r={4} fill={P.ink} {...cut} />
      <Circle cx={37} cy={32.4} r={4} fill={P.ink} {...cut} />
    </>
  ),
  bench: (
    <>
      <Path d="M13 28 L11.5 44 M34.5 28 L36.5 44 M17.5 28 L17.5 41 M30.5 28 L31 41" stroke={P.ink} strokeWidth={2.8} {...wire} />
      <Path d="M12 5.5 C12 4 13 3.4 14.4 3.6 L17 4 C18 4.2 18.4 5 18.4 6 L18 26 L12.4 26 Z" fill={P.yellow} {...cut} />
      <Path d="M10.5 25 L35 25 C38.5 25 39.5 31 36 31 L11.5 31 C9 31 8.6 25.4 10.5 25 Z" fill={P.yellow} {...cut} />
    </>
  ),
  gym: (
    <>
      <Path d="M12 6 L12 43 M36 6 L36 43 M7.5 43 L16.5 43 M31.5 43 L40.5 43" stroke={P.ink} strokeWidth={3} {...wire} />
      <Path d="M2.5 20 L45.5 20" stroke={P.navy} strokeWidth={2.8} {...wire} />
      <Rect x={5} y={11.5} width={4.4} height={17} rx={2} fill={P.coral} {...cut} />
      <Rect x={38.6} y={11.5} width={4.4} height={17} rx={2} fill={P.coral} {...cut} />
      <Rect x={16.5} y={33} width={15} height={5.4} rx={2.4} fill={P.yellow} {...cut} />
    </>
  ),
  // Arms up: nothing else needed.
  body: (
    <>
      <Ellipse cx={24} cy={43.4} rx={14} ry={2.8} fill={P.aqua} />
      <Path d="M20 21 L11.5 9 M28 21 L36.5 9" stroke={P.coral} strokeWidth={4.4} {...wire} />
      <Path d="M22 31 L20 43 M26 31 L28 43" stroke={P.navy} strokeWidth={5} {...wire} />
      <Path d="M18 18.5 C21 16.6 27 16.6 30 18.5 L28.6 33 L19.4 33 Z" fill={P.yellow} {...cut} />
      <Circle cx={24} cy={10.4} r={5.2} fill={P.coral} {...cut} />
    </>
  ),
};

const DRAWINGS = { goal: GOAL, start: START, reminder: REMINDER, equipment: EQUIPMENT } as const;
export type PaperArtProps =
  | { set: 'goal'; name: Goal } | { set: 'start'; name: StartingPoint } | { set: 'reminder'; name: Reminder } | { set: 'equipment'; name: Equipment };

/** A paper drawing by set and choice id. */
export function PaperArt({ size, ...drawing }: PaperArtProps & { size: number }) {
  const picture = (DRAWINGS[drawing.set] as Record<string, ReactNode>)[drawing.name];
  return <View {...hidden}><Svg width={size} height={size} viewBox="0 0 48 48">{picture}</Svg></View>;
}

/** Movements without an authored figure show what you hold, or the mat you lie on, instead of a wrong pose. */
export function MoveArt({ name, size }: { name: 'weight' | 'mat'; size: number }) {
  return (
    <View {...hidden}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        {name === 'weight' ? <G transform="translate(24 24) rotate(-14) scale(0.86) translate(-24 -24)"><Weight /></G> : (
          <>
            <Path d="M4 31 L35 31 L44 38 L10 38 Z" fill={P.green} {...cut} />
            <Circle cx={36.5} cy={27.6} r={5.6} fill={P.green} {...cut} />
            <Circle cx={36.5} cy={27.6} r={2.2} fill={P.pale} />
          </>
        )}
      </Svg>
    </View>
  );
}

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);
const DIAL_R = 8.6;
const DIAL_ROUND = 2 * Math.PI * DIAL_R;

/** A clock face with the session's share of the hour filled in. The fill sweeps round once when it is first seen. */
export function HourDial({ minutes, size, index }: { minutes: number; size: number; index: number }) {
  const reduce = useReduceMotion();
  const ref = useRef<View>(null);
  const share = useSharedValue(reduce ? minutes / 60 : 0);
  useSeen(ref, (opening) => {
    share.value = withDelay(opening ? motionDuration.press + index * motionDuration.stagger * 2 : 0, withTiming(minutes / 60, timingConfig(motionDuration.value, false)));
  }, !reduce);
  useEffect(() => { if (reduce) share.value = minutes / 60; }, [reduce, minutes, share]);
  const sweep = useAnimatedProps(() => ({ strokeDashoffset: DIAL_ROUND * (1 - share.value) }));
  const turn = (minutes / 60) * 2 * Math.PI;
  return (
    <View ref={ref} {...hidden}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Circle cx={24} cy={24} r={20} fill={P.edge} stroke={P.aqua} strokeWidth={2.4} />
        {/* A stroke as wide as the radius draws a full wedge, so one dash offset sweeps the whole share. */}
        <AnimatedCircle cx={24} cy={24} r={DIAL_R} fill="none" stroke={P.yellow} strokeWidth={DIAL_R * 2} strokeDasharray={[DIAL_ROUND, DIAL_ROUND]}
          transform="rotate(-90 24 24)" animatedProps={sweep} />
        <Path d={`M24 24 L24 9 M24 24 L${24 + Math.sin(turn) * 12} ${24 - Math.cos(turn) * 12}`} stroke={P.ink} strokeWidth={2.4} {...wire} />
        <Circle cx={24} cy={24} r={2.4} fill={P.ink} />
      </Svg>
    </View>
  );
}
