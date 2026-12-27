import { describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Platform } from 'react-native';
import { emptyBaseline, emptyResult, extrasOffered, injuryWithPain, isAdult, mustStop, pick, nextStep, planInput, readBaseline, trainingAnswer, withEasierStart, withInjuryReviewed, withStep,
  withWarning, EFFORTS, PAINS, SENSATIONS, STOPS, WARNING_CHOICES, warningMessage, type Baseline, type StepResult } from '../../../src/features/baseline/model';
import { DRAFT_LIMITS, EFFORT_PLACES, STARTING_CHECK, firstWay, setupLines, startingCheck, stepOf, type Way } from '../../../src/features/baseline/protocol';
import { BASELINE_MAX_BYTES, baselineKey, createBaselineStore, writeText } from '../../../src/features/baseline/store';
import { GAP_MS, IDLE, interruptTimer, shownSeconds, startTimer, stopTimer, tickTimer, type HoldTimer } from '../../../src/features/baseline/timer';
import { GuideReader, LINE_LIMIT_MS, browserVoice, deviceVoice, screenReaderVoice, type GuideVoice, type Spoken } from '../../../src/features/baseline/voice';
import { AREAS, EMPTY_INJURY } from '../../../src/features/onboarding/model';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_: string, text: string) => (jest.requireActual('node:crypto') as typeof import('node:crypto')).createHash('sha256').update(text).digest('hex'),
}));

const DAY = new Date('2026-01-05T09:00:00.000Z');
const did = (change: Partial<StepResult>): Baseline => withStep(emptyBaseline(undefined, DAY), 'push-up', { ...emptyResult('counter'), ...change }, DAY);

