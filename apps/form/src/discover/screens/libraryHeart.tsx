import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import type { MovementItem } from '../contract';
import { useHost } from '../nav';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { native, Snip, Tap } from '../paper/motion';
import { useCalm, useSkin } from '../theme';
import { l, size } from './library.tokens';

/** Keep a movement. Saving one swells the heart and throws a few scraps. */
export function Heart({ item, style, onChange }: { item: MovementItem; style?: StyleProp<ViewStyle>; onChange?(on: boolean): void }) {
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const on = host.favourites.includes(item.id);
  const [saves, setSaves] = useState(0);
  const swell = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!saves || calm) return;
    swell.setValue(1);
    const settle = Animated.spring(swell, { toValue: 0, stiffness: 260, damping: 8, mass: 0.8, useNativeDriver: native, isInteraction: false });
    settle.start();
    return () => settle.stop();
  }, [saves, calm, swell]);
  return <View style={style}>
    <Tap label={`Favourite: ${item.name}`} state={{ selected: on }} testID={'heart-' + item.id} onPress={() => {
      host.favourite(item.id);
      if (!on) setSaves(n => n + 1);
      onChange?.(!on);
    }}>
      <View style={l.heartInner}>
        <Cutout flat shape="dot" color={skin.page} style={l.heartPaper} />
        <Animated.View style={{ transform: [{ scale: swell.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) },
          { rotate: swell.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-16deg'] }) }] }}>
          <Icon name="heart" color={on ? skin.heat : skin.soft} fill={on} size={size.heartIcon} />
        </Animated.View>
      </View>
    </Tap>
    <Snip count={saves} />
  </View>;
}
