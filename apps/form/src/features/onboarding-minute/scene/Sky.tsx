// The sunrise behind the whole screen: a sky that warms, one big low sun, far hills, and clouds that gather as the
// kettle heats. The headline sits over the top of it, so everything up there stays pale.
import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { clearColor, color, motion } from '../tokens';
import { decorative, Piece, SteamArt, type Frame } from './Piece';
import { cutDiscs, type SteamShape } from './steam';
import { calm, paint, SKY_BOX, sun } from './tokens';

export type SkyStage = 0 | 1 | 2 | 3;
export type SkyProps = { stage: SkyStage; width: number; height: number; still: boolean; plain?: boolean };

const HILLS = {
  far: 'M0 440C60 414 104 404 166 410C214 414 238 392 286 386C338 380 372 414 424 416C474 418 502 392 552 390C610 388 652 420 700 416C736 412 758 404 780 400V844H0Z',
  farLit: 'M238 402C254 394 270 388 286 386C318 382 344 394 370 404C338 402 318 412 292 414C268 416 252 404 238 402ZM510 402C524 394 538 390 552 390C584 390 612 402 640 411C606 408 582 420 556 418C536 416 524 404 510 402Z',
  mid: 'M0 462C70 452 122 432 190 436C252 440 292 468 362 470C430 472 470 444 530 438C602 430 660 454 780 442V844H0Z',
  midLit: 'M120 446C142 438 164 434 190 436C228 438 258 450 290 460C250 456 214 462 180 462C152 462 136 450 120 446ZM476 452C494 444 512 440 530 438C566 434 600 440 636 446C596 446 566 462 530 462C506 462 494 454 476 452Z',
  near: 'M0 486C80 474 150 462 222 470C292 478 330 502 402 506C472 508 520 488 590 476C660 466 720 480 780 474V844H0Z',
  nearLit: 'M0 486C80 474 150 462 222 470C266 475 300 487 338 496C290 492 240 484 190 488C120 494 60 500 0 506ZM470 501C516 492 552 482 590 476C660 466 720 480 780 474V486C716 494 660 480 600 490C556 498 520 508 470 501Z',
  front: 'M0 524C90 514 170 502 250 514C330 526 380 548 450 542C520 536 590 516 660 512C710 510 750 514 780 518V844H0Z',
  frontLit: 'M0 524C90 514 170 502 250 514C300 521 340 532 380 539C330 540 280 526 214 528C130 530 60 540 0 546ZM520 530C566 520 612 514 660 512C710 510 750 514 780 518V532C716 522 660 522 610 530C574 536 544 538 520 530Z',
  furrows: 'M0 566C90 556 190 552 268 562C320 568 372 580 430 584C372 590 318 582 262 574C186 564 90 568 0 578ZM0 610C100 598 210 598 300 610C360 618 420 630 490 632C420 640 352 632 292 624C204 612 100 614 0 626ZM470 566C540 552 620 542 700 544C730 545 760 548 780 550V562C740 556 700 554 660 556C590 560 530 572 470 566ZM520 604C590 590 660 584 780 590V604C680 598 600 606 520 604Z',
} as const;

/** Poplars on the far ridge: foot and height. */
const FAR_TREES = [[206, 441, 15], [214, 442, 20], [223, 444, 16], [470, 457, 14], [478, 455, 18], [640, 450, 18], [652, 450, 14]] as const;
/** Specks of morning colour in the near grass. */
const FLOWERS = [[208, 547, 2], [216, 552, 1.6], [229, 546, 1.8], [262, 588, 2.2], [274, 592, 1.7], [336, 556, 1.6], [505, 572, 2], [516, 577, 1.6], [562, 548, 1.8], [574, 552, 2.1], [548, 618, 2.2], [410, 606, 1.8]] as const;

