// A group as a landscape. The sun comes up once from behind the hills, and whoever is here arrives with it, along the crest.
import { useEffect, useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { door } from './directory.tokens';
import type { Identity, Landscape } from './model';
import { useSeen } from './motion';

/** One slow rise for everything in the picture, settling without a bounce. */
const dawnRise = { stiffness: 34, damping: 10.8, mass: 1 } as const;
/** How far a portrait travels with the sun. It is whole and in sight from the first frame. */
const arrive = 8;
const stars = [[58, 58], [104, 74], [132, 34], [196, 22], [292, 26], [306, 66]] as const;
const pines = { forest: [22, 54, 122, 150, 232, 268, 304, 340], few: [286, 312] };
/** How far the crest sits below its highest point, sampled along its width, so portraits rest on it. */
const crestLine = [24, 15, 8, 4, 2, 5, 11, 18, 22, 20, 12];
const crestAt = (x: number) => {
  const at = Math.max(0, Math.min(0.999, x)) * (crestLine.length - 1);
  const i = Math.floor(at);
  return crestLine[i] + (crestLine[i + 1] - crestLine[i]) * (at - i);
};

export function skyOf(theme: Theme, art: Landscape) {
  const night = art === 'moon';
  const set = door.skies[theme.id];
  return { night, sky: night ? door.night.sky : art === 'tide' ? door.tide.sky : set.sky, ink: night ? door.night.ink : set.ink };
}

/** Long beams that thin out into the sky. They open with the sun and are cut only by the arch itself. */
function Rays({ size, up }: { size: number; up: SharedValue<number> }) {
  const id = `light${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const opening = useAnimatedStyle(() => ({ transform: [{ scale: 0.55 + 0.45 * up.value }] }));
  return (
    <Animated.View style={[styles.rays, { left: -size / 2, top: -size / 2 }, opening]}>
      <Svg width={size * 2} height={size * 2} viewBox="0 0 400 400">
        <Defs>
          <RadialGradient id={id} cx={200} cy={200} r={196} gradientUnits="userSpaceOnUse">
            <Stop offset="0.14" stopColor={door.art.ray} stopOpacity={1} />
            <Stop offset="1" stopColor={door.art.ray} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}-halo`} cx={200} cy={200} r={72} gradientUnits="userSpaceOnUse">
            <Stop offset="0.38" stopColor={door.art.ray} stopOpacity={0.9} />
            <Stop offset="1" stopColor={door.art.ray} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={200} cy={200} r={72} fill={`url(#${id}-halo)`} />
        {Array.from({ length: 16 }, (_, i) => (
          <Path key={i} d="M197.5 164L183 4H217L202.5 164Z" transform={`rotate(${i * 22.5} 200 200)`} fill={`url(#${id})`} />
        ))}
      </Svg>
    </Animated.View>
  );
}

function Sun({ theme, art, size, up }: { theme: Theme; art: Landscape; size: number; up: SharedValue<number> }) {
  const color = art === 'tide' ? door.tide.sun : door.skies[theme.id].sun;
  return (
    <>
      {(art === 'sunrise' || art === 'forest') && <Rays size={size} up={up} />}
      <Svg style={StyleSheet.absoluteFill} width={size} height={size} viewBox="0 0 200 200">
        {art === 'moon' ? <Path d="M96 68a32 32 0 1 0 34 45q-42 4-34-45" fill={door.night.moon} />
          : <Circle cx={100} cy={100} r={art === 'summit' ? 21 : 28} fill={color} />}
      </Svg>
    </>
  );
}

function Backdrop({ art }: { art: Landscape }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 360 170" preserveAspectRatio="xMidYMax slice">
      {art === 'moon' ? stars.map(([x, y]) => (
        <Path key={x} transform={`translate(${x} ${y}) scale(${x % 4 ? 0.45 : 0.7})`} fill={door.night.star} d="M0 0Q1 7 6 8Q1 9 0 16Q-1 9-6 8Q-1 7 0 0" />
      )) : (
        <Path fill={door.art.cloud}
          d="M14 70Q30 63 47 64Q62 54 80 61Q98 60 118 70ZM246 50Q262 43 278 44Q294 34 311 42Q328 41 344 50Z" />
      )}
    </Svg>
  );
}

