const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

const compiled = new Map();
function load(relative, requireModule) {
  const file = resolve(__dirname, '..', relative);
  if (!compiled.has(file)) compiled.set(file, transpileCached(ts, file, readFileSync(file, 'utf8'), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  }));
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled.get(file))(requireModule, module, module.exports);
  return module.exports;
}
const unexpected = name => { throw new Error(`Unexpected runtime import: ${name}`); };
const { ApiError } = load('../../api/transport.ts', unexpected);
const codec = load('../../api/trainingCodec.ts', name => name === './transport' ? { ApiError } : unexpected(name));
const { createSourceTrainingResources } = load('../../api/sourceTrainingResources.ts', name =>
  name === './transport' ? { ApiError } : name === './trainingCodec' ? codec : unexpected(name));
const copy = load('../shared/copy.ts', name => name === '../../api/client' ? { ApiError } : unexpected(name));
const drain = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const unknown = () => new ApiError(0, 'network_unavailable', 'Response lost', true);
const item = (changes = {}) => ({ id: 'item-1', exerciseId: 'goblet-squat', setTarget: 3, repMin: 8, repMax: 10, targetKg: 20, ...changes });
const plan = (changes = {}) => ({ id: 'plan-1', revision: 4, name: 'My plan', minutes: 30, items: [item()], archived: false,
  createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', ...changes });
const exercise = { id: 'goblet-squat', name: 'Goblet squat', retired: false };
const bench = { id: 'bench-press', name: 'Bench press', retired: false };
const barbellRow = { id: 'barbell-row', name: 'Barbell row', retired: false };
const catalog = [exercise, bench, barbellRow];
const twoItems = (changes = {}) => plan({ items: [item(), item({ id: 'item-2', exerciseId: 'bench-press', targetKg: 40 })], ...changes });

function fixture(initial = plan(), { platform = 'ios', ...overrides } = {}) {
  const calls = { create: [], edit: [], read: 0, acquire: 0, saved: [], back: 0, unauthenticated: 0 };
  let authCurrent = true;
  const resources = {
    api: { captureAuthContext: () => ({ isCurrent: () => authCurrent }) },
    createPlan: async fields => plan({ ...fields, revision: 1 }),
    editPlan: async (base, body) => ({ ...base, ...body, revision: base.revision + 1 }),
    plans: async () => ({ items: [plan({ revision: 8 })] }),
    ...overrides,
  };
  for (const method of ['createPlan', 'editPlan']) {
    const invoke = resources[method];
    resources[method] = (...args) => { calls[method === 'createPlan' ? 'create' : 'edit'].push(args); return invoke(...args); };
  }
  const readPlans = resources.plans;
  resources.plans = () => assert.fail('The reconciliation reader must use the closed source-training port');
  const assertCurrent = () => { if (!authCurrent) throw new ApiError(409, 'session_changed', 'Synthetic stale session'); };
  resources.sourceTraining = async () => {
    calls.acquire++; assertCurrent();
    if (overrides.acquire) await overrides.acquire();
    assertCurrent();
    return createSourceTrainingResources(() => { calls.read++; return readPlans(); }, assertCurrent);
  };
  // Drive the real screen's callbacks with persistent hook slots; rendering, gestures and layout are outside this seam.
  const slots = []; const cleanups = []; let cursor = 0; let key = 0;
  const react = {
    useState(value) {
      const index = cursor++;
      slots[index] ??= { value: typeof value === 'function' ? value() : value };
      return [slots[index].value, next => { slots[index].value = typeof next === 'function' ? next(slots[index].value) : next; }];
    },
    useRef(value) { const index = cursor++; return slots[index] ??= { current: value }; },
    useMemo: fn => fn(), useCallback: fn => fn,
    useEffect(effect) { const index = cursor++; if (!slots[index]) { slots[index] = true; cleanups.push(effect()); } },
  };
  const client = { ApiError, commandKey: () => `plan-command-${++key}` };
  const commands = load('../shared/commands.ts', name => {
    if (name === 'react') return react;
    if (name === '../../api/client') return client;
    return unexpected(name);
  });
  const named = names => Object.fromEntries(names.map(name => [name, name]));
  const ui = named(['AccountRow', 'Fields', 'Gutter', 'MetaLine', 'Nav', 'Notice', 'Panel', 'PlainAction',
    'PrimaryAction', 'Screen', 'Section', 'Sheet', 'StepperField', 'Subtitle', 'Title', 'Txt']);
  const tokens = { t: { space: {}, color: {}, stroke: {}, radius: {}, type: { sectionTitle: {} } },
    L: { movementRow: {}, plainAction: {}, icon: {} } };
  // The draft rules, the words and the picker copy are pure and load as they are. Everything that draws, animates or
  // takes a gesture is replaced by a named stand-in; those pieces have their own renderer tests.
  const planCopy = load('planCopy.ts', unexpected);
  const planDraft = load('planDraft.ts', unexpected);
  const movementCopy = load('../movements/copy.ts', unexpected);
  const { PlanEditScreen } = load('PlansScreens.tsx', name => {
    if (name === 'react') return react;
    if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' };
    if (name === 'react-native') return { Platform: { OS: platform }, Pressable: 'Pressable', View: 'View', StyleSheet: { create: value => value } };
    if (name === '../../api/client') return client;
    if (name === '../shared/commands') return commands;
    if (name === '../shared/copy') return copy;
    if (name === '../shared/tokens') return tokens;
    if (name === '../shared/ui') return ui;
    if (name === '../onboarding/model') return { KG_PER_LB: 0.45359237 };
    if (name === './PlanParts') return named(['DiscardSheet', 'PlanItemRow', 'PlanLengthField', 'PlanNameField', 'PlanReorderList', 'SheetStep']);
    if (name === './planCopy') return planCopy;
    if (name === './planDraft') return planDraft;
    if (name === '../movements/MovementPicker') return named(['MovementPicker']);
    if (name === '../movements/MovementDetail') return named(['MovementDetailBody']);
    if (name === '../movements/copy') return movementCopy;
    return unexpected(name);
  });
  const read = () => {
    cursor = 0;
    return PlanEditScreen({ resources, plan: initial, exercises: catalog, appMode: 'advanced', loadUnit: 'kg', defaultMinutes: 30,
      onBack: () => calls.back++, onSaved: value => calls.saved.push(value), onUnauthenticated: () => calls.unauthenticated++ });
  };
  return { read, calls, expireAuth: () => { authCurrent = false; }, unmount: () => cleanups.forEach(cleanup => cleanup?.()) };
}

function nodes(value) {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.flatMap(nodes);
  return [...(value.type ? [value] : []), ...Object.values(value.props ?? {}).flatMap(nodes)];
}
function find(tree, predicate) {
  const node = nodes(tree).find(predicate);
  assert.ok(node, 'Expected screen control is present');
  return node.props;
}
const control = (read, id) => find(read(), node => node.props.captureId === id || node.props.testID === id);
const movement = read => find(read(), node => node.type.name === 'MovementSheet');
const nav = read => find(read(), node => node.type === 'Nav');
const retry = read => find(read(), node => node.type === 'Notice').action.onPress;
const done = read => control(read, 'a-plan-done').onPress();
const stand = (read, type) => find(read(), node => node.type === type);
const picker = read => stand(read, 'MovementPicker');
const rows = read => nodes(read()).filter(node => node.type === 'PlanItemRow').map(node => node.props);
const present = (read, id) => nodes(read()).some(node => node.props.captureId === id || node.props.testID === id);
function edit(read, patch = {}) {
  control(read, 'a-plan-move-1').onPress();
  const sheet = movement(read); sheet.onSave({ ...sheet.editing.item, ...patch });
}
/** Picks a movement the way the screen is driven on iOS: the picker leaves, then the movement sheet opens. */
function pick(read, chosen) {
  picker(read).onPick(chosen); assert.equal(picker(read).visible, false);
  picker(read).onDismissed();
}
function add(read) {
  pick(read, exercise);
  const sheet = movement(read); sheet.onSave(sheet.editing.item);
}

test('unknown create keeps the original intent despite Done, stale sheet edits, picker and Back', async () => {
  const { read, calls } = fixture(null, { createPlan: async () => { throw unknown(); } });
  add(read); control(read, 'a-plan-move-1').onPress(); const staleSheet = movement(read);
  done(read); await drain();
  assert.equal(calls.create.length, 1);
  staleSheet.onSave({ ...staleSheet.editing.item, setTarget: 8 });
  control(read, 'a-plan-add').onPress(); nav(read).onBack(); done(read); await drain();
  assert.equal(calls.create.length, 1, 'A new command cannot replace unknown creation');
  assert.equal(calls.back, 0, 'Back cannot discard the retained command');
  assert.equal(movement(read).editing?.item.setTarget ?? calls.create[0][0].items[0].setTarget, 3);
  assert.equal(picker(read).visible, false);
});

test('pending edit freezes the submitted item body and blocks stale callbacks until it settles', async () => {
  const pending = deferred(); const { read, calls } = fixture(plan(), { editPlan: () => pending.promise });
  control(read, 'a-plan-move-1').onPress(); const sheet = movement(read);
  const submitted = { ...sheet.editing.item, repMax: 12 }; sheet.onSave(submitted);
  const oldDone = control(read, 'a-plan-done').onPress;
  oldDone(); oldDone(); submitted.repMax = 99;
  sheet.onRemove(submitted.id); nav(read).onBack();
  try {
    assert.equal(calls.edit.length, 1); assert.equal(calls.edit[0][1].items[0].repMax, 12);
    assert.equal(calls.back, 0); assert.ok(nodes(read()).some(node => node.props.testID === 'a-plan-move-1'));
  } finally { pending.resolve(plan({ revision: 5, items: [item({ repMax: 12 })] })); await drain(); }
  assert.equal(calls.saved.length, 1);
});

test('unknown create retains its same-key retry after later 422/500 rejection and then saves once', async () => {
  for (const rejection of [new ApiError(422, 'invalid_plan', 'Rejected'), new ApiError(500, 'server_error', 'Unavailable')]) {
    let attempts = 0;
    const { read, calls } = fixture(null, { createPlan: async fields => {
      if (++attempts === 1) throw unknown();
      if (attempts === 2) throw rejection;
      return plan({ ...fields, revision: 1 });
    } });
    add(read); done(read); await drain();
    const first = calls.create[0]; retry(read)(); await drain();
    assert.equal(typeof retry(read), 'function'); nav(read).onBack(); done(read); await drain();
    assert.equal(calls.back, 0); assert.equal(calls.create.length, 2);
    retry(read)(); await drain();
    assert.equal(calls.saved.length, 1); assert.equal(calls.create.length, 3);
    for (const request of calls.create) assert.deepEqual(request, first);
  }
});

test('edit stale readback retains local edits and requires explicit reconfirmation against latest revision', async () => {
  let attempts = 0;
  const { read, calls } = fixture(plan(), { editPlan: async (base, body) => {
    if (++attempts === 1) throw unknown();
    if (attempts === 2) throw new ApiError(409, 'stale_revision', 'Changed');
    return { ...base, ...body, revision: base.revision + 1 };
  } });
  edit(read, { repMax: 12 }); done(read); await drain(); retry(read)(); await drain();
  assert.equal(calls.read, 1); assert.equal(calls.saved.length, 0); assert.equal(calls.edit.length, 2);
  assert.match(rows(read)[0].meta.join(' '), /12/);
  done(read); await drain();
  assert.deepEqual(calls.edit.map(([base]) => base.revision), [4, 4, 8]);
  assert.deepEqual(calls.edit.map(([, body]) => body.items[0].repMax), [12, 12, 12]);
  assert.equal(calls.saved.length, 1);
});

test('definite first create failure releases intent for edited fields and a fresh key', async () => {
  let attempts = 0;
  const { read, calls } = fixture(null, { createPlan: async fields => {
    if (++attempts === 1) throw new ApiError(422, 'invalid_plan', 'Rejected');
    return plan({ ...fields, revision: 1 });
  } });
  add(read); done(read); await drain(); edit(read, { setTarget: 4 }); done(read); await drain();
  assert.equal(calls.create.length, 2); assert.notEqual(calls.create[0][1], calls.create[1][1]);
  assert.deepEqual(calls.create.map(([body]) => body.items[0].setTarget), [3, 4]); assert.equal(calls.saved.length, 1);
});

test('repeated unknown retry is single-flight and cannot be replaced through Done', async () => {
  const pending = deferred(); let attempts = 0;
  const { read, calls } = fixture(null, { createPlan: fields => ++attempts === 1 ? Promise.reject(unknown()) : pending.promise });
  add(read); done(read); await drain(); const again = retry(read); again(); again(); done(read); nav(read).onBack();
  try { assert.equal(calls.create.length, 2); assert.equal(calls.back, 0); }
  finally { pending.resolve(plan({ revision: 1 })); await drain(); }
  assert.equal(calls.saved.length, 1); assert.deepEqual(calls.create[1], calls.create[0]);
});

test('unknown edit with unavailable stale readback preserves the original retry and local draft', async () => {
  let attempts = 0;
  const { read, calls } = fixture(plan(), { editPlan: async () => {
    if (++attempts === 1) throw unknown();
    throw new ApiError(409, 'stale_revision', 'Changed');
  }, plans: async () => { throw new ApiError(0, 'network_unavailable', 'Offline'); } });
  edit(read, { repMax: 12 }); done(read); await drain(); retry(read)(); await drain();
  assert.equal(typeof retry(read), 'function'); nav(read).onBack(); done(read); await drain();
  assert.equal(calls.back, 0); assert.equal(calls.edit.length, 2); assert.equal(calls.saved.length, 0);
  assert.deepEqual(calls.edit[1], calls.edit[0]);
});

test('unmount discards late notifications and prevents stale Done or retry dispatch', async () => {
  const pending = deferred(); const { read, calls, unmount } = fixture(plan(), { editPlan: () => pending.promise });
  edit(read, { repMax: 12 }); const oldDone = control(read, 'a-plan-done').onPress;
  oldDone(); unmount(); pending.resolve(plan({ revision: 5 })); await drain(); oldDone(); await drain();
  assert.equal(calls.saved.length, 0); assert.equal(calls.edit.length, 1);
});

test('unchanged Done exits without sending a plan write', async () => {
  const { read, calls } = fixture(); done(read); await drain();
  assert.equal(calls.back, 1); assert.equal(calls.edit.length, 0); assert.equal(calls.create.length, 0);
});

function sourcePlan(id = 'source-plan') {
  const { minutes, ...base } = plan({ id });
  return { ...base, schema: 'form.source-prescription-plan/v1', origin: { kind: 'form-adaptation', id: 'synthetic-origin', revision: 'r1' },
    duration: { kind: 'estimated-range', minMinutes: 20, maxMinutes: 35 }, items: [{ id: 'source-item',
      native: { exercise_id: 'source-movement', movement_pattern: 'practice', role: 'practice', sets: 1, rest_seconds: 45 },
      registeredDomain: { exerciseId: 'domain-movement', variantId: 'variant:practice',
        identity: { repository: 'Synthetic/Source', revision: 'r1', path: 'native.json', sha256: 'a'.repeat(64), nativeId: 'source-movement' },
        registration: { id: 'synthetic-registration', revision: 'r1', digest: 'b'.repeat(64), bytes: 123 }, recordDigest: 'c'.repeat(64) },
      load: { kind: 'unspecified', basis: 'unknown' } }] };
}

test('closed mixed readback reconciles only the exact legacy plan without losing the submitted draft', async () => {
  let attempts = 0;
  const { read, calls } = fixture(plan(), {
    editPlan: async (base, body) => {
      if (++attempts === 1) throw new ApiError(409, 'stale_revision', 'Changed');
      return { ...base, ...body, revision: base.revision + 1 };
    }, plans: async () => ({ items: [sourcePlan(), plan({ revision: 8 })] }),
  });
  edit(read, { repMax: 12 }); done(read); await drain();
  assert.equal(calls.acquire, 1); assert.equal(calls.read, 1); assert.equal(calls.saved.length, 0);
  done(read); await drain();
  assert.deepEqual(calls.edit.map(([base]) => base.revision), [4, 8]);
  assert.equal(calls.saved[0].items[0].repMax, 12); assert.equal('schema' in calls.saved[0], false);
});

test('source replacement archived duplicate missing and malformed readbacks cannot settle an unknown legacy edit', async () => {
  const pages = [
    { items: [sourcePlan('plan-1')] }, { items: [plan({ archived: true })] }, { items: [plan(), plan()] },
    { items: [sourcePlan()] }, { items: [{ ...plan(), unexpected: true }] },
  ];
  for (const page of pages) {
    let attempts = 0;
    const { read, calls } = fixture(plan(), { plans: async () => page, editPlan: async () => {
      if (++attempts === 1) throw unknown();
      throw new ApiError(409, 'stale_revision', 'Changed');
    } });
    edit(read, { repMax: 12 }); done(read); await drain(); retry(read)(); await drain();
    assert.equal(calls.read, 1); assert.equal(calls.saved.length, 0); assert.equal(typeof retry(read), 'function');
    nav(read).onBack(); done(read); await drain(); assert.equal(calls.back, 0); assert.equal(calls.edit.length, 2);
    retry(read)(); await drain(); assert.deepEqual(calls.edit[2], calls.edit[0]);
  }
});

test('unmount during closed-port acquisition stops reconciliation before the read', async () => {
  const gate = deferred(), f = fixture(plan(), { acquire: () => gate.promise,
    editPlan: async () => { throw new ApiError(409, 'stale_revision', 'Changed'); } });
  try {
    edit(f.read, { repMax: 12 }); done(f.read); await drain();
    assert.equal(f.calls.edit.length, 1); assert.equal(f.calls.edit[0][1].items[0].repMax, 12);
    assert.equal(f.calls.acquire, 1); assert.equal(f.calls.read, 0); assert.equal(f.calls.back, 0);
  } finally { f.unmount(); gate.resolve(); await drain(); }
  assert.equal(f.calls.read, 0); assert.equal(f.calls.saved.length, 0); assert.equal(f.calls.unauthenticated, 0);
});

test('original auth loss before or during readback cannot promote a replacement revision', async () => {
  for (const duringRead of [false, true]) {
    const gate = deferred(), f = fixture(plan(), {
      editPlan: async () => {
        if (!duringRead) {
          assert.equal(f.calls.acquire, 0); assert.equal(f.calls.read, 0);
          f.expireAuth();
        }
        throw new ApiError(409, 'stale_revision', 'Changed');
      },
      plans: () => gate.promise,
    });
    try {
      edit(f.read, { repMax: 12 }); done(f.read); await drain();
      assert.equal(f.calls.edit.length, 1); assert.equal(f.calls.edit[0][1].items[0].repMax, 12);
      assert.equal(f.calls.back, 0); assert.equal(f.calls.acquire, duringRead ? 1 : 0);
      assert.equal(f.calls.read, duringRead ? 1 : 0); assert.equal(f.calls.saved.length, 0);
    } finally { f.expireAuth(); gate.resolve({ items: [plan({ revision: 99 })] }); await drain(); }
    assert.equal(f.calls.read, duringRead ? 1 : 0); assert.equal(f.calls.saved.length, 0);
    assert.equal(stand(f.read, 'PlanNameField').value, 'My plan');
  }
});

/* ---------------- the editor's draft: name, length, order, swap, discard ---------------- */

test('renaming sends only the trimmed name against the loaded revision', async () => {
  const { read, calls } = fixture();
  stand(read, 'PlanNameField').onChange('  Upper body  ');
  assert.equal(stand(read, 'PlanNameField').value, '  Upper body  ');
  done(read); await drain();
  assert.equal(calls.edit.length, 1); assert.equal(calls.edit[0][0].revision, 4);
  assert.deepEqual(calls.edit[0][1], { name: 'Upper body' });
  assert.equal(calls.saved.length, 1); assert.equal(calls.saved[0].name, 'Upper body');
});

test('changing the length sends only the length, and every changed field travels together', async () => {
  const only = fixture();
  stand(only.read, 'PlanLengthField').onChange(45); done(only.read); await drain();
  assert.deepEqual(only.calls.edit[0][1], { minutes: 45 });
  const all = fixture(twoItems());
  stand(all.read, 'PlanNameField').onChange('Push'); stand(all.read, 'PlanLengthField').onChange(20);
  rows(all.read)[1].onMove(0); done(all.read); await drain();
  assert.deepEqual(all.calls.edit[0][1], { name: 'Push', minutes: 20, items: [twoItems().items[1], twoItems().items[0]] });
});

test('a blank name is refused before anything is sent, shakes the field once per attempt, and clears when typed over', async () => {
  const { read, calls } = fixture();
  stand(read, 'PlanNameField').onChange('   '); done(read); await drain();
  assert.equal(calls.edit.length, 0);
  assert.equal(stand(read, 'PlanNameField').error, 'Give your plan a name.'); assert.equal(stand(read, 'PlanNameField').shakeKey, 1);
  done(read); assert.equal(stand(read, 'PlanNameField').shakeKey, 2);
  stand(read, 'PlanNameField').onChange('Legs'); assert.equal(stand(read, 'PlanNameField').error, null);
  done(read); await drain();
  assert.deepEqual(calls.edit[0][1], { name: 'Legs' });
});

test('Back asks before discarding changes and goes straight back when nothing changed', async () => {
  const clean = fixture(); nav(clean.read).onBack();
  assert.equal(clean.calls.back, 1); assert.equal(stand(clean.read, 'DiscardSheet').visible, false);

  const { read, calls } = fixture();
  stand(read, 'PlanNameField').onChange('Other'); nav(read).onBack();
  assert.equal(calls.back, 0); assert.equal(stand(read, 'DiscardSheet').visible, true); assert.equal(stand(read, 'DiscardSheet').planName, 'My plan');
  stand(read, 'DiscardSheet').onKeep();
  assert.equal(stand(read, 'DiscardSheet').visible, false); assert.equal(calls.back, 0);
  assert.equal(stand(read, 'PlanNameField').value, 'Other');
  nav(read).onBack(); stand(read, 'DiscardSheet').onDiscard();
  assert.equal(calls.back, 1); assert.equal(stand(read, 'DiscardSheet').visible, false); assert.equal(calls.edit.length, 0);

  const undone = fixture();
  stand(undone.read, 'PlanNameField').onChange('Other'); stand(undone.read, 'PlanNameField').onChange('My plan'); nav(undone.read).onBack();
  assert.equal(undone.calls.back, 1, 'Typing the name back is no change');
});

test('a new plan with no movement leaves without asking, and one with a movement asks', async () => {
  const empty = fixture(null);
  assert.equal(picker(empty.read).visible, true); assert.equal(picker(empty.read).mode, 'add');
  picker(empty.read).onClose();
  assert.equal(empty.calls.back, 1); assert.equal(stand(empty.read, 'DiscardSheet').visible, false);

  const { read, calls } = fixture(null);
  add(read); nav(read).onBack();
  assert.equal(calls.back, 0); assert.equal(stand(read, 'DiscardSheet').visible, true); assert.equal(stand(read, 'DiscardSheet').planName, 'New plan');
});

test('a new plan is created with its name, length and movements, trimmed and in the order shown', async () => {
  const { read, calls } = fixture(null);
  assert.equal(stand(read, 'PlanNameField').value, 'New plan'); assert.equal(stand(read, 'PlanLengthField').minutes, 30);
  add(read); stand(read, 'PlanNameField').onChange(' Push day '); stand(read, 'PlanLengthField').onChange(45);
  done(read); await drain();
  assert.equal(calls.create.length, 1);
  assert.equal(calls.create[0][0].name, 'Push day'); assert.equal(calls.create[0][0].minutes, 45);
  assert.deepEqual(calls.create[0][0].items.map(i => i.exerciseId), ['goblet-squat']);
  assert.equal(calls.saved.length, 1);
});

test('a plan with no movement says why it cannot be saved and Done stays off', async () => {
  const { read } = fixture();
  assert.equal(present(read, 'a-plan-needs-movement'), false);
  control(read, 'a-plan-move-1').onPress(); const sheet = movement(read); sheet.onRemove(sheet.editing.item.id);
  assert.equal(present(read, 'a-plan-needs-movement'), true); assert.equal(rows(read).length, 0);
  assert.equal(control(read, 'a-plan-done').disabled, true);
});

test('reordering is offered from two movements, moves rows in the draft, and sends the new order', async () => {
  const one = fixture(); assert.equal(present(one.read, 'a-plan-reorder'), false);
  const { read, calls } = fixture(twoItems());
  assert.equal(control(read, 'a-plan-reorder').label, 'Reorder'); assert.equal(rows(read)[0].reordering, false);
  control(read, 'a-plan-reorder').onPress();
  assert.equal(control(read, 'a-plan-reorder').label, 'Done'); assert.equal(rows(read).every(row => row.reordering), true);
  rows(read)[1].onMove(0);
  assert.deepEqual(rows(read).map(row => row.item.id), ['item-2', 'item-1']);
  assert.deepEqual(rows(read).map(row => [row.index, row.testID]), [[0, 'a-plan-move-1'], [1, 'a-plan-move-2']]);
  done(read); await drain();
  assert.deepEqual(calls.edit[0][1], { items: [twoItems().items[1], twoItems().items[0]] });
});

test('moving a row back to where it was is no change', async () => {
  const { read, calls } = fixture(twoItems());
  rows(read)[0].onMove(1); rows(read)[0].onMove(1);
  assert.deepEqual(rows(read).map(row => row.item.id), ['item-1', 'item-2']);
  nav(read).onBack(); assert.equal(calls.back, 1);
});

test('swapping closes the movement sheet, waits for it to leave on iOS, then asks for a replacement', async () => {
  const { read, calls } = fixture(twoItems());
  control(read, 'a-plan-move-1').onPress(); const sheet = movement(read);
  sheet.onSwap({ ...sheet.editing.item, repMax: 12 });
  assert.equal(movement(read).editing, null); assert.equal(picker(read).visible, false);
  movement(read).onDismissed();
  const open = picker(read);
  assert.equal(open.visible, true); assert.equal(open.mode, 'swap');
  assert.equal(open.currentExerciseId, 'goblet-squat'); assert.equal(open.swapName, 'Goblet squat');
  assert.deepEqual([...open.planExerciseIds].sort(), ['bench-press', 'goblet-squat']);

  open.onPick(barbellRow);
  assert.equal(picker(read).visible, false); assert.equal(movement(read).editing, null);
  picker(read).onDismissed();
  const next = movement(read).editing;
  assert.equal(next.swapOf, 'item-1'); assert.equal(next.isNew, false);
  assert.equal(next.item.exerciseId, 'barbell-row'); assert.notEqual(next.item.id, 'item-1');
  assert.deepEqual([next.item.setTarget, next.item.repMin, next.item.repMax], [3, 8, 12], 'Sets and the edited reps carry over');
  assert.equal(next.item.targetKg, 0, 'A weight for one movement is not carried to another');
  assert.equal(movement(read).name, 'Barbell row');
  assert.equal(rows(read)[0].item.id, 'item-1', 'Nothing changes in the plan until the swap is saved');
  assert.equal(calls.edit.length, 0);
});

test('saving a swap replaces the movement in its position and sends it with Done; closing the sheet cancels', async () => {
  const cancelled = fixture(twoItems());
  control(cancelled.read, 'a-plan-move-1').onPress(); movement(cancelled.read).onSwap(movement(cancelled.read).editing.item);
  movement(cancelled.read).onDismissed(); pick(cancelled.read, barbellRow);
  movement(cancelled.read).onClose();
  assert.equal(movement(cancelled.read).editing, null);
  assert.deepEqual(rows(cancelled.read).map(row => row.item.exerciseId), ['goblet-squat', 'bench-press']);
  nav(cancelled.read).onBack(); assert.equal(cancelled.calls.back, 1, 'A cancelled swap leaves the plan unchanged');

  const { read, calls } = fixture(twoItems());
  control(read, 'a-plan-move-1').onPress(); movement(read).onSwap(movement(read).editing.item);
  movement(read).onDismissed(); pick(read, barbellRow);
  const sheet = movement(read); sheet.onSave({ ...sheet.editing.item, targetKg: 55 });
  assert.deepEqual(rows(read).map(row => row.item.exerciseId), ['barbell-row', 'bench-press']);
  assert.equal(rows(read)[0].item.targetKg, 55);
  done(read); await drain();
  assert.equal(calls.edit.length, 1); assert.equal(calls.edit[0][1].items[0].exerciseId, 'barbell-row');
  assert.equal(calls.edit[0][1].items[0].targetKg, 55); assert.equal(calls.edit[0][1].items[1].id, 'item-2');
  assert.deepEqual(Object.keys(calls.edit[0][1]), ['items']);
});

test('adding to an existing plan opens the picker, then the movement sheet, and appends on Add to plan', async () => {
  const { read, calls } = fixture(twoItems());
  control(read, 'a-plan-add').onPress(); assert.equal(picker(read).visible, true); assert.equal(picker(read).mode, 'add');
  assert.equal(picker(read).currentExerciseId, null);
  pick(read, barbellRow);
  assert.equal(movement(read).editing.isNew, true); assert.equal(movement(read).editing.item.exerciseId, 'barbell-row');
  assert.deepEqual([movement(read).editing.item.setTarget, movement(read).editing.item.repMin, movement(read).editing.item.repMax], [3, 8, 10]);
  const sheet = movement(read); sheet.onSave(sheet.editing.item);
  assert.deepEqual(rows(read).map(row => row.item.exerciseId), ['goblet-squat', 'bench-press', 'barbell-row']);
  done(read); await drain();
  assert.equal(calls.edit[0][1].items.length, 3); assert.equal(calls.saved.length, 1);
});

test('closing the picker adds nothing; closing it on a plan that has movements does not leave', async () => {
  const { read, calls } = fixture();
  control(read, 'a-plan-add').onPress(); picker(read).onClose();
  assert.equal(picker(read).visible, false); assert.equal(calls.back, 0); assert.equal(rows(read).length, 1);
});

test('on Android the next sheet opens at once because there is no dismissal to wait for', async () => {
  const { read } = fixture(twoItems(), { platform: 'android' });
  control(read, 'a-plan-move-1').onPress(); movement(read).onSwap(movement(read).editing.item);
  assert.equal(picker(read).visible, true); assert.equal(picker(read).mode, 'swap');
  picker(read).onPick(barbellRow);
  assert.equal(picker(read).visible, false); assert.equal(movement(read).editing.swapOf, 'item-1');
});

test('the name and length are locked while a save is in flight, and late edits are ignored', async () => {
  const gate = deferred(); const { read, calls } = fixture(plan(), { editPlan: () => gate.promise });
  stand(read, 'PlanNameField').onChange('Upper body'); const lateName = stand(read, 'PlanNameField').onChange;
  const lateLength = stand(read, 'PlanLengthField').onChange;
  done(read);
  try {
    assert.equal(stand(read, 'PlanNameField').editable, false); assert.equal(stand(read, 'PlanLengthField').disabled, true);
    lateName('Changed after Done'); lateLength(60);
    assert.equal(stand(read, 'PlanNameField').value, 'Upper body'); assert.equal(stand(read, 'PlanLengthField').minutes, 30);
    assert.equal(control(read, 'a-plan-add').disabled, true);
    assert.deepEqual(calls.edit[0][1], { name: 'Upper body' });
  } finally { gate.resolve(plan({ revision: 5, name: 'Upper body' })); await drain(); }
  assert.equal(calls.saved.length, 1);
});

test('a stale answer to a rename keeps the typed name and saves it against the latest revision', async () => {
  let attempts = 0;
  const { read, calls } = fixture(plan(), { editPlan: async (base, body) => {
    if (++attempts === 1) throw new ApiError(409, 'stale_revision', 'Changed');
    return { ...base, ...body, revision: base.revision + 1 };
  } });
  stand(read, 'PlanNameField').onChange('Upper body'); done(read); await drain();
  assert.equal(calls.saved.length, 0); assert.equal(stand(read, 'PlanNameField').value, 'Upper body');
  assert.equal(find(read(), node => node.type === 'Notice').kind, 'info');
  done(read); await drain();
  assert.deepEqual(calls.edit.map(([base]) => base.revision), [4, 8]);
  assert.deepEqual(calls.edit.map(([, body]) => body), [{ name: 'Upper body' }, { name: 'Upper body' }]);
  assert.equal(calls.saved.length, 1);
});

/* ---------------- FPL-13: removal with Undo, what a discard loses, and taking the latest version ---------------- */

const threeItems = () => plan({ items: [item(), item({ id: 'item-2', exerciseId: 'bench-press' }), item({ id: 'item-3', exerciseId: 'barbell-row' })] });
const undoNotice = read => find(read(), node => node.type === 'Notice' && node.props.captureId === 'a-plan-removed');

test('a row’s Remove takes the movement out of the draft, and Undo puts it back in its place', async () => {
  const { read, calls } = fixture(threeItems());
  rows(read)[1].onRemove();
  assert.deepEqual(rows(read).map(row => row.item.id), ['item-1', 'item-3']);
  assert.equal(undoNotice(read).text, 'Removed Bench press.');
  undoNotice(read).action.onPress();
  assert.deepEqual(rows(read).map(row => row.item.id), ['item-1', 'item-2', 'item-3']);
  assert.equal(present(read, 'a-plan-removed'), false);
  nav(read).onBack();
  assert.equal(calls.back, 1, 'A removal that was undone is no change');

  // Rows moved in between: the movement returns to the position it was removed from.
  const moved = fixture(threeItems());
  rows(moved.read)[1].onRemove(); rows(moved.read)[0].onMove(1);
  assert.deepEqual(rows(moved.read).map(row => row.item.id), ['item-3', 'item-1']);
  undoNotice(moved.read).action.onPress();
  assert.deepEqual(rows(moved.read).map(row => row.item.id), ['item-3', 'item-2', 'item-1']);
});

test('the sheet’s Remove offers the same Undo, and a second removal replaces the first', async () => {
  const { read } = fixture(threeItems());
  control(read, 'a-plan-move-1').onPress(); const sheet = movement(read); sheet.onRemove(sheet.editing.item.id);
  assert.equal(movement(read).editing, null);
  assert.equal(undoNotice(read).text, 'Removed Goblet squat.');
  rows(read)[0].onRemove();
  assert.equal(undoNotice(read).text, 'Removed Bench press.');
  undoNotice(read).action.onPress();
  assert.deepEqual(rows(read).map(row => row.item.id), ['item-2', 'item-3']);
});

test('Done takes the Undo away, and removal is locked while the save is in flight', async () => {
  const gate = deferred(); const { read, calls } = fixture(twoItems(), { editPlan: () => gate.promise });
  rows(read)[0].onRemove(); const lateUndo = undoNotice(read).action.onPress;
  done(read);
  try {
    assert.equal(present(read, 'a-plan-removed'), false);
    rows(read)[0].onRemove(); lateUndo();
    assert.deepEqual(rows(read).map(row => row.item.id), ['item-2']);
    assert.deepEqual(calls.edit[0][1].items.map(entry => entry.id), ['item-2']);
  } finally { gate.resolve(plan({ revision: 5, items: [twoItems().items[1]] })); await drain(); }
  assert.equal(calls.saved.length, 1);
});

test('the discard prompt carries what would be lost and keeps its words while it leaves', async () => {
  const { read } = fixture(twoItems());
  stand(read, 'PlanLengthField').onChange(45); rows(read)[1].onMove(0); nav(read).onBack();
  const sheet = stand(read, 'DiscardSheet');
  assert.equal(sheet.reason, 'leave');
  assert.deepEqual(sheet.changes, ['Length changed to 45 min', 'Order changed']);
  sheet.onKeep();
  assert.equal(stand(read, 'DiscardSheet').visible, false);
  assert.deepEqual(stand(read, 'DiscardSheet').changes, ['Length changed to 45 min', 'Order changed']);
});

test('after a conflict the draft stays; Use latest asks first, then shows the latest version as saved', async () => {
  const { read, calls } = fixture(plan(), {
    editPlan: async () => { throw new ApiError(409, 'stale_revision', 'Changed'); },
    plans: async () => ({ items: [plan({ revision: 8, name: 'Remote', minutes: 45 })] }),
  });
  stand(read, 'PlanNameField').onChange('Upper body'); done(read); await drain();
  const notice = find(read(), node => node.type === 'Notice');
  assert.equal(notice.kind, 'info'); assert.equal(notice.action.label, 'Use latest instead');
  assert.match(notice.text, /Your edits are still here/);
  notice.action.onPress();
  assert.equal(stand(read, 'DiscardSheet').visible, true); assert.equal(stand(read, 'DiscardSheet').reason, 'latest');
  assert.deepEqual(stand(read, 'DiscardSheet').changes, ['Name changed to “Upper body”']);
  stand(read, 'DiscardSheet').onKeep();
  assert.equal(stand(read, 'PlanNameField').value, 'Upper body');
  find(read(), node => node.type === 'Notice').action.onPress(); stand(read, 'DiscardSheet').onDiscard();
  assert.equal(stand(read, 'PlanNameField').value, 'Remote'); assert.equal(stand(read, 'PlanLengthField').minutes, 30 + 15);
  assert.equal(nodes(read()).some(node => node.type === 'Notice'), false);
  assert.equal(calls.back, 0, 'Taking the latest version stays in the editor');
  nav(read).onBack(); assert.equal(calls.back, 1, 'The latest version is no change');
  assert.equal(calls.edit.length, 1); assert.equal(calls.saved.length, 0);
});

test('Use latest is not offered while an unconfirmed save waits, and cannot discard a pending command', async () => {
  let attempts = 0;
  const { read, calls } = fixture(plan(), { editPlan: async () => {
    if (++attempts === 1) throw unknown();
    throw new ApiError(409, 'stale_revision', 'Changed');
  }, plans: async () => ({ items: [plan({ revision: 8 })] }) });
  stand(read, 'PlanNameField').onChange('Upper body'); done(read); await drain();
  const notice = find(read(), node => node.type === 'Notice');
  assert.equal(notice.kind, 'error'); assert.equal(notice.action.label, 'Try again');
  nav(read).onBack(); assert.equal(stand(read, 'DiscardSheet').visible, false, 'Back cannot discard a retained command');
  retry(read)(); await drain();
  // The retried edit met the newer version; the command was released before Use latest is offered.
  assert.equal(find(read(), node => node.type === 'Notice').action.label, 'Use latest instead');
  assert.equal(calls.edit.length, 2);
});
