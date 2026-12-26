// The moving figure on its own small patch of garden. The shared movement rig works out the body; this stage adds the ground,
// the chair, counter, bench, wall or band the movement needs, and any weight, which follows the hand frame by frame.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { sampleClip } from '../../shared/figure/clip';
import { clampAngles, contactAt, contactPoint, RIG_BOX, solveRig } from '../../shared/figure/rig';
import { Txt, useGardenUi } from '../ui';
import { space } from '../tokens';
import { Adult, type Tones } from './Adult';
import { phaseOf, type GardenFigure, type Prop, type Tool } from './figures';
import { scenery } from './plantokens';

const HAND_NEAR = 5;
const HAND_FAR = 8;
const NEAR_HAND = [HAND_NEAR, HAND_NEAR] as const;
const FAR_HAND = [HAND_FAR, HAND_FAR] as const;
const BOTH_HANDS = [HAND_NEAR, HAND_FAR] as const;
const FEET = ['nearToe', 'nearHeel', 'farToe', 'farHeel'] as const;
const CENTRE = 112;
/** The middle of a closed hand, from its wrist. */
const GRIP = [0, 8] as const;
/** Where the band is tied, in rig units. */
const TIE = [214, 84] as const;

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
  // The whole body in rig units. A stepping figure is kept in the middle with its lower foot on the ground.
  const solved = useDerivedValue(() => {
    const frame = solveRig(clampAngles(sampleClip(clip, phase.value)), clip.anchor, clip.at);
    if (!steps) return frame;
    let low = 0;
    for (const name of FEET) low = Math.max(low, contactAt(frame, name)[1]);
    const tx = CENTRE - frame[0];
    const ty = RIG_BOX.ground - low;
    return frame.map((value, i) => (i % 3 === 0 ? value + tx : i % 3 === 1 ? value + ty : value));
  });
  const scale = size / RIG_BOX.width;
  const held = figure.held;
  const both = held === 'both';
  const inHand = held === 'shared' ? BOTH_HANDS : both || held === 'side' || held === 'chest' ? NEAR_HAND : null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size }}>
      {bare ? <Shade size={size} fill={figure.outside ? tones.groundDeep : tones.floorDeep} /> : <Backdrop size={size} tones={tones} outside={figure.outside} />}
      <Scene prop={figure.prop} size={size} tones={tones} />
      <Adult solved={solved} size={size} tones={tones}
        behind={both ? <Weight solved={solved} hands={FAR_HAND} tool={figure.tool} scale={scale} tones={tones} upright={false} /> : null}
        held={inHand ? <Weight solved={solved} hands={inHand} tool={figure.tool} scale={scale} tones={tones} upright={held === 'chest'} />
          : held === 'band' ? <Band solved={solved} scale={scale} tones={tones} /> : null} />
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

/** The soft shade under someone standing where the screen has already drawn the ground. */
function Shade({ size, fill }: { size: number; fill: string }) {
  return <Layer size={size}><Path d="M34 227 C50 221 194 221 212 227 C200 233 48 233 34 227 Z" fill={fill} /></Layer>;
}

