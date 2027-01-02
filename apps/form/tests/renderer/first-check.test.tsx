// The first check's own rules: nothing unknown counts as a zero, both sides get the same work, and the plan can always go back.
import { movementById, movements } from '../../src/movements/data/movements';
import { clips } from '../../src/movements/figure/clips';
import { checks, figureOf, leftOut, SIDES, type CheckId } from '../../src/assess/checks';
import { moments, sampleSaid } from '../../src/assess/moments';
import { cameraOffers, changesFor, further, lessonsFor, resultOf, sawFor, sayAnswer, type Said } from '../../src/assess/results';
import { applied, keptOf, notOnOneLeg, putBack, warned } from '../../src/assess/useCheck';
import { sample } from '../../src/whole/core/sample';

const at = (name: keyof typeof moments) => moments[name](sample());
const ids = checks.map((c) => c.id);

describe('the first check', () => {
  it('has a moving person for every check and side, outside the library list', () => {
    for (const id of ids) for (const side of SIDES) for (const f of [at('start'), at('limits')]) { const figure = figureOf(f, id, side); expect(movementById[figure]).toBeTruthy(); expect(clips[figure]).toBeTruthy(); }
    expect(movements.some((m) => m.id.startsWith('check-'))).toBe(false);
  });
  it('can pose every new figure through its whole loop', () => {
    for (const [id, clip] of Object.entries(clips)) if (id.startsWith('check-')) for (let i = 0; i < 24; i += 1) { const pose = clip.pose(i / 24); for (const p of [pose.pelvis, pose.left.grip, pose.right.ankle]) expect(p.every(Number.isFinite)).toBe(true); }
  });
  it.each(['cant', 'skipped', 'hurt', 'unseen'] as const)('never turns "%s" into a number', (state: Said['state']) => {
    for (const id of ids) { const r = resultOf(id, { state }); expect(r.state).toBe(state); expect(r.words).not.toMatch(/\b0\b|zero/i); expect(r.further).toBeNull(); }
  });
  it('starts easy where nothing is known, and opens only the first lesson', () => {
    const f = at('none'), list = changesFor(f, keptOf(f).said);
    expect(list.map((c) => c.to.id)).toEqual(['sit-to-stand', 'wall-push-up', 'supported-row', 'step-up', 'floor-press', 'knee-plank']);
    expect(lessonsFor(keptOf(f).said).map((x) => x.id)).toEqual(['lineup']);
  });
  it('gives both sides the same work, half of the shorter side', () => {
    const hold = changesFor(at('done'), sampleSaid).find((c) => c.check === 'side')!; expect(hold.to.sets).toEqual([{ secs: 8, load: null }, { secs: 8, load: null }, { secs: 8, load: null }]);
  });
  it('opens at most two lessons, and none for a check that hurt', () => {
    expect(lessonsFor(sampleSaid).map((x) => x.id)).toEqual(['ankles', 'sides']);
    const hurt: Partial<Record<CheckId, Said>> = { ankles: { state: 'hurt', left: 'close', right: 'close' } }; expect(lessonsFor(hurt).map((x) => x.id)).toEqual(['lineup']);
  });
  it('begins a lesson with what the person answered, or with nothing', () => {
    expect(sawFor('sides', sampleSaid)).toBe('You saw that you stood longer on your left leg than your right.'); expect(sawFor('lineup', sampleSaid)).toBeNull();
    const chair = (hands: boolean): Partial<Record<CheckId, Said>> => ({ chair: { state: 'done', count: 5, hands, effort: 'hard' } }); expect(sawFor('squat', chair(true))).toMatch(/with your hands helping/); expect(sawFor('squat', chair(false))).toMatch(/without your hands/); expect(sawFor('ankles', { ankles: { state: 'hurt' } })).toBeNull();
  });
  it('never opens the lesson on one leg for someone who was not asked to stand on one', () => { const { balance: _, ...rest } = sampleSaid; expect(lessonsFor(rest).map((x) => x.id)).not.toContain('sides'); });
  it('calls seconds different only when they are three apart', () => {
    const near: Said = { state: 'done', left: 10, right: 8 }, apart: Said = { state: 'done', left: 10, right: 7 }; expect(further('balance', near)).toBe('same'); expect(further('balance', apart)).toBe('left');
  });
  it('puts the old plan back exactly', () => {
    const f = at('done'), changed = applied(f); expect(changed.workouts).not.toEqual(f.workouts); expect(putBack(changed).workouts).toEqual(f.workouts); expect(applied(changed).workouts).toEqual(changed.workouts);
  });
  it('leaves out what someone said is hard, and what hurts today', () => {
    expect(leftOut(at('limits'), 'balance')).toBeTruthy(); expect(figureOf(at('limits'), 'side', 'left')).toBe('check-lean-left'); expect(leftOut(at('start'), 'chair', ['knee'])).toBeTruthy(); expect(leftOut(at('start'), 'shoulders', ['knee'])).toBeNull();
  });
  it('asks someone to stand on one leg only when they are under 65 and said they are steady', () => {
    const k = { ready: true, fell: 'no' as const, age: 52 }; expect(notOnOneLeg(k)).toBeNull();
    for (const x of [{ ...k, age: 65 }, { ...k, age: null }, { ...k, fell: 'yes' as const }, { ...k, fell: 'unsure' as const }, { ...k, fell: null }]) expect(notOnOneLeg(x)).toBeTruthy();
  });
  it('lets the camera count getting up from a chair and nothing else', () => {
    expect(ids.filter((id) => 'count' in cameraOffers[id])).toEqual(['chair']);
  });
  it('takes inches from a tape measure as well as a picked answer', () => {
    const taped: Said = { state: 'done', left: 5, right: 3 }; expect(further('ankles', taped)).toBe('left'); expect(sayAnswer('ankles', 1)).toBe('1 inch from the wall'); expect(further('ankles', { state: 'done', left: 5, right: 'fist' })).toBe('same');
    expect(changesFor(at('measured'), keptOf(at('measured')).said)).toEqual(changesFor(at('done'), sampleSaid)); expect(lessonsFor({ ...sampleSaid, ankles: taped })).toEqual(lessonsFor(sampleSaid));
  });
  it('times nothing on a chair, and says what was left instead of how hard it was', () => {
    expect(checks.find((c) => c.id === 'chair')!.steps.join(' ')).not.toMatch(/second|minute/); expect(resultOf('chair', sampleSaid.chair).words).toBe('You stood up 11 times without your hands, with about three left.');
  });
  it('holds every workout after a warning sign', () => {
    const f = warned(at('ready')); expect(f.profile.onHold).toBe(true); expect(keptOf(f).unwell).toBe(true);
  });
  it('never names a cause, a grade or a risk', () => {
    const words = (Object.keys(moments) as (keyof typeof moments)[]).flatMap((name) => { const f = at(name), said = keptOf(f).said; return [...ids.map((id) => resultOf(id, said[id]).words), ...changesFor(f, said).map((c) => c.why), ...lessonsFor(said).flatMap((x) => [x.title, x.because])]; });
    for (const w of [...words, ...checks.flatMap((c) => [c.why, c.changes, c.stop])]) expect(w).not.toMatch(/weak|tight|imbalance|risk|injur|score|normal|percent|poor|bad\b|—/i);
  });
});
