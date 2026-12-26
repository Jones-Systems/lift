// The same coach you have been talking to, head to toe, showing one movement. A still is a single drawing. While it
// plays, each part of the body is its own small drawing and a frame only moves, turns and stretches those views.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import type { MoveClip } from './model';
import { cardsFor, CLIPS, FINISH, greet, REPS_IN_LOOP, rest, restSeconds, solve, STRIDE, type Card, type Setting } from './movesrig';
import {
  arrow, bandLoop, bandPost, boxOf, chair, labLook, mat, moveInk, moveInkFar, moveLook, partArt, partBox, wall, type Shape, type Tone,
} from './movestokens';

export type CoachMoveProps = {
  clip: MoveClip; size: number; playing: boolean; reduceMotion: boolean;
  /** 0..1 through one rep, when a screen drives the movement itself. */
  progress?: SharedValue<number>;
  /** Shows the weight for clips that can use one. */
  weighted?: boolean;
  /** Which weight; one kettlebell stands in for the dumbbells in the squat, hinge, row and carry. */
  prop?: 'dumbbells' | 'kettlebell';
  /** Counted reps. Each time this goes up the coach finishes the rep, smiles and nods, and goes on. */
  reps?: number;
  /** All done: the coach finishes the rep, sets the weight down, breathes out, looks round to you and stands at ease. */
  cheer?: boolean;
};

/** Seconds one calm rep takes, per clip. */
export const REP_SECONDS: Readonly<Record<MoveClip, number>> = {
  sitstand: 4, squat: 4, hinge: 4, wallpush: 4, floorpress: 4, row: 3.5, bandrow: 3.5, squeeze: 4, calf: 3.5, carry: 2.4, march: 3.2,
};

/** The picture is a square of this many units. */
const FIELD = 200;

const KETTLEBELL: readonly MoveClip[] = ['squat', 'hinge', 'row', 'carry'];

export function CoachMove({ clip, size, playing, reduceMotion, progress, weighted, prop, reps, cheer }: CoachMoveProps) {
  const loaded = weighted ?? CLIPS[clip].weighted;
  const kettle = prop === 'kettlebell' && KETTLEBELL.includes(clip);
  const moves = !reduceMotion && (playing || progress !== undefined || cheer === true || (reps ?? 0) > 0);
  // Once it has moved it keeps its moving parts, so stopping can ease into the still pose.
  const [moved, setMoved] = useState(moves);
  if (moves && !moved) setMoved(true);
  return (
    <View pointerEvents="none" aria-hidden style={{ width: size, height: size }}>
      {!reduceMotion && (moves || moved)
        ? <Moving key={`${clip}-${loaded}-${kettle}`} clip={clip} size={size} playing={playing} progress={progress} weighted={loaded} kettle={kettle} reps={reps} cheer={cheer} />
        : <Still clip={clip} size={size} weighted={loaded} kettle={kettle} ghost={reduceMotion} reps={reps} done={cheer === true} />}
    </View>
  );
}

/* ---------------- drawing ---------------- */

const paint = (tone: Tone | undefined, ink: Readonly<Record<Tone, string>>, flat?: string) => (tone ? flat ?? ink[tone] : 'none');

function Art({ shapes, far, flat }: { shapes: readonly Shape[]; far?: boolean; flat?: string }) {
  const ink = far ? moveInkFar : moveInk;
  return shapes.map((s, i) => (flat && s.line ? null : (
    <Path key={i} d={s.d} fill={paint(s.fill, ink, flat)} stroke={paint(s.line, ink, flat)} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round" opacity={flat ? 1 : s.o} />
  )));
}

const SETTINGS: Readonly<Record<Setting, readonly Shape[]>> = {
  chairBehind: chair, chairAhead: chair, wall, post: bandPost, mat, floor: [],
};

/** Soft shadow and whatever the coach is leaning on, sitting on or lying on. */
function Backdrop({ clip }: { clip: MoveClip }) {
  const { view: [x, y, scale], shade: [cx, half], setting, at } = CLIPS[clip];
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      {moveLook.shadowOpacity.map((o, i) => (
        <Ellipse key={i} cx={cx} cy={1.2} rx={half * (1 - i * 0.17)} ry={8.4 - i * 2.4} fill={moveLook.shadow} opacity={o} />
      ))}
      {SETTINGS[setting].length ? <G transform={`translate(${at} 0)`}><Art shapes={SETTINGS[setting]} /></G> : null}
    </G>
  );
}

