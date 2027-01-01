// The shared sign-in set by itself, so each of its moments can be opened and checked. `dark=1` shows it on a dark page.
import { ScrollView, View } from 'react-native';
import { SignIn as Plain, SignInLook, signInDark, type Moment } from '../../../sign-in';
import { useForm } from '../../core/store';
import type { Screens } from '../../core/screen';
import type { Facts, Params } from '../../core/types';
import { IconButton, Txt } from '../../kit';
import { size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { SignIn } from '../../SignIn';

const start = { moment: 'buttons' as Moment };
const moments: Moment[] = ['waiting', 'failed', 'canceled', 'unavailable', 'email', 'wrong', 'new', 'forgot', 'sent'];
function Screen({ p }: { p: Params }) {
  const { c } = useLook(), { mine, back, home, say } = useForm(), [{ moment }] = mine('signIn', start), spot = useSpot(), dark = p.dark === '1';
  const done = () => { home('today'); say('You’re in. This is a preview, so nothing was saved.'); };
  return <View testID="sign-in-set" style={{ flex: 1, backgroundColor: dark ? signInDark.page : c.page }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: spot.top, paddingBottom: spot.bottom + space.s24, paddingHorizontal: size.gutter, gap: space.s24 }}>
    <View style={{ alignSelf: 'flex-start' }}><IconButton icon="x" label="Close" onPress={back} testID="sign-in-close" /></View>
    {moments.indexOf(moment) > 3 ? null : <Txt role="display" accessibilityRole="header" style={dark ? { color: signInDark.ink } : null}>Sign in to Form</Txt>}
    {dark ? <SignInLook scheme="dark"><Plain moment={moment} onDone={done} /></SignInLook> : <SignIn moment={moment} onDone={done} />}
  </ScrollView></View>;
}
export const screens: Screens = { 'sign-in-set': { title: 'Sign in', Component: Screen, place: 'cover', states: Object.fromEntries(moments.map((moment) => [moment, (f: Facts): Facts => ({ ...f, areas: { ...f.areas, signIn: { moment } } })])) } };
