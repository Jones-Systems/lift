// The cast: five friends who stay through the whole first run. A Person is a small stack of still SVG layers
// (body, head, face, eyes, arms); only the Views around them move. Faces is the same art as a tiny group portrait.
import { memo, useEffect, useId, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import { motion } from '../tokens';
import { Body, Eyes, eyeLine, Face, FoldedArms, ForeArm, HairBack, Head, RestingHand, UpperArm, type Mood, type PersonId } from './castArt';
import { arms, box, foldHidden, foldLine, foldShoulder, frames, gazeShift, headPivot, joints, life, limb, order, portrait, reach, waveSwing } from './cast.tokens';

export type { PersonId } from './castArt';
export type Pose = 'rest' | 'lean' | 'wave' | 'cheer' | 'hug';
export type Gaze = 'front' | 'left' | 'right' | 'down';
export type Side = 'left' | 'right';

/** width / height of a Person box */
export const personRatio: number = box.w / box.h;

export type PersonProps = {
  id: PersonId;
  height: number;
  pose?: Pose;
  gaze?: Gaze;
  still?: boolean;
  testID?: string;
  /** Units the head sinks towards the folded arms when leaning. */
  dip?: number;
  /** Which arm waves or reaches round a friend. */
  side?: Side;
  /** A friend's hand on this person's shoulder. */
  heldBy?: PersonId;
  heldSide?: Side;
  /** Extra head tilt in degrees. */
  tilt?: number;
  /** Counts up; each step plays one small reaction. */
  nod?: number;
  /** Let the drawing run on below the waist, for a page edge that crops it. */
  bleed?: boolean;
  /** Raise arms straight up instead of out. */
  high?: boolean;
  /** Hand in hand with this friend: the raised arm meets theirs. `holds` draws both hands. */
  join?: PersonId;
  holds?: boolean;
  /** Which way the others are, for a small lean when something is chosen. */
  toward?: Side;
  /** Standing close between others: a smaller lean. */
  close?: boolean;
  mood?: Mood;
};

type Frame = readonly [number, number, number, number];
const fill = StyleSheet.absoluteFill;

/** One still SVG placed in person units. */
function Layer({ k, at, children }: { k: number; at: Frame; children: ReactNode }) {
  const [x, y, w, h] = at;
  return (
    <Svg width={w * k} height={h * k} viewBox={`${x} ${y} ${w} ${h}`} style={{ position: 'absolute', left: x * k, top: y * k }}>
      {children}
    </Svg>
  );
}

function useUid() {
  return `p${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

type ArmProps = { id: PersonId; k: number; side: Side; up: SharedValue<number>; bend: SharedValue<number>; clasp?: PersonId };
/** Two joints: shoulder and elbow. The right arm is the left one mirrored about the middle of the box. */
function Arm({ id, k, side, up, bend, clasp }: ArmProps) {
  const uid = useUid();
  const j = joints[id];
  const size = k * j.arm;
  const shoulder = useAnimatedStyle(() => ({ transform: [{ rotate: `${up.value}deg` }] }));
  const elbow = useAnimatedStyle(() => ({ transform: [{ rotate: `${bend.value}deg` }] }));
  const joint = { position: 'absolute', left: 0, top: 0, width: 0, height: 0 } as const;
  return (
    <View style={[fill, side === 'right' && { transform: [{ scaleX: -1 }] }]}>
      <View style={[joint, { left: j.x * k, top: j.y * k }]}>
        <Animated.View style={[joint, shoulder]}>
          <View style={[joint, { top: limb.upper * size }]}>
            <Animated.View style={[joint, elbow]}>
              <Layer k={size} at={frames.fore}><ForeArm id={id} uid={`${uid}f`} band={side === 'right'} clasp={clasp} /></Layer>
            </Animated.View>
          </View>
          <Layer k={size} at={frames.upper}><UpperArm id={id} uid={`${uid}u`} /></Layer>
        </Animated.View>
      </View>
    </View>
  );
}

export const Person = memo(function Person({
  id, height, pose = 'rest', gaze = 'front', still = false, testID, dip = 0, side = 'right', heldBy, heldSide = 'left', tilt = 0, nod = 0, bleed = false, high = false, join, holds = false, toward = 'right', close = false, mood,
}: PersonProps) {
  const uid = useUid();
  const k = height / box.h;
  const width = box.w * k;
  const beat = order[id];
  const [glad, setGlad] = useState(false);
  const shownMood: Mood = mood === 'kind' ? mood : glad ? 'joy' : mood ?? (pose === 'cheer' ? 'joy' : 'smile');
  const lean = pose === 'lean';
  const armFor = (which: Side) => {
    if (lean) return arms.tuck;
    if (pose === 'rest' || (pose !== 'cheer' && side !== which)) return arms.rest;
    if (join) return arms.join;
    return high && pose !== 'hug' ? arms.high : arms[pose];
  };
  const left = armFor('left');
  const right = armFor('right');
  const look = gazeShift[gaze];
  const sink = dip;

  const leftUp = useSharedValue<number>(left.up);
  const leftBend = useSharedValue<number>(left.bend);
  const rightUp = useSharedValue<number>(right.up);
  const rightBend = useSharedValue<number>(right.bend);
  const fold = useSharedValue(lean ? 0 : foldHidden);
  const drop = useSharedValue(sink);
  const turn = useSharedValue<number>(look.turn + tilt);
  const faceX = useSharedValue<number>(look.x);
  const faceY = useSharedValue<number>(look.y);
  const lids = useSharedValue(1);
  const breath = useSharedValue(0);
  const bob = useSharedValue(0);
  const sway = useSharedValue(0);

  // Free arms are drawn only while they are not folded, folded arms only while leaning.
  const [free, setFree] = useState(!lean);
  const [folded, setFolded] = useState(lean);
  if (!lean && !free) setFree(true);
  if (lean && !folded) setFolded(true);
  useEffect(() => {
    const timer = setTimeout(() => { setFree(!lean); setFolded(lean); }, still ? 0 : life.settle);
    return () => clearTimeout(timer);
  }, [lean, still]);

  useEffect(() => {
    const go = (value: SharedValue<number>, to: number) => {
      value.value = still ? to : withSpring(to, motion.lean);
    };
    go(fold, lean ? 0 : foldHidden); go(drop, sink);
    const arm = (up: SharedValue<number>, bend: SharedValue<number>, to: { up: number; bend: number }, waves: boolean) => {
      const wasUp = up.value > 90;
      const isUp = to.up > 90;
      if (still) { up.value = to.up; bend.value = to.bend; return; }
      if (waves) {
        const swing = (by: number) => withTiming(to.bend + by, { duration: life.wave });
        up.value = withDelay(life.foldUp, withSpring(to.up, motion.lean));
        bend.value = withSequence(
          withTiming(life.foldAngle - up.value, { duration: life.foldUp }), withSpring(to.bend, motion.hand),
          swing(waveSwing), swing(-waveSwing), swing(waveSwing), swing(-waveSwing), withSpring(to.bend, motion.lean),
        );
      } else if (isUp && !wasUp) {
        // Hands that meet arrive together, without passing each other.
        const rise = (value: number) => (join ? withTiming(value, { duration: life.meet, easing: Easing.out(Easing.cubic) }) : withSpring(value, motion.lean));
        up.value = withDelay(life.foldUp, rise(to.up));
        bend.value = withSequence(withTiming(life.foldAngle - up.value, { duration: life.foldUp }), rise(to.bend));
      } else if (wasUp && !isUp) {
        up.value = withTiming(to.up, { duration: life.lower });
        bend.value = withSequence(withTiming(life.foldAngle - to.up, { duration: life.lower }), withSpring(to.bend, motion.hand));
      } else { up.value = withSpring(to.up, motion.lean); bend.value = withSpring(to.bend, motion.lean); }
    };
    arm(leftUp, leftBend, { up: left.up, bend: left.bend }, pose === 'wave' && side === 'left' && !join);
    arm(rightUp, rightBend, { up: right.up, bend: right.bend }, pose === 'wave' && side === 'right' && !join);
  }, [pose, side, sink, lean, still, join, left.up, left.bend, right.up, right.bend, leftUp, leftBend, rightUp, rightBend, fold, drop]);

  useEffect(() => {
    turn.value = still ? look.turn + tilt : withSpring(look.turn + tilt, motion.lean);
    faceX.value = still ? look.x : withSpring(look.x, motion.lean);
    faceY.value = still ? look.y : withSpring(look.y, motion.lean);
  }, [look, tilt, still, turn, faceX, faceY]);

  useEffect(() => {
    if (still) {
      cancelAnimation(lids); cancelAnimation(breath);
      lids.value = 1; breath.value = 0;
      return undefined;
    }
    const wait = life.blinkEvery + beat * life.blinkSpread;
    lids.value = withDelay(beat * life.blinkSpread, withRepeat(withSequence(
      withDelay(wait, withTiming(0.08, { duration: life.blinkShut })), withTiming(1, { duration: life.blinkOpen }),
    ), -1));
    breath.value = withDelay(beat * life.settle, withRepeat(withTiming(1, { duration: life.breath + beat * life.nod }), -1, true));
    return () => { cancelAnimation(lids); cancelAnimation(breath); };
  }, [still, beat, lids, breath]);

  useEffect(() => {
    if (!nod || still) return undefined;
    const way = toward === 'right' ? 1 : -1;
    sway.value = withSequence(withTiming(way, { duration: life.nod * 1.4 }), withDelay(life.nod, withSpring(0, motion.lean)));
    bob.value = withSequence(withTiming(1, { duration: life.nod }), withTiming(0, { duration: life.nod }), withTiming(0.8, { duration: life.nod }), withSpring(0, motion.lean));
    setGlad(true);
    const timer = setTimeout(() => setGlad(false), life.glad);
    return () => { clearTimeout(timer); setGlad(false); };
    // Only a new nod starts a reaction.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nod]);

  const swayBy = close ? life.swayBeside : life.sway;
  const cockBy = close ? life.cockBeside : life.cock;
  const footing = { transformOrigin: [headPivot.x * k, foldLine * k, 0] };
  const wholeStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value * swayBy}deg` }] }));
  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (drop.value * 0.58 - breath.value * life.breathLift * 0.6) * k }] }));
  const headStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (drop.value - breath.value * life.breathLift + bob.value * life.nodDip) * k }, { rotate: `${turn.value + sway.value * cockBy}deg` }],
  }));
  const faceStyle = useAnimatedStyle(() => ({ transform: [{ translateX: faceX.value * k }, { translateY: (faceY.value + bob.value * life.nodDip * 0.6) * k }] }));
  const lidStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: lids.value }] }));
  const foldStyle = useAnimatedStyle(() => ({ transform: [{ translateY: fold.value * k }] }));

  const pivot = { transformOrigin: [headPivot.x * k, headPivot.y * k, 0] };
  const lidPivot = { transformOrigin: [headPivot.x * k, eyeLine(id) * k, 0] };
  const crop = {
    position: 'absolute', overflow: 'hidden', left: -width * reach.side, right: -width * reach.side,
    top: -height * reach.top, bottom: bleed ? -height * reach.bleed : 0,
  } as const;
  const inner = { position: 'absolute', left: width * reach.side, top: height * reach.top, width, height } as const;
  // The folded arms may be mirrored, so the hand's side is mirrored back with them.
  const handSide: Side = lean && side === 'left' ? (heldSide === 'left' ? 'right' : 'left') : heldSide;
  const hand = (here: boolean, at: { x: number; y: number }) => here && heldBy && (
    <View style={[fill, handSide === 'right' && { transform: [{ scaleX: -1 }] }]}>
      <View style={{ position: 'absolute', left: at.x * k, top: at.y * k }}><Layer k={k} at={frames.hand}><RestingHand id={heldBy} /></Layer></View>
    </View>
  );
  return (
    <View testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width, height }}>
      <View style={crop}>
        <View style={inner}>
          <Animated.View style={[fill, footing, wholeStyle]}>
            {id === 'coral' && (
              <Animated.View style={[fill, pivot, headStyle]}><Layer k={k} at={frames.back}><HairBack id={id} uid={uid} /></Layer></Animated.View>
            )}
            <Animated.View style={[fill, bodyStyle]}>
              <Layer k={k} at={frames.body}><Body id={id} uid={`${uid}b`} /></Layer>
              {free && <Arm id={id} k={k} side="left" up={leftUp} bend={leftBend} clasp={holds && side === 'left' ? join : undefined} />}
              {free && <Arm id={id} k={k} side="right" up={rightUp} bend={rightBend} clasp={holds && side === 'right' ? join : undefined} />}
              {hand(!lean, joints[id])}
            </Animated.View>
            <Animated.View style={[fill, pivot, headStyle]}>
              <Layer k={k} at={frames.head}><Head id={id} uid={`${uid}h`} /></Layer>
              <Animated.View style={[fill, faceStyle]}>
                <Layer k={k} at={frames.face}><Face id={id} uid={`${uid}f`} mood={shownMood} /></Layer>
                <Animated.View style={[fill, lidPivot, lidStyle]}>
                  <Layer k={k} at={frames.eyes}><Eyes id={id} mood={shownMood} /></Layer>
                </Animated.View>
              </Animated.View>
            </Animated.View>
            {folded && (
              <Animated.View style={[fill, side === 'left' && { transform: [{ scaleX: -1 }] }]}>
                <Animated.View style={[fill, foldStyle]}>
                  <Layer k={k} at={frames.fold}><FoldedArms id={id} uid={`${uid}a`} /></Layer>
                  {hand(lean, foldShoulder)}
                </Animated.View>
              </Animated.View>
            )}
          </Animated.View>
        </View>
      </View>
    </View>
  );
});

