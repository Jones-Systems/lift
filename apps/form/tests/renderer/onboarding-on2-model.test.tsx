import { describe, expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AREAS as SOURCE_AREAS } from '../../src/features/onboarding/model';
import { EXPLAIN, GENERAL_NOTE } from '../../src/features/onboarding-on2/explain';
import * as model from '../../src/features/onboarding-on2/model';
import {
  AGES, answerWorsening, AREAS, buildPlan, CHECK_CHOICES, checkLead, chooseJustMe, chooseNoCare, choosePlace, confirmText, DAY_COUNTS, doseText,
  EXPERIENCES, fits, GOALS, INITIAL_ANSWERS, isGuarded, KIT, loadsArea, mention, MINUTE_CHOICES, moveName, nextCareStage, nextDay, OUTFITS,
  pairInBoth, pauseNotice, PAUSE_KEPT, PLACES, progress, ready, rememberSwap, skipStep, spreadDays, stepDumbbell, STEP_IDS, swapMove,
  toggleArea, toggleDay, toggleKit, URGENT_SIGNS, weekView, type Answers, type InjuryArea, type Kit, type MoveId, type Plan, type Worsening,
} from '../../src/features/onboarding-on2/model';
import { MOVES } from '../../src/features/onboarding-on2/moves';

const answers = (patch: Partial<Answers> = {}): Answers =>
  ({ ...INITIAL_ANSWERS, goal: 'everyday', experience: 'new', place: 'home', kit: ['chair'], ...patch });
const care = (areas: readonly InjuryArea[], worsening: Worsening | null = 'no') => ({ areas, none: false, skipped: false, worsening });
const ids = (plan: Plan) => plan.moves.map((m) => m.move);
const BREATHS: readonly MoveId[] = ['rest', 'heart'];

const areas = AREAS.map((a) => a.key);
const CARES: Answers['care'][] = [
  INITIAL_ANSWERS.care,
  ...(['no', 'yes', 'unsure', null] as const).flatMap((worsening) => [
    ...areas.map((area) => care([area], worsening)),
    care(['knee', 'lower-back'], worsening), care(['shoulder', 'elbow-wrist'], worsening), care(['hip', 'ankle-foot'], worsening),
    care(['neck', 'other'], worsening), care(['shoulder', 'lower-back', 'ankle-foot'], worsening), care(areas, worsening),
  ]),
];
const KITS: (readonly Kit[])[] = [...PLACES.map((p) => p.kit), ['bands'], ['chair', 'dumbbells'], ['barbell', 'bench'], ['chair', 'bands', 'pullup']];

