// One paper landscape behind the whole flow, from the top of the screen to the answer sheet. Going forward walks through
// it: near hills pass quickly, far ones slowly, the sun climbs a little and the light turns from peach to clear morning.
// The cottage you set out from is on the first hills and the flag is on the last. Only transforms and opacity animate;
// every layer is one still drawing. Decorative: the header says the step in words.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useControls } from '../shared/controls/skin';
import { motionDuration, motionEasing, motionScale, springConfig, timingConfig } from '../shared/motion';
import {
  cottage, flag, flowers, frontRidge, frontTufts, midFirs, midRidge, nearFirs, nearRidge, nearTrees, peakLit, peakShade, ridgeFill, ridgeLine,
} from './terrain';
import { onboardingColor, onboardingLayout as L } from './tokens';

const C = onboardingColor.land;
const S = L.scene;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

export type SunPlace = Readonly<{
  /** 0 to 1 across the window. */
  x: number;
  /** Points between the horizon and the sun's centre. */
  up: number;
  /** Size against the sun of a question step. */
  scale: number;
  rays?: boolean;
}>;

type LandscapeProps = {
  width: number;
  /** Where the answer sheet's top edge is, from the top of the scroll content; null until it has been measured. */
  ground: number | null;
  step: number;
  steps: number;
  sun: SunPlace;
  /** Someone stands in the picture, so it has room above the hills. Otherwise words come close: peaks and clouds sit lower and the birds are away. */
  open: boolean;
  /** Little room above the sheet: only the hilltops show. */
  compact: boolean;
};

/** Nothing is drawn until the sheet's edge is known, so the first picture painted is already in its place. */
export function Landscape({ ground, ...place }: LandscapeProps) {
  return ground === null || !place.width ? null : <Scene ground={ground} {...place} />;
}

function Scene({ width, ground, step, steps, sun, open, compact }: LandscapeProps & { ground: number }) {
  const { reduceMotion } = useControls();
  const at = useSharedValue(step);
  const floor = useSharedValue(ground);
  useEffect(() => { at.value = withSpring(step, springConfig('gentle', reduceMotion)); }, [step, reduceMotion, at]);
  useEffect(() => { floor.value = withSpring(ground, springConfig('smooth', reduceMotion)); }, [ground, reduceMotion, floor]);
  const sink = useSharedValue(open || !compact ? 0 : S.compactSink);
  const low = useSharedValue(open ? 0 : S.peakSink);
  useEffect(() => {
    const spring = springConfig('smooth', reduceMotion);
    sink.value = withSpring(open || !compact ? 0 : S.compactSink, spring);
    low.value = withSpring(open ? 0 : S.peakSink, spring);
  }, [open, compact, reduceMotion, sink, low]);
  const land = useAnimatedStyle(() => ({ transform: [{ translateY: floor.value + sink.value - S.sky }] }));
  // The sky reaches from the header to the water, so its first colour always meets the header's.
  const sky = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(1, floor.value + sink.value - S.horizon) / S.sky }] }));
  const last = steps - 1;
  const morning = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, at.value / last)) }));
  const { clouds, peaks, mid, near, front } = L.walk;
  const wide = (speed: number) => Math.ceil(width + speed * last) + 24;
  return (
    <View style={StyleSheet.absoluteFill} testID="onboarding-landscape" {...hidden}>
    <Reanimated.View style={[s.sky, sky]}>
      <Sky width={width} id="dawn" stops={C.dawn} />
      <Reanimated.View style={[StyleSheet.absoluteFill, morning]}><Sky width={width} id="morning" stops={C.morning} /></Reanimated.View>
    </Reanimated.View>
    <Reanimated.View style={[s.land, { height: S.sky + S.bury + S.spare }, land]}>
      <Sun width={width} place={sun} />
      <Layer at={at} speed={clouds} width={wide(clouds)} top={S.cloudUp + 40} low={low} drop={S.cloudDrop}><Clouds /></Layer>
      <Birds width={width} here={open} up={compact ? S.birds.upCompact : S.birds.up} />
      <Layer at={at} speed={peaks} width={wide(peaks)} top={130} low={low}>
        <Path d={peakLit} fill={C.peakLit} stroke={C.edge} strokeWidth={0.8} strokeOpacity={0.7} strokeLinejoin="round" />
        <Path d={peakShade} fill={C.peakShade} fillOpacity={0.62} />
      </Layer>
      <Water width={width} sunX={sun.x * width} />
      <Layer at={at} speed={mid} width={wide(mid)} top={104}>
        <Paper ridge={midRidge} fill={C.mid} depth={S.bury} />
        <Path d={midFirs} fill={C.midTree} />
      </Layer>
      <Layer at={at} speed={near} width={wide(near)} top={112}>
        <Paper ridge={nearRidge} fill={C.near} depth={S.bury} />
        <Footpath />
        <Path d={nearFirs} fill={C.nearTree} stroke={C.edge} strokeWidth={0.6} strokeOpacity={0.35} strokeLinejoin="round" />
        {nearTrees.map((tree) => <RoundTree key={tree.x} {...tree} />)}
        <Cottage />
        <Flag />
      </Layer>
      <Layer at={at} speed={front} width={wide(front)} top={66}>
        <Defs>
          <LinearGradient id="front-hill" gradientUnits="userSpaceOnUse" x1="0" y1="-40" x2="0" y2={S.bury}>
            <Stop offset="0" stopColor={C.front} />
            <Stop offset="1" stopColor={C.frontLow} />
          </LinearGradient>
        </Defs>
        <Path d={frontTufts} stroke={C.grass} strokeWidth={1.6} strokeLinecap="round" fill="none" />
        <Paper ridge={frontRidge} fill="url(#front-hill)" depth={S.bury} />
        {flowers.map((flower, i) => (
          <G key={flower.x}>
            <Path d={`M${flower.x} ${flower.y + 7} L${flower.x} ${flower.y}`} stroke={C.grass} strokeWidth={1.2} />
            <Circle cx={flower.x} cy={flower.y} r={flower.size} fill={i % 3 === 0 ? onboardingColor.cut.coral : i % 3 === 1 ? onboardingColor.cut.yellow : C.edge} />
          </G>
        ))}
      </Layer>
      {/* If the sheet moves down faster than the picture, more hill shows, never a gap. */}
      <View style={[s.spare, { height: S.spare + 1, backgroundColor: C.frontLow }]} />
    </Reanimated.View>
    </View>
  );
}

