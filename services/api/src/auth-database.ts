import { SqliteAdapter, SqliteDialect, type CompiledQuery, type DatabaseConnection, type Dialect, type Driver, type QueryResult } from 'kysely';
import type { Sqlite } from './storage.js';

type Answer = Readonly<{ rows: unknown[]; changes: number }>;

/**
 * The whole server shares one database connection, and Better Auth waits inside its transactions: a sign-up hashes the
 * password in one. If that transaction were open in SQLite meanwhile, everyone else's saves would join it, be confirmed,
 * and disappear if the sign-up failed.
 *
 * So a transaction here is only a list of statements. Each new one is tried after the earlier ones and undone again, and
 * the commit runs the whole list without waiting. If any statement then answers differently, someone else changed what
 * this transaction relied on: the commit fails and stores nothing.
 *
 * Nothing runs here while a transaction is open on the connection: whoever opened it could still undo what was confirmed.
 */
class AuthConnection implements DatabaseConnection {
  private steps: { query: CompiledQuery; answer: string }[] | undefined;
  constructor(private readonly db: Sqlite) {}

  private assertFree(): void { if (this.db.inTransaction) throw new Error('Another transaction is open on this connection'); }
  begin(): void {
    this.assertFree();
    if (this.steps) throw new Error('This transaction has already begun');
    this.steps = [];
  }
  commit(): void {
    this.assertFree();
    this.db.transaction(() => this.repeat()).immediate();
    this.steps = undefined;
  }
  rollback(): void { this.steps = undefined; }

  async executeQuery<R>(query: CompiledQuery): Promise<QueryResult<R>> {
    this.assertFree();
    const { rows, changes } = this.steps ? this.attempt(query, this.steps) : this.run(query);
    return { rows: rows as R[], numAffectedRows: BigInt(changes) };
  }
  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> { throw new Error('Streaming is not supported'); }

  private attempt(query: CompiledQuery, steps: NonNullable<typeof this.steps>): Answer {
    const undo = new Error('undo');
    let answer: Answer | undefined;
    try {
      this.db.transaction(() => { this.repeat(); answer = this.run(query); throw undo; }).immediate();
    } catch (error) { if (error !== undo) throw error; }
    // Kept as text, because Better Auth may change the rows it receives.
    steps.push({ query, answer: JSON.stringify(answer) });
    return answer!;
  }
  private repeat(): void {
    for (const { query, answer } of this.steps!)
      if (JSON.stringify(this.run(query)) !== answer) throw new Error('Another request changed the same sign-in records');
  }
  private run({ sql, parameters }: CompiledQuery): Answer {
    const statement = this.db.prepare(sql);
    if (statement.reader) return { rows: statement.all(...parameters), changes: 0 };
    // The caller would look for the new row's ID in insertId, which is never filled in here.
    if (/^\s*insert\b/i.test(sql)) throw new Error('An insert must return its row');
    return { rows: [], changes: statement.run(...parameters).changes };
  }
}

class AuthAdapter extends SqliteAdapter {
  // Otherwise every session check would queue behind a sign-up, however long it takes.
  override get supportsMultipleConnections(): boolean { return true; }
}
class AuthDialect extends SqliteDialect {
  constructor(private readonly db: Sqlite) { super({ database: db }); }
  override createAdapter(): SqliteAdapter { return new AuthAdapter(); }
  override createDriver(): Driver {
    return {
      init: async () => {}, destroy: async () => {},
      acquireConnection: async () => new AuthConnection(this.db),
      releaseConnection: async connection => { (connection as AuthConnection).rollback(); },
      beginTransaction: async connection => { (connection as AuthConnection).begin(); },
      commitTransaction: async connection => { (connection as AuthConnection).commit(); },
      rollbackTransaction: async connection => { (connection as AuthConnection).rollback(); },
    };
  }
}

/** Better Auth's access to the server's database. No transaction is ever open while a request waits. */
export function authDatabase(db: Sqlite): { dialect: Dialect; type: 'sqlite'; transaction: true } {
  return { dialect: new AuthDialect(db), type: 'sqlite', transaction: true };
}
