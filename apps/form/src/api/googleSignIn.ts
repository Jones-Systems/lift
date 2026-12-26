import * as AppleAuthentication from 'expo-apple-authentication';
import { googleSignInAvailable, requestGoogleIdentity } from '../native/googleSignIn';
import { formApi } from './client';
import { formResources } from './resources';
import { signInWithNativeChallenge, type AuthAttemptGuard } from './transport';

export function signInWithGoogle(guard?: AuthAttemptGuard) {
  return signInWithNativeChallenge('google', formApi, {
    available: googleSignInAvailable,
    capabilities: formResources.capabilities,
    appleAvailable: AppleAuthentication.isAvailableAsync,
    requestIdentity: requestGoogleIdentity,
  }, guard);
}