/** Everything that must hold for any plan at all, as a list of what is wrong with this one. */
function problems(a: Answers, plan: Plan): string[] {
  const wrong: string[] = [];
  const check = (ok: boolean, what: string) => { if (!ok) wrong.push(what); };
  const named = a.care.skipped ? [] : a.care.areas;
  const guarded = isGuarded(a);
  const want = { 20: 3, 30: 4, 45: 5 }[a.minutes];
  const moves = ids(plan);
  const real = moves.filter((id) => !BREATHS.includes(id));
  check(new Set(moves).size === moves.length, 'a move appears twice');
  check(moves.length <= want && moves.length >= (guarded ? 2 : named.length ? Math.min(want, 2) : want), `${moves.length} moves for ${a.minutes} minutes`);
  check((real.length < 2) === !!plan.hold, 'hold is wrong');
  check(guarded || named.length > 0 || real.length === moves.length, 'breathing stands in without a reason');
  check(MOVES[moves[0]].gear === 'bodyweight', `first move needs ${MOVES[moves[0]].gear}`);
  for (const move of plan.moves) {
    const { gear } = MOVES[move.move];
    const at = `${move.move}: `;
    check(gear === 'bodyweight' || a.kit.includes(({ dumbbells: 'dumbbells', barbell: 'barbell', band: 'bands', bar: 'pullup' } as const)[gear]), `${at}no ${gear} here`);
    check(gear !== 'barbell' || a.experience === 'regular', `${at}a barbell for ${a.experience}`);
    check(move.move !== 'bench-press' || a.kit.includes('bench'), `${at}no bench`);
    check(move.move !== 'sit-to-stand' || a.kit.includes('chair') || a.kit.includes('bench'), `${at}no seat`);
    check(!guarded || !named.some((area) => loadsArea(move.move, area)), `${at}loads something that needs checking`);
    check(guarded || !named.some((area) => area !== 'other' && loadsArea(move.move, area)) || !!move.eased, `${at}not eased`);
    check(move.sets.length === (a.experience === 'new' || a.minutes === 20 || guarded ? 2 : 3), `${at}${move.sets.length} sets`);
    check(move.sets.every((set) => set.reps >= 8 && set.reps <= 12), `${at}reps outside 8 to 12`);
    check(!/\d/.test(move.sets[0].load) || (gear === 'dumbbells' && a.dumbbellKg !== null), `${at}a load nobody gave`);
    check((move.sets[0].load === 'bodyweight') === (gear === 'bodyweight' || gear === 'bar'), `${at}load is ${move.sets[0].load}`);
    check(/^(You|It’s just you|Your lightest pair)/.test(move.why) && move.why.endsWith('.') && !move.why.includes('undefined'), `${at}${move.why}`);
    check(move.swaps.length <= 3 && (move.swaps.length > 0 || named.length > 0), `${at}${move.swaps.length} swaps`);
    check(move.swaps.every((id) => !moves.includes(id) && (BREATHS.includes(id) || fits(id, a, true))), `${at}a swap that does not fit`);
  }
  check(new Set(plan.moves.map((m) => m.why)).size === moves.length, `the same reason twice: ${plan.moves.map((m) => m.why).join(' ')}`);
  check(plan.reasons.length >= 3 && plan.reasons.length <= 5, `${plan.reasons.length} reasons`);
  check(plan.reasons.every((r) => /^You/.test(r.text) && !/undefined|null/.test(r.text)), 'a reason names no answer');
  check(!guarded || plan.leaveOut.length > 0, 'nothing listed as left out');
  // Three seconds a rep, twice for "each side", and a rest between all sets has to fit inside the time box.
  const sets = plan.moves.flatMap((m) => m.sets.map((set) => set.reps * 3 * (m.unit === 'each side' ? 2 : 1)));
  const spent = plan.warmup + (sets.reduce((sum, s) => sum + s, 0) + (sets.length - 1) * plan.restSeconds) / 60;
  check(spent <= plan.minutes && plan.minutes <= a.minutes, `${spent.toFixed(1)} minutes do not fit in ${plan.minutes}`);
  return wrong;
}

