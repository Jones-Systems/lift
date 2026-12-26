import { requireNativeView } from 'expo';
import * as Apple from 'expo-apple-authentication';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';
import type { IdentityProvider } from '../../api/transport';
import { googleSignInAvailable } from '../../native/googleSignIn';
import { useAnnounce } from '../shared/announce';
import { t } from '../shared/tokens';
import { OutlineAction, Stack, Txt } from '../shared/ui';

type Props = { active: IdentityProvider | null; onPress: (provider: IdentityProvider) => void };
export type SignInButtons = ComponentType<Props>;
const buttonSize = { height: t.space.s48, width: '100%' } as const;

function loadGoogleButton() {
  try {
    if (googleSignInAvailable())
      return requireNativeView<ViewProps & { disabled: boolean; onPress: () => void }>('FormGoogleSignIn');
  } catch { /* A missing Google view must leave other providers available. */ }
  return null;
}

export async function loadNativeSignInButtons({ google, facebook } = { google: true, facebook: false }): Promise<SignInButtons | null> {
  if (!await Apple.isAvailableAsync()) return null;
  const GoogleButton = google ? loadGoogleButton() : null;
  if (!GoogleButton && !facebook) return null;
  return function NativeSignInButtons({ active, onPress }: Props) {
    const disabled = active !== null;
    const waiting = active === 'apple' ? 'Waiting for Apple…' : active === 'google' ? 'Waiting for Google…'
      : active === 'facebook' ? 'Waiting for Facebook…' : undefined;
    useAnnounce(waiting);
    return (
      <Stack gap="s12">
        <Apple.AppleAuthenticationButton testID="a-signin-apple"
          buttonType={Apple.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={Apple.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
          style={buttonSize} accessibilityHint={waiting}
          accessibilityState={{ disabled, busy: active === 'apple' }} pointerEvents={disabled ? 'none' : 'auto'}
          onPress={() => { if (!disabled) onPress('apple'); }} />
        {GoogleButton ? <GoogleButton testID="a-signin-google" style={buttonSize} accessibilityHint={waiting}
          accessibilityState={{ disabled, busy: active === 'google' }} disabled={disabled}
          onPress={() => { if (!disabled) onPress('google'); }} /> : null}
        {facebook ? <OutlineAction label="Continue with Facebook" testID="a-signin-facebook"
          loading={active === 'facebook'} disabled={disabled}
          onPress={() => { if (!disabled) onPress('facebook'); }} /> : null}
        {waiting ? (
          <Txt role="meta" tone="secondary" accessibilityLiveRegion="polite">{waiting}</Txt>
        ) : null}
      </Stack>
    );
  };
}
