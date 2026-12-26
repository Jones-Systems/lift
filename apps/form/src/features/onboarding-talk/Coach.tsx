// The coach across the table: one picture, drawn in code (see coachtokens.ts), that fills the whole screen.
// Every moving part is its own small still drawing in a view; motion only changes transforms and opacity, on the
// UI thread. React renders again only when a prop changes. Purely visual, so assistive tech skips all of it.
import { memo, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {
  BRANCH, coachArt, coachMotion as motion, ELBOW, EYES, floorArt, framing, KNUCKLES, LAUGH, MOUTHS, MUG, MUG_FOOT, NECK, POSES, ROOM_DEPTH, SHELF_CLEAR, SHELF_TOP, SILL, SILL_MUG, speech, STAND_DROP, standing, TALL, WRIST,
  type CoachArt, type Layer,
} from './coachtokens';
import { CoachMove } from './Moves';
import { talkLayout, talkMotion, talkPalette, talkStroke, talkType } from './tokens';

export { STAND_DROP };
export type CoachMood = 'warm' | 'listening' | 'thinking' | 'delighted' | 'caring' | 'settled';
export type CoachSceneProps = {
  width: number; height: number;
  /** y of the table edge in points; changing it moves the camera with a spring. */
  horizon: number;
  mood: CoachMood;
  /** Changing this makes the coach speak for `speakMs`. */
  speakKey: string | number; speakMs: number;
  /** Changing this makes the coach nod once: "got it". */
  nodKey: number;
  /** Where the coach looks: -1..1 on each axis (y 1 = down at the table), or null for straight at you. */
  gaze: { x: number; y: number } | null;
  /** Greets with a wave when true (the welcome). */
  waving: boolean;
  /** The coach gets up and leaves, and the table gives way to open floor with a rug; false brings them back to sit. */
  away?: boolean;
  look: 'standard' | 'clear'; reduceMotion: boolean;
};

const NEVER = ReduceMotion.Never;
const ease = Easing.bezier(0.22, 0.8, 0.3, 1);
const swing = Easing.inOut(Easing.sin);
const go = (to: number, duration: number, easing: NonNullable<Parameters<typeof withTiming>[1]>['easing'] = ease) => withTiming(to, { duration, easing, reduceMotion: NEVER });
const SHUT = EYES.indexOf('shut'); const DOWN = EYES.indexOf('down'); const HAPPY = EYES.indexOf(LAUGH.eye); const LAUGHING = MOUTHS.indexOf(LAUGH.mouth);

type Style = ComponentProps<typeof Reanimated.View>['style'];

/** One still drawing, placed by its box in world units inside a group whose origin is (ox, oy). */
const Art = memo(function Art({ layer, u, ox = 0, oy = 0 }: { layer: Layer; u: number; ox?: number; oy?: number }) {
  const [x, y, w, h] = layer.box;
  return (
    <View style={{ position: 'absolute', left: (x - ox) * u, top: (y - oy) * u, width: w * u, height: h * u }}>
      <Svg width={w * u} height={h * u} viewBox={`${x} ${y} ${w} ${h}`}>
        {layer.grads ? (
          <Defs>
            {layer.grads.map((g) => (
              <LinearGradient key={g.id} id={g.id} gradientUnits="userSpaceOnUse" x1={g.from[0]} y1={g.from[1]} x2={g.to[0]} y2={g.to[1]}>
                {g.stops.map(([at, color, alpha]) => <Stop key={at} offset={at} stopColor={color} stopOpacity={alpha} />)}
              </LinearGradient>
            ))}
          </Defs>
        ) : null}
        {layer.shapes.map((s, i) => (
          <Path key={i} d={s.d} fill={s.fill ?? 'none'} fillRule={s.rule ?? 'nonzero'} stroke={s.stroke} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round" opacity={s.o ?? 1} />
        ))}
      </Svg>
    </View>
  );
});

/** A point that turns and scales what hangs on it. It has no size, so transforms pivot on the point itself. */
function Joint({ x = 0, y = 0, style, children }: { x?: number; y?: number; style?: Style; children: ReactNode }) {
  return <Reanimated.View style={[styles.joint, { left: x, top: y }, style]}>{children}</Reanimated.View>;
}

/** Drawings that swap places, one showing at a time: the upper of the two changing layers fades, so skin never shows through. */
function Swap({ index, from, to, k, children }: { index: number; from: SharedValue<number>; to: SharedValue<number>; k: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    if (index === to.value) return { opacity: from.value < index ? k.value : 1 };
    if (index === from.value) return { opacity: to.value < index ? 1 - k.value : k.value < 1 ? 1 : 0 };
    return { opacity: 0 };
  });
  return <Reanimated.View style={[styles.joint, style]}>{children}</Reanimated.View>;
}

