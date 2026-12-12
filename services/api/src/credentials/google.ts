import { randomBytes } from 'node:crypto';
import type { AuthContext, BetterAuthOptions, BetterAuthPlugin, GenericEndpointContext } from 'better-auth';
import { APIError, createAuthEndpoint, createAuthMiddleware } from 'better-auth/api';
import { verifyGoogleIdToken } from 'better-auth/social-providers';
import { z } from 'zod';
import { isPhoneEmail } from '../phone/index.js';

export const googleChallengePath = '/google/challenge';
export const googleChallengeRequest = z.object({}).strict();
const nonce = z.string().regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/);
export const googleProof = z.object({
  provider: z.literal('google'),
  idToken: z.object({ token: z.string().max(16000).regex(/^\S+$/), nonce }).strict(),
}).strict();

const claims = z.object({
  sub: z.string().regex(/^[\x21-\x7e]{1,255}$/),
  aud: z.string().min(1),
  iat: z.number().int().positive(), exp: z.number().int().positive(),
  email: z.email().max(254), email_verified: z.literal(true),
});
const lifetimeMs = 300_000;
const maxPending = 1024;
const invalidProof = { code: 'invalid_google_proof', message: 'Google sign-in could not be verified.' };
type ValidateUserInfo = NonNullable<NonNullable<BetterAuthOptions['user']>['validateUserInfo']>;

// Only a session created by this exact request can be discarded by the proxy.
const issuedSessions = new WeakMap<Request, string>();
export function takeGoogleSessionId(request: Request) {
  const id = issuedSessions.get(request);
  issuedSessions.delete(request);
  return id;
}

function isGoogleCallback(ctx: GenericEndpointContext) {
  return ctx.path === '/callback/:id' && ctx.params?.id === 'google';
}

// Advertise a native challenge only for providers that use the same trusted identity path.
function standardGoogle(options: unknown): options is Record<string, unknown> {
  if (!options || typeof options !== 'object') return false;
  const config = options as Record<string, unknown>;
  const id = config.clientId;
  const hasClient = typeof id === 'string' ? !!id.trim()
    : Array.isArray(id) && id.length > 0 && id.every(v => typeof v === 'string' && !!v.trim());
  return hasClient && config.enabled !== false && !config.verifyIdToken && !config.getUserInfo && !config.mapProfileToUser;
}

export function nativeGoogleAvailable(options: unknown) {
  return standardGoogle(options) && !options.disableIdTokenSignIn;
}

function googleOptions(provider: AuthContext['socialProviders'][number] | undefined) {
  return standardGoogle(provider?.options) ? provider.options : undefined;
}

function requireNativeGoogle(context: Pick<AuthContext, 'socialProviders' | 'isTrustedOrigin'>, request: Request | undefined) {
  const options = context.socialProviders.find(provider => provider.id === 'google')?.options;
  if (!nativeGoogleAvailable(options))
    throw new APIError('NOT_FOUND', { code: 'not_found', message: 'not_found' });
  const origin = request?.headers.get('origin');
  if (origin != null && !context.isTrustedOrigin(origin)) throw new APIError('FORBIDDEN', { code: 'invalid_origin', message: 'Invalid origin.' });
}

