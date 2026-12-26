import type { AuthContext, BetterAuthOptions, GenericEndpointContext } from 'better-auth';
import { verifyGoogleIdToken } from 'better-auth/social-providers';
import { z } from 'zod';
import { isPhoneEmail } from '../phone/index.js';
import { createSocialChallenge, google } from './social-challenge.js';

const claims = z.object({
  sub: z.string().regex(/^[\x21-\x7e]{1,255}$/),
  aud: z.string().min(1),
  iat: z.number().int().positive(), exp: z.number().int().positive(),
  email: z.email().max(254), email_verified: z.literal(true),
});
type ValidateUserInfo = NonNullable<NonNullable<BetterAuthOptions['user']>['validateUserInfo']>;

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

export function createGoogleAuth(canRegister: (email: string) => boolean) {
  const { plugin, acceptVerifiedProfile, assertSession } = createSocialChallenge(google,
    context => nativeGoogleAvailable(context.socialProviders.find(item => item.id === 'google')?.options), isGoogleCallback);
  plugin.init = context => {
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
  };

  const validateUserInfo: ValidateUserInfo = ({ user, source }, ctx) => {
    if (source.oauth?.providerId !== 'google') return;
    const profile = claims.safeParse(source.oauth.profile);
    if (!profile.success || user.emailVerified !== true || !user.email ||
        user.email !== profile.data.email.toLowerCase() || isPhoneEmail(user.email) ||
        source.action === 'link-account') return { error: 'invalid_google_proof' };
    const invalid = acceptVerifiedProfile(ctx, source.oauth.profile?.nonce, profile.data.exp);
    if (invalid) return invalid;
    if (source.action === 'create-user' && !canRegister(user.email)) return { error: 'registration_unavailable' };
  };
  return { plugin, validateUserInfo, assertSession };
}
