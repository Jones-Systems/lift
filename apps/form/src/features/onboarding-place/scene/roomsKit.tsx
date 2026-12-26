// What every built thing shares: one floor-anchored world, pieces that each arrive in their own way, and slow air.
import { createContext, memo, useContext, useEffect, useId, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { Timed, useStage, type Box } from './stage';

/* ---------------- one world ---------------- */

/** How far walls and floors reach, so the smallest phone at its widest view never sees an edge. */
export const WORLD = { x: -260, w: 910, up: -1000, down: 1000 } as const;

/** Everything standing on the floor moves with one camera transform. Children place themselves in world units. */
export function FloorWorld({ children }: { children: ReactNode }) {
  const { cam, width, unit } = useStage();
  const style = useAnimatedStyle(() => {
    const z = cam.roomZoom.value;
    return { transform: [{ translateX: width / 2 - cam.x.value * unit * z }, { translateY: cam.floor.value }, { scale: z }] };
  });
  return <Reanimated.View pointerEvents="none" style={[s.world, style]}>{children}</Reanimated.View>;
}

/* ---------------- how things arrive ---------------- */

export type Way = Readonly<{
  /** When this piece moves, as a part (0..1) of the whole building time. */
  at: readonly [number, number];
  /** Where it comes from, in world units, degrees and scale. */
  x?: number; y?: number; turn?: number; sx?: number; sy?: number; skew?: number;
  /** The point it turns and grows around, 0..1 across and down its box. */
  origin?: readonly [number, number];
  ease?: 'out' | 'back' | 'drop';
  fade?: boolean;
}>;

export function eased(kind: 'out' | 'back' | 'drop', t: number): number {
  'worklet';
  // Goes a hair past its place and comes to rest.
  if (kind === 'back') { const u = t - 1; return 1 + 1.7 * u * u * u + 0.7 * u * u; }
  if (kind === 'drop') {
    // Lowered with real weight: quick at first, slower near the end, and one small give as it takes the load.
    if (t < 0.78) { const u = t / 0.78; return u * u * (3 - 2 * u); }
    return 1 - 0.006 * Math.sin(((t - 0.78) / 0.22) * Math.PI);
  }
  return 1 - (1 - t) ** 3;
}

export function spanOf(v: number, from: number, to: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (v - from) / (to - from)));
}

/** The building progress of the room a piece belongs to, and the air that moves through it. */
export const BuildContext = createContext<{ build: SharedValue<number>; air: SharedValue<number>; puff: SharedValue<number> } | null>(null);
export function useBuild() {
  const value = useContext(BuildContext);
  if (!value) throw new Error('Pieces belong to a room');
  return value;
}

