import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, Platform, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { AthleteProps, Clip } from './contract';
import { clips } from './poses';
import { buildMesh } from './render/body';
import { createRenderer } from './render/gpu';
import type { Mesh } from './render/mesh';
import { advance, synchronize, type Clock, type SurfaceContext } from './render/playback';
import { pngUri } from './render/png';
import { camera } from './render/space';
import { still } from './render/still';
import { Surface } from './render/Surface';

type Size = { w: number; h: number };

function Poster({ mesh, clip, phase, view, w, h }: Size & {
  mesh: Mesh; clip: Clip; phase: number; view: Float32Array;
}) {
  const uri = useMemo(() => {
    const scale = Math.min(2, 480/Math.max(w,h));
    const width = Math.max(1,Math.round(w*scale));
    const height = Math.max(1,Math.round(h*scale));
    return pngUri(still(mesh,clip.pose(phase),view,width,height),width,height);
  }, [mesh, clip, phase, view, w, h]);
  return <Image accessible={false} source={{ uri }} resizeMode="contain" style={StyleSheet.absoluteFill} />;
}

function Stage({ props, clockRef, w, h }: Size & { props: AthleteProps; clockRef: React.RefObject<Clock> }) {
  const { movement, variant, angle, mirrored, phase, playing, speed } = props;
  const clip = clips[movement];
  const mesh = useMemo(() => buildMesh(clip.pose(0),variant), [clip,variant]);
  const view = useMemo(() => camera(clip,w/h,angle,mirrored), [clip,w,h,angle,mirrored]);
  const reduced = useReduceMotion();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [visible, setVisible] = useState(true);
  const [context, ready] = useState<SurfaceContext | null>(null);
  const [failed, setFailed] = useState<Clock | null>(null);
  const renderer = useRef<ReturnType<typeof createRenderer> | null>(null);
  const lastFrame = useRef<number | undefined>(undefined);
  const fail = useCallback(() => setFailed({ ...clockRef.current }), [clockRef]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setForeground(state === 'active'));
    setForeground(AppState.currentState === 'active');
    return () => listener.remove();
  }, []);

  useLayoutEffect(() => {
    if (!context || failed) return;
    try {
      renderer.current = createRenderer(context.gl,context.present);
    } catch {
      fail();
    }
    return () => {
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, [context, failed, fail]);

  useLayoutEffect(() => {
    const display = renderer.current;
    const clock = clockRef.current;
    const changed = clock.movement !== movement;
    const rate = synchronize(clock,props,reduced,foreground && visible);
    // Keep time across camera updates, but never count time spent suspended.
    if (changed || !display || !rate || failed) lastFrame.current = undefined;
    if (!display || !foreground || !visible || failed) return;
    let request: number | undefined;
    function draw(time?: number) {
      if (time !== undefined) {
        advance(clock,time-(lastFrame.current ?? time),rate,clip.durationMs);
        lastFrame.current = time;
      }
      try {
        display?.draw(mesh,clip.pose(clock.phase),view);
      } catch {
        fail();
        return;
      }
      if (rate > 0) request = requestAnimationFrame(draw);
    }
    draw();
    return () => { if (request !== undefined) cancelAnimationFrame(request); };
  }, [clockRef, context, failed, fail, foreground, visible, reduced, mesh, clip, view, movement, phase, playing, speed]);

  if (failed) {
    const position = phase ?? (failed.movement === movement ? failed.phase : 0);
    return <Poster mesh={mesh} clip={clip} phase={Number.isFinite(position) ? position : 0} view={view} w={w} h={h} />;
  }
  return <Surface ready={ready} fail={fail} visible={setVisible} w={w} h={h} />;
}

export function Athlete(props: AthleteProps) {
  const [{ w, h }, resize] = useState<Size>({ w: 0, h: 0 });
  const clockRef = useRef<Clock>({ movement: props.movement, phase: 0 });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={props.label}
      pointerEvents="none" style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => resize({ w: layout.width, h: layout.height })}>
      {w > 0 && h > 0 && (
        <Stage key={Platform.OS === 'web' ? 'canvas' : `${w}x${h}`} props={props} clockRef={clockRef} w={w} h={h} />
      )}
    </View>
  );
}