/** One still drawing, `top` points tall above the ground line, sliding left as the walk goes on. */
function Layer({ at, speed, width, top, low, drop = 1, children }: {
  at: SharedValue<number>; speed: number; width: number; top: number; children: ReactNode;
  /** Points to stand lower than drawn, times `drop`. */
  low?: SharedValue<number>;
  drop?: number;
}) {
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -at.value * speed }, { translateY: low ? low.value * drop : 0 }] }));
  return (
    <Reanimated.View style={[s.layer, { top: S.sky - top }, slide]}>
      <Svg width={width} height={top + S.bury} viewBox={`0 ${-top} ${width} ${top + S.bury}`}>{children}</Svg>
    </Reanimated.View>
  );
}

/** A hill as a sheet of paper: a soft shadow on what is behind it, a flat face, and a pale cut edge. */
function Paper({ ridge, fill, depth }: { ridge: Parameters<typeof ridgeLine>[0]; fill: string; depth: number }) {
  const face = ridgeFill(ridge, depth);
  return (
    <>
      {[7, 4, 2].map((lift) => <Path key={lift} d={face} fill={C.shadow} fillOpacity={0.045} transform={`translate(0 ${-lift})`} />)}
      <Path d={face} fill={fill} />
      <Path d={ridgeLine(ridge)} fill="none" stroke={C.edge} strokeWidth={1.4} strokeOpacity={0.55} />
    </>
  );
}

