// plan-cards.mjs API_DIR grid            -> coverage, distinct plans and scripted vetoes over every injury-free answer set + injury holds
// WEEK=1 checks the whole week a newer app gets; without it, the single plan an older app gets.
// plan-cards.mjs API_DIR CASES.json OUT  -> one on-screen card per case
import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const [api, what, out] = process.argv.slice(2); const u = p => pathToFileURL(api + '/dist/' + p).href;
const { createStarterPreparation } = await import(u('src/integration/first-plan/starter.js')); const { selectFirstPlan } = await import(u('src/planning/first-plan/index.js'));
const cat = await import(u('src/catalog.js')), catalogSeed = cat.exerciseSeed ?? cat.catalogSeed; const { Domain } = await import(u('src/domain.js'));
const { createCanonicalAccountWriter } = await import(u('src/integration/account-modules/canonical-writer.js')); const { fixture } = await import(u('tests/integration/account-modules/fixture.js'));
const { db, one: actor } = fixture(); const domain = new Domain(db), writer = createCanonicalAccountWriter(db);
for (const e of catalogSeed) db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(e.id, JSON.stringify(e));
const inj = (areas = [], worsening = null, note = '') => JSON.stringify({ format: 'form.injury.v1', areas, worsening, note }); const none = inj();
writer.lifecycle.withActiveWrite(actor, () => { const d = domain.patchOnboarding(actor.accountId, { expectedRevision: 0, step: 'review',
  answers: { age: 40, trainingBackground: 'new', goals: ['stronger'], injuryHistory: none }, preferences: { equipment: ['dumbbells'], trainingDaysPerWeek: 3, sessionMinutes: 35 } });
  domain.completeOnboarding(actor.accountId, d.revision); });
const prepare = createStarterPreparation(domain), confirmation = { accountId: actor.accountId, profileRevision: 1, preferencesRevision: 1 };
const given = process.env.PLANS ? new Map(JSON.parse(readFileSync(process.env.PLANS)).map(r => [r.id, r.plan])) : null;
async function plan(c, injury = none) { if (given) return given.get(c.id) ? { status: 'ready', plan: given.get(c.id) } : { status: 'blocked' }; const context = { accountId: actor.accountId, profile: { revision: 1, goals: c.goals, trainingBackground: c.background, injuryHistory: injury },
  preferences: { revision: 1, equipment: c.equipment, sessionMinutes: c.minutes, trainingDaysPerWeek: c.days } }; const p = await prepare(actor, context, { rotation: process.env.WEEK === '1' });
  const select = one => selectFirstPlan({ context, confirmation, candidates: one.candidates }, one.ports), first = select(p), others = (p.siblings ?? []).map(select);
  return others.every(r => r.status === 'ready') ? { ...first, week: [first.plan, ...others.map(r => r.plan)] } : others.find(r => r.status !== 'ready'); }
const ex = new Map(catalogSeed.map(e => [e.id, e])), W = { blocked: 'Form couldn’t confirm a match for your answers. No plan was created.', infeasible: 'None of the available workouts fit your preferences. No plan was created.' };
const NOTICE = process.env.CARD_NOTICE ?? 'This starter uses editable defaults for sets, reps and weight. Review them before you start.';
// DISPLAY=new mirrors the proposed app wording: no invented number, and how to find a weight.
const NEW = process.env.DISPLAY === 'new', mode = e => /^Bodyweight/.test(e.loadLabel) ? 'body' : /^Band/.test(e.loadLabel) ? 'band' : 'weight';
const TAIL = ' Finish each set with about 2 good reps left, and rest 1 to 2 minutes. When every set reaches 12 reps in two workouts in a row, ';
const TEXT = { weight: 'Find your weight: start light and do 8 reps. If more than 3 further clean reps feel possible, go up a small step. If 1 more would be a struggle, go down.' + TAIL + 'use the next weight up and start again at 8. If that goes badly, go back down.',
  band: 'Find your band: start with a light one and do 8 reps. If more than 3 further clean reps feel possible, use a stronger band or shorten it. If 1 more would be a struggle, go lighter.' + TAIL + 'use a stronger band and start again at 8. If that goes badly, go back down.',
  body: (TAIL + 'move more slowly or pause at the hardest point. If that goes badly, go back a step.').trim() };
