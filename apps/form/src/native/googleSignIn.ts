import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { AppState, Platform } from 'react-native';

type GoogleSignInNative = {
  isAvailable(): boolean;
  requestIdentity(nonce: string): Promise<string | null>;
};

function configuredModule(): GoogleSignInNative | null {
  if (Platform.OS !== 'ios') return null;
  try {
    if (isRunningInExpoGo()) return null;
    const native = requireOptionalNativeModule<GoogleSignInNative>('FormGoogleSignIn');
    return native?.isAvailable() === true && typeof native.requestIdentity === 'function' ? native : null;
  } catch {
    return null;
  }
}

export function googleSignInAvailable(): boolean {
  return configuredModule() !== null;
}

// A lost bridge reply must not leave the screen waiting past the challenge lifetime.
const challengeLifetimeMs = 300_000;
let pending: Promise<string | null> | null = null;

function interrupted() {
  return Object.assign(new Error('Google sign-in was interrupted.'), { code: 'google_interrupted' });
}

async function waitForIdentity(native: GoogleSignInNative, nonce: string) {
  if (pending || AppState.currentState === 'background') throw interrupted();
  let subscription: ReturnType<typeof AppState.addEventListener> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  const expiresAt = Date.now() + challengeLifetimeMs;
  let interrupt!: () => void;
  const interruption = new Promise<never>((_, reject) => {
    interrupt = () => reject(interrupted());
  });
  try {
    subscription = AppState.addEventListener('change', state => {
      // Ordinary provider UI can cause inactive → active without leaving the app.
      if (state === 'background' || Date.now() >= expiresAt) interrupt();
    });
    deadline = setTimeout(interrupt, challengeLifetimeMs);
    const request = Promise.resolve(native.requestIdentity(nonce));
    pending = request;
    // Only the matching bridge reply can release this slot. A timeout says
    // nothing about the SDK session, which is owned separately on iOS.
    const result = request.finally(() => {
      if (pending === request) pending = null;
    });
    const token = await Promise.race([result, interruption]);
    if (Date.now() >= expiresAt) throw interrupted();
    return token;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'google_interrupted') throw interrupted();
    throw new Error('Google sign-in failed.');
  } finally {
    subscription?.remove();
    if (deadline !== undefined) clearTimeout(deadline);
  }
}

export async function requestGoogleIdentity(nonce: string): Promise<{ token: string } | null> {
  if (typeof nonce !== 'string' || !/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(nonce)) {
    throw new Error('Invalid Google sign-in challenge.');
  }
  const native = configuredModule();
  if (!native) throw new Error('Google sign-in is unavailable.');

  const token = await waitForIdentity(native, nonce);
  if (token === null) return null;
  // Keep the bridge limited to one bounded ID token. The server owns verification.
  if (typeof token !== 'string' || token.length > 16000 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('Invalid Google sign-in response.');
  }
  return { token };
}
