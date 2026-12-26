// A plain stoneware cup. Filling it lifts the tea up to the rim and starts two thin wisps of steam.
import { useEffect } from 'react';
import { View } from 'react-native';
import {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming,
} from 'react-native-reanimated';
import { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { color } from '../tokens';
import { decorative, Piece, useArtId, WispArt, type Frame } from './Piece';
import { china, metal, MUG_BOX } from './tokens';

export const MUG_RATIO = MUG_BOX.height / MUG_BOX.width;
const BOX: Frame = [0, 80, 150, 110];
const TEA: Frame = [16, 84, 96, 22];
const WISP: Frame = [22, 4, 60, 90];
const WISP_TWO: Frame = [52, 20, 50, 74];
const CUP = 'M18 92.6C19 98.4 38 102.4 62 102.4C86 102.4 105 98.4 106 92.6C107 120 106 144 102 163C99.6 174 95 181 87 182.6C71 184.6 53 184.6 37 182.6C29 181 24.4 174 22 163C18 144 17 120 18 92.6Z';
const NEVER = { reduceMotion: ReduceMotion.Never } as const;

export function Mug({ size, full, still }: { size: number; full: boolean; still: boolean }) {
  const scale = size / MUG_BOX.width;
  const tea = useSharedValue(full ? 1 : 0);
  const steam = useSharedValue(full ? 1 : 0);
  const air = useSharedValue(0);
  useEffect(() => {
    const to = full ? 1 : 0;
    if (still) { tea.value = to; steam.value = to; return undefined; }
    if (tea.value === to) return undefined;
    tea.value = withTiming(to, { duration: full ? 720 : 260, easing: Easing.out(Easing.quad), ...NEVER });
    steam.value = withDelay(full ? 420 : 0, withTiming(to, { duration: full ? 1400 : 200, easing: Easing.out(Easing.quad), ...NEVER }));
    return undefined;
  }, [full, still, tea, steam]);
  useEffect(() => {
    if (still || !full) { cancelAnimation(air); air.value = 0; return undefined; }
    air.value = withRepeat(withTiming(1, { duration: 4600, easing: Easing.inOut(Easing.sin), ...NEVER }), -1, true);
    return () => cancelAnimation(air);
  }, [still, full, air]);

  const level = useAnimatedStyle(() => ({ opacity: Math.min(1, tea.value * 4), transform: [{ translateY: (1 - tea.value) * 16 * scale }, { scaleX: 0.88 + 0.12 * tea.value }] }));
  // Both stand on the tea: they lengthen from their foot, lean with the air and thin in turn.
  const one = useAnimatedStyle(() => {
    const tall = (0.5 + 0.5 * steam.value) * (1 + 0.06 * air.value);
    return { opacity: steam.value * (1 - 0.35 * air.value), transform: [{ translateY: (WISP[3] / 2) * (1 - tall) * scale }, { rotate: `${(air.value - 0.5) * 4}deg` }, { scaleY: tall }] };
  });
  const two = useAnimatedStyle(() => {
    const tall = (0.5 + 0.5 * steam.value) * (1.08 - 0.1 * air.value);
    return { opacity: steam.value * (0.55 + 0.4 * air.value), transform: [{ translateY: (WISP_TWO[3] / 2) * (1 - tall) * scale }, { rotate: `${(0.5 - air.value) * 5}deg` }, { scaleY: tall }] };
  });
  return (
    <View {...decorative} style={{ width: size, height: size * MUG_RATIO }}>
      <Piece frame={BOX} scale={scale}><MugBack /></Piece>
      <Piece frame={TEA} scale={scale} style={level}>
        <Path d="M23.6 94.2C23.6 90 41 87 62 87C83 87 100.4 90 100.4 94.2C100.4 98.6 83 101.8 62 101.8C41 101.8 23.6 98.6 23.6 94.2Z" fill={china.teaEdge} />
        <Path d="M26 94.6C26 91 42 88.4 62 88.4C82 88.4 98 91 98 94.6C98 98.4 82 101.2 62 101.2C42 101.2 26 98.4 26 94.6Z" fill={color.tea} />
        <Path d="M34 93C41 90.6 52 89.6 64 89.7C57 90.9 47 91.8 39 94.2C35 95.2 31.6 94.2 34 93Z" fill={china.teaLit} opacity={0.8} />
      </Piece>
      <Piece frame={BOX} scale={scale}><MugFront /></Piece>
      <Piece frame={WISP} scale={scale} style={one}><WispArt shape={0} x={52} y={93} scale={0.88} /></Piece>
      <Piece frame={WISP_TWO} scale={scale} style={two}><WispArt shape={1} x={76} y={93} scale={0.7} /></Piece>
    </View>
  );
}

function MugBack() {
  const id = useArtId('back');
  return (
    <G>
      <Defs>
        <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100" fx="0" fy="0">
          <Stop offset="0" stopColor={metal.contact} stopOpacity={0.5} />
          <Stop offset="0.55" stopColor={metal.contact} stopOpacity={0.24} />
          <Stop offset="1" stopColor={metal.contact} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle r={100} fill={`url(#${id})`} transform="translate(68 187.4) scale(0.62 0.026)" />
      {/* Handle: a slim pulled strap, a little heavier where it joins. */}
      <Path d="M100 106C112 100.4 131 103 132 121C133 141 115 154 96 158L95.4 150C110 146 124 137 123.4 122C123 110.4 110 110 101 114Z" fill={color.blue} />
      <Path d="M132 121C133 141 115 154 96 158L95.6 153C112 149 128 138.6 127.6 121.4C127.4 113 122 107.6 115 106.4C124 105 131.4 110 132 121Z" fill={color.blueDeep} />
      <Path d="M106 106C115 103 125.6 106 128 114.6" fill="none" stroke={china.lit} strokeWidth={1.4} strokeLinecap="round" opacity={0.6} />
      {/* Inside, seen just over the rim. */}
      <Path d="M18 92.6C18 87.4 37.6 83.6 62 83.6C86.4 83.6 106 87.4 106 92.6C106 98.2 86.4 102.4 62 102.4C37.6 102.4 18 98.2 18 92.6Z" fill={china.rim} />
      <Path d="M20.8 92.8C20.8 88.6 39 85.2 62 85.2C85 85.2 103.2 88.6 103.2 92.8C103.2 97.6 85 101 62 101C39 101 20.8 97.6 20.8 92.8Z" fill={china.inside} />
      <Path d="M20.8 92.8C20.8 88.6 39 85.2 62 85.2C74 85.2 84.6 86.1 92 87.6C70 87.6 44 90.6 30.4 97.6C24.6 96.4 20.8 94.8 20.8 92.8Z" fill={china.insideShade} opacity={0.8} />
    </G>
  );
}

function MugFront() {
  const id = useArtId('cup');
  return (
    <G>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="18" y1="0" x2="106" y2="0">
          {china.turn.map((tone, index) => <Stop key={index} offset={china.turnAt[index]} stopColor={tone} />)}
        </LinearGradient>
        <LinearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="184">
          <Stop offset="0" stopColor={china.shade} stopOpacity={0} />
          <Stop offset="1" stopColor={china.shade} stopOpacity={0.4} />
        </LinearGradient>
        <LinearGradient id={`${id}h`} gradientUnits="userSpaceOnUse" x1="0" y1="108" x2="0" y2="163">
          <Stop offset="0" stopColor={china.lit} stopOpacity={0.62} />
          <Stop offset="1" stopColor={china.lit} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d="M37.6 180L38.6 186.8C48 189 76 189 85.4 186.8L86.4 180Z" fill={china.clay} />
      <Path d="M70 180H86.4L85.4 186.8C80 188 72 188.4 64 188.5C68 187 70 184 70 180Z" fill={china.clayShade} opacity={0.75} />
      <Path d={CUP} fill={`url(#${id})`} />
      <Path d={CUP} fill={`url(#${id}f)`} />
      <Path d="M28.4 110C27.4 128 28.8 147 32.4 163C32.2 146 31.8 128 32.8 110.6C33 107.4 28.6 107 28.4 110Z" fill={`url(#${id}h)`} />
      <Path d="M18 92.6C19 98.4 38 102.4 62 102.4C86 102.4 105 98.4 106 92.6C106.1 94.4 106.1 95.6 106 96.6C102 101.8 84.6 105.2 62 105.2C39.4 105.2 22 101.8 18 96.6C17.9 95.6 17.9 94.4 18 92.6Z" fill={china.rim} />
    </G>
  );
}
