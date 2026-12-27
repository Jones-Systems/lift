import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, PanResponder, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { AthleteProps, Clip } from './contract';
import { clips } from './poses';
import { buildMesh } from './render/body';
import { createRenderer } from './render/gpu';
import type { Mesh } from './render/mesh';
import { advance, synchronize, type Clock, type SurfaceContext } from './render/playback';
import { pngUri } from './render/png';
import { turntable } from './render/space';
import { still } from './render/still';
import { Surface } from './render/Surface';
import { aim, drag, release, startTurn, stepTurn, type Turn } from './render/turn';

type Size = { w: number; h: number };
type Wheel = { turn: Turn; /** Draws a frame when nothing else is asking for one. */ wake: () => void };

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

function Stage({ props, clockRef, wheel, w, h }: Size & {
  props: AthleteProps; clockRef: React.RefObject<Clock>; wheel: Wheel;
}) {
  const { movement, variant, angle = 0, mirrored, phase, playing, speed, turnable } = props;
  const clip = clips[movement];
  const mesh = useMemo(() => buildMesh(clip.pose(0),variant), [clip,variant]);
  const table = useMemo(() => turntable(clip,w/h,mirrored), [clip,w,h,mirrored]);
  const reduced = useReduceMotion();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [visible, setVisible] = useState(true);
  const [context, ready] = useState<SurfaceContext | null>(null);
  const [failed, setFailed] = useState<Clock | null>(null);
  const renderer = useRef<ReturnType<typeof createRenderer> | null>(null);
  const lastFrame = useRef<number | undefined>(undefined);
  const tell = useRef(props);
  tell.current = props;
  const fail = useCallback(() => { setFailed({ ...clockRef.current }); tell.current.onFail?.(); }, [clockRef]);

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
    const { turn } = wheel;
    const changed = clock.movement !== movement;
    const rate = synchronize(clock,props,reduced,foreground && visible);
    aim(turn,angle,reduced || !turnable);
    // Keep time across camera updates, but never count time spent suspended.
    if (changed || !display || !rate || failed) lastFrame.current = undefined;
    if (!display || !foreground || !visible || failed) return;
    let request: number | undefined;
    function draw(time?: number) {
      request = undefined;
      let turning = turn.held || turn.angle !== turn.goal;
      if (time !== undefined) {
        const passed = time-(lastFrame.current ?? time);
        if (advance(clock,passed,rate,clip.durationMs)) tell.current.onLap?.();
        turning = reduced ? turn.held : stepTurn(turn,passed,variant);
        lastFrame.current = time;
      }
      try {
        display?.draw(mesh,clip.pose(clock.phase),table(turn.angle,turnable));
      } catch {
        fail();
        return;
      }
      if (rate > 0 || turning) request = requestAnimationFrame(draw);
      else lastFrame.current = undefined;
    }
    draw();
    wheel.wake = () => { request ??= requestAnimationFrame(draw); };
    return () => {
      wheel.wake = () => {};
      if (request !== undefined) cancelAnimationFrame(request);
    };
  }, [clockRef, wheel, context, failed, fail, foreground, visible, reduced, mesh, clip, table, variant, angle, turnable, movement, phase, playing, speed]);

  if (failed) {
    const position = phase ?? (failed.movement === movement ? failed.phase : 0);
    return <Poster mesh={mesh} clip={clip} phase={Number.isFinite(position) ? position : 0} view={table(angle)} w={w} h={h} />;
  }
  return <Surface ready={ready} fail={fail} visible={setVisible} w={w} h={h} />;
}

// The page still scrolls under a vertical swipe; only sideways movement turns the figure.
const turnStyle = Platform.OS === 'web'
  ? { cursor: 'grab', touchAction: 'pan-y', userSelect: 'none' } as unknown as ViewStyle : undefined;

export function Athlete(props: AthleteProps) {
  const [{ w, h }, resize] = useState<Size>({ w: 0, h: 0 });
  const { turnable, enter, angle = 0 } = props;
  const reduced = useReduceMotion();
  const clockRef = useRef<Clock>({ movement: props.movement, phase: 0 });
  const [wheel] = useState<Wheel>(() => ({ turn: startTurn(angle, !!enter && !reduced), wake: () => {} }));
  const settings = useRef({ reduced, side: 1 });
  settings.current = { reduced, side: props.mirrored ? -1 : 1 };
  const [pan] = useState(() => {
    let last = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, move) => Math.abs(move.dx) > 6 && Math.abs(move.dx) > Math.abs(move.dy),
      onPanResponderGrant: () => {
        last = 0;
        wheel.turn.held = true;
        wheel.wake();
      },
      onPanResponderMove: (_, move) => {
        drag(wheel.turn, (move.dx - last) * settings.current.side);
        last = move.dx;
        wheel.wake();
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, move) => {
        release(wheel.turn, move.vx * 1000 * settings.current.side, settings.current.reduced);
        wheel.wake();
      },
      onPanResponderTerminate: () => { release(wheel.turn, 0, true); },
    });
  });
  const nudge = (degrees: number) => {
    wheel.turn.goal += degrees;
    if (reduced) wheel.turn.angle = wheel.turn.goal;
    wheel.wake();
  };
  const keys = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (event: { key: string; preventDefault(): void }) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    nudge(event.key === 'ArrowLeft' ? 45 : -45);
  } } : null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={props.label}
      {...(turnable ? {
        ...pan.panHandlers, ...keys, accessibilityHint: 'Drag sideways to turn the figure.',
        accessibilityActions: [{ name: 'left', label: 'Turn left' }, { name: 'right', label: 'Turn right' }],
        onAccessibilityAction: ({ nativeEvent: { actionName } }) => nudge(actionName === 'left' ? 45 : -45),
      } : null)}
      pointerEvents={turnable ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, turnable && turnStyle]}
      onLayout={({ nativeEvent: { layout } }) => resize({ w: layout.width, h: layout.height })}>
      {w > 0 && h > 0 && (
        <Stage key={Platform.OS === 'web' ? 'canvas' : `${w}x${h}`} props={props} clockRef={clockRef} wheel={wheel} w={w} h={h} />
      )}
    </View>
  );
}