describe('what the check asks for', () => {
  test('the check itself is four short parts, the squat views are extras, and every part has a way without the floor', () => {
    expect(STARTING_CHECK.steps.filter((step) => !step.extra).map((step) => step.id)).toEqual(['sit-stand', 'push-up', 'side-hold-left', 'side-hold-right']);
    expect(STARTING_CHECK.steps.filter((step) => step.extra).map((step) => step.id)).toEqual(['squat-front', 'squat-side']);
    for (const step of STARTING_CHECK.steps) {
      expect(step.ways.some((option) => ['seated', 'wall', 'to-chair'].includes(option.way))).toBe(true);
      for (const start of Object.values(step.startsWith)) expect(step.ways.map((option) => option.way)).toContain(start);
      // Only the side view can use the camera, so front knee angles are never on offer.
      expect(step.camera).toBe(step.id === 'squat-side');
    }
    expect(firstWay(stepOf(STARTING_CHECK, 'side-hold-left'), ['shoulder'])).toBe('wall');
  });

  test('every number comes from the limits, and no limit means the person alone decides', () => {
    const own = startingCheck({ ...DRAFT_LIMITS, version: 9, holdStopsAt: null, repsStopAt: 4 });
    expect(own.version).toBe(9);
    const hold = stepOf(own, 'side-hold-left'), push = stepOf(own, 'push-up');
    expect(setupLines(hold, 'wall').map((line) => line.id)).toEqual(['side-hold-left.setup.wall', 'hold.cue']);
    expect(setupLines(push, 'wall').at(-1)).toEqual({ id: 'reps.limit.4', text: 'Do up to 4, then rest.' });
    expect(JSON.stringify(own)).not.toMatch(/\b(30|8)\b/);
  });

  test('what is said and shown always matches the way the person chose', () => {
    const wrong: Partial<Record<Way, RegExp>> = {
      wall: /\blie\b|counter|bench|chair|\bfloor\b|table|on your (left|right) side with|lift your hips/i, seated: /\blie\b|\bstand\b|counter|\bfloor\b|feet back|walk your/i,
      counter: /\blie\b|\bwall\b|bench|chair|\bfloor\b/i, bench: /\blie\b|\bwall\b|counter|chair|\bfloor\b/i, floor: /\bwall\b|counter|bench|chair/i,
      'to-chair': /\blie\b|counter|\bwall\b|\bfloor\b|hands/i, 'with-hands': /\blie\b|counter|\bwall\b|\bfloor\b/i, knees: /\bwall\b|chair|stack your feet/i, feet: /\bwall\b|chair|knees/i, free: /\bwall\b|chair|counter|hold on/i };
    for (const step of STARTING_CHECK.steps) {
      const spoken = new Set<string>();
      for (const { way, setup } of step.ways) {
        const lines = setupLines(step, way);
        expect(lines[0]).toEqual({ id: `${step.id}.setup.${way}`, text: setup }); expect(spoken.has(setup)).toBe(false); spoken.add(setup);
        for (const { text } of lines) expect(text).not.toMatch(wrong[way]!);
      }
      const other = step.id.endsWith('left') ? /\bright\b/ : /\bleft\b/;
      if (step.kind === 'hold') expect(step.ways.map((option) => option.setup).join(' ')).not.toMatch(other);
    }
  });

  test('the standing squat views are not offered after staying seated, skipping, stopping, pain or feeling unsteady', () => {
    const finish = (stood: StepResult | 'skipped' | null) => STARTING_CHECK.steps.filter((step) => !step.extra && step.id !== 'sit-stand')
      .reduce((all, step) => withStep(all, step.id, 'skipped'), stood ? withStep(emptyBaseline(), 'sit-stand', stood) : emptyBaseline());
    const stood = { ...emptyResult('to-chair'), amount: 5, source: 'counted' as const, pain: 'none' as const, stop: 'chose' as const };
    expect(extrasOffered(finish(stood), STARTING_CHECK)).toBe(true); expect(extrasOffered(finish({ ...stood, stop: 'limit' }), STARTING_CHECK)).toBe(true);
    // An unanswered question is not a yes.
    for (const no of ['skipped', null, { ...stood, pain: null }, { ...stood, stop: null }, { ...stood, way: 'seated' }, { ...stood, amount: null, source: null }, { ...stood, effort: 'too_hard' },
      ...(['unsteady', 'pain', 'tired', 'interrupted'] as const).map((stop) => ({ ...stood, stop })), ...(['familiar', 'new', 'unsure'] as const).map((pain) => ({ ...stood, pain }))] as const)
      expect(extrasOffered(finish(no as StepResult), STARTING_CHECK)).toBe(false);
    // The second view needs the first one to have gone well too, and correcting that answer offers it again.
    const first = (change: Partial<StepResult>) => withStep(finish(stood), 'squat-front', { ...stood, way: 'counter', ...change });
    expect(extrasOffered(first({}), STARTING_CHECK)).toBe(true);
    for (const no of [{ stop: 'unsteady' }, { pain: null }, { pain: 'familiar' }, { stop: null }] as const) expect(extrasOffered(first(no), STARTING_CHECK)).toBe(false);
    expect(extrasOffered(withStep(finish(stood), 'side-hold-left', { ...emptyResult('wall'), amount: 9, stop: 'unsteady' }), STARTING_CHECK)).toBe(false);
    expect(extrasOffered(withStep(emptyBaseline(), 'sit-stand', stood), STARTING_CHECK)).toBe(false);
    expect(extrasOffered(withWarning(finish(stood), 'worsening'), STARTING_CHECK)).toBe(false);
  });

  test('skipping every part ends the check, and extras are never next', () => {
    let baseline = emptyBaseline();
    for (const step of STARTING_CHECK.steps.filter((item) => !item.extra)) { expect(nextStep(baseline, STARTING_CHECK)?.id).toBe(step.id); baseline = withStep(baseline, step.id, 'skipped'); }
    expect(nextStep(baseline, STARTING_CHECK)).toBeNull();
  });
});

