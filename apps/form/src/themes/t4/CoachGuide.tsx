// The coach is a guide who walks beside you: a lake-blue jacket, a wide hat and a walking pole, moved by the same rig.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { limb, RigFigure, type DrawPart } from '../t3t4-core/figure';
import { TrailFigure } from './Figure';
import { breeze, pinePath } from './kit';
import { c } from './tokens';
import { stretchClip, walkClip } from './WorkoutPoses';

const draw: DrawPart = (part) => {
  switch (part) {
    case 'pelvis': return <Path d="M-12 -8 Q0 -12 12 -8 Q15 4 9 12 Q0 15 -10 12 Q-15 4 -12 -8 Z" fill={c.bark} />;
    case 'torso': return <><Path d="M-13 2 C-15 -16 -17 -42 -11 -56 Q0 -65 11 -56 C16 -42 15 -16 13 2 Q0 7 -13 2 Z" fill={c.lake} /><Path d="M-6 -60 Q3 -52 12 -57 L13 -50 Q3 -45 -9 -52 Z" fill={c.ochre} /></>;
    case 'head': return <><Path d="M-5 -51 L-4.5 -62 L6 -62 L6 -51 Z" fill={c.skinFar} /><Circle cx={1.5} cy={-70} r={12.5} fill={c.skinFar} /><Path d="M12.5 -71 L16.5 -67 L12.5 -65 Z" fill={c.skinFar} /><Path d="M-13 -66 C-14 -72 -12 -78 -9 -79 L-6 -64 Z" fill={c.day} /><Path d="M-10 -77 C-10 -95 13 -95 13 -77 Z" fill={c.ochreDeep} /><Path d="M-20 -75 Q1 -83 23 -75 Q1 -70 -20 -75 Z" fill={c.ochreDeep} /><Path d="M-10 -80 Q1 -84 13 -80 L13 -77 Q1 -80 -10 -77 Z" fill={c.pine} /></>;
    case 'upperArmNear': return <Path d={limb(-51, 7.8, -18, 6.2)} fill={c.lake} />;
    case 'upperArmFar': return <Path d={limb(-51, 7.4, -18, 6)} fill={c.forest} />;
    case 'forearmNear': return <Path d={limb(-18, 6.1, 11, 5.2)} fill={c.lake} />;
    case 'forearmFar': return <Path d={limb(-18, 6, 11, 5)} fill={c.forest} />;
    case 'handNear': return <><Path d="M1 -22 L3 60" stroke={c.pine} strokeWidth={3.4} strokeLinecap="round" /><Path d={limb(13, 4.4, 19, 4.8)} fill={c.skinFar} /></>;
    case 'handFar': return <Path d={limb(13, 4.4, 19, 4.8)} fill={c.skinFar} />;
    case 'thighNear': return <Path d={limb(2, 11.5, 48, 7.8)} fill={c.bark} />;
    case 'shinNear': return <Path d={limb(48, 7.8, 84, 5.6)} fill={c.bark} />;
    case 'thighFar': return <Path d={limb(2, 11, 48, 7.4)} fill={c.boot} />;
    case 'shinFar': return <Path d={limb(48, 7.4, 84, 5.4)} fill={c.boot} />;
    default: return <Path d="M-7.5 78 L6 78 L7 88 C14 89 25 90 26 98 L-8.5 98 Z" fill={c.night} />;
  }
};

