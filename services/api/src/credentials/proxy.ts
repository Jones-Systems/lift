import { facebookCallbackResponse } from './facebook.js';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import type { Auth, BetterAuthOptions } from 'better-auth';
import type { Sqlite } from '../storage.js';
import { canRegisterEmail } from '../auth.js';
import type { Registration } from '../schemas.js';
import { DomainError } from '../errors.js';
import { assertPrincipalActive } from '../lifecycle/guards.js';
import { isPhoneEmail } from '../phone/index.js';
import { challengeRequest, facebook, google, takeSocialSession } from './social-challenge.js';
import { credentialMailFor, eligibleCredential, inTurn, prepareReset, resendEmailChange } from './mail.js';

const email = z.email().max(254), password = z.string().min(12).max(128), currentPassword = z.string().min(1).max(128);
const otp = z.string().regex(/^[0-9]{8}$/), empty = z.object({}).strict();
const signin = z.object({ email, password: currentPassword, callbackURL: z.string().max(300).optional(), rememberMe: z.boolean().optional() }).strict();
const socialOptions = z.object({
  callbackURL: z.string().max(300).optional(), errorCallbackURL: z.string().max(300).optional(),
  newUserCallbackURL: z.string().max(300).optional(), disableRedirect: z.boolean().optional(),
  scopes: z.array(z.string().max(100)).max(20).optional(), requestSignUp: z.boolean().optional(),
  loginHint: z.string().max(254).optional(), additionalParams: z.record(z.string().max(100), z.string().max(2048)).optional(),
  additionalData: z.record(z.string().max(100), z.unknown()).optional(),
}).strict();
const appleSignIn = socialOptions.extend({
  provider: z.literal('apple'),
  idToken: z.object({
    token: z.string().max(16384), nonce: z.string().max(1024).optional(), accessToken: z.string().max(16384).optional(),
    refreshToken: z.string().max(16384).optional(), expiresAt: z.number().optional(),
    user: z.object({
      name: z.object({ firstName: z.string().max(100).optional(), lastName: z.string().max(100).optional() }).strict().optional(),
      email: email.optional(),
    }).strict().optional(),
  }).strict().optional(),
});
const googleRedirect = socialOptions.extend({ provider: z.literal('google'), callbackURL: z.string().min(1).max(300) });
const facebookRedirect = socialOptions.pick({
  errorCallbackURL: true, newUserCallbackURL: true, disableRedirect: true, requestSignUp: true,
}).extend({
  provider: z.literal('facebook'), callbackURL: z.string().min(1).max(300),
  scopes: z.array(z.enum(['email', 'public_profile'])).max(2).optional(),
}).strict();

