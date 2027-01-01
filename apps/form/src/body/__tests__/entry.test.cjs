const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// Compile the pure body modules in memory (no scratch files), like session.test.cjs. `entry.ts` has two runtime
// imports, ./session and ./copy, which are injected; every other runtime import fails the load.
// This tests the entry helpers with synthetic values only; it does not test rendering or native behavior.
function source(file) {
  return readFileSync(join(__dirname, '..', file), 'utf8');
}

function load(file, injected = {}) {
  const compiled = ts.transpileModule(source(file), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)((name) => {
    if (Object.hasOwn(injected, name)) return injected[name];
    throw new Error(`unexpected runtime import ${name} from ${file}`);
  }, mod, mod.exports);
  return mod.exports;
}

const session = load('session.ts');
const copy = load('copy.ts');
const entry = load('entry.ts', { './session': session, './copy': copy });
const {
  FIELD_ORDER, bodyStepDirection, bodyStepIndex, commitIntent, computedCount, draftErrorSummary, errorsByField, firstErrorField, isRatioGap,
  lengthEcho, lengthEchoA11y, measurementLabel, ratioCards,
} = entry;
const { BODY_COPY: C, DRAFT_ERROR_COPY } = copy;
const { bodyReducer, computeRatios, createBodySession, emptyDraft, validateDraft } = session;

function run(state, ...commands) {
  return commands.reduce((s, c) => bodyReducer(s, { ...c, generation: s.generation }), state);
}

function withEntries(entries) {
  let s = run(createBodySession('acct-synthetic'), { type: 'choose_processing', choice: 'session_only' });
  for (const patch of entries) s = run(s, { type: 'edit_draft', patch: { measuredBy: 'self', ...patch } }, { type: 'commit_draft' });
  return s;
}

/* ---------------- unit echo ---------------- */

test('the echo shows the same length in the other unit, in both directions, with no thousands separator', () => {
  assert.equal(lengthEcho('178', 'cm'), '= 1780 mm');
  assert.equal(lengthEcho('175.5', 'cm'), '= 1755 mm');
  assert.equal(lengthEcho('33,5', 'cm'), '= 335 mm');
  assert.equal(lengthEcho('300', 'cm'), '= 3000 mm');
  assert.equal(lengthEcho('178', 'mm'), '= 17.8 cm');
  assert.equal(lengthEcho('1755', 'mm'), '= 175.5 cm');
  assert.equal(lengthEcho('1780', 'mm'), '= 178.0 cm');
  assert.equal(lengthEcho(' 1780 ', 'mm'), '= 178.0 cm');
  assert.equal(lengthEcho('5', 'mm'), '= 0.5 cm');
});

test('the echo is null for anything parseLength rejects, so a half-typed or rejected value gets no equivalent', () => {
  const invalid = ['', '   ', 'abc', '1e3', 'Infinity', '12..5', '-5', '0', '0.0', '301'];
  for (const text of invalid) assert.equal(lengthEcho(text, 'cm'), null, `cm ${JSON.stringify(text)}`);
  assert.equal(lengthEcho('12.34', 'cm'), null, 'more than one decimal in cm');
  assert.equal(lengthEcho('335.5', 'mm'), null, 'a decimal in mm');
  assert.equal(lengthEcho('3001', 'mm'), null, 'over the typo guard');
  assert.equal(lengthEcho('', 'mm'), null);
});

test('the spoken echo uses unit words and is null exactly when the echo is', () => {
  assert.equal(lengthEchoA11y('178', 'cm'), 'Same as 1780 millimetres');
  assert.equal(lengthEchoA11y('178', 'mm'), 'Same as 17.8 centimetres');
  for (const [text, unit] of [['', 'cm'], ['abc', 'cm'], ['12.34', 'cm'], ['335.5', 'mm'], ['178', 'cm'], ['178', 'mm']]) {
    assert.equal(lengthEchoA11y(text, unit) === null, lengthEcho(text, unit) === null, `${text} ${unit}`);
  }
});

