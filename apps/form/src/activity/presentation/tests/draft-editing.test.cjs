const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '../../..');
const modules = new Map();
function load(name) {
  const file = path.resolve(root, name);
  assert.ok(file.startsWith(root + path.sep));
  if (modules.has(file)) return modules.get(file).exports;
  const module = { exports: {} }; modules.set(file, module);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name.startsWith('.'));
    return load(path.relative(root, path.resolve(path.dirname(file), name + '.ts')));
  }, module, module.exports);
  return module.exports;
}
const e = load('activity/presentation/draftEditing.ts');
const model = load('activity/drafts/model.ts');
const validation = load('activity/drafts/validation.ts');
const exercise = { ref: { source: 'global', id: 'press' }, name: 'Press', description: '', movement: null,
  measurementType: 'repetitions', kind: 'resistance', loadApplicability: 'applicable', loadLabel: 'Weight',
  guidance: 'globalReference', cueStatus: 'globalReference', safetyAssessment: 'notEstablished' };
const context = model.freezeCaptureContext({ accountGeneration: 'session-one', draftId: 'secure-draft-0000000001',
  capturedAt: '2026-11-01T05:30:00Z', timeZone: 'America/New_York', selectedDate: '2026-10-31' });
const draft = () => model.manualActivityDraft(context, exercise);
const write = result => validation.draftToActivityWrite(model.confirmStructuredReview(result));

