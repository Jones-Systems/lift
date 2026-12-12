import type { Point, Pose } from '../contract';
import { cross, frame, place, sub, unit } from './space';
import type { Frame } from './space';
import { paint } from './tokens';

// Interleaved position, normal, RGB, joint index and finish. Negative finish is shadow alpha.
export const STRIDE = 11;
export const MAX_JOINTS = 30;
type Anchor = (pose: Pose) => Frame;
export type Mesh = {
  data: Float32Array;
  indices: Uint16Array;
  shadowStart: number;
  anchors: Anchor[];
};

// Profiles are in millimetres, expressed in the local joint frame. Adjacent rows may
// attach to different bones, so the flexing skin shares a continuous indexed surface.
type Row = readonly [y: number, depth: number, breadth: number, x?: number, z?: number,
  value?: number, joint?: number];
type Sculpt = (point: Point, cos: number, sin: number, row: number) => Point;
type Options = {
  sides?: number; finish?: number; sculpt?: Sculpt; power?: number;
  toJointSpace?: (p: Point, joint: number) => Point;
};

export class Model {
  private data: number[] = [];
  private indices: number[] = [];
  private shadows: number[] = [];
  private anchors: Anchor[] = [];

  joint(at: Anchor) {
    this.anchors.push(at);
    return this.anchors.length - 1;
  }

  private vertex(p: Point, n: Point, rgb: number, value: number, joint: number, finish: number) {
    const v = value / 255;
    this.data.push(p[0]*0.001, p[1]*0.001, p[2]*0.001, ...n,
      (rgb >> 16)*v, ((rgb >> 8) & 255)*v, (rgb & 255)*v, joint, finish);
  }

  loft(joint: number, rgb: number, rows: readonly Row[], options: Options = {}) {
    const { sides = 16, finish = 0.08, power = 1, sculpt } = options;
    const base = this.data.length / STRIDE;
    const ring = (i: number, j: number) => i*sides + (j+sides) % sides;
    const shape = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), power);
    const points: Point[] = [];
    rows.forEach(([y, d, w, x = 0, z = 0], i) => {
      for (let j = 0; j < sides; j++) {
        const theta = 2*Math.PI*j/sides;
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        const p: Point = [x + d*shape(c), y, z + w*shape(s)];
        points.push(sculpt ? sculpt(p, c, s, i) : p);
      }
    });
    rows.forEach((row, i) => {
      for (let j = 0; j < sides; j++) {
        const k = ring(i, j);
        const around = sub(points[ring(i, j+1)], points[ring(i, j-1)]);
        const along = sub(points[Math.min(k+sides, points.length-sides+j)], points[Math.max(j, k-sides)]);
        const anchor = row[6] ?? joint;
        const position = options.toJointSpace?.(points[k], anchor) ?? points[k];
        this.vertex(position, unit(cross(along, around)), rgb, row[5] ?? 1, anchor, finish);
        if (i === 0) continue;
        const a = base + k;
        const b = base + ring(i, j+1);
        this.indices.push(a-sides, a, b-sides, b-sides, a, b);
      }
    });
    const last = base + points.length - sides;
    for (let j = 2; j < sides; j++) {
      this.indices.push(base, base+j-1, base+j, last, last+j, last+j-1);
    }
  }

  oval(joint: number, rgb: number, center: Point, radius: Point, sides = 10) {
    const [x,y,z] = center, [d,h,w] = radius;
    this.loft(joint, rgb, [-0.99,-0.72,0,0.72,0.99].map(t => {
      const r = Math.sqrt(1-t*t);
      return [y+h*t, r*d, r*w, x, z];
    }), { sides });
  }

  // A tapered stroke follows a curve in local space (laces, fingers, brows, hair).
  stroke(joint: number, rgb: number, radius: number, path: Point[], sides = 7) {
    const stations = path.map((p, i) => {
      const axis = sub(path[Math.min(path.length-1,i+1)], path[Math.max(0,i-1)]);
      const y = unit(axis);
      return frame(p, y, Math.abs(y[2]) > 0.9 ? [1,0,0] : [0,0,1]);
    });
    for (let i = 1; i < path.length; i++) {
      const f = stations[i];
      f.x = unit(cross(f.y, stations[i-1].z), f.x);
      f.z = cross(f.x, f.y);
    }
    this.loft(joint, rgb, path.map((_,i) => {
      const r = i === 0 || i === path.length-1 ? radius*0.45 : radius;
      return [0,r,r];
    }), { sides, sculpt: (p, _c, _s, i) => place(stations[i], p) });
  }

  shadow(at: (pose: Pose) => Point, rx: number, rz: number, alpha: number) {
    const joint = this.joint(pose => {
      const [x,,z] = at(pose);
      return frame([x,0,z], [0,1,0]);
    });
    const base = this.data.length / STRIDE;
    const n = 24;
    this.vertex([0,0,0], [0,1,0], paint.shade, 1, joint, -alpha);
    for (let j = 0; j < n; j++) {
      const angle = Math.PI*2*j/n;
      this.vertex([rx*Math.cos(angle),0,rz*Math.sin(angle)], [0,1,0], paint.shade, 1, joint, -0.0001);
      this.shadows.push(base, base+1+j, base+1+(j+1)%n);
    }
  }

  finish(): Mesh {
    if (this.anchors.length > MAX_JOINTS || this.data.length / STRIDE > 65535) {
      throw new RangeError('Athlete mesh exceeds the WebGL palette or index range');
    }
    return { data: new Float32Array(this.data), indices: new Uint16Array(this.indices.concat(this.shadows)),
      shadowStart: this.indices.length, anchors: this.anchors };
  }
}

export function poseMatrices(mesh: Mesh, pose: Pose, out: Float32Array) {
  mesh.anchors.forEach((anchor, joint) => {
    const { x, y, z, o } = anchor(pose);
    const i = joint*16;
    for (let k = 0; k < 3; k++) {
      out[i+k] = x[k];
      out[i+k+4] = y[k];
      out[i+k+8] = z[k];
      out[i+k+12] = o[k];
    }
    out[i+15] = 1;
  });
}
