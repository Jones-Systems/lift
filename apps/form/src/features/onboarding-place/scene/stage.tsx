// The stage: one camera, one light. Scene art is drawn in world units inside <Layer>, which places it for any
// phone size, moves it with the camera by depth, and carries it from one time of day to the next.
//
// World units: the visible width is always 390 units (x 0..390 when the camera is centred on 195).
//   anchor "horizon": y = 0 is the far lake shore; negative is up, positive is nearer the viewer.
//   anchor "floor":   y = 0 is where the back wall of the place meets its floor.
import { createContext, memo, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import type { Palette } from '../paletteTokens';
import { layout as L, motion as M } from '../tokens';

export type Camera = Readonly<{
  /** World x at the centre of the screen (195 is the resting centre). */
  x: SharedValue<number>;
  zoom: SharedValue<number>;
  roomZoom: SharedValue<number>;
  /** Screen y, in points, of the horizon and of the floor line. */
  horizon: SharedValue<number>;
  floor: SharedValue<number>;
}>;
export type Shot = { x: number; zoom: number; roomZoom: number; horizon: number; floor: number };

type Light = { from: Palette; to: Palette; turn: number; fading: boolean; mix: SharedValue<number> };
type StageValue = { cam: Camera; width: number; height: number; unit: number; calm: boolean; light: Light };
const StageContext = createContext<StageValue | null>(null);

export function useStage(): StageValue {
  const value = useContext(StageContext);
  if (!value) throw new Error('useStage needs a Stage');
  return value;
}

const TRAVEL = Easing.bezier(0.33, 0, 0.12, 1);

export function Stage({ palette, shot, width, height, calm, children }: {
  palette: Palette; shot: Shot; width: number; height: number;
  /** Reduce Motion: the camera cuts, light changes with a short fade, nothing loops. */
  calm: boolean; children: ReactNode;
}) {
  const cam: Camera = {
    x: useSharedValue(shot.x), zoom: useSharedValue(shot.zoom), roomZoom: useSharedValue(shot.roomZoom),
    horizon: useSharedValue(shot.horizon), floor: useSharedValue(shot.floor),
  };
  const settledOnce = useRef(false);
  useEffect(() => {
    // The first measured layouts place the camera; only later changes travel.
    const jump = calm || !settledOnce.current;
    const go = (value: SharedValue<number>, to: number) => {
      value.value = jump ? to : withTiming(to, { duration: M.travel, easing: TRAVEL, reduceMotion: ReduceMotion.Never });
    };
    go(cam.x, shot.x); go(cam.zoom, shot.zoom); go(cam.roomZoom, shot.roomZoom); go(cam.horizon, shot.horizon); go(cam.floor, shot.floor);
    const id = setTimeout(() => { settledOnce.current = true; }, M.firstLayout);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot.x, shot.zoom, shot.roomZoom, shot.horizon, shot.floor, calm]);

  const mix = useSharedValue(1);
  const [light, setLight] = useState({ from: palette, to: palette, turn: 0, fading: false });
  useEffect(() => {
    if (light.to === palette) return;
    cancelAnimation(mix);
    mix.value = 0;
    setLight((l) => ({ from: l.to, to: palette, turn: l.turn + 1, fading: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palette]);
  useEffect(() => {
    if (!light.fading) return undefined;
    const turn = light.turn;
    const settle = () => setLight((l) => (l.turn === turn ? { ...l, from: l.to, fading: false } : l));
    mix.value = withTiming(1, { duration: calm ? M.calm : M.daylight, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }, (done) => {
      if (done) runOnJS(settle)();
    });
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [light.turn, light.fading]);

  const value = useMemo<StageValue>(
    () => ({ cam, width, height, unit: Math.min(width / L.world, L.maxUnit), calm, light: { ...light, mix } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height, calm, light],
  );
  return <StageContext.Provider value={value}>{children}</StageContext.Provider>;
}

/** Draws children with the current palette and cross-fades to the next one when the hour changes. */
export function Timed({ children }: { children: (p: Palette) => ReactNode }) {
  const { light } = useStage();
  const style = useAnimatedStyle(() => ({ opacity: light.mix.value }));
  return (
    <>
      <View style={StyleSheet.absoluteFill}>{children(light.from)}</View>
      {light.fading ? <Reanimated.View key={light.turn} style={[StyleSheet.absoluteFill, style]}>{children(light.to)}</Reanimated.View> : null}
    </>
  );
}

export type Box = Readonly<{ x: number; y: number; w: number; h: number }>;

/**
 * One sheet of scenery. `box` is the drawn area in world units (keep it tight: big sheets cost memory). Children
 * return SVG elements in the same units. depth 0 never moves; 0.3 is far away; 1 is the middle; 1.3 is close.
 */
export const Layer = memo(function Layer({ box, depth = 1, anchor = 'horizon', children, over }: {
  box: Box; depth?: number; anchor?: 'horizon' | 'floor'; children: (p: Palette) => ReactNode;
  /** Extra views (animated pieces) placed over the drawing, positioned with `at()` in points inside this layer. */
  over?: ReactNode;
}) {
  const { cam, width, unit } = useStage();
  const w = box.w * unit;
  const h = box.h * unit;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const onFloor = anchor === 'floor';
  const style = useAnimatedStyle(() => {
    const z = onFloor ? cam.roomZoom.value : 1 + (cam.zoom.value - 1) * depth;
    const pan = (cam.x.value - 195) * depth;
    const base = onFloor ? cam.floor.value : cam.horizon.value;
    return {
      transform: [
        { translateX: width / 2 + (cx - 195 - pan) * unit * z - w / 2 },
        { translateY: base + cy * unit * z - h / 2 },
        { scale: z },
      ],
    };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[s.layer, { width: w, height: h }, style]}>
      <Timed>{(p) => <Svg width={w} height={h} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}>{children(p)}</Svg>}</Timed>
      {over}
    </Reanimated.View>
  );
});

const s = StyleSheet.create({ layer: { position: 'absolute', left: 0, top: 0 } });
