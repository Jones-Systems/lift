import type { AthleteProps, Limb, Point, Pose } from '../contract';
import { Model } from './mesh';
import { portrait } from './portrait';
import { footwear, hands, equipment } from './details';
import { add, cross, dot, frame, mid, mul, sub, unit } from './space';
import { paint as p } from './tokens';

type Side = 'left' | 'right';
type Kit = { shirt: number; thread: number };

function trunk(model: Model, { shirt, thread }: Kit) {
  const body = model.joint(pose => frame(pose.pelvis, sub(pose.ribcage, pose.pelvis)));
  const neck = model.joint(pose => {
    const base = mid(pose.left.shoulder, pose.right.shoulder);
    return frame(base, sub(pose.neck, base));
  });

  // Raised waistband just below the draped hem.
  model.loft(body, p.satin, [[74,115,159,-6],[80,114,159,-6],[109,108,153,-4]], { power: 0.88 });
  model.loft(neck, p.skin, [
    [-41,69,84,-10,0,0.72], [28,68,71,-8,0,0.87], [64,57,59,-5],
    [101,58,57,-5,0,0.8], [133,52,58,-2,0,0.72],
  ]);
  model.loft(body, shirt, [
    [90,111,158,-5,0,0.65], [95,116,163,-5,0,0.88], [106,117,164,-5],
    [123,112,158,-3,0,0.86], [144,115,159,-3], [165,109,150,-1,0,0.94],
    [214,107,148,0], [260,111,154,-2], [327,117,174,-5], [389,122,193,-6,0,0.92],
    [422,129,203,-3], [461,124,208,-5], [500,105,221,-9], [531,86,218,-10],
    [548,76,185,-10], [562,71,132,-8], [573,65,88,-8,0,0.87],
  ], {
    sides: 32, power: 0.86,
    sculpt: ([x,y,z], c, s, i) => {
      const chest = i >= 9 && i <= 12;
      const sternum = chest && c > 0 ? 9*Math.exp(-80*s*s) : 0;
      const fold = i <= 6 ? Math.sin(6*s+i*0.7)*Math.max(0,6-i)*1.3 : 0;
      return [x-sternum + fold, y + fold*1.5 - (i > 12 ? 23*Math.max(0,c) : 0), z];
    },
  });
  model.loft(body, p.jerseyBinding, [[562,73,97,-7],[573,70,94,-7],[580,63,80,-7],[580,58,70,-7]],
    { sides: 32, power: 0.86, sculpt: ([x,y,z],c) => [x,y-23*Math.max(0,c),z] });
  // Two slim bias-cut flashes on the upper chest.
  for (const z of [-92,-73]) {
    model.stroke(body, thread, 5, [[112,445,z-5],[115,449,z],[114,457,z+8],[113,462,z+12]]);
  }
  return body;
}

function limbFrames(model: Model, side: Side, top: keyof Limb, bend: keyof Limb, end: keyof Limb) {
  // Transport the upper ring's tangent along the bend. Re-aligning every row to
  // world Z twists the elbow inside out when the forearm turns past vertical.
  const joint = (row: number) => model.joint(pose => {
    const limb = pose[side];
    const f = frame(limb[bend],sub(limb[top],limb[bend]));
    if (row === 0) return f;
    const lower = unit(sub(limb[bend],limb[end]));
    const halfway = unit(add(f.y,lower), f.x);
    const y = row === 3 ? lower : unit(add(mul(halfway,2),row === 1 ? f.y : lower));
    const sum = add(f.y,y);
    const x = unit(sub(f.x,mul(sum,dot(f.x,y)/Math.max(1e-6,1+dot(f.y,y)))));
    return { o: f.o, x, y, z: cross(x,y) };
  });
  return { top: joint(0), above: joint(1), below: joint(2), end: joint(3) };
}

function arm(model: Model, side: Side, { shirt, thread }: Kit) {
  const { top, above, below, end } = limbFrames(model, side, 'shoulder','elbow','wrist');
  const sign = side === 'left' ? -1 : 1;
  model.loft(end, p.skin, [
    [-270,25,28], [-250,26,31,0,0,0.93], [-233,26,30], [-199,31,33,0,-sign],
    [-160,38,37,4,-2*sign], [-124,45,42,6,-3*sign], [-87,49,46,5,-2*sign],
    [-56,47,44,2], [-27,42,41,-3,0,0.94], [-9,40,40,-4,0,0.94,below],
    [9,42,41,-5,0,0.98,above], [27,43,41,-4,0,1,top], [54,49,44,0,0,1,top],
    [97,58,50,4,0,1,top], [132,61,54,4,0,1,top], [172,58,54,2,0,0.88,top],
    [214,59,55,0,0,0.72,top],
  ], { sides: 16, sculpt: ([x,y,z], c,s,i) => [
    x + (i === 9 || i === 10 ? -6*Math.max(c,0) : 0),
    y, z + (i >= 4 && i <= 7 ? 3*Math.sin(3*Math.atan2(s,c)) : 0),
  ] });
  model.loft(top, shirt, [
    [155,64,60,0,0,0.67],[158,67,63],[167,68,64],[188,68,65],[217,72,69,-3],
    [248,79,75,-5],[289,84,80,-6],[318,81,76,-5],[342,69,61,-5,-8*sign],
    [360,49,45,-6,-14*sign],[366,22,24,-6,-17*sign],
  ], { sides: 20 });
  model.loft(top, thread, [[162,68,64],[166,69,65]], { sides: 20 });
}

