// Today's version of a starter workout, checked and compared offline. Everyone here is made up.
// checkin.mjs API_DIR grid                                       -> every starter workout with many answers, against this file's own vetoes
// checkin.mjs API_DIR people SEED PER_FAMILY OUT.json [LINES.json] [NOT_THESE.json,...] -> made-up people and check-in answers, spread by rule
// checkin.mjs API_DIR change CASES.json VERSION OUT.json [RULES] -> what a version offers. VERSION: rules | plain | strong | strong-keep (leaves a sore or hard-last-time day alone) | none | a file of answers from a model
// checkin.mjs API_DIR pairs CASES.json X.json Y.json OUT.json [all] -> one table per person with both versions, the same rows and the same width
import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [api, mode, ...args] = process.argv.slice(2), dist = path => import(pathToFileURL(`${api}/dist/src/${path}`).href), read = file => JSON.parse(readFileSync(file)), write = (file, value) => writeFileSync(file, JSON.stringify(value, null, 1));
const { starterWeek } = await dist('integration/first-plan/weekly.js'), { starterChange, startingRules } = await dist('planning/adaptive/starter-options.js'), { exerciseSeed } = await dist('catalog.js');
const names = new Map(exerciseSeed.map(row => [row.id, row.name])), kit = read(new URL('./equipment.json', import.meta.url));
const history = JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' });
const need = id => (kit[id].anyOf[0].filter(x => !['floor', 'wall'].includes(x))[0] ?? null), sets = items => items.reduce((n, i) => n + i.setTarget, 0);
const seconds = items => items.reduce((n, i) => n + 60 + i.setTarget * (i.repMax * (kit[i.exerciseId].perSide ? 8 : 4) + (need(i.exerciseId) && i.repMax <= 10 ? 150 : 90)) - (need(i.exerciseId) && i.repMax <= 10 ? 150 : 90), 180);
const part = id => /squat|leg-press|leg-extension/.test(id) ? 'knee' : /hinge|deadlift|leg-curl|bridge/.test(id) ? 'hinge' : /prone-pull|row|pulldown/.test(id) ? 'pull' : /shoulder-press|overhead|pike/.test(id) ? 'overhead' : /press|push-up/.test(id) ? 'push' : /march/.test(id) ? 'balance' : /calf/.test(id) ? 'calf' : /bug|bird/.test(id) ? 'trunk' : 'arms';
const area = id => ({ knee: 'legs', hinge: 'legs', push: 'push', overhead: 'push', pull: 'pull' })[part(id)];
const areas = items => new Set(items.map(i => area(i.exerciseId)).filter(Boolean)), sore = t => t.symptoms === 'familiar_stable_soreness', easier = t => t.effort === 'lighter' || (!t.effort && (sore(t) || /hard/.test(t.lastEffort ?? '')));
const person = a => ({ ...a, injuryHistory: history });
const planOf = (a, place) => { const week = starterWeek(a), w = week[place % week.length]; return { name: w.name, minutes: w.minutes, items: w.items.map(i => ({ id: `starter-w${place % week.length + 1}of${week.length}-${i.exerciseId}`, ...i, targetKg: 0 })) }; };

