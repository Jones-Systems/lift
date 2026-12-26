import { useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type ScrollView } from 'react-native';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Link } from '../../groups/ui';
import { Type } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import { HorizonScroll } from './HorizonScroll';
import { together } from './horizon.tokens';
import { goal, myCheckIn, undoCheckIn, visibleCheckIns, type Feeling } from './model';
import { Rise, RisingNumber } from './motion';
import type { RoomProps } from './shared';
import { TogetherArc } from './TogetherArc';
import { TogetherCheckIn } from './TogetherCheckIn';
import { TogetherNews } from './TogetherNews';
import { TogetherToday } from './TogetherToday';
import { TogetherWeek } from './TogetherWeek';

export type TogetherProps = RoomProps & { chat(): void };

function words(count: number, mine: boolean, narrow: boolean) {
  if (count > goal) return 'All five and then some. Look at that sun!';
  if (count === goal) return 'Look at that sun!';
  if (mine) return 'Your hello just lifted the sun. Good to see you.';
  if (count === goal - 1) return narrow ? 'One more hello lifts it all the way.' : 'One more hello brings the sun all the way up.';
  return count ? 'Every hello lifts the sun a little.' : 'The first hello brings the sun over the hill.';
}

function Count({ theme, count }: { theme: Theme; count: number }) {
  const text = [styles.count, { color: theme.ink, fontFamily: theme.display }];
  if (!count) return <Type theme={theme} role="title" style={styles.count}>A brand new morning</Type>;
  if (count === goal) return <Type theme={theme} role="title" style={styles.count}>All five dropped in</Type>;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={count > goal ? `${count} dropped in` : `${count} of ${goal} dropped in`} style={styles.counting}>
      <RisingNumber value={count} style={text} />
      <Type theme={theme} role="title" style={styles.count}>{count > goal ? ' dropped in' : ` of ${goal} dropped in`}</Type>
    </View>
  );
}

/** Today's hellos and the crew's news. This is the only page where anyone checks in. */
export function Together({ theme, room, change, chat }: TogetherProps) {
  const reduced = useReduceMotion();
  const scroll = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();
  const padding = width < 365 || useStudioFontScale() > 1.3 ? v3.space.s16 : v3.space.s24;
  const arrivals = visibleCheckIns(room);
  const mine = myCheckIn(room);
  const [feeling, choose] = useState<Feeling>();
  const [asking, setAsking] = useState(!room.quiet);
  const before = useRef(mine?.id).current;
  const count = arrivals.length;
  return (
    <HorizonScroll scroll={scroll} style={styles.page} testID="crew-together">
      <TogetherArc theme={theme} room={room} arrivals={arrivals} preparing={!mine && !!feeling} />
      <View style={[styles.words, { paddingHorizontal: v3.space.s16 }]} accessibilityLiveRegion="polite" aria-live="polite">
        <Count theme={theme} count={count} />
        <Type theme={theme} color={theme.muted} style={styles.centered}>{words(count, !!mine, width < 365)}</Type>
        {mine && <Link theme={theme} label="Take it back" icon="undo-2" onPress={() => { choose(undefined); change(undoCheckIn(room)); }} />}
      </View>
      {!mine && asking && <View style={[styles.near, { paddingHorizontal: padding }]}>
        <TogetherCheckIn theme={theme} room={room} change={next => { change(next); scroll.current?.scrollTo({ y: 0, animated: !reduced }); }} feeling={feeling} choose={choose} />
      </View>}
      {!mine && !asking && <View style={[styles.reading, { paddingHorizontal: padding }]}>
        <Type theme={theme} style={styles.centered}>You’re just reading. That counts as being here.</Type>
        <Link theme={theme} label="Check in anyway" onPress={() => setAsking(true)} />
      </View>}
      {count > 0 && <View style={styles.section}>
        <View style={{ paddingHorizontal: padding }}><Type theme={theme} role="title">Today</Type></View>
        <TogetherToday theme={theme} room={room} change={change} padding={padding} fresh={mine && mine.id !== before ? mine.id : undefined} />
      </View>}
      <View style={[styles.section, { paddingHorizontal: padding }]}>
        <Type theme={theme} role="title">This week</Type>
        <TogetherWeek theme={theme} room={room} />
      </View>
      {room.news.length > 0 && <View style={[styles.section, { paddingHorizontal: padding }]}>
        <Type theme={theme} role="title">Crew news</Type>
        <TogetherNews theme={theme} news={room.news} />
      </View>}
      <Rise style={[styles.chat, { paddingHorizontal: padding }]}>
        <View style={styles.reading}>
          <Type theme={theme} role="caption" color={theme.muted}>Talking happens in Chat.</Type>
          <Link theme={theme} label="Go to Chat" icon="message-circle" onPress={chat} />
        </View>
      </Rise>
    </HorizonScroll>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: v3.space.s4, paddingBottom: v3.space.s44, gap: v3.space.s28 },
  words: { alignItems: 'center', gap: v3.space.s2, marginTop: -v3.space.s28 },
  counting: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  count: { fontSize: together.number.size, lineHeight: together.number.line, letterSpacing: together.number.track, textAlign: 'center' },
  centered: { textAlign: 'center' },
  section: { gap: v3.space.s14 },
  near: { marginTop: -v3.space.s12 },
  reading: { alignItems: 'center' },
  chat: { alignItems: 'center' },
});
