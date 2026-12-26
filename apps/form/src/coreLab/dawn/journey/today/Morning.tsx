import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { figureCycleMs, PaperFigure } from '../../../../features/shared/illustration';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useAppActive } from '../../../../features/training/useAppActive';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Move, Session } from '../../../contract';
import { Athlete } from '../../Athlete';
import {
  Curtain, Equipment, Mat, PlantLeaves, PlantPot, PlantShadow, StudioFloor, WindowHills, WindowSky, WindowSun,
} from '../../Studio';
import { Sunrise } from '../../Sunrise';
import { hop, Tap } from '../motion';
import { light } from '../ui';

const room = { w: 400, h: 312 };
const frame = { width: '100%', height: '100%', viewBox: `0 0 ${room.w} ${room.h}`, style: StyleSheet.absoluteFill } as const;
/** The glass, in room units. The sun only ever shows through it. */
const glass = { x: 72, y: 27, w: 210, h: 195 };
/** How far down the floor hides whatever stands behind it. */
const floor = 268;
const slowRise = { stiffness: 34, damping: 8.5, mass: 1 };
const breeze = { stiffness: 46, damping: 4.6, mass: 1 };

// First light plays once each time the app opens. Coming back to Today finds the sun already up.
let lit = false;

/** The original room, in layers: the sun lifts behind the hills, its light crosses the floor and the plant settles. */
export function Morning({ move, width, height }: { move: Move; width: number; height: number }) {
  const still = useReduceMotion();
  const unit = Math.min(width / room.w, height / room.h);
  const waking = useRef(!lit && !still).current;
  const sun = useSharedValue(waking ? 0 : 1);
  const bounce = useSharedValue(0);
  const beam = useSharedValue(waking ? 0 : 1);
  const leaf = useSharedValue(waking ? 1 : 0);
  const bird = useSharedValue(0);
  const reps = useSharedValue(0);
  const seen = useRef(0);
  const cycle = figureCycleMs(move.movement);

  useEffect(() => {
    lit = true;
    if (still) { sun.value = beam.value = 1; leaf.value = bounce.value = bird.value = 0; return; }
    if (waking) {
      sun.value = withSpring(1, slowRise);
      beam.value = withDelay(260, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
      leaf.value = withDelay(420, withSpring(0, breeze));
    }
    return () => [sun, beam, leaf, bounce, bird].forEach(cancelAnimation);
  }, [still, waking, sun, beam, leaf, bounce, bird]);
  useEffect(() => {
    seen.current = 0;
    reps.value = 0;
    if (still) return;
    seen.current = 1;
    reps.value = withDelay(waking ? 700 : 200, withTiming(1, { duration: cycle, easing: Easing.linear }));
    return () => cancelAnimation(reps);
  }, [cycle, still, waking, reps]);

  const play = () => {
    haptic('light');
    if (still) return;
    bounce.value = withSequence(withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) }), withSpring(0, hop));
    leaf.value = withSequence(withTiming(-0.7, { duration: 130 }), withSpring(0, breeze));
    bird.value = 0;
    bird.value = withTiming(1, { duration: 2100, easing: Easing.inOut(Easing.sin) });
    seen.current += 1;
    reps.value = withTiming(seen.current, { duration: cycle, easing: Easing.linear });
  };

  const sunMotion = useAnimatedStyle(() => ({
    transform: [{ translateY: ((1 - sun.value) * 92 - bounce.value * 12) * unit }, { scale: 1 + bounce.value * 0.05 }],
  }));
  // A shaft of light swings across the room and thins out. What stays is the window's own light on the mat.
  const beamMotion = useAnimatedStyle(() => ({
    opacity: Math.sin(beam.value * Math.PI) * 0.9, transform: [{ rotate: `${(0.5 - beam.value) * 62}deg` }],
  }));
  const paneMotion = useAnimatedStyle(() => ({ transform: [{ translateX: (beam.value - 1) * 150 * unit }, { scaleX: 0.4 + beam.value * 0.6 }] }));
  const leafMotion = useAnimatedStyle(() => ({ transform: [{ rotate: `${leaf.value * -9}deg` }] }));
  const curtainMotion = useAnimatedStyle(() => ({ transform: [{ rotate: `${leaf.value * -2.4}deg` }] }));
  const birdMotion = useAnimatedStyle(() => ({
    transform: [
      { translateX: (bird.value * 250 - 34) * unit },
      { translateY: (70 - Math.sin(bird.value * Math.PI) * 46) * unit },
      { scaleY: 0.55 + 0.45 * Math.cos(bird.value * 44) },
    ],
  }));

  return (
    <Tap accessibilityLabel={`Show one ${move.name.toLowerCase()}`} onPress={play} depth={0.985} testID="dawn-scene"
      style={[s.scene, { width, height }]}>
      <Room unit={unit}>
        <Svg {...frame}><WindowSky /></Svg>
        <View style={[s.glass, { left: glass.x * unit, top: glass.y * unit, width: glass.w * unit, height: glass.h * unit }]}>
          <Animated.View style={[StyleSheet.absoluteFill, sunMotion]}>
            <Svg width="100%" height="100%" viewBox={`${glass.x} ${glass.y} ${glass.w} ${glass.h}`}><WindowSun /></Svg>
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', width: 26 * unit, height: 13 * unit }, birdMotion]}>
            <Svg width="100%" height="100%" viewBox="0 0 26 13"><Path d="M0 4Q7 -3 13 6Q19 -3 26 4Q18 4 13 13Q8 4 0 4Z" fill={light.night} /></Svg>
          </Animated.View>
        </View>
        <Svg {...frame}><WindowHills /></Svg>
        <Animated.View style={[StyleSheet.absoluteFill, s.curtain, curtainMotion]}><Svg {...frame}><Curtain /></Svg></Animated.View>
        <Svg {...frame}><StudioFloor /><PlantShadow /></Svg>
        <Animated.View style={[StyleSheet.absoluteFill, s.leaves, leafMotion]}><Svg {...frame}><PlantLeaves /></Svg></Animated.View>
        <Svg {...frame}><PlantPot /><Equipment /><Mat /></Svg>
        <Animated.View style={[StyleSheet.absoluteFill, s.panes, paneMotion]}>
          <Svg {...frame}>
            <Path d="M168 257L202 254L226 265L190 268ZM210 253L243 250L271 261L235 264ZM196 271L232 267L262 281L222 285ZM241 266L277 263L309 276L271 280Z"
              fill={light.rim} opacity={0.8} />
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, s.beam, beamMotion]}>
          <Svg {...frame}>
            <Defs>
              <LinearGradient id="dawn-first-light" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={light.glow} stopOpacity={0.15} />
                <Stop offset="0.45" stopColor={light.sun} stopOpacity={0.6} />
                <Stop offset="1" stopColor={light.glow} stopOpacity={0.35} />
              </LinearGradient>
            </Defs>
            <Path d="M150 60L214 56L268 292L112 300Z" fill="url(#dawn-first-light)" />
          </Svg>
        </Animated.View>
        <Figure move={move} unit={unit} reps={reps} />
      </Room>
    </Tap>
  );
}