test('unit switching relabels: the echo of the same typed text follows the unit, and no text is converted', () => {
  // 178 typed as cm reads 1780 mm; switch to mm without touching the text and it reads 17.8 cm.
  assert.equal(lengthEcho('178', 'cm'), '= 1780 mm');
  assert.equal(lengthEcho('178', 'mm'), '= 17.8 cm');
  assert.equal('convertDraftText' in entry, false, 'the draft text is never converted on a unit change');
});

/* ---------------- field errors ---------------- */

test('errors map to their field and keep the first per field', () => {
  assert.deepEqual(errorsByField([]), {});
  assert.deepEqual(errorsByField(['construct_missing', 'value_missing', 'measured_by_missing']), {
    construct: 'construct_missing', value: 'value_missing', measuredBy: 'measured_by_missing',
  });
  assert.deepEqual(errorsByField(['side_missing']), { side: 'side_missing' });
  assert.deepEqual(errorsByField(['value_not_number', 'value_too_large']), { value: 'value_not_number' });
  for (const error of ['value_missing', 'value_not_number', 'value_not_positive', 'value_too_precise', 'value_too_large']) {
    assert.deepEqual(errorsByField([error]), { value: error });
  }
});

test('the first error field follows the page order, not the order the reducer reports errors', () => {
  assert.deepEqual([...FIELD_ORDER], ['construct', 'side', 'value', 'measuredBy']);
  // validateDraft reports value errors before side errors; the side field sits above the length on the page.
  const result = validateDraft({ ...emptyDraft(), construct: 'upperArm', valueText: 'abc' });
  assert.equal(result.ok, false);
  assert.deepEqual(result.errors, ['value_not_number', 'side_missing', 'measured_by_missing']);
  assert.equal(firstErrorField(result.errors), 'side');
  assert.equal(firstErrorField(['measured_by_missing', 'value_missing']), 'value');
  assert.equal(firstErrorField(['measured_by_missing']), 'measuredBy');
  assert.equal(firstErrorField(['measured_by_missing', 'construct_missing']), 'construct');
  assert.equal(firstErrorField([]), null);
});

test('an empty commit leaves errors for the construct, the length and who measured', () => {
  const state = run(createBodySession('acct-synthetic'), { type: 'choose_processing', choice: 'session_only' }, { type: 'commit_draft' });
  assert.deepEqual(Object.keys(errorsByField(state.draftErrors)), ['construct', 'value', 'measuredBy']);
  assert.equal(firstErrorField(state.draftErrors), 'construct');
});

/* ---------------- steps ---------------- */

test('numbered steps are purpose, protocol, measure and results', () => {
  assert.equal(bodyStepIndex('purpose'), 1);
  assert.equal(bodyStepIndex('protocol'), 2);
  assert.equal(bodyStepIndex('measure'), 3);
  assert.equal(bodyStepIndex('results'), 4);
  for (const route of ['overview', 'limits', 'choices']) assert.equal(bodyStepIndex(route), null, route);
});

/* ---------------- ratio cards ---------------- */

test('a computed ratio becomes a bar card: the longer bar is 1 and the other is its share', () => {
  const state = withEntries([
    { construct: 'armSpan', valueText: '178', unit: 'cm' },
    { construct: 'stature', valueText: '175.5', unit: 'cm' },
  ]);
  const [bar] = ratioCards(computeRatios(state.measurements)).filter((card) => !isRatioGap(card));
  assert.equal(bar.key, 'armSpanToStature');
  assert.equal(bar.id, 'armSpanToStature');
  assert.equal(bar.side, null);
  assert.equal(bar.label, 'Arm span ÷ standing height');
  assert.equal(bar.valueText, '1.01');
  assert.equal(bar.numerator.fraction, 1);
  assert.equal(bar.denominator.fraction, 1755 / 1780);
  assert.deepEqual({ label: bar.numerator.label, text: bar.numerator.text, mm: bar.numerator.mm }, { label: 'Arm span', text: '178.0 cm', mm: 1780 });
  assert.deepEqual({ label: bar.denominator.label, text: bar.denominator.text, mm: bar.denominator.mm }, { label: 'Standing height', text: '175.5 cm', mm: 1755 });
});