test('all load dispositions remain distinct through actual validation, including known zero, original unit and basis', () => {
  const base = draft(), id = base.candidate.items[0].id;
  assert.ok(e.reviewProblems(base).some(problem => problem.code === 'load_review_required'));
  for (const load of [{ state: 'unknown', confirmed: true },
    { state: 'notApplicable', reason: 'bodyweight' }, { state: 'notApplicable', reason: 'unloaded' },
    { state: 'notApplicable', reason: 'timedActivity' },
    { state: 'knownValue', value: 0, unit: 'kg', basis: 'total' },
    { state: 'knownValue', value: 0, unit: 'lb', basis: 'assistance' }]) {
    const changed = e.changeLoad(base, id, load);
    assert.deepEqual(write(changed).items[0].load, load);
    assert.equal(changed.candidate.performedConfirmed, false);
  }
  assert.equal(base.candidate.items[0].load.state, 'missing');
});
test('optional blank fields are absent; count never manufactures observations, repetitions or zero values', () => {
  let result = draft(), id = result.candidate.items[0].id;
  result = e.changeItem(result, id, item => e.optionalNumber(item, 'reportedSetCount', '3'), 'reportedSetCount');
  assert.equal(result.candidate.items[0].reportedSetCount, 3);
  assert.equal(result.candidate.items[0].sets, undefined);
  result = e.changeItem(result, id, item => e.optionalNumber(item, 'reportedSetCount', '   '), 'reportedSetCount');
  assert.equal(Object.hasOwn(result.candidate.items[0], 'reportedSetCount'), false);
  result = e.changeItem(result, id, item => e.optionalNumber(item, 'durationSeconds', 'not-a-number'));
  result = e.changeLoad(result, id, { state: 'unknown', confirmed: true });
  assert.ok(e.reviewProblems(result).some(problem => problem.code === 'invalid_number'));
});
test('a decimal comma is read as typed, and a comma that could mean thousands stays invalid', () => {
  for (const [text, value] of [['5,5', 5.5], [' 62,25 ', 62.25], [',5', 0.5], ['5.5', 5.5], ['0', 0]])
    assert.equal(e.optionalNumber({}, 'value', text).value, value, text);
  for (const text of ['5,', '1,500', '1,500.5', '1,2,3', '-5,5', 'five'])
    assert.ok(Number.isNaN(e.optionalNumber({}, 'value', text).value), text);
});
test('multiple items, sets and splits retain exact supplied secure identities across edits/removal/resequencing', () => {
  let serial = 0;
  const key = () => `secure-observation-${++serial}`;
  let result = e.addItem(draft(), key);
  const originalId = result.candidate.items[0].id, addedId = result.candidate.items[1].id;
  assert.equal(addedId, 'secure-observation-1');
  result = e.addSet(result, originalId, key); result = e.addSet(result, addedId, key);
  const firstSet = result.candidate.items[0].sets[0].id;
  result = e.changeSet(result, originalId, firstSet, set => ({ ...set, repetitions: 5 }));
  assert.equal(result.candidate.items[0].sets[0].id, firstSet);
  assert.equal(result.candidate.items[1].sets[0].id, 'secure-observation-3');
  result = e.addSplit(result, addedId, key); result = e.addSplit(result, addedId, key);
  const [a, b] = result.candidate.items[1].splits;
  assert.equal(Number.isNaN(a.durationSeconds), true);
  result = e.changeSplit(result, addedId, b.id, split => ({ ...split, durationSeconds: 60 }));
  result = e.removeSplit(result, addedId, a.id);
  assert.equal(result.candidate.items[1].splits[0].id, b.id); assert.equal(result.candidate.items[1].splits[0].sequence, 1);
  assert.throws(() => e.addItem(result, () => b.id), /fresh_observation_identity_required/);
  result = e.removeItem(result, originalId);
  assert.equal(result.candidate.items[0].id, addedId); assert.equal(result.candidate.items[0].sets[0].id, 'secure-observation-3');
});
test('semantic edits and Review Back clear performance/date confirmation while preserving capture provenance', () => {
  let result = model.confirmStructuredReview(model.setDraftLoad(draft(), draft().candidate.items[0].id, { state: 'unknown', confirmed: true }));
  const capture = e.clone(result.context);
  result = e.changeDate(result, '2026-10-30');
  assert.equal(result.candidate.performedConfirmed, false); assert.equal(result.candidate.date.confirmed, false);
  assert.deepEqual(result.context, capture); assert.equal(result.candidate.date.capturedAt, capture.capturedAt);
  result = e.invalidateReview(model.confirmStructuredReview(result), true);
  assert.equal(result.candidate.performedConfirmed, false); assert.equal(result.candidate.date.confirmed, false);
  assert.equal(result.candidate.date.referenceLocalDate, '2026-11-01');
});
test('running duration and optional distance/pace/speed/splits use existing validator without inferred metrics or equal splits', () => {
  const run = { ...exercise, ref: { source: 'global', id: 'run' }, name: 'Running', kind: 'run', measurementType: 'duration' };
  let result = model.manualActivityDraft(context, run), id = result.candidate.items[0].id;
  result = e.changeLoad(result, id, { state: 'notApplicable', reason: 'timedActivity' });
  assert.ok(e.reviewProblems(result).some(problem => problem.code === 'run_duration_or_load_required'));
  result = e.changeItem(result, id, item => ({ ...item, durationSeconds: 600, distance: { value: 1, unit: 'mi' },
    pace: { secondsPerUnit: 600, unit: 'mi' }, speed: { value: 6, unit: 'mi/h' } }));
  result = e.addSplit(result, id, () => 'split-observed-one');
  result = e.changeSplit(result, id, 'split-observed-one', split => ({ ...split, durationSeconds: 180, distance: { value: 0.3, unit: 'mi' } }));
  result = e.changeItem(result, id, item => ({ ...item, splitCoverage: 'partial' }));
  const actual = write(result).items[0];
  assert.equal(actual.splits.length, 1); assert.equal(actual.splits[0].durationSeconds, 180);
  assert.equal(actual.splits[0].pace, undefined); assert.equal(actual.splits[0].speed, undefined);
  assert.equal(actual.durationSeconds, 600); assert.equal(actual.distance.unit, 'mi');
});
test('unresolved parser issues survive edits and require an explicit supported resolution', () => {
  const base = draft(); base.issues.push({ id: 'ambiguous-date', fieldPath: 'date', code: 'dateAmbiguous', blocking: true,
    message: 'Choose the intended civil date.', fragment: 'last Friday' });
  const edited = e.changeDate(base, '2026-10-30');
  assert.equal(edited.issues[0].resolution, undefined); assert.equal(edited.issues[0].fragment, 'last Friday');
  assert.ok(e.reviewProblems(edited).some(problem => problem.code === 'dateAmbiguous'));
  const resolved = e.resolveIssue(edited, 'ambiguous-date', { kind: 'edited' });
  assert.equal(resolved.candidate.performedConfirmed, false);
  assert.equal(e.changeDate(resolved, '2026-10-29').issues[0].resolution, undefined);
  assert.throws(() => e.resolveIssue(base, 'ambiguous-date', { kind: 'acknowledged', code: 'approximateMetrics' }), /issue_requires_edit/);
});

