// Five seats around the morning's sun. Each hello takes a seat, opens the ray behind it and lifts the sun one step.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { crew } from './crew.tokens';
import { height01, sunrise, useSunrise } from './Horizon';
import { horizon, scenery, together, type Scenery } from './horizon.tokens';
import { goal, nameOf, type CheckIn, type Identity, type Room } from './model';
import { Burst, lift } from './motion';

type Place = { x: number; y: number; angle: number };

/** Seats run from the left hill to the right one, the way the sun travels. */
function seats(count: number, radius: number): Place[] {
  const total = Math.max(goal, count);
  const edge = 15;
  return Array.from({ length: total }, (_, i) => {
    const degrees = 180 - edge - i * (180 - 2 * edge) / (total - 1);
    const at = degrees * Math.PI / 180;
    return { x: Math.cos(at) * radius, y: -Math.sin(at) * radius, angle: 90 - degrees };
  });
}

function Beam({ angle, index, open, length, half, color }: {
  angle: number; index: number; open: boolean; length: number; half: number; color: string;
}) {
  const reduced = useReduceMotion();
  const reach = useSharedValue(open && reduced ? 1 : 0);
  useEffect(() => {
    const to = open ? 1 : 0;
    reach.value = reduced ? to : withDelay(open ? 90 * index : 0, withSpring(to, sunrise));
    return () => cancelAnimation(reach);
  }, [open, reduced, index, reach]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle}deg` }, { scale: Math.max(0.001, reach.value) }] }));
  return (
    <Animated.View style={[styles.beam, { left: -length, top: -length, width: length * 2, height: length * 2 }, style]}>
      <Svg width={length * 2} height={length * 2}>
        <Path d={`M${length} ${length}L${length - half} 0H${length + half}Z`} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** On opening, a face rides out along its ray. Someone who drops in later comes up from under the hill. */
function Seat({ place, index, size, who, mine, late }: {
  place: Place; index: number; size: number; who: Identity; mine: boolean; late: boolean;
}) {
  const reduced = useReduceMotion();
  const still = useRef(reduced).current;
  const x = useSharedValue(still ? place.x : late ? 0 : place.x * 0.5);
  const y = useSharedValue(still ? place.y : late ? size : place.y * 0.5);
  const scale = useSharedValue(still ? 1 : 0.5);
  const [beat, setBeat] = useState(0);
  const wait = useRef(late ? 0 : 60 + index * 90);
  useEffect(() => {
    const delay = wait.current;
    wait.current = 0;
    const to = (value: number) => reduced ? value : withDelay(delay, withSpring(value, late ? sunrise : lift));
    x.value = to(place.x);
    y.value = to(place.y);
    scale.value = to(1);
    return () => { cancelAnimation(x); cancelAnimation(y); cancelAnimation(scale); };
  }, [place.x, place.y, reduced, late, x, y, scale]);
  useEffect(() => {
    if (!late) return;
    const timer = setTimeout(() => setBeat(1), 420);
    return () => clearTimeout(timer);
  }, [late]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));
  const rim = mine ? crew.color.own : v3.color.edge;
  return (
    <Animated.View style={[styles.seat, { left: -size / 2, top: -size / 2, width: size, height: size }, style]}>
      <Burst beat={beat} reach={size * 0.82} spokes={11} />
      <View style={[styles.rim, { borderColor: rim }]}><Face who={who} size={size - 6} /></View>
    </Animated.View>
  );
}

/** A second ring of light that only opens once the sun is all the way up. */
function Halo({ open, r }: { open: boolean; r: number }) {
  const reduced = useReduceMotion();
  const light = useSharedValue(open && reduced ? 1 : 0);
  useEffect(() => {
    const to = open ? 1 : 0;
    light.value = reduced ? to : withDelay(open ? 360 : 0, withSpring(to, lift));
    return () => cancelAnimation(light);
  }, [open, reduced, light]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.001, light.value) }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: -r, top: -r }, style]}>
      <Svg width={r * 2} height={r * 2}><Circle cx={r} cy={r} r={r} fill={crew.color.path} /></Svg>
    </Animated.View>
  );
}

function Mound({ colors, paper, height }: { colors: Scenery; paper: string; height: number }) {
  return (
    <View style={[styles.mound, { height }]}>
      <Svg width="100%" height="100%" viewBox="0 0 390 46" preserveAspectRatio="none">
        <Path d="M0 13C40 1 92 4 140 12H250C300 2 350 1 390 12V46H0Z" fill={colors.far} />
        <Path d="M0 24C70 10 134 2 195 2S322 8 390 22V46H0Z" fill={colors.near} />
        <Path d="M193 2.500Q211 9 188 16Q160 26 200 46H138Q134 28 172 16Q194 9 193 2.500" fill={colors.trail} />
        <Path d="M0 31C56 20 104 26 150 36C190 40 240 36 270 28S350 20 390 27V46H0Z" fill={colors.ink} />
        <Path d="M0 40C70 28 140 45 214 42S336 32 390 40V47H0Z" fill={paper} />
      </Svg>
    </View>
  );
}

export function TogetherArc({ theme, room, arrivals, preparing = false }: {
  theme: Theme; room: Room; arrivals: CheckIn[];
  /** Someone is choosing how they are: their open seat warms up. */
  preparing?: boolean;
}) {
  const window = useWindowDimensions();
  const short = window.width < 360 || window.height < 640;
  const size = short ? together.arc.short : together.arc.tall;
  const colors = scenery(theme.id, room.group.art);
  const count = arrivals.length;
  const reached = count >= goal;
  const places = seats(count, size.radius);
  const sun = useSunrise(height01(count, goal));
  const r = size.sun;
  const climb = useAnimatedStyle(() => ({ transform: [{ translateY: r * (0.5 - 1.42 * sun.value) }] }));
  const opened = useRef(false);
  useEffect(() => { opened.current = true; }, []);
  const face = count > 6 ? size.face * 5.5 / count : size.face;
  const base = size.radius + size.face / 2 + v3.space.s6;
  const names = arrivals.map(item => item.author === 'me' ? 'you' : nameOf(room, item.author)).join(', ');
  const text = `${count} of ${goal} dropped in${names ? `: ${names}` : ''}`;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Today’s hellos"
      accessibilityValue={{ min: 0, max: goal, now: Math.min(count, goal), text }}
      aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(count, goal)} aria-valuetext={text}
      style={[styles.scene, { height: base + size.hills }]}>
      <View style={[styles.center, { top: base }]} pointerEvents="none">
        <View style={{ position: 'absolute', left: -base, top: -base }}>
          <Svg width={base * 2} height={base * 2}><Circle cx={base} cy={base} r={base} fill={crew.color.warmSoft} /></Svg>
        </View>
        {places.map((place, i) => <Beam key={i} index={i} angle={place.angle} open={i < count} length={size.radius} half={size.face * 0.4} color={crew.color.warm} />)}
        {places.slice(1).map((place, i) => (
          <Beam key={'full' + i} index={reached ? 2 + i * 0.6 : 0} angle={(place.angle + places[i].angle) / 2} open={reached}
            length={base - v3.space.s8} half={v3.space.s4} color={crew.color.sun} />
        ))}
        <Animated.View style={[styles.sun, climb]}>
          <Halo open={reached} r={r + together.halo} />
          <View style={{ position: 'absolute', left: -r, top: -r }}>
            <Svg width={r * 2} height={r * 2}><Circle cx={r} cy={r} r={r} fill={colors.sun} /></Svg>
          </View>
        </Animated.View>
      </View>
      <Mound colors={colors} paper={theme.paper} height={size.hills} />
      <View style={[styles.center, { top: base }]} pointerEvents="none">
        {places.slice(count).map((place, i) => (
          <View key={i} style={[styles.open, {
            left: place.x - face / 2 + 3, top: place.y - face / 2 + 3, width: face - 6, height: face - 6,
            backgroundColor: preparing && i === 0 ? crew.color.warm : theme.paper, borderColor: preparing && i === 0 ? crew.color.sunDeep : together.dash,
          }]} />
        ))}
        {arrivals.map((item, i) => (
          <Seat key={item.author} place={places[i]} index={i} size={face} who={nameOf(room, item.author)}
            mine={item.author === 'me'} late={opened.current} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', overflow: 'hidden' },
  center: { position: 'absolute', left: horizon.middle, width: 0, height: 0 },
  beam: { position: 'absolute' },
  sun: { position: 'absolute', width: 0, height: 0 },
  mound: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  seat: { position: 'absolute' },
  rim: { flex: 1, borderWidth: v3.stroke.heavy, borderRadius: crew.radius.pill, overflow: 'hidden', backgroundColor: v3.color.edge },
  open: { position: 'absolute', borderRadius: crew.radius.pill, borderWidth: v3.stroke.focus, borderStyle: 'dashed' },
});
