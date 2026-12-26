// The moving figure on its own small patch of garden. The shared paper rig draws the body; this stage adds the ground,
// the chair, counter, wall or band the movement needs, and any weight, which follows the hand frame by frame.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { sampleClip } from '../../shared/figure/clip';
import { PaperRigSvg } from '../../shared/figure/PaperRigSvg';
import { clampAngles, contactAt, contactPoint, RIG_BOX, solveRig } from '../../shared/figure/rig';
import { Txt, useGardenUi } from '../ui';
import { space } from '../tokens';
import { phaseOf, type GardenFigure, type Prop, type Tool } from './figures';
import { scenery } from './plantokens';

type Tones = Readonly<Record<keyof typeof scenery.standard, string>>;
const HAND_NEAR = 5;
const HAND_FAR = 8;
const FEET = ['nearToe', 'nearHeel', 'farToe', 'farHeel'] as const;
/** Everything the rig draws for a stepping figure sits above its mat, so the mat can be left out. */
const ABOVE_MAT = 216.6;
const CENTRE = 112;
/** Where the band is tied, in rig units. */
const TIE = [214, 84] as const;

type Pose = Readonly<{ tx: number; ty: number; near: readonly [number, number, number]; far: readonly [number, number, number] }>;

/** One figure. `playing` loops it; otherwise it holds the `start` or `finish` pose. */
export function MoveFigure({ figure, size, playing, hold = 'start', label, bare }: { figure: GardenFigure; size: number; playing: boolean; hold?: 'start' | 'finish'; label: string; bare?: boolean }) {
  const { clear } = useGardenUi();
  const tones = scenery[clear ? 'clear' : 'standard'];
  const { clip, steps } = figure;
  const phase = useSharedValue(phaseOf(clip, figure[hold]));
  const still = phaseOf(clip, figure[hold]);
  useEffect(() => {
    cancelAnimation(phase);
    if (!playing) { phase.value = still; return undefined; }
    phase.value = 0;
    phase.value = withRepeat(withTiming(1, { duration: clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [clip, phase, playing, still]);
  const pose = useDerivedValue<Pose>(() => {
    const solved = solveRig(clampAngles(sampleClip(clip, phase.value)), clip.anchor, clip.at);
    let tx = 0;
    let ty = 0;
    if (steps) {
      let low = 0;
      for (const name of FEET) low = Math.max(low, contactAt(solved, name)[1]);
      tx = CENTRE - solved[0];
      ty = RIG_BOX.ground - low;
    }
    const near = contactPoint(solved, HAND_NEAR, [0, 8]);
    const far = contactPoint(solved, HAND_FAR, [0, 8]);
    return { tx, ty, near: [near[0] + tx, near[1] + ty, solved[HAND_NEAR * 3 + 2]], far: [far[0] + tx, far[1] + ty, solved[HAND_FAR * 3 + 2]] };
  });
  const scale = size / RIG_BOX.width;
  const body = useAnimatedStyle(() => ({ transform: [{ translateX: pose.value.tx * scale }, { translateY: pose.value.ty * scale }] }));
  const held = figure.held;
  const both = held === 'both';
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size }}>
      {bare ? null : <Backdrop size={size} tones={tones} />}
      <Scene prop={figure.prop} size={size} tones={tones} />
      {both ? <Weight pose={pose} hand="far" tool={figure.tool} scale={scale} tones={tones} upright={false} /> : null}
      {steps ? (
        <Reanimated.View style={[s.over, { width: size, height: ABOVE_MAT * scale, overflow: 'hidden' }, body]}>
          <PaperRigSvg clip={clip} state="demo" progress={phase} size={size} />
        </Reanimated.View>
      ) : <View style={s.over}><PaperRigSvg clip={clip} state="demo" progress={phase} size={size} /></View>}
      {both || held === 'side' || held === 'chest' ? <Weight pose={pose} hand="near" tool={figure.tool} scale={scale} tones={tones} upright={held === 'chest'} /> : null}
      {held === 'band' ? <Band pose={pose} scale={scale} tones={tones} /> : null}
    </View>
  );
}

/** For people who prefer no motion: the start and the finish, side by side. */
export function StartFinish({ figure, size, label }: { figure: GardenFigure; size: number; label: string }) {
  return (
    <View style={s.pair}>
      {(['start', 'finish'] as const).map((hold) => (
        <View key={hold} style={s.one}>
          <MoveFigure figure={figure} size={size} playing={false} hold={hold} label={`${label}, ${hold}`} />
          <Txt role="label" tone="soft">{hold === 'start' ? 'Start' : 'Finish'}</Txt>
        </View>
      ))}
    </View>
  );
}

function Layer({ size, children }: { size: number; children: ReactNode }) {
  return <Svg width={size} height={size} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`} style={s.over}>{children}</Svg>;
}

function Backdrop({ size, tones }: { size: number; tones: Tones }) {
  return (
    <Layer size={size}>
      <Path d="M120 12 C176 10 226 48 230 112 C233 160 224 196 200 214 L36 214 C14 194 6 154 12 108 C20 50 64 14 120 12 Z" fill={tones.sky} />
      <Path d="M2 214 C24 196 70 200 112 198 C160 196 214 194 236 212 C244 226 206 238 128 239 C58 240 -6 234 2 214 Z" fill={tones.ground} />
      <Path d="M20 216 q3 -10 6 0 q2 -14 7 -1 q4 -8 6 2 Z M206 214 q3 -11 6 0 q3 -13 7 0 q4 -7 5 2 Z" fill={tones.groundDeep} />
    </Layer>
  );
}

function Scene({ prop, size, tones }: { prop: Prop; size: number; tones: Tones }) {
  if (prop === 'none') return null;
  return (
    <Layer size={size}>
      {prop === 'chair' ? (
        <>
          <Path d="M64 178 L59 228 M108 178 L112 228" stroke={tones.woodDeep} strokeWidth={6} strokeLinecap="round" />
          <Path d="M63 182 C60 160 55 138 50 116" stroke={tones.woodDeep} strokeWidth={6} strokeLinecap="round" fill="none" />
          <Path d="M45 113 C47 107 57 106 60 110 L65 142 C64 147 55 148 52 144 Z" fill={tones.wood} />
          <Path d="M57 175 C70 172 98 172 113 175 C117 179 116 184 111 185 L61 185 C55 184 54 178 57 175 Z" fill={tones.wood} />
        </>
      ) : null}
      {prop === 'counter' ? (
        <>
          <Path d="M168 145 L234 145 L234 229 L170 229 Z" fill={tones.wall} />
          <Path d="M176 155 L200 155 L200 220 L177 220 Z M207 155 L230 155 L230 220 L207 220 Z" fill={tones.wallDeep} />
          <Path d="M150 135 C172 132 214 132 239 134 L239 146 C212 148 174 148 151 146 C147 143 147 138 150 135 Z" fill={tones.wood} />
        </>
      ) : null}
      {prop === 'wall' ? (
        <>
          <Path d="M158 18 C166 15 176 16 184 19 L186 229 L159 229 Z" fill={tones.wall} />
          <Path d="M176 17 L184 19 L186 229 L178 229 Z" fill={tones.wallDeep} />
        </>
      ) : null}
      {prop === 'worktop' ? (
        <>
          <Path d="M156 114 L161 228 M206 114 L202 228" stroke={tones.woodDeep} strokeWidth={6} strokeLinecap="round" />
          <Path d="M142 104 C160 101 200 101 217 104 C221 108 220 114 215 115 L145 115 C139 114 138 107 142 104 Z" fill={tones.wood} />
        </>
      ) : null}
      {prop === 'post' ? (
        <>
          <Path d="M210 34 C214 30 222 31 224 36 L226 229 L210 229 Z" fill={tones.wood} />
          <Rect x={208} y={TIE[1] - 6} width={19} height={12} rx={5} fill={tones.band} />
        </>
      ) : null}
    </Layer>
  );
}

/** A dumbbell or kettlebell in the hand it belongs to. The gap in the middle is where the hand holds it. */
function Weight({ pose, hand, tool, scale, tones, upright }: { pose: SharedValue<Pose>; hand: 'near' | 'far'; tool: Tool; scale: number; tones: Tones; upright: boolean }) {
  const box = 52 * scale;
  const moved = useAnimatedStyle(() => {
    const [x, y] = pose.value[hand];
    return { transform: [{ translateX: x * scale - box / 2 }, { translateY: y * scale - box / 2 }] };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[s.over, moved]}>
      <Svg width={box} height={box} viewBox="-26 -26 52 52">
        {tool === 'dumbbell' && upright ? (
          <>
            <Path d="M-10 -17 C-6 -20 6 -20 10 -17 L10 -9 C6 -7 -6 -7 -10 -9 Z M-10 9 C-6 7 6 7 10 9 L10 17 C6 20 -6 20 -10 17 Z" fill={tones.iron} />
            <Path d="M-2.6 -10 L2.6 -10 L2.6 10 L-2.6 10 Z" fill={tones.ironLight} />
          </>
        ) : null}
        {tool === 'dumbbell' && !upright ? (
          <>
            <Path d="M-17 -8 C-19 -4 -19 4 -17 8 L-9 8 C-7 4 -7 -4 -9 -8 Z M17 -8 C19 -4 19 4 17 8 L9 8 C7 4 7 -4 9 -8 Z" fill={tones.iron} />
            <Path d="M-15 -4 L-15 3 M11 -4 L11 3" stroke={tones.ironLight} strokeWidth={2} strokeLinecap="round" />
          </>
        ) : null}
        {tool === 'kettlebell' ? (
          <>
            <Path d="M-7 8 C-10 -2 -7 -5 0 -5 C7 -5 10 -2 7 8" stroke={tones.iron} strokeWidth={4} fill="none" />
            <Circle cx={0} cy={14} r={10.5} fill={tones.iron} />
            <Ellipse cx={-3.5} cy={11} rx={2.6} ry={4} fill={tones.ironLight} />
          </>
        ) : null}
      </Svg>
    </Reanimated.View>
  );
}

function Band({ pose, scale, tones }: { pose: SharedValue<Pose>; scale: number; tones: Tones }) {
  const length = 100 * scale;
  const strip = 4 * scale;
  const pull = useAnimatedStyle(() => {
    const [x, y] = pose.value.near;
    const dx = x - TIE[0];
    const dy = y - TIE[1];
    const far = Math.sqrt(dx * dx + dy * dy) * scale;
    return { transform: [{ translateX: ((x + TIE[0]) / 2) * scale - length / 2 }, { translateY: ((y + TIE[1]) / 2) * scale - strip / 2 }, { rotate: `${Math.atan2(dy, dx)}rad` }, { scaleX: far / length }] };
  });
  return <Reanimated.View pointerEvents="none" style={[s.over, { width: length, height: strip, borderRadius: strip, backgroundColor: tones.band }, pull]} />;
}

const s = StyleSheet.create({
  over: { position: 'absolute', left: 0, top: 0 },
  pair: { flexDirection: 'row', justifyContent: 'center', gap: space.s10 },
  one: { alignItems: 'center', gap: space.s4 },
});
