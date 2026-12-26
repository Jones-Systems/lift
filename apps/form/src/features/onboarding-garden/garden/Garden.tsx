// The picture: one continuous garden from sky to soil. It only draws what the state says; see types.ts.
import { memo, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { motion, palettes, type FlowerKind } from '../tokens';
import { Burst, Carried, Fireflies, Rain, Robin } from './air';
import { arrange } from './arrange';
import { LowFlowerArt, MoundArt, SproutArt } from './foliage';
import { noise } from './geom';
import { heads } from './heads';
import { Earth, heightAt, Hills, HillShade, lines, Turf } from './land';
import { area, box, clamp, point, zoomOf } from './parts';
import { CottageArt, GlasshouseArt, TreesArt } from './places';
import { Plot, Pop } from './plot';
import { scene, tones } from './scenetokens';
import { Sky, Sun, Veils } from './sky';
import { BenchArt, ButterflyArt, CanArt, PuddleArt, StonesArt, VineArt } from './things';
import { plotX, type GardenProps, type Place } from './types';
import { Welcome } from './Welcome';
import { useWind } from './wind';

const never = { reduceMotion: ReduceMotion.Never } as const;
const glide = (still: boolean, to: number, duration: number) => (still ? to : withTiming(to, { duration, easing: Easing.out(Easing.cubic), ...never }));
/** Which plants get a cane first. */
const canePlots = [2, 5, 0, 6, 1, 4, 3];
const usual: readonly FlowerKind[] = ['sunflower', 'dahlia', 'bellflower'];

export function Garden({ width, height, groundY, windowHeight, state, scene: view, breeze, burst, shower = 0, clear, reduceMotion }: GardenProps) {
  const palette = palettes[clear ? 'clear' : 'standard'];
  const ground = useSharedValue(groundY), behind = useSharedValue(groundY), win = useSharedValue(windowHeight), light = useSharedValue(state.light), middle = useSharedValue(view === 'welcome' ? 1 : 0);
  const dusk = view === 'plot' && state.visitor === 'fireflies', night = useSharedValue(dusk ? 1 : 0);
  useEffect(() => { ground.value = glide(reduceMotion, groundY, motion.camera); behind.value = glide(reduceMotion, groundY, motion.camera * 1.7); }, [groundY, reduceMotion, ground, behind]);
  useEffect(() => { win.value = glide(reduceMotion, windowHeight, motion.camera); }, [windowHeight, reduceMotion, win]);
  useEffect(() => { light.value = glide(reduceMotion, state.light, motion.light); }, [state.light, reduceMotion, light]);
  useEffect(() => { middle.value = glide(reduceMotion, view === 'welcome' ? 1 : 0, motion.light); }, [view, reduceMotion, middle]);
  useEffect(() => { night.value = glide(reduceMotion, dusk ? 1 : 0, motion.light); }, [dusk, reduceMotion, night]);
  const wind = useWind(breeze, shower, reduceMotion);

  const { flowers, vigour, plots, leaves, place, kit, water, visitor, bloom, fullness } = state;
  const head = clamp(windowHeight * scene.headShare, scene.headMin, scene.head);
  const planted = useMemo(() => { let turn = 0; return plots.map(on => (on && flowers.length ? flowers[turn++ % flowers.length]! : null)); }, [plots, flowers]);
  const any = planted.some(Boolean), plotScene = view === 'plot', bare = plotScene && !any;
  const canes = useMemo(() => { const count = plots.map(() => 0); const order = canePlots.filter(i => planted[i]); if (order.length) for (let i = 0; i < Math.min(8, state.canes); i += 1) count[order[i % order.length]!]! += 1; return count; }, [plots, planted, state.canes]);
  const reaches = plots.map((_, i) => windowHeight * scene.reach[vigour]! * (0.955 + noise(i * 11 + 3) * 0.045));
  const kinds = flowers.length ? flowers : usual;
  // One butterfly rests on a flower right of the middle; a fuller week has a second one further left.
  const guests = useMemo(() => { const list = planted.flatMap((kind, i) => (kind ? [i] : [])), first = [4, 3, 5, 2, 6, 1, 0].find(i => list.includes(i)), second = list.length > 2 ? list.find(i => i !== first) : undefined; return planted.map((_, i) => (!kit.includes('body') ? null : i === first ? 0 as const : i === second ? 1 as const : null)); }, [planted, kit]);
  const low = useMemo(() => [...Array(14)].map((_, i) => ({ x: width * ((i + 0.5) / 14) + noise(i * 3 + 8) * 9, at: ((i * 5) % 14) / 14, sort: ((i * 5) % 14) % 3, id: i })), [width]);
  const burstPlot = clamp(burst?.plot ?? 0, 0, 6), burstKind: FlowerKind = planted[burstPlot] ?? flowers[0] ?? 'sunflower';
  const spots = useMemo(() => arrange(any ? plots : [false, false, false, true, false, false, false]), [plots, any]), at = (spot: number) => plotX(spot, width);
  const perch = kit.includes('bench') ? 'bench' : kit.includes('dumbbells') ? 'stones' : 'spade';

  // Clover gives way to whatever stands on that rest day.
  const seats: Readonly<Record<string, number>> = { bench: spots.bench, bands: spots.vine, kettlebell: spots.can, dumbbells: spots.stones };
  const seated = kit.map(item => seats[item]);
  /** A cane stands on the emptier side of its stem. */
  const beside = (i: number) => seated.reduce((sum: number, spot) => sum + (spot === undefined ? 0 : spot > i && spot - i < 1.6 ? 1.6 - spot + i : spot < i && i - spot < 1.6 ? -(1.6 - i + spot) : 0), 0);
  const landStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ground.value }] }), [ground]);
  return <View style={area(0, 0, width, height)} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
    <Sky width={width} height={height} light={light} night={night} clear={clear} />
    <Sun width={width} light={light} night={night} ground={ground} win={win} middle={middle} clear={clear} />
    {clear ? null : <Veils width={width} ground={behind} win={win} still={reduceMotion} />}
    <Range width={width} range={0} night={night} dusk={dusk && !clear} clear={clear} ground={ground} behind={behind} win={win} middle={middle} part={0.5} />
    {clear ? null : <Haze width={width} light={light} ground={ground} up={124} tall={76} />}
    <SetPiece place={plotScene ? place : null} x={at(spots.place)} width={width} ground={ground} win={win} clear={clear} reduceMotion={reduceMotion} />
    <Range width={width} range={1} night={night} dusk={dusk && !clear} clear={clear} ground={ground} behind={behind} win={win} middle={middle} part={0.26} />
    {clear ? null : <Haze width={width} light={light} ground={ground} up={78} tall={64} />}
    <Range width={width} range={2} night={night} dusk={dusk && !clear} clear={clear} ground={ground} behind={behind} win={win} middle={middle} part={0.1} />

    <Animated.View style={[point(0, 0), landStyle]}>
      <Earth width={width} depth={height + scene.spare} clear={clear} />
      <Pop x={at(spots.bench)} y={-4} win={win} size={0.86} shown={plotScene && kit.includes('bench')} reduceMotion={reduceMotion}><Svg style={box(-50, -62)} width={100} height={66} viewBox="-50 -62 100 66"><BenchArt fine={!clear} /></Svg></Pop>
      <Pop x={at(spots.vine)} y={-2} win={win} shown={plotScene && kit.includes('bands')} reduceMotion={reduceMotion}><Svg style={box(-30, -102)} width={60} height={106} viewBox="-30 -102 60 106"><VineArt palette={palette} fine={!clear} /></Svg></Pop>
      {planted.map((kind, i) => <Plot key={i} x={plotX(i, width)} kind={plotScene ? kind : null} clover={plotScene && any && !kind && !seated.includes(i)} index={i} reach={reaches[i]!} head={head} roots={vigour === 0 ? 1 : vigour} leaves={Math.min(7, leaves)}
        bloom={bloom[i] ?? 0} canes={canes[i]!} caneSide={beside(i) > 0 ? -1 : 1} dew={water} guest={guests[i]!} clear={clear} reduceMotion={reduceMotion} across={i / 6} wind={wind} startDelay={i * 45} />)}
      <Welcome width={width} height={height} groundY={groundY} windowHeight={windowHeight} shown={!plotScene} clear={clear} wind={wind} reduceMotion={reduceMotion} />
      <Turf width={width} clear={clear} />
      <Pop x={plotX(3, width)} shown={bare} reduceMotion={reduceMotion}><Svg style={box(-32, -14)} width={64} height={22} viewBox="-32 -14 64 22"><MoundArt palette={palette} fine={!clear} /></Svg></Pop>
      <Pop x={plotX(3, width)} y={-8} shown={bare} delay={260} reduceMotion={reduceMotion}><Svg style={box(-30, -44)} width={60} height={52} viewBox="-30 -44 60 52"><SproutArt palette={palette} fine={!clear} /></Svg></Pop>
      {water ? <Pop x={at(spots.puddle)} y={-1} delay={reduceMotion ? 0 : 900} reduceMotion={reduceMotion}><Svg style={box(-36, -7)} width={72} height={14} viewBox="-36 -7 72 14"><PuddleArt big={water === 2} /></Svg></Pop> : null}
      {low.map(({ x, at, sort, id }) => <Pop key={id} x={x} y={-1} win={win} size={1.2} shown={plotScene && fullness > at + 0.02} delay={id * 22} reduceMotion={reduceMotion}><Svg style={box(-15, -34)} width={30} height={38} viewBox="-15 -34 30 38"><LowFlowerArt sort={sort} palette={palette} fine={!clear} /></Svg></Pop>)}
      <Pop x={at(spots.stones)} y={3} win={win} shown={plotScene && kit.includes('dumbbells')} reduceMotion={reduceMotion}><Svg style={box(-28, -24)} width={56} height={30} viewBox="-28 -24 56 30"><StonesArt /></Svg></Pop>
      <Pop x={at(spots.can)} y={3} win={win} shown={plotScene && kit.includes('kettlebell')} reduceMotion={reduceMotion}><Svg style={box(-26, -50)} width={70} height={56} viewBox="-26 -50 70 56"><CanArt fine={!clear} /></Svg></Pop>
      {/* Before any day is planted the butterfly rests on the sprout. */}
      <Pop x={plotX(3, width) + 9} y={-40} size={0.86} shown={bare && kit.includes('body')} reduceMotion={reduceMotion}><Svg style={box(-12, -20)} width={26} height={24} viewBox="-12 -20 26 24"><ButterflyArt sort={0} /></Svg></Pop>
      {plotScene && visitor === 'robin' ? <Robin key={perch} x={at(spots[perch])} perch={perch} win={win} wind={wind} across={spots[perch] / 6} reduceMotion={reduceMotion} /> : null}
      {plotScene && visitor === 'fireflies' ? <Fireflies clear={clear} width={width} win={win} wind={wind} reduceMotion={reduceMotion} /> : null}
      {reduceMotion ? null : <><Rain width={width} win={windowHeight} rain={wind.rain} /><Carried id={breeze.id} direction={breeze.direction} width={width} win={windowHeight} kinds={kinds} /></>}
      <Burst id={burst?.id ?? 0} x={plotX(burstPlot, width)} y={-reaches[burstPlot]! + (heads[burstKind].above * head) / 200} kind={burstKind} reduceMotion={reduceMotion} />
    </Animated.View>
  </View>;
}

