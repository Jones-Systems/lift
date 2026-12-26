#!/usr/bin/env node
// Node with native TypeScript support. Run "node score.mjs tune controls <needs checkout>"
// or replace controls with the reader checkout. No app files are written.
// FILM_HOME is private storage outside the repo for local detector outputs and split seeds.
// FILM_MARKERS points to the local optical dataset. FILM_PYTHON must have NumPy.
// Only the evaluator runs check. The final run takes both paths and a trailing --once.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { worktree } from './engine.mjs';
import { series } from './people.mjs';
import { judge, loadReader } from './judge.mjs';
import { trials, markers, videos } from './real.mjs';

const [set, who, needs, flag] = process.argv.slice(2);
const { FILM_HOME:home, FILM_MARKERS:data } = process.env;
const open=set==='tune', last=set==='last', controls=['perfect','naive','before'];
if (process.argv.length>6 || !who || !['tune','check','last'].includes(set) || (last ? flag!=='--once' : flag))
  throw Error('score tune|check|last reader-worktree [needs-worktree] [--once]');
if (!open && (!home || !data || !needs || [...controls,'controls'].includes(who))) throw Error('Held sets require local inputs and both worktrees');
const folder = last ? join(home,'sealed') : home;
if (last && existsSync(join(folder,'STARTED'))) throw Error('Last already started');
const seed = open ? 879954 : JSON.parse(readFileSync(join(folder,set+'.json'))).seed;
if (!Number.isSafeInteger(seed)) throw Error('Missing seed');
const fitter = needs ? await import(new URL('apps/form/src/features/shared/figure3d/fit/needs.ts',worktree(needs))) : null;
if (fitter && (!fitter.WIDE || !['flatFoot','needsFrom','haveFrom','sticksAt'].every(k=>typeof fitter[k]==='function')))
  throw Error('Check the needs contract');
const judges = new Map();
for (const name of who==='controls'?controls:[who]) judges.set(name,judge(name,await loadReader(name),fitter));
// Claim the run before inspecting even the inventory of final motion trials.
if (last) writeFileSync(join(folder,'STARTED'),JSON.stringify({who,needs,when:new Date().toISOString()}),{flag:'wx'});

const paths = data ? trials(data,set) : [];
for (let i=0; i<(open?512:1024); i++) {
  if (i===512 && process.env.FILM_GATE) execFileSync(process.env.FILM_GATE,['/usr/bin/true']);
  const group=series(seed,i);
  for (const j of judges.values()) j.score(group);
}
for (const shot of markers(paths,seed)) for (const j of judges.values()) j.marker(shot);
if (open && home) for (const clip of videos(home)) for (const j of judges.values()) j.clip(clip);
for (const [name,j] of judges) {
  const result = j.report(), marks = JSON.stringify(result.marks), splits = JSON.stringify(result.splits);
  if (last) writeFileSync(join(folder,'RESULT.json'),marks+'\n'+splits+'\n',{flag:'wx'});
  if (open) console.log('v4 tune', controls.includes(name)?name:'reader');
  console.log(marks);
  console.log(splits);
  if (open) {
    console.log(JSON.stringify(result.diagnostics));
    for (const item of result.worst) console.log(JSON.stringify(item));
    if (name==='perfect' && Object.entries(result.marks).some(([key,m])=>!m.pass && !(key.startsWith('7')&&!fitter) && !(key.startsWith('8')&&!data)))
      throw Error('Truth control failed');
    if (name==='naive' && (result.marks['1 over 3°'].pass || result.marks['3 early limits'].pass))
      throw Error('Naive control passed a required negative test');
  }
}