describe('what may change the first plan', () => {
  test('sensation, times, counts and the way it was done never change the plan or any other answer', () => {
    const plain = did({ amount: 5, source: 'counted', effort: 'manageable', pain: 'none' });
    const before = planInput(plain, 'regular', EMPTY_INJURY);
    for (const { key } of SENSATIONS) for (const amount of [null, 1, 100]) for (const way of ['wall', 'floor', 'seated'] as const) {
      const felt = did({ amount, way, source: 'counted', effort: 'manageable', pain: 'none', sensation: [key] });
      expect(planInput(felt, 'regular', EMPTY_INJURY)).toEqual(before);
      expect(felt.steps['push-up']).toMatchObject({ amount, effort: 'manageable', pain: 'none', stop: null });
    }
    expect(before).toEqual({ easierStart: false, because: null, askInjury: false, painToAdd: [] });
  });

  test('an unanswered question stays unanswered', () => {
    expect(did({}).steps['push-up']).toEqual({ way: 'counter', amount: null, source: null, interrupted: false, sensation: null, effortAt: null, effort: null, pain: null, painAreas: [], stop: null });
    expect(planInput(did({}), 'regular', EMPTY_INJURY).askInjury).toBe(false);
  });

  test('the plan can only get easier, only for a regular trainer, only if they ask, and it goes back', () => {
    const hard = did({ effort: 'hard' });
    for (const background of ['new', 'returning', undefined] as const) expect(planInput(hard, background, EMPTY_INJURY).easierStart).toBe(false);
    const input = planInput(hard, 'regular', EMPTY_INJURY);
    expect(input.easierStart).toBe(true);
    expect(trainingAnswer(hard, 'regular', input)).toBeNull();
    const on = withEasierStart(hard, true);
    expect(trainingAnswer(on, 'regular', input)).toBe('returning');
    // Saved as "returning" now. It is still offered, and turning it off restores the first answer.
    expect(planInput(on, 'returning', EMPTY_INJURY).easierStart).toBe(true);
    expect(trainingAnswer(on, 'returning', planInput(on, 'returning', EMPTY_INJURY))).toBeNull();
    const off = withEasierStart(on, false);
    expect(trainingAnswer(off, 'returning', planInput(off, 'returning', EMPTY_INJURY))).toBe('regular');
    // Someone who then says they are new keeps that answer.
    expect(trainingAnswer(off, 'new', planInput(off, 'new', EMPTY_INJURY))).toBeNull();
  });

  test('pain and warning signs go through the injury question until it has an answer', () => {
    const sore = did({ pain: 'familiar', painAreas: ['shoulder'] });
    const injury = { ...EMPTY_INJURY, areas: ['knee' as const], worsening: 'no' as const };
    const input = planInput(sore, 'regular', injury);
    expect(input).toMatchObject({ askInjury: true, painToAdd: ['shoulder'] });
    expect(injuryWithPain(injury, input)).toEqual({ areas: ['knee', 'shoulder'], worsening: null, note: '', skipped: false });
    const asked = withInjuryReviewed(sore);
    expect(planInput(asked, 'regular', EMPTY_INJURY).askInjury).toBe(true);
    expect(planInput(asked, 'regular', injury).askInjury).toBe(false);
    // New pain or a new sign asks again. Changing how it felt does not.
    expect(planInput(withStep(asked, 'sit-stand', { ...emptyResult('to-chair'), pain: 'unsure' }), 'regular', injury).askInjury).toBe(true);
    expect(planInput(withWarning(asked, 'worsening'), 'regular', injury).askInjury).toBe(true);
    expect(planInput(withStep(asked, 'push-up', { ...emptyResult('counter'), pain: 'familiar', painAreas: ['shoulder'], sensation: ['shaky'] }), 'regular', injury).askInjury).toBe(false);
    expect(injuryWithPain(EMPTY_INJURY, planInput(withWarning(emptyBaseline(), 'chest_pain_or_pressure'), 'regular', EMPTY_INJURY)).areas).toEqual(['other']);
  });

  test('new pain ends the check but can be corrected; a warning sign cannot', () => {
    for (const stop of [{ pain: 'new' }, { pain: 'unsure' }, { stop: 'pain' }, { stop: 'pain', pain: 'none' }] as const) expect(mustStop(did(stop))).toBe(true);
    for (const fine of [{}, { pain: 'none' }, { pain: 'familiar' }, { pain: 'familiar', stop: 'pain' }, { stop: 'unsteady' }] as const) expect(mustStop(did(fine))).toBe(false);
    expect(mustStop(withStep(did({ pain: 'new' }), 'push-up', { ...emptyResult('counter'), pain: 'familiar' }))).toBe(false);
    const warned = withWarning(did({}), 'chest_pain_or_pressure');
    expect(mustStop(withStep(warned, 'push-up', 'skipped'))).toBe(true);
    expect(warningMessage(warned.warnings)).toMatch(/emergency services now/);
    for (const { key } of WARNING_CHOICES) expect(warningMessage([key])).toMatch(/stop/i);
  });
});

