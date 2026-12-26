// The picture: one continuous garden from sky to soil. It only draws what the state says; see types.ts.
import { memo, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { motion, palettes, type FlowerKind } from '../tokens';
import { Burst, Butterfly, Carried, Fireflies, Rain, Robin } from './air';
import { arrange } from './arrange';
import { LowFlowerArt, MoundArt, SproutArt } from './foliage';
import { noise } from './geom';
import { heads } from './heads';
import { Earth, Hills, Turf } from './land';
import { area, box, clamp, point } from './parts';
import { CottageArt, GlasshouseArt, TreesArt } from './places';
import { Plot, Pop } from './plot';
import { scene, tones } from './scenetokens';
import { Clouds, Sky, Sun } from './sky';
import { BenchArt, CanArt, PuddleArt, StonesArt, VineArt } from './things';
import { plotX, type GardenProps, type Place } from './types';
import { Welcome } from './Welcome';
import { useWind } from './wind';

const never = { reduceMotion: ReduceMotion.Never } as const;
const glide = (still: boolean, to: number, duration: number) => (still ? to : withTiming(to, { duration, easing: Easing.out(Easing.cubic), ...never }));
/** Which plants get a cane first. */
const canePlots = [2, 5, 0, 6, 1, 4, 3];

export function Garden({ width, height, groundY, windowHeight, state, scene: view, breeze, burst, shower = 0, clear, reduceMotion }: GardenProps) {
  const palette = palettes[clear ? 'clear' : 'standard'];
  const ground = useSharedValue(groundY), behind = useSharedValue(groundY), win = useSharedValue(windowHeight), light = useSharedValue(state.light), middle = useSharedValue(view === 'welcome' ? 1 : 0);
  useEffect(() => { ground.value = glide(reduceMotion, groundY, motion.camera); behind.value = glide(reduceMotion, groundY, motion.camera * 1.7); }, [groundY, reduceMotion, ground, behind]);
  useEffect(() => { win.value = glide(reduceMotion, windowHeight, motion.camera); }, [windowHeight, reduceMotion, win]);
  useEffect(() => { light.value = glide(reduceMotion, state.light, motion.light); }, [state.light, reduceMotion, light]);
  useEffect(() => { middle.value = glide(reduceMotion, view === 'welcome' ? 1 : 0, motion.light); }, [view, reduceMotion, middle]);
  const wind = useWind(breeze, shower, reduceMotion);

  const { flowers, vigour, plots, leaves, place, kit, water, visitor, bloom, fullness } = state;
  const head = clamp(windowHeight * scene.headShare, scene.headMin, scene.head), k = clamp(windowHeight / 236, 0.62, 1.12);
  const planted = useMemo(() => { let turn = 0; return plots.map(on => (on && flowers.length ? flowers[turn++ % flowers.length]! : null)); }, [plots, flowers]);
  const any = planted.some(Boolean), plotScene = view === 'plot';
  const canes = useMemo(() => { const count = plots.map(() => 0); const order = canePlots.filter(i => planted[i]); if (order.length) for (let i = 0; i < Math.min(8, state.canes); i += 1) { const at = order[i % order.length]!; if (count[at]! < 2) count[at]! += 1; } return count; }, [plots, planted, state.canes]);
  const reaches = plots.map((_, i) => windowHeight * scene.reach[vigour]! * (0.955 + noise(i * 11 + 3) * 0.045));
  const tints = useMemo(() => (flowers.length ? flowers : (['sunflower', 'dahlia', 'bellflower'] as const)).map(f => palettes.standard.flower[f][0]), [flowers]);
  const low = useMemo(() => [...Array(14)].map((_, i) => ({ x: width * ((i + 0.5) / 14) + noise(i * 3 + 8) * 9, at: ((i * 5) % 14) / 14, sort: i })), [width]);
  const burstPlot = clamp(burst?.plot ?? 0, 0, 6), burstKind: FlowerKind = planted[burstPlot] ?? flowers[0] ?? 'sunflower';
  const spots = useMemo(() => arrange(any ? plots : [false, false, false, true, false, false, false]), [plots, any]), at = (spot: number) => plotX(spot, width);
  const benchSize = k * 0.86, perch = kit.includes('bench') ? 'bench' : kit.includes('dumbbells') ? 'stones' : 'spade';

  const landStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ground.value }] }), [ground]);
  return <View style={area(0, 0, width, height)} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
    <Sky width={width} height={height} light={light} clear={clear} />
    <Sun width={width} light={light} ground={ground} win={win} middle={middle} clear={clear} />
    {clear ? null : <Clouds width={width} ground={behind} win={win} still={reduceMotion} />}
    <Range width={width} range={0} clear={clear} ground={ground} behind={behind} win={win} part={0.5} />
    <SetPiece place={plotScene ? place : null} x={at(spots.place)} k={k} ground={ground} win={win} clear={clear} reduceMotion={reduceMotion} />
    <Range width={width} range={1} clear={clear} ground={ground} behind={behind} win={win} part={0.26} />
    {clear ? null : <Haze width={width} light={light} ground={ground} dusk={plotScene && visitor === 'fireflies'} reduceMotion={reduceMotion} />}
    <Range width={width} range={2} clear={clear} ground={ground} behind={behind} win={win} part={0.1} />

    <Animated.View style={[point(0, 0), landStyle]}>
      <Earth width={width} depth={height + scene.spare} clear={clear} />
      <Pop x={at(spots.bench)} y={-4} shown={plotScene && kit.includes('bench')} reduceMotion={reduceMotion}><Svg style={box(-50 * benchSize, -62 * benchSize)} width={100 * benchSize} height={66 * benchSize} viewBox="-50 -62 100 66"><BenchArt fine={!clear} /></Svg></Pop>
      <Pop x={at(spots.vine)} y={-2} shown={plotScene && kit.includes('bands')} reduceMotion={reduceMotion}><Svg style={box(-30 * k, -102 * k)} width={60 * k} height={106 * k} viewBox="-30 -102 60 106"><VineArt palette={palette} fine={!clear} /></Svg></Pop>
      {planted.map((kind, i) => <Plot key={i} x={plotX(i, width)} kind={plotScene ? kind : null} clover={plotScene && any && !kind} index={i} reach={reaches[i]!} head={head} roots={vigour === 0 ? 1 : vigour} leaves={Math.min(7, leaves)}
        bloom={bloom[i] ?? 0} canes={canes[i]!} dew={water} clear={clear} reduceMotion={reduceMotion} across={i / 6} wind={wind} startDelay={i * 45} />)}
      <Welcome width={width} height={height} groundY={groundY} shown={!plotScene} clear={clear} wind={wind} reduceMotion={reduceMotion} />
      <Turf width={width} clear={clear} />
      {plotScene && !any ? <><Pop x={plotX(3, width)} reduceMotion={reduceMotion}><Svg style={box(-32, -14)} width={64} height={22} viewBox="-32 -14 64 22"><MoundArt palette={palette} /></Svg></Pop>
        <Pop x={plotX(3, width)} y={-8} delay={260} reduceMotion={reduceMotion}><Svg style={box(-30, -44)} width={60} height={52} viewBox="-30 -44 60 52"><SproutArt palette={palette} /></Svg></Pop></> : null}
      {water ? <Pop x={at(spots.puddle)} y={-1} delay={reduceMotion ? 0 : 900} reduceMotion={reduceMotion}><Svg style={box(-36, -7)} width={72} height={14} viewBox="-36 -7 72 14"><PuddleArt big={water === 2} /></Svg></Pop> : null}
      {low.map(({ x, at, sort }) => <Pop key={sort} x={x} y={-1} shown={plotScene && fullness > at + 0.02} delay={sort * 22} reduceMotion={reduceMotion}><Svg style={box(-15 * k * 1.2, -34 * k * 1.2)} width={30 * k * 1.2} height={38 * k * 1.2} viewBox="-15 -34 30 38"><LowFlowerArt sort={sort} palette={palette} /></Svg></Pop>)}
      <Pop x={at(spots.stones)} y={3} shown={plotScene && kit.includes('dumbbells')} reduceMotion={reduceMotion}><Svg style={box(-28 * k, -24 * k)} width={56 * k} height={30 * k} viewBox="-28 -24 56 30"><StonesArt /></Svg></Pop>
      <Pop x={at(spots.can)} y={3} shown={plotScene && kit.includes('kettlebell')} reduceMotion={reduceMotion}><Svg style={box(-26 * k, -50 * k)} width={70 * k} height={56 * k} viewBox="-26 -50 70 56"><CanArt fine={!clear} /></Svg></Pop>
      {plotScene && kit.includes('body') ? <>
        <Butterfly x={at(2.5)} y={-windowHeight * 0.5} sort={0} across={0.42} wind={wind} reduceMotion={reduceMotion} scale={k * 1.15} />
        <Butterfly x={at(4.5)} y={-windowHeight * 0.34} sort={1} across={0.66} wind={wind} reduceMotion={reduceMotion} scale={k} />
      </> : null}
      {plotScene && visitor === 'robin' ? <Robin key={perch} x={at(spots[perch])} perch={perch} scale={k} wind={wind} across={spots[perch] / 6} reduceMotion={reduceMotion} /> : null}
      {plotScene && visitor === 'fireflies' ? <Fireflies width={width} win={windowHeight} wind={wind} reduceMotion={reduceMotion} /> : null}
      {reduceMotion ? null : <><Rain width={width} win={windowHeight} rain={wind.rain} /><Carried id={breeze.id} direction={breeze.direction} width={width} win={windowHeight} tints={tints} /></>}
      <Burst id={burst?.id ?? 0} x={plotX(burstPlot, width)} y={-reaches[burstPlot]! + (heads[burstKind].above * head) / 200} kind={burstKind} reduceMotion={reduceMotion} />
    </Animated.View>
  </View>;
}

