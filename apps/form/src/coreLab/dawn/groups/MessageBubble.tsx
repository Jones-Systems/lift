import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { chat } from './chat.tokens';
import { crew } from './crew.tokens';
import { Words } from './lettering';
import { Glow, lift } from './motion';

/** A warm ring under whatever is being answered. It comes up a little, like something picked up off a table. */
export function Lifted({ active, radius = crew.radius.bubble, side, children }: {
  active: boolean; radius?: number;
  /** Hugs its words on one side. Left out, it fills the column. */
  side?: 'left' | 'right'; children: ReactNode;
}) {
  const reduced = useReduceMotion();
  const up = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    const to = active ? 1 : 0;
    up.value = reduced ? to : withSpring(to, lift);
    return () => cancelAnimation(up);
  }, [active, reduced, up]);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * up.value }] }));
  const ring = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, up.value)), transform: [{ scale: 0.95 + 0.05 * up.value }],
  }));
  return (
    <Animated.View style={[side === 'left' ? s.left : side === 'right' && s.right, body]}>
      <Animated.View pointerEvents="none" style={[s.ring, { borderRadius: radius - chat.bubble.ring }, ring]} />
      {children}
    </Animated.View>
  );
}

/** Warm light that spills out around an arrival. It stays outside the words, so white on blue is always readable. */
export function Halo({ active, radius = crew.radius.bubble }: { active: boolean; radius?: number }) {
  if (!active) return null;
  return <View pointerEvents="none" style={s.halo}><Glow active radius={radius - chat.bubble.halo} /></View>;
}

/** What someone said. Sand for everyone else, blue only for the reader. */
export function Bubble({ theme, own, text }: { theme: Theme; own: boolean; text: string }) {
  const color = own ? crew.color.own : crew.color.sand;
  return (
    <View style={[s.bubble, own ? s.ownCorner : s.corner, { backgroundColor: color }]}>
      <View pointerEvents="none" style={own ? s.ownTail : s.tail}>
        <Svg width={chat.bubble.tailWidth} height={chat.bubble.tailHeight} viewBox="0 0 10 17" preserveAspectRatio="none">
          <Path fill={color} d={own ? 'M0 17Q7 17 10 16Q3 12 1 0H0Z' : 'M10 0Q3 0 0 1Q7 5 9 17H10Z'} />
        </Svg>
      </View>
      <Words theme={theme} color={own ? crew.color.ownInk : theme.ink}>{text}</Words>
    </View>
  );
}

const s = StyleSheet.create({
  left: { alignSelf: 'flex-start', maxWidth: '100%' },
  right: { alignSelf: 'flex-end', maxWidth: chat.bubble.ownShare },
  bubble: { borderRadius: crew.radius.bubble, paddingHorizontal: chat.bubble.x, paddingVertical: chat.bubble.y, maxWidth: '100%' },
  corner: { alignSelf: 'flex-start', borderTopLeftRadius: v3.radius.r4 },
  ownCorner: { alignSelf: 'flex-end', borderBottomRightRadius: v3.radius.r4 },
  tail: { position: 'absolute', top: 0, left: -chat.bubble.tailWidth + 1 },
  ownTail: { position: 'absolute', bottom: 0, right: -chat.bubble.tailWidth + 1 },
  halo: { position: 'absolute', top: chat.bubble.halo, bottom: chat.bubble.halo, left: chat.bubble.halo, right: chat.bubble.halo },
  ring: {
    position: 'absolute', top: chat.bubble.ring, bottom: chat.bubble.ring, left: chat.bubble.ring, right: chat.bubble.ring,
    borderWidth: chat.bubble.ringWidth, borderColor: crew.color.sunDeep, backgroundColor: crew.color.warmSoft,
  },
});
