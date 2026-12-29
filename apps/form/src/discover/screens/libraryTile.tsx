import React, { memo, useLayoutEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { Mover } from '../figure/Mover';
import { glide, native, Pinned, Tap } from '../paper/motion';
import { useCalm, useSkin, Words } from '../theme';
import { l, size } from './library.tokens';
import { Heart } from './libraryHeart';
import { levelName, needs, whole, type Placed } from './libraryLayout';

/** When the list changes, someone already on the page glides from their old place to the new one. */
function useMove(x: number, y: number) {
  const calm = useCalm();
  const last = useRef({ x, y });
  const gap = useRef({ x: new Animated.Value(0), y: new Animated.Value(0) }).current;
  useLayoutEffect(() => {
    const dx = last.current.x - x, dy = last.current.y - y;
    last.current = { x, y };
    if (calm || (!dx && !dy)) return;
    gap.x.setValue(Math.max(-size.shift, Math.min(size.shift, dx)));
    gap.y.setValue(Math.max(-size.shift, Math.min(size.shift, dy)));
    const home = { toValue: 0, duration: 460, easing: glide, useNativeDriver: native, isInteraction: false };
    const move = Animated.parallel([Animated.timing(gap.x, home), Animated.timing(gap.y, home)]);
    move.start();
    return () => { move.stop(); gap.x.setValue(0); gap.y.setValue(0); };
  }, [x, y, calm, gap]);
  return gap;
}

export type TileProps = {
  spot: Placed; order: number; playing: boolean; /** False once this one has already arrived. */ fresh: boolean;
  /** Only favourites are on show. */ saved: boolean; open(spot: Placed): void; measured?(id: string, height: number): void;
};
/** One movement: someone doing it, its name, and what you need. */
export const Tile = memo(function Tile({ spot, order, playing, fresh, saved, open, measured }: TileProps) {
  const { item, x, y, w, figure, low } = spot;
  const skin = useSkin();
  const gap = useMove(x, y);
  const [arriving] = useState(fresh);
  const face = <>
    <Tap label={`${item.name}. ${needs(item)}. ${levelName[item.level]}.`} hint="Opens this movement" onPress={() => open(spot)} testID={'tile-' + item.id}>
      <View style={[l.panel, { height: figure, backgroundColor: skin.papers[item.family].sheet }]}>
        <View style={l.person}><Mover item={item} playing={playing} label="" /></View>
      </View>
      <View style={[l.words, low && l.wordsLow]} onLayout={({ nativeEvent: { layout } }) => measured?.(item.id, layout.height)}>
        <Words as="label">{whole(item.name)}</Words>
        <Words as="small" soft>{needs(item)}</Words>
      </View>
    </Tap>
    <Heart item={item} gone={saved} behind={skin.papers[item.family].sheet} style={l.corner} words={[l.keptPlace, { top: figure - size.kept }]} />
  </>;
  return <Animated.View style={[l.tile, { left: x, top: y, width: w, transform: [{ translateX: gap.x }, { translateY: gap.y }] }]}>
    {arriving ? <Pinned delay={(order % 4) * 60} from={26}>{face}</Pinned> : face}
  </Animated.View>;
});
