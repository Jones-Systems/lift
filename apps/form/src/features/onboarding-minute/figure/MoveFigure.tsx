// The exerciser: one capable person, seventeen exercises. Each limb is its own small drawing in a view that
// is only ever moved and turned, so a frame never redraws a path. Seen from the side; she cannot be turned round.
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import type { MoveArt } from '../model';
import { SCENES, type Place, type Tool } from './clips';
import { FIELDS, HELD, mixPose, PARTS, samplePose, solve, solveHeld, type Part } from './rig';
import { art, path, paint, settleMs, steam, tether, type Art, type Cut } from './tokens';

/** She is a flat drawing: there is no other side to show. */
export const MOVE_TURNS = false;

export type MoveFigureProps = {
  art: MoveArt;
  size: number;
  playing: boolean;
  still: boolean;
  /** Soft floor, or the mat for exercises lying down. */
  ground?: boolean;
  /** What she uses, when the exercise allows a choice: a towel in place of the band, a kettlebell in place of a dumbbell. */
  tool?: Tool;
  /** Where she is: the kitchen, a gym or the park. Only the furniture changes. */
  place?: Place;
  /** The older way to say `place="out"`. */
  outdoors?: boolean;
  /** Holds one moment of the loop, 0..1. For looking at the drawings. */
  moment?: number;
};

/** Longest run of the clock before it is wound again: far longer than anyone watches. */
const RUN = 2000;
const TURN = Math.PI * 2;

