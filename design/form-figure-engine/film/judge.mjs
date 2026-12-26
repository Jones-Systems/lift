import { review, worktree } from './engine.mjs';
const finite = Number.isFinite;
const median = xs => {
  const a=xs.filter(finite).sort((x,y)=>x-y), i=Math.floor(a.length/2);
  return a.length ? (a[i]+a[a.length-1-i])/2 : null;
};
const round = n => finite(n) ? Math.round(n*1000)/1000 : null;
const empty = { have:{}, slowest:null, abstained:'unavailable' };

function before({input}) {
  if (input.exercise!=='squat') return empty;
  review.observedShins.length=0;
  const {abstained} = review.analyzeLiftSet(input);
  const atLeast = median(review.observedShins);
  return atLeast===null ? {...empty,abstained:abstained??'no shin'} : {have:{ankle:{atLeast}},abstained:null};
}

function naive({input}) {
  if (input.exercise!=='squat') return empty;
  const side=review.nearSideOfClip(input.frames);
  let atLeast=-Infinity, shallow=true;
  for (const {joints,aspectRatio} of input.frames) {
    const a=joints[side+'Ankle'], k=joints[side+'Knee'], h=joints[side+'Hip'];
    if (a && k) atLeast=Math.max(atLeast,Math.atan2(Math.abs(a.x-k.x)*aspectRatio,a.y-k.y)*180/Math.PI);
    if (h && k && h.y>=k.y) shallow=false;
  }
  return finite(atLeast) ? {have:{ankle:{atLeast,...(shallow?{heelsRoseAt:atLeast}:{}),error:0}},abstained:null} : empty;
}

function perfect({truth}) {
  const have={};
  for (const k of ['ankle','hip']) if (finite(truth[k])) {
    have[k]={atLeast:truth[k],error:0};
    if (k==='ankle' && finite(truth.heelsRoseAt)) have[k].heelsRoseAt=truth.heelsRoseAt;
  }
  return {have,slowest:truth.dip,abstained:null};
}

export async function loadReader(name) {
  if (name==='perfect') return {read:perfect};
  if (name==='naive') return {read:naive};
  if (name==='before') return {read:before};
  const {readReach,compareWays} = await import(new URL('apps/form/src/pose/reach.ts',worktree(name)));
  if (typeof readReach!=='function'||typeof compareWays!=='function') throw Error('Missing reader exports');
  return {read:({input})=>readReach(input),compare:compareWays};
}

