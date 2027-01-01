// The first screen. It shows what happens here instead of describing it: a few words, and the movements they choose. Then
// the sign-in buttons.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Rows, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person, Pic } from '../../person';
import { SignIn, type SignedIn } from '../../SignIn';
import { Clock, Lit } from './parts';
import { z } from './tokens';

const WORDS = '“I can’t get down on the floor, and I want to get up from my chair.”', LIGHTS = [{ start: 1, end: 30, part: 'moves' as const }, { start: 46, end: 66, part: 'wants' as const }];

export function Welcome({ top, bottom, onSignIn, onExisting }: { top: number; bottom: number; onSignIn: (who: SignedIn) => void; onExisting: () => void }) {
  const s = useStyles(), { roomy, short } = useLook(), [email, setEmail] = useState(false);
  return <View style={s.page}><ScrollView style={s.page} contentContainerStyle={{ paddingBottom: bottom }} showsVerticalScrollIndicator={false} testID="on20-welcome">
    {email ? <View style={{ height: top }} /> : <View style={[s.hero, { paddingTop: top }]}>
      {roomy ? null : <View style={s.person}><Person id="sit-to-stand" /></View>}
      <View style={roomy ? s.wide : s.words}><Txt role={short && !roomy ? 'pageTitle' : 'display'} accessibilityRole="header">Tell me about you</Txt><Txt tone="soft">Talk or type. I’ll make a strength plan that fits.</Txt></View>
    </View>}
    <View style={s.body}>
      {email ? null : <View style={s.demo} accessible accessibilityLabel={`For example. You say: ${WORDS} You get: sit to stand, for getting up. Wall push-up, no floor needed.`}>
        <Txt role="meta" tone="soft">You say</Txt><Lit words={WORDS} lights={LIGHTS} />
        <Txt role="meta" tone="soft" style={s.small}>You get</Txt>
        <Rows>{([['sit-to-stand', 'Sit to stand', 'For getting up'], ['wall-push-up', 'Wall push-up', 'No floor needed']] as const).map(([id, name, why]) => <View key={id} style={s.get}><Pic id={id} box={size.step} /><View style={s.fill}><Txt role="bodyStrong">{name}</Txt><Txt role="meta" tone="soft">{why}</Txt></View></View>)}</Rows>
      </View>}
      <View style={s.buttons}>
        <SignIn fresh onDone={onSignIn} onEmail={setEmail} />
        {email ? null : <Button small kind="plain" label="I already have an account" onPress={onExisting} testID="on20-existing" />}
      </View>
    </View>
  </ScrollView><Clock top={top} stage={!email} /></View>;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  page: { flex: 1, backgroundColor: c.page }, fill: { flex: 1, minWidth: 0 }, small: { marginTop: space.s8 },
  hero: { backgroundColor: c.stage, borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, paddingHorizontal: size.gutter, overflow: 'hidden', justifyContent: 'center', ...(roomy ? { paddingBottom: space.s24 } : short ? z.heroShort : z.hero) }, person: { position: 'absolute', right: -size.gutter, ...z.heroPerson }, words: { ...z.heroWords, gap: space.s8 }, wide: { gap: space.s8 },
  body: { paddingHorizontal: size.gutter, paddingTop: space.s16, gap: space.s20 }, demo: { gap: space.s4 }, get: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12, paddingVertical: space.s8 },
  buttons: { gap: space.s12 },
}));