function Hills({ theme, art, road }: { theme: Theme; art: Landscape; road: boolean }) {
  const set = door.skies[theme.id];
  const night = art === 'moon';
  const { far, near, ink } = night ? door.night : set;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 360 170" preserveAspectRatio="xMidYMax slice">
      {art === 'tide' ? (
        <G>
          <Rect y={92} width={360} height={80} fill={door.tide.water} />
          <Path d="M196 96H262L214 101H252L222 107H242" fill={door.tide.shine} />
          <Path d="M0 98C66 140 104 141 152 120S214 66 255 98C226 87 214 122 242 127S308 101 360 107V170H0Z" fill={door.tide.deep} />
          <Path d="M76 137Q132 134 164 114T215 87Q193 103 192 118Q158 141 76 137" fill={door.tide.foam} />
          <Path d="M0 130Q56 152 150 135T284 126T360 113V170H0Z" fill={ink} />
          <Path d="M22 112L78 119M292 130Q318 132 340 122" stroke={door.tide.light} strokeWidth={3} strokeLinecap="round" fill="none" />
        </G>
      ) : (
        <G>
          {art === 'summit' ? (
            <G>
              <Path d="M0 112L74 62L122 96L172 36L226 92L270 66L360 118V170H0Z" fill={near} />
              <Path d="M172 36L210 124L268 120Z" fill={ink} />
              <Path d="M139 75L172 36L207 73L184 63L175 77L162 65L152 80Z" fill={door.art.snow} />
            </G>
          ) : <Path d="M0 112Q38 70 98 88Q168 114 206 98T292 84L360 98V170H0Z" fill={far} />}
          <Path d="M0 96Q62 84 132 113T266 114Q300 100 360 105V170H0Z" fill={near} />
          {(art === 'forest' || night || theme.id === 'grove') && (art === 'forest' ? pines.forest : pines.few).map((x, i) => (
            <Path key={x} transform={`translate(${x} ${138 + i % 3 * 5}) scale(${i % 2 ? 0.8 : 1.08})`} fill={ink}
              d="M0 -62L-15 -32H-9L-20 -14H-13L-22 0H22L12 -14H19L9 -32H15Z" />
          ))}
          <Path d="M0 124Q50 108 112 134T238 130Q296 104 360 124V170H0Z" fill={ink} />
          {(art === 'sunrise' || art === 'summit') && (
            <G>
              {road && <Path d="M203 112Q262 113 206 127Q172 136 222 152H168Q140 137 198 124Q243 115 203 112" fill={door.art.path} />}
              <Path d="M288 128Q322 114 352 122M284 140Q312 130 340 136" stroke={near} strokeWidth={2.4} strokeLinecap="round" fill="none" />
            </G>
          )}
        </G>
      )}
    </Svg>
  );
}

/** `ground` is the color of the nearest hill, so whatever sits below can grow out of it. `light` runs from 0 to 1. */
export function Scene({ theme, art, height, ground, faces = [], face = door.face.big, light = 0.85, start = 0.06, spread = 0.138, aside = false, turned = false, children }: {
  theme: Theme; art: Landscape; height: number; ground: string; faces?: readonly Identity[]; face?: number; light?: number;
  /** Where along the crest the faces begin, and how much of its width each one takes. */
  start?: number; spread?: number;
  /** Moves the sun over, to leave room for a face. */
  aside?: boolean;
  /** The same land from the other side. Portraits always stand on the left, so with them it never turns. */
  turned?: boolean;
  /** Rests in front of the nearest hill, and arrives with the sun. */
  children?: ReactNode;
}) {
  const reduced = useReduceMotion();
  const { ref, seen } = useSeen(!reduced);
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) up.value = 1;
    else if (seen) up.value = withSpring(1, dawnRise);
    return () => cancelAnimation(up);
  }, [seen, reduced, up]);
  const { sky } = skyOf(theme, art);
  const size = height * 1.3;
  const low = height * 0.86;
  const high = height * (art === 'summit' ? 0.24 : art === 'moon' ? 0.34 : 0.6 - 0.24 * light);
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * (low - high) }] }));
  const arriving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * arrive }] }));
  const beside = aside || faces.length > 0 || art === 'summit';
  return (
    <View ref={ref} collapsable={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[styles.scene, { height, backgroundColor: sky }]}>
      <View style={[StyleSheet.absoluteFill, turned && !faces.length && styles.turned]}>
      {art === 'moon' && <Backdrop art={art} />}
      <Animated.View style={[styles.sun, { width: size, height: size, marginLeft: -size / 2, top: high - size / 2 },
        beside && styles.sunAside, rising]}>
        <Sun theme={theme} art={art} size={size} up={up} />
      </Animated.View>
      {art !== 'moon' && <Backdrop art={art} />}
      {/* A row of portraits stands where the road would be. */}
      <Hills theme={theme} art={art} road={faces.length < 3} />
      </View>
      <Svg style={styles.crest} width="100%" height={door.crest} viewBox="0 0 360 34" preserveAspectRatio="none">
        <Path d="M0 24C54 6 118 -2 178 5S282 28 318 20S350 14 360 11V35H0Z" fill={ground} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, arriving]}>
        {faces.map((who, i) => {
          const x = start + spread * i;
          return (
            <View key={who} style={[styles.portrait, { left: `${x * 100}%`, bottom: door.crest - crestAt(x + 0.07) - face * 0.26, borderColor: ground, borderRadius: face }]}>
              <Face who={who} size={face} />
            </View>
          );
        })}
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', overflow: 'hidden' },
  sun: { position: 'absolute', left: door.half },
  sunAside: { left: door.aside },
  turned: { transform: [{ scaleX: -1 }] },
  rays: { position: 'absolute' },
  portrait: { position: 'absolute', borderWidth: door.face.ring },
  crest: { position: 'absolute', left: 0, right: 0, bottom: -door.crestDrop },
});