function leg(model: Model, side: Side, pelvis: number) {
  const { top, above, below, end } = limbFrames(model, side, 'hip','knee','ankle');
  const s = side === 'left' ? -1 : 1;
  const seat = model.joint(pose => {
    const { hip, knee } = pose[side];
    return frame(hip,add(unit(sub(hip,knee)),unit(sub(pose.ribcage,pose.pelvis))));
  });
  // Off-axis calf belly, Achilles taper, tibial ridge, patella and medial quad.
  model.loft(end, p.skin, [
    [-425,32,34,0,0,0.78], [-396,33,36,-1], [-369,34,33,-5],
    [-328,37,34,-8], [-276,43,39,-10], [-222,54,46,-14],
    [-170,64,54,-16,-s*3], [-126,68,57,-14,-s*4], [-91,62,54,-8],
    [-57,55,52,-1], [-32,55,53,3], [-11,57,54,5,0,1,below],
    [9,59,55,6,0,1,above], [28,60,57,4,0,1,top], [52,64,60,3,-s*2,1,top],
    [85,72,65,6,-s*5,1,top], [127,78,68,7,-s*3,1,top], [168,82,72,7,0,0.96,top],
    [214,86,76,5,0,0.78,top], [272,92,82,3,0,0.67,top],
  ], { sides: 20, sculpt: ([x,y,z], c,_sin,i) => [
    x + (i >= 4 && i <= 9 ? 4*Math.max(c,0)**8 : 0), y, z,
  ] });
  // The two panels flatten into one centre seam at the inseam, and share the
  // pelvis frame from there to the waist. Compute normals in the standing pose.
  model.loft(top, p.shorts, [
    [188,92,83,4,0,0.68],[191,97,88,4],[202,98,89,4],[223,97,88,3,0,0.92],
    [269,104,91,5],[314,111,95,3],[346,115,96,-4,-s*4],
    [379,124,101,-11,-s*9,0.94,seat],[407,132,110,-14,-s*19,0.96,seat],
    [432,131,181,-13,0,1,pelvis],
    [467,128,173,-11,0,1,pelvis],[512,112,157,-5,0,0.93,pelvis],[535,109,150,-4,0,0.82,pelvis],
  ], {
    sides: 24, power: 0.89,
    sculpt: ([x,y,z], c,sin,i) => {
      if (i >= 9) return [x,y,s*(Math.max(-1,s*z)-95)];
      return [x,y + (i < 4 ? 8*c + 7*Math.max(0,sin*s)**8 : 0),z];
    },
    toJointSpace: ([x,y,z],joint) => [x,joint === top ? y : y-435,joint === pelvis ? z+95*s : z],
  });
  model.stroke(top, p.satin, 4, [[4,202,88*s],[4,234,89*s],[10,300,94*s],[10,341,92*s]]);
  model.loft(end, p.upper, [[-432,35,37],[-392,37,38],[-370,36,36],[-349,38,36]]);
  model.loft(end, p.rubber, [[-360,38,37],[-355,39,37]]);
}

export function buildMesh(setup: Pose, variant: AthleteProps['variant']) {
  const model = new Model();
  const kit = { shirt: p[variant], thread: variant === 'harbor' ? p.harborTrim : p.tempoTrim };
  const pelvis = trunk(model, kit);
  portrait(model);
  for (const side of ['left','right'] as const) {
    arm(model, side, kit);
    leg(model, side, pelvis);
    hands(model, side, setup);
    footwear(model, side, kit.shirt);
    if (setup[side].toe[1] < 0.15) {
      model.shadow(pose => mid(pose[side].ankle,pose[side].toe), 219, 110, 0.32);
    }
  }
  const low = setup.ribcage[1] < 0.7;
  model.shadow(pose => mid(pose.pelvis,pose.ribcage), low ? 875 : 540, 370, low ? 0.25 : 0.18);
  equipment(model, setup);
  return model.finish();
}
