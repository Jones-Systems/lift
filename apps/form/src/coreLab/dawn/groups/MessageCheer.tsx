import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { lucideIcons } from '../../../features/shared/lucideIcons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { chat } from './chat.tokens';
import { crew } from './crew.tokens';
import { cheerNames, nameOf, type Identity, type Room } from './model';
import { Burst, lift, RisingNumber } from './motion';

type Cheered = { cheers: Identity[]; cheered?: boolean };

export function spoken(names: readonly string[]) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
function cheerText(names: readonly string[]) {
  return names.length ? `${names.length} ${names.length === 1 ? 'cheer' : 'cheers'}, from ${spoken(names)}.` : 'No cheers yet.';
}

function Heart({ size, color, fill }: { size: number; color: string; fill: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={lucideIcons.heart[0].d} fill={fill} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** The heart leaves the ground when it is given, and little rays open around it. Taking it back is quiet. */
function LiveHeart({ size, on, resting }: { size: number; on: boolean; resting: string }) {
  const reduced = useReduceMotion();
  const hop = useSharedValue(0);
  const last = useRef(on);
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (!on) return;
    setBeat(value => value + 1);
    if (reduced) return;
    hop.value = withSequence(withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }), withSpring(0, { stiffness: 260, damping: 11, mass: 1 }));
    return () => cancelAnimation(hop);
  }, [on, reduced, hop]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: -9 * hop.value }, { scale: 1 + 0.32 * hop.value }] }));
  return (
    <View>
      <Burst beat={beat} reach={size + 5} spokes={11} />
      <Animated.View style={moving}><Heart size={size} color={on ? chat.heart.rest : resting} fill={on ? chat.heart.rest : 'none'} /></Animated.View>
    </View>
  );
}

/** Small overlapping faces. The ring takes the color behind them, so they read as a stack. */
export function Faces({ who, size = chat.stack.face, overlap = chat.stack.overlap, ring }: {
  who: readonly Identity[]; size?: number; overlap?: number; ring: string;
}) {
  return (
    <View style={s.faces} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {who.map((name, i) => (
        <View key={name} style={[s.faceRing, { borderColor: ring, borderRadius: size, marginLeft: i ? -overlap : 0 }]}><Face who={name} size={size} /></View>
      ))}
    </View>
  );
}

/** The reader's own face hops out of the heart, over the others, and lands at the end of the stack. */
function HoppingFace({ who, on, first, ring }: { who: Identity; on: boolean; first: boolean; ring: string }) {
  const reduced = useReduceMotion();
  const p = useSharedValue(on ? 1 : 0);
  const last = useRef(on);
  const full = chat.stack.face + chat.stack.ring * 2;
  const step = first ? full : full - chat.stack.overlap;
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (reduced) p.value = on ? 1 : 0;
    else if (on) p.value = withDelay(70, withTiming(1, { duration: 430, easing: Easing.out(Easing.back(1.5)) }));
    else p.value = withTiming(0, { duration: 170, easing: Easing.in(Easing.quad) });
    return () => cancelAnimation(p);
  }, [on, reduced, p]);
  const slot = useAnimatedStyle(() => ({ width: Math.max(0, p.value) * step }));
  const face = useAnimatedStyle(() => {
    const at = Math.min(1, Math.max(0, p.value));
    return {
      opacity: at > 0.02 ? 1 : 0,
      transform: [
        { translateX: (1 - p.value) * -34 }, { translateY: -20 * Math.sin(Math.PI * at) },
        { rotate: `${(1 - at) * -40}deg` }, { scale: 0.4 + 0.6 * p.value },
      ],
    };
  });
  return (
    <Animated.View style={[s.slot, slot]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[s.faceRing, s.hopper, { borderColor: ring, borderRadius: full }, face]}><Face who={who} size={chat.stack.face} /></Animated.View>
    </Animated.View>
  );
}

export function Cheer({ theme, room, item, author, wordy, toggle }: {
  theme: Theme; room: Room; item: Cheered; author: string; wordy: boolean; toggle(): void;
}) {
  const names = cheerNames(room, item);
  const others = item.cheers.filter(who => !room.blocked.includes(who));
  const on = !!item.cheered;
  const ring = on ? chat.heart.bed : theme.paper;
  return (
    <PressFeedback accessibilityLabel={`Cheer for ${author}. ${cheerText(names)}`} accessibilityState={{ selected: on }}
      haptic="light" onPress={toggle} style={s.cheer}>
      {on && <View pointerEvents="none" style={s.bed} />}
      <LiveHeart size={21} on={on} resting={theme.action} />
      {(wordy || !names.length) && <Words theme={theme} role="noteStrong" color={theme.action}>Cheer</Words>}
      {(others.length > 0 || on) && <View style={s.faces}>
        <Faces who={others.slice(0, 3)} ring={ring} />
        <HoppingFace who={nameOf(room, 'me')} on={on} first={!others.length} ring={ring} />
      </View>}
      {names.length > 0 && <RisingNumber value={names.length} style={[s.count, { color: theme.ink, fontFamily: theme.bold }]} />}
    </PressFeedback>
  );
}

/** Cheers the reader received. There is nothing to press: it is simply nice to see. */
export function Received({ theme, room, item }: { theme: Theme; room: Room; item: Cheered }) {
  const names = cheerNames(room, item);
  if (!names.length) return null;
  return (
    <View accessible accessibilityLabel={cheerText(names)} style={s.cheer}>
      <Heart size={21} color={chat.heart.rest} fill={chat.heart.rest} />
      <Faces who={item.cheers.slice(0, 3)} ring={theme.paper} />
    </View>
  );
}

/** The same cheer, small enough to live inside a reply. */
export function QuickCheer({ theme, room, item, author, toggle }: { theme: Theme; room: Room; item: Cheered; author: string; toggle(): void }) {
  const names = cheerNames(room, item);
  const on = !!item.cheered;
  return (
    <PressFeedback accessibilityLabel={`Cheer for ${author}’s reply. ${cheerText(names)}`} accessibilityState={{ selected: on }}
      haptic="light" onPress={toggle} style={s.quick}>
      <LiveHeart size={18} on={on} resting={theme.muted} />
      {names.length > 0 && <RisingNumber value={names.length} style={[s.count, { color: theme.muted, fontFamily: theme.bold }]} />}
    </PressFeedback>
  );
}

const s = StyleSheet.create({
  cheer: {
    minHeight: v3.size.touchMinimum, minWidth: v3.size.touchMinimum, flexDirection: 'row', alignItems: 'center', gap: v3.space.s6,
    paddingHorizontal: v3.space.s8,
  },
  bed: { ...StyleSheet.absoluteFill as object, top: v3.space.s4, bottom: v3.space.s4, borderRadius: crew.radius.pill, backgroundColor: chat.heart.bed },
  quick: {
    minHeight: v3.size.touchMinimum, minWidth: v3.size.touchMinimum, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s5,
  },
  faces: { flexDirection: 'row', alignItems: 'center' },
  faceRing: { borderWidth: chat.stack.ring },
  slot: { height: chat.stack.face + chat.stack.ring * 2 },
  hopper: { position: 'absolute', right: 0, top: 0 },
  count: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt20 },
});