/** One line of hills. Far ones arrive a little after the ground does, which gives the glide its depth. */
const Range = memo(function Range({ width, range, night, dusk, clear, ground, behind, win, middle, part }: { width: number; middle: SharedValue<number>; range: 0 | 1 | 2; night: SharedValue<number>; dusk: boolean; clear: boolean; ground: SharedValue<number>; behind: SharedValue<number>; win: SharedValue<number>; part: number }) {
  // On the welcome the land stands higher, so it can be seen over the border.
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: ground.value + (behind.value - ground.value) * part * 0.5 + Math.max(0, scene.fullWindow - win.value) * part - middle.value * clamp((win.value - 170) / 140, 0, 1) * (14 + 124 * part) }] }), [ground, behind, win, middle, part]);
  const shade = useAnimatedStyle(() => ({ opacity: night.value * scene.dusk }), [night]);
  return <Animated.View style={[point(0, 0), move]}><Hills width={width} range={range} clear={clear} />{dusk ? <Animated.View style={[area(0, 0, width, 1), shade]}><HillShade width={width} range={range} /></Animated.View> : null}</Animated.View>;
});

/** Morning mist lying in the valleys. It thins as the light comes up, and never quite goes. */
const Haze = memo(function Haze({ width, light, ground, up, tall }: { width: number; light: SharedValue<number>; ground: SharedValue<number>; up: number; tall: number }) {
  const morning = useAnimatedStyle(() => ({ opacity: 0.34 + 0.5 * clamp(1 - light.value, 0, 1), transform: [{ translateY: ground.value - up }] }), [light, ground, up]);
  return <Animated.View style={[area(0, 0, width, tall), morning]}><Svg width={width} height={tall}>
    <Defs><LinearGradient id="valley" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={tones.mist} stopOpacity={0} /><Stop offset="0.55" stopColor={tones.mist} stopOpacity={0.72} /><Stop offset="1" stopColor={tones.mist} stopOpacity={0.16} /></LinearGradient></Defs>
    <Rect width={width} height={tall} fill="url(#valley)" />
  </Svg></Animated.View>;
});

