import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { APIError, createAuthMiddleware, formCsrfMiddleware } from 'better-auth/api';
import type { Sqlite } from '../storage.js';
import { codeAttempts, codeLifetimeSeconds, codeStorage, type CredentialMailPort } from './mail.js';

// This namespace belongs only to sign-up. A reset or email-change code never opens an account.
const key = (email: string) => 'signup-otp-' + email.toLowerCase();
type Code = { id: string; value: string; expiresAt: number };
function current(db: Sqlite, email: string) {
  return db.prepare('SELECT id,value,expiresAt FROM verification WHERE identifier=? AND expiresAt>?')
    .get(key(email), Date.now()) as Code | undefined;
}

export async function issueSignupCode(db: Sqlite, email: string, secret: string) {
  const live = current(db, email);
  const storage = codeStorage(secret);
  if (live) {
    const [cipher, tries] = live.value.split(':');
    const existing = await storage.decrypt(cipher!);
    if (existing && Number(tries) < codeAttempts) return existing;
  }
  const code = randomInt(100_000_000).toString().padStart(8, '0');
  const encrypted = await storage.encrypt(code);
  const now = Date.now();
  db.transaction(() => {
    db.prepare("DELETE FROM verification WHERE identifier GLOB 'signup-otp-*' AND expiresAt<=?").run(now);
    db.prepare('DELETE FROM verification WHERE identifier=?').run(key(email));
    db.prepare('INSERT INTO verification(id,identifier,value,expiresAt,createdAt,updatedAt) VALUES(?,?,?,?,?,?)')
      .run(randomUUID(), key(email), encrypted + ':0', now + codeLifetimeSeconds * 1000, now, now);
  }).immediate();
  return code;
}

async function consume(db: Sqlite, email: string, secret: string, submitted: string) {
  const row = current(db, email);
  if (!row) return false;
  const [cipher, tries] = row.value.split(':');
  if (!cipher || !/^[0-9]+$/.test(tries ?? '') || Number(tries) >= codeAttempts) return false;
  const code = await codeStorage(secret).decrypt(cipher);
  if (!code || !timingSafeEqual(Buffer.from(code), Buffer.from(submitted))) {
    db.prepare('UPDATE verification SET value=?,updatedAt=? WHERE id=? AND value=?')
      .run(cipher + ':' + (Number(tries) + 1), Date.now(), row.id, row.value);
    return false;
  }
  return db.prepare('DELETE FROM verification WHERE id=? AND value=? AND expiresAt>?').run(row.id, row.value, Date.now()).changes === 1;
}

/** Runs inside Better Auth's origin and rate checks, in the proxy's existing per-address queue.
 * No account lookup, password change, user record or session until the inbox owner supplies the code. */
export function signupGuard(db: Sqlite, secret: string, mail: CredentialMailPort, eligible: (email: string) => boolean) {
  return createAuthMiddleware(async ctx => {
    if (ctx.path !== '/sign-up/email') return;
    // A before hook can reply before the endpoint's own form guard runs.
    if (ctx.request) {
      const guard = { request: ctx.request, context: ctx.context };
      await formCsrfMiddleware(guard);
    }
    const email = ctx.body.email.toLowerCase();
    if (!eligible(email)) throw new APIError('FORBIDDEN', { code: 'registration_unavailable', message: 'Registration is unavailable.' });
    if (ctx.body.otp === undefined) {
      if (mail.status() === 'unconfigured')
        throw new APIError('NOT_IMPLEMENTED', { code: 'registration_mail_unavailable', message: 'Email sign-up is off. Sign in with your usual method.' });
      mail.dispatch({ type: 'sign-up', email, otp: await issueSignupCode(db, email, secret) });
      return ctx.json({ status: 'check_email' });
    }
    if (typeof ctx.body.otp !== 'string' || !/^\d{8}$/.test(ctx.body.otp) || !await consume(db, email, secret, ctx.body.otp))
      throw new APIError('BAD_REQUEST', { code: 'INVALID_OTP', message: 'Check the code or request another one.' });
    delete ctx.body.otp;
  });
}
