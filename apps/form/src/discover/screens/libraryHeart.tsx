import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import type { MovementItem } from '../contract';
import { useHost, useNav } from '../nav';
import { useChange } from '../paper/Changed';
import { Icon } from '../paper/Icon';
import { glide, native, Pinned, Snip, Tap, Tick } from '../paper/motion';
import { useCalm, useSkin, Words } from '../theme';
import { l, size } from './library.tokens';

/**
 * Keep a movement. The heart fills from the middle, and a few words nearby say so, with Undo. When taking the
 * heart off takes the movement away with it, `gone`, the message at the foot of the page says so instead.
 */
export function Heart({ item, gone, behind, style, words, told }: { item: MovementItem; gone?: boolean; /** The panel's own colour, so the heart reads over a wall or a face. */ behind?: string; style?: StyleProp<ViewStyle>; /** Where the few words go, measured from the heart's corner. */ words?: StyleProp<ViewStyle>; /** Says when the few words come and go, so a name in their place can step aside. */ told?(on: boolean): void }) {
  const host = useHost();
  const nav = useNav();
  const skin = useSkin();
  const calm = useCalm();
  const on = host.favourites.includes(item.id);
  const [saves, setSaves] = useState(0);
  const { change, clear, say } = useChange();
  const [drawn, draw] = useState(0);
  useEffect(() => { if (change) draw(change.n); }, [change]);
  const showing = !!change;
  useEffect(() => { told?.(showing); }, [showing, told]);
  const fill = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { fill.setValue(on ? 1 : 0); return; }
    const move = Animated.timing(fill, { toValue: on ? 1 : 0, duration: on ? 300 : 140, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [on, calm, fill]);
  return <View pointerEvents="box-none" style={style}>
    <Tap label={`Favourite: ${item.name}`} state={{ selected: on }} testID={'heart-' + item.id} style={l.heart} onPress={() => {
      const back = () => host.favourite(item.id);
      host.favourite(item.id);
      if (!on) setSaves(n => n + 1);
      if (on && gone) nav.say(`${item.name} is out of your favourites`, back); else say(on ? 'Removed' : 'Saved', back);
    }}>
      <View style={l.heartInner}>
        {!!behind && <View style={[l.heartBehind, { backgroundColor: behind }]} />}
        <Icon name="heart" color={on ? skin.sun : skin.ink} size={size.heartIcon} />
        <Animated.View pointerEvents="none" style={[l.cover, l.heartInner, { opacity: fill.interpolate({ inputRange: [0, 0.05], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: fill }] }]}>
          <Icon name="heart" color={skin.sun} fill size={size.heartIcon} />
        </Animated.View>
      </View>
    </Tap>
    {change && <Pinned key={change.n} from={8} style={words}><View style={[l.kept, { backgroundColor: skin.page }]}>
      <Tick key={change.n} on={drawn === change.n} color={skin.sun} size={17} />
      <Words as="small" live>{change.text}</Words>
      <Tap label="Undo" onPress={() => { change.undo?.(); clear(); }}><View style={l.keptUndo}><Words as="small" bold color={skin.sun}>Undo</Words></View></Tap>
    </View></Pinned>}
    <Snip count={saves} />
  </View>;
}