function Sky({ width, id, stops }: { width: number; id: string; stops: readonly [string, string, string, string] }) {
  return (
    <Svg width={width} height={S.sky}>
      <Defs>
        <LinearGradient id={`sky-${id}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={S.sky}>
          <Stop offset="0" stopColor={stops[0]} />
          <Stop offset="0.42" stopColor={stops[1]} />
          <Stop offset="0.76" stopColor={stops[2]} />
          <Stop offset="1" stopColor={stops[3]} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={S.sky} fill={`url(#sky-${id})`} />
    </Svg>
  );
}

/** Rises from behind the mountains when the flow opens, then moves to its place for each step. */
function Sun({ width, place }: { width: number; place: SunPlace }) {
  const { reduceMotion } = useControls();
  const x = useSharedValue(place.x * width);
  const up = useSharedValue(reduceMotion ? place.up : -S.sun);
  const size = useSharedValue(place.scale);
  const fan = useSharedValue(reduceMotion && place.rays ? 1 : 0);
  const risen = useRef(false);
  useEffect(() => {
    if (risen.current || reduceMotion) {
      const spring = springConfig('gentle', reduceMotion);
      x.value = withSpring(place.x * width, spring);
      up.value = withSpring(place.up, spring);
      size.value = withSpring(place.scale, spring);
    } else {
      x.value = place.x * width;
      up.value = withDelay(L.wake.delayMs, withTiming(place.up, timingConfig(L.wake.standMs, false)));
    }
    risen.current = true;
  }, [place.x, place.up, place.scale, width, reduceMotion, x, up, size]);
  useEffect(() => {
    const open = place.rays ? 1 : 0;
    fan.value = reduceMotion ? open : withDelay(open ? motionDuration.confirm : 0, withTiming(open, timingConfig(open ? motionDuration.value : motionDuration.quick, false, motionEasing.out)));
  }, [place.rays, reduceMotion, fan]);
  const { glow, sun, sky, horizon } = S;
  const sit = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value - glow / 2 }, { translateY: sky - horizon - up.value - glow / 2 }, { scale: size.value }],
  }));
  return (
    <Reanimated.View style={[s.sun, { width: glow, height: glow }, sit]}>
      <Svg width={glow} height={glow} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="sun-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={C.sunGlow} stopOpacity={0.85} />
            <Stop offset="0.45" stopColor={C.sunGlow} stopOpacity={0.3} />
            <Stop offset="1" stopColor={C.sunGlow} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="sun-disc" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.sunCore} />
            <Stop offset="1" stopColor={C.sunEdge} />
          </LinearGradient>
        </Defs>
        <Circle cx={glow / 2} cy={glow / 2} r={glow / 2} fill="url(#sun-glow)" />
        <Circle cx={glow / 2} cy={glow / 2} r={sun / 2} fill="url(#sun-disc)" stroke={C.edge} strokeWidth={1.2} strokeOpacity={0.6} />
      </Svg>
      {Array.from({ length: L.rays.count }, (_, i) => <Ray key={i} index={i} fan={fan} />)}
    </Reanimated.View>
  );
}

function Ray({ index, fan }: { index: number; fan: SharedValue<number> }) {
  const { count, arc, width, length, gap } = L.rays;
  const angle = -arc / 2 + (arc / (count - 1)) * index;
  // The top ray leads and the others follow, so the light opens like a fan.
  const lag = Math.abs(index - (count - 1) / 2) / count;
  const reach = S.sun / 2 + gap + length / 2;
  const { pop } = motionScale;
  const open = useAnimatedStyle(() => {
    const part = Math.min(1, Math.max(0, fan.value * (1 + lag) - lag));
    return { opacity: part, transform: [{ rotate: `${angle}deg` }, { translateY: -(reach - (1 - part) * length) }, { scaleY: pop + (1 - pop) * part }] };
  });
  return <Reanimated.View style={[s.ray, { width, height: length, borderRadius: width / 2, left: (S.glow - width) / 2, top: (S.glow - length) / 2, backgroundColor: C.sunEdge }, open]} />;
}

/** Still water at the foot of the mountains, with the sun's light lying on it. */
function Water({ width, sunX }: { width: number; sunX: number }) {
  const top = S.sky - S.horizon - S.water;
  const height = S.horizon + S.water;
  return (
    <Svg width={width} height={height} style={[s.water, { top }]}>
      <Defs>
        <LinearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.haze} />
          <Stop offset="0.24" stopColor={C.water} />
          <Stop offset="1" stopColor={C.waterLow} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#water)" />
      {[[4, 62], [8, 44], [12, 54], [16, 30], [20, 40]].map(([y, w], i) => (
        <Rect key={y} x={sunX - w / 2 + (i % 2 ? 7 : -5)} y={y} width={w} height={1.8} rx={0.9} fill={C.glint} fillOpacity={0.9 - i * 0.1} />
      ))}
      {[[0.1, 9], [0.3, 16], [0.52, 12], [0.64, 20], [0.93, 15]].map(([x, y]) => (
        <Rect key={x} x={x * width} y={y} width={26} height={1.4} rx={0.7} fill={C.glint} fillOpacity={0.55} />
      ))}
    </Svg>
  );
}

const CLOUDS = [[34, -118, 1], [236, -152, 0.8], [402, -106, 1.15], [640, -140, 0.9], [880, -116, 1.1], [1130, -146, 0.9], [1360, -112, 1]] as const;
function Clouds() {
  return (
    <>
      {CLOUDS.map(([x, y, size]) => (
        <Path key={x} transform={`translate(${x} ${y}) scale(${size})`} fill={C.cloud} fillOpacity={0.72}
          d="M0 12 C10 12 12 4 24 4 C30 -5 47 -5 53 3 C62 0 71 5 73 9 C82 8 88 12 96 12 C78 15 24 15.4 0 12 Z" />
      ))}
    </>
  );
}