/** Each stage brings one more bank of steam into the sky. Placed clear of the words, off the edges and over the hills. */
const CLOUDS: { shape: SteamShape; x: number; y: number; size: number; box: Frame; from: SkyStage }[] = [
  { shape: 'cloudA', x: 150, y: 318, size: 0.86, box: [-6, -4, 236, 94], from: 0 },
  { shape: 'cloudB', x: 520, y: 346, size: 0.8, box: [-6, 4, 156, 66], from: 0 },
  { shape: 'cloudC', x: 486, y: 236, size: 0.92, box: [-16, -4, 256, 100], from: 1 },
  { shape: 'cloudB', x: 160, y: 254, size: 0.68, box: [-6, 4, 156, 66], from: 2 },
  { shape: 'cloudD', x: 330, y: 268, size: 0.7, box: [-6, 0, 104, 52], from: 3 },
];

export function Sky({ stage, width, height, still, plain }: SkyProps) {
  if (plain) return <Calm width={width} height={height} />;
  return <Sunrise stage={stage} width={width} height={height} still={still} />;
}

/** The easier look keeps the morning, only quieter: one pale sun and one hill, both light enough for words to sit on. */
function Calm({ width, height }: { width: number; height: number }) {
  const land = height * calm.land;
  return (
    <View {...decorative} style={[styles.sky, { width, height, backgroundColor: clearColor.sky }]}>
      <Svg width={width} height={height}>
        <Circle cx={width * calm.x} cy={land} r={Math.min(width * calm.sun, height * calm.sun)} fill={clearColor.sun} />
        <Path d={`M0 ${land + height * 0.04} C${width * 0.3} ${land - height * 0.05} ${width * 0.6} ${land + height * 0.05} ${width} ${land - height * 0.02} L${width} ${height} L0 ${height} Z`} fill={clearColor.hill} />
      </Svg>
    </View>
  );
}

function Sunrise({ stage, width, height, still }: Omit<SkyProps, 'plain'>) {
  // A whole screen shows the whole drawing. A shallow band across the top of a page looks closer, at the horizon.
  const band = height < sun.bandBelow;
  const scale = Math.max(band ? Math.min((width / 390) * 0.82, (height / SKY_BOX.height) * 2.3) : height / SKY_BOX.height, width / SKY_BOX.width);
  const left = (width - SKY_BOX.width * scale) / 2;
  const top = band ? height * sun.bandHorizon - sun.horizon * scale : (height - SKY_BOX.height * scale) / 2;
  const drift = useSharedValue(0);
  useEffect(() => {
    if (still) { drift.value = 0; return undefined; }
    drift.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true);
    return () => cancelAnimation(drift);
  }, [still, drift]);
  const wind = useAnimatedStyle(() => ({ transform: [{ translateX: (drift.value - 0.5) * 14 * scale }] }));
  return (
    <View {...decorative} style={[styles.sky, { width, height }]}>
      {color.sky.map((_, index) => <Wash key={index} index={index as SkyStage} shown={index <= stage} width={width} height={height} still={still} />)}
      <View style={[styles.layer, { left, top, width: SKY_BOX.width * scale, height: SKY_BOX.height * scale }]}>
        <Sun x={band ? (width * sun.bandX - left) / scale : sun.x} stage={stage} scale={scale} still={still} />
        <Piece frame={[0, 370, 780, 474]} scale={scale}><Hills bare={band} /></Piece>
        <Reanimated.View style={[styles.layer, wind]}>
          {(band ? [] : CLOUDS).map((cloud, index) => <Cloud key={index} {...cloud} shown={stage >= cloud.from} order={index} scale={scale} still={still} />)}
        </Reanimated.View>
      </View>
    </View>
  );
}

