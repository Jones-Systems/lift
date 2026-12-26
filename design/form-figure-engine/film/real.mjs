import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { random } from './engine.mjs';
import { film, camera } from './phone.mjs';
const faults = JSON.parse(readFileSync(new URL('./faults.json',import.meta.url)));
const converter = fileURLToPath(new URL('markers.py',import.meta.url));

export function trials(zenodo, set) {
  const folder = join(zenodo, set==='last'?'held':'look', '02_marker-based_data');
  const all = readdirSync(folder).sort((a,b)=>Number(a)-Number(b)).map(n=>join(folder,n,'Squat.trc')).filter(existsSync);
  if (all.length !== (set==='last'?7:12)) throw Error('Check marker inventory');
  return set==='last'?all:all.filter((_,i)=>i%2 === (set==='tune'?0:1));
}

export function* markers(paths, seed) {
  for (const [subject, path] of paths.entries()) {
    const output = execFileSync(process.env.FILM_PYTHON ?? 'python3', ['-B', converter, path], {
      encoding:'utf8',maxBuffer:48*1024*1024, env:{...process.env, OPENBLAS_NUM_THREADS:'1', VECLIB_MAXIMUM_THREADS:'1'},
    });
    for (const [rep, line] of output.trim().split('\n').entries()) {
      const row = JSON.parse(line);
      if (row.excluded) { yield row; continue; }
      const u = random(seed ^ Math.imul(subject+1, 0xafe351) ^ Math.imul(rep+1, 0x3ea781)), phone = camera(u,row.height,'squat');
      const world = [];
      for(let i=0;i<row.points.root.length;i+=60/phone.fps) {
        const points = {};
        for(const key in row.points) points[key]=row.points[key][i];
        world.push({points});
      }
      yield { subject,truth:{ankle:row.ankle},...film(u,phone,'squat',faults,world) };
    }
  }
}

// Real clips are diagnostic only. Never pass solved landmarks or reference angles to the reader.
export function* videos(folder) {
  for (const file of readdirSync(folder).filter(f=>/^(sq|de|rd|be|oh)-[a-z]\d?\.json$/.test(f)).sort()) {
    const row = JSON.parse(readFileSync(join(folder,file)));
    const frames = row.frames.map(({t,joints})=>({t,aspectRatio:row.aspectRatio,joints}));
    yield { reference:row.reference,input:{exercise:row.exercise,frames,protocol:{nominalFps:row.fps,mode:'offline',view:'side'}} };
  }
}