/** You and the coach on the same path. Every new message (`steps`) walks you both a little further on, then the coach turns to you. */
export function WalkTogether({ width, height, top, steps }: { width: number; height: number; top: number; steps: number }) {
  const { reduceMotion } = useDemo();
  const [walking, setWalking] = useState(!reduceMotion);
  const along = useSharedValue(reduceMotion ? 1 : 0);
  const legs = useRef(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    legs.current += 1;
    along.value = withTiming(legs.current, { duration: 2080, easing: breeze });
    setWalking(true);
    const timer = setTimeout(() => setWalking(false), 1820);
    return () => clearTimeout(timer);
  }, [steps, reduceMotion, along]);
  const far = useAnimatedStyle(() => ({ transform: [{ translateX: -((along.value * 16) % width) }] }), [width]);
  const near = useAnimatedStyle(() => ({ transform: [{ translateX: -((along.value * 64) % width) }] }), [width]);
  const h = height + top;
  const dim = Math.min(height * 0.8, 186);
  const clip = walking ? walkClip : stretchClip;
  const key = walking ? 'walk' : 'stand';
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, top: -top, width, height: h, overflow: 'hidden' }}>
      <Svg width={width} height={h}>
        <Defs><LinearGradient id="coachsky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.lakePale} /><Stop offset="0.75" stopColor={c.glow} /></LinearGradient></Defs>
        <Rect width={width} height={h} fill="url(#coachsky)" />
      </Svg>
      <Reanimated.View style={[s.layer, far]}>{[0, 1].map((i) => <View key={i} style={{ position: 'absolute', left: i * width, top: 0 }}><Svg width={width + 1} height={h}><Path d={seamless(width, h - height * 0.62, height * 0.2, h)} fill={c.sage} /></Svg></View>)}</Reanimated.View>
      <Reanimated.View style={[s.layer, near]}>{[0, 1].map((i) => <View key={i} style={{ position: 'absolute', left: i * width, top: 0 }}><Svg width={width + 1} height={h}>{[0.02, 0.1, 0.16, 0.84, 0.92].map((x, n) => <Path key={x} d={pinePath(width * x, h - height * 0.22, height * (0.13 + (n % 3) * 0.05))} fill={n % 2 ? c.fern : c.moss} />)}<Path d={seamless(width, h - height * 0.25, 7, h)} fill={c.moss} /></Svg></View>)}</Reanimated.View>
      <View style={[s.pair, { right: dim * 0.34, bottom: CREST - dim * 0.02 }]}><TrailFigure key={key} clip={clip} size={dim * 0.94} /></View>
      <View style={[s.pair, { right: -dim * (walking ? 0.1 : 0.22), bottom: CREST - dim * 0.04 }, !walking && s.facing]}>
        <Svg width={dim} height={dim} viewBox="0 0 240 240" style={StyleSheet.absoluteFill}><Ellipse cx={104} cy={226} rx={70} ry={6} fill={c.shade} /></Svg>
        <RigFigure key={key} clip={clip} state="demo" size={dim} draw={draw} reduceMotion={reduceMotion} />
      </View>
      <View style={s.near}><Svg width={width} height={CREST}><Path d={`M0 16 C${width * 0.16} 2 ${width * 0.34} 4 ${width * 0.5} 13 C${width * 0.68} 23 ${width * 0.86} 12 ${width} 5 L${width} ${CREST} L0 ${CREST} Z`} fill={c.day} /></Svg></View>
    </View>
  );
}
/** Hills whose left and right edges meet, so the land can keep passing. */
function seamless(w: number, y: number, amp: number, floor: number): string {
  return `M0 ${y} C${w * 0.1} ${y - amp} ${w * 0.18} ${y - amp} ${w * 0.28} ${y - amp * 0.2} C${w * 0.4} ${y + amp * 0.7} ${w * 0.5} ${y - amp * 1.4} ${w * 0.64} ${y - amp * 0.9} C${w * 0.78} ${y - amp * 0.3} ${w * 0.9} ${y + amp} ${w + 1} ${y} L${w + 1} ${floor} L0 ${floor} Z`;
}

const CREST = 24;
const s = StyleSheet.create({ layer: { position: 'absolute', left: 0, top: 0 }, pair: { position: 'absolute' }, facing: { transform: [{ scaleX: -1 }] }, near: { position: 'absolute', left: 0, bottom: 0 } });