test('when the denominator is longer it gets the full bar', () => {
  const state = withEntries([
    { construct: 'armSpan', valueText: '170', unit: 'cm' },
    { construct: 'stature', valueText: '1900', unit: 'mm' },
  ]);
  const bar = ratioCards(computeRatios(state.measurements)).find((card) => !isRatioGap(card));
  assert.equal(bar.denominator.fraction, 1);
  assert.equal(bar.numerator.fraction, 1700 / 1900);
  assert.equal(bar.denominator.text, '1900 mm');
  assert.equal(bar.valueText, '0.89');
});

test('sided ratios key by side and a missing ratio becomes a gap that names what to add', () => {
  const state = withEntries([
    { construct: 'forearm', side: 'left', valueText: '26.5', unit: 'cm' },
    { construct: 'forearm', side: 'right', valueText: '27', unit: 'cm' },
    { construct: 'upperArm', side: 'right', valueText: '30', unit: 'cm' },
  ]);
  const cards = ratioCards(computeRatios(state.measurements));
  assert.deepEqual(cards.map((card) => card.key), ['armSpanToStature', 'forearmToUpperArm-left', 'forearmToUpperArm-right']);

  const [armSpan, left, right] = cards;
  assert.equal(isRatioGap(armSpan), true);
  assert.deepEqual(armSpan.needs, [{ construct: 'armSpan', label: 'Arm span' }, { construct: 'stature', label: 'Standing height' }]);
  assert.equal(armSpan.side, null);
  assert.equal(armSpan.label, 'Arm span ÷ standing height');

  assert.equal(isRatioGap(left), true);
  assert.equal(left.label, 'Forearm ÷ upper arm · Left');
  assert.equal(left.side, 'left');
  assert.deepEqual(left.needs, [{ construct: 'upperArm', label: 'Upper arm' }]);

  assert.equal(isRatioGap(right), false);
  assert.equal(right.label, 'Forearm ÷ upper arm · Right');
  assert.equal(right.side, 'right');
  assert.equal(right.valueText, '0.90');
});

test('with nothing entered the unsided forearm ratio needs both entries and has no side', () => {
  const cards = ratioCards(computeRatios([]));
  assert.deepEqual(cards.map((card) => card.key), ['armSpanToStature', 'forearmToUpperArm']);
  assert.equal(isRatioGap(cards[1]), true);
  assert.equal(cards[1].side, null);
  assert.deepEqual(cards[1].needs.map((need) => need.construct), ['forearm', 'upperArm']);
});

test('cards keep the order of the ratios they are given', () => {
  const state = withEntries([
    { construct: 'armSpan', valueText: '178', unit: 'cm' },
    { construct: 'stature', valueText: '175.5', unit: 'cm' },
    { construct: 'forearm', side: 'left', valueText: '26.5', unit: 'cm' },
  ]);
  const ratios = computeRatios(state.measurements);
  assert.deepEqual(ratioCards(ratios).map((card) => card.key), ratios.map((r) => (r.side ? `${r.id}-${r.side}` : r.id)));
  const reversed = [...ratios].reverse();
  assert.deepEqual(ratioCards(reversed).map((card) => card.key), ratioCards(ratios).map((card) => card.key).reverse());
});