/** Friends close together, as in a photo. No frame: each bust ends in a soft curve. */
export const Faces = memo(function Faces({ ids, size }: { ids: readonly PersonId[]; size: number }) {
  const uid = useUid();
  const many = ids.length > 2;
  const step = many ? portrait.tight : portrait.step;
  const height = portrait.h + (many ? portrait.raise : 0);
  const k = size / height;
  const span = portrait.w + step * Math.max(0, ids.length - 1);
  const placed = ids.map((id, i) => ({ id, x: i * step - portrait.x, back: many && i % 2 === 1 }));
  const ordered = [...placed.filter((one) => one.back), ...placed.filter((one) => !one.back)];
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: span * k, height: size }}>
      <Svg width={span * k} height={size} viewBox={`0 0 ${span} ${height}`}>
        <Defs>
          <ClipPath id={`${uid}bust`}><Path d="M-40 -40H280V150C280 176 200 226 120 226C40 226 -40 176 -40 150Z" /></ClipPath>
        </Defs>
        {ordered.map(({ id, x, back }) => (
          <G key={id} transform={`translate(${x} ${back ? 0 : height - portrait.h})`}>
            <G clipPath={`url(#${uid}bust)`}>
              <HairBack id={id} uid={uid} />
              <Body id={id} uid={`${uid}${id}b`} />
              <Head id={id} uid={`${uid}${id}h`} />
              <Face id={id} uid={`${uid}${id}f`} mood="smile" />
              <Eyes id={id} mood="smile" />
            </G>
          </G>
        ))}
      </Svg>
    </View>
  );
});