/** One full sky. Later stages lie over earlier ones, so a change never dips through white. */
function Wash({ index, shown, width, height, still }: { index: SkyStage; shown: boolean; width: number; height: number; still: boolean }) {
  const id = `sky${useId().replace(/:/g, '')}`;
  const seen = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    seen.value = withTiming(shown ? 1 : 0, { duration: still ? motion.calmMs : motion.warmMs, reduceMotion: ReduceMotion.Never });
  }, [shown, still, seen]);
  const style = useAnimatedStyle(() => ({ opacity: seen.value }));
  return (
    <Reanimated.View style={[styles.layer, { width, height }, style]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {color.sky[index].map((tone, stop) => <Stop key={stop} offset={paint.skyStops[stop]} stopColor={tone} />)}
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id})`} />
      </Svg>
    </Reanimated.View>
  );
}

function Sun({ x, stage, scale, still }: { x: number; stage: SkyStage; scale: number; still: boolean }) {
  const y = useSharedValue(still ? sun.y[stage] : sun.y[stage] + sun.enter);
  const turn = useSharedValue<number>(sun.turn[stage]);
  useEffect(() => {
    if (still) { y.value = sun.y[stage]; turn.value = sun.turn[stage]; return; }
    y.value = withSpring(sun.y[stage], { stiffness: 26, damping: 8.4, mass: 1, reduceMotion: ReduceMotion.Never });
    turn.value = withTiming(sun.turn[stage], { duration: motion.warmMs * 2, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [stage, still, y, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * scale }, { rotate: `${turn.value}deg` }] }));
  const R = sun.radius;
  const disc = (index: number, r: number, fill: string, opacity: number, spin = 0) => (
    <Path d={cutDiscs[index]} fill={fill} opacity={opacity} transform={`rotate(${spin}) scale(${r / 100})`} />
  );
  return (
    <Reanimated.View style={[styles.layer, { left: (x - 330) * scale, top: -330 * scale, width: 660 * scale, height: 660 * scale }, style]}>
      <Svg width={660 * scale} height={660 * scale} viewBox="-330 -330 660 660">
        {disc(0, R * 2.76, paint.glow, 0.16, 40)}
        {disc(1, R * 2.15, paint.glow, 0.24, 110)}
        {disc(2, R * 1.62, paint.glow, 0.36, 200)}
        {disc(0, R * 1.24, paint.glow, 0.6, 260)}
        {disc(1, R, paint.sunFace, 1)}
        {disc(2, R * 0.86, paint.sunLit, 1, 70)}
      </Svg>
    </Reanimated.View>
  );
}

function Cloud({ shape, x, y, size, box, shown, order, scale, still }: (typeof CLOUDS)[number] & { shown: boolean; order: number; scale: number; still: boolean }) {
  const here = useSharedValue(shown && still ? 1 : 0);
  useEffect(() => {
    if (still) { here.value = withTiming(shown ? 1 : 0, { duration: motion.calmMs, reduceMotion: ReduceMotion.Never }); return undefined; }
    here.value = withDelay(shown ? 90 + order * 110 : 0, withSpring(shown ? 1 : 0, { stiffness: 46, damping: 9.5, mass: 1, reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(here);
  }, [shown, still, order, here]);
  // Steam rises into its place, a little too far, and settles.
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, here.value * 1.8)),
    transform: still ? [] : [{ translateY: (1 - here.value) * 58 * scale }, { scale: 0.55 + 0.45 * here.value }],
  }));
  const [bx, by, bw, bh] = box;
  return (
    <Reanimated.View style={[styles.layer, { left: (x + bx * size) * scale, top: (y + by * size) * scale, width: bw * size * scale, height: bh * size * scale }, style]}>
      <Svg width={bw * size * scale} height={bh * size * scale} viewBox={box.join(' ')}>
        <SteamArt shape={shape} />
      </Svg>
    </Reanimated.View>
  );
}

/** A poplar standing on its own foot, lit on the side of the sun. */
function Poplar({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${h / 100})`}>
      <Path d="M-2.5 0L-2 -16H3L3 0Z" fill={paint.trunk} />
      <Path d="M0 -9C-15 -10 -20 -30 -17 -50C-14 -72 -7 -90 1 -100C10 -88 17 -70 18 -48C19 -28 14 -9 0 -9Z" fill={paint.tree} />
      <Path d="M1 -100C10 -88 17 -70 18 -48C19 -28 14 -9 0 -9C10 -26 11 -66 1 -100Z" fill={paint.treeDeep} />
      <Path d="M-11 -34C-12 -52 -8 -68 -3 -78C-1 -80 0 -78 -1 -74C-5 -60 -6 -48 -5 -34C-5 -29 -10 -29 -11 -34Z" fill={paint.treeLit} />
    </G>
  );
}