/** A patch of garden outdoors; a wall, a skirting board and a floor everywhere else. */
function Backdrop({ size, tones, outside }: { size: number; tones: Tones; outside: boolean }) {
  return (
    <Layer size={size}>
      <Path d="M120 12 C176 10 226 48 230 112 C233 160 224 196 200 214 L36 214 C14 194 6 154 12 108 C20 50 64 14 120 12 Z" fill={tones.sky} />
      {outside ? null : <Path d="M20 184 L221 184 C217 196 210 206 200 214 L36 214 C28 204 23 194 20 184 Z" fill={tones.skirting} />}
      <Path d="M2 214 C24 196 70 200 112 198 C160 196 214 194 236 212 C244 226 206 238 128 239 C58 240 -6 234 2 214 Z" fill={outside ? tones.ground : tones.floor} />
      {outside ? <Path d="M20 216 q3 -10 6 0 q2 -14 7 -1 q4 -8 6 2 Z M206 214 q3 -11 6 0 q3 -13 7 0 q4 -7 5 2 Z" fill={tones.groundDeep} /> : null}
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
      {prop === 'low-bench' ? (
        <>
          <Path d="M166 184 L161 229 M222 184 L228 229 M164 210 L226 210" stroke={tones.woodDeep} strokeWidth={6} strokeLinecap="round" />
          <Path d="M149 172 C170 169 218 169 237 172 C241 176 240 184 235 185 L151 185 C146 183 145 176 149 172 Z" fill={tones.wood} />
        </>
      ) : null}
      {prop === 'park-bench' ? (
        <>
          <Path d="M164 184 L160 229 M216 184 L222 229 M220 180 C225 160 229 142 232 124" stroke={tones.iron} strokeWidth={5} strokeLinecap="round" fill="none" />
          <Path d="M226 122 C228 118 235 119 237 122 L234 138 C232 141 226 140 224 137 Z M222 144 C224 140 231 141 233 144 L230 160 C228 163 222 162 220 159 Z" fill={tones.wood} />
          <Path d="M149 172 C168 169 206 169 223 172 C227 176 226 183 221 184 L151 184 C146 182 145 176 149 172 Z" fill={tones.wood} />
          <Path d="M168 170.4 L168 184 M186 170 L186 184 M204 170.4 L204 184" stroke={tones.woodDeep} strokeWidth={1.6} />
        </>
      ) : null}
      {prop === 'park-seat' ? (
        <>
          <Path d="M66 184 L60 229 M106 184 L112 229 M64 180 C60 160 55 138 51 118" stroke={tones.iron} strokeWidth={5} strokeLinecap="round" fill="none" />
          <Path d="M46 114 C48 110 55 109 58 112 L61 128 C60 131 53 132 50 130 Z M51 135 C53 131 60 131 62 134 L66 149 C64 152 57 153 54 150 Z" fill={tones.wood} />
          <Path d="M56 175 C70 172 100 172 115 175 C119 178 118 184 113 185 L60 185 C54 184 53 178 56 175 Z" fill={tones.wood} />
          <Path d="M72 173.4 L72 185 M88 172.8 L88 185 M102 173.2 L102 185" stroke={tones.woodDeep} strokeWidth={1.6} />
        </>
      ) : null}
      {prop === 'tree' ? (
        <>
          <Path d="M160 10 C168 6 184 6 192 12 C188 80 190 150 200 229 L150 229 C158 190 160 90 160 10 Z" fill={tones.bark} />
          <Path d="M172 30 C174 70 171 110 170 150 M182 60 C183 110 184 160 188 206 M165 176 C164 196 161 210 158 222" stroke={tones.barkDeep} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      ) : null}
      {prop === 'fence' ? (
        <>
          <Path d="M152 98 L164 98 L164 229 L152 229 Z M214 98 L226 98 L226 229 L214 229 Z" fill={tones.woodDeep} />
          <Path d="M141 104 C166 101 210 101 238 104 L238 115 C210 117 166 117 142 115 Z M141 146 C166 144 210 144 238 146 L238 156 C210 158 166 158 142 156 Z M141 186 C166 184 210 184 238 186 L238 196 C210 198 166 198 142 196 Z" fill={tones.wood} />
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

/** A dumbbell or kettlebell in the hand, or between the two hands, it belongs to. The gap in the middle is where the hand holds it. */
function Weight({ solved, hands, tool, scale, tones, upright }: { solved: SharedValue<number[]>; hands: readonly [number, number]; tool: Tool; scale: number; tones: Tones; upright: boolean }) {
  const box = 52 * scale;
  const moved = useAnimatedStyle(() => {
    const [ax, ay] = contactPoint(solved.value, hands[0], GRIP);
    const [bx, by] = contactPoint(solved.value, hands[1], GRIP);
    const x = (ax + bx) / 2;
    const y = (ay + by) / 2;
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

function Band({ solved, scale, tones }: { solved: SharedValue<number[]>; scale: number; tones: Tones }) {
  const length = 100 * scale;
  const strip = 4 * scale;
  const pull = useAnimatedStyle(() => {
    const [x, y] = contactPoint(solved.value, HAND_NEAR, GRIP);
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