/** Follows a target drawing and crossfades to it. */
function useSwap(target: SharedValue<number>, start: number, quick: number, reduceMotion: boolean) {
  const from = useSharedValue(start); const to = useSharedValue(start); const k = useSharedValue(1);
  const ms = reduceMotion ? motion.calm : quick;
  useAnimatedReaction(() => target.value, (now) => {
    if (now === to.value) return;
    from.value = to.value; to.value = now; k.value = 0;
    k.value = withTiming(1, { duration: ms, reduceMotion: NEVER });
  }, [ms]);
  return { from, to, k };
}

export const CoachScene = memo(function CoachScene(props: CoachSceneProps) {
  const { width, height, horizon, waving, away = false, look, reduceMotion } = props;
  const art = coachArt(look); const p = talkPalette[look];
  // Drawings are made at the size of the closest shot, so the camera only ever makes them smaller and they stay sharp.
  const u = framing(height * talkLayout.horizon.welcome, width).scale;
  const edge = useSharedValue(horizon); const cut = useSharedValue(1);
  const lastEdge = useRef(horizon);
  useEffect(() => {
    if (lastEdge.current === horizon) return;
    lastEdge.current = horizon;
    if (reduceMotion) { edge.value = horizon; cut.value = 0; cut.value = go(1, motion.calm * 2); }
    else edge.value = withSpring(horizon, { ...talkMotion.camera, reduceMotion: NEVER });
  }, [horizon, reduceMotion, edge, cut]);
  const hello = useSharedValue(waving ? 1 : 0); const greeted = useRef(waving);
  useEffect(() => {
    if (greeted.current === waving) return;
    greeted.current = waving;
    hello.value = reduceMotion ? (waving ? 1 : 0) : withSpring(waving ? 1 : 0, { ...talkMotion.camera, reduceMotion: NEVER });
  }, [waving, reduceMotion, hello]);
  const shot = useDerivedValue(() => framing(edge.value, width, hello.value));
  // One clock for getting up and sitting down. A change of mind turns it round from wherever it is.
  const gone = useSharedValue(away ? 1 : 0); const wasAway = useRef(away);
  useEffect(() => {
    if (wasAway.current === away) return;
    wasAway.current = away;
    const to = away ? 1 : 0;
    if (reduceMotion) { gone.value = to; cut.value = 0; cut.value = go(1, motion.calm * 2); }
    else gone.value = go(to, motion.stand * Math.max(0.25, Math.abs(to - gone.value)), Easing.linear);
  }, [away, reduceMotion, gone, cut]);
  const rising = useDerivedValue(() => standing(gone.value));
  const floor = useAnimatedStyle(() => ({ opacity: gone.value > 0.28 ? cut.value : 0, transform: [{ translateY: edge.value + (1 - rising.value.floor) * STAND_DROP }] }));
  const sill = useAnimatedStyle(() => ({ opacity: rising.value.sill }));
  const world = useAnimatedStyle(() => ({ transform: [{ translateX: width / 2 + shot.value.x }, { translateY: edge.value }, { scale: shot.value.scale / u }] }));
  // With reduced motion the shot changes by fading the coach and table in as one, over a table that never fades.
  const seen = useAnimatedStyle(() => ({ opacity: gone.value < 0.999 ? cut.value : 0 }));
  const room = useAnimatedStyle(() => ({ opacity: cut.value, transform: [{ translateX: width / 2 + shot.value.x * ROOM_DEPTH * (1 - rising.value.out) }, { translateY: edge.value }, { scale: (shot.value.scale / u) ** ROOM_DEPTH }] }));
  const shelf = useAnimatedStyle(() => {
    const top = edge.value - SHELF_TOP * u * (shot.value.scale / u) ** ROOM_DEPTH;
    return { opacity: Math.max(0, Math.min(1, (top - SHELF_CLEAR) / 8 + 1)) };
  });
  // The branch outside stirs very slowly; its shadow moves with it.
  const air = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) { air.value = 0; return undefined; }
    air.value = withRepeat(go(1, motion.sway, swing), -1, true);
    return () => cancelAnimation(air);
  }, [reduceMotion, air]);
  const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${(air.value - 0.5) * 2 * motion.swayTurn}deg` }] }));
  const [bx, by] = BRANCH;
  const ground = useMemo(() => floorArt(look, width), [look, width]);
  const small = { u: u * SILL_MUG, ox: MUG_FOOT[0], oy: MUG_FOOT[1] };
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[styles.scene, { width, height, backgroundColor: p.wallLow }]}>
      <Svg width={width} height={height} style={styles.fill}>
        <Defs><LinearGradient id="talkWall" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={p.wallTop} /><Stop offset="0.62" stopColor={p.wallLow} /></LinearGradient></Defs>
        <Rect width={width} height={height} fill="url(#talkWall)" />
      </Svg>
      <Joint style={room}>
        <Art layer={art.layers.room} u={u} />
        {look === 'clear' ? null : <Joint x={bx * u} y={by * u} style={sway}><Art layer={art.layers.leaves} u={u} ox={bx} oy={by} /></Joint>}
        <Joint style={shelf}><Art layer={art.layers.shelf} u={u} /></Joint>
        <Joint x={SILL[0] * u} y={SILL[1] * u} style={sill}>
          <Art layer={art.layers.mug} {...small} />
          <Steam layer={art.layers.steamA} {...small} still={reduceMotion} start={0} /><Steam layer={art.layers.steamB} {...small} still={reduceMotion} start={0.5} />
        </Joint>
      </Joint>
      {reduceMotion ? <Joint style={world}><Table layer={art.layers.table} u={u} color={p.table} /></Joint> : null}
      <Joint style={floor}>
        <Art layer={ground} u={1} />
        <View style={{ position: 'absolute', top: ground.box[1] + ground.box[3] - 1, width, height, backgroundColor: p.table }} />
      </Joint>
      <Joint style={world}>
        <Joint style={seen}><Coach {...props} art={art} u={u} shot={shot} rising={rising} /></Joint>
      </Joint>
    </View>
  );
});

/** The far edge of the table, and plain table from there to well past the bottom of any screen. */
function Table({ layer, u, color }: { layer: Layer; u: number; color: string }) {
  return (
    <>
      <Art layer={layer} u={u} />
      <View style={{ position: 'absolute', left: layer.box[0] * u, top: 56 * u, width: layer.box[2] * u, height: 4000 * u, backgroundColor: color }} />
    </>
  );
}

type Shot = SharedValue<{ scale: number; rise: number; x: number }>;
type Rising = SharedValue<ReturnType<typeof standing>>;

function Coach({ width, mood, speakKey, speakMs, nodKey, gaze, waving, look, reduceMotion, art, u, shot, rising }: CoachSceneProps & { art: CoachArt; u: number; shot: Shot; rising: Rising }) {
  const pose = POSES[mood]; const p = talkPalette[look];
  const still = reduceMotion;
  const L = art.layers;

  /* mood */
  const browL = useSharedValue<number>(pose.browL); const browLTurn = useSharedValue<number>(pose.browLTurn);
  const browR = useSharedValue<number>(pose.browR); const browRTurn = useSharedValue<number>(pose.browRTurn);
  const tilt = useSharedValue<number>(still ? 0 : pose.tilt); const lean = useSharedValue<number>(still ? 0 : pose.lean);
  useEffect(() => {
    const ms = still ? motion.calm : motion.pose;
    browL.value = go(pose.browL, ms); browR.value = go(pose.browR, ms);
    browLTurn.value = go(pose.browLTurn, ms); browRTurn.value = go(pose.browRTurn, ms);
    tilt.value = still ? 0 : go(pose.tilt, motion.head); lean.value = still ? 0 : go(pose.lean, motion.head);
  }, [pose, still, browL, browLTurn, browR, browRTurn, tilt, lean]);

  // Delight starts as a laugh that passes in a moment and leaves a warm smile behind.
  const laugh = useSharedValue(0); const felt = useRef(mood);
  useEffect(() => {
    if (felt.current === mood) return;
    felt.current = mood;
    cancelAnimation(laugh); laugh.value = 0;
    if (mood === 'delighted' && !still) laugh.value = withSequence(withTiming(1, { duration: 0, reduceMotion: NEVER }), withDelay(LAUGH.ms, withTiming(0, { duration: 0, reduceMotion: NEVER })));
  }, [mood, still, laugh]);

  /* gaze: eyes first, then a little of the head */
  const gx = Math.max(-1, Math.min(1, (gaze?.x ?? 0) + pose.gx)); const gy = Math.max(-1, Math.min(1, (gaze?.y ?? 0) + pose.gy));
  const eyeX = useSharedValue(gx); const eyeY = useSharedValue(gy); const turnX = useSharedValue(still ? 0 : gx); const turnY = useSharedValue(still ? 0 : gy);
  useEffect(() => {
    const ms = still ? motion.calm : motion.eyes;
    eyeX.value = go(gx, ms); eyeY.value = go(gy, ms);
    turnX.value = still ? 0 : withDelay(motion.headDelay, go(gx, motion.head)); turnY.value = still ? 0 : withDelay(motion.headDelay, go(gy, motion.head));
  }, [gx, gy, still, eyeX, eyeY, turnX, turnY]);

  /* blinks */
  const lid = useSharedValue(0);
  const rest = gy > 0.4 ? DOWN : EYES.indexOf(pose.eye);
  const restEye = useSharedValue(rest);
  useEffect(() => { restEye.value = rest; }, [rest, restEye]);
  useEffect(() => {
    if (still) { lid.value = 0; return undefined; }
    let timer: ReturnType<typeof setTimeout>;
    const blink = () => {
      const once = () => withSequence(withTiming(1, { duration: 0, reduceMotion: NEVER }), withDelay(motion.blinkDown + motion.blinkHold, withTiming(0, { duration: 0, reduceMotion: NEVER })));
      lid.value = Math.random() < 0.16 ? withSequence(once(), withDelay(130, once())) : once();
      timer = setTimeout(blink, motion.blinkMin + Math.random() * motion.blinkSpread);
    };
    timer = setTimeout(blink, 900 + Math.random() * 1500);
    return () => clearTimeout(timer);
  }, [still, lid]);
  const eyeTarget = useDerivedValue(() => (lid.value > 0.5 ? SHUT : laugh.value > 0.5 ? HAPPY : restEye.value));
  const eyeSwap = useSwap(eyeTarget, rest, motion.blinkDown, still);

  /* speech */
  const clock = useSharedValue(-1); const beats = useSharedValue<{ at: number[]; shape: number[] }>({ at: [], shape: [] });
  const restMouth = useSharedValue<number>(MOUTHS.indexOf(pose.mouth));
  useEffect(() => { restMouth.value = MOUTHS.indexOf(pose.mouth); }, [pose, restMouth]);
  const spoken = useRef(0); const line = useRef(speakMs);
  useEffect(() => { line.current = speakMs; }, [speakMs]);
  useEffect(() => {
    const ms = line.current;
    cancelAnimation(clock); clock.value = -1;
    if (still || ms <= 0) return;
    spoken.current += 1;
    beats.value = speech(ms, spoken.current * 7919 + Math.round(ms));
    clock.value = 0;
    clock.value = withSequence(withTiming(ms, { duration: ms, easing: Easing.linear, reduceMotion: NEVER }), withTiming(-1, { duration: 0, reduceMotion: NEVER }));
  }, [speakKey, still, clock, beats]);
  const mouthTarget = useDerivedValue(() => {
    const t = clock.value; const { at, shape } = beats.value;
    if (t < 0 || at.length === 0 || t < at[0] || t > at[at.length - 1] + 90) return laugh.value > 0.5 ? LAUGHING : restMouth.value;
    let i = at.length - 1;
    while (i > 0 && at[i] > t) i -= 1;
    return shape[i];
  });
  const mouthSwap = useSwap(mouthTarget, MOUTHS.indexOf(pose.mouth), motion.lip, still);
  const talking = useDerivedValue(() => (clock.value >= 0 ? Math.sin(clock.value / 210) * 0.6 + Math.sin(clock.value / 87) * 0.4 : 0));

  /* nod */
  const nod = useSharedValue(0); const nodded = useRef(nodKey);
  useEffect(() => {
    if (nodded.current === nodKey) return;
    nodded.current = nodKey;
    if (!still) nod.value = withSequence(go(1, motion.nodDown, swing), go(-0.25, motion.nodUp, swing), go(0, motion.nodSettle, swing));
  }, [nodKey, still, nod]);

  /* breath */
  const breath = useSharedValue(0);
  useEffect(() => {
    if (still) { breath.value = 0; return undefined; }
    breath.value = withRepeat(go(1, motion.breath, swing), -1, true);
    return () => cancelAnimation(breath);
  }, [still, breath]);

  /* the wave: elbow on the table, three waves, then the hand comes down to rest */
  const arm = useSharedValue(waving ? 1 : 0); const hand = useSharedValue(0);
  useEffect(() => {
    if (still) { arm.value = waving ? 1 : 0; hand.value = 0; return; }
    if (!waving) { hand.value = go(0, 160); arm.value = go(0, motion.armDown, swing); return; }
    const s = motion.waveSwing; const half = motion.waveHalf;
    hand.value = withDelay(motion.waveIn, withSequence(go(-s, half, swing), go(s * 0.5, half, swing), go(-s, half, swing), go(s * 0.5, half, swing), go(-s * 0.8, half, swing), go(0, half, swing)));
    arm.value = withSequence(go(1, motion.waveIn, swing), withDelay(half * 6 + motion.waveWait, go(0, motion.armDown, swing)));
  }, [waving, still, arm, hand]);

  /* getting up: the whole coach rises and steps out to the right; hands stay planted until the arms are nearly straight */
  const body = useAnimatedStyle(() => {
    const { up, out } = rising.value; const span = (width / 2 - shot.value.x) / shot.value.scale + motion.standClear;
    return { transform: [{ translateX: out * span * u }, { translateY: -up * u }, { rotate: `${out * motion.standTurn}deg` }] };
  });
  const armL = useAnimatedStyle(() => ({ transform: [{ rotate: `${rising.value.armL}deg` }] }));
  const armR = useAnimatedStyle(() => ({ transform: [{ rotate: `${-rising.value.armR}deg` }] }));
  const fingers = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - rising.value.grip * motion.gripOpen }] }));
  const contact = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - rising.value.up / 60) }));
  const table = useAnimatedStyle(() => ({ opacity: Math.min(1, (1 - rising.value.table) * 12), transform: [{ translateY: rising.value.table * motion.tableFall * u }] }));
  const cup = useAnimatedStyle(() => ({ opacity: rising.value.cup, transform: [{ translateX: rising.value.grip * motion.mugAside * u }, { translateY: rising.value.grip * 3 * u }] }));

  // Sitting back or up at the table, the coach straightens to full height while rising.
  const height = useDerivedValue(() => shot.value.rise + (TALL - shot.value.rise) * rising.value.tall);
  const torso = useAnimatedStyle(() => ({ transform: [{ translateY: (-height.value + rising.value.lean * motion.leanDip * 0.5) * u }, { scaleX: 1 + rising.value.lean * motion.leanNear }, { scaleY: (1 + breath.value * motion.breathSwell) * (1 + rising.value.lean * motion.leanNear) }] }));
  // Eyes and then the head go where the coach is going.
  const heading = useDerivedValue(() => turnX.value + rising.value.glance * 1.3);
  const head = useAnimatedStyle(() => ({
    transform: [
      { translateX: (heading.value * 5 + talking.value * 0.5) * u },
      { translateY: (-height.value - breath.value * motion.breathLift + lean.value + rising.value.lean * motion.leanDip + turnY.value * 4 + nod.value * 9 + talking.value) * u },
      { rotate: `${tilt.value + heading.value * 1.6 + talking.value * 0.7}deg` }, { scale: 1 + lean.value * 0.003 + rising.value.lean * motion.leanNear * 1.4 },
    ],
  }));
  const face = useAnimatedStyle(() => ({ transform: [{ translateX: heading.value * 5 * u }, { translateY: (turnY.value * 4 + nod.value * 6) * u }] }));
  const noseMove = useAnimatedStyle(() => ({ transform: [{ translateX: heading.value * 7.5 * u }, { translateY: (turnY.value * 5 + nod.value * 8) * u }] }));
  const hairFront = useAnimatedStyle(() => ({ transform: [{ translateX: heading.value * 2 * u }, { translateY: (turnY.value * 1.5 + nod.value * 3) * u }] }));
  const hairBack = useAnimatedStyle(() => ({ transform: [{ translateX: heading.value * -3 * u }, { translateY: (turnY.value * -1.5 - nod.value * 2) * u }] }));
  const jaw = useAnimatedStyle(() => ({ transform: [{ translateY: (clock.value >= 0 ? 1 + talking.value * 2 : 0) * u }] }));
  const iris = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(1, eyeX.value + rising.value.glance * 0.9) * 7 * u }, { translateY: eyeY.value * 4.6 * u }] }));
  const leftBrow = useAnimatedStyle(() => ({ transform: [{ translateY: browL.value * u }, { rotate: `${browLTurn.value}deg` }] }));
  const rightBrow = useAnimatedStyle(() => ({ transform: [{ translateY: browR.value * u }, { rotate: `${browRTurn.value}deg` }] }));
  // The hand comes up and goes down in front of the shoulder, towards you: the forearm shortens as it falls and only
  // turns in once it is low, so it never crosses the face.
  const raised = useAnimatedStyle(() => {
    const down = 1 - arm.value;
    return {
      opacity: Math.max(0, Math.min(1, (arm.value - 0.08) / 0.14)),
      transform: [{ rotate: `${down * down * motion.armFlat + (hand.value / motion.waveSwing) * motion.waveArm}deg` }, { scaleY: 1 - down * motion.armShort }],
    };
  });
  const wrist = useAnimatedStyle(() => ({ transform: [{ rotate: `${hand.value}deg` }] }));
  const resting = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (0.24 - arm.value) / 0.14)) }));

  const [nx, ny] = NECK; const [ex, ey] = ELBOW; const [wx, wy] = WRIST;
  const at = { u, ox: nx, oy: ny }; const brow = { x: 36, y: -280 };
  return (
    <>
      <Joint style={body}>
        <Joint style={torso}><Art layer={L.lower} u={u} /><Art layer={L.torso} u={u} /></Joint>
        <Joint x={nx * u} y={ny * u} style={head}>
          <Joint style={hairBack}><Art layer={L.hairBack} {...at} /></Joint>
          <Joint style={jaw}><Art layer={L.jaw} {...at} /></Joint>
          <Art layer={L.head} {...at} />
          <Joint style={face}>
            <Art layer={L.eyeball} {...at} />
            <Joint style={iris}><Art layer={L.iris} {...at} /></Joint>
            {art.eyes.map((layer, i) => <Swap key={i} index={i} {...eyeSwap}><Art layer={layer} {...at} /></Swap>)}
            <Joint x={(-brow.x - nx) * u} y={(brow.y - ny) * u} style={leftBrow}><Art layer={L.browLeft} u={u} ox={-brow.x} oy={brow.y} /></Joint>
            <Joint x={(brow.x - nx) * u} y={(brow.y - ny) * u} style={rightBrow}><Art layer={L.browRight} u={u} ox={brow.x} oy={brow.y} /></Joint>
            {art.mouths.map((layer, i) => <Swap key={i} index={i} {...mouthSwap}><Art layer={layer} {...at} /></Swap>)}
          </Joint>
          <Joint style={noseMove}><Art layer={L.nose} {...at} /></Joint>
          <Joint style={hairFront}><Art layer={L.hairFront} {...at} /></Joint>
        </Joint>
      </Joint>
      <Joint style={table}>
        <Table layer={L.table} u={u} color={p.table} />
        <Joint style={contact}><Art layer={L.contactLeft} u={u} /><Joint style={resting}><Art layer={L.contactRight} u={u} /></Joint></Joint>
      </Joint>
      <Joint style={body}><Joint x={-ex * u} y={ey * u} style={armL}><Art layer={L.armLeft} u={u} ox={-ex} oy={ey} /></Joint></Joint>
      <Joint style={table}><Joint style={cup}><Art layer={L.mug} u={u} /></Joint></Joint>
      <Joint style={body}>
        <Joint x={-ex * u} y={ey * u} style={armL}>
          <Joint x={(KNUCKLES[0] + ex) * u} y={(KNUCKLES[1] - ey) * u} style={fingers}><Art layer={L.grip} u={u} ox={KNUCKLES[0]} oy={KNUCKLES[1]} /></Joint>
        </Joint>
        <Joint style={resting}><Joint x={ex * u} y={ey * u} style={armR}><Art layer={L.armRight} u={u} ox={ex} oy={ey} /></Joint></Joint>
        <Joint x={ex * u} y={ey * u} style={raised}>
          <Joint x={(wx - ex) * u} y={(wy - ey) * u} style={wrist}><Art layer={L.hand} u={u} ox={wx} oy={wy} /></Joint>
          <Art layer={L.forearm} u={u} ox={ex} oy={ey} />
        </Joint>
      </Joint>
      <Joint style={table}><Joint style={cup}><Steam layer={L.steamA} u={u} still={still} start={0} /><Steam layer={L.steamB} u={u} still={still} start={0.5} /></Joint></Joint>
    </>
  );
}

/** One wisp above the mug: rises a little, widens and thins out. */
function Steam({ layer, u, ox, oy, still, start }: { layer: Layer; u: number; ox?: number; oy?: number; still: boolean; start: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) { t.value = 0; return undefined; }
    t.value = withRepeat(withTiming(1, { duration: motion.steam, easing: Easing.linear, reduceMotion: NEVER }), -1, false);
    return () => cancelAnimation(t);
  }, [still, t]);
  const style = useAnimatedStyle(() => {
    const v = still ? 0.4 : (t.value + start) % 1;
    return { opacity: Math.sin(Math.PI * v) * motion.steamShow, transform: [{ translateX: Math.sin(v * Math.PI * 2) * 2 * u }, { translateY: (8 - v * motion.steamRise) * u }] };
  });
  return <Joint style={style}><Art layer={layer} u={u} ox={ox} oy={oy} /></Joint>;
}

/** A mug of tea that empties as the talk goes on; `level` 1 full to 0 empty. */
export const TeaMug = memo(function TeaMug({ size, level, look, reduceMotion }: { size: number; level: number; look: 'standard' | 'clear'; reduceMotion: boolean }) {
  const p = talkPalette[look]; const k = size / MUG.view;
  const { x, y, w, h, r } = MUG.body; const inner = { w: w - MUG.wall * 2, h: h - MUG.wall - MUG.gap };
  const to = Math.max(0, Math.min(1, level));
  const fill = useSharedValue(to); const roll = useSharedValue(0); const slosh = useSharedValue(0); const seen = useRef(to);
  useEffect(() => {
    if (seen.current === to) return;
    seen.current = to;
    if (reduceMotion) { fill.value = to; return; }
    fill.value = go(to, MUG.pour);
    roll.value = 0; roll.value = go(1, MUG.settle, Easing.out(Easing.quad));
    slosh.value = withSequence(go(1, 120), go(0, MUG.settle - 120, swing));
  }, [to, reduceMotion, fill, roll, slosh]);
  const tea = useAnimatedStyle(() => ({
    transform: [{ translateX: -roll.value * MUG.wave * k }, { translateY: ((1 - fill.value) * inner.h + (fill.value < 0.01 ? 4 : 0)) * k }, { rotate: `${slosh.value * 2.5}deg` }],
  }));
  const W = MUG.wave; const strip = W * 3;
  const top = `M0 2${[0, 1, 2].map((i) => `C${i * W + W * 0.18} 0.7 ${i * W + W * 0.32} 0.7 ${i * W + W * 0.5} 2C${i * W + W * 0.68} 3.3 ${i * W + W * 0.82} 3.3 ${i * W + W} 2`).join('')}`;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${MUG.view} ${MUG.view}`} style={styles.fill}>
        <Path d={`M${x + w - 1} ${y + 9}C${x + w + 12} ${y + 6} ${x + w + 12} ${y + 27} ${x + w - 1} ${y + 24}`} fill="none" stroke={p.soft} strokeWidth={3.4} strokeLinecap="round" />
        <Path d={`M${x} ${y}H${x + w}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}Z`} fill={MUG.glass} />
        <Ellipse cx={x + w / 2} cy={y} rx={w / 2} ry={3} fill={MUG.rim} />
      </Svg>
      <View style={[styles.cup, { left: (x + MUG.wall) * k, top: (y + MUG.gap) * k, width: inner.w * k, height: inner.h * k, borderBottomLeftRadius: (r - 2) * k, borderBottomRightRadius: (r - 2) * k }]}>
        <Reanimated.View style={[{ position: 'absolute', left: -W * 0.2 * k, top: 0, width: strip * k, height: (inner.h + 10) * k }, tea]}>
          <Svg width={strip * k} height={(inner.h + 10) * k} viewBox={`0 0 ${strip} ${inner.h + 10}`}>
            <Path d={`${top}V${inner.h + 10}H0Z`} fill={look === 'clear' ? MUG.teaClear : MUG.tea} />
            <Path d={top} fill="none" stroke={MUG.teaTop} strokeWidth={2} />
          </Svg>
        </Reanimated.View>
      </View>
      <Svg width={size} height={size} viewBox={`0 0 ${MUG.view} ${MUG.view}`} style={styles.fill}>
        <Path d={`M${x} ${y}V${y + h - r}Q${x} ${y + h} ${x + r} ${y + h}H${x + w - r}Q${x + w} ${y + h} ${x + w} ${y + h - r}V${y}`} fill="none" stroke={p.soft} strokeWidth={2.2} strokeLinecap="round" />
        <Ellipse cx={x + w / 2} cy={y} rx={w / 2} ry={3} fill="none" stroke={p.soft} strokeWidth={1.8} />
        <Path d={`M${x + 6.6} ${y + 9}V${y + 24}M${x + 6.6} ${y + 28.5}V${y + 29}`} stroke={p.paper} strokeWidth={2.4} strokeLinecap="round" opacity={0.75} />
      </Svg>
    </View>
  );
});