test('removeItem drops deleted-item issues and reindexes subsequent dot-style item paths so shifted conflicts can save', () => {
  const run = { ...exercise, ref: { source: 'global', id: 'run' }, name: 'Running', kind: 'run', measurementType: 'duration' };
  const base = draft();
  base.candidate.items.push({
    id: 'run-item-1',
    exercise: { state: 'selected', ref: { ...run.ref }, snapshot: run },
    load: { state: 'notApplicable', reason: 'timedActivity' },
    durationSeconds: 3360,
    distance: { value: 5, unit: 'mi' },
    speed: { value: 6, unit: 'mi/h' },
  });
  base.issues.push(
    { id: 'issue-load-0', fieldPath: 'items.0.load', code: 'loadMissing', blocking: true, message: 'Enter weight.' },
    { id: 'issue-conflict-1', fieldPath: 'items.1', code: 'metricConflict', blocking: true, message: 'Reported speed, distance and duration differ.' },
  );

  const afterRemove = e.removeItem(base, base.candidate.items[0].id);
  assert.equal(afterRemove.candidate.items.length, 1);
  assert.equal(afterRemove.candidate.items[0].id, 'run-item-1');
  assert.equal(afterRemove.issues.length, 1);
  assert.equal(afterRemove.issues[0].id, 'issue-conflict-1');
  assert.equal(afterRemove.issues[0].fieldPath, 'items.0');

  const ack = e.resolveIssue(afterRemove, 'issue-conflict-1', { kind: 'acknowledged', code: 'approximateMetrics' });
  assert.deepEqual(e.reviewProblems(ack), []);
  assert.deepEqual(write(ack).acknowledgedIssues, [{ fieldPath: 'items[0]', code: 'approximateMetrics' }]);
});

test('removeItem handles bracket-style paths from draftFromEntry, missing ids, and removing the last item', () => {
  const run = { ...exercise, ref: { source: 'global', id: 'run' }, name: 'Running', kind: 'run', measurementType: 'duration' };
  const savedEntry = {
    id: 'entry-1',
    revision: 1,
    status: 'recorded',
    createdAt: '2026-11-01T05:30:00Z',
    updatedAt: '2026-11-01T05:30:00Z',
    date: {
      localDate: '2026-10-31',
      timeZone: 'America/New_York',
      calendar: 'iso8601',
      source: 'selected',
      capturedAt: '2026-11-01T05:30:00Z',
      referenceLocalDate: '2026-11-01',
      confirmed: true,
    },
    kind: 'workout',
    source: 'nativeSpeech',
    draftId: 'secure-draft-0000000001',
    performedConfirmed: true,
    items: [
      {
        id: 'run-item-0',
        exercise: { ...run.ref },
        snapshot: run,
        load: { state: 'notApplicable', reason: 'timedActivity' },
        durationSeconds: 3360,
        distance: { value: 5, unit: 'mi' },
        speed: { value: 6, unit: 'mi/h' },
      },
      {
        id: 'run-item-1',
        exercise: { ...run.ref },
        snapshot: run,
        load: { state: 'notApplicable', reason: 'timedActivity' },
        durationSeconds: 1800,
        distance: { value: 3, unit: 'mi' },
        speed: { value: 5, unit: 'mi/h' },
      },
    ],
    acknowledgedIssues: [
      { fieldPath: 'items[0]', code: 'approximateMetrics' },
      { fieldPath: 'items[1]', code: 'approximateMetrics' },
    ],
  };

  const correction = model.draftFromEntry('session-one', savedEntry);
  assert.throws(() => e.removeItem(correction, 'no-such-item'), /draft_item_unavailable/);

  const afterFirst = e.removeItem(correction, 'run-item-0');
  assert.equal(afterFirst.issues.length, 1);
  assert.equal(afterFirst.issues[0].fieldPath, 'items[0]');
  const ack = e.resolveIssue(afterFirst, afterFirst.issues[0].id, { kind: 'acknowledged', code: 'approximateMetrics' });
  assert.deepEqual(e.reviewProblems(ack), []);
  assert.deepEqual(write(ack).acknowledgedIssues, [{ fieldPath: 'items[0]', code: 'approximateMetrics' }]);

  const afterLast = e.removeItem(afterFirst, 'run-item-1');
  assert.equal(afterLast.candidate.items.length, 0);
  assert.deepEqual(afterLast.issues, []);
});

