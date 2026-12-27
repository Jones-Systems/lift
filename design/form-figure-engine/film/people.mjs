import { E, was, person, random, joints } from './engine.mjs';
import { camera, film } from './phone.mjs';
import { readFileSync } from 'node:fs';
const faults = JSON.parse(readFileSync(new URL('./faults.json',import.meta.url)));
const ids = { squat:'back-squat', rdl:'romanian-deadlift', deadlift:'deadlift', bench_press:'bench-press', overhead_press:'overhead-press' };
const steps = 24;

// Film a fixed rail in front. The hands slide vertically as the lifter sits back.
function rail(points, body) {
  for (const side of ['left','right']) {
    const shoulder = points[side+'Shoulder'], elbow = points[side+'Elbow'], wrist = points[side+'Wrist'];
    const a = E.len(E.sub(shoulder,elbow)), b = E.len(E.sub(elbow,wrist));
    const z = .37*body.grown.size, dz = z-shoulder[2], dy = -.15*body.grown.size, d = Math.hypot(dy,dz);
    if (d > a+b || d < Math.abs(a-b)) throw Error('Rail out of reach');
    const m = (a*a-b*b+d*d)/(2*d), r = Math.sqrt(a*a-m*m);
    points[side+'Wrist'] = [shoulder[0],shoulder[1]+dy,z];
    points[side+'Elbow'] = [shoulder[0],shoulder[1]+(dy*m-dz*r)/d,shoulder[2]+(dz*m+dy*r)/d];
  }
}

export function path(body, fitted, {end=1, rise, hold=false}={}) {
  if (fitted.failed) throw Error(fitted.failed);
  const e = fitted.exercise, still = E.createStills(body,e,true);
  return Array.from({length:steps+1},(_,i) => {
    const d = i*end/steps;
    let pose = still(d), r = E.readStill(body,pose), heel = 0;
    if (rise !== undefined && r.ankle > rise) {
      // Pivot on the ball of the foot. Re-solve balance and the knee as contact moves.
      for (let j=0;j<14 && Math.abs(r.ankle-rise)>.025;j++) {
        heel += r.ankle-rise;
        pose = E.createStills(body,{...e,feet:{...e.feet,heel}},true)(d);
        r = E.readStill(body,pose);
      }
      if (Math.abs(r.ankle-rise)>.05 || heel < 0) throw Error('Heel solve missed by '+(r.ankle-rise));
    }
    const points = joints(pose.bones);
    if (hold) rail(points,body);
    const thigh = E.sub(points.leftHip,points.leftKnee), trunk = E.sub(points.leftShoulder,points.leftHip);
    return { points, load:pose.props.bar, ankle:r.ankle, hip:r.hip, lean:r.lean, heel, filmHip:E.angle(thigh,trunk) };
  });
}
const peak = (path,k) => Math.max(...path.map(p=>p[k]));
const low = path => path.reduce((a,b)=>a.load[1]<b.load[1]?a:b);
const bottom = path => ({lean:low(path).lean, depth:low(path).points.leftHip[1]*100});

// Clock in vertical load displacement. Start and finish gently. An interior dip
// has exactly the requested minimum speed relative to the preceding plateau.
function ascent(spot, drop, start, end) {
  const time = [0], count = 800;
  for (let i=0;i<count;i++) {
    const x = (i+.5)/count, gap = Math.abs(x-spot);
    const v = Math.sqrt(Math.min(1,x/start,(1-x)/end)) * (gap<.105 ? 1-drop*(1+Math.cos(Math.PI*gap/.105))/2 : 1);
    time.push(time[i]+1/v);
  }
  let i=0;
  return t => {
    const target = t*time[count];
    while (i<count-1 && time[i+1]<target) i++;
    return (i+(target-time[i])/(time[i+1]-time[i]))/count;
  };
}

function pacing(u, exercise) {
  const roll=u(), failed=roll<.06 && (exercise==='squat'||exercise==='deadlift');
  const hard=roll<.27 && !failed, mixed=roll>.9, grind=roll>=.63 && roll<.75;
  const reps=failed?1:mixed?3:u()<.5?2:3;
  const spot=()=>u.range(.19,.8);
  const dip=roll<.42 ? null : {at:spot(),slowdown:roll<.52?u.range(.1,.2):u.range(.2,.62),reps:mixed?2:grind?1:reps};
  return {dip,hard,failed,mixed,grind,reps,pause:u()<.25};
}

