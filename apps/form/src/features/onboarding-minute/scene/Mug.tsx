// An enamel mug with a tea bag in it. Filling it lifts the tea up to the rim, swings the paper tag and starts a curl
// of steam.
import { useEffect } from 'react';
import { View } from 'react-native';
import {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { G, Path } from 'react-native-svg';
import { color } from '../tokens';
import { decorative, Piece, SteamArt, type Frame } from './Piece';
import { china, metal, MUG_BOX } from './tokens';

export const MUG_RATIO = MUG_BOX.height / MUG_BOX.width;
const BOX: Frame = [0, 70, 150, 120];
const TEA: Frame = [16, 78, 96, 26];
/** Centred on the rim where the string goes over, so the tag swings from there. */
const TAG: Frame = [-14, 28, 124, 124];
const CURL: Frame = [26, 0, 60, 100];
const WISP: Frame = [66, 18, 40, 70];
const NEVER = { reduceMotion: ReduceMotion.Never } as const;

export function Mug({ size, full, still }: { size: number; full: boolean; still: boolean }) {
  const scale = size / MUG_BOX.width;
  const tea = useSharedValue(full ? 1 : 0);
  const steam = useSharedValue(full ? 1 : 0);
  const air = useSharedValue(0);
  const swing = useSharedValue(0);
  useEffect(() => {
    const to = full ? 1 : 0;
    if (still) { tea.value = to; steam.value = to; return undefined; }
    if (tea.value === to) return undefined;
    tea.value = withTiming(to, { duration: full ? 720 : 260, easing: Easing.out(Easing.quad), ...NEVER });
    steam.value = withDelay(full ? 420 : 0, withTiming(to, { duration: full ? 900 : 200, ...NEVER }));
    swing.value = withSequence(withTiming(1, { duration: 160, ...NEVER }), withSpring(0, { stiffness: 60, damping: 3.4, mass: 1, ...NEVER }));
    return undefined;
  }, [full, still, tea, steam, swing]);
  useEffect(() => {
    if (still || !full) { cancelAnimation(air); air.value = 0; return undefined; }
    air.value = withRepeat(withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin), ...NEVER }), -1, true);
    return () => cancelAnimation(air);
  }, [still, full, air]);

  const level = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - tea.value) * 22 * scale }, { scaleX: 0.86 + 0.14 * tea.value }] }));
  const tag = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * 9}deg` }] }));
  const curl = useAnimatedStyle(() => ({
    opacity: steam.value * (0.72 + 0.28 * air.value),
    transform: [{ translateY: ((1 - steam.value) * 26 - air.value * 7) * scale }, { translateX: air.value * 3 * scale }, { scaleY: 0.7 + 0.3 * steam.value + 0.05 * air.value }, { rotate: `${(air.value - 0.5) * 5}deg` }],
  }));
  const wisp = useAnimatedStyle(() => ({
    opacity: steam.value * (1 - 0.45 * air.value),
    transform: [{ translateY: ((1 - steam.value) * 18 - (1 - air.value) * 6) * scale }, { rotate: `${(0.5 - air.value) * 7}deg` }],
  }));
  return (
    <View {...decorative} style={{ width: size, height: size * MUG_RATIO }}>
      <Piece frame={BOX} scale={scale}><MugBack /></Piece>
      <Piece frame={TEA} scale={scale} style={level}>
        <Path d="M22 92C22 86.5 41 83.5 64 83.5C87 83.5 106 86.5 106 92C106 98 87 101.5 64 101.5C41 101.5 22 98 22 92Z" fill={color.tea} />
        <Path d="M30 90.5C38 86.5 52 85.4 66 85.6C58 87.5 44 88.5 36 92C32 93.5 28 92.5 30 90.5Z" fill={china.teaLit} />
      </Piece>
      <Piece frame={BOX} scale={scale}><MugFront /></Piece>
      <Piece frame={TAG} scale={scale} style={tag}><TeaTag /></Piece>
      <Piece frame={CURL} scale={scale} style={curl}><SteamArt shape="curl" x={26} y={-6} scale={0.92} /></Piece>
      <Piece frame={WISP} scale={scale} style={wisp}><SteamArt shape="curlSmall" x={70} y={22} /></Piece>
    </View>
  );
}

function MugBack() {
  return (
    <G>
      <Path d="M20 187C40 183.5 100 183.5 128 187C131 190 129 190 126 190H22C19 190 17 189 20 187Z" fill={metal.contact} opacity={0.26} />
      {/* Handle: a fat loop, lit along the top. */}
      <Path d="M106 104C128 98 142 108 140 126C138 146 122 158 102 160" fill="none" stroke={color.blue} strokeWidth={11} strokeLinecap="round" />
      <Path d="M133 141C127 151 116 157 102 160" fill="none" stroke={color.blueDeep} strokeWidth={11} strokeLinecap="round" />
      <Path d="M112 100.5C124 98.5 134 103 136.5 112" fill="none" stroke={china.lit} strokeWidth={3} strokeLinecap="round" />
      {/* Inside of the mug, seen just over the rim. */}
      <Path d="M15 87C15 79.5 37 75 64 75C91 75 113 79.5 113 87C113 95 91 100 64 100C37 100 15 95 15 87Z" fill={china.rim} />
      <Path d="M21 87.5C21 82 40 78.8 64 78.8C88 78.8 107 82 107 87.5C107 94 88 97 64 97C40 97 21 94 21 87.5Z" fill={china.inside} />
      <Path d="M21 87.5C21 82 40 78.8 64 78.8C74 78.8 83 79.4 90 80.4C70 80.4 44 84 33 93.5C25.5 92 21 90 21 87.5Z" fill={china.insideShade} />
    </G>
  );
}

function MugFront() {
  return (
    <G>
      <Path d="M15 88.5C18 95.5 38 100.5 64 100.5C90 100.5 110 95.5 113 88.5C113.5 118 111.5 150 106.5 172C105 180 98 185 88 186.3C73 188 55 188 40 186.3C30 185 23 180 21.5 172C16.5 150 14.5 118 15 88.5Z" fill={color.blue} />
      <Path d="M86 98.6C100 96.5 111 93 113 88.5C113.5 118 111.5 150 106.5 172C105 180 98 185 88 186.3C76 187.6 62 187.9 50 187.2C74 184 86 172 89 148C91 130 90 112 86 98.6Z" fill={color.blueDeep} opacity={0.7} />
      <Path d="M22.5 108C24 106 28.5 107 29 110C31 126 32 142 34.5 156C35 160 30.5 161 29 157C25.5 143 22.5 124 22.5 108Z" fill={china.lit} />
      <Path d="M15 87C15.5 95 37 100 64 100C91 100 112.5 95 113 87C115.5 90 115 94 112 97C104 102 86 105.5 64 105.5C42 105.5 24 102 16 97C13 94 12.5 90 15 87Z" fill={china.rim} />
      <Path d="M84 98.5C101 96.5 112.6 92.5 113 87C115.5 90 115 94 112 97C105 101.3 91 104.5 74 105.3C80 103.8 83.5 101.5 84 98.5Z" fill={china.rimShade} />
      <Path d="M76 122a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0ZM60 168a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0ZM96 138a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0ZM84 160a2 2 0 1 0 4 0a2 2 0 1 0 -4 0ZM40 174a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0ZM68 142a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0ZM98 114a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0Z" fill={china.rim} opacity={0.8} />
    </G>
  );
}

function TeaTag() {
  return (
    <G>
      <Path d="M56 90C48 91 44.5 93 45 99C45.5 106 47 112 46 119" fill="none" stroke={china.string} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M35.5 124L46 116.5L57 123.5C57.5 124 58 125 58 126L58.5 145C58.5 146.5 57.5 147.5 56 147.6L37.5 148C36 148 35 147 35 145.5L34.5 126C34.5 125 35 124.3 35.5 124Z" fill={china.rim} />
      <Path d="M46 116.5L57 123.5C57.5 124 58 125 58 126L58.5 145C58.5 146.5 57.5 147.5 56 147.6L51 147.7C53 139 52 126 46 116.5Z" fill={china.rimShade} />
      <Path d="M41 141C39.5 134 44 128.5 51.5 128.5C53 135.5 48.5 141 41 141Z" fill={color.leaf} />
      <Path d="M40 143C42.5 138.5 45.5 135 48.5 132" fill="none" stroke={china.rim} strokeWidth={1.3} strokeLinecap="round" />
      <Path d="M44.6 121.4a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0Z" fill={china.string} />
    </G>
  );
}