describe('hold timer', () => {
  const run = (from: HoldTimer, start: number, end: number, stopsAt: number | null = 30) => {
    let timer = from;
    for (let at = start; at <= end; at += 200) timer = tickTimer(timer, at, stopsAt);
    return timer;
  };
  test('counts down, holds, and stops by itself at the limit', () => {
    const ready = startTimer(1_000, 5);
    expect(shownSeconds(ready, 1_000, 30)).toBe(5);
    const holding = run(ready, 1_000, 6_000);
    expect(holding).toMatchObject({ phase: 'holding', startedAt: 6_000 });
    expect(run(holding, 6_000, 60_000)).toEqual({ phase: 'done', seconds: 30, ended: 'limit' });
    expect(run(holding, 6_000, 60_000, null)).toMatchObject({ phase: 'holding' });
  });
  test('the person’s stop keeps whole seconds, and a stop before the hold keeps nothing', () => {
    const holding = run(startTimer(0, 5), 0, 17_800);
    expect(stopTimer(holding, 17_900, 30)).toEqual({ phase: 'done', seconds: 12, ended: 'stopped' });
    expect(stopTimer(startTimer(0, 5), 2_000, 30)).toEqual(IDLE);
  });
  test('leaving the app drops a countdown and marks a hold, without counting time nobody watched', () => {
    expect(interruptTimer(run(startTimer(0, 5), 0, 2_000), 2_100)).toEqual({ phase: 'idle', note: 'interrupted' });
    const holding = run(startTimer(0, 5), 0, 15_000);
    expect(interruptTimer(holding, 15_100)).toEqual({ phase: 'done', seconds: 10, ended: 'interrupted' });
    // The phone slept without telling the app: the next tick comes a minute later.
    expect(tickTimer(holding, 75_000, 30)).toEqual({ phase: 'done', seconds: 10, ended: 'interrupted' });
    expect(stopTimer(holding, 15_000 + GAP_MS + 1, 30)).toEqual({ phase: 'done', seconds: 10, ended: 'interrupted' });
  });
});

