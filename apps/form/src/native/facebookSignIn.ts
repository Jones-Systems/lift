import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { AppState, Platform } from 'react-native';

type FacebookSignInNative = {
  isAvailable(): boolean;
  requestIdentity(nonce: string): Promise<string | null>;
};

function configuredModule(): FacebookSignInNative | null {
  if (Platform.OS !== 'ios') return null;
  try {
    if (isRunningInExpoGo()) return null;
    const native = requireOptionalNativeModule<FacebookSignInNative>('FormFacebookSignIn');
    return native?.isAvailable() === true && typeof native.requestIdentity === 'function' ? native : null;
  } catch {
    return null;
  }
}

export function facebookSignInAvailable(): boolean {
  return configuredModule() !== null;
}

const challengeLifetimeMs = 300_000;
let pending = false;

function interrupted() {
  return Object.assign(new Error('Facebook sign-in was interrupted.'), { code: 'facebook_interrupted' });
}

async function waitForIdentity(native: FacebookSignInNative, nonce: string) {
  if (pending || AppState.currentState === 'background') throw interrupted();
  const expiresAt = Date.now() + challengeLifetimeMs;
  let subscription: ReturnType<typeof AppState.addEventListener> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let interrupt!: () => void;
  const interruption = new Promise<never>((_, reject) => {
    interrupt = () => reject(interrupted());
  });
  try {
    subscription = AppState.addEventListener('change', state => {
      // The system sign-in sheet can briefly make the app inactive.
      if (state === 'background' || Date.now() >= expiresAt) interrupt();
    });
    deadline = setTimeout(interrupt, challengeLifetimeMs);
    // A JS timeout cannot cancel the underlying SDK session. Wait for the bridge
    // to settle before allowing a new challenge to reach the native module.
    const request = Promise.resolve(native.requestIdentity(nonce));
    pending = true;
    const token = await Promise.race([request.finally(() => { pending = false; }), interruption]);
    if (Date.now() >= expiresAt) throw interrupted();
    return token;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'facebook_interrupted') throw interrupted();
    throw new Error('Facebook sign-in failed.');
  } finally {
    subscription?.remove();
    if (deadline !== undefined) clearTimeout(deadline);
  }
}

export async function requestFacebookIdentity(nonce: string): Promise<{ token: string } | null> {
  if (typeof nonce !== 'string' || !/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(nonce)) {
    throw new Error('Invalid Facebook sign-in challenge.');
  }
  const native = configuredModule();
  if (!native) throw new Error('Facebook sign-in is unavailable.');

  const token = await waitForIdentity(native, nonce);
  if (token === null) return null;
  if (typeof token !== 'string' || token.length > 16_000 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('Invalid Facebook sign-in response.');
  }
  return { token };
}
