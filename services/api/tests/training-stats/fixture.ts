// Synthetic training-stats fixture: an in-memory database with the five public seed movements and
// invented accounts. Rows are inserted directly so timestamps can sit at exact week and clock edges.
import Database from 'better-sqlite3';
import { catalogSeed } from '../../src/catalog.js';
import { migrations, type Sqlite } from '../../src/storage.js';
import { sourcePrescriptionMigration } from '../../src/source-prescription-migration.js';

export type FixtureSession = {
  id: string;
  set: (exerciseId: string, createdAt: string, reps: number, weightKg: number, status?: 'confirmed' | 'draft' | 'voided') => string;
  sourceSet: (exerciseId: string, createdAt: string, reps: number | null) => string;
};
export type Fixture = {
  db: Sqlite; account: (name: string) => string;
  session: (accountId: string, startedAt: string, completedAt?: string | null) => FixtureSession; close: () => void;
};
export function createFixture(options: { sourceSets?: boolean; path?: string } = {}): Fixture {
  const db: Sqlite = new Database(options.path ?? ':memory:');
  db.pragma('foreign_keys = ON');
  for (const migration of migrations) db.exec(migration.sql);
  if (options.sourceSets) db.exec(sourcePrescriptionMigration.sql);
  for (const entry of catalogSeed) db.prepare('INSERT INTO exercises(id,data) VALUES (?,?)').run(entry.id, JSON.stringify(entry));
  const exerciseIds = catalogSeed.map(entry => entry.id);
  let serial = 0;
  const next = (prefix: string) => `${prefix}-${++serial}`;
  const account = (name: string) => {
    db.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,1,1,1)').run(`user-${name}`, name, `${name}@synthetic.invalid`);
    const id = `account-${name}`;
    db.prepare('INSERT INTO form_accounts(id,auth_user_id,created_at) VALUES(?,?,?)').run(id, `user-${name}`, '2026-01-01T00:00:00.000Z');
    const planId = `plan-${name}`, data = JSON.stringify({ name: 'Synthetic plan', minutes: 30, items: [] });
    db.prepare('INSERT INTO plans(account_id,id,revision,data,created_at,updated_at) VALUES(?,?,1,?,?,?)').run(id, planId, data, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
    db.prepare('INSERT INTO plan_revisions(account_id,plan_id,revision,data,created_at) VALUES(?,?,1,?,?)').run(id, planId, data, '2026-01-01T00:00:00.000Z');
    return id;
  };
  /** A session with one occurrence per seed movement; `completedAt` null leaves it active. */
  const session = (accountId: string, startedAt: string, completedAt: string | null = startedAt): FixtureSession => {
    const id = next('session');
    db.prepare('INSERT INTO workout_sessions(account_id,id,plan_id,plan_revision,revision,snapshot,status,started_at,completed_at) VALUES(?,?,?,1,1,?,?,?,?)')
      .run(accountId, id, `plan-${accountId.slice('account-'.length)}`, '{}', completedAt ? 'completed' : 'active', startedAt, completedAt);
    exerciseIds.forEach((exerciseId, position) => db.prepare('INSERT INTO session_occurrences(account_id,session_id,id,item_id,exercise_id,position,target) VALUES(?,?,?,?,?,?,?)')
      .run(accountId, id, `${id}-${exerciseId}`, `item-${exerciseId}`, exerciseId, position, '{}'));
    let setNumber = 0;
    const set = (exerciseId: string, createdAt: string, reps: number, weightKg: number, status: 'confirmed' | 'draft' | 'voided' = 'confirmed') => {
      const setId = next('set');
      db.prepare('INSERT INTO performed_sets(account_id,session_id,id,occurrence_id,set_number,revision,reps,weight_kg,status,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?,?,?,?)')
        .run(accountId, id, setId, `${id}-${exerciseId}`, ++setNumber, reps, weightKg, status, createdAt, createdAt);
      return setId;
    };
    /** A source-prescription set: repetitions known, load unknown, or a controlled-practice set. */
    const sourceSet = (exerciseId: string, createdAt: string, reps: number | null) => {
      const setId = next('set');
      const performance = reps === null ? { schema: 'form.source-performance/v1', kind: 'controlled-practice', load: { kind: 'unspecified', basis: 'unknown' } }
        : { schema: 'form.source-performance/v1', kind: 'repetitions', reps, load: { kind: 'unspecified', basis: 'unknown' } };
      db.prepare('INSERT INTO performed_sets(account_id,session_id,id,occurrence_id,set_number,revision,reps,weight_kg,status,created_at,updated_at,performance) VALUES(?,?,?,?,?,1,NULL,NULL,?,?,?,?)')
        .run(accountId, id, setId, `${id}-${exerciseId}`, ++setNumber, 'confirmed', createdAt, createdAt, JSON.stringify(performance));
      return setId;
    };
    return { id, set, sourceSet };
  };
  return { db, account, session, close: () => db.close() };
}

/** Run with a fresh fixture and always close it. */
export function withFixture<T>(run: (fixture: Fixture) => T, options?: { sourceSets?: boolean }): T {
  const fixture = createFixture(options);
  try { return run(fixture); } finally { fixture.close(); }
}