test('computedCount counts only computed ratios', () => {
  assert.equal(computedCount([]), 0);
  assert.equal(computedCount(computeRatios([])), 0);
  const one = withEntries([{ construct: 'armSpan', valueText: '178', unit: 'cm' }, { construct: 'stature', valueText: '175.5', unit: 'cm' }]);
  assert.equal(computedCount(computeRatios(one.measurements)), 1);
  const two = withEntries([
    { construct: 'armSpan', valueText: '178', unit: 'cm' }, { construct: 'stature', valueText: '175.5', unit: 'cm' },
    { construct: 'forearm', side: 'left', valueText: '26.5', unit: 'cm' }, { construct: 'upperArm', side: 'left', valueText: '30', unit: 'cm' },
  ]);
  assert.equal(computedCount(computeRatios(two.measurements)), 2);
});

/* ---------------- claims guard ---------------- */

// Whole words only, so ordinary words that merely contain one ("along", "belongs") pass; a bare % is always a claim.
const CLAIM_WORDS = /\b(?:normal|typical|average|averages|range|ranges|percentile|percentiles|healthy|short|long)\b|%/i;

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => strings(item, out));
  return out;
}

test('the claims guard matches whole words and a bare percent sign', () => {
  for (const bad of ['a normal range', 'About 95%', 'too long', 'Short arms', 'typical', 'the 50th percentile', 'healthy']) {
    assert.match(bad, CLAIM_WORDS, bad);
  }
  for (const fine of ['Along the arm', 'It belongs to you', 'Arranged by hand', 'Shortcut']) assert.doesNotMatch(fine, CLAIM_WORDS, fine);
});

test('the new copy and the ratio cards make no claims about what a measurement means', () => {
  const m = C.measure;
  const copyStrings = [
    C.step(1), C.step(2), C.step(3), C.step(4), C.pill, C.pillSheetTitle,
    m.echo('1780 mm'), m.echoA11y('1780 millimetres'), m.spoken.cm, m.spoken.mm,
    m.announceAdded('Arm span', '178.0 cm'), m.announceUpdated('Arm span', '178.0 cm'),
    m.ratioProgress(1), m.ratioProgress(2), m.fixAbove(1), m.fixAbove(3), C.results.add('Upper arm'),
    m.update('Standing height'), m.replace('Upper arm · Left'), m.editSubtitle('Standing height', '170.0 cm'),
    m.replaceNote('Upper arm · Left', '30.0 cm'), m.editingRow, m.editHint, m.change, m.changeA11y, m.valuePlaceholder('cm'),
    m.attention(1, DRAFT_ERROR_COPY.side_missing), m.attention(3, DRAFT_ERROR_COPY.construct_missing),
    m.removed('Forearm · Left', '26.5 cm'), m.undo, m.undoA11y('Forearm · Left'), m.announceRestored('Forearm · Left', '26.5 cm'),
    lengthEcho('178', 'cm'), lengthEcho('178', 'mm'), lengthEchoA11y('178', 'cm'), lengthEchoA11y('178', 'mm'),
  ];
  const state = withEntries([
    { construct: 'armSpan', valueText: '178', unit: 'cm' }, { construct: 'stature', valueText: '175.5', unit: 'cm' },
    { construct: 'forearm', side: 'left', valueText: '26.5', unit: 'cm' }, { construct: 'upperArm', side: 'left', valueText: '30', unit: 'cm' },
    { construct: 'forearm', side: 'right', valueText: '27', unit: 'cm' },
  ]);
  const cardStrings = strings([ratioCards(computeRatios(state.measurements)), ratioCards(computeRatios([]))]);
  for (const text of [...copyStrings, ...cardStrings]) assert.doesNotMatch(text, CLAIM_WORDS, text);
  assert.ok(cardStrings.length > 20 && copyStrings.length > 35, 'the guard must actually cover strings');
});

test('the new count copy is singular and plural', () => {
  assert.equal(C.measure.fixAbove(1), '1 answer above needs attention.');
  assert.equal(C.measure.fixAbove(2), '2 answers above need attention.');
  assert.equal(C.measure.ratioProgress(1), '1 ratio ready to review.');
  assert.equal(C.measure.ratioProgress(2), '2 ratios ready to review.');
  assert.equal(C.step(3), 'Step 3 of 4');
  assert.equal(C.results.add('Upper arm'), 'Add upper arm');
});

