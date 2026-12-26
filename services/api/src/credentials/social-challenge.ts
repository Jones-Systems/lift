import { randomBytes } from 'node:crypto';
import type { AuthContext, BetterAuthPlugin, GenericEndpointContext } from 'better-auth';
import { APIError, createAuthEndpoint, createAuthMiddleware } from 'better-auth/api';
import { z } from 'zod';

export const challengeRequest = z.object({}).strict();
const nonce = z.string().regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/);
const proof = (provider: 'google' | 'facebook', token: z.ZodString) => z.object({
  provider: z.literal(provider), idToken: z.object({ token, nonce }).strict(),
}).strict();

export const google = {
  id: 'google', name: 'Google', path: '/google/challenge',
  proof: proof('google', z.string().max(16000).regex(/^\S+$/)),
} as const;
export const facebook = {
  id: 'facebook', name: 'Facebook', path: '/facebook/challenge',
  // Better Auth also supports opaque Graph tokens. Limited Login accepts only compact signed JWTs.
  proof: proof('facebook', z.string().max(16000).regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)),
} as const;

const lifetimeMs = 300_000;
const maxPending = 1024;
const current = (issued: number, now: number) => now >= issued && now - issued < lifetimeMs;

// Only a session created by this exact request can be discarded by the proxy.
const issuedSessions = new WeakMap<Request, { id: string; error: string }>();
export function takeSocialSession(request: Request) {
  const session = issuedSessions.get(request);
  issuedSessions.delete(request);
  return session;
}

export function createSocialChallenge(provider: typeof google | typeof facebook,
  available: (context: AuthContext) => boolean, guardCallback?: (ctx: GenericEndpointContext) => boolean) {
  // Each provider and auth instance owns its own challenges. Restarts and other instances fail closed.
  const pending = new Map<string, number>();
  const submitted = new WeakMap<Request, { nonce: string; issued: number }>();
  const verifiedUntil = new WeakMap<Request, number>();
  const invalidProof = { code: `invalid_${provider.id}_proof`, message: `${provider.name} sign-in could not be verified.` };

  function requireNative(context: AuthContext, request: Request | undefined) {
    if (!available(context)) throw new APIError('NOT_FOUND', { code: 'not_found', message: 'not_found' });
    const origin = request?.headers.get('origin');
    if (origin != null && !context.isTrustedOrigin(origin)) throw new APIError('FORBIDDEN', { code: 'invalid_origin', message: 'Invalid origin.' });
  }

  const plugin: BetterAuthPlugin = {
    id: `form-${provider.id}-challenge`,
    rateLimit: [{ pathMatcher: path => path === provider.path, window: 60, max: 10 }],
    endpoints: {
      [provider.id + 'Challenge']: createAuthEndpoint(provider.path, {
        method: 'POST', body: challengeRequest, metadata: { noStore: true },
      }, async ctx => {
        requireNative(ctx.context, ctx.request);
        if (ctx.request?.signal.aborted) throw new APIError('BAD_REQUEST', invalidProof);
        const now = Date.now();
        for (const [key, issued] of pending) if (!current(issued, now)) pending.delete(key);
        if (pending.size >= maxPending) throw new APIError('TOO_MANY_REQUESTS', {
          code: 'challenge_limit', message: `Try ${provider.name} sign-in again later.`,
        });
        const value = randomBytes(32).toString('base64url');
        pending.set(value, now);
        return ctx.json({ nonce: value });
      }),
    },
    hooks: { before: [{
      matcher: ctx => ctx.path === '/sign-in/social' && ctx.body?.provider === provider.id && ctx.body.idToken !== undefined,
      handler: createAuthMiddleware(async ctx => {
        requireNative(ctx.context, ctx.request);
        const input = provider.proof.safeParse(ctx.body);
        if (!input.success || !ctx.request) throw new APIError('BAD_REQUEST', invalidProof);
        const value = input.data.idToken.nonce;
        const issued = pending.get(value);
        // Spend before the first asynchronous key lookup, even on failure or cancellation.
        pending.delete(value);
        if (issued === undefined || !current(issued, Date.now()) || ctx.request.signal.aborted)
          throw new APIError('UNAUTHORIZED', invalidProof);
        submitted.set(ctx.request, { nonce: value, issued });
      }),
    }] },
  };

  function acceptVerifiedProfile(ctx: GenericEndpointContext, claimNonce: unknown, exp: number) {
    const now = Date.now();
    if (!ctx.request || ctx.request.signal.aborted || !(exp * 1000 > now)) return { error: invalidProof.code };
    if (ctx.path === '/sign-in/social') {
      const challenge = submitted.get(ctx.request);
      if (!challenge || !current(challenge.issued, now) || claimNonce !== challenge.nonce)
        return { error: invalidProof.code };
    } else if (!guardCallback?.(ctx)) return { error: invalidProof.code };
    verifiedUntil.set(ctx.request, exp * 1000);
  }

  function assertSession(ctx: GenericEndpointContext | null, createdId?: string) {
    if (!ctx) return;
    const native = ctx.path === '/sign-in/social' && ctx.body?.provider === provider.id;
    if (!native && !guardCallback?.(ctx)) return;
    const now = Date.now();
    if (!ctx.request || ctx.request.signal.aborted || now >= (verifiedUntil.get(ctx.request) ?? 0))
      throw new APIError('UNAUTHORIZED', invalidProof);
    if (native) {
      const challenge = submitted.get(ctx.request);
      if (!challenge || !current(challenge.issued, now)) throw new APIError('UNAUTHORIZED', invalidProof);
    }
    if (createdId) issuedSessions.set(ctx.request, { id: createdId, error: invalidProof.code });
  }
  return { plugin, acceptVerifiedProfile, assertSession };
}
