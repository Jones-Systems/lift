import React, { memo, useLayoutEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { Mover } from '../figure/Mover';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { native, Pinned, Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useCalm, useSkin, Words } from '../theme';
import { l, size } from './library.tokens';
import { Heart } from './libraryHeart';
import { gearIcon, levelName, needs, whole, type Placed } from './libraryLayout';

/** When the list changes, a piece already on the page slides from its old place to its new one. */
function useShuffle(x: number, y: number) {
  const calm = useCalm();
  const last = useRef({ x, y });
  const gap = useRef({ x: new Animated.Value(0), y: new Animated.Value(0) }).current;
  useLayoutEffect(() => {
    const dx = last.current.x - x, dy = last.current.y - y;
    last.current = { x, y };
    if (calm || (!dx && !dy)) return;
    gap.x.setValue(dx);
    gap.y.setValue(Math.max(-700, Math.min(700, dy)));
    const spring = { toValue: 0, stiffness: 190, damping: 21, mass: 0.8, useNativeDriver: native, isInteraction: false };
    const move = Animated.parallel([Animated.spring(gap.x, spring), Animated.spring(gap.y, spring)]);
    move.start();
    return () => move.stop();
  }, [x, y, calm, gap]);
  return gap;
}

export type TileProps = {
  spot: Placed; order: number; playing: boolean; /** False once this piece has already swung in. */ fresh: boolean;
  open(spot: Placed): void; heart(spot: Placed, on: boolean): void; measured(id: string, height: number): void;
};
/** One movement: a person moving on their piece of paper, a name, and what you need. */
export const Tile = memo(function Tile({ spot, order, playing, fresh, open, heart, measured }: TileProps) {
  const { item, x, y, w, figure, low, lean } = spot;
  const skin = useSkin();
  const beat = useRef(new Animated.Value(0)).current;
  const gap = useShuffle(x, y);
  const [swing] = useState(fresh);
  const face = <>
    <Tap label={`${item.name}. ${needs(item)}. ${levelName[item.level]}.`} hint="Opens this movement" onPress={() => open(spot)} testID={'tile-' + item.id}>
      <View style={{ height: figure }}>
        <Cutout shape={familyShape[item.family]} color={skin.papers[item.family].sheet} beat={beat} turn={low ? lean / 4 : lean} flex={low ? 0.6 : 1} style={low ? l.shapeLow : l.shape} />
        <View style={low ? l.personLow : l.person}><Mover item={item} playing={playing} beat={beat} label="" /></View>
      </View>
      <View style={low ? l.wordsLow : l.words} onLayout={({ nativeEvent: { layout } }) => measured(item.id, layout.height)}>
        <Words as="label">{whole(item.name)}</Words>
        <View style={l.need}>
          {item.gear[0] && <Icon name={gearIcon[item.gear[0]]} color={skin.soft} size={size.needIcon} />}
          <Words as="small" soft>{needs(item)}</Words>
        </View>
      </View>
    </Tap>
    <Heart item={item} style={l.heart} onChange={on => heart(spot, on)} />
  </>;
  return <Animated.View style={[l.tile, { left: x, top: y, width: w, transform: [{ translateX: gap.x }, { translateY: gap.y }] }]}>
    {swing ? <Pinned tilt={order % 2 ? 2.5 : -2.5} delay={(order % 6) * 45}>{face}</Pinned> : face}
  </Animated.View>;
});