function Pose({ clip, frame, weighted, kettle, lively, flat }: { clip: MoveClip; frame: readonly number[]; weighted: boolean; kettle: boolean; lively?: boolean; flat?: string }) {
  const [x, y, scale] = CLIPS[clip].view;
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      {cardsFor(clip, weighted, kettle, lively).map(({ slot, art, far }) => {
        const i = slot * STRIDE;
        return frame[i + 3] === 0 ? null : (
          <G key={slot} transform={`translate(${frame[i]} ${frame[i + 1]}) rotate(${frame[i + 2]}) scale(${frame[i + 3]} ${frame[i + 4]})`}>
            <Art shapes={partArt[art]} far={far} flat={flat} />
          </G>
        );
      })}
    </G>
  );
}

const fill = { position: 'absolute', left: 0, top: 0 } as const;

const Still = memo(function Still({ clip, size, weighted, kettle, ghost, reps = 0, done }: { clip: MoveClip; size: number; weighted: boolean; kettle: boolean; ghost: boolean; reps?: number; done: boolean }) {
  const { still, from } = CLIPS[clip];
  const box = `0 0 ${FIELD} ${FIELD}`;
  // With less motion a counted rep is a smile that stays a moment.
  const [warm, setWarm] = useState(false);
  const last = useRef(reps);
  useEffect(() => {
    const more = reps > last.current;
    last.current = reps;
    if (!more) return undefined;
    setWarm(true);
    const timer = setTimeout(() => setWarm(false), moveLook.moment * 2);
    return () => clearTimeout(timer);
  }, [reps]);
  const frame = done ? rest(clip, restSeconds(clip, weighted), weighted, kettle) : greet(solve(clip, still, weighted, kettle), warm ? 1 : 0, 0);
  const hint = ghost && !done;
  return (
    <>
      <Svg width={size} height={size} viewBox={box} style={fill}><Backdrop clip={clip} /></Svg>
      {hint ? (
        <View style={[fill, { opacity: moveLook.ghostOpacity }]}>
          <Svg width={size} height={size} viewBox={box}><Pose clip={clip} frame={solve(clip, from, weighted, kettle)} weighted={weighted} kettle={kettle} flat={moveLook.ghost} /></Svg>
        </View>
      ) : null}
      <Svg width={size} height={size} viewBox={box} style={fill}>
        <Pose clip={clip} frame={frame} weighted={weighted} kettle={kettle} lively={done || warm} /><Front clip={clip} />{hint ? <Way clip={clip} /> : null}
      </Svg>
    </>
  );
});

/** What sits in front of the coach's hands: the loop of band round its post. */
function Front({ clip }: { clip: MoveClip }) {
  if (clip !== 'bandrow') return null;
  const { view: [x, y, scale], at } = CLIPS[clip];
  return <G transform={`translate(${x} ${y}) scale(${scale}) translate(${at} -102)`}><Art shapes={bandLoop} /></G>;
}

/** An arrow the way the body is going, for people who have asked for less motion. */
function Way({ clip }: { clip: MoveClip }) {
  const { view: [x, y, scale], way } = CLIPS[clip];
  return <Path transform={`translate(${x} ${y}) scale(${scale})`} d={arrow(...way)} fill="none" stroke={moveLook.arrow} strokeWidth={moveLook.arrowWidth} strokeLinecap="round" strokeLinejoin="round" />;
}

/* ---------------- motion ---------------- */

type MovingProps = { clip: MoveClip; size: number; playing: boolean; progress?: SharedValue<number>; weighted: boolean; kettle: boolean; reps?: number; cheer?: boolean };

