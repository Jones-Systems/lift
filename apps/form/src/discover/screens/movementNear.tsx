import React, { useRef } from 'react';
import { View } from 'react-native';
import type { MovementItem } from '../contract';
import { Mover } from '../figure/Mover';
import { Icon } from '../paper/Icon';
import { Tap } from '../paper/motion';
import { useSkin, useTextScale, Words } from '../theme';
import { whole } from './libraryLayout';
import { m } from './movement.tokens';

export type Way = 'easier' | 'harder';
/** Go to a neighbour, starting from the picture that was tapped. */
export type Step = (item: MovementItem, from: View | null) => void;

/** The easier or the harder version: someone doing it, and what changes. Tap to go there. */
export function Neighbour({ item, way, how, row, fill, named, playing, go }: {
  item: MovementItem; way: Way; how?: string; /** It has the whole width: the words stand beside the picture. */ row: boolean; /** Shares the line, so it takes what room there is. */ fill: boolean;
  /** The heading above already says easier or harder. */ named: boolean; playing: boolean; go: Step;
}) {
  const skin = useSkin();
  const art = useRef<View>(null);
  const large = useTextScale() > 1.1;
  const label = way === 'easier' ? 'Easier' : 'Harder';
  return <View style={fill && m.neighbour}>
    <Tap label={`${label}: ${item.name}`} hint={how} onPress={() => go(item, art.current)} testID={way}>
      <View style={row && m.neighbourAlone}>
        <View ref={art} collapsable={false} style={[m.neighbourArt, row && m.neighbourArtAlone, row && large && m.neighbourArtLarge, { backgroundColor: skin.papers[item.family].sheet }]}><Mover item={item} playing={playing} label="" /></View>
        <View style={[m.neighbourWords, row && m.neighbourWordsAlone]}>
          {!named && <View style={m.way}><Words as="small" bold color={skin.sun}>{label}</Words><Icon name="next" color={skin.sun} size={14} weight={2.6} /></View>}
          <View style={m.way}><Words as="label" style={m.shrink}>{whole(item.name)}</Words>{named && <Icon name="next" color={skin.sun} size={16} weight={2.6} />}</View>
          {!!how && <Words soft>{how}</Words>}
        </View>
      </View>
    </Tap>
  </View>;
}
