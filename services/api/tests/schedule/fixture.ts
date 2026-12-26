import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { Domain } from '../../src/domain.js';
import { DomainError } from '../../src/errors.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createScheduleService } from '../../src/schedule/service.js';
import { fixture as accountFixture } from '../integration/account-modules/fixture.js';

/** Synthetic accounts and invented plans only; the clock is injected so "today" is exact. */
export function scheduleFixture(t: TestContext, now = '2027-03-03T15:00:00.000Z', createdAt = now) {
  const f = accountFixture(); t.after(f.close);
  let instant = Date.parse(now), dataTime = Date.parse(createdAt);
  const domain = new Domain(f.db, {}, new Set(), () => dataTime), writer = createCanonicalAccountWriter(f.db);
  f.db.prepare('UPDATE form_accounts SET created_at=?').run(createdAt);
  const service = createScheduleService(domain, { clock: () => instant });
  for (const id of ['exercise-a', 'exercise-b', 'exercise-c'])
    f.db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(id, JSON.stringify({ id, name: `Synthetic ${id}`, cues: [], requiredConstraints: [] }));
  const within = <T>(effect: () => T, actor = f.one): T => writer.lifecycle.withActiveWrite(actor, effect);
  const item = (id: string, exerciseId = 'exercise-a') => ({ id, exerciseId, setTarget: 3, repMin: 8, repMax: 12, targetKg: 20 });
  const createPlan = (name: string, items = [item(`${name.toLowerCase()}-1`), item(`${name.toLowerCase()}-2`, 'exercise-b')], actor = f.one) =>
    within(() => domain.createPlan(actor.accountId, { name, minutes: 30, items }), actor);
  const finish = (planId: string, completedAt: string, actor = f.one) => within(() => {
    const plan = domain.plan(actor.accountId, planId);
    const session = domain.startSession(actor.accountId, planId, plan.revision);
    domain.completeSession(actor.accountId, session.id, session.revision);
    f.db.prepare('UPDATE workout_sessions SET completed_at=? WHERE account_id=? AND id=?').run(completedAt, actor.accountId, session.id);
    return session.id;
  }, actor);
  /** Starts a workout and stamps it at `startedAt`, independently of the schedule clock. */
  const start = (planId: string, startedAt: string, actor = f.one) => within(() => {
    const session = domain.startSession(actor.accountId, planId, domain.plan(actor.accountId, planId).revision);
    f.db.prepare('UPDATE workout_sessions SET started_at=? WHERE account_id=? AND id=?').run(startedAt, actor.accountId, session.id);
    return session.id;
  }, actor);
  const scheduleRows = (accountId = f.one.accountId) => ({
    documents: (f.db.prepare("SELECT count(*) AS n FROM documents WHERE account_id=? AND kind='schedule'").get(accountId) as { n: number }).n,
    revisions: (f.db.prepare("SELECT count(*) AS n FROM document_revisions WHERE account_id=? AND kind='schedule'").get(accountId) as { n: number }).n,
  });
  return { ...f, domain, writer, service, within, item, createPlan, finish, start, scheduleRows,
    setNow: (value: string) => { instant = dataTime = Date.parse(value); } };
}

export function rejects(effect: () => unknown, status: number, code: string, details?: (value: unknown) => void): void {
  assert.throws(effect, (error: unknown) => {
    assert.ok(error instanceof DomainError, String(error));
    assert.equal(error.code, code); assert.equal(error.status, status);
    details?.(error.details);
    return true;
  });
}
