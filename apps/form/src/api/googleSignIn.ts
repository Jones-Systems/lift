import * as AppleAuthentication from 'expo-apple-authentication';
import { googleSignInAvailable, requestGoogleIdentity } from '../native/googleSignIn';
import { ApiError, formApi } from './client';
import { formResources } from './resources';
import { googleSignInConfigured, type AuthAttemptGuard } from './transport';

export async function signInWithGoogle(guard?: AuthAttemptGuard) {
  const context = formApi.captureAuthContext();
  const assertCurrent = () => {
    if (!context.isCurrent() || (guard && !guard.isCurrent()))
      throw new ApiError(409, 'session_changed', 'This sign-in attempt ended.');
  };
  assertCurrent();
  if (!formApi.usesHttps || !googleSignInAvailable())
    throw new ApiError(501, 'google_unavailable', 'Google sign-in is unavailable on this device.');

  const capabilities = await formResources.capabilities();
  assertCurrent();
  if (!googleSignInConfigured(capabilities?.authentication))
    throw new ApiError(501, 'google_unconfigured', 'Google sign-in is not connected yet.');
  const appleAvailable = await AppleAuthentication.isAvailableAsync().catch(() => false);
  assertCurrent();
  if (!appleAvailable)
    throw new ApiError(501, 'google_unavailable', 'Google sign-in is unavailable on this device.');

  const { nonce } = await formApi.googleChallenge(guard);
  assertCurrent();
  const identity = await requestGoogleIdentity(nonce).catch(error => {
    assertCurrent();
    if (error?.code === 'google_interrupted')
      throw new ApiError(409, 'google_interrupted', 'Google sign-in was interrupted.');
    throw new ApiError(401, 'invalid_google_response', 'Google sign-in could not be verified.');
  });
  assertCurrent();
  if (identity === null) throw new ApiError(0, 'ERR_REQUEST_CANCELED', 'Google sign-in was canceled.');

  // authenticate advances the transport generation itself. Keep the original route guard through storage.
  return formApi.signInIdentity('google', { token: identity.token, nonce }, guard);
}