describe('the moving body: plan', () => {
  test('every mix of goal, experience, kit, minutes and care gives a plan that keeps its promises', () => {
    const failures = new Set<string>();
    let plans = 0;
    for (const goal of GOALS) for (const experience of EXPERIENCES) for (const kit of KITS) for (const { minutes } of MINUTE_CHOICES) for (const c of CARES) {
      const a = answers({ goal: goal.id, experience: experience.id, kit, minutes, care: c, ageBand: AGES[plans % AGES.length].id, dumbbellKg: [null, 3, 8][plans % 3] });
      const wrong = problems(a, buildPlan(a));
      if (wrong.length) failures.add(`${goal.id} ${experience.id} [${kit}] ${minutes} ${c.areas} ${c.worsening}: ${wrong.join('; ')}`);
      plans += 1;
    }
    expect([...failures].slice(0, 10)).toEqual([]);
    expect(plans).toBe(6 * 3 * KITS.length * 3 * CARES.length);
  });

  test('uses the names and the gear of the moves it shows', () => {
    const used = new Set([...GOALS, ...EXPERIENCES, ...KIT].map((item) => item.move));
    for (const id of used) expect(moveName(id)).toBe(MOVES[id].name);
    for (const move of Object.values(MOVES).filter((m) => m.kind === 'exercise')) expect(moveName(move.id)).toBe(move.name);
  });

  test('begins with the body, then adds what the answers bring', () => {
    expect(ids(buildPlan(answers()))).toEqual(['sit-to-stand', 'reach-press', 'hinge', 'lift-up']);
    expect(ids(buildPlan(answers({ goal: 'muscle', experience: 'returning', kit: ['dumbbells'] })))).toEqual(['squat', 'db-press', 'db-row', 'biceps-curl']);
    expect(ids(buildPlan(answers({ goal: 'stronger', experience: 'regular', kit: PLACES[1].kit, minutes: 45 }))))
      .toEqual(['squat', 'bench-press', 'db-row', 'romanian-deadlift', 'back-squat']);
    expect(ids(buildPlan(answers({ goal: 'joints', kit: ['bands'], minutes: 20 })))).toEqual(['squat', 'reach-press', 'band-pull']);
  });

  test('every answer changes the plan someone sees', () => {
    const seen = (patch: Partial<Answers>) => JSON.stringify(buildPlan(answers({ kit: ['chair', 'dumbbells'], experience: 'returning', ...patch })));
    const different = (patches: Partial<Answers>[]) => expect(new Set(patches.map(seen)).size).toBe(patches.length);
    different(GOALS.map(({ id }) => ({ goal: id })));
    different(EXPERIENCES.map(({ id }) => ({ experience: id })));
    different(MINUTE_CHOICES.map(({ minutes }) => ({ minutes })));
    different(AGES.map(({ id }) => ({ ageBand: id })));
    different([{}, ...areas.map((area) => ({ care: care([area]) }))]);
    different([{ dumbbellKg: null }, { dumbbellKg: 2 }, { dumbbellKg: 4 }, { dumbbellKg: 4, unit: 'lb' }, { dumbbellKg: 8 }]);
    different([{ kit: [] }, ...KIT.filter((k) => k.id !== 'bench').map(({ id }) => ({ kit: [id], experience: 'regular' as const }))]);
  });

  test('sore knees go to a seat, and a heavy lightest pair stays below the shoulders', () => {
    const knees = buildPlan(answers({ experience: 'returning', goal: 'muscle', care: care(['knee']) }));
    expect(knees.moves[0]).toMatchObject({ move: 'sit-to-stand', from: 'care', why: 'You mentioned your knee, so squats go to a seat.', eased: 'Pick a higher seat, so your knees bend less.' });
    expect(knees.reasons).toContainEqual({ from: 'care', text: 'You said knees, so squats go to a seat.' });
    const heavy = answers({ experience: 'returning', kit: ['dumbbells'], dumbbellKg: 8 });
    expect(buildPlan(heavy).moves[1]).toMatchObject({ move: 'reach-press', from: 'dumbbellKg', why: 'Your lightest pair is 8 kg each, so overhead starts with empty hands.' });
    expect(ids(buildPlan({ ...heavy, dumbbellKg: 4 }))[1]).toBe('db-press');
    expect(doseText(buildPlan({ ...heavy, dumbbellKg: 4, unit: 'lb' }).moves[1])).toBe('3 sets of 10, 9 lb each');
    expect(doseText(buildPlan({ ...heavy, dumbbellKg: null }).moves[1])).toBe('3 sets of 10, light dumbbells');
  });

  test('something else that needs checking leaves only breathing, and says so', () => {
    const plan = buildPlan(answers({ care: care(['other'], 'yes') }));
    expect(ids(plan)).toEqual(['rest', 'heart']);
    expect(plan.hold).toBeTruthy();
    expect(plan.leaveOut).toHaveLength(1);
    expect(doseText(plan.moves[0])).toBe('2 sets of 8 slow breaths');
  });

  test('age changes the warm-up and the rests, and nothing else about the moves', () => {
    const plans = [null, ...AGES.map((age) => age.id)].map((ageBand) => buildPlan(answers({ ageBand })));
    expect(plans.map((p) => [p.warmup, p.restSeconds])).toEqual([[4, 60], [4, 60], [5, 60], [5, 75], [6, 75], [6, 90]]);
    expect(new Set(plans.map((p) => JSON.stringify(p.moves))).size).toBe(1);
  });

  test('the sheet names the workout and lists all of it', () => {
    const plan = buildPlan(answers());
    const sheet = confirmText(plan);
    expect(sheet.title).toBe('Start “Everyday start” now?');
    expect(sheet.list).toEqual(plan.moves.map((m) => ({ name: m.name, detail: doseText(m) })));
    expect(sheet.no).toBe('Not yet');
  });
});