function safeCallback(value: unknown, origins: readonly string[]) {
  if (value === undefined) return true;
  if (typeof value !== 'string' || /[\\\s\x00-\x1f\x7f]|%2f|%5c|%0[ad]/i.test(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//');
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password && (url.protocol === 'https:' || url.protocol === 'http:')
    && origins.includes(url.origin) && url.origin !== 'https://appleid.apple.com';
}

const schemas: Record<string, z.ZodType> = {
  [google.path]: challengeRequest,
  [facebook.path]: challengeRequest,
  '/sign-in/social': z.union([google.proof, googleRedirect, appleSignIn, facebook.proof, facebookRedirect]),
  '/sign-in/email': signin, '/sign-up/email': signin.extend({ password, otp: otp.optional(), name: z.string().trim().min(1).max(100) }),
  '/sign-out': empty, '/revoke-sessions': empty, '/revoke-other-sessions': empty,
  '/revoke-session': z.object({ token: z.string().min(1).max(4096) }).strict(),
  '/change-password': z.object({ currentPassword, newPassword: password, revokeOtherSessions: z.boolean().optional() }).strict(),
  '/email-otp/request-password-reset': z.object({ email }).strict(),
  '/email-otp/reset-password': z.object({ email, otp, password }).strict(),
  '/email-otp/request-email-change': z.object({ newEmail: email, currentPassword }).strict(),
  '/email-otp/change-email': z.object({ newEmail: email, otp }).strict(),
};
/** Better Auth keys an email change by "old-new". Hyphens are legal in both, so another account's pair can spell the same key and share its code. */
function sharesChangeKey(db: Sqlite, from: string, to: string): boolean {
  const parts = `${from}-${to}`.toLowerCase().split('-');
  return parts.some((_, i) => {
    const owner = parts.slice(0, i).join('-');
    return owner !== from.toLowerCase() && !!db.prepare('SELECT 1 FROM "user" WHERE email=? COLLATE NOCASE').get(owner);
  });
}
const storedPassword = (db: Sqlite, userId: string): unknown =>
  db.prepare("SELECT password FROM account WHERE userId=? AND providerId='credential'").pluck().get(userId);
const ineligibleReset = 'ineligible-reset@form.invalid';
const phonePaths = new Set(['/phone-number/challenge', '/phone-number/resend', '/phone-number/verify']);
export function supportedAuthRoute(method: string, path: string, providers: readonly string[]): boolean {
  if (method === 'GET' && path === '/get-session') return true;
  if (method === 'POST' && path === google.path) return providers.includes('google');
  if (method === 'POST' && path === facebook.path) return providers.includes('facebook');
  if (method === 'POST' && path === '/sign-in/social') return providers.length > 0;
  if (method === 'POST' && (schemas[path] || phonePaths.has(path))) return true;
  const callback = /^\/callback\/([^/]+)$/.exec(path);
  return (method === 'GET' || method === 'POST') && !!callback && providers.includes(callback[1]!);
}
const json = (value: unknown, status = 200) => Response.json(value, { status });
export async function credentialAuthProxy(request: Request, deps: { db: Sqlite; auth: Auth<BetterAuthOptions>; registration: Registration; providers: readonly string[]; wait?: (ms: number) => Promise<void>; turnWaitMs?: number }): Promise<Response> {
  const path = new URL(request.url).pathname.slice('/api/auth'.length);
  if (!supportedAuthRoute(request.method, path, deps.providers)) return json({ error: { code: 'not_found', message: 'not_found' } }, 404);
  const resetRequest = path === '/email-otp/request-password-reset';
  const resetSubmit = path === '/email-otp/reset-password';
  const started = performance.now(); let result: Response | undefined;
  try {
    if (path.startsWith('/email-otp/') && credentialMailFor(deps.db).status() === 'unconfigured')
      return result = json({ error: { code: 'password_recovery_unavailable' } }, 501);
    let input: Record<string, unknown> | undefined;
    const schema = schemas[path];
    if (schema) {
      if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new DomainError(415, 'json_required');
      let raw: unknown; try { raw = await request.json(); } catch { throw new DomainError(400, 'invalid_json'); }
      const parsed = schema.safeParse(raw);
      if (!parsed.success) throw new DomainError(422, 'invalid_request');
      input = parsed.data as Record<string, unknown>;
      if (path === '/sign-in/social' && !deps.providers.includes(input.provider as string)) return result = json({ error: { code: 'not_found' } }, 404);
      if (path === '/sign-in/social') {
        const { trustedOrigins } = await deps.auth.$context;
        if (![input.callbackURL, input.errorCallbackURL, input.newUserCallbackURL].every(url => safeCallback(url, trustedOrigins)))
          throw new DomainError(422, 'invalid_request');
      }
    }
    if (path === '/sign-up/email' && !canRegisterEmail(deps.registration, input!.email as string)) {
      if (deps.registration.mode === 'closed') throw new DomainError(403, 'registration_closed', 'New account registration is closed.');
      if (isPhoneEmail(input!.email as string)) throw new DomainError(403, 'reserved_email', 'Use a different email address.');
      throw new DomainError(403, 'registration_unavailable', 'Registration requires an invited email address.');
    }
    let signingIn: { id: string; password: unknown } | undefined;
    if (path === '/sign-in/email') {
      const user = deps.db.prepare('SELECT id FROM "user" WHERE email=? COLLATE NOCASE').get(input!.email) as { id: string } | undefined;
      if (user) signingIn = { id: user.id, password: storedPassword(deps.db, user.id) };
    }
    const resetEmail = input?.email as string | undefined;
    // An ineligible address still spends the same rate budget: skipping it would show which emails have a password.
    if (resetSubmit && !eligibleCredential(deps.db, input!.email as string)) input = { ...input, email: ineligibleReset };
    const anonymous = resetRequest || resetSubmit;
    const before = anonymous ? null : await deps.auth.api.getSession({ headers: request.headers });
    if (before) assertPrincipalActive(deps.db, before.user.id);
    if (path === '/change-password') input = { ...input, revokeOtherSessions: true };
    if (path === '/email-otp/request-email-change' || path === '/email-otp/change-email') {
      if (!before) return result = json({ code: 'UNAUTHORIZED' }, 401);
      if (!eligibleCredential(deps.db, before.user.email)) return result = json({ code: 'CREDENTIAL_ACCOUNT_NOT_FOUND' }, 400);
      if (isPhoneEmail(input!.newEmail as string) || (input!.newEmail as string).toLowerCase() === before.user.email.toLowerCase()
        || sharesChangeKey(deps.db, before.user.email, input!.newEmail as string)) throw new DomainError(422, 'invalid_request');
      if (path.endsWith('/request-email-change')) {
        const budgetKey = `form:email-change-password:${before.user.id}`, now = Date.now();
        const permitted = deps.db.transaction(() => {
          const budget = deps.db.prepare('SELECT count,lastRequest FROM rateLimit WHERE key=?').get(budgetKey) as { count: number; lastRequest: number } | undefined;
          if (budget && now - budget.lastRequest < 900000 && budget.count >= 3) return false;
          deps.db.prepare('INSERT INTO rateLimit(id,key,count,lastRequest) VALUES(?,?,1,?) ON CONFLICT(key) DO UPDATE SET count=?,lastRequest=?').run(budgetKey, budgetKey, now, budget && now - budget.lastRequest < 900000 ? budget.count + 1 : 1, budget && now - budget.lastRequest < 900000 ? budget.lastRequest : now);
          return true;
        }).immediate();
        if (!permitted) return result = json({ code: 'TOO_MANY_REQUESTS' }, 429);
        try { await deps.auth.api.verifyPassword({ headers: request.headers, body: { password: input!.currentPassword as string } }); }
        catch { return result = json({ code: 'INVALID_PASSWORD', message: 'Invalid password' }, 400); }
        input = { newEmail: input!.newEmail };
      }
    }
    const forwarded = input === undefined ? request : new Request(request, { body: JSON.stringify(input) });
    let issuedSession: ReturnType<typeof takeSocialSession>;
    try {
      const handle = async () => {
        if (resetRequest) await prepareReset(deps.auth, resetEmail!);
        if (path === '/email-otp/request-email-change' && await resendEmailChange(deps.db, deps.auth, before!.user.email, input!.newEmail as string))
          return json({ success: true });
        const response = await deps.auth.handler(forwarded);
        return path === '/callback/facebook' ? facebookCallbackResponse(response) : response;
      };
      // Serialize sign-up code issuance and consumption with other requests for the same address.
      const person = anonymous || path === '/sign-up/email' ? resetEmail
        : path.startsWith('/email-otp/') || path === '/change-password' ? before?.user.email : undefined;
      const response = person === undefined ? await handle() : await inTurn(deps.db, person.toLowerCase(), handle, deps.turnWaitMs);
      if (before) assertPrincipalActive(deps.db, before.user.id);
      // Saying that the account is closed before the password is checked would tell anybody who types the address.
      if (signingIn && response.status !== 401 && response.status !== 429) assertPrincipalActive(deps.db, signingIn.id);
      result = response;
      if (before && path === '/email-otp/change-email' && response.status === 200) credentialMailFor(deps.db).emailChanged?.(before.user.email);
    } finally {
      // Cancellation can arrive after the session hooks, while Better Auth signs the response.
      issuedSession = takeSocialSession(forwarded);
      if (issuedSession && (!result || result.status >= 400 || request.signal.aborted))
        deps.db.prepare('DELETE FROM session WHERE id=?').run(issuedSession.id);
    }
    // The password was replaced while this sign-in was being checked, which signed out every session but this new one.
    if (signingIn && result.status === 200 && storedPassword(deps.db, signingIn.id) !== signingIn.password) {
      const { token } = await result.json() as { token: string };
      deps.db.prepare('DELETE FROM session WHERE token=?').run(token);
      return result = json({ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' }, 401);
    }
    if (issuedSession && request.signal.aborted) return result = json({ code: issuedSession.error }, 401);
    if (result.status === 429 && (path === '/sign-up/email' || path === '/sign-in/email')) {
      const headers = new Headers(result.headers);
      headers.delete('content-length');
      const retry = headers.get('x-retry-after');
      if (retry) headers.set('retry-after', retry);
      return Response.json({ code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please wait before trying again.' }, { status: 429, headers });
    }
    if (path === '/sign-in/email' && result.status === 401)
      return result = json({ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' }, 401);
    if (path === '/sign-up/email' && result.status === 422 && (await result.clone().json().catch(() => null))?.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')
      return result = json({ code: 'SIGN_IN_REQUIRED', message: 'Sign in with your usual method or reset your password.' }, 400);
    if (resetRequest && result.status !== 429) result = json({ success: true });
    // Only a real password account can have an expired or exhausted code, so every refused code gets this one response.
    if (resetSubmit && result.status >= 400) {
      const { code } = await result.clone().json().catch(() => ({})) as { code?: unknown };
      if (code === 'INVALID_OTP' || code === 'OTP_EXPIRED' || code === 'TOO_MANY_ATTEMPTS') result = json({ code: 'INVALID_OTP', message: 'Invalid OTP' }, 400);
    }
    return result;
  } finally {
    const emailAttempt = resetSubmit || path === '/sign-in/email' || path === '/sign-up/email';
    if ((resetRequest || (emailAttempt && !result?.headers.has('set-auth-token'))) && result?.status !== 429) {
      if (deps.wait) {
        const remaining = 700 - (performance.now() - started);
        if (remaining > 0) await deps.wait(Math.ceil(remaining));
      } else {
        let remaining = 700 - (performance.now() - started);
        while (remaining > 0) { await delay(Math.ceil(remaining)); remaining = 700 - (performance.now() - started); }
      }
    }
  }
}
