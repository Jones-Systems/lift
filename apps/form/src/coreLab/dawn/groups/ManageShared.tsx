import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import type { Theme } from '../../contract';
import { Link, s } from '../../groups/ui';
import { Type } from '../../kit';
import { crew } from './crew.tokens';
import { setCount, type Message, type Room } from './model';
import { Rise } from './motion';

/** What this group can see of the person's own training, and the way to take it back. */
export function ManageShared({ theme, room, change }: { theme: Theme; room: Room; change(room: Room): void }) {
  const [taken, setTaken] = useState<{ message: Message; at: number }>();
  const mine = room.messages.filter(m => m.author === 'me' && m.workout);
  const takeBack = (message: Message) => {
    setTaken({ message, at: room.messages.indexOf(message) });
    change({ ...room, messages: room.messages.filter(m => m !== message) });
  };
  const putBack = () => {
    if (!taken) return;
    change({ ...room, messages: room.messages.toSpliced(taken.at, 0, taken.message) });
    setTaken(undefined);
  };
  return (
    <View style={[styles.card, { backgroundColor: crew.color.warmSoft }]}>
      <Type theme={theme} role="title">Your workouts</Type>
      <Type theme={theme}>Workouts are private. You choose each time you share.</Type>
      <View style={styles.count}>
        <Icon name={mine.length ? 'eye' : 'lock'} size={20} color={theme.action} />
        <Type theme={theme} role="strong" style={s.shrink}>
          {mine.length ? `${mine.length} ${mine.length === 1 ? 'workout' : 'workouts'} shared here` : 'Nothing of yours is shared here'}
        </Type>
      </View>
      {mine.map(message => (
        <Rise key={message.id} distance={12}>
          <View style={styles.item}>
            <View style={s.fill}>
              <Type theme={theme}>{message.workout!.title}</Type>
              <Type theme={theme} role="caption" color={theme.muted}>{setCount(message.workout!)} sets · {message.when}</Type>
            </View>
            <Link theme={theme} icon="undo-2" label="Take back" onPress={() => takeBack(message)} />
          </View>
        </Rise>
      ))}
      {taken && (
        <View accessibilityLiveRegion="polite" aria-live="polite" style={styles.item}>
          <Type theme={theme} role="caption" style={s.fill}>{taken.message.workout!.title} is only yours again.</Type>
          <Link theme={theme} label="Put it back" onPress={putBack} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: crew.radius.card, padding: v3.space.s16, gap: v3.space.s8 },
  count: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  item: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: v3.space.s10 },
});
