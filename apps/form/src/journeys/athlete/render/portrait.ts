import type { Point } from '../contract';
import type { Model } from './mesh';
import { cross, sub, unit, Y, Z } from './space';
import { paint as p } from './tokens';

export function portrait(model: Model) {
  const head = model.joint(pose => {
    const x = unit(pose.forward);
    const y = unit(cross(sub(pose.right.shoulder, pose.left.shoulder), x), Y);
    return { o: pose.head, x, y, z: unit(cross(x, y), Z) };
  });

  // Broad cheek plane, narrower temples, a distinct jaw angle and a recessed eye socket.
  model.loft(head, p.skin, [
    [-114,15,22,52,0,0.67], [-111,30,34,49,0,0.72], [-101,50,50,32,0,0.84],
    [-89,62,59,18,0,0.8], [-78,72,65,11,0,0.87], [-63,79,69,6,0,0.97],
    [-48,85,74,1], [-30,90,78,-2,0,1.04], [-18,92,78,-4],
    [-7,92,77,-6,0,0.88], [6,96,76,-4], [18,97,77,-5,0,1.04],
    [40,95,78,-6], [63,84,72,-7], [81,70,59,-8], [97,38,38,-9],
  ], {
    sides: 32, power: 0.82,
    sculpt: ([x,y,z], c, s, i) => [
      x + (c > 0 && i === 9 ? -4*Math.sin(Math.PI*s)**2 : 0),
      y + (1-c)*Math.max(0, 6-i)*3, z,
    ],
  });
  // Nose bridge, tip and wings.
  model.loft(head, p.skin, [
    [-49,5,6,88,0,0.72], [-44,10,14,91,0,0.91], [-38,12,13,96],
    [-32,12,10,95,0,1.06], [-14,9,8,88], [5,6,10,85],
  ], { sides: 12 });
  for (const side of [-1,1]) {
    const lateral = (x: number, y: number, z: number): Point => [x,y,z*side];
    model.oval(head, p.knuckle, lateral(92,-41,11), [7,5,6]);
    model.oval(head, p.brow, lateral(97,-45,10), [2,1.3,3]);
    model.oval(head, p.skin, lateral(-12,-27,76), [14,26,11]);
    model.oval(head, p.ear, lateral(-11,-25,84), [9,17,4]);
    model.oval(head, p.knuckle, lateral(-11,-30,87), [5,10,2]);
    model.stroke(head, p.brow, 3.8, [
      lateral(92,4,15), lateral(90,8,25), lateral(85,10,37), lateral(77,6,51),
    ]);
    model.stroke(head, p.iris, 2.2, [
      lateral(83,-12,20), lateral(82,-9,28), lateral(79,-9,37), lateral(73,-12,46),
    ]);
    model.oval(head, p.iris, lateral(80,-12,32), [3,4.3,4.5]);
    model.oval(head, p.sole, lateral(82,-10,33), [1.3,1.4,1.4]);
  }
  model.stroke(head, p.lip, 3.6, [[78,-65,-23],[84,-69,-12],[86,-70,0],[84,-69,12],[78,-65,23]]);
  model.stroke(head, p.brow, 1.7, [[79,-64,-24],[85,-66,-13],[88,-67,0],[85,-66,13],[79,-64,24]]);

  // Taper at the nape and temples, then build the asymmetric swept crown above the fade.
  model.loft(head, p.hair, [
    [-23,89,77,-7,0,1.43], [-9,97,80,-7,0,1.26], [14,101,82,-7,0,1.08],
    [40,102,84,-6], [65,98,82,-4], [85,89,74,0], [101,75,63,3,4],
    [117,54,48,12,10], [124,23,24,18,12],
  ], {
    sides: 32,
    sculpt: ([x,y,z], c, s, i) => {
      const edge = Math.max(0, 1-i/5);
      const temple = 17*Math.exp(-Math.pow((c-0.22)*6, 2));
      const back = Math.min(0,c);
      return [x + edge*(5*c + (i === 0 ? -14*back : 0)), y + edge*(38*c+41*Math.max(c,0)-temple+6*s), z];
    },
  });
  for (let i = -2; i <= 2; i++) {
    const b = i*16, h = b*b*0.015;
    model.stroke(head, i % 2 === 0 ? p.hair : p.curl, 12, [
      [81-h*0.7,63-h,b-3], [91-h,85-h,b], [73-h,107-h,9+b], [40,117-h,16+b], [9,112-h,18+b],
    ], 9);
  }
}