/** One slow breath of air, 0..1, that starts and ends in the same place. It rests when nothing should move. */
export function useAir(moving: boolean): SharedValue<number> {
  const air = useSharedValue(0);
  useEffect(() => {
    if (!moving) { cancelAnimation(air); air.value = withTiming(0, { duration: 300, reduceMotion: ReduceMotion.Never }); return undefined; }
    air.value = 0;
    air.value = withRepeat(withTiming(1, { duration: 16000, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(air);
  }, [air, moving]);
  return air;
}

/** Sideways push of the air at this moment, -1..1: a few soft gusts with quiet between them. */
export function gust(air: number, phase: number, waves = 4): number {
  'worklet';
  const a = air * Math.PI * 2;
  const strength = 0.25 + 0.75 * Math.sin(a / 2 + phase * 0.4) ** 2;
  return Math.sin(a * waves + phase * 6.283) * strength * Math.min(1, Math.min(air, 1 - air) * 20);
}

/** One gust, 0..1 while it passes and 1 when it is over. It starts again each time `breeze` goes up. */
export function useGust(breeze: number, calm: boolean): SharedValue<number> {
  const puff = useSharedValue(1);
  const last = useRef(breeze);
  useEffect(() => {
    const more = breeze > last.current;
    last.current = breeze;
    if (calm) { cancelAnimation(puff); puff.value = 1; return; }
    if (!more) return;
    puff.value = 0;
    puff.value = withTiming(1, { duration: 2600, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
  }, [breeze, calm, puff]);
  return puff;
}

/** Push of the gust on something `phase` (0..1) of the way across: it swells, lets go, and swings back to rest. */
export function blow(puff: number, phase = 0): number {
  'worklet';
  const u = (puff - 0.14 * phase) / 0.86;
  if (u <= 0 || u >= 1) return 0;
  if (u < 0.2) { const v = u / 0.2; return v * v * (3 - 2 * v); }
  const v = u - 0.2;
  return Math.exp(-4.4 * v) * Math.cos(v * 9.6) * (1 - v / 0.8);
}

/** `gust` is how much more a passing gust moves this piece than the quiet air does. */
export type Sway = Readonly<{ turn?: number; skew?: number; sx?: number; sy?: number; phase?: number; waves?: number; gust?: number }>;

/** One drawn piece of the place. */
export const Piece = memo(function Piece({ box, way, sway, children }: {
  box: Box; way?: Way; sway?: Sway;
  /** Draws in world units. `id` is a prefix for gradient names that no other piece shares. */
  children: (p: Palette, id: string) => ReactNode;
}) {
  const { unit } = useStage();
  const { build, air, puff } = useBuild();
  const style = useAnimatedStyle(() => {
    let x = 0; let y = 0; let turn = 0; let sx = 1; let sy = 1; let skew = 0; let opacity = 1;
    if (way) {
      const t = spanOf(build.value, way.at[0], way.at[1]);
      const left = 1 - eased(way.ease ?? 'out', t);
      x = (way.x ?? 0) * left; y = (way.y ?? 0) * left; turn = (way.turn ?? 0) * left; skew = (way.skew ?? 0) * left;
      sx = 1 + ((way.sx ?? 1) - 1) * left; sy = 1 + ((way.sy ?? 1) - 1) * left;
      opacity = way.fade ? Math.min(1, t * 3) : t > 0 ? 1 : 0;
    }
    if (sway) {
      const g = gust(air.value, sway.phase ?? 0, sway.waves ?? 4) + (sway.gust ?? 3) * blow(puff.value, sway.phase ?? 0);
      turn += (sway.turn ?? 0) * g; skew += (sway.skew ?? 0) * g; sx += (sway.sx ?? 0) * g; sy += (sway.sy ?? 0) * g;
    }
    return { opacity, transform: [{ translateX: x * unit }, { translateY: y * unit }, { rotate: `${turn}deg` }, { skewX: `${skew}deg` }, { scaleX: Math.max(0.001, sx) }, { scaleY: Math.max(0.001, sy) }] };
  });
  const [ox, oy] = way?.origin ?? [0.5, 0.5];
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed(box, unit), { transformOrigin: `${ox * 100}% ${oy * 100}%` }, style]}>
      <Drawing box={box}>{children}</Drawing>
    </Reanimated.View>
  );
});

export function placed(box: Box, unit: number) {
  return { left: box.x * unit, top: box.y * unit, width: box.w * unit, height: box.h * unit };
}

/** The drawing on a piece, carried from one hour's colours to the next. */
export function Drawing({ box, children }: { box: Box; children: (p: Palette, id: string) => ReactNode }) {
  const { unit } = useStage();
  const own = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Timed>
      {(p) => <Svg width={box.w * unit} height={box.h * unit} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}>{children(p, `${own}${p.skyTop.slice(1)}${p.floor.slice(1)}${p.look}`)}</Svg>}
    </Timed>
  );
}

/** A large flat area, drawn as a plain view so it costs no picture memory. */
export const Flat = memo(function Flat({ box, way, color }: { box: Box; way?: Way; color: (p: Palette) => string }) {
  const { unit } = useStage();
  const { build } = useBuild();
  const style = useAnimatedStyle(() => {
    if (!way) return { opacity: 1 };
    const t = spanOf(build.value, way.at[0], way.at[1]);
    const left = 1 - eased(way.ease ?? 'out', t);
    return { opacity: t > 0 ? 1 : 0, transform: [{ translateX: (way.x ?? 0) * left * unit }, { translateY: (way.y ?? 0) * left * unit }] };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed(box, unit), style]}>
      <Timed>{(p) => <View style={[StyleSheet.absoluteFill, { backgroundColor: color(p) }]} />}</Timed>
    </Reanimated.View>
  );
});

/* ---------------- drawing helpers ---------------- */

/** In the clear look every main shape gets a firm edge; in the soft look none does. */
export function edge(p: Palette, width = 2): { stroke?: string; strokeWidth?: number; strokeLinejoin?: 'round' } {
  return p.look === 'clear' ? { stroke: mix(p.ink, p.wood, 0.25), strokeWidth: width, strokeLinejoin: 'round' } : {};
}
export const soft = (p: Palette): boolean => p.look === 'soft';

/** A low shelf under the window, where a rolled mat is put away. */
export function shelf(p: Palette): ReactNode {
  const wood = mix(p.wood, p.wallLight, 0.12);
  return (
    <>
      <Path d="M214 -14 h7 l-5.4 8 h-1.6 Z M261 -14 h7 v8 h-1.6 Z" fill={mix(p.wood, p.woodShade, 0.6)} />
      <Path d="M206 -18 H276 a1 1 0 0 1 1 1 v2 a1 1 0 0 1 -1 1 H206 a1 1 0 0 1 -1 -1 v-2 a1 1 0 0 1 1 -1 Z" fill={wood} {...edge(p, 1.4)} />
      <Path d="M207 -13 H275" stroke={p.shadow} strokeWidth={2} opacity={0.14} />
    </>
  );
}

/** Where a floor line that meets the wall at `x0` is at depth `y` below the wall line. */
export function onFloor(x0: number, y: number): number {
  return 195 + (x0 - 195) * (1 + y / 170);
}

const s = StyleSheet.create({
  world: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  piece: { position: 'absolute' },
});