export function* play(u, sequence, fps, {dip,hard,failed,mixed,grind,reps,pause}) {
  const startsLow = sequence[0].load[1] < sequence.at(-1).load[1];
  const poses = startsLow ? sequence : [...sequence].reverse();
  const min = poses[0].load[1], travel = poses.at(-1).load[1]-min;
  if (!(travel>.04)) throw Error('No vertical travel '+sequence.length+' '+travel);
  const sample = fraction => {
    const y = min+fraction*travel;
    let i=1;
    while (i<poses.length-1 && poses[i].load[1]<y) i++;
    const a=poses[i-1], b=poses[i], mix=(y-a.load[1])/(b.load[1]-a.load[1]), points={};
    for (const k in a.points) points[k]=E.mix(a.points[k],b.points[k],mix);
    return { points,load:E.mix(a.load,b.load,mix) };
  };
  for (let i=0;i<reps;i++) {
    const n = Math.round(fps*u.range(1.1,2.1)), last = grind && i===reps-1;
    const m = Math.round(fps*u.range(.9,1.65)*(hard||last?1.8:1));
    // The odd rep is far enough away that a mean of the two places would be fictitious.
    const place = mixed && i===1 ? (dip.at < .5 ? .77 : .22) : dip?.at ?? .5;
    const up = ascent(place,dip && (!grind || last)?dip.slowdown:0,u.range(.045,.08),u.range(.045,.09));
    const down = function* () { for(let j=0;j<n;j++) yield sample(.5+.5*Math.cos(Math.PI*j/n)); };
    for(let j=0;j<.28*fps;j++) yield startsLow?poses[0]:poses.at(-1);
    if (!startsLow) yield* down();
    for(let j=0;j<(pause ? .58 : .06)*fps;j++) yield poses[0];
    if (failed) {
      // Effort stops halfway. No new peak follows the stall.
      const stuck = u.range(.35,.63);
      for(let j=0;j<m;j++) yield sample(stuck*(.5-.5*Math.cos(Math.PI*j/m)));
      for(let j=0;j<.55*fps;j++) yield sample(stuck);
      return;
    }
    for(let j=0;j<m;j++) yield sample(up(j/m));
    for(let j=0;j<.23*fps;j++) yield poses.at(-1);
    if (startsLow) yield* down();
  }
  for(let j=0;j<.35*fps;j++) yield startsLow?poses[0]:poses.at(-1);
}

export function series(seed, i) {
  const u = random(seed+Math.imul(i,0x9e3779b1)), {body,build} = person(u);
  const {heightCm} = build, h=heightCm/100;
  const fit = (kind,limits={},setup={}) => E.fitExercise(E.EXERCISE_FILES[ids[kind]],was,body,limits,setup);
  const ankle = u.range(10,35), flat = path(body,fit('squat',{ankle})), free = fit('squat'), open = path(body,free);
  const stop = u.range(11,Math.min(23,peak(open,'ankle')-4));
  const bent = path(body,free,{rise:stop});
  if (peak(bent,'heel')<1) throw Error('Heel never lifted');
  const early = path(body,free,{end:u.range(.45,.72)});
  const wedge = path(body,fit('squat',{ankle},{wedge:.02}));
  const held = path(body,fit('squat',{ankle},{anyway:true}),{hold:true});
  const habitAt = peak(open,'ankle')-u.range(4,8);
  const habit = path(body,free,{rise:habitAt});
  const raised = path(body,fit('squat',{},{wedge:.02}));
  if (peak(habit,'heel')<1 || bottom(habit).depth-bottom(raised).depth>=5) throw Error('Check habitual pair');
  const hingeFit = fit('rdl'), hinge = path(body,hingeFit), hip = peak(hinge,'hip')-u.range(8,26);
  const limited = path(body,fit('rdl',{hinge:hip}));
  // Choose a pair whose two limits first bind at the same place on the free squat.
  const k = [14,16,12,10,8,6].find(j=>open[j].ankle>12 && open[j].ankle<peak(open,'ankle')-1);
  if (!k) throw Error('No joint crossing');
  const close = open.slice(0,k+1);
  const course = poses => Object.fromEntries(['hip','ankle'].map(j=>[j,poses.filter((_,k)=>k%2===0).map(p=>p[j])]));
  const reference = (fitted,poses) => ({fitted,bends:course(poses)});
  const squat = reference(free,open), rdl = reference(hingeFit,hinge);
  const wide = new Map();
  function wider(setup) {
    if (wide.has(setup)) return wide.get(setup);
    const fitted=fit('squat',{},setup);
    const result=fitted.failed ?? reference(fitted,path(body,fitted));
    wide.set(setup,result);
    return result;
  }
  function take(tag,exercise,poses,limits={},refit,needs,heelsRoseAt) {
    const phone = camera(u,h,exercise), tracked = tag!=='held' && u()<.5;
    const speed = pacing(u,exercise);
    const world = play(u,poses,phone.fps,speed);
    const shot = film(u,phone,exercise,faults,world,tracked);
    // The app asks for this squat, so the reader may know that something is under the heels. It is never told how high.
    if (tag==='wedge' || tag==='raised') shot.input.protocol.heels='raised';
    const joint = p => (p.points.leftAnkle[1]+p.points.rightAnkle[1])*50;
    const truth = {lift:joint(low(poses))-joint(poses[0]), ankle:heelsRoseAt ?? peak(poses,'ankle'), hip:peak(poses,'hip'), filmHip:peak(poses,'filmHip'),
      bottom:bottom(poses), limits, heelsRoseAt, ...speed, tracked, refit, needs};
    return {id:i,tag,truth,...shot};
  }
  const rerun = (kind,limits) => {
    const e=fit(kind,limits);
    if (e.failed) return null;
    const pose=E.createStills(body,e.exercise,true)(1);
    return {lean:E.readStill(body,pose).lean,depth:pose.bones.femL.p[1]*100};
  };
  const extra = ['deadlift','bench_press','overhead_press'][i%3];
  return { build, rerun, wider, shots:[
    take('flat','squat',flat), take('held','squat',held), take('wedge','squat',wedge),
    take('early','squat',early),
    take('heels','squat',bent,{ankle:stop},rerun('squat',{ankle:stop}),squat,stop),
    take('hinge','rdl',limited,{hip},rerun('rdl',{hinge:hip}),rdl),
    take('close','squat',close,{ankle:open[k].ankle,hip:open[k].hip},undefined,squat),
    take('habit','squat',habit,{},undefined,squat,habitAt),
    take('raised','squat',raised,{},undefined,squat),
    take(extra,extra,path(body,fit(extra,extra==='deadlift'?{ankle}:{}))),
  ] };
}
