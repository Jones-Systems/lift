import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import type { Theme } from '../../contract';
import { Link, s } from '../../groups/ui';
import { Type } from '../../kit';
import { Slope } from './DirectorySlope';
import { Words } from './lettering';
import { setCount, type Message, type Room } from './model';
import { Rise } from './motion';

/** What this group can see of the person's own training, on a sunlit slope of its own, and the way to take it back. */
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
    <Slope>
      <Type theme={theme} role="title">Your workouts</Type>
      <Type theme={theme}>Workouts are private. You choose each time you share.</Type>
      <View style={styles.count}>
        <Icon name={mine.length ? 'eye' : 'lock'} size={20} color={theme.action} />
        <Words theme={theme} role="strong" style={s.shrink}>
          {mine.length ? `${mine.length} ${mine.length === 1 ? 'workout' : 'workouts'} shared here` : 'Nothing shared here'}
        </Words>
      </View>
      {mine.map(message => (
        <Rise key={message.id} distance={12}>
          <View style={styles.item}>
            <View style={[s.fill, styles.words]}>
              <Words theme={theme}>{message.workout!.title}</Words>
              <Words theme={theme} role="note" color={theme.muted}>{setCount(message.workout!)} sets · {message.when}</Words>
            </View>
            <Link theme={theme} icon="undo-2" label="Take back" onPress={() => takeBack(message)} />
          </View>
        </Rise>
      ))}
      {taken && (
        <View accessibilityLiveRegion="polite" aria-live="polite" style={styles.item}>
          <Words theme={theme} style={[s.fill, styles.words]}>{taken.message.workout!.title} is only yours again.</Words>
          <Link theme={theme} label="Put it back" onPress={putBack} />
        </View>
      )}
    </Slope>
  );
}

const styles = StyleSheet.create({
  count: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  item: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s10 },
  words: { minWidth: v3.size.pt120 },
});