/** One line of hills. Far ones arrive a little after the ground does, which gives the glide its depth. */
const Range = memo(function Range({ width, range, clear, ground, behind, win, part }: { width: number; range: 0 | 1 | 2; clear: boolean; ground: SharedValue<number>; behind: SharedValue<number>; win: SharedValue<number>; part: number }) {
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: ground.value + (behind.value - ground.value) * part * 0.5 + Math.max(0, 236 - win.value) * part }] }), [ground, behind, win, part]);
  return <Animated.View style={[point(0, 0), move]}><Hills width={width} range={range} clear={clear} /></Animated.View>;
});

/** Gold light lying in the valleys at dawn; blue dusk when the fireflies are out. */
const Haze = memo(function Haze({ width, light, ground, dusk, reduceMotion }: { width: number; light: SharedValue<number>; ground: SharedValue<number>; dusk: boolean; reduceMotion: boolean }) {
  const night = useSharedValue(dusk ? 1 : 0), tall = scene.haze;
  useEffect(() => { night.value = glide(reduceMotion, dusk ? 1 : 0, motion.light); }, [dusk, reduceMotion, night]);
  const morning = useAnimatedStyle(() => ({ opacity: clamp(1 - light.value * 1.4, 0, 1) * 0.55, transform: [{ translateY: ground.value - tall }] }), [light, ground, tall]);
  const evening = useAnimatedStyle(() => ({ opacity: night.value * 0.6, transform: [{ translateY: ground.value - tall }] }), [night, ground, tall]);
  const veil = (id: string, tone: string) => <Svg width={width} height={tall}><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={tone} stopOpacity={0} /><Stop offset="0.4" stopColor={tone} stopOpacity={0.22} /><Stop offset="0.75" stopColor={tone} stopOpacity={0.72} /><Stop offset="1" stopColor={tone} stopOpacity={0.8} /></LinearGradient></Defs><Rect width={width} height={tall} fill={`url(#${id})`} /></Svg>;
  return <><Animated.View style={[area(0, 0, width, tall), morning]}>{veil('dawn-haze', tones.mist)}</Animated.View><Animated.View style={[area(0, 0, width, tall), evening]}>{veil('dusk-haze', tones.dusk)}</Animated.View></>;
});

