import type { Clip, Point, Pose } from './contract';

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

/** Where a point of someone posed upright ends up once they are turned over. */
export function laid({ roll, pivot, to }: NonNullable<Pose['lay']>, p: Point): Point {
  const a = roll*Math.PI/180, [x,y,z] = sub(p,pivot);
  return [to[0]+x, to[1]+y*Math.cos(a)-z*Math.sin(a), to[2]+z*Math.cos(a)+y*Math.sin(a)];
}

/** How far the camera looks down, in radians, and how much space it leaves around someone lying or kneeling on a mat. One design may look from a little higher, set before anything is drawn. */
export const lens = { pitch: 0.115, room: 1 };
// Column-major matrices. Points are in metres, with the camera looking toward -Z at zero azimuth.
export function camera(clip: Clip, aspect: number, angle = 0, mirrored = false) {
  const yaw = (clip.azimuth + angle) * Math.PI / 180;
  const { pitch } = lens;
  const eye: Point = [Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch)];
  const across: Point = [Math.cos(yaw), 0, -Math.sin(yaw)];
  // Fix framing for the whole rep. A prone athlete can use a wide canvas, while
  // a standing one can use the height of a portrait canvas without a moving zoom.
  const vertical = cross(eye,across);
  let span = clip.span / Math.max(1,aspect);
  let lay: Pose['lay'];
  function include(at: Point, radius: number, still = false) {
    const point = lay && !still ? laid(lay, at) : at, delta = sub(point,clip.target);
    span = Math.max(span, 2*(Math.abs(dot(delta,vertical))+radius),
      2*(Math.abs(dot(delta,across))+radius)/aspect);
  }
  for (const phase of [0,0.25,0.5]) {
    const pose = clip.pose(phase); lay = pose.lay;
    include(pose.head,0.16);
    include(pose.pelvis,0.19);
    for (const limb of [pose.left,pose.right]) {
      include(limb.shoulder,0.11);
      include(limb.elbow,0.08);
      include(limb.grip,0.12);
      include(limb.knee,0.10);
      include(limb.ankle,0.115);
      include(limb.toe,0.073);
    }
    for (const weight of pose.weights) include(weight.center,0.18);
    if (pose.support) {
      const { center, size } = pose.support;
      for (const sign of [-1,1]) {
        for (const side of [-1,1]) {
          include(add(center, [size[0]*sign/2,size[1]/2,size[2]*side/2]),0.03,true);
          include(add(center, [size[0]*sign/2,-size[1]/2,size[2]*side/2]),0.03,true);
        }
      }
    }
  }
  const first = clip.pose(0), [head, pelvis] = [first.head, first.pelvis].map((p) => (first.lay ? laid(first.lay, p) : p));
  if (Math.hypot(head[0] - pelvis[0], head[2] - pelvis[2]) > Math.abs(head[1] - pelvis[1])) span *= lens.room;
  const scale = 2 / span;
  const dx = mul(across, (mirrored ? -1 : 1) * scale / aspect);
  const dy = mul(vertical, scale);
  const dz = mul(eye, -0.25);
  return new Float32Array([
    dx[0], dy[0], dz[0], 0, dx[1], dy[1], dz[1], 0, dx[2], dy[2], dz[2], 0,
    -dot(clip.target, dx), -dot(clip.target, dy), -dot(clip.target, dz), 1,
  ]);
}

export function project(matrix: Float32Array, p: Point): Point {
  const [x,y,z] = p;
  return [matrix[0]*x + matrix[4]*y + matrix[8]*z + matrix[12],
    matrix[1]*x + matrix[5]*y + matrix[9]*z + matrix[13],
    matrix[2]*x + matrix[6]*y + matrix[10]*z + matrix[14]];
}
