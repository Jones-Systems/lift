// The first screen. It shows what happens here instead of describing it: a few words, and the plan they change. Then the
// three sign-in buttons, as the companies draw them.
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../variants/a/art';
import { t } from '../../variants/a/theme';
import { standingArt } from '../../variants/d/body/stillAssets';
import { k, skin, worldPalette } from '../../variants/d/tokens';
import { Credit, Hill, Link, Rise, Txt, useRoomy } from '../../variants/d/ui';
import { Lit } from './parts';
import { c, hue } from './tokens';

const APPLE = require('./assets/continue-with-apple.png'), GOOGLE = require('./assets/google-g.png'), FACEBOOK = require('./assets/facebook-f.png');
export type Account = 'Apple' | 'Google' | 'Facebook';
const WORDS = 'I want to pick up my grandson. Getting off the floor is hard.', LIGHTS = [{ start: 10, end: 29, part: 'wants' as const }, { start: 31, end: 60, part: 'moves' as const }];

export function Welcome({ top, bottom, onSignIn, onExisting }: { top: number; bottom: number; onSignIn: (x: Account) => void; onExisting: () => void }) {
  const roomy = useRoomy();
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.grow, { paddingBottom: bottom }]} showsVerticalScrollIndicator={false} testID="on20-welcome">
      <View style={[s.hero, { paddingTop: top + t.space.s16 }]}>
        <View style={s.heroWords}><Txt role="display" accessibilityRole="header">{roomy ? 'Tell me about you.' : 'Tell me\nabout you.'}</Txt><Txt role="body" style={s.lead}>I’ll make a strength plan that fits.</Txt></View>
        {roomy ? null : <Image source={standingArt} style={s.person} resizeMode="contain" accessible={false} />}
      </View>
      <Hill />
      <View style={s.page}>
        <View style={s.demo} accessible accessibilityLabel={`For example. You say: ${WORDS} Your plan: chair stands, to get up more easily. Lifting from low down, for your grandson. Nothing on the floor yet.`}>
          <Txt role="caption" style={s.soft}>You say</Txt>
          <Lit words={`“${WORDS}”`} lights={LIGHTS.map((l) => ({ ...l, start: l.start + 1, end: l.end + 1 }))} />
          <Txt role="caption" style={[s.soft, s.gap]}>Your plan</Txt>
          {['Chair stands, for getting up', 'Lifting from low down, for your grandson', 'No exercises on the floor yet'].map((x, i) => <Rise key={x} order={i + 4}><View style={s.line}><Icon name="check" size={k.iconSmall} color={skin.action} /><Txt role="body" style={s.fill}>{x}</Txt></View></Rise>)}
        </View>
        <View style={s.buttons}>
          <Pressable testID="on20-apple" accessibilityRole="button" accessibilityLabel="Continue with Apple" onPress={() => onSignIn('Apple')} style={({ pressed }) => [s.apple, pressed && s.faded]}><Image source={APPLE} style={s.appleArt} resizeMode="contain" accessible={false} /></Pressable>
          <Pressable testID="on20-google" accessibilityRole="button" accessibilityLabel="Continue with Google" onPress={() => onSignIn('Google')} style={({ pressed }) => [s.brand, s.google, pressed && s.faded]}><Image source={GOOGLE} style={s.brandIcon} accessible={false} /><Txt role="button" maxFontSizeMultiplier={1.4} style={s.googleText}>Continue with Google</Txt></Pressable>
          <Pressable testID="on20-facebook" accessibilityRole="button" accessibilityLabel="Continue with Facebook" onPress={() => onSignIn('Facebook')} style={({ pressed }) => [s.brand, s.facebook, pressed && s.faded]}><Image source={FACEBOOK} style={s.brandIcon} accessible={false} /><Txt role="button" maxFontSizeMultiplier={1.4} style={s.facebookText}>Continue with Facebook</Txt></Pressable>
        </View>
        <Link label="I already have an account" onPress={onExisting} style={s.centre} testID="on20-existing" />
      </View>
      <Credit />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, soft: { color: skin.soft }, faded: { opacity: k.faded }, centre: { alignSelf: 'center' }, gap: { marginTop: t.space.s12 },
  hero: { backgroundColor: worldPalette.sun.sky[0], paddingHorizontal: k.gutter, paddingBottom: k.hill + t.space.s16, minHeight: c.hero, justifyContent: 'center', overflow: 'hidden' }, heroWords: { maxWidth: c.heroWords }, lead: { marginTop: t.space.s8, maxWidth: k.stage.least }, person: { position: 'absolute', right: 0, bottom: 0, width: c.heroWide, height: c.heroArt },
  page: { paddingHorizontal: k.gutter, backgroundColor: skin.panel, flexGrow: 1 }, demo: { gap: t.space.s4 }, line: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  buttons: { marginTop: t.space.s20, gap: t.space.s12 }, apple: { height: c.appleHigh, alignItems: 'center' }, appleArt: { width: '100%', maxWidth: c.appleWide, height: c.appleHigh }, brand: { minHeight: c.brand, width: '100%', maxWidth: c.appleWide, alignSelf: 'center', borderRadius: c.brandRadius, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space.s12, paddingHorizontal: t.space.s16 }, brandIcon: { width: c.brandIcon, height: c.brandIcon },
  google: { backgroundColor: hue.google, borderWidth: c.rule, borderColor: hue.googleEdge }, googleText: { color: hue.onGoogle }, facebook: { backgroundColor: hue.facebook }, facebookText: { color: hue.onFacebook },
});
