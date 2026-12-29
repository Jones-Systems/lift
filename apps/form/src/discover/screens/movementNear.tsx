import React, { useRef } from 'react';
import { View } from 'react-native';
import type { MovementItem } from '../contract';
import { Mover } from '../figure/Mover';
import { Icon } from '../paper/Icon';
import { Tap } from '../paper/motion';
import { useSkin, Words } from '../theme';
import { whole } from './libraryLayout';
import { m } from './movement.tokens';

export type Way = 'easier' | 'harder';
/** Go to a neighbour, starting from the picture that was tapped. */
export type Step = (item: MovementItem, from: View | null) => void;

/** The easier or the harder version: someone doing it, and what changes. Tap to go there. */
export function Neighbour({ item, way, how, alone, playing, go }: { item: MovementItem; way: Way; how?: string; /** The only one, so it has the whole width. */ alone: boolean; playing: boolean; go: Step }) {
  const skin = useSkin();
  const art = useRef<View>(null);
  const label = way === 'easier' ? 'Easier' : 'Harder';
  return <View style={m.neighbour}>
    <Tap label={`${label}: ${item.name}`} hint={how} onPress={() => go(item, art.current)} testID={way}>
      <View style={alone && m.neighbourAlone}>
        <View ref={art} collapsable={false} style={[m.neighbourArt, alone && m.neighbourArtAlone, { backgroundColor: skin.papers[item.family].sheet }]}><Mover item={item} playing={playing} label="" /></View>
        <View style={[m.neighbourWords, alone && m.neighbourWordsAlone]}>
          <View style={m.way}><Words as="small" bold color={skin.sun}>{label}</Words><Icon name="next" color={skin.sun} size={14} weight={2.6} /></View>
          <Words as="label">{whole(item.name)}</Words>
          {!!how && <Words as="small" soft>{how}</Words>}
        </View>
      </View>
    </Tap>
  </View>;
}
