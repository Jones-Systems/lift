import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { s } from '../../groups/ui';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import { cheerNames, nameOf, visibleCheckIns, type CheckIn, type Room } from './model';
import { Burst, Glow, Rise } from './motion';
import { FeelingMark } from './TogetherMarks';

export const cheerHello = (room: Room, id: string): Room =>
  ({ ...room, checkIns: room.checkIns.map(item => item.id === id ? { ...item, cheered: !item.cheered } : item) });

/** A cheer for one hello. Rays open around it, and pressing again takes it back. */
export function HelloCheer({ theme, room, item, cheer }: { theme: Theme; room: Room; item: CheckIn; cheer(): void }) {
  const [beat, setBeat] = useState(0);
  const who = nameOf(room, item.author);
  const total = cheerNames(room, item).length;
  const word = item.cheered ? 'Cheered' : item.feeling === 'Could use a cheer' ? 'Send a cheer' : 'Cheer';
  return (
    <PressFeedback accessibilityLabel={`${item.cheered ? 'Take back your cheer' : 'Cheer'} for ${who}. ${total} ${total === 1 ? 'cheer' : 'cheers'}.`}
      accessibilityState={{ selected: !!item.cheered }}
      onPress={() => { if (!item.cheered) { setBeat(beat + 1); haptic('success'); } cheer(); }}
      style={[styles.cheer, { backgroundColor: item.cheered ? crew.color.warm : theme.card }]}>
      <View style={styles.heart}>
        <Burst beat={beat} reach={26} spokes={9} />
        <Icon name={item.cheered ? 'sun' : 'heart'} size={20} color={item.cheered ? theme.accent : theme.action} />
      </View>
      <Words theme={theme} role="strong" color={item.cheered ? theme.ink : theme.action} style={styles.cheerText}>
        {word}{total ? ` · ${total}` : ''}
      </Words>
    </PressFeedback>
  );
}

function Hello({ theme, room, item, index, wide, fresh, change }: {
  theme: Theme; room: Room; item: CheckIn; index: number; wide: boolean; fresh: boolean; change(room: Room): void;
}) {
  const mine = item.author === 'me';
  const ink = mine ? crew.color.ownInk : theme.ink;
  return (
    <Rise index={index} distance={fresh ? 60 : 34} tilt={index % 2 ? 3 : -3}
      style={wide ? styles.wide : [styles.card, index % 2 === 1 && styles.dropped]}>
      <View style={styles.person}>
        <Face who={nameOf(room, item.author)} size={together.card.face} />
        <View style={s.shrink}>
          <Words theme={theme} role="strong">{mine ? 'You' : nameOf(room, item.author)}</Words>
          <Words theme={theme} role="note" color={theme.muted}>{item.when}</Words>
        </View>
      </View>
      <View>
        <View style={styles.aura} pointerEvents="none"><Glow active={fresh} radius={crew.radius.card} /></View>
        <View style={[styles.bubble, { backgroundColor: mine ? crew.color.own : crew.color.sand }]}>
          <View style={styles.feeling}>
            <FeelingMark feeling={item.feeling} size={mine ? 32 : 26} plate={mine} />
            <Words theme={theme} role="strong" color={ink} style={s.shrink}>{item.feeling}</Words>
          </View>
          {!!item.note && <Words theme={theme} color={ink}>{item.note}</Words>}
          {!mine && <HelloCheer theme={theme} room={room} item={item} cheer={() => change(cheerHello(room, item.id))} />}
        </View>
      </View>
    </Rise>
  );
}

/** Today's hellos, yours first and then the newest. They go sideways, so the page stays short however many there are. */
export function TogetherToday({ theme, room, change, padding, fresh }: {
  theme: Theme; room: Room; change(room: Room): void; padding: number;
  /** The hello that was just added on this visit. */
  fresh?: string;
}) {
  const wide = useStudioFontScale() > 1.3;
  const strip = useRef<ScrollView>(null);
  // Yours lands first in the row, so the row goes back to its start to show it.
  useEffect(() => { if (fresh) strip.current?.scrollTo({ x: 0, animated: false }); }, [fresh]);
  const items = [...visibleCheckIns(room)].reverse();
  const cards = items.map((item, i) => (
    <Hello key={item.id} theme={theme} room={room} item={item} index={i} wide={wide} fresh={item.id === fresh} change={change} />
  ));
  if (wide) return <View style={[styles.stack, { paddingHorizontal: padding }]}>{cards}</View>;
  return (
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Today’s hellos, side by side"
      contentContainerStyle={[styles.strip, { paddingHorizontal: padding }]}>
      {cards}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { gap: v3.space.s12, alignItems: 'flex-start', paddingBottom: v3.space.s8 },
  stack: { gap: v3.space.s20 },
  wide: { width: '100%' },
  card: { width: together.card.width },
  dropped: { marginTop: together.card.drop },
  person: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s10, marginBottom: v3.space.s8 },
  bubble: { borderRadius: crew.radius.bubble, borderTopLeftRadius: crew.radius.tail, padding: v3.space.s14, gap: v3.space.s8 },
  aura: { position: 'absolute', left: -v3.space.s8, right: -v3.space.s8, top: -v3.space.s8, bottom: -v3.space.s8 },
  feeling: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  cheer: {
    flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, alignSelf: 'flex-start', minHeight: v3.size.touchMinimum,
    paddingHorizontal: v3.space.s14, borderRadius: crew.radius.card, marginTop: v3.space.s4,
  },
  heart: { width: v3.size.pt20, height: v3.size.pt20 },
  cheerText: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt21 },
});
