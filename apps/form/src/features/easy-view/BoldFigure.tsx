// The exercise figure for Big view. Same rig, clips and clock as the standard figure; only the drawing changes: dark
// colours on a light field, thick pale cuts between limbs, the weight in the hands, and one word that says which way to
// move right now. With Reduce Motion on it becomes two still poses, 1 then 2, so the movement is still explained.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { mixPoses, sampleClip, type CompiledClip, type FigureMovement } from '../shared/figure/clip';
import { celebrateTargetFor, clipForMovement, standingClip } from '../shared/figure/exercises';
import { clampAngles, contactPoint, JOINTS, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig, type PaperTone } from '../shared/figure/rig';
import { useReduceMotion } from '../shared/motionProvider';
import { ez, ezFigure, ezOpacity, ezSize } from './easytokens';
import { EzIcon } from './EzIcon';
import { Say, useEasyScale } from './Say';

type Held = 'cup' | 'one' | 'two' | 'none';
/** What each demo shows: its clip, the key where the movement turns, a word for each half, and what is in the hands. */
type Demo = { movement: FigureMovement; turn: number; words: readonly [string, string]; held: Held; /** Rig units: empty rows above it, and the columns both poses and the weight stay inside. */ room: number; span: readonly [number, number] };
export const DEMOS: Record<string, Demo> = {
  squat: { movement: 'squat', turn: 2, words: ['Down', 'Up'], held: 'cup', room: 40, span: [66, 176] },
  press: { movement: 'press', turn: 2, words: ['Lower', 'Push'], held: 'two', room: 96, span: [26, 202] },
  row: { movement: 'row', turn: 1, words: ['Lower', 'Pull'], held: 'one', room: 58, span: [62, 178] },
  hinge: { movement: 'hinge', turn: 2, words: ['Down', 'Stand'], held: 'two', room: 40, span: [78, 190] },
  calf: { movement: 'calf', turn: 2, words: ['Lower', 'Rise'], held: 'none', room: 30, span: [84, 154] },
};
const TONE: Record<PaperTone, string> = { skin: ezFigure.skin, shirt: ezFigure.shirt, trousers: ezFigure.trousers, shoe: ezFigure.shoe };
const CUT = 2.6;
const HAND_NEAR = 5;
const HAND_FAR = 8;
const PALM = [0, 7] as const;
/** A weight held at the chest: arms folded up, moving with the body. Degrees, by joint. */
const CUPPED = { shoulderNear: 42, elbowNear: 118, shoulderFar: 36, elbowFar: 122 } as const;
const CUPPED_AT = (Object.keys(CUPPED) as (keyof typeof CUPPED)[]).map((joint) => [JOINTS.indexOf(joint), CUPPED[joint]] as const);
const SETTLE = { stiffness: 260, damping: 16, mass: 1, reduceMotion: ReduceMotion.Never } as const;
const LINEAR = { easing: Easing.linear, reduceMotion: ReduceMotion.Never } as const;
/** Seconds of the celebration's small bounce, up and down. */
const BOUNCE_MS = 520;
const BOUNCE = 9;

const hold = (angles: number[], held: Held) => {
  'worklet';
  if (held === 'cup') for (let i = 0; i < CUPPED_AT.length; i += 1) angles[CUPPED_AT[i][0]] = CUPPED_AT[i][1];
  return angles;
};

/** When, in one loop, the figure is on its way to the turn rather than back from it. */
function outward(clip: CompiledClip, turn: number) {
  let time = clip.holds[0] / 2;
  const start = time;
  time = clip.holds[0];
  for (let key = 0; key < turn; key += 1) time += clip.travels[key] + (key + 1 < turn ? clip.holds[key + 1] : clip.holds[turn] / 2);
  return [start / clip.cycleMs, time / clip.cycleMs] as const;
}

type FigureProps = { move: string; width: number; height: number; state?: 'demo' | 'start' | 'turn' | 'cheer'; /** 0 to 1 through one repetition, for `demo`. */ clock?: SharedValue<number>; mat?: string; testID?: string };