export function createGoogleAuth(canRegister: (email: string) => boolean) {
  // Challenges belong to this auth instance. Restarts and requests sent to another instance fail closed.
  const pending = new Map<string, number>();
  const submitted = new WeakMap<Request, { nonce: string; issued: number }>();
  const verifiedUntil = new WeakMap<Request, number>();
  const current = (issued: number, now: number) => now >= issued && now - issued < lifetimeMs;

  const plugin: BetterAuthPlugin = {
    id: 'form-google-challenge',
    init(context) {
      const provider = context.socialProviders.find(item => item.id === 'google');
      if (!provider) return;
      // Better Auth 1.7.7 decodes Google's code-exchange token in getUserInfo.
      // Verify it first, keeping the provider's state and PKCE flow intact.
      const exchange = provider.validateAuthorizationCode;
      provider.validateAuthorizationCode = async input => {
        const clientId = googleOptions(provider)?.clientId;
        const audience = Array.isArray(clientId) ? clientId[0] : clientId;
        if (!audience) return null;
        const tokens = await exchange(input);
        if (!tokens?.idToken || !await verifyGoogleIdToken({ token: tokens.idToken, audience })) return null;
        return tokens;
      };
    },
    rateLimit: [{ pathMatcher: path => path === googleChallengePath, window: 60, max: 10 }],
    endpoints: {
      googleChallenge: createAuthEndpoint(googleChallengePath, {
        method: 'POST', body: googleChallengeRequest, metadata: { noStore: true },
      }, async ctx => {
        requireNativeGoogle(ctx.context, ctx.request);
        if (ctx.request?.signal.aborted) throw new APIError('BAD_REQUEST', invalidProof);
        const now = Date.now();
        for (const [key, issued] of pending) if (!current(issued, now)) pending.delete(key);
        if (pending.size >= maxPending) throw new APIError('TOO_MANY_REQUESTS', {
          code: 'challenge_limit', message: 'Try Google sign-in again later.',
        });
        const value = randomBytes(32).toString('base64url');
        pending.set(value, now);
        return ctx.json({ nonce: value });
      }),
    },
    hooks: { before: [{
      matcher: ctx => ctx.path === '/sign-in/social' && ctx.body?.provider === 'google' && ctx.body.idToken !== undefined,
      handler: createAuthMiddleware(async ctx => {
        requireNativeGoogle(ctx.context, ctx.request);
        const proof = googleProof.safeParse(ctx.body);
        if (!proof.success || !ctx.request) throw new APIError('BAD_REQUEST', invalidProof);
        const value = proof.data.idToken.nonce;
        const issued = pending.get(value);
        // Spend before the first asynchronous key lookup, even on failure or cancellation.
        pending.delete(value);
        if (issued === undefined || !current(issued, Date.now()) || ctx.request.signal.aborted)
          throw new APIError('UNAUTHORIZED', invalidProof);
        submitted.set(ctx.request, { nonce: value, issued });
      }),
    }] },
  };

  const validateUserInfo: ValidateUserInfo = ({ user, source }, ctx) => {
    if (source.oauth?.providerId !== 'google') return;
    const profile = claims.safeParse(source.oauth.profile);
    const now = Date.now();
    if (!ctx.request || ctx.request.signal.aborted || !profile.success || profile.data.exp * 1000 <= now ||
        user.emailVerified !== true || !user.email || user.email !== profile.data.email.toLowerCase() || isPhoneEmail(user.email) ||
        source.action === 'link-account') return { error: invalidProof.code };
    if (ctx.path === '/sign-in/social') {
      const challenge = submitted.get(ctx.request);
      if (!challenge || !current(challenge.issued, now) || source.oauth.profile?.nonce !== challenge.nonce)
        return { error: invalidProof.code };
    } else if (!isGoogleCallback(ctx)) return { error: invalidProof.code };
    if (source.action === 'create-user' && !canRegister(user.email)) return { error: 'registration_unavailable' };
    verifiedUntil.set(ctx.request, profile.data.exp * 1000);
  };

  function assertSession(ctx: GenericEndpointContext | null, createdId?: string) {
    if (!ctx) return;
    const native = ctx.path === '/sign-in/social' && ctx.body?.provider === 'google';
    if (!native && !isGoogleCallback(ctx)) return;
    const now = Date.now();
    if (!ctx.request || ctx.request.signal.aborted || now >= (verifiedUntil.get(ctx.request) ?? 0))
      throw new APIError('UNAUTHORIZED', invalidProof);
    if (native) {
      const challenge = submitted.get(ctx.request);
      if (!challenge || !current(challenge.issued, now)) throw new APIError('UNAUTHORIZED', invalidProof);
    }
    if (createdId) issuedSessions.set(ctx.request, createdId);
  }
  return { plugin, validateUserInfo, assertSession };
}
