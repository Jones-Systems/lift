import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { requestGoogleIdentity } from '../native/googleSignIn';
import { requestFacebookIdentity } from '../native/facebookSignIn';
import { LifecycleError, type SocialMethod } from './contracts';

// Obtain a fresh assertion without replacing the session that owns the saved deletion request.
export async function requestDeletionIdentity(method: SocialMethod, nonce: string) {
  if (method === 'apple') {
    const state = Crypto.randomUUID();
    const result = await AppleAuthentication.signInAsync({ nonce, state });
    if (result.state !== state || !result.identityToken) throw new LifecycleError('action_reauthentication_failed');
    return { token: result.identityToken, ...(result.authorizationCode ? { authorizationCode: result.authorizationCode } : {}) };
  }
  const result = await (method === 'google' ? requestGoogleIdentity(nonce) : requestFacebookIdentity(nonce));
  if (!result) throw new LifecycleError('action_reauthentication_failed');
  return result;
}
