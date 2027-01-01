// Signing in, as the companies draw their buttons. Kept apart from the welcome so the app's shared set can take its place.
import { Image } from 'react-native';
import { Tap, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { brand, z } from './tokens';

const APPLE = require('./assets/continue-with-apple.png'), GOOGLE = require('./assets/google-g.png'), FACEBOOK = require('./assets/facebook-f.png');
export type Account = 'Apple' | 'Google' | 'Facebook';
export function SignIn({ onSignIn }: { onSignIn: (from: Account) => void }) {
  const s = useStyles();
  return <>
    <Tap testID="on20-apple" label="Continue with Apple" onPress={() => onSignIn('Apple')} style={s.apple}><Image source={APPLE} style={s.appleArt} resizeMode="contain" accessible={false} /></Tap>
    <Tap testID="on20-google" label="Continue with Google" onPress={() => onSignIn('Google')} style={[s.brand, s.google]}><Image source={GOOGLE} style={s.icon} accessible={false} /><Txt role="button" maxFontSizeMultiplier={1.4} style={s.googleText}>Continue with Google</Txt></Tap>
    <Tap testID="on20-facebook" label="Continue with Facebook" onPress={() => onSignIn('Facebook')} style={[s.brand, s.facebook]}><Image source={FACEBOOK} style={s.icon} accessible={false} /><Txt role="button" maxFontSizeMultiplier={1.4} style={s.facebookText}>Continue with Facebook</Txt></Tap>
  </>;
}
const useStyles = makeStyles(() => ({
  apple: { ...z.brand, alignItems: 'center' }, appleArt: { width: '100%', ...z.brandWide, ...z.brand }, brand: { minHeight: z.brand.height, width: '100%', ...z.brandWide, alignSelf: 'center', ...z.brandRadius, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s12, paddingHorizontal: space.s16 }, icon: z.brandIcon,
  google: { backgroundColor: brand.google, borderWidth: size.line, borderColor: brand.googleEdge }, googleText: { color: brand.onGoogle }, facebook: { backgroundColor: brand.facebook }, facebookText: { color: brand.onFacebook },
}));
