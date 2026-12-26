import test from 'node:test';
import assert from 'node:assert/strict';
import { computePlanDiff, mountCoachView } from '../live/browser/coach/index.mjs';
import { createTransport } from '../live/browser/transport.mjs';
import { createBrowserMicOwner } from '../public/voice/mic-owner.mjs';

const item = id => ({ id, exerciseId: 'exercise-' + id, setTarget: 3, repMin: 8, repMax: 10, targetKg: 20 });
const plan = { id: 'p', name: 'Full body', revision: 4, minutes: 40, items: ['a','b','c','d'].map(item) };
const proposal = { planId: 'p', expectedPlanRevision: 4, proposalId: 'proposal', why: 'Time',
  kept: ['invented'], changed: ['invented'], operations: [{ kind: 'update_minutes', minutes: 25 }],
  previewItems: plan.items };
const turn = { message: 'Shorter', inputMode: 'text', reply: 'Here you go', proposal };
const tick = () => new Promise(resolve => setImmediate(resolve));

test('diff ignores prose, distinguishes relative moves from shifts and includes target changes', () => {
  const diff = computePlanDiff(plan, { ...proposal, previewItems: [
    item('a'), { ...item('c'), setTarget: 2 }, item('b'), item('e'),
  ] });
  assert.deepEqual(diff.kept, [item('a')]);
  assert.deepEqual(diff.removed, [item('d')]);
  assert.deepEqual(diff.added, [item('e')]);
  assert.deepEqual(diff.reordered.map(({ from, to }) => [from, to]), [[2,1],[1,2]]);
  assert.deepEqual(diff.changed, [{ before: item('c'), after: { ...item('c'), setTarget: 2 }, fields: ['setTarget'] }]);
  assert.equal(diff.minutesDelta, -15);
  assert.deepEqual(computePlanDiff(plan, { operations: [{ kind: 'remove_item', itemId: 'a' }] }).reordered, []);
});

