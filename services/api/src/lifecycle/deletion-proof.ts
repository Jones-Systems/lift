import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import type { AuthContext } from 'better-auth';
import { verifyProviderIdToken } from 'better-auth/oauth2';
import { z } from 'zod';
import { nativeFacebookAvailable } from '../credentials/facebook.js';
import { nativeGoogleAvailable } from '../credentials/google.js';
import { DomainError } from '../errors.js';
import { PhoneChallenges, phoneEmail } from '../phone/challenges.js';
import { TwilioVerify, type phoneConfiguration } from '../phone/provider.js';
import { hash, type Sqlite } from '../storage.js';
import { withActiveWrite } from './guards.js';
import type { AccountContext } from './types.js';
import type { AppleDeletionQueue } from './providers/deletion-apple.js';

export const challengeRequest = z.union([
  z.object({ method: z.enum(['apple', 'google', 'facebook']) }).strict(),
  z.object({ method: z.literal('phone'), resend: z.uuid().optional() }).strict(),
]);
const social = z.object({ nonce: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  token: z.string().max(16384).regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/) });
export const deletionGrantRequest = z.object({ purpose: z.literal('account_delete'), requestId: z.uuid(),
  proof: z.discriminatedUnion('method', [
    social.extend({ method: z.literal('apple'), authorizationCode: z.string().min(1).max(4096).optional() }).strict(),
    social.extend({ method: z.literal('google') }).strict(), social.extend({ method: z.literal('facebook') }).strict(),
    z.object({ method: z.literal('phone'), challengeId: z.uuid(), code: z.string().regex(/^[0-9]{4,10}$/) }).strict(),
  ]) }).strict();
export type DeletionMethod = 'password' | z.infer<typeof challengeRequest>['method'];
type Identity = { method: DeletionMethod; subject: string; rowId: string };
function failed(): never { throw new DomainError(403, 'action_reauthentication_failed'); }

// Linking is disabled. Ambiguous or unverified identities must never fall back to a different proof.
export function deletionIdentity(db: Sqlite, userId: string): Identity | undefined {
  const user = db.prepare('SELECT phoneNumber,phoneNumberVerified,email FROM "user" WHERE id=?').get(userId) as
    { phoneNumber: string | null; phoneNumberVerified: number; email: string } | undefined;
  if (!user) return;
  const rows = db.prepare('SELECT id,accountId,providerId,password IS NOT NULL AS usable FROM account WHERE userId=?').all(userId) as
    { id: string; accountId: string; providerId: string; usable: number }[];
  if (user.phoneNumber && user.phoneNumberVerified === 1) {
    if (rows.length || !/^\+[1-9][0-9]{7,14}$/.test(user.phoneNumber) || user.email !== phoneEmail(user.phoneNumber)) return;
    const source = db.prepare(`SELECT id FROM phone_challenges WHERE phone=? AND auth_user_id=? AND status='consumed'
      AND approved_at<=? AND provider_sid IS NOT NULL ORDER BY approved_at DESC,id LIMIT 1`).get(user.phoneNumber, userId, Date.now()) as { id: string } | undefined;
    if (source) return { method: 'phone', subject: user.phoneNumber, rowId: source.id };
    return;
  }
  const [row] = rows;
  if (!row || rows.length !== 1 || !row.accountId) return;
  if (row.providerId === 'credential' && row.usable) return { method: 'password', subject: row.accountId, rowId: row.id };
  if (row.providerId === 'apple' || row.providerId === 'google' || row.providerId === 'facebook')
    return { method: row.providerId, subject: row.accountId, rowId: row.id };
}

export async function verifiedSubject(provider: AuthContext['socialProviders'][number], token: string, nonce: string) {
  if (!provider.idToken || 'verify' in provider.idToken || provider.options?.verifyIdToken || !nonce ||
      !await verifyProviderIdToken(provider, token, nonce)) failed();
  // Only read the signed payload after Better Auth verifies signature, issuer, audience, age and nonce.
  const claims = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString('utf8'));
  if (provider.id === 'google' && (claims.email_verified !== true || typeof claims.email !== 'string')) failed();
  if (typeof claims.sub !== 'string' || !claims.sub || !Number.isSafeInteger(claims.exp) || claims.exp * 1000 <= Date.now()) failed();
  return claims.sub as string;
}

