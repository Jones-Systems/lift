// Where the muscle timing comes from: what stands behind it in plain words, and a way to each source.
import React, { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { Icon } from '../../../shared/Icon';
import { basisIn, TIMINGS, type Basis } from '../../muscle/timing';
import { useLight } from '../../theme';
import { size, space } from '../../tokens';
import { Press, T } from '../../ui';
import { BASIS, NAMES } from './words';

/** Which muscles rest on what. A muscle whose two halves differ is named with its half. */
const grouped = (move: string) => {
  const timing = TIMINGS[move], names = Object.keys(timing.basis);
  return (Object.keys(BASIS) as Basis[]).map(b => ({ b, who: names.flatMap(m => { const up = basisIn(timing, m, 'lift') === b, down = basisIn(timing, m, 'lower') === b; return up && down ? [NAMES[m]] : up ? [`${NAMES[m]} on the way up`] : down ? [`${NAMES[m]} on the way down`] : []; }) })).filter(x => x.who.length);
};
/** `each` also lists what every muscle rests on, for a page that does not draw the curves. */
export function Sources({ move, each }: { move: string; each?: boolean }) {
  const l = useLight(), [open, setOpen] = useState(false), timing = TIMINGS[move];
  const link = (url: string) => (Platform.OS === 'web' ? { href: url, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : { onPress: () => void Linking.openURL(url).catch(() => undefined) }) as object;
  return <View style={{ gap: space.small }}>
    <Press expanded={open} testID="sources" onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug, alignSelf: 'flex-start' }}><T kind="label" color={l.action}>Where this comes from</T><View style={open && { transform: [{ rotate: '180deg' }] }}><Icon name="more" color={l.action} size={size.icon} /></View></Press>
    {open && <>
      {each && <T kind="note">The colours on the figure follow how hard each muscle works through the rep.</T>}
      <T kind="note">{timing.from}</T>
      {each && grouped(move).map(x => <T key={x.b} kind="note" soft>{BASIS[x.b]}: {x.who.join(', ')}.</T>)}
      <View>{timing.sources.map(x => <Pressable key={x.url} accessibilityRole="link" {...link(x.url)} style={{ minHeight: size.touch, flexDirection: 'row', alignItems: 'center', gap: space.cosy, paddingVertical: space.small }}><T kind="note" color={l.action} style={{ flex: 1 }}>{x.title}</T><Icon name="link" color={l.action} size={size.icon} /></Pressable>)}</View>
    </>}
  </View>;
}
