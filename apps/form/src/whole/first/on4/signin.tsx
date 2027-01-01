// The three official buttons, equal in size and weight, in one column.
// Apple: artwork from Apple's own button service. Google: the button as Google's sign-in library draws it. Both are shown
// whole, in their own proportions, and never recolored. Facebook: Meta's published SDK values (its blue, its logo path,
// its words); the shipping app should use the SDK's own button.
//   https://developer.apple.com/design/human-interface-guidelines/sign-in-with-apple
//   https://developers.google.com/identity/branding-guidelines
//   https://developers.facebook.com/docs/facebook-login/userexperience
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Provider } from './model';
import { SIGN_IN } from './stills';
import { makeStyles } from '../../look';
import { ios, meta, paint, round, see, size } from './tokens';
import { FB_LOGO } from './facebookLogo';

export const PROVIDERS: Record<Provider, string> = { apple: 'Apple', google: 'Google', facebook: 'Facebook' };
export function SignInButtons({ onPick }: { onPick: (provider: Provider) => void }) { const s = useS();
  return (
    <View style={s.column}>
      {(['apple', 'google', 'facebook'] as const).map((p) => (
        <Pressable key={p} testID={`on4-signin-${p}`} accessibilityRole="button" accessibilityLabel={`Continue with ${PROVIDERS[p]}`} onPress={() => onPick(p)} style={({ pressed }) => [s.button, p === 'facebook' && s.facebook, pressed && s.pressed]}>
          {p === 'facebook' ? <><Svg width={meta.logo} height={meta.logo} viewBox={FB_LOGO.box}><Path d={FB_LOGO.path} fill={meta.white} /></Svg><Text allowFontScaling={false} style={s.words}>Continue with Facebook</Text></>
            : <Image source={SIGN_IN[p]} resizeMode="contain" style={s.art} accessible={false} />}
        </Pressable>
      ))}
    </View>
  );
}
const useS = makeStyles(({ c }) => { const color = paint(c); return {
  column: { gap: size.signGap, alignItems: 'center' }, button: { width: size.signW, height: size.signH }, pressed: { opacity: see.press }, art: { width: size.signW, height: size.signH },
  facebook: { backgroundColor: meta.blue, borderRadius: round.s / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: meta.gap }, words: { color: meta.white, fontFamily: ios.font, fontWeight: '600', fontSize: meta.size, lineHeight: meta.line },
}; });
