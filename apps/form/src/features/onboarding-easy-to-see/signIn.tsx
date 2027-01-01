// The official sign-in buttons. Apple's and Google's are the companies' own published button images, shown whole at
// their own proportions. Facebook's follows Meta's own button: its logo path, blue, white and words.
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { face, signIn as B } from './tokens';
import type { Provider } from './model';

const META_LOGO = 'M1365.33 682.67C1365.33 305.64 1059.69 0 682.67 0C305.64 0 0 305.64 0 682.67C0 1023.41 249.64 1305.83 576 1357.04L576 880L402.67 880L402.67 682.67L576 682.67L576 532.27C576 361.17 677.92 266.67 833.85 266.67C908.54 266.67 986.67 280 986.67 280L986.67 448L900.58 448C815.78 448 789.33 500.62 789.33 554.61L789.33 682.67L978.67 682.67L948.4 880L789.33 880L789.33 1357.04C1115.69 1305.83 1365.33 1023.41 1365.33 682.67Z';

export function SignInButtons({ onPick }: { onPick: (provider: Provider) => void }) {
  /* eslint-disable @typescript-eslint/no-require-imports */
  return (
    <View style={s.all}>
      <Pressable testID="ets-apple" accessibilityRole="button" accessibilityLabel="Continue with Apple" onPress={() => onPick('apple')} style={s.one}><Image source={require('./assets/signin/apple.png')} style={s.picture} resizeMode="contain" /></Pressable>
      <Pressable testID="ets-google" accessibilityRole="button" accessibilityLabel="Continue with Google" onPress={() => onPick('google')} style={s.one}><Image source={require('./assets/signin/google.png')} style={s.picture} resizeMode="contain" /></Pressable>
      <Pressable testID="ets-facebook" accessibilityRole="button" accessibilityLabel="Continue with Facebook" onPress={() => onPick('facebook')} style={[s.one, s.facebook]}>
        <Svg width={B.fbLogo} height={B.fbLogo} viewBox="0 0 1365.33 1365.33"><Path d={META_LOGO} fill={B.fbWhite} /></Svg>
        <Text allowFontScaling={false} style={s.words}>Continue with Facebook</Text>
      </Pressable>
    </View>
  );
}
/** The sample name a signed-in account brings. Nobody real, and no account is opened. */
export const SAMPLE_NAME = 'Sam';
export const PROVIDER_NAMES: Readonly<Record<Provider, string>> = { apple: 'Apple', google: 'Google', facebook: 'Facebook' };

const s = StyleSheet.create({
  all: { gap: B.gap, alignItems: 'center' }, one: { width: '100%', maxWidth: B.max, aspectRatio: B.appleRatio }, picture: { width: '100%', height: '100%' },
  facebook: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: B.fbGap, backgroundColor: B.fbBlue, borderRadius: B.radius }, words: { color: B.fbWhite, fontFamily: face.strong, fontSize: B.fbText },
});