// Minimal DOM port. Any HTML parsing sink fails the test.
class Element {
  children = [];
  dataset = {};
  value = '';
  constructor(tag, doc) { this.tag = tag; this.ownerDocument = doc; }
  set innerHTML(_) { throw new Error('unsafe markup'); }
  setAttribute(key, value) { this[key] = value; }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  remove() { this.parent.children = this.parent.children.filter(n => n !== this); }
  focus() { this.ownerDocument.activeElement = this; }
  all() { return [this, ...this.children.flatMap(child => child.all())]; }
  querySelector() { return this.all().find(n => n.textContent === 'Undo'); }
}
async function mount({ items = [turn], initialPlan = plan, respond, page = new EventTarget(), config, capabilities,
  workoutInProgress, changes = [], transport: client, micOwner } = {}) {
  const doc = new EventTarget();
  doc.defaultView = page;
  doc.createElement = tag => new Element(tag, doc);
  const root = doc.createElement('main'), calls = [], updates = [];
  const transport = async (path, options) => {
    calls.push({ path, ...options });
    if (client) return client(path, options);
    if (path.startsWith('/v1/coach/history')) return { items, changes };
    return respond(path, options);
  };
  const view = mountCoachView(root, { transport, micOwner, plans: [initialPlan], selectedPlanId: initialPlan.id, uiConfig: { coach: config },
    capabilities, workoutInProgress, onPlanUpdated: value => updates.push(value) });
  await tick();
  const find = text => root.all().find(node => node.textContent === text);
  return { ...view, calls, updates, root, find, page, doc, input: root.all().find(node => node.tag === 'textarea'),
    click: async text => { const node = find(text); assert.ok(node, text); assert.ok(!node.disabled);
      await node.onclick({ detail: 0 }); await tick(); } };
}
test('safety hold supersedes proposals and untrusted strings stay literal', async () => {
  const text = '<img src=x onerror=alert(1)>';
  const f = await mount({ items: [{ ...turn, safetyHold: true, reply: text, message: text }, turn] });
  assert.ok(f.find('Safety hold'));
  assert.equal(f.root.all().filter(n => n.textContent === text).length, 2);
  assert.equal(f.find('Apply to plan'), undefined);
  assert.equal(f.find('Why'), undefined);
  f.destroy();
});
test('a new reply enables Apply without reloading history, unless a workout is active', async () => {
  for (const workoutInProgress of [false, true]) {
    const f = await mount({ items: [], respond: () => turn, workoutInProgress });
    f.input.value = turn.message;
    await f.click('Send');
    assert.equal(f.find('Apply to plan').disabled, workoutInProgress);
    f.destroy();
  }
});
test('explicit Apply and Undo use separate keys, pinned revisions and authoritative returned plans', async () => {
  const f = await mount({ respond: path => {
    const undo = path.endsWith('/undo'), revision = undo ? 6 : 5;
    return { changeId: 'edit', planId: 'p', toRevision: revision, fromRevision: revision - 1,
      plan: { ...plan, revision, minutes: undo ? 40 : 25 } };
  } });
  assert.ok(f.find('40 → 25 minutes'));
  assert.ok(!f.find('invented'));
  await f.click('Apply to plan');
  assert.ok(f.find('Applied · Revision 5'));
  assert.equal(f.doc.activeElement, f.find('Undo'));
  await f.click('Undo');
  assert.ok(f.find('Undone · Revision 6'));
  assert.deepEqual(f.updates.map(p => [p.minutes, p.revision]), [[25,5],[40,6]]);
  const [, apply, undo] = f.calls;
  assert.equal(apply.path, '/v1/plans/p/edits');
  assert.deepEqual(apply.body, { expectedRevision: 4, proposalId: 'proposal', operations: proposal.operations });
  assert.equal(undo.path, '/v1/plans/p/edits/edit/undo');
  assert.deepEqual(undo.body, { expectedRevision: 5 });
  assert.ok(apply.headers['Idempotency-Key']);
  assert.notEqual(apply.headers['Idempotency-Key'], undo.headers['Idempotency-Key']);
  f.destroy();
});
test('earlier messages use their page of changes for Applied and Undone labels', async () => {
  const earlier = proposalId => ({ ...turn, proposal: { ...proposal, proposalId } });
  const f = await mount({ transport: path => path.endsWith('&before=cursor') ? {
    items: [earlier('older'), earlier('oldest')],
    changes: [{ proposalId: 'older', toRevision: 3 }, { proposalId: 'oldest', toRevision: 2, undoneAt: 'earlier' }],
  } : { items: [turn], changes: [], nextBefore: 'cursor' } });
  await f.click('Earlier messages');
  assert.ok(f.find('Applied'));
  assert.ok(f.find('Undone'));
  assert.ok(!f.find('Replaced'));
  f.destroy();
});
test('history restores Undo and a 409 blocks overwriting newer edits', async () => {
  const f = await mount({ changes: [{ proposalId: 'proposal', toRevision: 4, changeId: 'c' }],
    respond() { throw Object.assign(new Error(), { status: 409, code: 'plan_changed_since_coach_edit' }); } });
  await f.click('Undo');
  assert.ok(f.root.all().some(n => n.textContent?.includes('overwrite newer edits')));
  assert.ok(!f.find('Undo'));
  assert.equal(f.updates.length, 0);
  f.destroy();
});
test('Undo cannot be retried when the original exercise is retired', async () => {
  const f = await mount({ initialPlan: { ...plan, revision: 5 },
    changes: [{ proposalId: 'proposal', toRevision: 5, changeId: 'c' }],
    respond() { throw Object.assign(new Error(), { status: 422, code: 'exercise_retired' }); } });
  await f.click('Undo');
  assert.ok(f.root.all().some(n => n.textContent?.includes('retired')));
  assert.ok(!f.find('Undo'));
  assert.deepEqual(f.updates, []);
  f.destroy();
});

test('a lost Undo replay publishes only the authoritative newer plan', async () => {
  const keys = [], current = { ...plan, revision: 7, minutes: 55 };
  const f = await mount({ initialPlan: { ...plan, revision: 5 },
    changes: [{ proposalId: 'proposal', toRevision: 5, changeId: 'c' }],
    respond(path, options) {
      if (path === '/v1/plans/p') return current;
      assert.equal(path, '/v1/plans/p/edits/c/undo');
      keys.push(options.headers['Idempotency-Key']);
      if (keys.length === 1) throw new Error('lost');
      return { plan: { ...plan, revision: 6 }, changeId: 'c', toRevision: 6 };
    } });
  await f.click('Undo');
  assert.deepEqual(f.updates, []);
  await f.click('Undo');
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
  assert.deepEqual(f.updates, [current]);
  assert.ok(f.find('Undone · Revision 6'));
  assert.ok(f.root.all().some(n => n.textContent?.includes('55 min · Revision 7')));
  f.destroy();
});

