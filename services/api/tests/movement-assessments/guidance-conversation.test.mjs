import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvedCheckIn } from '../../../../apps/form/src/features/movement/guidance/resolution.ts';
import { resolveConversation } from '../../src/planning/adaptive/conversation.ts';
import { adaptiveRequestSchema } from '../../src/planning/adaptive/contracts.ts';

test('guidance agrees with API check-in resolution without external history or preflight', () => {
  const now = Date.parse('2026-01-02T12:00:00Z');
  const snapshot = { now: new Date(now).toISOString(), constraints: null, feedback: null };
  const facts = [
    ...['none', 'uncertain', 'familiar_stable_soreness', 'new_or_unusual'].map(value => ({ kind: 'symptoms', value })),
    { kind: 'minutes', value: 0 }, { kind: 'minutes', value: 20 },
    { kind: 'equipment', value: ['a', 'b'] }, { kind: 'equipment', value: ['b', 'a'] },
  ];
  const turn = (id, delta, source, answers) => ({ id, at: new Date(now + delta).toISOString(), source, facts: answers });
  let count = 0;
  let admitted = 0;
  function compare(turns) {
    const request = adaptiveRequestSchema.parse({ planId: 'plan', expectedRevision: 1, turns });
    const ready = resolveConversation(request, snapshot).status === 'ready';
    assert.equal(resolvedCheckIn(request, now), ready, JSON.stringify(turns));
    count++;
    if (ready) admitted++;
  }
  for (const a of facts) for (const b of facts) {
    for (const source of ['user', 'suggestion']) for (const corrects of [undefined, 'a', 'missing']) {
      const first = { ...a, id: 'a' };
      const second = { ...b, id: 'b', corrects };
      compare([turn('one', 0, source, [first, second])]);
      for (const delta of [-86_400_000, -86_399_999, -1, 0, 1]) {
        const start = turn('one', delta, 'user', [first]);
        const end = turn('two', 0, source, [second]);
        compare([start, end]);
        compare([end, start]);
        compare([start, { ...end, id: start.id }]);
        compare([start, { ...end, facts: [{ ...second, id: first.id }] }]);
        compare([start, end, turn('three', 0, 'user', [{ id: 'c', kind: 'symptoms', value: 'none' }])]);
      }
    }
  }
  assert.equal(count, 9984);
  assert.ok(admitted > 0 && admitted < count);
});
