// A software depth buffer keeps the exact skeleton and the triangles in the same camera.
// Pipe pixels to the detector. Only private landmark data goes to disk.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { E, joints, root, was } from './engine.mjs';
import { project } from './phone.mjs';
const { readFigure } = await import('../view/asset.ts');
const folder = resolve(process.argv[2]);
if (folder.startsWith(fileURLToPath(root))) throw Error('Choose private storage outside the checkout');
const asset = name => readFileSync(new URL('apps/form/assets/figure/figure.' + name, root));
const mesh = readFigure(JSON.parse(asset('json')), asset('bin').buffer);
const w = 544, h = 640;
const xyz = new Float32Array(mesh.base.length), depth = new Float32Array(w*h);
function draw(bones, lens) {
  const matrices = mesh.bind.map((bind,i) => {
    const bone = bones[mesh.joints[i]], rot = E.mul(bone.r, E.inv(bind.slice(3)));
    const origin = E.sub(bone.p, E.rotate(rot,bind.slice(0,3)));
    return [...origin,...E.rotate(rot,[1,0,0]),...E.rotate(rot,[0,1,0]),...E.rotate(rot,[0,0,1])];
  });
  for (let i=0; i<mesh.count; i++) {
    const k = 3*i, p = [0,0,0], x = mesh.base[k], y = mesh.base[k+1], z = mesh.base[k+2];
    for (let j=4*i; j<4*i+4; j++) {
      const weight = mesh.weights[j]/255, m = matrices[mesh.bones[j]];
      if (weight) for (let a=0; a<3; a++) p[a] += weight*(m[a]+x*m[a+3]+y*m[a+6]+z*m[a+9]);
    }
    const pixel = lens(p);
    xyz[k] = pixel.x*w; xyz[k+1] = pixel.y*h; xyz[k+2] = pixel.depth;
  }
  const bgra = new Uint32Array(w*h).fill(0xffe0dfdb);
  depth.fill(Infinity);
  for (let i=0; i<mesh.indices.length; i+=3) {
    const a = mesh.indices[i]*3, b = mesh.indices[i+1]*3, c = mesh.indices[i+2]*3;
    const x = xyz[a], y = xyz[a+1], z = xyz[a+2];
    const dx = xyz[b]-x, dy = xyz[b+1]-y, dz = xyz[b+2]-z;
    const ex = xyz[c]-x, ey = xyz[c+1]-y, ez = xyz[c+2]-z, det = dx*ey-dy*ex;
    if (Math.abs(det)<.001) continue;
    const lo = Math.max(0,Math.ceil(x+Math.min(0,dx,ex))), hi = Math.min(w-1,x+Math.max(0,dx,ex));
    const top = Math.max(0,Math.ceil(y+Math.min(0,dy,ey))), end = Math.min(h-1,y+Math.max(0,dy,ey));
    const height = mesh.base[a+1], colour = height<.09 || (height>.5 && height<.99) ? [44,54,76]
      : height>=.99 && height<1.46 ? [44,118,143] : [194,143,111];
    const light = .87 + .13*Math.tanh((dz*ex-dx*ez)*140/det);
    const shade = 0xff000000 | ((colour[0]*light)<<16) | ((colour[1]*light)<<8) | (colour[2]*light);
    for (let py=top;py<=end;py++) for (let px=lo;px<=hi;px++) {
      const u = ((px-x)*ey-(py-y)*ex)/det, v = ((py-y)*dx-(px-x)*dy)/det;
      if (u<0 || v<0 || u+v>1) continue;
      const at = py*w+px, d = z+u*dz+v*ez;
      if (depth[at]>d) { depth[at]=d; bgra[at]=shade; }
    }
  }
  return Buffer.from(bgra.buffer);
}

const detector = spawn(join(folder,'vision'),[],{stdio:['pipe','pipe','inherit']});
const end = once(detector,'exit'), lines = createInterface({input:detector.stdout})[Symbol.asyncIterator]();
const lifts = ['back-squat','deadlift','romanian-deadlift','bench-press','overhead-press'];
try {
  for (const [i,id] of lifts.entries()) {
    if (process.argv[3] && process.argv[3] !== id) continue;
    const clip = E.createClip(was,E.EXERCISE_FILES[id]);
    const phone = { aspectRatio:w/h, distance:3, side:i%2?-1:1, yaw:[6,-11,19,2,-21][i], level:id==='bench-press' ? .65 : .91,
      centreZ:id==='bench-press'?-.42:0, pitch:0, roll:0, focal:id==='overhead-press'?1.13:1.49, fps:30 };
    const lens = project(phone), frames = [];
    for(let k=0;k<90;k++) {
      const {bones} = clip.pose(k/90), truth = {};
      for (const [name,p] of Object.entries(joints(bones))) {
        const {x,y} = lens(p);
        truth[name] = [x,y];
      }
      const pixels = draw(bones,lens);
      detector.stdin.write(Buffer.from(new Uint32Array([w,h,k]).buffer));
      detector.stdin.write(pixels);
      const {value} = await lines.next();
      frames.push({t:k/30, truth, ...JSON.parse(value)});
    }
    const row = { frames, fps:30, aspectRatio:w/h, near:phone.side>0?'left':'right', scale:phone.focal/phone.distance };
    writeFileSync(join(folder,'draw-'+id+'.json'),JSON.stringify(row));
    console.log(id,frames.length,frames.filter(f=>Object.keys(f.joints).length>0).length);
  }
} finally { detector.stdin.end(); }
if ((await end)[0] !== 0) throw Error('Detector failed');
