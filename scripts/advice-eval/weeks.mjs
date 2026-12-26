// weeks.mjs plans CASES.json OUT.json                        -> the starter week for each case
// weeks.mjs wrap CASES.json CARDS.json OUT.json              -> the same shape from plan-cards.mjs output (one repeated workout)
// weeks.mjs show CASES.json PLANS.json OUT.json card|app [facts] -> four weeks as text, one shared layout for every version
// "card": the person follows the written rule perfectly. "app": the app also remembers, suggests and eases back in.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url), load = path => import(new URL(path, root).href), read = file => JSON.parse(readFileSync(file));
const [mode, casesFile, input, output, policy, facts] = process.argv.slice(2);
const cases = read(casesFile);
const { exerciseSeed } = await load('services/api/src/catalog.ts');
const exercises = new Map(exerciseSeed.map(row => [row.id, row]));
if (mode === 'plans') {
  const { starterWeek } = await load('services/api/src/integration/first-plan/weekly.ts');
  writeFileSync(input, JSON.stringify(cases.map(answers => ({ id: answers.id, answers, workouts: starterWeek(answers) }))));
} else if (mode === 'wrap') {
  const plans = new Map(read(input).map(row => [row.id, row.plan]));
  writeFileSync(output, JSON.stringify(cases.map(answers => ({ id: answers.id, answers, workouts: [plans.get(answers.id)] }))));
} else {
  const { nextTarget, nextLine, lightestKg } = await load('apps/form/src/features/training/progression.ts');
  const plans = new Map(read(input).map(row => [row.id, row.workouts]));
  writeFileSync(output, JSON.stringify(cases.map(answers => ({ id: answers.id, card: show(answers, plans.get(answers.id)) })), null, 1));
  function kind(id) { const label = exercises.get(id).loadLabel; return /^Bodyweight/.test(label) ? 'body' : /^Band/.test(label) ? 'band' : 'weight'; }
  function step(id) { const label = exercises.get(id).loadLabel; return /Machine/.test(label) ? 5 : /bar/.test(label) ? 2.5 : 2; }
  function family(id) { return /leg-curl|hinge|deadlift|bridge/.test(id) ? 'Hinge' : /leg-press|squat|leg-extension/.test(id) ? 'Legs' : /press|push-up/.test(id) ? 'Press' : /row|pull/.test(id) ? 'Pull' : null; }
  function rest(item) { return item.repMax <= 10 && kind(item.exerciseId) === 'weight' ? '2-3 min' : '1-2 min'; }
  function show(answers, workouts) {
    const weekdays = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4] }[answers.days], names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const sessions = [0, 1, 2, 3].flatMap(week => weekdays.map((day, i) => ({ week, day, workout: workouts[(week * answers.days + i) % workouts.length] })));
    const line = ({ exerciseId, setTarget, repMin, repMax }) => `  ${exercises.get(exerciseId).name}: ${setTarget} x ${repMin}-${repMax}, rest ${rest({ exerciseId, repMax })}`;
    const has = new Set(workouts.flatMap(w => w.items.map(item => kind(item.exerciseId))));
    const how = ['HOW TO PICK A WEIGHT AND WORK', has.has('weight') || has.has('band')
      ? 'Start light and do the lower number of reps. If more than 3 further clean reps feel possible, go up a small step. If 1 more would be a struggle, go down.' : 'Use an easier version if you cannot reach the lower number of reps.',
      `Finish each set with about 2 good reps left. When every set reaches the top number in two workouts in a row, ${has.has('weight') || has.has('band') ? 'use the next weight or band up' : 'move more slowly or pause'} and start again at the lower number. If that goes badly, go back down.`].join('\n');
    if (facts) return factSheet(answers, workouts, sessions);
    return ['WEEK 1', ...sessions.filter(s => s.week === 0).map(s => `${names[s.day]}, ${s.workout.name}, ${s.workout.minutes} min\n${s.workout.items.map(line).join('\n')}`),
      'Later weeks carry on in the same order.', '', how, '', 'EXAMPLE LOG from a made-up person (strength gain is the same for every plan shown)', ...log(answers, sessions), '', ...between()].join('\n');
  }
  function between() {
    if (policy === 'card') return ['BETWEEN WORKOUTS THE APP', 'Next workout: shows the plan again with no weight filled in and no comment.', 'After a hard workout: nothing.', 'After missed days or time off: nothing.'];
    const target = { setTarget: 3, repMin: 8, repMax: 12 }, day = 86400000, now = 100 * day, kg = n => `${n} kg`;
    const at = (ago, reps, weight = 20) => ({ date: new Date(now - ago * day).toISOString(), sets: reps.map(r => ({ reps: r, weightKg: weight })) });
    const say = (...records) => { const next = nextTarget(target, 'weight', records, now, 2); return nextLine(next, 'weight', target, records.at(-1), kg); };
    return ['BETWEEN WORKOUTS THE APP (shown for a 20 kg lift, 3 x 8-12)', `Next workout: fills in last time's weight. "${say(at(3, [12, 11, 10]))}"`,
      `After a hard workout: "${say(at(7, [10, 9, 9]), at(3, [9, 8, 6]))}"`, `After three weeks off: "${say(at(23, [12, 11, 10]))}"`];
  }
  // A person's real strength, the reps they manage and the weights they pick. The same draws are used for every plan.
  function log(answers, sessions) {
    let seed = 0; for (const ch of answers.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const draw = key => { let h = seed; for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
    const level = { new: 0, returning: 1, regular: 2 }[answers.background], first = [0.55, 0.6, 0.66][level], gain = [0.1, 0.05, 0.015][level];
    const maximum = id => { const label = exercises.get(id).loadLabel, legs = /Legs|Hinge/.test(family(id));
      return (/Machine/.test(label) ? 60 : /bar/.test(label) ? 50 : 18) * [1, 1.35, 1.8][level] * (legs ? 1.5 : 1) * (0.8 + 0.4 * draw(id)); };
    const rows = new Map(), records = new Map(), held = new Map();
    for (const { week, day, workout } of sessions) for (const item of workout.items) {
      const id = item.exerciseId, group = family(id); if (!group || (rows.has(group) && rows.get(group).id !== id)) continue;
      const row = rows.get(group) ?? { id, weeks: [] }; rows.set(group, row);
      const type = kind(id), size = step(id), lightest = lightestKg(exercises.get(id).loadLabel, 'kg'), at = Date.UTC(2026, 0, 5 + week * 7 + day), past = records.get(id) ?? [];
      const strong = maximum(id) * (1 + gain * (week + day / 7) / 4) * (0.96 + 0.08 * draw(`${id}${week}${day}`));
      let weight = 0, aim = item.repMax;
      if (type === 'weight') {
        const next = policy === 'app' ? nextTarget(item, type, past, at, size, lightest) : byCard(item, past, size);
        weight = next.weightKg ?? Math.max(size, lightest, Math.floor(maximum(id) * first * (item.repMax <= 10 ? 1.06 : 1) / size) * size);
        if (next.offerKg && 30 * (strong / next.offerKg - 1) - 2 >= item.repMin) weight = next.offerKg;
        if (next.action === 'more_reps_beyond_range') aim = next.aim;
      }
      const able = type === 'weight' ? 30 * (strong / weight - 1) : (8 + 5 * level + 8 * draw(id)) * (1 + gain * 2 * week / 4) + 2;
      const sets = Array.from({ length: item.setTarget }, (_, i) => ({ reps: Math.max(1, Math.min(aim, Math.round(able * (1 - 0.05 * i) - 2))), weightKg: weight }));
      records.set(id, [...past, { date: new Date(at).toISOString(), sets }]);
      row.weeks[week] = `week ${week + 1} ${type === 'weight' ? `${weight} kg ` : ''}${sets.map(s => s.reps).join(',')}`;
    }
    return [...rows].map(([group, { id, weeks }]) => `${group}, ${exercises.get(id).name}: ${weeks.filter(Boolean).join(' | ')}`);
  }
  function byCard(item, past, size) {
    const [before, last] = [past.at(-2), past.at(-1)]; if (!last) return {};
    const weight = last.sets[0].weightKg, top = r => r?.sets.every(s => s.reps >= item.repMax);
    if (before && before.sets[0].weightKg < weight && last.sets.some(s => s.reps < item.repMin)) return { weightKg: before.sets[0].weightKg };
    return { weightKg: weight + (top(last) && top(before) && before.sets[0].weightKg === weight ? size : 0) };
  }
  // Same fields and nearly the same length for every plan, so neither side can win by saying more.
  function factSheet(answers, workouts, sessions) {
    const sum = (test, items) => items.filter(item => test(item.exerciseId)).reduce((n, item) => n + item.setTarget, 0), all = sessions.flatMap(s => s.workout.items);
    const week = test => (sum(test, all) / 4).toFixed(1), movements = new Set(all.map(item => item.exerciseId)), reps = [...new Set(all.map(item => `${item.repMin}-${item.repMax}`))].sort((a, b) => parseInt(a) - parseInt(b));
    const overhead = id => /overhead|shoulder-press|pike/.test(id), pulldown = id => /pulldown/.test(id), names = test => [...movements].filter(test).map(id => exercises.get(id).name).join(', ') || 'none';
    const lift = f => id => family(id) === f;
    return [`Different workouts: ${workouts.length}. Different movements: ${movements.size}. Minutes a workout: ${workouts.map(w => w.minutes).join(', ')}.`,
      `Weekly sets: squat or knee ${week(lift('Legs'))}, hinge or hamstring ${week(lift('Hinge'))}, chest press ${week(id => lift('Press')(id) && !overhead(id))}, overhead press ${week(overhead)}, row or pull ${week(lift('Pull'))}, arms and side shoulder ${week(id => /db-curl|band-curl|triceps|side-raise/.test(id))}, trunk ${week(id => /bug|dog/.test(id))}, calf ${week(id => /calf/.test(id))}, balance ${week(id => /march/.test(id))}.`,
      `Legs: ${names(lift('Legs'))}.`, `Hinge: ${names(lift('Hinge'))}.`, `Press: ${names(lift('Press'))}.`, `Pull: ${names(lift('Pull'))}.`, `Pulldown: ${names(pulldown)}.`,
      `Rep ranges: ${reps.join(', ')}. Rest: ${[...new Set(all.map(rest))].sort().join(' or ')}. Effort: about 2 good reps left.`,
      `Remembers the last weight: ${policy === 'app' ? 'yes' : 'no'}. Suggests the next step from what was logged: ${policy === 'app' ? 'yes, and the person decides' : 'no, a written rule only'}. Hard workout: ${policy === 'app' ? 'keep the weight, or go lighter after two' : 'nothing said'}. Three weeks off: ${policy === 'app' ? 'start about 10% lighter' : 'nothing said'}.`].join('\n');
  }
}
