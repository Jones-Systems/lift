// The 3D person and how to do the movement: one clear cue first, the others behind it, and any of them can be made the first.
import React, { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon } from '../../../shared/Icon';
import { MOVES } from '../../data';
import { Figure } from '../../figure/Figure';
import { useCalm } from '../../motion';
import { useForm } from '../../store';
import { useLight } from '../../theme';
import { round, size, space, type } from '../../tokens';
import { Press, T, useSay } from '../../ui';
import { Turn } from './parts';

/** Folding it away only closes the window it is seen through, so it comes back at once and just as it was left. */
export function Stage({ move, height, folded = false, beat, children }: { move: string; height: number; folded?: boolean; beat?: number; children?: React.ReactNode }) {
  const l = useLight(), calm = useCalm(), warm = l.id === 'friendly', [width, setWidth] = useState(0);
  return <Animated.View onLayout={e => setWidth(e.nativeEvent.layout.width)} aria-hidden={folded} style={[{ height: folded ? 0 : height, overflow: 'hidden', transitionProperty: 'height', transitionDuration: calm ? 0 : warm ? 460 : 210, transitionTimingFunction: warm ? 'cubic-bezier(0.3, 1.2, 0.4, 1)' as never : 'cubic-bezier(0.2, 0.9, 0.25, 1)' as never }]}>
    {width > 0 && <Figure move={move} width={width} height={height} turn={!folded} beat={beat} />}
    {!folded && children}
  </Animated.View>;
}

/** `part` lets a short screen put the other cues after the weight and reps, which are needed on every set. */
export function Cues({ move, folded, onShow, part }: { move: string; folded?: boolean; onShow?: () => void; part?: 'first' | 'others' }) {
  const { s, act } = useForm(), l = useLight(), say = useSay(), m = MOVES[move], list = say(m.kindCues, m.cues), first = s.cues[move] ?? 0;
  const lead = <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.cosy, minHeight: folded ? size.touch : type.head.lineHeight * say(2, 1) }}>
    <View style={{ width: size.line, alignSelf: 'stretch', borderRadius: round.line, backgroundColor: l.signal }} />
    <Turn of={`${move}${first}`} way="up" style={{ flex: 1 }}><T kind="head" testID="first-cue">{list[first]}</T></Turn>
  </View>;
  if (folded) return <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.small }}>{lead}<Press label="Show the figure" testID="show-figure" onPress={onShow!} style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug, paddingHorizontal: space.large, borderRadius: l.round.button, backgroundColor: l.actionSoft }}><Icon name="person" color={l.onActionSoft} size={20} /><T kind="label" color={l.onActionSoft}>Show</T></Press></View>;
  const others = <View style={{ flexDirection: 'row', gap: space.small }}>{list.map((c, n) => n === first ? null : <Press key={n} testID={`cue-${n}`} label={`${c}. Put this cue first`} onPress={() => act({ do: 'cue', move, first: n })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.tight, paddingHorizontal: space.cosy, paddingVertical: space.snug, borderRadius: l.round.inner, backgroundColor: l.tint }}><T kind="note" color={l.ink} style={{ flex: 1 }}>{c}</T><Icon name="up" color={l.soft} size={16} /></Press>)}</View>;
  return part === 'first' ? lead : part === 'others' ? others : <View style={{ gap: space.small }}>{lead}{others}</View>;
}
