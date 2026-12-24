import type { Auth, BetterAuthOptions } from 'better-auth';
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import type { Sqlite } from '../storage.js';
import { DomainError } from '../errors.js';
import { assertPrincipalActive } from '../lifecycle/guards.js';
import { isPhoneEmail } from '../phone/index.js';

export type CredentialMailStatus = 'unconfigured' | 'configured_unverified' | 'verified';
export type CredentialMailInput = Readonly<{ email: string; otp: string; type: 'forget-password' | 'change-email' }>;
export type CredentialMailPort = Readonly<{ status(): CredentialMailStatus; dispatch(input: CredentialMailInput): void }>;
export const unconfiguredCredentialMail: CredentialMailPort = Object.freeze({ status: () => 'unconfigured', dispatch: () => {} });
export const codeAttempts = 3, codeLifetimeSeconds = 600, codeMaximumAgeSeconds = 1800;
/** Encrypts each code with its first issue time, so resends cannot extend it forever. A code that is too old, or was
 * stored with another secret or format, reads as empty: it matches nothing and the next request issues a new one. */
export const codeStorage = (secret: string) => ({
  encrypt: (otp: string) => symmetricEncrypt({ key: secret, data: `${otp}.${Date.now()}` }),
  decrypt: async (stored: string): Promise<string> => {
    const text = await symmetricDecrypt({ key: secret, data: stored }).catch(() => '');
    const [, otp, issued] = /^(\d{8})\.(\d+)$/.exec(text) ?? [];
    return otp && Date.now() - Number(issued) < codeMaximumAgeSeconds * 1000 ? otp : '';
  },
});

/** Removes every stored code that names this person's address: a changed address and a deleted account leave none behind. */
export function discardEmailCodes(db: Sqlite, userId: string, address: string): void {
  const email = address.toLowerCase(), code = db.prepare('DELETE FROM verification WHERE identifier=?');
  for (const identifier of [...['email-verification', 'sign-in', 'forget-password'].map(type => `${type}-otp-${email}`), email]) code.run(identifier);
  // Email-change codes are keyed by "<current>-<new>". Skip one that a longer address of another person also explains.
  db.prepare(`DELETE FROM verification WHERE substr(identifier,1,length(@prefix)+length(@email)+1)=@prefix||@email||'-'
    AND NOT EXISTS(SELECT 1 FROM "user" u WHERE u.id<>@id AND length(u.email)>length(@email)
      AND substr(identifier,1,length(@prefix)+length(u.email)+1)=@prefix||lower(u.email)||'-')`).run({ prefix: 'change-email-otp-', email, id: userId });
}

const queues = new Map<string, (() => void)[]>();
/** Runs code requests and checks for one person in order; interleaved, two requests could each create a code.
 * A request that waits too long is refused and never runs. The running one keeps its turn, however long it takes.
 * In-process is enough because one server process owns the database, as the send budget below also assumes. */
export async function inTurn<T>(person: string, run: () => Promise<T>, waitMs = 10000): Promise<T> {
  const queue = queues.get(person);
  if (!queue) queues.set(person, []);
  else await new Promise<void>((resolve, reject) => {
    const start = () => { clearTimeout(timer); resolve(); };
    const timer = setTimeout(() => {
      queue.splice(queue.indexOf(start), 1);
      reject(new DomainError(503, 'credential_request_busy', 'Another request is still running. Try again shortly.'));
    }, waitMs);
    queue.push(start);
  });
  try { return await run(); } finally {
    const next = queues.get(person)!.shift();
    if (next) next(); else queues.delete(person);
  }
}
const ports = new WeakMap<Sqlite, CredentialMailPort>();
export const credentialMailFor = (db: Sqlite): CredentialMailPort => ports.get(db) ?? unconfiguredCredentialMail;
export function eligibleCredential(db: Sqlite, email: string): boolean {
  if (isPhoneEmail(email)) return false;
  const user = db.prepare('SELECT u.id FROM "user" u JOIN account a ON a.userId=u.id WHERE u.email=? COLLATE NOCASE AND a.providerId=\'credential\' AND a.password IS NOT NULL').get(email) as { id: string } | undefined;
  if (!user) return false;
  try { assertPrincipalActive(db, user.id); return true; } catch { return false; }
}
export function bindCredentialMail(db: Sqlite, port: CredentialMailPort = unconfiguredCredentialMail, now = Date.now): CredentialMailPort {
  const sends = new Map<string, { start: number; count: number }>();
  const bound: CredentialMailPort = { status: () => port.status(), dispatch(input) {
    if (port.status() === 'unconfigured' || (input.type === 'forget-password' && !eligibleCredential(db, input.email))) return;
    const email = input.email.toLowerCase(), time = now();
    for (const [key, value] of sends) if (time - value.start >= 3600000) sends.delete(key);
    const budget = sends.get(email) ?? { start: time, count: 0 };
    if (budget.count >= 3 || (!sends.has(email) && sends.size >= 10000)) return;
    budget.count++; sends.set(email, budget);
    // Provider failures must never reveal eligibility or the code in the HTTP response.
    try { void Promise.resolve(port.dispatch({ ...input, email })).catch(() => {}); } catch { /* Delivery remains unconfirmed. */ }
  } };
  ports.set(db, bound); return bound;
}

/** Returns the code that can still be used, or discards the stored one so that only its replacement remains. */
async function liveCode(auth: Auth<BetterAuthOptions>, identifier: string): Promise<string> {
  const { internalAdapter } = await auth.$context;
  const stored = await internalAdapter.findVerificationValue(identifier);
  if (!stored) return '';
  const split = stored.value.lastIndexOf(':');
  const otp = stored.expiresAt > new Date() && Number(stored.value.slice(split + 1)) < codeAttempts
    ? await codeStorage(auth.options.secret!).decrypt(stored.value.slice(0, split)) : '';
  if (!otp) await internalAdapter.deleteVerificationByIdentifier(identifier);
  return otp;
}
/** Better Auth then resends the live reset code itself, or issues a new one. */
export async function prepareReset(auth: Auth<BetterAuthOptions>, email: string): Promise<void> {
  await liveCode(auth, `forget-password-otp-${email.toLowerCase()}`);
}
/** Better Auth reuses live codes for password resets only; this gives email changes the same resend. False when no code is live. */
export async function resendEmailChange(db: Sqlite, auth: Auth<BetterAuthOptions>, currentEmail: string, newEmail: string): Promise<boolean> {
  const email = newEmail.toLowerCase(), identifier = `change-email-otp-${currentEmail.toLowerCase()}-${email}`;
  const otp = await liveCode(auth, identifier);
  if (!otp) return false;
  await (await auth.$context).internalAdapter.updateVerificationByIdentifier(identifier, { expiresAt: new Date(Date.now() + codeLifetimeSeconds * 1000) });
  credentialMailFor(db).dispatch({ email, otp, type: 'change-email' });
  return true;
}
