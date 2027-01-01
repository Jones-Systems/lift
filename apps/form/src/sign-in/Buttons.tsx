// Google, Apple, Facebook and email as one matching set: white pills, a thin outline, the logo at the left, words in the middle.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BusyIndicator } from '../features/shared/inline';
import { Icon } from '../features/shared/icons';
import { useButtonSize, useSignInLook } from './look';
import { Logo } from './logos';
import { brand, font, part } from './tokens';
import type { Provider, Way } from './ways';

export const wayName: Record<Way, string> = { google: 'Google', apple: 'Apple', facebook: 'Facebook', email: 'email' };
export type ButtonState = 'ready' | 'waiting' | /** Another one is waiting. */ 'resting' | 'unavailable';
/** One button of the set. Use `SignInButtons` unless a screen offers a single way in. */
export function SignInButton({ way, state = 'ready', onPress, width = 0, testID = `sign-in-${way}` }: { way: Way; state?: ButtonState; onPress: () => void; /** Of the whole set, once it is known. */ width?: number; testID?: string }) {
  const { c } = useSignInLook(), { tall, words, line, logo, wraps, narrow, grow } = useButtonSize(width), [focus, setFocus] = useState(false), off = state === 'unavailable', title = `Continue with ${wayName[way]}`, color = off ? c.ink : way === 'apple' ? brand.apple : brand.words;
  const side = part.pad + logo / 2, left = way === 'apple' ? side - tall / 2 : part.pad;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={off ? 'Not available yet' : undefined} accessibilityState={{ disabled: state !== 'ready', busy: state === 'waiting' }} disabled={state !== 'ready'} onPress={onPress} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
    style={({ pressed }) => [{ minHeight: tall, borderRadius: part.round, backgroundColor: off ? c.quiet : pressed ? brand.down : brand.fill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingLeft: part.pad + logo + (narrow ? part.near : part.end / 2), paddingRight: wraps ? part.endWaiting : narrow ? part.end : part.pad + logo + part.end / 2 }, off && part.twoLines, wraps && part.two, state === 'resting' && part.off]}>
    {({ pressed }) => <>
      <View style={{ position: 'absolute', left, top: 0, bottom: 0, justifyContent: 'center' }} aria-hidden importantForAccessibility="no-hide-descendants">{way === 'email' ? <Icon name="mail" size={logo} color={color} /> : <Logo of={way} box={logo} tall={tall} />}</View>
      <View style={{ flexShrink: 1 }}><Text allowFontScaling={false} style={{ fontFamily: font, fontSize: words, lineHeight: line, color, textAlign: 'center' }}>{title}</Text>{off ? <Text allowFontScaling={false} style={{ fontFamily: font, fontSize: part.subWords.fontSize * grow, lineHeight: part.subWords.lineHeight * grow, color: c.soft, textAlign: 'center' }}>Not available yet</Text> : null}</View>
      {state === 'waiting' ? <View style={{ position: 'absolute', right: part.pad, top: 0, bottom: 0, justifyContent: 'center' }}><BusyIndicator decorative size={part.wait} color={brand.words} /></View> : null}
      <View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: part.round, borderColor: off ? c.quiet : brand.line }, pressed || focus ? part.outlineDown : part.outline]} />
    </>}
  </Pressable>;
}
/** The whole set, in one order everywhere. */
export function SignInButtons({ onChoose, waiting = null, unavailable = [], ways = ['google', 'apple', 'facebook', 'email'] }: { onChoose: (way: Way) => void; waiting?: Way | null; unavailable?: readonly Provider[]; ways?: readonly Way[] }) {
  const [width, setWidth] = useState(0);
  return <View style={part.stack} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>{ways.map((way) => <SignInButton key={way} way={way} width={width} state={waiting === way ? 'waiting' : waiting ? 'resting' : unavailable.includes(way as Provider) ? 'unavailable' : 'ready'} onPress={() => onChoose(way)} />)}</View>;
}
