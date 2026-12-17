import type { AthleteProps } from '../contract';

export type SurfaceContext = { gl: WebGLRenderingContext; present: () => void };
export type SurfaceProps = {
  ready: (ctx: SurfaceContext) => void;
  fail: () => void;
  visible: (inView: boolean) => void;
  w: number;
  h: number;
};

export type Clock = { movement: AthleteProps['movement']; phase: number };

export function synchronize(clock: Clock, props: AthleteProps, reduced: boolean, active: boolean) {
  if (clock.movement !== props.movement) {
    clock.movement = props.movement;
    clock.phase = 0;
  }
  if (props.phase !== undefined) {
    clock.phase = Number.isFinite(props.phase) ? props.phase - Math.floor(props.phase) : 0;
    return 0;
  }
  const speed = props.speed ?? 1;
  return active && props.playing && !reduced && Number.isFinite(speed) && speed > 0 ? speed : 0;
}

export function advance(clock: Clock, elapsedMs: number, speed: number, durationMs: number) {
  clock.phase = (clock.phase + Math.max(0,elapsedMs) * speed / durationMs) % 1;
}
