import * as AppleAuthentication from 'expo-apple-authentication';
import { facebookSignInAvailable, requestFacebookIdentity } from '../native/facebookSignIn';
import { formApi } from './client';
import { formResources } from './resources';
import { signInWithNativeChallenge, type AuthAttemptGuard } from './transport';

export function signInWithFacebook(guard?: AuthAttemptGuard) {
  return signInWithNativeChallenge('facebook', formApi, {
    available: facebookSignInAvailable,
    capabilities: formResources.capabilities,
    appleAvailable: AppleAuthentication.isAvailableAsync,
    requestIdentity: requestFacebookIdentity,
  }, guard);
}
