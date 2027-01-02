// node design/form-figure-engine/match/score.mjs [lift ...] [--json] [--out file] [--file changed-exercise.json] [--against folder]
// Scores our figure against tracked athletes, in degrees, from the numbers in reference/. Lower is better.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { EXERCISES, LIMBS, readReference, references, score } from './lib.mjs';

const args = process.argv.slice(2), take = (flag) => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, 2)[1]; };
const out = take('--out'), file = take('--file'), against = take('--against'), json = args.includes('--json'), named = args.filter((a) => !a.startsWith('--')), known = references();
const bad = named.filter((n) => !known.includes(n));
if (bad.length) { console.error(`No reference for ${bad.join(', ')}. There is one for: ${known.join(', ')}`); process.exit(2); }
const jobs = file ? [JSON.parse(readFileSync(file, 'utf8'))] : (named.length ? named : known).map((id) => EXERCISES[id]);
const results = jobs.map((raw) => score(raw, readReference(raw.id, against ? pathToFileURL(`${resolve(against)}/`) : undefined)));
const round = (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
if (out) writeFileSync(out, `${JSON.stringify(results, round, 1)}\n`);
if (json) { console.log(JSON.stringify(results, round)); process.exit(0); }

const n = (v, w = 5) => (v == null ? '-' : v.toFixed(1)).padStart(w), names = Object.keys(LIMBS);
console.log('Error in degrees, with the spread between the athletes themselves after the slash. Lower is better.\n');
console.log(`${'lift'.padEnd(18)}${'error/spread'.padStart(13)}${'over'.padStart(6)}${'best'.padStart(6)}${'held out'.padStart(10)}  ${names.map((l) => l.padStart(11)).join('')}`);
for (const r of results) {
  console.log(`${r.lift.padEnd(18)}${`${n(r.total, 0)}/${n(r.spread, 0)}`.padStart(13)}${n(r.excess, 6)}${n(r.best, 6)}${n(r.holdout, 10)}  ${names.map((l) => `${n(r.limbs[l], 0)}/${n(r.limbSpread[l], 0)}`.padStart(11)).join('')}${r.within ? '  within the spread: stop tuning' : ''}`);
}
console.log('\n"over" is what is left after the spread is taken out. Under 2 degrees, more tuning only fits one athlete\'s habits.');
console.log('"best" is what the average of the tuning athletes scores itself: no figure can do much better. "held out" athletes are never tuned to.');
for (const r of results) {
  console.log(`\n${r.lift}: out ${r.phase.slice(0, 10).map((v) => n(v, 3)).join(' ')} | back ${r.phase.slice(10).map((v) => n(v, 3)).join(' ')}`);
  for (const c of r.changes.slice(0, 3)) console.log(`  ${c.side ? `${c.side} ` : ''}${c.limb}: ${c.usually === 'no steady way' ? 'no steady way to move it' : `move the ${c.end} ${c.usually}`}. Worst ${Math.round(c.worst.turn)}° at ${Math.round(c.worst.level * 100)}% on the way ${c.worst.way}: ${c.worst.say}`);
}