test('removeSplit drops deleted-split issues, reindexes subsequent split paths, and clears split-level issues when no splits remain', () => {
  const run = { ...exercise, ref: { source: 'global', id: 'run' }, name: 'Running', kind: 'run', measurementType: 'duration' };
  const base = model.manualActivityDraft(context, run);
  const itemId = base.candidate.items[0].id;
  base.candidate.items[0] = {
    ...base.candidate.items[0],
    load: { state: 'notApplicable', reason: 'timedActivity' },
    durationSeconds: 3600,
    splitCoverage: 'partial',
    splits: [
      { id: 'split-0', sequence: 1, durationSeconds: 600 },
      { id: 'split-1', sequence: 2, durationSeconds: 1200, distance: { value: 5, unit: 'mi' }, speed: { value: 6, unit: 'mi/h' } },
    ],
  };
  base.issues.push(
    { id: 'split-issue-0', fieldPath: 'items.0.splits.0', code: 'unsupportedPhrase', blocking: true, message: 'Check split 1.' },
    { id: 'split-issue-1', fieldPath: 'items.0.splits.1', code: 'metricConflict', blocking: true, message: 'Split 2 metrics differ.' },
  );

  const afterFirst = e.removeSplit(base, itemId, 'split-0');
  assert.equal(afterFirst.candidate.items[0].splits.length, 1);
  assert.equal(afterFirst.candidate.items[0].splits[0].sequence, 1);
  assert.equal(afterFirst.issues.length, 1);
  assert.equal(afterFirst.issues[0].id, 'split-issue-1');
  assert.equal(afterFirst.issues[0].fieldPath, 'items.0.splits.0');

  const ack = e.resolveIssue(afterFirst, 'split-issue-1', { kind: 'acknowledged', code: 'approximateMetrics' });
  assert.deepEqual(e.reviewProblems(ack), []);
  assert.deepEqual(write(ack).acknowledgedIssues, [{ fieldPath: 'items[0].splits[0]', code: 'approximateMetrics' }]);

  const withCoverageIssue = {
    ...afterFirst,
    issues: [
      ...afterFirst.issues,
      { id: 'splits-total', fieldPath: 'items.0.splits', code: 'metricConflict', blocking: true, message: 'Split total differs.' },
      { id: 'splits-coverage', fieldPath: 'items.0.splitCoverage', code: 'metricConflict', blocking: true, message: 'Confirm coverage.' },
    ],
  };
  const afterLast = e.removeSplit(withCoverageIssue, itemId, 'split-1');
  assert.equal(afterLast.candidate.items[0].splits, undefined);
  assert.equal(afterLast.candidate.items[0].splitCoverage, undefined);
  assert.deepEqual(afterLast.issues, []);
});