describe('voice', () => {
  const lines = [{ id: 'one', text: 'One.' }, { id: 'two', text: 'Two.' }];
  function fake() {
    const said: string[] = []; const ends: ((outcome: Spoken) => void)[] = []; let stops = 0;
    const voice: GuideVoice = { id: 'fake', speak: (line) => { said.push(line.id); return new Promise((resolve) => { ends.push(resolve); }); }, stop: () => { stops++; } };
    return { voice, said, end: async (outcome: Spoken = 'spoken') => { ends.at(-1)!(outcome); for (let i = 0; i < 8; i++) await Promise.resolve(); }, stops: () => stops };
  }
  test('reads in order, repeats from the top, and picks up the unfinished line after a pause', async () => {
    const f = fake(), reader = new GuideReader(f.voice);
    reader.say(lines); await f.end(); expect(f.said).toEqual(['one', 'two']);
    reader.pause(); expect(reader.state).toMatchObject({ status: 'paused', at: 1 });
    await f.end(); expect(reader.state.status).toBe('paused');
    reader.resume(); expect(f.said).toEqual(['one', 'two', 'two']); await f.end(); expect(reader.state.status).toBe('idle');
    reader.repeat(); expect(f.said.at(-1)).toBe('one'); reader.stop();
  });
  test('stop is final, even when the interrupted line reports back late', async () => {
    const f = fake(), reader = new GuideReader(f.voice);
    reader.say(lines); reader.stop(); await f.end(); reader.resume(); reader.repeat(); await f.end();
    expect(f.said).toEqual(['one']); expect(reader.state.status).toBe('idle'); expect(f.stops()).toBeGreaterThan(0);
  });
  test('a voice that fails, throws or never answers is reported instead of waited for', async () => {
    const f = fake(), reader = new GuideReader(f.voice);
    reader.say(lines); await f.end('failed'); expect(reader.state).toMatchObject({ status: 'idle', failed: true }); expect(f.said).toEqual(['one']);
    const broken = new GuideReader({ id: 'broken', speak: async () => { throw new Error('synthetic'); }, stop: () => { throw new Error('synthetic'); } });
    broken.say(lines); for (let i = 0; i < 8; i++) await Promise.resolve(); expect(broken.state.failed).toBe(true);
    jest.useFakeTimers();
    try { const silent = new GuideReader(fake().voice); silent.say(lines); await jest.advanceTimersByTimeAsync(LINE_LIMIT_MS); expect(silent.state).toMatchObject({ status: 'idle', failed: true }); }
    finally { jest.useRealTimers(); }
  });
  function screenReader() {
    const said: string[] = []; const listeners = new Set<(event: { announcement: string; success: boolean }) => void>();
    const spies = [
      jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation((text) => { said.push(text); }),
      jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((_: string, hear: (event: { announcement: string; success: boolean }) => void) => {
        listeners.add(hear); return { remove: () => { listeners.delete(hear); } };
      }) as never),
    ];
    return { said, listeners, restore: () => spies.forEach((spy) => spy.mockRestore()),
      finished: async (announcement: string, success = true) => { [...listeners].forEach((hear) => hear({ announcement, success })); for (let i = 0; i < 8; i++) await Promise.resolve(); } };
  }
  test('a screen reader gets one line at a time, so nothing is waiting after Stop or Pause', async () => {
    const phone = screenReader(), reader = new GuideReader(screenReaderVoice());
    try {
      reader.say(lines); expect(phone.said).toEqual(['One.']); expect(reader.state.status).toBe('speaking');
      await phone.finished('Something else.'); expect(phone.said).toEqual(['One.']);
      // Moving around the screen cuts a line short; the guide goes on.
      await phone.finished('One.', false); expect(phone.said).toEqual(['One.', 'Two.']);
      reader.repeat(); reader.pause(); await phone.finished('One.'); expect(phone.said).toEqual(['One.', 'Two.', 'One.']);
      reader.resume(); reader.stop(); await phone.finished('One.');
      expect(phone.said).toEqual(['One.', 'Two.', 'One.', 'One.']); expect(phone.listeners.size).toBe(0); expect(reader.state).toMatchObject({ status: 'idle', failed: false });
    } finally { phone.restore(); }
  });
  test('a screen reader that never says it finished does not hold up the next line', async () => {
    const phone = screenReader(); jest.useFakeTimers();
    try {
      const reader = new GuideReader(screenReaderVoice()); reader.say(lines); await jest.advanceTimersByTimeAsync(LINE_LIMIT_MS);
      expect(phone.said).toEqual(['One.', 'Two.']); expect(reader.state).toMatchObject({ status: 'idle', failed: false }); expect(phone.listeners.size).toBe(0);
    } finally { jest.useRealTimers(); phone.restore(); }
  });
  test('a phone speaks only through its screen reader, and a browser with its own voice', async () => {
    const on = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    const browser = { speechSynthesis: { getVoices: () => [{ localService: true, lang: 'en-US' }], speak: jest.fn(), cancel: jest.fn() }, SpeechSynthesisUtterance: class {} };
    try {
      expect((await deviceVoice())?.id).toBe('screen-reader');
      on.mockResolvedValue(false); expect(await deviceVoice()).toBeNull();
      // The web build of React Native always answers that a screen reader is on.
      on.mockResolvedValue(true); const os = jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS);
      try { expect(await deviceVoice()).toBeNull(); Object.assign(globalThis, browser); expect((await deviceVoice())?.id).toBe('browser'); }
      finally { os.restore(); }
    } finally { on.mockRestore(); for (const name of Object.keys(browser)) delete (globalThis as Record<string, unknown>)[name]; }
  });
  test('a browser voice that would send the words away is not used', () => {
    const synth = (localService: boolean) => ({ getVoices: () => [{ localService, lang: 'en-US' }] as SpeechSynthesisVoice[], speak: jest.fn(), cancel: jest.fn() });
    const Utterance = class {} as unknown as typeof SpeechSynthesisUtterance;
    expect(browserVoice(synth(false), Utterance)).toBeNull();
    expect(browserVoice(synth(true), Utterance)?.id).toBe('browser');
  });
});