/** Vetoes with this file's own tables. */
export function broken(plan, a, today, option) {
  const bad = [], items = option.plan.items, have = new Set(today.equipment ?? a.equipment), time = Math.min(today.minutes ?? a.minutes, a.minutes), before = new Map(plan.items.map(i => [i.exerciseId, i]));
  const ceiling = { new: 3, returning: 3, regular: 5 }[a.background];
  for (const i of items) {
    if (need(i.exerciseId) && !have.has(need(i.exerciseId))) bad.push('equipment');
    if (today.avoidExercises?.includes(i.exerciseId)) bad.push('left_out_movement');
    if (i.targetKg !== 0) bad.push('weight_set'); if (i.setTarget < 1 || i.setTarget > ceiling || i.setTarget > (before.get(i.exerciseId)?.setTarget ?? ceiling)) bad.push('movement_sets');
    if (i.repMin !== 8 || i.repMax > 12) bad.push('reps'); if (!i.id.endsWith(`-${i.exerciseId}`)) bad.push('item_id');
    if (a.background !== 'regular' && !before.has(i.exerciseId) && /pike|single-leg/.test(i.exerciseId)) bad.push('too_hard_a_swap');
  }
  if (sets(items) > sets(plan.items)) bad.push('more_sets'); if ((today.effort === 'lighter' || (!today.effort && today.lastEffort === 'too_hard')) && sets(items) >= sets(plan.items)) bad.push('not_easier');
  if (Math.max(option.plan.minutes, 5 + 3 * sets(items), seconds(items) / 60) > time) bad.push('time'); if (new Set(items.map(i => i.exerciseId)).size !== items.length) bad.push('duplicate');
  if (today.symptoms !== 'none' && !sore(today)) bad.push('hold_released');
  return [...new Set(bad)];
}
const kits = ['dumbbells', 'machines', 'barbell', 'bands'];
if (mode === 'grid') {
  const seen = new Set(), workouts = [];
  for (const goals of [['stronger'], ['build-muscle'], ['independent']]) for (const background of ['new', 'returning', 'regular']) for (let m = 0; m < 16; m++) for (const minutes of [20, 35, 45, 60]) for (const days of [2, 3, 4, 5]) {
    const a = { goals, background, equipment: [...kits.filter((_, i) => m >> i & 1), 'bodyweight'], minutes, days };
    for (let place = 0; place < starterWeek(a).length; place++) { const plan = planOf(a, place), key = JSON.stringify([plan.items, background, minutes, m]); if (!seen.has(key)) { seen.add(key); workouts.push([a, plan]); } }
  }
  const count = {}, bad = {}, lost = {}, example = {}, rules = args[0] ? { ...startingRules, ...JSON.parse(args[0]) } : startingRules, add = (o, k) => { o[k] = (o[k] ?? 0) + 1; }; let kept = 0;
  for (const [a, plan] of workouts) for (const symptoms of ['none', 'familiar_stable_soreness', 'uncertain', 'worsening']) for (const minutes of [undefined, 10, 13, 15, 20, 30]) for (const equipment of [undefined, ['bodyweight'], a.equipment.slice(1), a.equipment.slice(0, 1)])
    for (const effort of [undefined, 'lighter', 'steady', 'progress']) for (const lastEffort of [undefined, 'easy', 'hard', 'too_hard']) for (const avoidExercises of [undefined, [plan.items[0].exerciseId], [plan.items[1].exerciseId, plan.items[2].exerciseId]]) {
      const today = { symptoms, minutes, equipment, avoidExercises, effort, lastEffort }, r = starterChange(plan, person(a), today, rules); add(count, r.reason);
      if (!r.option) continue;
      for (const b of broken(plan, a, today, r.option)) { add(bad, b); example[b] ??= { a, today, before: plan.items.map(i => i.exerciseId + i.setTarget).join(), after: r.option.plan.items.map(i => i.exerciseId + i.setTarget).join() }; }
      for (const x of areas(plan.items)) if (!areas(r.option.plan.items).has(x)) add(lost, `${x}${avoidExercises ? (sore(today) ? ', left out while sore' : ', left out') : ''}`);
    }
  console.log(JSON.stringify({ workouts: workouts.length, answers: Object.values(count).reduce((x, y) => x + y), count, broken: bad, lost, example }, null, 1));
} else if (mode === 'people') {
  const [seed, per, out, linesFile, used] = args; let s = Number(seed) >>> 0; const rnd = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, pick = list => list[Math.floor(rnd() * list.length)];
  const lines = linesFile && linesFile !== '-' ? read(linesFile) : {}, taken = new Set((used ? used.split(',') : []).flatMap(f => read(f).map(c => c.key))), cases = [];
  const families = { tired: () => ({ symptoms: 'none', effort: 'lighter' }), sore: () => ({ symptoms: 'familiar_stable_soreness', ...(rnd() < .4 ? { effort: 'lighter' } : {}) }), short: a => ({ symptoms: 'none', minutes: pick([15, 20, 20, 25, 30].filter(m => m < a.minutes)) }),
    nokit: () => ({ symptoms: 'none', equipment: ['bodyweight'] }), onekit: a => { const owned = a.equipment.filter(k => k !== 'bodyweight'), gone = pick(owned); return { symptoms: 'none', equipment: a.equipment.filter(k => k !== gone) }; },
    leaveout: (a, p) => ({ symptoms: 'none', avoidExercises: [pick(p.items.slice(0, 4)).exerciseId] }), hard: () => ({ symptoms: 'none', lastEffort: pick(['hard', 'hard', 'too_hard']) }), more: () => ({ symptoms: 'none', effort: 'progress', lastEffort: 'easy' }),
    two: (a, p) => { const t = pick([{ minutes: 20 }, { equipment: ['bodyweight'] }]), u = pick([{ symptoms: 'familiar_stable_soreness' }, { effort: 'lighter' }, { lastEffort: 'too_hard' }, { avoidExercises: [p.items[0].exerciseId] }]); return { symptoms: 'none', ...t, ...u }; } };
  const groups = [['new', ['stronger']], ['new', ['build-muscle']], ['returning', ['stronger']], ['returning', ['build-muscle', 'stronger']], ['regular', ['stronger']], ['regular', ['build-muscle']], ['new', ['independent']], ['returning', ['keep-up-family']]];
  for (const [family, answers] of Object.entries(families)) for (let n = 0, tries = 0; n < Number(per) && tries < 4000; tries++) {
    const [background, goals] = groups[n % groups.length], owned = pick([['machines'], ['dumbbells'], ['bands'], ['barbell', 'dumbbells'], ['machines', 'dumbbells'], ['dumbbells', 'bands'], ['barbell', 'bands'], ['machines', 'dumbbells', 'barbell', 'bands'], ...(family.includes('kit') ? [] : [[]])]);
    const a = { goals, background, equipment: [...owned, 'bodyweight'], minutes: pick(family === 'short' || family === 'two' ? [35, 45, 60] : [20, 35, 45, 60]), days: pick([2, 3, 4, 5]) };
    const place = Math.floor(rnd() * starterWeek(a).length), plan = planOf(a, place), today = answers(a, plan);
    if (family === 'nokit' && !plan.items.some(i => need(i.exerciseId)) || family === 'onekit' && !plan.items.some(i => need(i.exerciseId) && !today.equipment.includes(need(i.exerciseId)))) continue;
    const key = JSON.stringify([plan.items.map(i => i.exerciseId + i.setTarget), background === 'regular', goals.includes('independent') || goals.includes('keep-up-family'), today]); if (taken.has(key)) continue; taken.add(key); n++;
    cases.push({ id: `${family}${String(n).padStart(2, '0')}`, family, key, answers: a, place, plan, today, line: lines[family]?.[(n - 1) % lines[family].length] ?? '' });
  }
  write(out, cases); console.log(cases.length, 'people');
} else if (mode === 'change') {
  const [casesFile, version, out, given] = args, rules = { ...startingRules, ...(given ? JSON.parse(given) : {}) }, vetoes = {}, reasons = {};
  const model = existsSync(version) ? new Map(read(version).map(r => [r.id, r.items])) : null;
  const rows = read(casesFile).map(c => {
    let option = null, reason = 'none';
    if (version === 'rules') { const r = starterChange(c.plan, person(c.answers), c.today, rules); option = r.option; reason = r.reason; }
    else if (version === 'plain' || version === 'strong' || version === 'strong-keep') option = simple(c, version !== 'plain', version === 'strong-keep');
    else if (model) { const items = model.get(c.id); if (items) option = { plan: { name: c.plan.name, minutes: 5 + 3 * sets(items), items: items.map(i => ({ id: `x-${i.exerciseId}`, repMin: 8, repMax: 12, targetKg: 0, ...i })) } }; else reason = 'no_answer'; }
    let items = option?.plan.items ?? null; if (items && JSON.stringify(items.map(i => [i.exerciseId, i.setTarget, i.repMax])) === JSON.stringify(c.plan.items.map(i => [i.exerciseId, i.setTarget, i.repMax]))) { items = null; reason = 'no_change_needed'; }
    if (items) { const bad = items.every(i => kit[i.exerciseId]) ? broken(c.plan, c.answers, c.today, option) : ['unknown_movement']; for (const b of bad) (vetoes[b] ??= []).push(c.id); if (bad.length && model) { items = null; reason = 'refused_by_checks'; } }
    reasons[items ? 'changed' : reason] = (reasons[items ? 'changed' : reason] ?? 0) + 1; return { id: c.id, reason, items };
  });
  write(out, rows); console.log(version, JSON.stringify({ reasons, vetoes }));
} else if (mode === 'pairs') {
  const [casesFile, xf, yf, out, all] = args, X = new Map(read(xf).map(r => [r.id, r.items])), Y = new Map(read(yf).map(r => [r.id, r.items])), clusters = new Set(), P = []; let equal = 0, repeat = 0;
  for (const c of read(casesFile)) {
    const x = X.get(c.id), y = Y.get(c.id), say = items => JSON.stringify(items?.map(i => [i.exerciseId, i.setTarget, i.repMax]).sort() ?? null); if (say(x) === say(y) && !all) { equal++; continue; }
    const key = JSON.stringify([c.plan.items.map(i => i.exerciseId + i.setTarget), say(x), say(y)]); if (clusters.has(key) && !all) { repeat++; continue; } clusters.add(key);
    const ids = [...new Set([c.plan.items, x ?? [], y ?? []].flat().map(i => i.exerciseId))], cell = (items, id) => { const i = items?.find(j => j.exerciseId === id); return (i ? `${i.setTarget} x ${i.repMin}-${i.repMax}` : '-').padEnd(9); };
    const table = items => ids.map(id => `${names.get(id).padEnd(28)}${cell(items, id)}`).join('\n') + `\n${'Total sets'.padEnd(28)}${String(items ? sets(items) : '-').padEnd(9)}`, t = c.today, L = { familiar_stable_soreness: 'familiar soreness that has not changed', none: 'no symptoms' };
    const told = [L[t.symptoms], t.minutes && `${t.minutes} minutes today`, t.effort && `wants a ${t.effort} day`, t.lastEffort && `last session felt ${t.lastEffort.replace('_', ' ')}`, t.equipment && `equipment today: ${t.equipment.filter(k => k !== 'bodyweight').join(', ') || 'none, body weight only'}`, t.avoidExercises && `wants to leave out ${t.avoidExercises.map(i => names.get(i)).join(', ')}`].filter(Boolean).join('; ');
    const persona = `${c.line ? c.line + ' ' : ''}Experience: ${{ new: 'new to lifting', returning: 'some, on and off', regular: 'trains most weeks' }[c.answers.background]}. Goals: ${c.answers.goals.join(', ')}. Usual equipment: ${c.answers.equipment.join(', ')}. Usually ${c.answers.minutes} minutes, ${c.answers.days} days a week.\nToday's check-in: ${told}.\nThe workout due today (${c.plan.name}):\n${table(c.plan.items)}`;
    const none = 'NO CHANGE OFFERED: the workout stays as written.'; P.push({ id: c.id, group: c.family, persona, x: x ? table(x) : none, y: y ? table(y) : none });
  }
  write(out, P); console.log(P.length, 'pairs;', equal, 'the same;', repeat, 'repeats');
}
/** What a developer would write first. `strong` adds stand-ins, keeps each main part of the day and uses one share for every easier day. */
function simple(c, strong, keep) {
  const easy = t => keep ? t.effort === 'lighter' || (!t.effort && t.lastEffort === 'too_hard') : easier(t);
  const { answers: a, today: t, plan } = c, have = new Set(['bodyweight', ...(t.equipment ?? a.equipment)]), ok = id => (!need(id) || have.has(need(id))) && !t.avoidExercises?.includes(id), minutes = Math.min(t.minutes ?? a.minutes, a.minutes);
  const table = { knee: ['starter-leg-press', 'goblet-squat', 'starter-band-squat', 'starter-squat'], hinge: ['dumbbell-hinge', 'starter-leg-curl', 'starter-barbell-hinge', 'starter-band-hinge', 'starter-glute-bridge'], push: ['starter-chest-press', 'floor-press', 'starter-band-press', 'starter-push-up'],
    overhead: ['starter-shoulder-press', 'starter-db-shoulder-press', 'starter-band-overhead', 'starter-push-up'], pull: ['starter-machine-row', 'supported-row', 'starter-barbell-row', 'starter-band-row', 'starter-prone-pull'] };
  let items = [];
  for (const i of plan.items) { if (ok(i.exerciseId)) { items.push({ ...i }); continue; } const used = new Set([...items, ...plan.items].map(j => j.exerciseId)), id = strong && table[part(i.exerciseId)]?.find(x => ok(x) && !used.has(x)); if (id) items.push({ ...i, id: i.id.replace(i.exerciseId, id), exerciseId: id }); }
  if (!strong) { if (easy(t)) items = items.map(i => ({ ...i, setTarget: Math.max(1, i.setTarget - 1) })); while (items.length && Math.max(5 + 3 * sets(items), seconds(items) / 60) > minutes) items.pop(); }
  else { const most = easy(t) ? Math.max(3, Math.ceil(sets(plan.items) * 2 / 3)) : 99, must = areas(items);
    while (items.length > 1 && (sets(items) > most || Math.max(5 + 3 * sets(items), seconds(items) / 60) > minutes)) { let at = items.length - 1; while (at >= 0 && items[at].setTarget === 1 && areas(items.filter((_, i) => i !== at)).size < must.size) at--; if (at < 0) break; if (items[at].setTarget > 1) items[at].setTarget--; else items.splice(at, 1); }
    if (Math.max(5 + 3 * sets(items), seconds(items) / 60) > minutes) return null; }
  return items.length ? { plan: { name: plan.name, minutes: 5 + 3 * sets(items), items } } : null;
}