/** The setting comes out of the haze on the middle hill, small and far away, and clears back into it when it changes. */
const SetPiece = memo(function SetPiece({ place, x, width, ground, win, clear, reduceMotion }: { place: Place | null; x: number; width: number; ground: SharedValue<number>; win: SharedValue<number>; clear: boolean; reduceMotion: boolean }) {
  const seen = useSharedValue(reduceMotion && place ? 1 : 0), across = useSharedValue(x), [kept, keep] = useState<Place | null>(place);
  useEffect(() => {
    if (!place) { seen.value = glide(reduceMotion, 0, scene.tuck); return undefined; }
    if (place === kept || !kept) { keep(place); seen.value = glide(reduceMotion, 1, scene.arrive); return undefined; }
    seen.value = glide(reduceMotion, 0, scene.change);
    const timer = setTimeout(() => keep(place), reduceMotion ? 0 : scene.change);
    return () => clearTimeout(timer);
  }, [place, kept, reduceMotion, seen]);
  useEffect(() => { across.value = glide(reduceMotion, x, motion.camera); }, [x, reduceMotion, across]);
  const crest = heightAt(lines.mid, x / width) - 5;
  const show = useAnimatedStyle(() => ({ opacity: seen.value, transform: [{ translateX: across.value }, { translateY: ground.value - crest + Math.max(0, scene.fullWindow - win.value) * 0.26 + (1 - seen.value) * 5 }, { scale: zoomOf(win.value) * (clear ? scene.setting * 1.2 : scene.setting) }] }), [across, ground, win, seen, crest, clear]);
  if (!kept) return null;
  return <Animated.View style={[point(0, 0), show]}><Svg style={box(-62, -84)} width={124} height={92} viewBox="-62 -84 124 92">
    {kept === 'home' ? <CottageArt fine={!clear} /> : kept === 'gym' ? <GlasshouseArt fine={!clear} /> : <TreesArt fine={!clear} />}
  </Svg></Animated.View>;
});