describe('the moving body: swaps', () => {
  const a = answers({ experience: 'returning', kit: ['chair', 'dumbbells', 'bands'], minutes: 45, dumbbellKg: 4 });
  test('every offered swap works, keeps the plan whole and can be undone', () => {
    const plan = buildPlan(a);
    plan.moves.forEach((move, index) => move.swaps.forEach((id) => {
      const next = swapMove(plan, index, id, a);
      expect(next.moves[index]).toMatchObject({ move: id, base: move.move, name: moveName(id), from: 'swaps' });
      expect(next.moves[index].swaps).toContain(move.move);
      expect(problems(a, next)).toEqual([]);
      expect(swapMove(next, index, move.move, a)).toEqual(plan);
    }));
  });

  test('a swap that does not fit changes nothing', () => {
    const plan = buildPlan(a);
    expect(swapMove(plan, 1, 'bench-press', a)).toBe(plan);
    expect(swapMove(plan, 0, 'front-squat', a)).toBe(plan);
    expect(swapMove(plan, 1, plan.moves[2].move, a)).toBe(plan);
    expect(swapMove(plan, 9, 'hinge', a)).toBe(plan);
    const sore = { ...a, care: care(['shoulder'], 'unsure') };
    expect(swapMove(buildPlan(sore), 1, 'reach-press', sore)).toEqual(buildPlan(sore));
  });

  test('a remembered swap outlives other answers, and steps aside while it does not fit', () => {
    const plan = buildPlan(a);
    const kept = rememberSwap(a, plan, 2, 'band-pull');
    expect(ids(buildPlan(kept))[2]).toBe('band-pull');
    expect(ids(buildPlan({ ...kept, ageBand: '60s', minutes: 30 }))).toContain('band-pull');
    const noBands = toggleKit(kept, 'bands');
    expect(ids(buildPlan(noBands))).not.toContain('band-pull');
    expect(ids(buildPlan(toggleKit(noBands, 'bands')))).toContain('band-pull');
    expect(rememberSwap(kept, buildPlan(kept), 2, plan.moves[2].move).swaps).toEqual({});
  });
});