test('parse and removeSplit keep skipped-fragment review issues intact and align valid split issues across removals', () => {
  const parser = load('activity/drafts/parser.ts');
  const run = { ...exercise, ref: { source: 'global', id: 'run' }, name: 'Running', kind: 'run', measurementType: 'duration', loadApplicability: 'notApplicable', loadLabel: null };
  const speech = text => ({ reviewed: true, source: 'apple_on_device', sessionId: 'speech-1', locale: 'en-US', text });

  const skippedFirst = parser.parseReviewedActivity(speech('I ran 56 minutes partial incremental splits banana pancakes, 28 minutes, 10 minutes'), context, [exercise, run]);
  assert.equal(skippedFirst.candidate.items[0].splits.length, 2);
  const itemId = skippedFirst.candidate.items[0].id;
  const firstSplitId = skippedFirst.candidate.items[0].splits[0].id;
  const secondSplitId = skippedFirst.candidate.items[0].splits[1].id;

  const afterRemoveFirst = e.removeSplit(skippedFirst, itemId, firstSplitId);
  assert.equal(afterRemoveFirst.candidate.items[0].splits.length, 1);
  assert.ok(afterRemoveFirst.issues.some(issue => issue.code === 'durationMissing' && issue.fieldPath === 'items.0.splits'));
  assert.ok(afterRemoveFirst.issues.some(issue => issue.code === 'unsupportedPhrase' && issue.fieldPath === 'items.0.splits'));
  assert.ok(e.reviewProblems(afterRemoveFirst).length > 0);

  const afterRemoveAll = e.removeSplit(afterRemoveFirst, itemId, secondSplitId);
  assert.equal(afterRemoveAll.candidate.items[0].splits, undefined);
  assert.ok(afterRemoveAll.issues.some(issue => issue.code === 'durationMissing' && issue.fieldPath === 'items.0.splits'));
  assert.ok(afterRemoveAll.issues.some(issue => issue.code === 'unsupportedPhrase' && issue.fieldPath === 'items.0.splits'));

  const mixedRemainders = parser.parseReviewedActivity(speech('I ran 56 minutes partial incremental splits banana pancakes, 28 minutes fast, 10 minutes'), context, [exercise, run]);
  const mixedItemId = mixedRemainders.candidate.items[0].id;
  const fastSplitId = mixedRemainders.candidate.items[0].splits[0].id;
  const afterRemoveFast = e.removeSplit(mixedRemainders, mixedItemId, fastSplitId);
  assert.equal(afterRemoveFast.candidate.items[0].splits.length, 1);
  assert.equal(afterRemoveFast.candidate.items[0].splits[0].durationSeconds, 600);
  assert.ok(afterRemoveFast.issues.some(issue => issue.code === 'durationMissing' && issue.fieldPath === 'items.0.splits'));
  assert.ok(afterRemoveFast.issues.some(issue => issue.code === 'unsupportedPhrase' && issue.fieldPath === 'items.0.splits' && /banana pancakes/i.test(issue.fragment ?? '')));
  assert.ok(!afterRemoveFast.issues.some(issue => /fast/i.test(issue.fragment ?? '')));
});

test('removeItem handles multi-digit indices without prefix collisions and removeSplit isolates sibling items', () => {
  const run = { ...exercise, ref: { source: 'global', id: 'run' }, name: 'Running', kind: 'run', measurementType: 'duration' };
  const base = draft();
  for (let i = 1; i <= 11; i++) {
    base.candidate.items.push({
      id: `item-${i}`,
      exercise: { state: 'selected', ref: { ...run.ref }, snapshot: run },
      load: { state: 'notApplicable', reason: 'timedActivity' },
      durationSeconds: 600,
    });
  }
  base.issues.push(
    { id: 'issue-1', fieldPath: 'items.1.load', code: 'loadMissing', blocking: true, message: 'Item 1.' },
    { id: 'issue-10', fieldPath: 'items.10.splits.2', code: 'metricConflict', blocking: true, message: 'Item 10.' },
    { id: 'issue-11-bracket', fieldPath: 'items[11].sets[0].load', code: 'loadMissing', blocking: true, message: 'Item 11.' },
  );
  const removed = e.removeItem(base, 'item-1');
  assert.deepEqual(
    removed.issues.map(issue => [issue.id, issue.fieldPath]),
    [['issue-10', 'items.9.splits.2'], ['issue-11-bracket', 'items[10].sets[0].load']],
  );

  const twoRuns = model.manualActivityDraft(context, run);
  twoRuns.candidate.items[0] = {
    ...twoRuns.candidate.items[0],
    load: { state: 'notApplicable', reason: 'timedActivity' },
    durationSeconds: 1200,
    splitCoverage: 'partial',
    splits: [{ id: 'split-a0', sequence: 1, durationSeconds: 600 }],
  };
  twoRuns.candidate.items.push({
    id: 'run-b',
    exercise: { state: 'selected', ref: { ...run.ref }, snapshot: run },
    load: { state: 'notApplicable', reason: 'timedActivity' },
    durationSeconds: 1200,
    splitCoverage: 'partial',
    splits: [{ id: 'split-b0', sequence: 1, durationSeconds: 600 }],
  });
  twoRuns.issues.push(
    { id: 'a-conflict', fieldPath: 'items.0.splits', code: 'metricConflict', blocking: true, message: 'A split conflict.' },
    { id: 'b-issue', fieldPath: 'items.1.splits.0', code: 'unsupportedPhrase', blocking: true, message: 'B split issue.' },
  );
  const afterRemoveA = e.removeSplit(twoRuns, twoRuns.candidate.items[0].id, 'split-a0');
  assert.deepEqual(afterRemoveA.issues.map(issue => [issue.id, issue.fieldPath]), [['b-issue', 'items.1.splits.0']]);
});