const linear = (duration: number) => ({ duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
const soft = (duration: number) => ({ duration, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });

function Moving({ clip, size, playing, progress, weighted, kettle, reps, cheer }: MovingProps) {
  const set = CLIPS[clip];
  const loop = REPS_IN_LOOP[clip] ?? 1;
  const repMs = REP_SECONDS[clip] * 1000;
  const phase = useSharedValue(set.still);
  const side = useSharedValue(0);
  const joy = useSharedValue(0);
  const nod = useSharedValue(0);
  /** Seconds since the last rep ended; 0 while still moving. A figure that arrives already done starts at ease. */
  const after = useSharedValue(cheer ? restSeconds(clip, weighted) : 0);
  const arrived = useRef(cheer === true);

  useEffect(() => {
    if (progress || cheer) return undefined;
    const still = set.still;
    if (!playing) {
      // Ease along the movement itself, whichever way is shorter, and rest in the still pose.
      const now = phase.value;
      const left = still - now - Math.round(still - now);
      phase.value = withTiming(now + left, soft(Math.abs(left) * repMs * moveLook.settle));
      return () => cancelAnimation(phase);
    }
    const start = phase.value % loop;
    phase.value = start;
    phase.value = withRepeat(withTiming(start + loop, linear(repMs * loop)), -1, false);
    return () => cancelAnimation(phase);
  }, [playing, progress, cheer, repMs, loop, set.still, phase]);

  /** The nearest finished end of the movement from here, and how long to take over it. */
  const home = () => {
    const now = phase.value;
    const left = FINISH[clip] - now - Math.round(FINISH[clip] - now);
    const ms = moveLook.finish * Math.min(1, Math.abs(left) / moveLook.finishReach);
    // Each movement already slows into its end, so going on needs no easing of its own; turning back or halting a walk does.
    return { to: now + left, ms, pace: left > 0 && clip !== 'carry' ? linear(ms) : soft(ms) };
  };

  const counted = useRef(reps ?? 0);
  useEffect(() => {
    const more = (reps ?? 0) > counted.current;
    counted.current = reps ?? 0;
    if (!more || cheer) return;
    const { to, ms, pace } = home();
    // A walk has no end to finish on: the coach keeps walking and nods.
    const walking = clip === 'carry' && playing;
    const wait = progress || walking ? 0 : ms * 0.7;
    joy.value = withDelay(wait, withSequence(withTiming(1, soft(moveLook.warm)), withDelay(moveLook.moment * 1.4, withTiming(0, soft(moveLook.warm)))));
    nod.value = 0;
    nod.value = withDelay(wait, withTiming(1, soft(moveLook.nod)));
    if (progress || walking) return;
    const next = playing ? withRepeat(withTiming(to + loop, linear(repMs * loop)), -1, false) : withTiming(to + set.still - FINISH[clip], soft(repMs * moveLook.settle * 0.5));
    phase.value = withSequence(withTiming(to, pace), withDelay(moveLook.moment, next));
    // Only a new count starts this; the rest is read as it stands at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reps]);

  useEffect(() => {
    if (!cheer) { arrived.current = false; after.value = 0; return undefined; }
    if (arrived.current) return undefined;
    if (progress) phase.value = progress.value + side.value;
    const { to, ms, pace } = home();
    const seconds = restSeconds(clip, weighted);
    phase.value = withTiming(to, pace);
    after.value = 0;
    after.value = withDelay(ms, withTiming(seconds, linear(seconds * 1000)));
    return () => { cancelAnimation(after); cancelAnimation(phase); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cheer]);

  // Driven from outside, each new rep of the march takes the other leg.
  useAnimatedReaction(() => progress?.value ?? 0, (now, before) => {
    if (before !== null && before - now > 0.5) side.value = 1 - side.value;
  });

  const frame = useDerivedValue(() => {
    if (after.value > 0) return rest(clip, after.value, weighted, kettle);
    const at = progress && !cheer ? Math.min(0.9999, Math.max(0, progress.value)) + side.value : phase.value;
    return greet(solve(clip, at, weighted, kettle), joy.value, nod.value);
  });
  const lively = reps !== undefined || cheer !== undefined;
  const cards = useMemo(() => cardsFor(clip, weighted, kettle, lively), [clip, weighted, kettle, lively]);
  const box = `0 0 ${FIELD} ${FIELD}`;
  return (
    <>
      <Svg width={size} height={size} viewBox={box} style={fill}><Backdrop clip={clip} /></Svg>
      {cards.map((card) => <Part key={card.slot} card={card} frame={frame} view={set.view} px={size / FIELD} />)}
      {clip === 'bandrow' ? <Svg width={size} height={size} viewBox={box} style={fill}><Front clip={clip} /></Svg> : null}
    </>
  );
}

const Part = memo(function Part({ card, frame, view, px }: { card: Card; frame: SharedValue<number[]>; view: readonly [number, number, number]; px: number }) {
  const [bx, by, bw, bh] = partBox[card.art];
  const [vx, vy, zoom] = view;
  const unit = px * zoom;
  const width = bw * unit; const height = bh * unit;
  // Views turn about their middle, so carry the middle round the joint.
  const mx = bx + bw / 2; const my = by + bh / 2;
  const at = card.slot * STRIDE;
  const motion = useAnimatedStyle(() => {
    const f = frame.value;
    const turn = (f[at + 2] * Math.PI) / 180;
    const c = Math.cos(turn); const s = Math.sin(turn);
    const x = mx * f[at + 3]; const y = my * f[at + 4];
    return {
      transform: [
        { translateX: vx * px + (f[at] + x * c - y * s) * unit - width / 2 },
        { translateY: vy * px + (f[at + 1] + x * s + y * c) * unit - height / 2 },
        { rotate: `${f[at + 2]}deg` },
        { scaleX: f[at + 3] },
        { scaleY: f[at + 4] },
      ],
    };
  });
  return (
    <Reanimated.View style={[fill, { width, height }, motion]}>
      <Svg width={width} height={height} viewBox={`${bx} ${by} ${bw} ${bh}`}><Art shapes={partArt[card.art]} far={card.far} /></Svg>
    </Reanimated.View>
  );
});

/* ---------------- development sheet: ?state=lab-moves&view=… ---------------- */

const ALL: readonly MoveClip[] = ['sitstand', 'squat', 'hinge', 'wallpush', 'floorpress', 'row', 'bandrow', 'squeeze', 'calf', 'carry', 'march'];

/**
 * `view` is a comma list: a size (72, 160, 260); playing, still, reduced or driven (a shared value moves it); weighted
 * or bodyweight; kettlebell; clip names; and room for a honey wall behind. Press a figure to stop and start it, or with
 * `count` to count a rep: the third press finishes and the fourth begins again.
 */
export function MovesLab() {
  const query = Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('view') : null;
  const words = (query ?? 'playing,160').split(',');
  const size = Number(words.find((w) => /^\d+$/.test(w)) ?? 160);
  const clips = ALL.filter((c) => words.includes(c));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: labLook.page }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: labLook.gap, padding: labLook.pad }}>
      {(clips.length ? clips : ALL).map((clip) => <LabCell key={clip} clip={clip} size={size} words={words} />)}
    </ScrollView>
  );
}

function LabCell({ clip, size, words }: { clip: MoveClip; size: number; words: readonly string[] }) {
  const [playing, setPlaying] = useState(!words.includes('still'));
  const driven = words.includes('driven');
  const drive = useSharedValue(0);
  useEffect(() => {
    if (!driven) return undefined;
    drive.value = withRepeat(withTiming(1, { duration: REP_SECONDS[clip] * 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(drive);
  }, [driven, clip, drive]);
  const [count, setCount] = useState(0);
  const counting = words.includes('count');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${counting ? 'Count' : 'Stop or start'} ${clip}`} onPress={() => (counting ? setCount((count + 1) % 4) : setPlaying(!playing))}>
      {words.includes('room') ? <View style={[fill, { width: size, height: size, backgroundColor: labLook.wall, justifyContent: 'flex-end' }]}><View style={{ height: labLook.floorShare, backgroundColor: labLook.floor }} /></View> : null}
      <CoachMove clip={clip} size={size} playing={playing} reduceMotion={words.includes('reduced')} progress={driven ? drive : undefined}
        weighted={words.includes('weighted') ? true : words.includes('bodyweight') ? false : undefined} prop={words.includes('kettlebell') ? 'kettlebell' : undefined}
        reps={counting ? count : undefined} cheer={counting ? count === 3 : undefined} />
      <Text style={{ color: labLook.ink, fontSize: labLook.label }}>{clip}</Text>
    </Pressable>
  );
}