/** Three birds glide in where the picture has room for them, and fly on when words need the sky. */
function Birds({ width, here, up }: { width: number; here: boolean; up: number }) {
  const { reduceMotion } = useControls();
  const { birds } = S;
  // 0 is still to come, 1 is here, 2 has flown on.
  const glide = useSharedValue(reduceMotion && here ? 1 : 0);
  const came = useRef(false);
  useEffect(() => {
    if (reduceMotion) { glide.value = here ? 1 : 0; return; }
    if (here) {
      glide.value = 0;
      glide.value = withDelay(motionDuration.page, withTiming(1, timingConfig(L.wake.standMs * 1.4, false)));
      came.current = true;
    } else if (came.current) glide.value = withTiming(2, timingConfig(motionDuration.value, false, motionEasing.inOut));
  }, [here, reduceMotion, glide]);
  const fly = useAnimatedStyle(() => {
    const away = glide.value - 1;
    return {
      opacity: Math.min(1, Math.max(0, (1 - Math.abs(away)) * 2)),
      transform: [{ translateX: away * birds.glide }, { translateY: -away * birds.glide * 0.5 }],
    };
  });
  return (
    <Reanimated.View style={[s.layer, { top: S.sky - up, left: width * 0.16 }, fly]}>
      <Svg width={birds.width} height={birds.height} fill="none" stroke={C.bird} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M6 24 Q11 17 17 22 Q24 16 29 22" />
        <Path d="M38 13 Q42 8 47 12 Q53 7 57 12" />
        <Path d="M66 26 Q69 22 73 25 Q77 21 80 25" />
      </Svg>
    </Reanimated.View>
  );
}

function Footpath() {
  return (
    <Path d={`M${cottage.x + 14} ${cottage.y + 6} C150 ${cottage.y + 30} 190 -22 262 -28 C340 -34 372 -10 440 -20 C500 -28 520 ${flag.y + 26} ${flag.x} ${flag.y + 5}`}
      fill="none" stroke={C.path} strokeWidth={3.4} strokeLinecap="round" strokeOpacity={0.9} />
  );
}

function RoundTree({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <G transform={`translate(${x} ${y + 3})`}>
      <Rect x={-1.5} y={-size * 1.1} width={3} height={size * 1.2} rx={1.2} fill={C.trunk} />
      <Ellipse cx={0} cy={-size * 1.9} rx={size * 0.86} ry={size} fill={C.leaf} stroke={C.edge} strokeWidth={0.9} strokeOpacity={0.6} />
      <Path d={`M${size * 0.1} ${-size * 2.8} C${size} ${-size * 2.6} ${size} ${-size * 1.2} ${size * 0.1} ${-size * 0.98} C${size * 0.5} ${-size * 1.6} ${size * 0.5} ${-size * 2.2} ${size * 0.1} ${-size * 2.8} Z`} fill={C.nearTree} fillOpacity={0.35} />
    </G>
  );
}

function Cottage() {
  return (
    <G transform={`translate(${cottage.x} ${cottage.y + 6})`}>
      <Rect x={-13} y={-19} width={27} height={19} fill={C.wall} />
      <Path d="M-17 -18 L0.5 -32 L18 -18 Z" fill={C.roof} stroke={C.edge} strokeWidth={1} strokeLinejoin="round" />
      <Rect x={7} y={-33} width={4.4} height={9} fill={C.wall} />
      <Rect x={-9} y={-13} width={6.4} height={6.4} rx={0.8} fill={C.flag} />
      <Path d="M3 0 L3 -11 C3 -13.4 9 -13.4 9 -11 L9 0 Z" fill={C.door} />
    </G>
  );
}

function Flag() {
  return (
    <G transform={`translate(${flag.x} ${flag.y + 4})`}>
      <Path d="M0 0 L0 -36" stroke={C.trunk} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M1 -36 C8 -40 13 -32 23 -35 L20 -28 L23 -21 C13 -18 8 -26 1 -22 Z" fill={C.flag} stroke={C.edge} strokeWidth={1} strokeLinejoin="round" />
    </G>
  );
}

const s = StyleSheet.create({
  land: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, height: S.sky, transformOrigin: 'center top' },
  layer: { position: 'absolute', left: 0 },
  sun: { position: 'absolute', left: 0, top: 0 },
  ray: { position: 'absolute' },
  water: { position: 'absolute', left: 0 },
  spare: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