test('removeSet drops orphaned metricConflict and removed-set issues, reindexes dot/bracket set paths, and preserves unreviewed speech', () => {
  const parser = load('activity/drafts/parser.ts');
  const speech = text => ({ reviewed: true, source: 'apple_on_device', sessionId: 'speech-1', locale: 'en-US', text });

  // 1) Parsed 3 sets 8 reps conflict resolves cleanly when removing the last set.
  const parsed = parser.parseReviewedActivity(speech('Press 3 sets 8 reps 75 pounds'), context, [exercise]);
  assert.ok(parsed.issues.some(issue => issue.code === 'metricConflict' && issue.fieldPath === 'items.0.sets'));
  const parsedAfterRemove = e.removeSet(parsed, parsed.candidate.items[0].id, parsed.candidate.items[0].sets[0].id);
  assert.equal(parsedAfterRemove.candidate.items[0].sets, undefined);
  assert.deepEqual(parsedAfterRemove.issues, []);
  assert.deepEqual(e.reviewProblems(parsedAfterRemove), []);
  assert.equal(write(parsedAfterRemove).items[0].reportedSetCount, 3);

  // 2) Removing a set reindexes dot & bracket per-set paths, handles multi-digit indices, drops metricConflict when count matches, and isolates siblings.
  const base = draft();
  const item0Id = base.candidate.items[0].id;
  base.candidate.items[0] = {
    ...base.candidate.items[0],
    load: { state: 'knownValue', value: 75, unit: 'lb', basis: 'total' },
    reportedSetCount: 2,
    sets: [
      { id: 'set-0', repetitions: 8, load: { state: 'knownValue', value: 75, unit: 'lb', basis: 'total' } },
      { id: 'set-1', repetitions: 8, load: { state: 'knownValue', value: 75, unit: 'lb', basis: 'total' } },
      { id: 'set-2', repetitions: 6, load: { state: 'knownValue', value: 75, unit: 'lb', basis: 'total' } },
    ],
  };
  base.candidate.items.push({
    id: 'item-1',
    exercise: { state: 'selected', ref: { ...exercise.ref }, snapshot: exercise },
    load: { state: 'knownValue', value: 50, unit: 'lb', basis: 'total' },
    reportedSetCount: 3,
    sets: [{ id: 'other-set-0', repetitions: 10, load: { state: 'knownValue', value: 50, unit: 'lb', basis: 'total' } }],
  });
  base.issues.push(
    { id: 'sets-conflict-dot', fieldPath: 'items.0.sets', code: 'metricConflict', blocking: true, message: 'Set count differs.' },
    { id: 'sets-conflict-bracket', fieldPath: 'items[0].sets', code: 'metricConflict', blocking: true, message: 'Set count differs bracket.' },
    { id: 'sets-speech', fieldPath: 'items.0.sets', code: 'unsupportedPhrase', blocking: true, message: 'Unreviewed speech on sets.' },
    { id: 'set-0-issue', fieldPath: 'items.0.sets.0.load', code: 'loadMissing', blocking: true, message: 'Set 0 load.' },
    { id: 'set-1-issue', fieldPath: 'items.0.sets.1.repetitions', code: 'invalidValue', blocking: true, message: 'Set 1 reps.' },
    { id: 'set-2-bracket', fieldPath: 'items[0].sets[2].load', code: 'loadMissing', blocking: true, message: 'Set 2 load.' },
    { id: 'set-10-issue', fieldPath: 'items.0.sets.10.load', code: 'loadMissing', blocking: true, message: 'Set 10 load.' },
    { id: 'sibling-conflict', fieldPath: 'items.1.sets', code: 'metricConflict', blocking: true, message: 'Sibling conflict.' },
    { id: 'sibling-set', fieldPath: 'items.1.sets.0.load', code: 'loadMissing', blocking: true, message: 'Sibling set.' },
  );

  // Removing set-0 leaves 2 sets === reportedSetCount (2): drops metricConflict on items.0.sets & items[0].sets, keeps unsupportedPhrase.
  const afterRemoveFirst = e.removeSet(base, item0Id, 'set-0');
  assert.deepEqual(
    afterRemoveFirst.issues.map(issue => [issue.id, issue.fieldPath]),
    [
      ['sets-speech', 'items.0.sets'],
      ['set-1-issue', 'items.0.sets.0.repetitions'],
      ['set-2-bracket', 'items[0].sets[1].load'],
      ['set-10-issue', 'items.0.sets.9.load'],
      ['sibling-conflict', 'items.1.sets'],
      ['sibling-set', 'items.1.sets.0.load'],
    ],
  );

  // 3) When remainingSets > 0 and remainingSets !== reportedSetCount, metricConflict stays.
  const stillConflicting = e.clone(base);
  stillConflicting.candidate.items[0].reportedSetCount = 4;
  const afterRemoveStillConflicting = e.removeSet(stillConflicting, item0Id, 'set-0');
  assert.ok(afterRemoveStillConflicting.issues.some(issue => issue.id === 'sets-conflict-dot'));
  assert.ok(afterRemoveStillConflicting.issues.some(issue => issue.id === 'sets-conflict-bracket'));
});

