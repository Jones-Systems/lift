import type { Point, Pose } from '../contract';
import type { Model } from './mesh';
import { toeHeight } from '../poses/kinematics';
import { add, cross, dot, frame, mul, sub, unit, Y, Z } from './space';
import { paint as p } from './tokens';

type Side = 'left' | 'right';

export function hands(model: Model, side: Side, setup: Pose) {
  const grip = setup[side].grip;
  const index = setup.weights.findIndex(w => Math.hypot(...sub(w.center, grip)) < 0.14);
  const closed = index !== -1;
  const hand = model.joint(pose => {
    const { wrist, grip } = pose[side];
    const axis = pose.weights[index]?.axis;
    const y = unit(sub(wrist,grip));
    // When cupping the top of a vertical bell the fingers spread across its rim.
    const spread = axis && Math.abs(dot(y,axis)) < 0.9 ? axis : Z;
    return frame(grip,y,spread);
  });
  const sideSign = side === 'left' ? -1 : 1;
  model.loft(hand,p.skin,[
    [-11,16,36,closed ? 17 : 0,0,0.82], [3,21,42,closed ? 14 : 0],
    [24,23,42,closed ? 9 : 0], [49,24,36,3], [73,25,30], [96,23,28],
  ], { power: 0.77, sides: 12 });
  for (let i = 0; i < 4; i++) {
    const z = (i-1.5)*19*sideSign;
    const l = [77,83,76,60][i];
    const path: Point[] = closed
      ? [[21,13,z],[24,-7,z],[16,-25,z],[0,-28,z],[-18,-15,z],[-21,3,z]]
      : [[5,11,z],[3,-10,z],[1,-l*0.45,z*1.08],[-2,-l*0.89,z*1.14],[-5,-l,z*1.15]];
    model.stroke(hand,p.skin,10-i*0.4,path);
  }
  model.stroke(hand,p.knuckle,13,closed
    ? [[4,56,-22*sideSign],[-9,38,-35*sideSign],[-22,20,-34*sideSign],[-28,0,-15*sideSign]]
    : [[0,57,-24*sideSign],[0,31,-43*sideSign],[-3,4,-55*sideSign],[-7,-16,-57*sideSign]]);
}

export function footwear(model: Model, side: Side, accent: number) {
  // Capture the curved outsole's support profile as the mesh is generated.
  // Flat-foot contact and a raised heel have different points of support.
  const tread: Point[] = [];
  const shoe = model.joint(pose => {
    const { toe, ankle } = pose[side];
    const delta = unit(sub(toe, ankle));
    const z = unit([-delta[2],0,Math.abs(delta[0])], Z);
    const lift = unit(cross(z,delta));
    // The toe landmark sits inside the toe box, 52 mm below the ankle on a flat sole.
    const x = unit(add(mul(delta, Math.sqrt(194**2 - 52**2)), mul(lift,52)));
    const y = cross(z,x);
    if (Math.abs(toe[1] - toeHeight) < 1e-5 && x[1] < -0.001) {
      let bottom = Infinity;
      for (const point of tread) bottom = Math.min(bottom, x[1]*point[0] + y[1]*point[1]);
      return { o: [ankle[0], -bottom/1000, ankle[2]], x, y, z };
    }
    return { o: ankle, x, y, z };
  });
  const s = side === 'left' ? -1 : 1;
  const last = ([x,y,z]: Point): Point => {
    const tip = Math.max(0, (x-150)/60);
    const point: Point = [x, y + tip*tip*24, z*(0.89 + 0.13*Math.sin((x+6)/76))];
    if (y <= -65 && x > 100) tread.push(point);
    return point;
  };
  model.loft(shoe,p.rubber,[[-78,129,52,66],[-75,136,55,66],[-69,137,56,66]],
    { sides: 24, power: 0.64, sculpt: last });
  model.loft(shoe,p.sole,[[-70,137,56,66],[-65,139,57,66],[-47,139,57,66],[-43,135,55,66]],
    { sides: 24, power: 0.64, sculpt: last });
  model.loft(shoe,p.upper,[
    [-51,135,55,66],[-44,136,55,66],[-34,130,53,62],[-24,122,52,54],
    [-19,100,50,34],[-7,79,48,17],[8,64,46,4],[17,53,42,0],[20,47,39,-3],
  ], { sides: 20, power: 0.68, sculpt: last });
  model.loft(shoe,p.suede,[[9,62,46,3],[17,56,44,0],[23,47,40,-3],[23.5,42,36,-2]]);
  model.stroke(shoe,accent,7,[[-55,-33,27*s],[-21,-28,46*s],[20,-31,51*s],[90,-39,55*s]]);
  model.stroke(shoe,p.suede,6,[[48,-39,54*s],[64,-30,51*s],[76,-16,36*s]]);
  model.stroke(shoe,p.suede,8,[[-60,13,0],[-65,-13,0],[-66,-41,0]]);
  for (let i = 0; i < 4; i++) {
    const x = 52+i*16, y = 15-i*9;
    model.stroke(shoe,p.sole,3.6,[[x-5,y-10,-33],[x+3,y,0],[x+8,y-14,32]], 6);
  }
}

function dumbbell(model: Model, index: number) {
  const bell = model.joint(pose => {
    const { axis,center } = pose.weights[index];
    return frame(center,axis,Math.abs(axis[1]) < 0.9 ? Y : Z);
  });
  model.loft(bell,p.steel,[[-80,25,25],[-60,16,16],[-54,15,15],[54,15,15],[60,16,16],[80,25,25]],
    { finish: 0.85 });
  for (const sign of [-1,1]) {
    const band = (rgb: number, profile: number[][], sides = 16, finish = 0.25) => {
      if (sign < 0) profile.reverse();
      model.loft(bell, rgb, profile.map(([y,r,v]) => [sign*y,r,r,0,0,v]), { sides, finish });
    };
    band(p.bevel, [[53,20],[56,21],[64,24]]);
    band(p.iron, [[63,50,0.8],[66,68],[73,77],[118,77],[126,69,1.25],[128,61]], 8);
    band(p.cap, [[127,46],[129,47],[132,43]], 16);
    band(p.steel, [[131,19],[133,19],[135,16]], 16, 0.8);
    band(p.bevel, [[134,8],[136,8]], 6);
  }
}

export function equipment(model: Model, pose: Pose) {
  pose.weights.forEach((_, i) => dumbbell(model, i));
  if (!pose.support) return;
  const { center, size } = pose.support;
  const station = model.joint(() => frame(center,Y));
  const [d,h,w] = mul(size,500);
  const box = (rgb: number, x: number, y: number, rx: number, ry: number, rz: number) => {
    model.loft(station, rgb, [
      [y-ry,rx-6,rz-6,x,0,0.84],[y-ry+6,rx,rz,x],[y+ry-6,rx,rz,x],[y+ry,rx-6,rz-6,x],
    ], { power: 0.13 });
  };
  if (h > 400) {
    box(p.wall,0,0,d,h,w);
    return;
  }
  box(p.iron,0,h-65,d-9,18,w-10);
  box(p.pad,0,h-24,d,24,w);
  const base = -center[1]*1000;
  for (const side of [-1,1]) {
    const x = side*d*0.7;
    box(p.bevel,x,(h-80+base)/2,23,(h-80-base)/2,26);
    box(p.iron,x,base+16,36,16,w);
  }
}
