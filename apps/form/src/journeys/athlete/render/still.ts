import type { Pose } from '../contract';
import { poseMatrices, STRIDE, type Mesh } from './mesh';
import { cross, dot, project, unit } from './space';
import { paint } from './tokens';

// Context failure only. Rasterize the same indexed surface with a depth buffer and
// per-vertex studio lighting, so a still preserves the camera, grip and occlusion.
export function still(mesh: Mesh, pose: Pose, view: Float32Array, w: number, h: number) {
  const bones = new Float32Array(mesh.anchors.length*16);
  poseMatrices(mesh,pose,bones);
  const up = unit([view[1],view[5],view[9]]);
  const eye = unit([-view[2],-view[6],-view[10]]);
  const across = cross(up,eye);
  const { data, indices } = mesh;
  const points = new Float32Array(data.length/STRIDE*7);
  for (let k = 0, j = 0; k < data.length; k += STRIDE, j += 7) {
    const m = data[k+9]*16;
    const axis = (i: number, c: number) =>
      data[i]*bones[m+c] + data[i+1]*bones[m+4+c] + data[i+2]*bones[m+8+c];
    const q = project(view, [axis(k,0)+bones[m+12],axis(k,1)+bones[m+13],axis(k,2)+bones[m+14]]);
    const n = unit([axis(k+3,0),axis(k+3,1),axis(k+3,2)]);
    const x = dot(n,across), y = dot(n,up), z = dot(n,eye);
    const key = Math.max(0,(-0.51*x+0.65*y+0.56*z)*0.74+0.26);
    const edge = Math.max(0,0.83*x+0.54*y-0.14*z)**2;
    const gloss = Math.max(0,-0.30*x+0.37*y+0.88*z)**22*data[k+10];
    points[j] = (q[0]+1)*w*0.5 - 0.5;
    points[j+1] = (1-q[1])*h*0.5 - 0.5;
    points[j+2] = q[2];
    points[j+3] = 255*(data[k+6]*(0.49+y*0.085+0.60*key)+0.21*edge+gloss);
    points[j+4] = 255*(data[k+7]*(0.51+y*0.085+0.55*key)+0.24*edge+gloss);
    points[j+5] = 255*(data[k+8]*(0.57+y*0.085+0.48*key)+0.25*edge+gloss);
    points[j+6] = -data[k+10];
  }
  const rgba = new Uint8ClampedArray(w*h*4);
  const depth = new Float32Array(w*h).fill(1);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]*7, b = indices[t+1]*7, c = indices[t+2]*7;
    const ax = points[a], ay = points[a+1];
    const bx = points[b]-ax, by = points[b+1]-ay;
    const cx = points[c]-ax, cy = points[c+1]-ay;
    const det = bx*cy-cx*by;
    if (Math.abs(det) < 1e-6) continue;
    const left = Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)));
    const right = Math.min(w-1,Math.floor(ax+Math.max(0,bx,cx)));
    const top = Math.max(0,Math.ceil(ay+Math.min(0,by,cy)));
    const bottom = Math.min(h-1,Math.floor(ay+Math.max(0,by,cy)));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const u = ((x-ax)*cy-(y-ay)*cx)/det;
        const v = ((y-ay)*bx-(x-ax)*by)/det;
        const f = 1-u-v;
        if (u < 0 || v < 0 || f < 0) continue;
        const i = y*w+x;
        const pixel = i*4;
        if (t >= mesh.shadowStart) {
          if (depth[i] < 1) continue;
          const alpha = points[a+6]*f+points[b+6]*u+points[c+6]*v;
          rgba[pixel] = paint.shade >> 16;
          rgba[pixel+1] = paint.shade >> 8 & 255;
          rgba[pixel+2] = paint.shade & 255;
          rgba[pixel+3] += (255-rgba[pixel+3])*alpha;
          continue;
        }
        const z = points[a+2]*f+points[b+2]*u+points[c+2]*v;
        if (z >= depth[i]) continue;
        depth[i] = z;
        for (let k = 3; k < 6; k++) rgba[pixel+k-3] = points[a+k]*f+points[b+k]*u+points[c+k]*v;
        rgba[pixel+3] = 255;
      }
    }
  }
  return rgba;
}
