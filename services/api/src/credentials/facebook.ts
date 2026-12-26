import type { AuthContext, BetterAuthOptions } from 'better-auth';
import { z } from 'zod';
import { facebookConfiguration } from '../configuration.js';
import { isPhoneEmail } from '../phone/index.js';
import { createSocialChallenge, facebook } from './social-challenge.js';

const email = z.email().max(254);
const limitedLoginClaims = z.object({
  sub: z.string().regex(/^[\x21-\x7e]{1,255}$/), jti: z.string().min(1),
  aud: z.string().min(1), exp: z.number().int().positive(), email,
  name: z.string().optional(), picture: z.string().optional(),
});
const verifyLimitedLoginClaims = (claims: Record<string, unknown>) => limitedLoginClaims.safeParse(claims).success;

// Only the standard, single-app provider can opt in. In particular, reject callbacks
// that would replace Better Auth's verification or change the identity it returns.
function limitedLoginVerifier(context: AuthContext) {
  if (typeof context.options.socialProviders?.facebook !== 'object') return;
  const provider = context.socialProviders.find(item => item.id === 'facebook');
  const config = facebookConfiguration.safeParse(provider?.options);
  const verifier = provider?.idToken;
  if (config.success && config.data.limitedLogin === true && verifier && 'jwks' in verifier && typeof verifier.jwks === 'function' &&
      verifier.audience === config.data.clientId && verifier.issuer === 'https://www.facebook.com' &&
      verifier.algorithms?.length === 1 && verifier.algorithms[0] === 'RS256') return verifier;
}

export function nativeFacebookAvailable(context: AuthContext) {
  const verifier = limitedLoginVerifier(context);
  return verifier?.verifyClaims === verifyLimitedLoginClaims && verifier.allowOpaqueToken === false;
}

export function createFacebookAuth(canRegister: (email: string) => boolean) {
  const { plugin, acceptVerifiedProfile, assertSession } = createSocialChallenge(facebook, nativeFacebookAvailable);
  plugin.init = context => {
    const verifier = limitedLoginVerifier(context);
    if (!verifier || verifier.verifyClaims) return;
    // Keep Better Auth's signature, issuer, audience and nonce checks. Require Meta's
    // Limited Login claims before Better Auth reads the profile to resolve an account.
    verifier.allowOpaqueToken = false;
    verifier.maxTokenAge = '10m';
    verifier.verifyClaims = verifyLimitedLoginClaims;
  };
  const validateUserInfo: NonNullable<NonNullable<BetterAuthOptions['user']>['validateUserInfo']> = ({ user, source }, ctx) => {
    const denied = validateFacebookUser(user.email, source.action, canRegister);
    if (denied || ctx.path !== '/sign-in/social') return denied;
    const profile = source.oauth?.profile;
    if (typeof profile?.exp !== 'number' || typeof profile.email !== 'string' ||
        user.email !== profile.email.toLowerCase() || user.emailVerified !== false) return { error: 'invalid_facebook_proof' };
    return acceptVerifiedProfile(ctx, profile.nonce, profile.exp);
  };
  return { plugin, validateUserInfo, assertSession };
}

export function validateFacebookUser(address: unknown, action: string, canRegister: (email: string) => boolean) {
  const parsed = email.safeParse(address);
  if (!parsed.success || isPhoneEmail(parsed.data)) return { error: 'facebook_email_required' };
  if (action === 'link-account') return { error: 'account_linking_disabled' };
  if (action === 'create-user' && !canRegister(parsed.data)) return { error: 'registration_unavailable' };
}

// Better Auth rejects absent email before invoking validateUserInfo.
export function facebookCallbackResponse(response: Response) {
  const location = response.headers.get('location');
  if (!location || response.status < 300 || response.status >= 400) return response;
  const mapped = location.replace(/([?&]error=)email_not_found(?=&|#|$)/, '$1facebook_email_required');
  if (mapped === location) return response;
  const headers = new Headers(response.headers);
  headers.set('location', mapped);
  return new Response(response.body, { status: response.status, headers });
}

export function tokenPolicy(provider: string | undefined) {
  if (provider === 'facebook') return { data: { accessToken: null, refreshToken: null, idToken: null } };
  if (provider === 'google') return { data: { idToken: null } };
}