/* ---------------- lab: the picture on its own, set from the address or with buttons ---------------- */

/** `&view=h:0.3,mood:listening,look:clear,wave:1,gx:0.5,gy:1,away:1,move:260,bare:1` or `&view=mug` */
function readView(): Record<string, string> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return {};
  const raw = new URLSearchParams(window.location.search).get('view') ?? '';
  return Object.fromEntries(raw.split(',').filter(Boolean).map((part) => { const [key, value = '1'] = part.split(':'); return [key, value]; }));
}

/** Where the floor is in the full-body drawing, as a share of its height. */
const LAB_FEET = 187 / 200;
/** The full-body coach on the rug, feet on the line this scene promises. */
function Standing({ size, horizon, still }: { size: number; horizon: number; still: boolean }) {
  return <View pointerEvents="none" style={[styles.standing, { top: horizon + STAND_DROP - size * LAB_FEET }]}><CoachMove clip="sitstand" size={size} playing={!still} reduceMotion={still} /></View>;
}

export function CoachLab() {
  // Measured, because the gallery may show the app in a frame smaller than the window.
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const first = useMemo(readView, []);
  const [set, setSet] = useState({
    h: Number(first.h ?? talkLayout.horizon.welcome), mood: (first.mood ?? 'warm') as CoachMood, look: (first.look ?? 'standard') as 'standard' | 'clear',
    wave: first.wave === '1', gaze: first.gx || first.gy ? { x: Number(first.gx ?? 0), y: Number(first.gy ?? 0) } : null as { x: number; y: number } | null, nod: 0, speak: 0, away: first.away === '1', still: first.still === '1', level: Number(first.level ?? 1),
  });
  const p = talkPalette[set.look];
  if (first.mug) {
    return (
      <View style={[styles.mugs, { backgroundColor: first.mug === 'wall' ? p.wallLow : p.table }]}>
        {[36, 44, 120].map((size) => <View key={size} style={styles.mugRow}>{[1, 0.6, 0.2, 0].map((level) => <TeaMug key={level} size={size} level={level} look={set.look} reduceMotion={set.still} />)}</View>)}
        <Pressable testID="lab-level" onPress={() => setSet({ ...set, level: set.level <= 0 ? 1 : Math.max(0, set.level - 0.2) })}><TeaMug size={120} level={set.level} look={set.look} reduceMotion={set.still} /></Pressable>
      </View>
    );
  }
  const buttons: [string, () => void][] = [
    ...(Object.keys(POSES) as CoachMood[]).map((mood): [string, () => void] => [mood, () => setSet({ ...set, mood })]),
    ...([0.6, 0.46, 0.3, 0.24, 0.2] as const).map((h): [string, () => void] => [String(h), () => setSet({ ...set, h })]),
    ['speak', () => setSet({ ...set, speak: set.speak + 1 })], ['nod', () => setSet({ ...set, nod: set.nod + 1 })], ['wave', () => setSet({ ...set, wave: !set.wave })],
    ['left', () => setSet({ ...set, gaze: { x: -1, y: 0.3 } })], ['down', () => setSet({ ...set, gaze: { x: 0.2, y: 1 } })], ['you', () => setSet({ ...set, gaze: null })],
    ['away', () => setSet({ ...set, away: !set.away })], ['clear', () => setSet({ ...set, look: set.look === 'clear' ? 'standard' : 'clear' })],
  ];
  return (
    <View style={styles.lab} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setSize({ width: w, height: h }); }}>
      {width === 0 ? null : <CoachScene width={width} height={height} horizon={Math.round(height * set.h)} mood={set.mood} speakKey={set.speak} speakMs={set.speak ? 1800 : 0} nodKey={set.nod} gaze={set.gaze} waving={set.wave} away={set.away} look={set.look} reduceMotion={set.still} />}
      {width > 0 && set.away && first.move ? <Standing size={Number(first.move)} horizon={Math.round(height * set.h)} still={set.still} /> : null}
      {first.bare ? null : (
        <View style={[styles.controls, { top: height * 0.68 }]}>
          {buttons.map(([name, press]) => (
            <Pressable key={name} testID={`lab-${name}`} onPress={press} style={[styles.control, { backgroundColor: p.paper, borderColor: p.chipLine }]}><Text style={[talkType.small, { color: p.ink }]}>{name}</Text></Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0 },
  joint: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  cup: { position: 'absolute', overflow: 'hidden' },
  lab: { flex: 1 },
  standing: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  mugs: { flex: 1, padding: talkLayout.gutter, gap: talkLayout.gutter, justifyContent: 'center' },
  mugRow: { flexDirection: 'row', gap: talkLayout.gutter, flexWrap: 'wrap' },
  controls: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', flexWrap: 'wrap', gap: talkLayout.helpDot / 4, paddingHorizontal: talkLayout.gutter },
  control: { borderWidth: talkStroke.hair, borderRadius: talkLayout.radius.chip, paddingHorizontal: talkLayout.gutter / 2, paddingVertical: talkLayout.gutter / 4 },
});