export function deletionProofs(db: Sqlite, auth: AuthContext, secret: string, phone: z.output<typeof phoneConfiguration> | undefined,
  apple: AppleDeletionQueue) {
  const phones = phone && new PhoneChallenges(db, new TwilioVerify(phone), phone.allowedPhones, secret);
  const provider = (method: DeletionMethod) => auth.socialProviders.find(p => p.id === method);
  function identity(userId: string): Identity | undefined {
    const id = deletionIdentity(db, userId);
    if (!id || id.method === 'password') return id;
    if (id.method === 'phone') return phone?.allowedPhones.includes(id.subject) ? id : undefined;
    const p = provider(id.method);
    if (!p?.idToken || 'verify' in p.idToken || p.options?.verifyIdToken || p.options?.disableIdTokenSignIn ||
      (id.method === 'google' && !nativeGoogleAvailable(p.options)) ||
      (id.method === 'facebook' && !nativeFacebookAvailable(auth))) return;
    return id;
  }
  function binding(actor: AccountContext, requestId: string, id: Identity) {
    const request = db.prepare("SELECT intent_hash FROM account_deletion_requests WHERE id=? AND account_id=? AND phase='awaiting_reauthentication'")
      .get(requestId, actor.accountId) as { intent_hash: string } | undefined;
    if (!request) failed();
    return createHmac('sha256', secret).update(JSON.stringify(['form-delete-v1', actor.accountId, actor.authUserId,
      actor.sessionId, actor.epoch, requestId, request.intent_hash, id.method, id.subject, id.rowId])).digest('base64url');
  }
  function check(actor: AccountContext, requestId: string, method: DeletionMethod) {
    const id = identity(actor.authUserId);
    if (!id || id.method !== method || method === 'password') failed();
    return { id, scope: binding(actor, requestId, id) };
  }
  return {
    method: (userId: string) => identity(userId)?.method,
    async challenge(actor: AccountContext, requestId: string, input: z.infer<typeof challengeRequest>) {
      const { method } = input;
      const { id, scope } = withActiveWrite(db, actor, () => check(actor, requestId, method));
      if (method === 'phone') {
        // The server owns both destination and binding. A login code cannot be submitted here or vice versa.
        const prior = db.prepare(`SELECT id FROM phone_challenges WHERE phone=? AND binding_hash=? AND auth_user_id=?
          AND status='pending' AND expires_at>?`).get(id.subject, hash(scope), actor.authUserId, Date.now()) as { id: string } | undefined;
        if (prior) {
          if (input.resend === prior.id) await phones!.resend({ phoneNumber: id.subject, binding: scope, challengeId: prior.id }, randomUUID());
          return { method, challengeId: prior.id };
        }
        const { challengeId } = await phones!.start({ phoneNumber: id.subject, binding: scope }, randomUUID(), actor.authUserId);
        return { method, challengeId };
      }
      const nonce = randomBytes(32).toString('base64url'), now = Date.now();
      withActiveWrite(db, actor, () => {
        db.prepare("DELETE FROM account_action_grants WHERE session_id=? AND method='deletion_nonce'").run(actor.sessionId);
        db.prepare("INSERT INTO account_action_grants VALUES(?,?,?,?,'account_delete','deletion_nonce',?,?,NULL)")
          .run(hash(scope + nonce), actor.accountId, actor.sessionId, actor.epoch, now, now + 300_000);
      });
      return { method, nonce };
    },
    async issue(actor: AccountContext, { requestId, proof }: z.infer<typeof deletionGrantRequest>) {
      const { id, scope } = withActiveWrite(db, actor, () => check(actor, requestId, proof.method));
      let sealed: string | undefined;
      if (proof.method === 'phone') {
        const input = { phoneNumber: id.subject, binding: scope, challengeId: proof.challengeId, code: proof.code };
        if (!await phones!.verify(input, randomUUID())) failed();
        phones!.recordSubject(input, { id: actor.authUserId, phoneNumber: id.subject, email: phoneEmail(id.subject) });
      } else {
        // Spend before the first asynchronous lookup, even if verification fails.
        const spent = db.prepare(`DELETE FROM account_action_grants WHERE token_hash=? AND method='deletion_nonce'
          AND session_id=? AND purpose='account_delete' AND verified_at_ms<=? AND expires_at_ms>?`)
          .run(hash(scope + proof.nonce), actor.sessionId, Date.now(), Date.now());
        if (!spent.changes || await verifiedSubject(provider(proof.method)!, proof.token, proof.nonce) !== id.subject) failed();
        if (proof.method === 'apple' && proof.authorizationCode)
          sealed = await apple.seal(requestId, actor.authUserId, id.rowId, id.subject, proof.nonce, proof.authorizationCode);
      }
      return withActiveWrite(db, actor, () => {
        const current = check(actor, requestId, proof.method);
        // A successful phone check itself becomes the newest provenance row.
        if (proof.method === 'phone' ? current.id.rowId !== proof.challengeId || current.id.subject !== id.subject : current.scope !== scope) failed();
        const grant = randomBytes(32).toString('base64url'), now = Date.now();
        db.prepare("DELETE FROM account_action_grants WHERE account_id=? AND purpose='account_delete'").run(actor.accountId);
        db.prepare("INSERT INTO account_action_grants VALUES(?,?,?,?,'account_delete',?,?,?,NULL)")
          .run(hash(current.scope + grant), actor.accountId, actor.sessionId, actor.epoch, proof.method, now, now + 300_000);
        if (proof.method === 'apple') apple.stage(requestId, sealed);
        return { grant, purpose: 'account_delete', method: proof.method, expiresAt: new Date(now + 300_000).toISOString() };
      });
    },
    // Invoked only inside the closing transaction. Disabling the account cascades to all session grants.
    confirm(actor: AccountContext, requestId: string, grant: string) {
      const id = identity(actor.authUserId);
      if (!id) failed();
      if (id.method === 'password') return 'password' as const;
      const row = db.prepare(`SELECT 1 FROM account_action_grants WHERE token_hash=? AND account_id=? AND session_id=? AND epoch=?
        AND purpose='account_delete' AND method=? AND consumed_at_ms IS NULL AND verified_at_ms<=? AND expires_at_ms>?`)
        .get(hash(binding(actor, requestId, id) + grant), actor.accountId, actor.sessionId, actor.epoch, id.method, Date.now(), Date.now());
      if (!row) failed();
      return id.method;
    },
  };
}