describe('the moving body: care', () => {
  const source = readFileSync(join(__dirname, '../../src/features/onboarding/OnboardingFlow.tsx'), 'utf8');

  test('keeps the safety wording of the current onboarding, word for word', () => {
    expect(AREAS).toBe(SOURCE_AREAS);
    for (const text of [model.CARE_TITLE, model.CHECK_TITLE, model.PAUSE_TITLE]) expect(source).toContain(`<Title text="${text}" />`);
    expect(source).toContain(`<Subtitle text="${model.CARE_LEAD}" />`);
    for (const { id, title } of CHECK_CHOICES) expect(source).toContain(`<ChoiceRow title="${title}" selected={injury.worsening === '${id}'}`);

    const pause = /text=\{`(New, severe[^`]+)`\}/.exec(source)![1];
    expect(pauseNotice(['knee', 'hip'])).toBe(pause.replace("${phrase || 'sore area'}", 'hip and knee'));
    expect(pauseNotice([])).toBe(pause.replace("${phrase || 'sore area'}", 'sore area'));
    const lead = /<Subtitle text=\{`(\$\{phrase \? [^\n]+)`\} \/>/.exec(source)![1];
    expect(checkLead(['knee'])).toBe(lead.replace(/^\$\{.*?\}\.`.*?\}/, 'About your knee.'));
    expect(lead).toContain("'About what you told us.'");

    const flags = /const RED_FLAGS = \[([\s\S]*?)\] as const;/.exec(source)![1];
    expect([...flags.matchAll(/'([^']+)'/g)].map((m) => m[1])).toEqual([...URGENT_SIGNS]);
    for (const text of [model.URGENT_LEAD, model.URGENT_FOOT]) expect(source).toContain(`>${text}</Txt>`);
    expect(source).toContain(`title="${model.URGENT_TITLE}"`);
    expect(source).toContain(`label="${model.URGENT_LINK}"`);
    expect(PAUSE_KEPT).not.toMatch(/account/i);
  });

  test('any area leads to the check, and yes or not sure leads to the pause', () => {
    const none = chooseNoCare(answers());
    expect(nextCareStage('ask', none)).toBeNull();
    expect(ready('care', none).ready).toBe(true);
    const knee = toggleArea(none, 'knee');
    expect(knee.care).toEqual(care(['knee'], null));
    expect(nextCareStage('ask', knee)).toBe('check');
    expect(ready('care', knee, 'check')).toMatchObject({ ready: false, reason: expect.any(String) });
    expect(nextCareStage('check', answerWorsening(knee, 'no'))).toBeNull();
    for (const worse of ['yes', 'unsure'] as const) {
      const a = answerWorsening(knee, worse);
      expect(ready('care', a, 'check').ready).toBe(true);
      expect(nextCareStage('check', a)).toBe('pause');
      expect(nextCareStage('pause', a)).toBeNull();
      expect(ids(buildPlan(a)).some((id) => loadsArea(id, 'knee'))).toBe(false);
    }
    // Naming another area asks the question again, and an unanswered check is never read as "no".
    const more = toggleArea(answerWorsening(knee, 'no'), 'hip');
    expect(more.care.worsening).toBeNull();
    expect(isGuarded(more)).toBe(true);
  });

  test('skipping keeps nothing about the body', () => {
    const a = skipStep('care', answerWorsening(toggleArea(answers(), 'knee'), 'yes'));
    expect(a.care).toEqual({ areas: [], none: false, skipped: true, worsening: null });
    expect(ready('care', a).ready).toBe(true);
    expect(buildPlan(a).moves).toEqual(buildPlan(answers()).moves);
    expect(ready('about', skipStep('about', a)).ready).toBe(true);
  });
});