test('addSet resolves sets metricConflict when set count reaches reportedSetCount while preserving speech and sibling issues', () => {
  const parser = load('activity/drafts/parser.ts');
  const speech = text => ({ reviewed: true, source: 'apple_on_device', sessionId: 'speech-1', locale: 'en-US', text });

  let serial = 0;
  const key = () => `added-set-${++serial}`;
  const parsed = parser.parseReviewedActivity(speech('Press 3 sets 8 reps 75 pounds'), context, [exercise]);
  const itemId = parsed.candidate.items[0].id;
  parsed.issues.push(
    { id: 'sets-speech', fieldPath: 'items.0.sets', code: 'unsupportedPhrase', blocking: true, message: 'Keep speech.' },
    { id: 'sibling-conflict', fieldPath: 'items.1.sets', code: 'metricConflict', blocking: true, message: 'Keep sibling.' },
  );

  // 1 -> 2 sets: still !== 3, metricConflict remains.
  const twoSets = e.addSet(parsed, itemId, key);
  assert.ok(twoSets.issues.some(issue => issue.code === 'metricConflict' && issue.fieldPath === 'items.0.sets'));

  // 2 -> 3 sets: === reportedSetCount (3), metricConflict on items.0.sets is dropped; speech and sibling survive.
  const threeSets = e.addSet(twoSets, itemId, key);
  assert.ok(!threeSets.issues.some(issue => issue.code === 'metricConflict' && issue.fieldPath === 'items.0.sets'));
  assert.ok(threeSets.issues.some(issue => issue.id === 'sets-speech'));
  assert.ok(threeSets.issues.some(issue => issue.id === 'sibling-conflict'));
});