/* ---------------- import allowlist (the integration harness loads BodyFlow for real) ---------------- */

// settings-mode-http.test.cjs evaluates BodyFlow and everything it imports with only a few leaves mocked, so Body must
// not import motion, icons, Reanimated, gesture or expo modules except through ./bodyMotion, which that harness
// replaces with an explicit mock-only object (the guard below never reads bodyMotion.tsx itself).
const FORBIDDEN_IMPORT = /(?:features\/shared\/(?:motion|inline|icons|illustration|flowStep)|variants\/a\/capture|features\/training|react-native-(?:reanimated|gesture-handler)|expo-)/;
const ALLOWED_IMPORT = new Set([
  'react', 'react-native', '../api/domain', '../features/shared/ui', '../features/shared/tokens', '../variants/a/theme',
  './capabilities', './copy', './session', './entry', './BodyParts', './BodyFlow', './bodyMotion',
  // Guided photos and the saved Body Scan: the harness loads these for real too (settings-mode-http stays green with them).
  '../api/bodyScans', './GuidedPhotoSession', './qualifiedCapture', './ScanResult', './scanStore', './scan/proportions',
]);

test('Body source files import only what the integration harness can load', () => {
  for (const file of ['BodyFlow.tsx', 'BodyParts.tsx', 'BodyGallery.tsx', 'entry.ts', 'copy.ts']) {
    const specifiers = [...source(file).matchAll(/\bfrom\s+'([^']+)'/g)].map((match) => match[1]);
    assert.ok(specifiers.length > 0, file);
    for (const specifier of specifiers) {
      assert.doesNotMatch(specifier, FORBIDDEN_IMPORT, `${file} imports ${specifier}`);
      assert.ok(ALLOWED_IMPORT.has(specifier), `${file} imports ${specifier}, which is not on the Body import allowlist`);
    }
  }
});

test('Body entry and copy modules stay free of React and native imports', () => {
  for (const file of ['entry.ts', 'copy.ts']) {
    for (const match of source(file).matchAll(/\bfrom\s+'([^']+)'/g)) {
      assert.ok(match[1].startsWith('./'), `${file} imports ${match[1]}`);
    }
  }
});

test('./bodyMotion is the only Body module that reaches motion, and the harness mock covers every name Body takes from it', () => {
  const taken = new Set();
  for (const file of ['BodyFlow.tsx', 'BodyParts.tsx', 'BodyGallery.tsx']) {
    const text = source(file);
    for (const match of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/bodyMotion'/g)) {
      for (const name of match[1].split(',').map((part) => part.trim().replace(/^type\s+/, '')).filter(Boolean)) taken.add(name);
    }
  }
  assert.ok(taken.size > 0);
  const harness = readFileSync(join(__dirname, '..', '..', 'integration', 'tests', 'settings-mode-http.test.cjs'), 'utf8');
  const start = harness.indexOf("['body/bodyMotion', {");
  assert.ok(start > -1, 'settings-mode-http.test.cjs must map body/bodyMotion to a mock-only object');
  const mock = harness.slice(start, harness.indexOf('}]', start));
  for (const name of taken) assert.match(mock, new RegExp(`\\b${name}\\b`), `the harness mock for body/bodyMotion lacks ${name}`);
  // No other Body file may import a motion module directly.
  for (const file of ['BodyFlow.tsx', 'BodyParts.tsx', 'BodyGallery.tsx', 'entry.ts', 'copy.ts']) {
    assert.doesNotMatch(source(file), /features\/shared\/(?:motion|flowStep|useScreenReader)|react-native-reanimated/, file);
  }
});

/* ---------------- step direction ---------------- */

test('page direction comes from intent: a Back press goes back, everything else forward, a new session has none', () => {
  assert.equal(bodyStepDirection('forward'), 'forward');
  assert.equal(bodyStepDirection('back'), 'back');
  assert.equal(bodyStepDirection('reset'), 'none');
});