describe('the moving body: steps, week and words', () => {
  test('counts nine steps, and none on welcome and ready', () => {
    expect(STEP_IDS).toEqual(['welcome', 'look', 'goal', 'experience', 'week', 'kit', 'care', 'about', 'plan', 'try', 'ready']);
    expect(progress('welcome')).toBeNull();
    expect(progress('ready')).toBeNull();
    expect(progress('look')).toEqual({ n: 1, total: 9, label: '1 of 9' });
    expect(progress('try')).toEqual({ n: 9, total: 9, label: '9 of 9' });
  });

  test('says what is still missing, in a friendly way', () => {
    const empty = { ...INITIAL_ANSWERS, days: [] };
    for (const step of ['goal', 'experience', 'week', 'kit', 'care', 'about', 'ready'] as const) {
      expect(ready(step, empty)).toMatchObject({ ready: false, reason: expect.stringMatching(/^Pick /) });
    }
    for (const step of ['welcome', 'look', 'plan', 'try'] as const) expect(ready(step, empty)).toEqual({ ready: true });
    expect(ready('kit', chooseJustMe(choosePlace(empty, 'home'))).ready).toBe(true);
  });

  test('changing an earlier answer never loses a later one', () => {
    let a = toggleKit(choosePlace(INITIAL_ANSWERS, 'home'), 'dumbbells');
    a = { ...answerWorsening(toggleArea(a, 'knee'), 'no'), dumbbellKg: 4, ageBand: '60s', start: { when: 'next', remind: 'evening' } };
    const away = choosePlace({ ...a, goal: 'steady', experience: 'regular', minutes: 45 }, 'away');
    expect(away).toMatchObject({ kit: [], dumbbellKg: 4, ageBand: '60s', care: a.care, start: a.start });
    expect(choosePlace(away, 'home').kit).toEqual(['chair', 'dumbbells']);
    expect(choosePlace(a, 'home')).toBe(a);
  });

  test('spreads the days with as much rest between as a week allows', () => {
    const touching = (days: readonly string[]) => weekView(answers()).filter((d, i, all) => days.includes(d.day) && days.includes(all[(i + 1) % 7].day)).length;
    expect(DAY_COUNTS.map((n) => spreadDays(n).length)).toEqual([2, 3, 4, 5]);
    expect(DAY_COUNTS.map((n) => touching(spreadDays(n)))).toEqual([0, 0, 1, 3]);
    expect(weekView(answers()).map((d) => d.kind)).toEqual(['strength', 'walk', 'strength', 'walk', 'strength', 'walk', 'rest']);
    expect(toggleDay(answers(), 'tue').days).toEqual(['mon', 'tue', 'wed', 'fri']);
    expect(toggleDay(answers(), 'mon').days).toEqual(['wed', 'fri']);
    expect(nextDay(answers(), 'sat')).toBe('mon');
    expect(nextDay(answers(), 'wed')).toBe('wed');
    expect(nextDay(answers({ days: [] }), 'wed')).toBeNull();
  });

  test('steps through pairs people own, in either unit', () => {
    let a = stepDumbbell(answers({ kit: ['dumbbells'] }), 1);
    expect(pairInBoth(a.dumbbellKg!, a.unit)).toBe('3 kg (7 lb)');
    for (let i = 0; i < 20; i += 1) a = stepDumbbell(a, 1);
    expect(a.dumbbellKg).toBe(10);
    a = stepDumbbell({ ...a, dumbbellKg: 4, unit: 'lb' }, 1);
    expect(pairInBoth(a.dumbbellKg!, 'lb')).toBe('10 lb (4.5 kg)');
    for (let i = 0; i < 20; i += 1) a = stepDumbbell(a, -1);
    expect(pairInBoth(a.dumbbellKg!, 'lb')).toBe('2 lb (1 kg)');
  });

  test('the host always has something short to say back', () => {
    for (const goal of GOALS) {
      expect(goal.title.length).toBeLessThanOrEqual(24);
      expect(goal.detail.length).toBeLessThanOrEqual(80);
    }
    const variants: Partial<Answers>[] = [
      {}, ...GOALS.map(({ id }) => ({ goal: id })), ...OUTFITS.map(({ id }) => ({ outfit: id })), ...KITS.map((kit) => ({ kit })),
      ...KITS.map((kit) => ({ kit, experience: 'regular' as const })), ...PLACES.map(({ id }) => ({ place: id })), ...AGES.map(({ id }) => ({ ageBand: id })),
      ...CARES.map((c) => ({ care: c })), ...MINUTE_CHOICES.map(({ minutes }) => ({ minutes })), { days: [] }, { days: ['mon'] }, { days: ['mon', 'tue'] },
      ...DAY_COUNTS.map((n) => ({ days: spreadDays(n) })), { kit: ['dumbbells'], dumbbellKg: 9, unit: 'lb' }, { ageSkipped: true }, { look: 'easy' },
      ...(['morning', 'evening', 'none'] as const).map((remind) => ({ start: { when: 'today' as const, remind } })), { start: { when: 'next', remind: null } },
    ];
    for (const patch of variants) {
      for (const line of Object.values(mention(answers(patch)))) {
        expect(line.length).toBeLessThanOrEqual(60);
        expect(line).not.toMatch(/undefined|null|!|—/);
      }
    }
    expect(mention(INITIAL_ANSWERS)).not.toHaveProperty('goal');
  });

  test('explanations stay short, and only sourced ones speak about health in general', () => {
    for (const [id, item] of Object.entries(EXPLAIN)) {
      expect(item.id).toBe(id);
      expect(item.body.split(/[.?] /).length).toBeLessThanOrEqual(4);
      expect(`${item.title} ${item.body}`).not.toMatch(/—|!|'/);
      expect(!!item.source).toBe(item.note === GENERAL_NOTE);
      expect(/CDC/.test(item.body)).toBe(!!item.source);
    }
    const cited = readFileSync(join(__dirname, '../../../form-website/content/editorial-sites.json'), 'utf8');
    for (const item of Object.values(EXPLAIN)) if (item.source) expect(cited).toContain(`"url": "${item.source.url}"`);
  });
});
