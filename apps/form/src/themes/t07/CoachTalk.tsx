// The talk itself: plain round shapes with one softer corner on the side of whoever is speaking, which is where they come in from.
import { useEffect } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { ChatMessage } from '../core/model';
import { Glyph, Pill, springOf, Squash, Txt, useCalm } from './kit';
import { c, hue, radius, sp, time } from './tokens';

/** `rolls`: it was said while the person was here, so it arrives. Earlier words are simply there. */
export function Bubble({ message, rolls, onOffer, onLayout }: { message: ChatMessage; rolls: boolean; onOffer: () => void; onLayout?: (event: LayoutChangeEvent) => void }) {
  const calm = useCalm();
  const mine = message.from === 'you';
  const side = mine ? 1 : -1;
  const { offer } = message;
  const still = message.stop === true;
  const at = useSharedValue(calm || !rolls ? 1 : 0);
  useEffect(() => { at.value = calm ? 1 : withDelay(mine ? 0 : 160, withSpring(1, springOf('heavy'))); }, [at, calm, mine]);
  const roll = useAnimatedStyle(() => {
    const away = 1 - at.value;
    // Advice to stop does not play: it rises a little and stands still.
    if (still) return { transform: [{ translateY: away * 10 }] };
    return { transform: [{ translateX: away * side * 14 }, { translateY: away * 40 }, { rotate: `${away * side * 3}deg` }, { scale: 1 - away * 0.12 }] };
  });
  return (
    <View onLayout={onLayout} style={mine ? s.mine : s.theirs}>
      <Reanimated.View style={[s.hold, roll]}>
        <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleTheirs]}>
          <Txt role="body" color={mine ? hue.cobalt.on : c.ink} live={!mine && rolls} label={`${mine ? 'You' : 'Coach'}: ${message.text}`}>{message.text}</Txt>
          {offer ? offer.done ? (
            <View style={s.done}><Glyph name="check" size={22} color={hue.sun.deep} weight={3.6} /><Txt role="strong" color={hue.sun.deep} style={s.shrink}>{`${offer.label}, done`}</Txt></View>
          ) : <Pill small={!still} wide={still} label={offer.label} trailing={still ? undefined : 'forward'} onPress={onOffer} style={s.offer} /> : null}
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
  useEffect(() => { at.value = calm ? 1 : withDelay(120 + order * time.stagger, withSpring(1, springOf('heavy'))); }, [at, calm, order]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * 12 }, { translateY: (1 - at.value) * 30 }] }));
  return (
    <Reanimated.View style={roll}>
      <Squash label={text} hint="Says this to the coach" onPress={onPress} style={s.opener}><Txt role="strong" color={hue.cobalt.deep}>{text}</Txt></Squash>
    </Reanimated.View>
  );
}

/** The coach's mark: three arcs around a point, like a voice carrying. They sweep round once whenever there is something new. */
export function CoachMark({ beat, size }: { beat: number; size: number }) {
  const calm = useCalm();
  const turn = useSharedValue(0);
  const wide = useSharedValue(size);
  useEffect(() => { wide.value = calm ? size : withSpring(size, springOf('swing')); }, [size, calm, wide]);
  useEffect(() => {
    if (calm) return;
    turn.value = 0;
    turn.value = withTiming(1, { duration: 900, easing: Easing.bezier(0.2, 0.7, 0.2, 1), reduceMotion: ReduceMotion.Never });
  }, [beat, calm, turn]);
  const box = useAnimatedStyle(() => ({ width: wide.value, height: wide.value }));
  const outer = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));
  const inner = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * -360}deg` }] }));
  return (
    <Reanimated.View style={[s.mark, box]} aria-hidden>
      <Reanimated.View style={[s.features, outer]}><Svg width="100%" height="100%" viewBox="0 0 60 60"><Path d="M12 30A18 18 0 0 1 42.7 17.3" stroke={c.ink} strokeWidth={5} strokeLinecap="round" fill="none" /><Path d="M48 30A18 18 0 0 1 17.3 42.7" stroke={hue.tangerine.base} strokeWidth={5} strokeLinecap="round" fill="none" /></Svg></Reanimated.View>
      <Reanimated.View style={[s.features, inner]}><Svg width="100%" height="100%" viewBox="0 0 60 60"><Path d="M30 20.5A9.5 9.5 0 0 1 39.5 30" stroke={hue.cobalt.base} strokeWidth={5} strokeLinecap="round" fill="none" /><Circle cx={30} cy={30} r={4.4} fill={c.ink} /></Svg></Reanimated.View>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  mine: { alignItems: 'flex-end', paddingLeft: sp[48] },
  theirs: { alignItems: 'flex-start', paddingRight: sp[32] },
  hold: { maxWidth: '100%' },
  bubble: { paddingHorizontal: sp[20], paddingVertical: sp[14], borderRadius: sp[28], gap: sp[12] },
  bubbleMine: { backgroundColor: hue.cobalt.base, borderBottomRightRadius: sp[8] },
  bubbleTheirs: { backgroundColor: hue.sun.wash, borderBottomLeftRadius: sp[8] },
  offer: { maxWidth: '100%' },
  done: { flexDirection: 'row', alignItems: 'center', gap: sp[8], minHeight: sp[32] },
  opener: { minHeight: sp[48], paddingHorizontal: sp[18], paddingVertical: sp[10], borderRadius: radius.pill, backgroundColor: hue.cobalt.wash, justifyContent: 'center' },
  mark: { backgroundColor: c.white, borderRadius: radius.pill },
  features: { ...StyleSheet.absoluteFill },
});
