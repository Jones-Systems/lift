import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import type { Theme } from '../../contract';
import { Link, s } from '../../groups/ui';
import { Type } from '../../kit';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { useRoom } from './DirectoryFrame';
import { Words } from './lettering';
import { setCount, type Message, type Room } from './model';
import { Rise } from './motion';

/** What this group can see of the person's own training, on a sunlit slope of its own, and the way to take it back. */
export function ManageShared({ theme, room, change }: { theme: Theme; room: Room; change(room: Room): void }) {
  const { gutter } = useRoom();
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
    <View style={{ marginHorizontal: -gutter }}>
      <Svg style={styles.crest} width="100%" height={door.slope} viewBox="0 0 360 30" preserveAspectRatio="none">
        <Path d="M0 26C52 8 110 0 176 4S292 27 360 9V31H0Z" fill={crew.color.warmSoft} />
      </Svg>
      <View style={[styles.slope, { paddingHorizontal: gutter }]}>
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
      </View>
      <Svg style={styles.foot} width="100%" height={door.slope} viewBox="0 0 360 30" preserveAspectRatio="none">
        <Path d="M0 -1H360V12C300 34 236 27 172 16S52 6 0 22Z" fill={crew.color.warmSoft} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  crest: { marginBottom: -door.crestDrop },
  slope: { backgroundColor: crew.color.warmSoft, gap: v3.space.s8, paddingTop: v3.space.s4 },
  foot: { marginTop: -door.crestDrop },
  count: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  item: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s10 },
  words: { minWidth: v3.size.pt120 },
});