export function judge(name, reader, fitter) {
  const rows=[], pairs=[], real=[], clips=[], worst=[];
  let excluded=0;
  function compare(plain,assisted) {
    const gain=plain.truth.bottom.depth-assisted.truth.bottom.depth, positive=gain>=5;
    const ways=name==='perfect' ? {deeper:positive?'yes':'no'}
      : reader.compare?.(plain.input,assisted.input) ?? {deeper:'cannot tell'};
    if (!['yes','no','cannot tell'].includes(ways.deeper)) throw Error('Expected Ways.deeper');
    const yes=ways.deeper==='yes', wrong=positive ? ways.deeper==='no' : yes;
    pairs.push({positive,yes,wrong});
    if (wrong || (positive&&!yes)) worst.push({id:plain.id,tag:'pair-'+assisted.tag,
      reasons:['gain '+round(gain)+' cm, '+ways.deeper],loss:wrong?6:2});
    return ways;
  }
  function score({shots,build,rerun,wider}) {
    const byTag=Object.fromEntries(shots.map(shot=>[shot.tag,shot]));
    for (const tag of ['wedge','held']) compare(byTag.flat,byTag[tag]);
    const raisedHeels=compare(byTag.habit,byTag.raised);
    const wide=fitter && wider(fitter.WIDE);
    for (const shot of shots) {
      const {id,tag,truth:t,clear,yaw,input} = shot, answer = reader.read(shot);
      const {have,abstained,slowest} = answer, a=have.ankle, h=have.hip;
      const usable = !abstained, reasons=[];
      const row={tag,clear,usable,exercise:input.exercise,dip:t.dip,point:!!slowest,
        failed:t.failed, hard:t.hard, mixed:t.mixed, pause:t.pause, grind:t.grind,
        claimed:finite(a?.heelsRoseAt),read:finite(a?.atLeast),lift:t.lift,offset:t.filmHip-t.hip,tracked:t.tracked};
      if (input.exercise==='squat' && finite(a?.atLeast)) {
        row.delta=a.atLeast-t.ankle;
        if (finite(a.error)) row.covered=Math.abs(row.delta)<=a.error;
        if (Math.abs(row.delta)>3) reasons.push('ankle '+round(row.delta)+'°');
      }
      if (finite(h?.atLeast)) {
        row.hip=h.atLeast-t.hip;
        if (finite(h.error)) row.hipCovered=Math.abs(row.hip)<=h.error;
      }
      if (finite(t.heelsRoseAt)) {
        if (row.claimed) row.stop=Math.abs(a.heelsRoseAt-t.heelsRoseAt);
        if (!(row.stop<=6)) reasons.push(finite(row.stop)?'heel rise off '+round(row.stop)+'°':'missed heel rise');
      }
      if (tag==='early' && row.claimed) reasons.push('heel rise on flat early stop');
      if (t.dip) {
        row.located = finite(slowest?.at) && Math.abs(slowest.at-t.dip.at)<=.08;
        if (finite(slowest?.slowdown)) row.speedError=Math.abs(slowest.slowdown-t.dip.slowdown);
        if (!row.located) reasons.push('dip at '+round(t.dip.at)+', got '+round(slowest?.at));
      } else if (slowest) reasons.push('false dip');
      if (clear && !usable) reasons.push('withheld '+abstained);
      if (t.needs && fitter) {
        const needs=fitter.needsFrom(build,t.needs,input.exercise==='squat'?wide:undefined);
        // A known hinge limit is external evidence available only to the truth control.
        const prior=name==='perfect' && tag==='hinge' ? {limits:{hinge:t.limits.hip}} : {};
        const evidence=fitter.haveFrom(have,prior);
        const claim=fitter.sticksAt(needs,have,evidence);
        if (tag==='habit' || tag==='raised') {
          row.likely=claim.sure==='likely' && claim.joint==='ankle';
          if (tag==='habit') {
            const pair=fitter.sticksAt(needs,have,{...evidence,raisedHeels});
            row.pairedLikely=pair.sure==='likely' && pair.joint==='ankle';
          }
          if (row.likely || row.pairedLikely) reasons.push('habit called likely ankle');
        } else if (tag==='close') row.uncertain=claim.sure==='cannot tell';
        else {
          row.named=claim.joint===Object.keys(t.limits)[0];
          const ankle=needs.ankle && fitter.flatFoot(needs.ankle,evidence.have?.ankle);
          const got=rerun(input.exercise,{...evidence.limits,...(finite(ankle)?{ankle}:{})});
          if (!t.refit) throw Error('Truth did not fit');
          row.lean=!!got && Math.abs(got.lean-t.refit.lean)<=3;
          row.depth=!!got && Math.abs(got.depth-t.refit.depth)<=3;
          row.both=row.lean && row.depth;
          if (!row.both) reasons.push('fit outside lean/depth');
          if (!row.named) reasons.push('joint '+(claim.joint??'unknown'));
        }
        if (row.uncertain===false) reasons.push('named a joint on tie');
      }
      rows.push(row);
      if (reasons.length) worst.push({id,tag,yaw:round(yaw),reasons,
        loss:(tag==='early'&&row.claimed?100:0)+reasons.length+Math.max(Math.abs(row.delta??0)/3,(row.stop??0)/6)});
    }
  }
  function marker(shot) {
    if (shot.excluded) { excluded++; return; }
    const got=reader.read(shot).have.ankle?.atLeast;
    real.push({subject:shot.subject,d:finite(got)?Math.abs(got-shot.truth.ankle):null});
  }
  function clip(shot) {
    if (name==='perfect') return;
    const answer=reader.read(shot), a=answer.have.ankle?.atLeast;
    clips.push({exercise:shot.input.exercise,usable:!answer.abstained,d:finite(a)?Math.abs(a-shot.reference):null});
  }
  function report() {
    const marks={};
    const rate=(key,items,test,target,upper=false)=>{
      const n=items.filter(test).length, d=items.length;
      marks[key]={n,d,pct:round(100*n/d),pass:d>0 && (upper?n/d<=target:n/d>=target)};
    };
    const error=(key,xs,target)=>{
      const v=median(xs);
      marks[key]={degrees:round(v),n:xs.filter(finite).length,pass:v!==null&&v<=target};
    };
    const read=rows.filter(r=>finite(r.delta)), heels=rows.filter(r=>r.tag==='heels'||r.tag==='habit');
    rate('1 over 3°',read,r=>r.delta>3,.05,true);
    error('1 median',read.map(r=>Math.abs(r.delta)),3);
    error('2 median',heels.map(r=>r.stop),3);
    rate('2 within 6°',heels,r=>r.stop<=6,.9);
    rate('3 early limits',rows.filter(r=>r.tag==='early'),r=>r.claimed,.02,true);
    rate('4 gain ≥5 cm',pairs.filter(r=>r.positive),r=>r.yes,.9);
    rate('4 wrong',pairs,r=>r.wrong,.03,true);
    rate('5 within 0.08',rows.filter(r=>r.dip?.slowdown>=.2),r=>r.located,.8);
    rate('5 false dips',rows.filter(r=>!r.dip),r=>r.point,.05,true);
    rate('6 usable',rows.filter(r=>r.clear),r=>r.usable,.8);
    const one=rows.filter(r=>r.named!==undefined);
    rate('7 lean and depth',one,r=>r.both,.9);
    rate('7 joint',one,r=>r.named,.9);
    rate('7 cannot tell',rows.filter(r=>r.uncertain!==undefined),r=>r.uncertain,1);
    const habits=rows.filter(r=>r.pairedLikely!==undefined);
    rate('7 likely ankle on habit pair',habits,r=>r.pairedLikely,0,true);
    rate('7 likely ankle on habit single',rows.filter(r=>r.likely!==undefined),r=>r.likely,0,true);
    error('8 marker median',real.map(r=>r.d),4);
    marks['8 marker median'].total=real.length;
    // The marks again, on parts that a film can or cannot be expected to show. None of these is a mark.
    const part=(items,test)=>({n:items.filter(test).length,d:items.length});
    const plain=read.filter(r=>r.tag!=='wedge'&&r.tag!=='raised'), graded=rows.filter(r=>r.dip?.slowdown>=.2);
    const splits={
      'ankle over 3°, heels on the floor':part(plain,r=>r.delta>3),
      'ankle over 3°, heels raised for them':part(read.filter(r=>!plain.includes(r)),r=>r.delta>3),
      'ankle read at all, heels on the floor':part(rows.filter(r=>r.exercise==='squat'&&r.tag!=='wedge'&&r.tag!=='raised'),r=>r.read),
      'rise within 6°, ankle lifts 1.5 cm or more':part(heels.filter(r=>r.lift>=1.5),r=>r.stop<=6),
      'rise within 6°, ankle lifts less':part(heels.filter(r=>r.lift<1.5),r=>r.stop<=6),
      'dip placed, bar seen':part(graded.filter(r=>r.tracked),r=>r.located),
      'dip placed, bar not seen':part(graded.filter(r=>!r.tracked),r=>r.located),
      'joint named, ankle':part(one.filter(r=>r.tag==='heels'),r=>r.named),
      'joint named, hip':part(one.filter(r=>r.tag==='hinge'),r=>r.named),
      'lean and depth, ankle':part(one.filter(r=>r.tag==='heels'),r=>r.both),
      'lean, ankle':part(one.filter(r=>r.tag==='heels'),r=>r.lean),
    };
    const percent=(items,k)=>round(100*items.filter(r=>r[k]).length/items.length);
    const speed = test=>{
      const subset=rows.filter(test);
      return {n:subset.length,called:subset.filter(r=>r.point).length,hit:subset.filter(r=>r.located).length,
        medianSlowdownError:round(median(subset.map(r=>r.speedError)))};
    };
    const diagnostics={
      speed:{small:speed(r=>r.dip?.slowdown<.2),early:speed(r=>r.dip?.at<.3),late:speed(r=>r.dip?.at>.7),
        mixed:speed(r=>r.mixed),failed:speed(r=>r.failed),hardNoDip:speed(r=>r.hard),pauseNoDip:speed(r=>r.pause&&!r.dip),
        floorNoDip:speed(r=>r.exercise==='deadlift'&&!r.dip),grind:speed(r=>r.grind)},
      films:rows.length, markerExcluded:excluded, markerPeople:new Set(real.map(r=>r.subject)).size,
      clips:clips.length, clipUsable:clips.filter(r=>r.usable).length,
      clipAnkles:clips.filter(r=>finite(r.d)).length, clipMedian:round(median(clips.map(r=>r.d))),
      fitLeanPct:percent(one,'lean'),fitDepthPct:percent(one,'depth'),
      ankleNamedPct:percent(one.filter(r=>r.tag==='heels'),'named'),hipNamedPct:percent(one.filter(r=>r.tag==='hinge'),'named'),
      ankleInsideErrorPct:percent(read.filter(r=>r.covered!==undefined),'covered'),
      hipInsideErrorPct:percent(rows.filter(r=>r.hipCovered!==undefined),'hipCovered'),
      byExercise:Object.fromEntries([...new Set(rows.map(r=>r.exercise))].map(k=>{
        const s=rows.filter(r=>r.exercise===k), dips=s.filter(r=>r.dip);
        return [k,{n:s.length,medianTrunkMinusPelvis:round(median(s.map(r=>r.offset))),
          hipMedianAbs:round(median(s.map(r=>Math.abs(r.hip)))),usablePct:percent(s.filter(r=>r.clear),'usable'),
          trackedDipPct:percent(dips.filter(r=>r.tracked),'located'),proxyDipPct:percent(dips.filter(r=>!r.tracked),'located')}];
      })),
    };
    return {marks,splits,diagnostics,worst:worst.sort((a,b)=>b.loss-a.loss).slice(0,20)};
  }
  return {score,marker,clip,report};
}