test('browser voice requires consent, supports manual review and teardown, never auto-sends or edits', async () => {
  const page = new EventTarget();
  let recognition, aborts = 0, cancelled = 0;
  page.webkitSpeechRecognition = class {
    start() { recognition = this; }
    abort() { aborts++; }
  };
  page.SpeechSynthesisUtterance = class {};
  page.speechSynthesis = { speak() {}, cancel() { cancelled++; } };
  const f = await mount({ page, items: [], config: { inputDefault: 'voice', showQuickChips: false },
    respond: () => turn });
  assert.equal(f.doc.activeElement, f.find('Talk'));
  assert.ok(!f.find('Swap an exercise'));
  await f.click('Hands-free');
  assert.equal(recognition, undefined);
  await f.click('Use voice');
  assert.ok(recognition.continuous && recognition.interimResults);
  recognition.onresult({ results: [[{ transcript: 'Shorter' }]] });
  assert.equal(f.input.value, 'Shorter');
  await f.click('Stop');
  assert.equal(f.calls.length, 1);
  f.input.value = 'Make it shorter';
  f.input.oninput();
  f.root.all().find(n => n.type === 'checkbox').checked = true;
  await f.click('Send');
  assert.deepEqual(f.calls[1].body, { message: 'Make it shorter', inputMode: 'voice', planId: 'p' });
  assert.equal(f.calls.length, 2);
  await f.click('Talk');
  assert.equal(cancelled, 1);
  f.destroy();
  assert.equal(aborts, 2);
  assert.equal(f.root.children.length, 0);
});

test('history 401 stops recording synchronously, releases the mic and ignores late recognition', async t => {
  const page = new EventTarget(), history = Promise.withResolvers();
  let recognition, stops = 0, aborts = 0, atExpiry;
  const track = { kind: 'audio', stop() { stops++; } };
  const mediaDevices = { getUserMedia: async () => ({ getTracks: () => [track] }) };
  const micOwner = createBrowserMicOwner({ mediaDevices, secureContext: true });
  page.navigator = { mediaDevices };
  page.SpeechRecognition = class {
    start() { recognition = this; }
    abort() { aborts++; }
  };
  const transport = createTransport({ page, fetchImpl: () => history.promise });
  const f = await mount({ page, transport, micOwner });
  t.after(f.destroy);
  const more = f.find('Earlier messages');
  await f.click('Talk');
  await f.click('Use voice');
  assert.ok(f.find('Listening'));
  assert.equal(micOwner.snapshot().status, 'granted');
  page.addEventListener('sessionexpired', () => {
    atExpiry = [stops, aborts, f.calls[0].signal.aborted, f.root.children.length];
  });
  history.resolve(new Response('not JSON', { status: 401 }));
  await tick();
  assert.deepEqual(atExpiry, [1, 1, true, 0]);
  assert.equal(micOwner.snapshot().status, 'released');
  assert.equal(more.hidden, true);
  recognition.onresult({ results: [[{ transcript: 'stale' }]] });
  recognition.onend();
  assert.equal(f.input.value, '');
  assert.equal(f.calls.length, 1);
});

test('another authenticated 401 silences a spoken Coach reply before reading the response', async t => {
  const page = new EventTarget(), order = [];
  let utterance;
  page.SpeechSynthesisUtterance = class {};
  page.speechSynthesis = { speak(value) { utterance = value; }, cancel() { order.push('cancel'); } };
  const transport = createTransport({ page, fetchImpl: async path => {
    if (path.startsWith('/v1/coach/history')) return Response.json({ items: [] });
    if (path === '/v1/coach/turn') return Response.json(turn);
    const response = new Response(null, { status: 401 });
    response.json = async () => { order.push('body'); return {}; };
    return response;
  } });
  const f = await mount({ page, transport });
  t.after(f.destroy);
  f.root.all().find(n => n.type === 'checkbox').checked = true;
  f.input.value = 'Shorter';
  await f.click('Send');
  assert.ok(utterance);
  await assert.rejects(transport.get('/v1/stats'), { status: 401 });
  utterance.onend();
  assert.deepEqual(order, ['cancel', 'body']);
  assert.equal(f.root.children.length, 0);
});

