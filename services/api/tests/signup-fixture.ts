import Database from 'better-sqlite3';
import type { FormServer } from '../src/server.js';
import { issueSignupCode } from '../src/credentials/signup.js';

type SyntheticServer = Pick<FormServer, 'db' | 'auth'> | { db: FormServer['db'] | string; secret: string };

// Stand in for an inbox in isolated setup fixtures. The real endpoint still validates and spends the code.
// Tests of requests, mail budgets and resends exercise the whole flow with a recording mail port instead.
export async function withSignupCode<T extends { email: string | undefined }>(source: SyntheticServer, body: T) {
  const file = typeof source.db === 'string' ? new Database(source.db, { fileMustExist: true }) : undefined;
  try {
    const db = typeof source.db === 'string' ? file! : source.db;
    const otp = await issueSignupCode(db, body.email!, 'auth' in source ? source.auth.options.secret! : source.secret);
    return { ...body, otp };
  } finally { file?.close(); }
}