export function MoveFigure({ art: move, size, playing, still, ground = true, tool, place, outdoors = false, moment }: MoveFigureProps) {
  const scene = SCENES[move === 'seated-pull' && tool === 'towel' ? 'towel-pull' : move];
  const { clip } = scene;
  const [left, span, below] = scene.view;
  const scale = size / span;
  const clock = useSharedValue(clip.stillAt);
  const live = useSharedValue(0);
  const running = playing && !still && moment === undefined;

  useEffect(() => {
    if (running) {
      if (live.value === 0) clock.value = clip.stillAt;
      const from = clock.value;
      clock.value = withTiming(from + RUN, { duration: clip.ms * RUN, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
      live.value = withTiming(1, { duration: settleMs, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never });
    } else {
      cancelAnimation(clock);
      live.value = still ? 0 : withTiming(0, { duration: settleMs, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
    }
    return () => { cancelAnimation(clock); cancelAnimation(live); };
  }, [running, still, clip, clock, live]);

  const load = scene.load && { ...scene.load, tool: tool === 'dumbbell' || tool === 'kettlebell' ? tool : scene.load.tool };
  const upright = load?.hold === 'chest' && load.tool === 'dumbbell';
  const solved = useDerivedValue(() => {
    const t = moment ?? clock.value, amount = moment === undefined ? live.value : 1;
    const rest = samplePose(clip, clip.stillAt);
    const pose = amount === 0 ? rest : amount === 1 ? samplePose(clip, t) : mixPose(rest, samplePose(clip, t), amount);
    let bob = 0, breath = 0, blink = 0;
    if (amount > 0) {
      const before = samplePose(clip, t - 0.035);
      bob = Math.max(-3, Math.min(3, (before[1] - pose[1]) * 0.3 + (before[3] - pose[3]) * 0.2)) * amount;
      breath = Math.sin(t * clip.breaths * TURN) * amount;
      const beat = (t * clip.ms) / 3700;
      const lid = Math.abs((beat - Math.floor(beat)) * 3700 - 1500) / 90;
      blink = lid < 1 ? (1 - lid) * amount : 0;
    }
    const frame = solve(pose, clip, bob, breath, blink);
    return frame.concat(solveHeld(frame, upright, tether.length));
  }, [clip, upright, moment]);

  const weight = !load ? null : load.tool === 'kettlebell' ? art.kettlebell : load.hold === 'front' ? art.dumbbellEnd : art.dumbbell;
  const strap = scene.tether && tether[scene.tether];
  const both = scene.tether === 'band';
  const where = place ?? (outdoors ? 'out' : 'home');
  const props = (where !== 'home' && scene.places?.[where]) || scene.props;
  const mug = props === scene.props ? scene.mug : undefined;
  const frame = { solved, scale, left, floor: span - below };
  const part = (id: Part) => <Piece key={id} {...frame} art={art[id]} index={PARTS.indexOf(id)} squash={id === 'eye'} />;
  const held = (slot: number, drawing: Art) => <Piece {...frame} art={drawing} index={HELD + slot} />;
  const loop = scene.tether === 'towel' ? art.loopTowel : art.loopBand;
  const tail = scene.tether === 'towel' ? art.towelTail : art.bandTail;

  return (
    <View style={{ width: size, height: size, pointerEvents: 'none' }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Backdrop view={scene.view} size={size} cuts={ground ? [...scene.floor, ...props] : props} />
      {clip.walk > 0 && ground ? <Walkway clock={clock} live={live} moment={moment} still={clip.stillAt} walk={clip.walk} left={left} floor={span - below} scale={scale} /> : null}
      {mug ? steam.curls.map((curl) => (
        <Curl key={curl.x} clock={clock} live={live} at={curl.at} ms={clip.ms} x={(mug[0] + curl.x - left) * scale} y={(span - below - mug[1]) * scale} scale={scale} />
      )) : null}
      {part('upperArmFar')}{part('foreArmFar')}
      {load?.hold === 'pair' && weight ? held(1, weight) : null}
      {both ? held(5, tail) : null}
      {part('handFar')}
      {strap && both ? <Strap {...frame} index={HELD + 3} width={strap.width} fill={strap.far} /> : null}
      {part('shinFar')}{part('thighFar')}{part('shoeFar')}
      {part('bun')}{part('head')}{part('eye')}
      {part('seat')}
      {part('shin')}{part('thigh')}{part('shoe')}
      {strap ? <Piece {...frame} art={loop} index={PARTS.indexOf('shoe')} /> : null}
      {part('torso')}
      {strap ? <Strap {...frame} index={HELD + 2} width={strap.width} fill={strap.near} /> : null}
      {strap ? held(4, tail) : null}
      {weight ? held(0, weight) : null}
      {part('upperArm')}{part('foreArm')}{part('hand')}
    </View>
  );
}

type Frame = { solved: SharedValue<number[]>; scale: number; left: number; floor: number };

function Piece({ art: drawing, index, solved, scale, left, floor, squash = false }: Frame & { art: Art; index: number; squash?: boolean }) {
  const { reach } = drawing;
  const box = reach * 2 * scale;
  const moving = useAnimatedStyle(() => {
    const f = solved.value, i = index * FIELDS;
    return {
      transform: [
        { translateX: (f[i] - left) * scale }, { translateY: (floor - f[i + 1]) * scale }, { rotate: `${f[i + 2]}deg` },
        squash ? { scaleY: f[i + 3] } : { scaleX: f[i + 3] },
      ],
    };
  }, [index, left, floor, scale, squash]);
  return (
    <Reanimated.View style={[{ position: 'absolute', left: -reach * scale, top: -reach * scale, width: box, height: box }, moving]}>
      <Drawing cuts={drawing.cuts} width={box} viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`} />
    </Reanimated.View>
  );
}

/** The band or towel between shoe and hand. */
function Strap({ index, solved, scale, left, floor, width, fill }: Frame & { index: number; width: number; fill: string }) {
  const long = tether.length * scale, thick = width * scale;
  const moving = useAnimatedStyle(() => {
    const f = solved.value, i = index * FIELDS;
    return {
      transform: [
        { translateX: (f[i] - left) * scale }, { translateY: (floor - f[i + 1]) * scale }, { rotate: `${f[i + 2]}deg` }, { scaleX: f[i + 3] },
      ],
    };
  }, [index, left, floor, scale]);
  return <Reanimated.View style={[{ position: 'absolute', left: -long / 2, top: -thick / 2, width: long, height: thick, backgroundColor: fill }, moving]} />;
}

function Backdrop({ view, size, cuts }: { view: readonly [number, number, number]; size: number; cuts: readonly Cut[] }) {
  const [left, span, below] = view;
  return (
    <View style={{ position: 'absolute' }}>
      <Drawing cuts={cuts} width={size} viewBox={`${left} ${below - span} ${span} ${span}`} />
    </View>
  );
}

/** Steam off the mug: each curl rises and thins out while she moves, and hangs there when she stops. */
function Curl({ clock, live, at, ms, x, y, scale }: { clock: SharedValue<number>; live: SharedValue<number>; at: number; ms: number; x: number; y: number; scale: number }) {
  const box = art.steam.reach * 2 * scale;
  const moving = useAnimatedStyle(() => {
    const beat = (clock.value * ms) / steam.ms + at, u = beat - Math.floor(beat);
    const go = live.value;
    const shown = Math.sin(Math.PI * u);
    return {
      opacity: steam.still * (at < 0.5 ? 1 - go + go * shown : go * shown),
      transform: [{ translateX: x - box / 2 }, { translateY: y - box / 2 + (steam.from - steam.rise * (u * go + 0.35 * (1 - go))) * scale }, { scaleY: 0.7 + 0.4 * (u * go + 0.5 * (1 - go)) }],
    };
  }, [at, ms, x, y, scale, box]);
  return (
    <Reanimated.View style={[{ position: 'absolute', width: box, height: box }, moving]}>
      <Drawing cuts={art.steam.cuts} width={box} viewBox={`${-art.steam.reach} ${-art.steam.reach} ${art.steam.reach * 2} ${art.steam.reach * 2}`} />
    </Reanimated.View>
  );
}

/** Marks on the floor travel backwards under a walk, so her standing foot stays put on the ground it landed on. */
function Walkway({ clock, live, moment, still, walk, left, floor, scale }: {
  clock: SharedValue<number>; live: SharedValue<number>; moment?: number; still: number; walk: number; left: number; floor: number; scale: number;
}) {
  const marks = useMemo(() => Array.from({ length: Math.ceil(path.width / walk) + 2 }, (_, i) => i * walk), [walk]);
  const moving = useAnimatedStyle(() => {
    const t = moment ?? (live.value === 0 ? still : clock.value);
    return { transform: [{ translateX: -(t - Math.floor(t)) * walk * scale }] };
  }, [moment, still, walk, scale]);
  const height = path.height * scale;
  return (
    <View style={{ position: 'absolute', left: (-path.width / 2 - left + 4) * scale, top: (floor + path.top) * scale, width: path.width * scale, height, borderRadius: height / 2, backgroundColor: paint.floor, overflow: 'hidden' }}>
      <Reanimated.View style={moving}>
        {marks.map((x) => (
          <View key={x} style={{ position: 'absolute', left: x * scale, top: path.markTop * scale, width: path.mark * scale, height: path.markHeight * scale, borderRadius: height, backgroundColor: paint.floor }} />
        ))}
      </Reanimated.View>
    </View>
  );
}

function Drawing({ cuts, width, viewBox }: { cuts: readonly Cut[]; width: number; viewBox: string }) {
  return (
    <Svg width={width} height={width} viewBox={viewBox}>
      {cuts.map((cut, i) => (cut.line
        ? <Path key={i} d={cut.d} fill="none" stroke={cut.fill} strokeWidth={cut.line} strokeLinecap="round" strokeLinejoin="round" />
        : <Path key={i} d={cut.d} fill={cut.fill} />))}
    </Svg>
  );
}
