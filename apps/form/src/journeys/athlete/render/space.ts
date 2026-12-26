import type { Clip, Point } from '../contract';

export const X: Point = [1, 0, 0];
export const Y: Point = [0, 1, 0];
export const Z: Point = [0, 0, 1];
export const add = (a: Point, b: Point): Point => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
export const sub = (a: Point, b: Point): Point => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
export const mul = (a: Point, k: number): Point => [a[0]*k, a[1]*k, a[2]*k];
export const dot = (a: Point, b: Point) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross = (a: Point, b: Point): Point => [
  a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0],
];
export const unit = (a: Point, fallback = Y) => {
  const length = Math.sqrt(dot(a, a));
  return length < 1e-6 ? fallback : mul(a, 1 / length);
};
export const mid = (a: Point, b: Point) => mul(add(a, b), 0.5);

export type Frame = { o: Point; x: Point; y: Point; z: Point };
export function frame(o: Point, axis: Point, right = Z): Frame {
  const y = unit(axis);
  const x = unit(cross(y, right), Math.abs(y[0]) < 0.9 ? unit(cross(y, X)) : unit(cross(y, Y)));
  return { o, x, y, z: cross(x, y) };
}

export function place(f: Frame, p: Point): Point {
  return add(f.o, add(mul(f.x, p[0]), add(mul(f.y, p[1]), mul(f.z, p[2]))));
}

type Mark = readonly [point: Point, radius: number];
/** Every extremity across the whole rep, so framing never zooms while the figure moves. */
function outline(clip: Clip): Mark[] {
  const marks: Mark[] = [];
  for (const phase of [0,0.25,0.5]) {
    const pose = clip.pose(phase);
    marks.push([pose.head,0.16],[pose.pelvis,0.19]);
    for (const limb of [pose.left,pose.right]) {
      marks.push([limb.shoulder,0.11],[limb.elbow,0.08],[limb.grip,0.12],
        [limb.knee,0.10],[limb.ankle,0.115],[limb.toe,0.073]);
    }
    for (const weight of pose.weights) marks.push([weight.center,0.18]);
    if (pose.support) {
      const { center, size } = pose.support;
      for (const sign of [-1,1]) {
        for (const side of [-1,1]) {
          marks.push([add(center, [size[0]*sign/2,size[1]/2,size[2]*side/2]),0.03],
            [add(center, [size[0]*sign/2,-size[1]/2,size[2]*side/2]),0.03]);
        }
      }
    }
  }
  return marks;
}

function axes(clip: Clip, angle: number) {
  const yaw = (clip.azimuth + angle) * Math.PI / 180;
  const pitch = 0.115;
  const eye: Point = [Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch)];
  const across: Point = [Math.cos(yaw), 0, -Math.sin(yaw)];
  return { eye, across, vertical: cross(eye,across) };
}

// Column-major matrices. Points are in metres, with the camera looking toward -Z at zero azimuth.
/**
 * A camera that can be turned freely. A prone athlete can use a wide canvas, while a standing one
 * can use the height of a portrait canvas. `steady` keeps the figure close to its opening size.
 */
export function turntable(clip: Clip, aspect: number, mirrored = false) {
  const marks = outline(clip);
  const fit = ({ across, vertical }: ReturnType<typeof axes>) => marks.reduce((span, [point, radius]) => {
    const delta = sub(point,clip.target);
    return Math.max(span, 2*(Math.abs(dot(delta,vertical))+radius), 2*(Math.abs(dot(delta,across))+radius)/aspect);
  }, clip.span / Math.max(1,aspect));
  const opening = fit(axes(clip,0));
  return (angle: number, steady = false) => {
    const view = axes(clip,angle);
    const { eye, across, vertical } = view;
    const scale = 2 / Math.max(fit(view), steady ? opening*0.92 : 0);
    const dx = mul(across, (mirrored ? -1 : 1) * scale / aspect);
    const dy = mul(vertical, scale);
    const dz = mul(eye, -0.25);
    return new Float32Array([
      dx[0], dy[0], dz[0], 0, dx[1], dy[1], dz[1], 0, dx[2], dy[2], dz[2], 0,
      -dot(clip.target, dx), -dot(clip.target, dy), -dot(clip.target, dz), 1,
    ]);
  };
}
export const camera = (clip: Clip, aspect: number, angle = 0, mirrored = false) => turntable(clip,aspect,mirrored)(angle);

export function project(matrix: Float32Array, p: Point): Point {
  const [x,y,z] = p;
  return [matrix[0]*x + matrix[4]*y + matrix[8]*z + matrix[12],
    matrix[1]*x + matrix[5]*y + matrix[9]*z + matrix[13],
    matrix[2]*x + matrix[6]*y + matrix[10]*z + matrix[14]];
}

/** Where the floor under the athlete appears, as shares of the canvas height: its middle, and one metre. */
export function floor(clip: Clip, aspect: number) {
  const view = camera(clip,aspect);
  const [,y] = project(view,[clip.target[0],0,clip.target[2]]);
  return { y: (1 - y) / 2, metre: view[5] / 2 };
}
