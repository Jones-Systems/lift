// The talk itself: two-tone round speech shapes that roll in from the side of whoever is speaking.
import { useEffect } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { ChatMessage } from '../core/model';
import { Glyph, Pill, springOf, Squash, Txt, useCalm } from './kit';
import { c, hue, radius, sp, time } from './tokens';

/** `rolls`: it was said while the person was here, so it arrives. Earlier words are simply there. */
export function Bubble({ message, rolls, onOffer, onLayout }: { message: ChatMessage; rolls: boolean; onOffer: () => void; onLayout?: (event: LayoutChangeEvent) => void }) {
  const calm = useCalm();
  const mine = message.from === 'you';
  const side = mine ? 1 : -1;
  const at = useSharedValue(calm || !rolls ? 1 : 0);
  useEffect(() => { at.value = calm ? 1 : withDelay(mine ? 0 : 160, withSpring(1, springOf('swing'))); }, [at, calm, mine]);
  const roll = useAnimatedStyle(() => {
    const away = 1 - at.value;
    return { transform: [{ translateX: away * side * 14 }, { translateY: away * 52 }, { rotate: `${away * side * 8}deg` }, { scale: 1 - away * 0.2 }] };
  });
  const { offer } = message;
  return (
    <View onLayout={onLayout} style={mine ? s.mine : s.theirs}>
      <Reanimated.View style={[s.hold, roll]}>
        <View style={[s.tail, mine ? s.tailMine : s.tailTheirs]} />
        <View style={[s.drop, mine ? s.dropMine : s.dropTheirs]} />
        <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleTheirs]}>
          <Txt role="body" color={mine ? hue.cobalt.on : c.ink} live={!mine && rolls} label={`${mine ? 'You' : 'Coach'}: ${message.text}`}>{message.text}</Txt>
          {offer ? offer.done ? (
            <View style={s.done}><Glyph name="check" size={22} color={hue.sun.deep} weight={3.6} /><Txt role="strong" color={hue.sun.deep} style={s.shrink}>{`${offer.label}, done`}</Txt></View>
          ) : <Pill small label={offer.label} trailing="forward" onPress={onOffer} style={s.offer} /> : null}
        </View>
      </Reanimated.View>
    </View>
  );
}

/** Things the person might want to say, in the colour of their own words. */
export function Openers({ openers, onSay }: { openers: readonly string[]; onSay: (text: string) => void }) {
  return openers.map((text, i) => <Opener key={text} text={text} order={i} onPress={() => onSay(text)} />);
}
function Opener({ text, order, onPress }: { text: string; order: number; onPress: () => void }) {
  const calm = useCalm();
  const at = useSharedValue(calm ? 1 : 0);
  useEffect(() => { at.value = calm ? 1 : withDelay(120 + order * time.stagger, withSpring(1, springOf('swing'))); }, [at, calm, order]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * 12 }, { translateY: (1 - at.value) * 30 }, { rotate: `${(1 - at.value) * 6}deg` }] }));
  return (
    <Reanimated.View style={roll}>
      <Squash label={text} hint="Says this to the coach" onPress={onPress} style={s.opener}><Txt role="strong" color={hue.cobalt.deep}>{text}</Txt></Squash>
    </Reanimated.View>
  );
}

/** The coach: a round face that hops and blinks each time there is something new, and settles smaller once the talk is going. */
export function Face({ beat, size }: { beat: number; size: number }) {
  const calm = useCalm();
  const hop = useSharedValue(0);
  const lids = useSharedValue(1);
  const wide = useSharedValue(size);
  useEffect(() => { wide.value = calm ? size : withSpring(size, springOf('swing')); }, [size, calm, wide]);
  useEffect(() => {
    if (calm) return;
    hop.value = withSequence(withTiming(1, { duration: 140, reduceMotion: ReduceMotion.Never }), withSpring(0, springOf('bounce')));
    lids.value = withDelay(260, withSequence(withTiming(0.1, { duration: 70, reduceMotion: ReduceMotion.Never }), withTiming(1, { duration: 110, reduceMotion: ReduceMotion.Never })));
  }, [beat, calm, hop, lids]);
  const jump = useAnimatedStyle(() => ({
    width: wide.value, height: wide.value,
    transform: [{ translateY: -hop.value * 9 }, { scaleX: 1 - hop.value * 0.08 }, { scaleY: 1 + hop.value * 0.08 }, { rotate: `${hop.value * -8}deg` }],
  }));
  const blink = useAnimatedStyle(() => ({ transform: [{ scaleY: lids.value }] }));
  return (
    <Reanimated.View style={[s.face, jump]} aria-hidden>
      <View style={s.features}><Svg width="100%" height="100%" viewBox="0 0 60 60"><Path d="M18 35Q30 49 42 35" stroke={c.ink} strokeWidth={5.4} strokeLinecap="round" fill="none" /></Svg></View>
      <Reanimated.View style={[s.features, blink]}><Svg width="100%" height="100%" viewBox="0 0 60 60"><Circle cx={21} cy={25} r={4.2} fill={c.ink} /><Circle cx={39} cy={25} r={4.2} fill={c.ink} /></Svg></Reanimated.View>
    </Reanimated.View>
  );
}

const TAIL = sp[26];
const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  mine: { alignItems: 'flex-end', paddingLeft: sp[48] },
  theirs: { alignItems: 'flex-start', paddingRight: sp[32] },
  hold: { maxWidth: '100%', paddingBottom: sp[10] },
  bubble: { paddingHorizontal: sp[20], paddingVertical: sp[14], borderRadius: sp[28], gap: sp[12] },
  bubbleMine: { backgroundColor: hue.cobalt.base },
  bubbleTheirs: { backgroundColor: hue.sun.wash },
  tail: { position: 'absolute', bottom: sp[2], width: TAIL, height: TAIL, borderRadius: TAIL / 2 },
  tailMine: { right: sp[8], backgroundColor: hue.sky.base },
  tailTheirs: { left: sp[8], backgroundColor: hue.sun.base },
  drop: { position: 'absolute', bottom: -sp[2], width: sp[10], height: sp[10], borderRadius: sp[5] },
  dropMine: { right: 0, backgroundColor: hue.sky.base },
  dropTheirs: { left: 0, backgroundColor: hue.sun.base },
  offer: { maxWidth: '100%' },
  done: { flexDirection: 'row', alignItems: 'center', gap: sp[8], minHeight: sp[32] },
  opener: { minHeight: sp[48], paddingHorizontal: sp[18], paddingVertical: sp[10], borderRadius: radius.pill, backgroundColor: hue.cobalt.wash, justifyContent: 'center' },
  face: { backgroundColor: c.white, borderRadius: radius.pill },
  features: { ...StyleSheet.absoluteFill },
});
