import type { Auth, BetterAuthOptions } from 'better-auth';
import { symmetricDecrypt } from 'better-auth/crypto';
import type { Sqlite } from '../storage.js';
import { assertPrincipalActive } from '../lifecycle/guards.js';
import { isPhoneEmail } from '../phone/index.js';

export type CredentialMailStatus = 'unconfigured' | 'configured_unverified' | 'verified';
export type CredentialMailInput = Readonly<{ email: string; otp: string; type: 'forget-password' | 'change-email' }>;
export type CredentialMailPort = Readonly<{ status(): CredentialMailStatus; dispatch(input: CredentialMailInput): void }>;
export const unconfiguredCredentialMail: CredentialMailPort = Object.freeze({ status: () => 'unconfigured', dispatch: () => {} });
export const codeAttempts = 3, codeLifetimeSeconds = 600;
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

/** Better Auth reuses live codes for password resets only; this gives email changes the same resend. False when no code is live. */
export async function resendEmailChange(db: Sqlite, auth: Auth<BetterAuthOptions>, currentEmail: string, newEmail: string): Promise<boolean> {
  const { internalAdapter, secretConfig } = await auth.$context;
  const email = newEmail.toLowerCase(), identifier = `change-email-otp-${currentEmail.toLowerCase()}-${email}`;
  const live = await internalAdapter.findVerificationValue(identifier);
  if (!live || live.expiresAt <= new Date()) return false;
  const split = live.value.lastIndexOf(':');
  if (Number(live.value.slice(split + 1)) >= codeAttempts) return false;
  const otp = await symmetricDecrypt({ key: secretConfig, data: live.value.slice(0, split) });
  await internalAdapter.updateVerificationByIdentifier(identifier, { expiresAt: new Date(Date.now() + codeLifetimeSeconds * 1000) });
  credentialMailFor(db).dispatch({ email, otp, type: 'change-email' });
  return true;
}
