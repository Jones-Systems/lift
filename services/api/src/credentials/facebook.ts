import { z } from 'zod';
import { isPhoneEmail } from '../phone/index.js';

const email = z.email().max(254);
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