/** The same mat during and after a workout. One ray opens for every set already in. */
export function LitMorning({ session, move, width, height }: { session: Session; move?: Move; width: number; height: number }) {
  const still = useReduceMotion();
  const unit = Math.min(width / room.w, height / room.h);
  const reps = useSharedValue(0);
  useEffect(() => {
    if (!still && move) reps.value = withDelay(500, withTiming(1, { duration: figureCycleMs(move.movement), easing: Easing.linear }));
    return () => cancelAnimation(reps);
  }, [move, still, reps]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.scene, { width, height }]}>
      <Room unit={unit}>
        {/* The halo ends behind the floor, never in a straight edge below it. */}
        <View style={[s.sunrise, { height: floor * unit }]}>
          <View style={{ height: room.h * unit }}>
            <Sunrise count={session.entries.length} total={session.plan.total} entries={session.entries} width={unit * room.w} animate={!still} />
          </View>
        </View>
        <Svg {...frame}><StudioFloor /><Equipment /><Mat /></Svg>
        {move ? <Figure move={move} unit={unit} reps={reps} /> : <Athlete finish width={unit * room.w} reduced={still} />}
      </Room>
    </View>
  );
}

function Room({ unit, children }: { unit: number; children: ReactNode }) {
  return <View pointerEvents="none" style={{ width: unit * room.w, height: unit * room.h }}>{children}</View>;
}

function Figure({ move, unit, reps }: { move: Move; unit: number; reps: { value: number } }) {
  const active = useAppActive();
  const progress = useDerivedValue(() => reps.value % 1);
  // The rig stands at 226 of 240, which this offset places on the mat.
  const place = useMemo(() => ({ position: 'absolute' as const, left: 60 * unit, top: 6 * unit }), [unit]);
  return (
    <PlannedGrip move={move}>
      <PaperFigure movement={move.movement} size={280 * unit} decorative state="demo" progress={progress} paused={!active} style={place} />
    </PlannedGrip>
  );
}

const s = StyleSheet.create({
  scene: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  sunrise: { overflow: 'hidden' },
  glass: { position: 'absolute', overflow: 'hidden' },
  // Pivots, as shares of the room: the curtain hangs from its rail, the leaves turn at the pot, the light enters at the window.
  curtain: { transformOrigin: '75% 14%' },
  leaves: { transformOrigin: '10.5% 68%' },
  beam: { transformOrigin: '45% 14%' },
  panes: { transformOrigin: '58% 86%' },
});