for (const uncertain of [false, true]) {
  test('server WAV upload is single-use, ' + (uncertain ? 'unknown outcome is never retried' : 'transcript stays editable'), async () => {
    const page = new EventTarget();
    let port, stops = 0, closes = 0;
    page.navigator = { mediaDevices: { getUserMedia: async () => ({
      getTracks: () => [{ kind: 'audio', stop() { stops++; } }],
    }) } };
    page.AudioContext = class {
      sampleRate = 48000;
      audioWorklet = { addModule: async () => {} };
      createMediaStreamSource() { return { connect() {} }; }
      async close() { closes++; }
    };
    page.AudioWorkletNode = class {
      port = port = {};
      connect() {}
    };
    const f = await mount({ page, items: [], capabilities: { transcription: { grok: { status: 'configured_unverified' } } },
      respond() {
        if (uncertain) throw new Error('Disconnected');
        return { status: 'succeeded', text: 'Remove a set' };
      } });
    await f.click('Talk');
    for (let i = 0; !port && i < 100; i++) await new Promise(resolve => setTimeout(resolve, 2));
    port.onmessage({ data: Float32Array.of(1,1,1) });
    await f.click('Stop');
    const upload = f.calls[1];
    assert.equal(upload.path, '/v1/transcriptions');
    assert.equal(upload.headers['Content-Type'], 'audio/wav');
    assert.ok(upload.headers['Idempotency-Key']);
    assert.equal(upload.body.byteLength, 46);
    assert.equal(f.input.value, uncertain ? '' : 'Remove a set');
    if (uncertain) assert.ok(f.root.all().some(n => n.textContent?.includes("won't be sent again")));
    f.destroy();
    assert.equal(stops, 1);
    assert.equal(closes, 1);
    assert.equal(f.calls.length, 2);
  });
}

test('ambiguous save retries only on user action with the same key', async () => {
  const f = await mount({ respond() { throw new Error('Disconnected'); } });
  await f.click('Apply to plan');
  assert.equal(f.calls.filter(c => c.method === 'POST').length, 1);
  await f.click('Apply to plan');
  const writes = f.calls.filter(c => c.method === 'POST');
  assert.equal(writes.length, 2);
  assert.equal(writes[0].headers['Idempotency-Key'], writes[1].headers['Idempotency-Key']);
  f.destroy();
});
test('retrying a lost Apply shows the newer server plan and never offers stale Undo', async () => {
  const initialPlan = { ...plan, revision: 1 };
  const receipt = { changeId: 'edit', planId: plan.id, fromRevision: 1, toRevision: 2,
    plan: { ...initialPlan, revision: 2, minutes: 25 } };
  let current = initialPlan;
  const f = await mount({ initialPlan, items: [{ ...turn, proposal: { ...proposal, expectedPlanRevision: 1 } }],
    respond(path) {
      if (path === '/v1/plans/p/edits') {
        if (current === initialPlan) {
          current = receipt.plan;
          throw new Error('Lost response');
        }
        return receipt;
      }
      if (path !== '/v1/plans/p' || current === receipt.plan) throw new Error('Offline');
      return current;
    } });
  await f.click('Apply to plan');
  assert.equal(current.revision, 2);
  assert.deepEqual(f.updates, []);
  current = { ...current, revision: 3, minutes: 55 };
  await f.click('Apply to plan');
  const writes = f.calls.filter(c => c.method === 'POST');
  assert.equal(writes[0].headers['Idempotency-Key'], writes[1].headers['Idempotency-Key']);
  assert.deepEqual(f.updates, [current]);
  assert.ok(f.find('Full body · 55 min · Revision 3 · 4 exercises'));
  assert.ok(f.find('Applied · Revision 2'));
  assert.ok(f.root.all().some(n => n.textContent?.includes('newer edits')));
  assert.ok(!f.find('Undo'));
  f.destroy();
});
test('a replay with no current plan stays retryable until the applied revision is confirmed', async () => {
  const applied = { ...plan, minutes: 25, revision: 5 };
  let writes = 0;
  const f = await mount({ respond(path) {
    if (path === '/v1/plans/p/edits') {
      if (++writes === 1) throw new Error('Lost response');
      return { changeId: 'edit', planId: plan.id, fromRevision: 4, toRevision: 5, plan: applied };
    }
    if (writes < 3) throw new Error('Offline');
    return applied;
  } });
  await f.click('Apply to plan');
  await f.click('Apply to plan');
  assert.deepEqual(f.updates, []);
  assert.ok(!f.find('Undo'));
  await f.click('Apply to plan');
  const keys = f.calls.filter(c => c.method === 'POST').map(c => c.headers['Idempotency-Key']);
  assert.equal(new Set(keys).size, 1);
  assert.deepEqual(f.updates, [applied]);
  assert.ok(f.find('Undo'));
  f.destroy();
});
test('permission denial preserves typed draft and text sending', async () => {
  const page = new EventTarget();
  page.SpeechRecognition = class {
    start() { this.onerror({ error: 'not-allowed' }); }
    abort() {}
  };
  const f = await mount({ page, respond: () => turn });
  f.input.value = 'Keep this draft';
  await f.click('Talk');
  await f.click('Use voice');
  assert.ok(f.root.all().some(n => n.textContent?.includes('Microphone is blocked')));
  assert.equal(f.input.value, 'Keep this draft');
  await f.click('Send');
  assert.equal(f.calls[1].body.inputMode, 'text');
  f.destroy();
});