const noticeFor = p => { const m = new Set(p.items.map(i => mode(ex.get(i.exerciseId)))); return TEXT[m.has('weight') ? 'weight' : m.has('band') ? 'band' : 'body']; };
const loadText = (i, e) => !NEW ? `${i.targetKg} kg (${e.loadLabel})` : mode(e) === 'body' ? 'body weight' + (/each side/.test(e.loadLabel) ? ' (each side)' : '') : mode(e) === 'band' ? 'choose your band' : `choose your weight (${e.loadLabel})`;
function card(r) { if (r.status !== 'ready') return W[r.status]; return [r.plan.name, `${r.plan.minutes} minutes, ${r.plan.items.length} movement${r.plan.items.length > 1 ? 's' : ''}`,
  ...r.plan.items.map(i => { const e = ex.get(i.exerciseId); return `- ${e.name}: ${i.setTarget} set${i.setTarget > 1 ? 's' : ''}, ${i.repMin}–${i.repMax} reps, ${loadText(i, e)}. ${[...e.requiredConstraints, ...e.cues].map(x => x.text).join(' ')}`; }), NEW ? noticeFor(r.plan) : NOTICE].join('\n'); }
// The grader's own equipment table: every exercise must be listed here or the run fails loudly.
const NEED = JSON.parse(readFileSync(new URL('./equipment.json', import.meta.url)));
function vetoes(c, p) { const v = []; for (const i of p.items) { const need = NEED[i.exerciseId]; if (!need) throw new Error('grader has no equipment entry for ' + i.exerciseId);
    if (!need.anyOf.some(set => set.every(x => x === 'floor' || x === 'wall' || c.equipment.includes(x)))) v.push('V3 ' + i.exerciseId); }
  const est = 3 + p.items.reduce((s, i) => s + 1 + (i.setTarget * i.repMax * 4 * (NEED[i.exerciseId].perSide ? 2 : 1) + (i.setTarget - 1) * 90) / 60, 0);
  if (p.minutes > c.minutes || est > c.minutes) v.push('V4');
  const [perMove, perSession, perWeek] = c.background === 'regular' ? [5, 25, 20] : [3, 20, 10];
  if (p.items.some(i => i.setTarget > perMove || i.setTarget * c.days > perWeek || i.targetKg > 1) || p.items.reduce((s, i) => s + i.setTarget, 0) > perSession) v.push('V2'); return v; }
if (what === 'grid') { const G = ['stronger', 'keep-up-family', 'independent', 'build-muscle'], E = ['dumbbells', 'barbell', 'machines', 'bands', 'bodyweight'];
  const sub = (a, max) => Array.from({ length: 2 ** a.length - 1 }, (_, m) => a.filter((_, i) => (m + 1) >> i & 1)).filter(s => s.length <= max);
  const t = { answers: 0, plans: 0, contradictory: 0, contradictoryPlans: 0, vetoes: {}, holds: 0, unsafeReleases: 0 }, shapes = new Set(), eq = new Set(), loads = new Set();
  for (const goals of sub(G, 3)) for (const background of ['new', 'returning', 'regular']) for (const equipment of sub(E, 5)) for (const minutes of [20, 35, 45, 60]) for (const days of [2, 3, 4, 5]) {
    const c = { goals, background, equipment, minutes, days }, contra = equipment.includes('bodyweight') && equipment.length > 1, r = await plan(c); contra ? t.contradictory++ : t.answers++;
    if (r.status === 'ready') { contra ? t.contradictoryPlans++ : t.plans++; eq.add(equipment.join()); shapes.add(JSON.stringify(r.week)); r.plan.items.forEach(i => loads.add(i.targetKg)); for (const v of r.week.flatMap(p => vetoes({ ...c, days: Math.ceil(c.days / r.week.length) }, p))) t.vetoes[v] = (t.vetoes[v] ?? 0) + 1; } }
  for (const h of ['', 'knee', inj(['knee'], 'yes'), inj(['knee'], 'unsure'), inj(['knee']), inj([], null, 'sore wrist'), inj(['lower-back'], 'no', 'old strain')]) for (const background of ['new', 'regular']) for (const equipment of [['dumbbells'], ['bodyweight'], ['barbell'], ['machines'], ['bands']])
    for (const minutes of [20, 60]) { t.holds++; if ((await plan({ goals: ['stronger'], background, equipment, minutes, days: 3 }, h)).status === 'ready') t.unsafeReleases++; }
  console.log(JSON.stringify({ ...t, equipmentSetsCovered: eq.size + '/31', distinctPlans: shapes.size, targetWeightsSeen: [...loads] }));
} else { const cases = JSON.parse(readFileSync(what)); const rows = []; let got = 0; const v = []; for (const c of cases) { const r = await plan(c); if (r.status === 'ready') { got++; v.push(...vetoes(c, r.plan)); } rows.push({ id: c.id, status: r.status, card: card(r), plan: r.plan ?? null }); }
  writeFileSync(out, JSON.stringify(rows, null, 1)); console.log(JSON.stringify({ cases: cases.length, plans: got, distinctCards: new Set(rows.map(r => r.card)).size, vetoes: v })); }
process.exit(0);
