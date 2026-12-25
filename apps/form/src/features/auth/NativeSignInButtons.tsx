import { requireNativeView } from 'expo';
import * as Apple from 'expo-apple-authentication';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';
import { googleSignInAvailable } from '../../native/googleSignIn';
import { useAnnounce } from '../shared/announce';
import { t } from '../shared/tokens';
import { Stack, Txt } from '../shared/ui';

type Provider = 'apple' | 'google';
type Props = { active: Provider | null; onPress: (provider: Provider) => void };
export type SignInButtons = ComponentType<Props>;
const buttonSize = { height: t.space.s48, width: '100%' } as const;

export async function loadNativeSignInButtons(): Promise<SignInButtons | null> {
  if (!googleSignInAvailable() || !await Apple.isAvailableAsync()) return null;
  const GoogleButton = requireNativeView<ViewProps & { disabled: boolean; onPress: () => void }>('FormGoogleSignIn');
  return function NativeSignInButtons({ active, onPress }: Props) {
    const disabled = active !== null;
    const waiting = active === 'apple' ? 'Waiting for Apple…' : active === 'google' ? 'Waiting for Google…' : undefined;
    useAnnounce(waiting);
    return (
      <Stack gap="s12">
        <Apple.AppleAuthenticationButton testID="a-signin-apple"
          buttonType={Apple.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={Apple.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
          style={buttonSize} accessibilityHint={waiting}
          accessibilityState={{ disabled, busy: active === 'apple' }} pointerEvents={disabled ? 'none' : 'auto'}
          onPress={() => { if (!disabled) onPress('apple'); }} />
        <GoogleButton testID="a-signin-google" style={buttonSize} accessibilityHint={waiting}
          accessibilityState={{ disabled, busy: active === 'google' }} disabled={disabled}
          onPress={() => { if (!disabled) onPress('google'); }} />
        {waiting ? (
          <Txt role="meta" tone="secondary" accessibilityLiveRegion="polite">{waiting}</Txt>
        ) : null}
      </Stack>
    );
  };
}
