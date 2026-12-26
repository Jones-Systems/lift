// The same coach you have been talking to, head to toe, showing one movement. A still is a single drawing. While it
// plays, each part of the body is its own small drawing and a frame only moves, turns and stretches those views.
import { memo, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import type { MoveClip } from './model';
import { cardsFor, CLIPS, REPS_IN_LOOP, solve, STRIDE, type Card, type Setting } from './movesrig';
import {
  arrow, bandLoop, bandPost, boxOf, chair, labLook, mat, moveInk, moveInkFar, moveLook, partArt, partBox, wall, type Shape, type Tone,
} from './movestokens';

export type CoachMoveProps = {
  clip: MoveClip; size: number; playing: boolean; reduceMotion: boolean;
  /** 0..1 through one rep, when a screen drives the movement itself. */
  progress?: SharedValue<number>;
  /** Shows the dumbbells for clips that can use them. */
  weighted?: boolean;
};

/** Seconds one calm rep takes, per clip. */
export const REP_SECONDS: Readonly<Record<MoveClip, number>> = {
  sitstand: 4, squat: 4, hinge: 4, wallpush: 4, floorpress: 4, row: 3.5, bandrow: 3.5, squeeze: 4, calf: 3.5, carry: 2.4, march: 3.2,
};

/** The picture is a square of this many units. */
const FIELD = 200;

export function CoachMove({ clip, size, playing, reduceMotion, progress, weighted }: CoachMoveProps) {
  const loaded = weighted ?? CLIPS[clip].weighted;
  const moves = !reduceMotion && (playing || progress !== undefined);
  // Once it has moved it keeps its moving parts, so stopping can ease into the still pose.
  const [moved, setMoved] = useState(moves);
  if (moves && !moved) setMoved(true);
  return (
    <View pointerEvents="none" aria-hidden style={{ width: size, height: size }}>
      {!reduceMotion && (moves || moved)
        ? <Moving key={`${clip}-${loaded}`} clip={clip} size={size} playing={playing} progress={progress} weighted={loaded} />
        : <Still clip={clip} size={size} weighted={loaded} ghost={reduceMotion} />}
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

function Pose({ clip, phase, weighted, flat }: { clip: MoveClip; phase: number; weighted: boolean; flat?: string }) {
  const [x, y, scale] = CLIPS[clip].view;
  const frame = solve(clip, phase, weighted);
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      {cardsFor(clip, weighted).map(({ slot, art, far }) => {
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

const Still = memo(function Still({ clip, size, weighted, ghost }: { clip: MoveClip; size: number; weighted: boolean; ghost: boolean }) {
  const { still, from } = CLIPS[clip];
  const box = `0 0 ${FIELD} ${FIELD}`;
  return (
    <>
      <Svg width={size} height={size} viewBox={box} style={fill}><Backdrop clip={clip} /></Svg>
      {ghost ? (
        <View style={[fill, { opacity: moveLook.ghostOpacity }]}>
          <Svg width={size} height={size} viewBox={box}><Pose clip={clip} phase={from} weighted={weighted} flat={moveLook.ghost} /></Svg>
        </View>
      ) : null}
      <Svg width={size} height={size} viewBox={box} style={fill}><Pose clip={clip} phase={still} weighted={weighted} /><Front clip={clip} />{ghost ? <Way clip={clip} /> : null}</Svg>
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

function Moving({ clip, size, playing, progress, weighted }: { clip: MoveClip; size: number; playing: boolean; progress?: SharedValue<number>; weighted: boolean }) {
  const set = CLIPS[clip];
  const reps = REPS_IN_LOOP[clip] ?? 1;
  const phase = useSharedValue(set.still);
  const side = useSharedValue(0);

  useEffect(() => {
    if (progress) return undefined;
    const still = set.still;
    if (!playing) {
      // Ease along the movement itself, whichever way is shorter, and rest in the still pose.
      const now = phase.value;
      const left = still - now - Math.round(still - now);
      phase.value = withTiming(now + left, {
        duration: Math.abs(left) * REP_SECONDS[clip] * 1000 * moveLook.settle, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never,
      });
      return () => cancelAnimation(phase);
    }
    const start = phase.value % reps;
    const ms = REP_SECONDS[clip] * 1000;
    phase.value = start;
    phase.value = withRepeat(withTiming(start + reps, { duration: ms * reps, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [playing, progress, clip, reps, set.still, phase]);

  // Driven from outside, each new rep of the march takes the other leg.
  useAnimatedReaction(() => progress?.value ?? 0, (now, before) => {
    if (before !== null && before - now > 0.5) side.value = 1 - side.value;
  });

  const frame = useDerivedValue(() => solve(clip, progress ? Math.min(0.9999, Math.max(0, progress.value)) + side.value : phase.value, weighted));
  const cards = useMemo(() => cardsFor(clip, weighted), [clip, weighted]);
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
 * or bodyweight; and clip names. Press a figure to stop and start it.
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
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Stop or start ${clip}`} onPress={() => setPlaying(!playing)}>
      <CoachMove clip={clip} size={size} playing={playing} reduceMotion={words.includes('reduced')} progress={driven ? drive : undefined}
        weighted={words.includes('weighted') ? true : words.includes('bodyweight') ? false : undefined} />
      <Text style={{ color: labLook.ink, fontSize: labLook.label }}>{clip}</Text>
    </Pressable>
  );
}
