// The little people of the trail: a hiker with a pack, a wool hat and a walking stick. They walk, stand and wave.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { breeze } from './kit';
import { c } from './tokens';

/** The drawing is 48 wide and 72 tall, boots on the bottom edge. */
const RATIO = 48 / 72;
export type HikerLook = { hat: string; jacket: string; pack: string };
export const LOOKS: Record<string, HikerLook> = {
  you: { hat: c.wool, jacket: c.jacket, pack: c.trousers }, wren: { hat: c.lake, jacket: c.clay, pack: c.pine },
  juniper: { hat: c.sun, jacket: c.lake, pack: c.bark }, sol: { hat: c.pine, jacket: c.day, pack: c.clay },
};

/** `stride` swings the legs while a parent moves the hiker along; `waves` lifts the arm once for every new count. */
export function Hiker({ height, look = LOOKS.you, stride, waves = 0, flip }: { height: number; look?: HikerLook; stride?: SharedValue<number>; waves?: number; flip?: boolean }) {
  const { reduceMotion } = useDemo();
  const width = height * RATIO;
  const arm = useSharedValue(0);
  useEffect(() => {
    if (!waves) return undefined;
    if (reduceMotion) { arm.value = 1; return undefined; }
    const sway = { duration: 260, easing: Easing.inOut(Easing.sin) };
    arm.value = withSequence(withTiming(1, { duration: 420, easing: breeze }), withRepeat(withSequence(withTiming(0.68, sway), withTiming(1, sway)), 3, false), withDelay(500, withTiming(0, { duration: 700, easing: breeze })));
    return () => cancelAnimation(arm);
  }, [waves, arm, reduceMotion]);
  const near = useAnimatedStyle(() => ({ transform: [{ rotate: `${(stride?.value ?? 0) * 24}deg` }] }), [stride]);
  const far = useAnimatedStyle(() => ({ transform: [{ rotate: `${(stride?.value ?? 0) * -24}deg` }] }), [stride]);
  const lift = useAnimatedStyle(() => ({ transform: [{ rotate: `${arm.value * -102}deg` }] }));
  const layer = [StyleSheet.absoluteFill];
  return (
    <View pointerEvents="none" style={[{ width, height }, flip && s.flip]}>
      {stride ? <Reanimated.View style={[layer, s.hip, far]}><Leg width={width} height={height} dark /></Reanimated.View> : null}
      <Svg width={width} height={height} viewBox="0 0 48 72" style={StyleSheet.absoluteFill}>
        {stride ? null : <G><LegPath dark lean={-3.5} /><LegPath lean={3.5} /></G>}
        <Path d="M10 24 Q8 22 11 20 L18 19 L18 42 L12 42 Q8 41 8.6 36 Z" fill={look.pack} />
        <Path d="M16 46 C15 36 15 26 18 20 Q24 16 30 20 C33 27 33 37 32 46 Q24 49 16 46 Z" fill={look.jacket} />
        <Path d="M21.5 18.5 L21.5 13 L28 13 L28 18.5 Q24 21 21.5 18.5 Z" fill={c.skin} />
        <Circle cx={25} cy={10.5} r={6.6} fill={c.skin} />
        <Path d="M17.8 10.4 C17 1.6 32 1 32.4 9.4 L31.8 10.6 Q25 8.4 18.2 12 Z" fill={look.hat} />
        <Circle cx={24.6} cy={2.8} r={2.4} fill={look.jacket === c.day ? c.sun : c.day} />
      </Svg>
      {stride ? <Reanimated.View style={[layer, s.hip, near]}><Leg width={width} height={height} /></Reanimated.View> : null}
      <Reanimated.View style={[layer, s.shoulder, lift]}>
        <Svg width={width} height={height} viewBox="0 0 48 72"><Path d="M24.5 24 L28.5 33 L34.5 37" stroke={look.jacket === c.day ? c.dayDeep : look.jacket} strokeWidth={6.4} strokeLinecap="round" strokeLinejoin="round" fill="none" /><Path d="M24.5 24 L28.5 33 L34.5 37" stroke={c.shade} strokeWidth={6.4} strokeLinecap="round" strokeLinejoin="round" fill="none" /><Circle cx={36.4} cy={38} r={3} fill={c.skin} /></Svg>
      </Reanimated.View>
    </View>
  );
}
function LegPath({ dark, lean = 0 }: { dark?: boolean; lean?: number }) {
  return <G transform={`translate(${lean} 0)`}><Path d="M24 45 L24 64" stroke={dark ? c.trousersFar : c.trousers} strokeWidth={7.6} strokeLinecap="round" /><Path d="M19.8 64 L28 64 Q33.5 66.5 33.8 71.6 L19.8 71.6 Z" fill={dark ? c.night : c.boot} /></G>;
}
const Leg = ({ width, height, dark }: { width: number; height: number; dark?: boolean }) => <Svg width={width} height={height} viewBox="0 0 48 72"><LegPath dark={dark} /></Svg>;

const s = StyleSheet.create({ flip: { transform: [{ scaleX: -1 }] }, hip: { transformOrigin: '50% 62%' }, shoulder: { transformOrigin: '51% 33%' } });