describe('notes on this phone', () => {
  const memory = () => { const items = new Map<string, string>(); return { items, port: { getItem: async (key: string) => items.get(key) ?? null,
    setItem: async (key: string, value: string) => { items.set(key, value); }, deleteItem: async (key: string) => { items.delete(key); } } }; };
  test('deletion keeps only a local day and status until confirmation, scoped to the account', async () => {
    const { items, port } = memory(), store = createBaselineStore(port);
    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 5, 23, 59));
    try {
      // Older versions saved the notes without a separate marker.
      await store.save('account-a', withWarning(did({ pain: 'new', painAreas: ['knee'] }), 'worsening'));
      await store.deleteNotes('account-a', { pending: true, ended: true });
      expect([...items.values()]).toEqual(['pending:2026-01-05']);
      expect([...items.keys()].join()).not.toContain('account-a');
      expect(await createBaselineStore(port).load('account-a')).toEqual({ notes: null, pending: true, ended: true });
      expect(await store.load('account-b')).toBeNull();
      await store.begin('account-b');
      await store.confirmInjury('account-a');
      expect(await store.load('account-a')).toEqual({ notes: null, pending: false, ended: true });
      jest.setSystemTime(new Date(2026, 0, 6, 0, 1));
      expect(await store.load('account-a')).toBeNull();
      expect(await store.load('account-b')).toEqual({ notes: null, pending: true, ended: false });
      await store.clear('account-a');
      expect(items.size).toBe(1);
      await store.save('account-b', withWarning(emptyBaseline(), 'worsening'));
      await Promise.all([store.clear('account-b'), store.confirmInjury('account-b')]);
      expect(items.size).toBe(0);
    } finally { jest.useRealTimers(); }
  });
  test('a missing marker write cannot erase the only copy of a stop or confirm a follow-up', async () => {
    const { items, port } = memory(), store = createBaselineStore(port);
    const dropped = createBaselineStore({ ...port, setItem: async () => {} });
    const stop = withWarning(emptyBaseline(), 'worsening');
    await store.save('account-a', stop);
    await expect(dropped.deleteNotes('account-a', { pending: true, ended: true })).rejects.toThrow();
    expect((await store.load('account-a'))?.notes).toEqual(stop);
    await store.deleteNotes('account-a', { pending: true, ended: true });
    await expect(dropped.confirmInjury('account-a')).rejects.toThrow();
    expect((await store.load('account-a'))?.pending).toBe(true);
    items.set([...items.keys()][0]!, 'corrupt');
    expect(await store.load('account-a')).toEqual({ pending: true, ended: true, notes: null });
  });
  test('each account has its own, and clearing one leaves the other', async () => {
    const { items, port } = memory(), store = createBaselineStore(port), mine = did({ amount: 5, source: 'typed', sensation: ['shaky', 'muscles'], pain: 'familiar', painAreas: ['knee'] });
    await store.save('account-a', mine); await store.save('account-b', emptyBaseline(undefined, DAY));
    expect(await store.load('account-b')).toEqual({ notes: emptyBaseline(undefined, DAY), pending: false, ended: false });
    expect(await store.load('account-c')).toBeNull();
    expect((await store.load('account-a'))?.notes?.steps['push-up']).toEqual({ ...emptyResult('counter'), amount: 5, source: 'typed', sensation: ['muscles', 'shaky'], pain: 'familiar', painAreas: ['knee'] });
    expect([...items.keys()].join() + [...items.values()].join()).not.toContain('account-a');
    await store.clear('account-a'); expect(await store.load('account-a')).toBeNull(); expect(items.size).toBe(1);
  });
  test('where the effort was felt is kept apart from pain, and notes from before the question still open', async () => {
    const { items, port } = memory(), store = createBaselineStore(port), key = await baselineKey('account-a');
    await store.save('account-a', did({ effortAt: ['arms', 'chest'], pain: 'familiar', painAreas: ['shoulder'] }));
    expect((await store.load('account-a'))?.notes?.steps['push-up']).toMatchObject({ effortAt: ['chest', 'arms'], pain: 'familiar', painAreas: ['shoulder'] });
    const older = JSON.parse(items.get(key)!) as { steps: Record<string, Record<string, unknown>> }; delete older.steps['push-up']!.effortAt; items.set(key, JSON.stringify(older));
    expect((await store.load('account-a'))?.notes?.steps['push-up']).toMatchObject({ effortAt: null, pain: 'familiar', painAreas: ['shoulder'] });
    // A place that is not asked about for this part, and an answer that contradicts itself, are not kept.
    await store.save('account-a', did({ effortAt: ['calves', 'chest'], sensation: ['muscles', 'nothing'] }));
    expect((await store.load('account-a'))?.notes?.steps['push-up']).toMatchObject({ effortAt: ['chest'], sensation: null });
    for (const effortAt of [null, ['chest'], ['nothing']] as StepResult['effortAt'][]) expect(planInput(did({ effortAt }), 'regular', EMPTY_INJURY)).toEqual(planInput(did({}), 'regular', EMPTY_INJURY));
  });
  test('not much and not sure stand alone', () => {
    expect(pick(['chest', 'arms'], 'nothing')).toEqual(['nothing']); expect(pick(['nothing'], 'chest')).toEqual(['chest']);
    expect(pick(['unsure'], 'nothing')).toEqual(['nothing']); expect(pick(['chest'], 'arms')).toEqual(['chest', 'arms']); expect(pick(['chest'], 'chest')).toBeNull();
  });
  test('only a stated age from 18 to 120 counts as an adult', () => {
    expect([18, 45, 120].every(isAdult)).toBe(true); expect([null, undefined, 13, 17, 121, 18.5, Number.NaN].some(isAdult)).toBe(false);
  });
  test('the fullest possible check fits in one item', () => {
    const longest = (options: readonly { key: string }[]) => [...options].sort((a, b) => b.key.length - a.key.length)[0]!.key as never;
    let full = withEasierStart(emptyBaseline(undefined, DAY), true);
    for (const { key } of WARNING_CHOICES) full = withWarning(full, key, DAY);
    for (const step of STARTING_CHECK.steps) full = withStep(full, step.id, { way: [...step.ways].sort((a, b) => b.way.length - a.way.length)[0]!.way, amount: step.most, source: 'counted', interrupted: true,
      sensation: SENSATIONS.map((option) => option.key), effortAt: EFFORT_PLACES.map((place) => place.key), effort: longest(EFFORTS), pain: longest(PAINS), painAreas: AREAS.map((area) => area.key), stop: longest(STOPS) }, DAY);
    expect(new TextEncoder().encode(writeText(full)).length).toBeLessThanOrEqual(BASELINE_MAX_BYTES);
  });
  test('valid notes keep the same bytes and older notes without warnings still open', async () => {
    const { items, port } = memory(), store = createBaselineStore(port), key = await baselineKey('account-a');
    const valid = withWarning(did({ amount: 4, source: 'counted', pain: 'new', painAreas: ['knee'] }), 'worsening', DAY);
    await store.save('account-a', valid);
    const text = items.get(key);
    expect(writeText((await store.load('account-a'))!.notes!)).toBe(text);
    expect(items.get(key)).toBe(text);
    expect(readBaseline({ version: 1, updatedAt: DAY.toISOString() })).toEqual(emptyBaseline(undefined, DAY));
  });
  test('missing or invalid variations cannot discard a stop or invent one', () => {
    const recover = (fields: object) => readBaseline({ ...emptyBaseline(), steps: { 'push-up': { amount: 4, source: 'timer', ...fields } } })!;
    for (const fields of [{ stop: 'pain' }, { way: 'unknown', pain: 'unsure' }, { way: null, pain: 'new' }]) {
      const saved = recover(fields);
      expect(mustStop(saved)).toBe(true);
      expect(planInput(saved, 'regular', EMPTY_INJURY).askInjury).toBe(true);
      expect(saved.steps['push-up']).toMatchObject({ amount: null, source: null, way: null });
    }
    const familiar = recover({ pain: 'familiar', painAreas: ['knee'] });
    expect(planInput(familiar, 'regular', EMPTY_INJURY)).toMatchObject({ askInjury: true, painToAdd: ['knee'] });
    expect(recover({ pain: 'unknown', painAreas: ['knee'] }).steps).toEqual({});
  });
  test('unreadable warnings do not clear the check or overwrite the saved item', async () => {
    const { items, port } = memory(), store = createBaselineStore(port), key = await baselineKey('account-a');
    for (const warnings of [null, {}, 'unknown', ['unknown'], [false]]) {
      const text = JSON.stringify({ ...emptyBaseline(), warnings });
      items.set(key, text);
      await expect(store.load('account-a')).rejects.toThrow('baseline_unreadable');
      expect(items.get(key)).toBe(text);
    }
    for (const warnings of ['worsening', ['unknown', 'worsening']]) {
      items.set(key, JSON.stringify({ ...emptyBaseline(), warnings }));
      const saved = (await store.load('account-a'))!.notes!;
      expect(saved.warnings).toEqual(['worsening']);
      expect(mustStop(saved)).toBe(true);
      expect(planInput(saved, 'regular', EMPTY_INJURY).askInjury).toBe(true);
    }
  });
  test('an unreadable item is distinct from no notes, and damaged fields never invent an answer', async () => {
    const { items, port } = memory(), store = createBaselineStore(port), key = await baselineKey('account-a');
    expect(await store.load('account-a')).toBeNull();
    for (const text of ['', '{', 'null', '[]', '{"version":2}', '{"version":1,"updatedAt":"soon"}']) {
      items.set(key, text);
      await expect(store.load('account-a')).rejects.toThrow();
      expect(items.get(key)).toBe(text);
    }
    items.set(key, JSON.stringify({ version: 1, updatedAt: DAY.toISOString(), warnings: ['none', 'made_up', 'worsening'], easier: true, steps: {
      'side-hold-left': { way: 'wall', amount: 0, source: 'timer' }, 'push-up': { way: 'wall', amount: -4, source: 'timer', effort: 'heroic', pain: 'maybe', painAreas: [99, 'knee'], sensation: 'x', stop: 7 }, 'sit-stand': { way: 'floor' }, other: 'skipped' } }));
    expect((await store.load('account-a'))?.notes).toEqual({ ...emptyBaseline(undefined, DAY), warnings: ['worsening'], steps: { 'push-up': emptyResult('wall'), 'side-hold-left': emptyResult('wall') } });
    expect(readBaseline(undefined)).toBeNull();
  });
  test('clearing fails out loud while the notes are still there', async () => {
    const { port } = memory(), store = createBaselineStore({ ...port, deleteItem: async () => undefined });
    await store.save('account-a', emptyBaseline()); await expect(store.clear('account-a')).rejects.toThrow('baseline_not_cleared');
  });
});
