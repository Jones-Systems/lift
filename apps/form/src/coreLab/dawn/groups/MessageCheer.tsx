import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { lucideIcons } from '../../../features/shared/lucideIcons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { chat } from './chat.tokens';
import { crew } from './crew.tokens';
import { voice, Words } from './lettering';
import { cheerNames, nameOf, type Identity, type Room } from './model';
import { RisingNumber } from './motion';

const slip = 350;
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

/** A quick second tap is a slip, not a change of mind. */
function useSteady(toggle: () => void) {
  const last = useRef(0);
  return () => {
    const now = Date.now();
    if (now - last.current < slip) return;
    last.current = now;
    toggle();
  };
}

/** The heart fills from below, and one ring of light opens around it and is gone. Taking it back is quiet. */
function LiveHeart({ size, on, resting }: { size: number; on: boolean; resting: string }) {
  const reduced = useReduceMotion();
  const fill = useSharedValue(on ? 1 : 0);
  const light = useSharedValue(1);
  const last = useRef(on);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (reduced) { fill.value = on ? 1 : 0; return; }
    fill.value = withTiming(on ? 1 : 0, { duration: on ? 280 : 140, easing: Easing.out(Easing.quad) });
    if (on) { light.value = 0; light.value = withDelay(170, withTiming(1, { duration: 640, easing: Easing.out(Easing.cubic) })); }
    return () => { cancelAnimation(fill); cancelAnimation(light); };
  }, [on, reduced, fill, light]);
  const level = useAnimatedStyle(() => ({ height: fill.value * size }));
  const ring = useAnimatedStyle(() => ({ opacity: light.value > 0 ? 1 - light.value : 0, transform: [{ scale: 0.95 + 0.75 * light.value }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View pointerEvents="none" style={[s.light, { borderRadius: size }, ring]} />
      <Heart size={size} color={on ? chat.heart.rest : resting} fill="none" />
      <Animated.View pointerEvents="none" style={[s.level, level]}>
        <View style={s.filled}><Heart size={size} color={chat.heart.rest} fill={chat.heart.rest} /></View>
      </Animated.View>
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

/** The reader's own face slides out from behind the others and takes its place at the end of the row. */
function JoiningFace({ who, on, first, ring }: { who: Identity; on: boolean; first: boolean; ring: string }) {
  const reduced = useReduceMotion();
  const p = useSharedValue(on ? 1 : 0);
  const last = useRef(on);
  const full = chat.stack.face + chat.stack.ring * 2;
  const step = first ? full : full - chat.stack.overlap;
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    p.value = reduced ? Number(on) : withTiming(on ? 1 : 0, { duration: on ? 360 : 180, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(p);
  }, [on, reduced, p]);
  const slot = useAnimatedStyle(() => ({ width: p.value * step }));
  // At rest the slot hides nothing: with others there, the start of this face lies tucked under the last of them.
  const face = useAnimatedStyle(() => ({ opacity: p.value > 0.02 ? 1 : 0, transform: [{ translateX: (p.value - 1) * (first ? 6 : 0) }] }));
  return (
    <Animated.View style={[s.slot, first && s.clipped, slot]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[s.faceRing, s.joining, { borderColor: ring, borderRadius: full }, face]}><Face who={who} size={chat.stack.face} /></Animated.View>
    </Animated.View>
  );
}

export function Cheer({ theme, room, item, author, wordy, toggle }: {
  theme: Theme; room: Room; item: Cheered; author: string; wordy: boolean; toggle(): void;
}) {
  const names = cheerNames(room, item);
  const others = item.cheers.filter(who => !room.blocked.includes(who));
  const on = !!item.cheered;
  const press = useSteady(toggle);
  const ring = on ? chat.heart.bed : theme.paper;
  return (
    <PressFeedback accessibilityLabel={`Cheer for ${author}. ${cheerText(names)}`} accessibilityState={{ selected: on }}
      haptic="light" onPress={press} style={s.cheer}>
      {on && <View pointerEvents="none" style={s.bed} />}
      <LiveHeart size={21} on={on} resting={theme.action} />
      {(wordy || !names.length) && <Words theme={theme} role="noteStrong" color={theme.action}>Cheer</Words>}
      {(others.length > 0 || on) && <View style={s.faces}>
        <View style={s.front}><Faces who={others.slice(0, 2)} ring={ring} /></View>
        <JoiningFace who={nameOf(room, 'me')} on={on} first={!others.length} ring={ring} />
      </View>}
      {names.length > 0 && <RisingNumber value={names.length} style={voice(theme, 'noteStrong')} />}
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
  const press = useSteady(toggle);
  return (
    <PressFeedback accessibilityLabel={`Cheer for ${author}’s reply. ${cheerText(names)}`} accessibilityState={{ selected: on }}
      haptic="light" onPress={press} style={s.quick}>
      <LiveHeart size={18} on={on} resting={theme.muted} />
      {names.length > 0 && <RisingNumber value={names.length} style={[voice(theme, 'noteStrong'), { color: theme.muted }]} />}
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
  clipped: { overflow: 'hidden' },
  front: { zIndex: 1 },
  joining: { position: 'absolute', right: 0, top: 0 },
  light: { ...StyleSheet.absoluteFill as object, borderWidth: chat.heart.light, borderColor: crew.color.sunDeep },
  // The level rises inside the outline, so the heart fills the way the sky does.
  level: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  filled: { position: 'absolute', left: 0, bottom: 0 },
});
