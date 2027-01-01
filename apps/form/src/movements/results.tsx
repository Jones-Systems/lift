// One movement among many: as a picture, or as a line in a list. Both show the same things in the same words.
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from '../features/shared/ui';
import type { LibraryKeep, MovementItem } from './contract';
import { levelName } from './data/levels';
import { Moving } from './figure/Moving';
import { familyName, gearLine, muscleLine } from './find';
import { IconButton, AreaShape, LevelTag, Tap } from './parts';
import { k, space } from './library.tokens';
import { useLook } from './look';

type Props = { item: MovementItem; size: number; playing: boolean; favorite: boolean; planned: boolean; /** What this person told the app about it. */ said: string; sort: LibraryKeep['sort']; open(id: string): void; heart(id: string): void };
const spoken = (item: MovementItem, planned: boolean, said: string) => `${item.name}. ${levelName[item.level]}. ${familyName[item.family]}. Works ${muscleLine(item.main)}. ${gearLine(item.gear)}.${planned ? ' In today’s workout.' : ''}${said ? ` ${said}${said.endsWith('.') ? '' : '.'}` : ''}`;
const Heart = ({ item, favorite, heart }: Pick<Props, 'item' | 'favorite' | 'heart'>) => <IconButton icon="heart" bare filled={favorite} on={favorite} label={`${favorite ? 'Remove from' : 'Add to'} favorites: ${item.name}`} onPress={() => heart(item.id)} testID={`heart-${item.id}`} />;
const same = (a: Props, b: Props) => a.item === b.item && a.size === b.size && a.playing === b.playing && a.favorite === b.favorite && a.planned === b.planned && a.said === b.said && a.sort === b.sort;

export const Tile = memo(function Tile({ item, size, playing, favorite, planned, said, open, heart }: Props) {
  const look = useLook();
  return <View>
    <Tap label={spoken(item, planned, said)} onPress={() => open(item.id)} testID={`open-${item.id}`}>
      <View style={[s.art, { width: size, height: size }]}><AreaShape area={item.family} size={size * k.shape} style={s.behind} /><Moving id={item.id} size={size} playing={playing} /></View>
      <Txt role="bodyStrong" style={[s.name, { color: look.ink }]}>{item.name}</Txt>
      <View style={s.facts}><LevelTag level={item.level} /></View>
      <Txt role="caption" style={{ color: look.soft }}>{`${familyName[item.family]} · ${planned ? 'In today’s workout' : gearLine(item.gear)}`}</Txt>
      {said ? <Txt role="caption" style={{ color: look.ink }} testID={`said-${item.id}`}>{said}</Txt> : null}
    </Tap>
    <View style={s.corner}><Heart item={item} favorite={favorite} heart={heart} /></View>
  </View>;
}, same);

export const Row = memo(function Row({ item, playing, favorite, planned, said, sort, open, heart }: Props) {
  const look = useLook();
  return <View style={[s.row, { borderBottomColor: look.line }]}>
    <Tap label={spoken(item, planned, said)} onPress={() => open(item.id)} testID={`open-${item.id}`} style={s.rowTap}>
      <View style={s.rowArt}><AreaShape area={item.family} size={k.rowMark} style={s.behind} /><Moving id={item.id} size={k.rowArt} playing={playing} /></View>
      <View style={s.words}>
        <Txt role="bodyStrong" style={{ color: look.ink }}>{item.name}</Txt>
        <View style={s.line}><LevelTag level={item.level} /><Txt role="caption" style={{ color: look.soft }}>{planned ? 'In today’s workout' : gearLine(item.gear)}</Txt></View>
        <Txt role="caption" style={{ color: look.soft }}>{`${sort === 'area' ? '' : `${familyName[item.family]} · `}${muscleLine(item.main)}`}</Txt>
        {said ? <Txt role="caption" style={{ color: look.ink }} testID={`said-${item.id}`}>{said}</Txt> : null}
      </View>
    </Tap>
    <Heart item={item} favorite={favorite} heart={heart} />
  </View>;
}, same);

const s = StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'center' }, behind: { position: 'absolute' }, name: { marginTop: space.s8 }, facts: { paddingVertical: space.s2 }, corner: { position: 'absolute', top: 0, right: 0 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: k.hair }, rowTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s14, paddingVertical: space.s8 },
  rowArt: { width: k.rowArt, height: k.rowArt, alignItems: 'center', justifyContent: 'center' }, words: { flex: 1, gap: space.s2 }, line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s12 },
});