/** The setting rises from behind the middle hill like a paper stage piece. */
const SetPiece = memo(function SetPiece({ place, x, k, ground, win, clear, reduceMotion }: { place: Place | null; x: number; k: number; ground: SharedValue<number>; win: SharedValue<number>; clear: boolean; reduceMotion: boolean }) {
  const up = useSharedValue(reduceMotion && place ? 1 : 0), [kept, keep] = useState<Place | null>(place);
  useEffect(() => {
    if (!place) { up.value = glide(reduceMotion, 0, scene.tuck); return undefined; }
    if (place === kept || !kept) { keep(place); up.value = reduceMotion ? 1 : withSpring(1, { damping: 13, stiffness: 95, mass: 0.9, ...never }); return undefined; }
    up.value = glide(reduceMotion, 0, scene.tuck * 0.6);
    const timer = setTimeout(() => keep(place), reduceMotion ? 0 : scene.tuck * 0.6);
    return () => clearTimeout(timer);
  }, [place, kept, reduceMotion, up]);
  const palette = palettes[clear ? 'clear' : 'standard'], s = k * 0.92;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateX: x }, { translateY: ground.value - 70 + Math.max(0, 236 - win.value) * 0.26 + (1 - up.value) * 112 * s }] }), [x, s, ground, win, up]);
  if (!kept) return null;
  return <Animated.View style={[point(0, 0), rise]}><Svg style={box(-60 * s, -104 * s)} width={120 * s} height={112 * s} viewBox="-60 -104 120 112">
    {kept === 'home' ? <CottageArt palette={palette} fine={!clear} /> : kept === 'gym' ? <GlasshouseArt palette={palette} fine={!clear} /> : <TreesArt fine={!clear} />}
  </Svg></Animated.View>;
});