/** The drawing alone. It fits inside `width` by `height` and stands on the bottom edge. */
export function BoldFigure({ move, width, height, state = 'demo', clock, mat, testID }: FigureProps) {
  const demo = DEMOS[move] ?? DEMOS.squat;
  const clip = state === 'cheer' ? standingClip : clipForMovement(demo.movement);
  const cheering = state === 'cheer';
  const top = cheering ? 0 : demo.room;
  const [left, right] = cheering ? CHEER_SPAN : demo.span;
  const tall = RIG_BOX.height - top;
  const scale = Math.min(height / tall, width / (right - left));
  const cheer = useSharedValue(0);
  const lift = useSharedValue(0);
  const held = state === 'cheer' ? 'none' : demo.held;
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    if (state !== 'cheer') return undefined;
    if (reduceMotion) { cheer.value = 1; return undefined; }
    cheer.value = 0;
    cheer.value = withSpring(1, SETTLE);
    const eased = { duration: BOUNCE_MS / 2, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never } as const;
    lift.value = withRepeat(withSequence(withTiming(1, eased), withTiming(0, { ...eased, easing: Easing.in(Easing.quad) })), 5, false);
    return () => { cancelAnimation(cheer); cancelAnimation(lift); };
  }, [state, reduceMotion, cheer, lift]);
  const start = clip.keys[clip.stillIndex];
  const finish = celebrateTargetFor(start);
  const turn = clip.keys[Math.min(demo.turn, clip.keys.length - 1)];
  const solved = useDerivedValue(() => {
    let angles = state === 'demo' ? sampleClip(clip, clock ? clock.value : 0) : state === 'turn' ? turn.slice() : state === 'cheer' ? mixPoses(start, finish, cheer.value) : start.slice();
    angles = hold(angles, held);
    const out = solveRig(clampAngles(angles), clip.anchor, clip.at);
    if (lift.value > 0) for (let i = 1; i < out.length; i += 3) out[i] -= lift.value * BOUNCE;
    return out;
  });
  const canvas = { width: (right - left) * scale, height: tall * scale };
  const whole = { width: RIG_BOX.width * scale, height: RIG_BOX.height * scale };
  return (
    <View testID={testID} pointerEvents="none" style={[canvas, s.canvas]}>
      <View style={[s.lift, whole, { top: -top * scale, left: -left * scale }]}>
        {mat ? (
          <Svg {...whole} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`} style={StyleSheet.absoluteFill}>
            <Ellipse cx={(left + right) / 2} cy={230} rx={Math.min(cheering ? 96 : (right - left) / 2, width / scale / 2)} ry={9} fill={mat} />
          </Svg>
        ) : null}
        {held === 'two' ? <Weight part={HAND_FAR} solved={solved} scale={scale} /> : null}
        {RIG_PAINT_ORDER.map((index) => <Card key={RIG_PARTS[index].id} index={index} solved={solved} scale={scale} />)}
        {held === 'none' ? null : <Weight part={HAND_NEAR} solved={solved} scale={scale} upright={held === 'cup'} />}
      </View>
    </View>
  );
}
const CHEER_SPAN = [70, 160] as const;

function Card({ index, solved, scale }: { index: number; solved: SharedValue<number[]>; scale: number }) {
  const part = RIG_PARTS[index];
  const [px, py] = part.pivot;
  const { reach } = part;
  const motion = useAnimatedStyle(() => {
    const frame = solved.value;
    return { transform: [{ translateX: (frame[index * 3] - px) * scale }, { translateY: (frame[index * 3 + 1] - py) * scale }, { rotate: `${frame[index * 3 + 2]}deg` }] };
  });
  const box = reach * 2 * scale;
  return (
    <Reanimated.View style={[s.piece, { left: (px - reach) * scale, top: (py - reach) * scale, width: box, height: box }, motion]}>
      <Svg width={box} height={box} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
        <Path d={part.path} fill={TONE[part.tone]} stroke={ezFigure.edge} strokeWidth={CUT} strokeLinejoin="round" />
        {part.id === 'head' ? <Path d={HAIR} fill={ezFigure.trousers} /> : null}
      </Svg>
    </Reanimated.View>
  );
}
/** A cap of hair, so the head still reads as a head facing right when everything else is blurred. */
const HAIR = 'M-10.5 -68 C-13 -82 2 -86 11 -78 C12.5 -76 12.8 -74 12.4 -72.5 C6 -75 0 -74 -3 -70 C-4 -66 -5 -62 -7 -60.5 C-9 -62.5 -10 -65 -10.5 -68 Z';
const WEIGHT_BOX = 44;

/** A dumbbell in the hand: on its end when it is held at the chest, seen from its end everywhere else. */
function Weight({ part, solved, scale, upright = false }: { part: number; solved: SharedValue<number[]>; scale: number; upright?: boolean }) {
  const motion = useAnimatedStyle(() => {
    const [x, y] = contactPoint(solved.value, part, PALM);
    return { transform: [{ translateX: (x - WEIGHT_BOX / 2) * scale }, { translateY: (y - WEIGHT_BOX / 2) * scale }] };
  });
  const box = WEIGHT_BOX * scale;
  return (
    <Reanimated.View style={[s.piece, s.corner, { width: box, height: box }, motion]}>
      <Svg width={box} height={box} viewBox={`0 0 ${WEIGHT_BOX} ${WEIGHT_BOX}`}>
        {upright ? (
          <G stroke={ezFigure.edge} strokeWidth={CUT}>
            <Rect x={18.5} y={12} width={7} height={20} fill={ezFigure.weight} />
            <Rect x={10} y={4} width={24} height={13} rx={5} fill={ezFigure.weight} />
            <Rect x={10} y={27} width={24} height={13} rx={5} fill={ezFigure.weight} />
          </G>
        ) : (
          <G stroke={ezFigure.edge} strokeWidth={CUT}>
            <Path d="M15 9 H29 L36 16 V28 L29 35 H15 L8 28 V16 Z" fill={ezFigure.weight} strokeLinejoin="round" />
            <Circle cx={22} cy={22} r={4} fill={ezFigure.edge} />
          </G>
        )}
      </Svg>
    </Reanimated.View>
  );
}

/**
 * How to do the movement: the figure, and one word for the half of the movement it is in. It fills the room it is given.
 * A tap anywhere on it pauses or plays.
 */
export function HowTo({ move, mat, minHeight = ezSize.figureMin, field = ez.paper }: { move: string; mat?: string; minHeight?: number; field?: string }) {
  const reduceMotion = useReduceMotion();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const demo = DEMOS[move] ?? DEMOS.squat;
  const height = Math.min(room.height, ezSize.figureMax);
  // Two poses go side by side or one above the other, whichever draws them larger: a floor press is wide, a squat is tall.
  const across = demo.span[1] - demo.span[0];
  const up = RIG_BOX.height - demo.room;
  const badge = ezSize.icon + ezSize.gap;
  const beside = { width: room.width / 2 - badge - ezSize.tight, height };
  const above = { width: room.width - 2 * badge, height: height / 2 - ezSize.tight };
  const scaleOf = (box: { width: number; height: number }) => Math.min(box.height / up, box.width / across);
  const stacked = scaleOf(above) > scaleOf(beside);
  const pose = stacked ? above : beside;
  return (
    <View testID="ez-how-to" accessibilityLabel={`How to do it: ${demo.words[0].toLowerCase()}, then ${demo.words[1].toLowerCase()}.`} style={[s.howTo, { minHeight }]}
      onLayout={({ nativeEvent: { layout } }) => setRoom({ width: layout.width, height: layout.height })}>
      {room.height === 0 ? null : reduceMotion ? (
        <View style={[s.pair, stacked && s.stacked]}>
          {(['start', 'turn'] as const).map((state, index) => (
            <View key={state} style={s.pose}>
              <View style={s.number}><Say role="label" tone="white">{String(index + 1)}</Say></View>
              <BoldFigure move={move} state={state} {...pose} mat={mat} />
            </View>
          ))}
        </View>
      ) : <MovingFigure move={move} width={room.width} height={height} mat={mat} field={field} />}
    </View>
  );
}

/** Rig units across: wider than this and the figure fills the width. */
const WIDE_SPAN = 114;
/** How far up a standing figure its word sits, as a share of its height. */
const WORD_LEVEL = 0.72;
/** Line height of the word, with a little over. */
const WORD_ROOM = 1.3;
const TOP = { top: ezSize.gap } as const;
function MovingFigure({ move, width, height, mat, field }: { move: string; width: number; height: number; mat?: string; field: string }) {
  const demo = DEMOS[move] ?? DEMOS.squat;
  const clip = clipForMovement(demo.movement);
  const [from, to] = outward(clip, demo.turn);
  // The word stands beside the head. Lying down or bent over, there is no room beside it, so it goes above.
  const [left, right] = demo.span;
  const tall = RIG_BOX.height - demo.room;
  const { size } = useEasyScale();
  const level = tall * Math.min(height / tall, width / (right - left)) * WORD_LEVEL;
  // Where the drawing is short and the text is set very large, a word at head height would lose its top.
  const wordAt = right - left < WIDE_SPAN && level + size('heading') * WORD_ROOM < height ? { bottom: level } : TOP;
  const [playing, setPlaying] = useState(true);
  // One clock drives the body and the word, so they can never disagree.
  const clock = useSharedValue(0);
  useEffect(() => { clock.value = 0; }, [clip, clock]);
  useEffect(() => {
    if (!playing) return undefined;
    const at = clock.value - Math.floor(clock.value);
    clock.value = at;
    clock.value = withSequence(withTiming(1, { ...LINEAR, duration: (1 - at) * clip.cycleMs }), withRepeat(withTiming(2, { ...LINEAR, duration: clip.cycleMs }), -1, false));
    return () => cancelAnimation(clock);
  }, [playing, clip, clock]);
  const going = (value: number) => { 'worklet'; const at = value - Math.floor(value); return at >= from && at < to; };
  const first = useAnimatedStyle(() => ({ opacity: going(clock.value) ? 1 : 0 }));
  const second = useAnimatedStyle(() => ({ opacity: going(clock.value) ? 0 : 1 }));
  return (
    <Pressable testID="ez-figure" accessibilityRole="button" accessibilityLabel={playing ? 'Pause the exercise' : 'Play the exercise'} onPress={() => setPlaying(!playing)} style={s.moving}>
      <BoldFigure move={move} width={width} height={height} mat={mat} clock={clock} />
      <View style={[s.words, wordAt]} pointerEvents="none">
        <Reanimated.View style={[s.word, { backgroundColor: field }, first]}><Say role="heading">{demo.words[0]}</Say></Reanimated.View>
        <Reanimated.View style={[s.word, s.over, { backgroundColor: field }, second]}><Say role="heading">{demo.words[1]}</Say></Reanimated.View>
      </View>
      <View style={s.pause} pointerEvents="none"><EzIcon name={playing ? 'pause' : 'play'} size={ezSize.icon} /><Say role="label">{playing ? 'Pause' : 'Play'}</Say></View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  canvas: { overflow: 'visible' },
  lift: { position: 'absolute' },
  piece: { position: 'absolute' },
  corner: { left: 0, top: 0 },
  howTo: { overflow: 'hidden', flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  moving: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  pair: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' },
  stacked: { flexDirection: 'column', alignItems: 'center', gap: ezSize.gap },
  pose: { flexDirection: 'row' },
  number: { width: ezSize.icon + ezSize.gap, height: ezSize.icon + ezSize.gap, borderRadius: ezSize.capsule, backgroundColor: ez.ink, alignItems: 'center', justifyContent: 'center' },
  words: { position: 'absolute', left: 0, opacity: ezOpacity.on },
  word: { borderRadius: ezSize.capsule },
  over: { position: 'absolute', left: 0, top: 0 },
  /** The same corner for every movement, clear of feet, mat and weights. */
  pause: { position: 'absolute', right: 0, top: 0, minHeight: ezSize.target, flexDirection: 'row', alignItems: 'center', gap: ezSize.tight },
});
