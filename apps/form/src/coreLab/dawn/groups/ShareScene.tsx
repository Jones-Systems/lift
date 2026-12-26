// Where a shared workout arrives: the group's own land, with the people who are in it along the nearest hill. The light opens
// once from behind the card and everything comes to rest.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { horizon, scenery } from './horizon.tokens';
import { Hills } from './HorizonHills';
import type { Identity, Landscape } from './model';
import { sceneArt as art } from './workout.tokens';

/** How far below its highest point the nearest hill lies, across its width. The faces stand along it. */
const crestAt = (x: number) => {
  const at = Math.max(0, Math.min(0.999, x)) * (art.crest.length - 1);
  const i = Math.floor(at);
  return art.crest[i] + (art.crest[i + 1] - art.crest[i]) * (at - i);
};

/** Long rays from one point, where the card's own sun stands, so there is only ever one sun. */
function ShareLight({ color, top }: { color: string; top: number }) {
  const reduced = useReduceMotion();
  const open = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    open.value = reduced ? 1 : withDelay(120, withSpring(1, art.opening));
    return () => cancelAnimation(open);
  }, [open, reduced]);
  const opening = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + 0.6 * open.value }] }));
  const { reach, rays } = art.light;
  const turn = 360 / rays;
  const half = reach * Math.tan(turn * 0.23 * Math.PI / 180);
  return (
    <Animated.View pointerEvents="none" style={[styles.light, { top: top - reach, marginLeft: -reach}, opening]}>
      <Svg width={reach * 2} height={reach * 2} viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`}>
        <Defs><RadialGradient id="share-light" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={reach}>
          <Stop offset={art.light.from} stopColor={color} /><Stop offset={art.light.to} stopColor={color} stopOpacity={0} />
        </RadialGradient></Defs>
        {Array.from({ length: rays }, (_, i) => <Path key={i} fill="url(#share-light)" transform={`rotate(${i * turn})`} d={`M0 0L${-half} ${-reach}H${half}Z`} />)}
      </Svg>
    </Animated.View>
  );
}

function Crowd({ faces, size, spread, hill }: { faces: readonly Identity[]; size: number; spread: number; hill: number }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withDelay(260, withSpring(1, art.arrival));
    return () => cancelAnimation(up);
  }, [reduced, up]);
  // They come up together, once.
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * size }] }));
  const start = 0.5 - spread * faces.length / 2;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, rise]}>
      {faces.map((who, i) => {
        const x = start + spread * (i + 0.5);
        return (
          <View key={who} style={[styles.place, { left: `${x * 100}%`, marginLeft: -size / 2 - art.ring, bottom: hill * (1 - crestAt(x) / art.hill.tall) - size * 0.22 }]}>
            <View style={styles.ring}><Face who={who} size={size} /></View>
          </View>
        );
      })}
    </Animated.View>
  );
}

/** Fills whatever room it is given. The land ends in a curve of the page's own paper. */
export function ShareScene({ theme, land, faces, size, inset, sun, children }: {
  theme: Theme; land: Landscape; faces: readonly Identity[]; size: 'tall' | 'short' | 'tight'; inset: number;
  /** How far down the card its own sun stands. All the light comes from there. */
  sun: number; children: ReactNode;
}) {
  const [at, place] = useState<number>();
  const colors = scenery(theme.id, land);
  const { hill, hills, face, spread, air } = art[size];
  return (
    <View style={[styles.scene, { marginHorizontal: -inset, paddingHorizontal: inset, paddingBottom: hill + hills * 0.35 + (faces.length ? face * 0.4 : 0) }]}>
      <View pointerEvents="none" style={[styles.sky, { backgroundColor: colors.sky }]} />
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        {at !== undefined && <ShareLight color={colors.ray} top={at + sun} />}
        <Svg width="100%" height={art.fade} style={styles.fade}>
          <Defs><LinearGradient id="share-dawn" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.06" stopColor={theme.paper} /><Stop offset="1" stopColor={theme.paper} stopOpacity={0} />
          </LinearGradient></Defs>
          <Rect width="100%" height="100%" fill="url(#share-dawn)" />
        </Svg>
        <View style={[styles.far, { bottom: hill * art.hill.overlap - hills * horizon.under, height: hills * horizon.drawn }]}>
          <Hills colors={colors} art={land} paper={colors.ink} />
        </View>
        <Crowd faces={faces} size={face} spread={spread} hill={hill} />
        <Svg width="100%" height={hill} viewBox={`0 0 390 ${art.hill.tall}`} preserveAspectRatio="none" style={styles.near}>
          <Path fill={colors.ink} d="M0 24C58 6 128 -2 193 5S306 28 345 20S380 14 390 11V76C322 72 256 87 188 89S60 86 0 78Z" />
          <Path fill={theme.paper} d="M0 77.5C60 85.5 118 89 188 88.5S322 71.5 390 75.5V93H0Z" />
        </Svg>
      </View>
      <View style={[styles.air, { paddingVertical: air }]}><View onLayout={event => place(event.nativeEvent.layout.y)}>{children}</View></View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flexGrow: 1, overflow: 'hidden' },
  // Starts a hair lower than the scene, so its own edge never shows above the light.
  sky: { position: 'absolute', left: 0, right: 0, top: art.hair, bottom: 0 },
  air: { flexGrow: 1, justifyContent: 'center' },
  light: { position: 'absolute', left: art.middle },
  fade: { position: 'absolute', left: 0, right: 0, top: 0 },
  far: { position: 'absolute', left: 0, right: 0 },
  near: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  place: { position: 'absolute' },
  ring: { borderWidth: art.ring, borderColor: art.rim, borderRadius: art.round },
});