/* ---------------- entry labels, add versus update, and the one error summary ---------------- */

test('an entry label is the construct, with its side when it has one', () => {
  assert.equal(measurementLabel({ construct: 'stature', side: null }), 'Standing height');
  assert.equal(measurementLabel({ construct: 'upperArm', side: 'left' }), 'Upper arm · Left');
});

test('the commit intent says whether the button adds, updates the entry being edited, or replaces an existing one', () => {
  const s = withEntries([
    { construct: 'stature', valueText: '170', unit: 'cm' },
    { construct: 'upperArm', side: 'left', valueText: '30', unit: 'cm' },
  ]);
  assert.deepEqual(commitIntent(s), { kind: 'add' }, 'an empty draft adds');
  const editing = run(s, { type: 'edit_measurement', id: 'stature:none' });
  assert.deepEqual(commitIntent(editing), { kind: 'update', id: 'stature:none', label: 'Standing height', text: '170.0 cm' });
  // Even with the movement changed mid-edit, the button names the entry it will change.
  assert.equal(commitIntent(run(editing, { type: 'edit_draft', patch: { construct: 'armSpan' } })).kind, 'update');
  const again = run(s, { type: 'edit_draft', patch: { construct: 'stature' } });
  assert.deepEqual(commitIntent(again), { kind: 'replace', id: 'stature:none', label: 'Standing height', text: '170.0 cm' });
  const sideless = run(s, { type: 'edit_draft', patch: { construct: 'upperArm' } });
  assert.deepEqual(commitIntent(sideless), { kind: 'add' }, 'a sided movement without a side is not yet a known entry');
  assert.equal(commitIntent(run(sideless, { type: 'edit_draft', patch: { side: 'left' } })).kind, 'replace');
  assert.deepEqual(commitIntent(run(sideless, { type: 'edit_draft', patch: { side: 'right' } })), { kind: 'add' });
  assert.deepEqual(commitIntent({ ...editing, measurements: [] }), { kind: 'add' }, 'an edit whose entry is gone adds');
  // The reducer agrees: committing a replace keeps one entry for that construct.
  const replaced = run(again, { type: 'edit_draft', patch: { valueText: '171', measuredBy: 'self' } }, { type: 'commit_draft' });
  assert.deepEqual(replaced.measurements.map((m) => [m.id, m.mm]), [['upperArm:left', 300], ['stature:none', 1710]]);
});

test('a rejected commit has one summary: the count, then the message of the highest answer on the page', () => {
  assert.equal(draftErrorSummary([]), null);
  const empty = run(createBodySession('acct-synthetic'), { type: 'choose_processing', choice: 'session_only' }, { type: 'commit_draft' });
  assert.deepEqual(draftErrorSummary(empty.draftErrors), {
    field: 'construct', count: 3, message: DRAFT_ERROR_COPY.construct_missing, text: `3 answers need attention. ${DRAFT_ERROR_COPY.construct_missing}`,
  });
  // The reducer reports the value before the side; the side sits higher on the page, so it leads.
  const sided = validateDraft({ ...emptyDraft(), construct: 'upperArm', valueText: 'abc' });
  assert.deepEqual(draftErrorSummary(sided.errors), {
    field: 'side', count: 3, message: DRAFT_ERROR_COPY.side_missing, text: `3 answers need attention. ${DRAFT_ERROR_COPY.side_missing}`,
  });
  const one = draftErrorSummary(['measured_by_missing']);
  assert.deepEqual(one, { field: 'measuredBy', count: 1, message: DRAFT_ERROR_COPY.measured_by_missing, text: DRAFT_ERROR_COPY.measured_by_missing });
  // Two errors on one field count once and keep the first.
  assert.equal(draftErrorSummary(['value_not_number', 'value_too_large']).text, DRAFT_ERROR_COPY.value_not_number);
});