function RoundTree({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${h / 100})`}>
      <Path d="M-4 0C-2 -14 -2 -26 -3 -40H5C4 -26 4 -12 6 0Z" fill={paint.trunk} />
      <Path d="M-6 -30C-26 -27 -42 -38 -40 -54C-39 -66 -30 -72 -24 -73C-22 -90 -8 -101 6 -99C20 -97 30 -86 30 -74C42 -70 46 -58 41 -47C35 -33 14 -28 -6 -30Z" fill={paint.tree} />
      <Path d="M6 -99C20 -97 30 -86 30 -74C42 -70 46 -58 41 -47C35 -33 14 -28 -6 -30C18 -38 28 -66 6 -99Z" fill={paint.treeDeep} />
      <Path d="M-30 -56C-28 -65 -20 -66 -15 -66C-14 -78 -8 -87 -1 -88C4 -88 4 -84 0 -82C-6 -78 -7 -69 -8 -61C-15 -61 -22 -58 -24 -52C-26 -48 -31 -51 -30 -56Z" fill={paint.treeLit} />
    </G>
  );
}

function Cottage({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${h / 60})`}>
      <Path d="M20 -58L29 -57L28 -38H20Z" fill={paint.wallShade} />
      <Path d="M-26 -31L-25 0C-8 2 16 2 33 0L34 -31L10 -50Z" fill={paint.wall} />
      <Path d="M10 -50L34 -31L33 0C28 0.6 22 1 16 1.2L16 -34Z" fill={paint.wallShade} />
      <Path d="M-33 -28C-26 -38 -18 -48 -12 -56L16 -56L20 -34C10 -30 -20 -26 -33 -28Z" fill={paint.roof} />
      <Path d="M16 -56C24 -48 33 -38 40 -29C36 -26 32 -26 30 -28L16 -42Z" fill={paint.roofShade} />
      <Path d="M-17 -20H-6L-6 -9H-17Z" fill={paint.window} />
      <Path d="M1 0.8L1 -15C1 -21 11 -21 11 -15L11 1Z" fill={paint.door} />
    </G>
  );
}

/** `bare` leaves the trees and the cottage out, where words sit right over the hills. */
function Hills({ bare }: { bare: boolean }) {
  return (
    <G>
      <Path d={HILLS.far} fill={paint.hillMist} />
      <Path d={HILLS.farLit} fill={paint.hillMistLit} />
      <Path d={HILLS.mid} fill={paint.hillFar} />
      <Path d={HILLS.midLit} fill={paint.hillFarLit} />
      {bare ? null : FAR_TREES.map(([x, y, h]) => <Poplar key={x} x={x} y={y} h={h} />)}
      <Path d={HILLS.near} fill={paint.hillMid} />
      <Path d={HILLS.nearLit} fill={paint.hillMidLit} />
      {bare ? null : (
        <G>
          <Path d="M539 481C533 487 548 491 562 496C578 501 572 510 552 520L590 530C612 516 604 502 584 495C566 489 552 487 549 481Z" fill={paint.path} />
          <RoundTree x={570} y={477} h={34} />
          <Cottage x={540} y={482} h={30} />
          <RoundTree x={514} y={490} h={24} />
          <Poplar x={236} y={476} h={42} />
          <Poplar x={250} y={480} h={32} />
          <RoundTree x={214} y={474} h={30} />
          <RoundTree x={118} y={482} h={36} />
          <Poplar x={664} y={474} h={44} />
        </G>
      )}
      <Path d={HILLS.front} fill={paint.hillNear} />
      <Path d={HILLS.frontLit} fill={paint.hillNearLit} />
      <Path d={HILLS.furrows} fill={paint.hillRow} opacity={0.42} />
      {FLOWERS.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill={x % 3 ? paint.wall : paint.window} />)}
    </G>
  );
}

const styles = StyleSheet.create({
  sky: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: 0 },
});
