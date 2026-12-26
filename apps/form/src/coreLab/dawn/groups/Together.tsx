import { useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type ScrollView } from 'react-native';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Link } from '../../groups/ui';
import { voice, Words } from './lettering';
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

function words(count: number, mine: boolean, narrow: boolean, light: 'sun' | 'moon') {
  if (count > goal) return `All five and then some. Look at that ${light}!`;
  if (count === goal) return `Look at that ${light}!`;
  if (mine) return `Your hello just lifted the ${light}. Good to see you.`;
  if (count === goal - 1) return narrow ? 'One more hello lifts it all the way.' : `One more hello brings the ${light} all the way up.`;
  return count ? `Every hello lifts the ${light} a little.` : `The first hello brings the ${light} over the hill.`;
}

function Count({ theme, count, night, whole }: {
  theme: Theme; count: number; night: boolean;
  /** Large text sets the line as one piece, so it wraps like any other sentence. */
  whole: boolean;
}) {
  const rest = count > goal ? ' dropped in' : ` of ${goal} dropped in`;
  if (!count || count === goal || whole) return (
    <Words theme={theme} role="title" style={styles.count}>
      {!count ? `A brand new ${night ? 'evening' : 'morning'}` : count === goal ? 'All five dropped in' : `${count}${rest}`}
    </Words>
  );
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${count}${rest}`} style={styles.counting}>
      <RisingNumber value={count} style={[voice(theme, 'title'), styles.count]} />
      <Words theme={theme} role="title" style={styles.count}>{rest}</Words>
    </View>
  );
}

/** Today's hellos and the crew's news. This is the only page where anyone checks in. */
export function Together({ theme, room, change, chat }: TogetherProps) {
  const reduced = useReduceMotion();
  const scroll = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();
  const large = useStudioFontScale() > 1.3;
  const night = room.group.art === 'moon';
  const padding = width < 365 || large ? v3.space.s16 : v3.space.s24;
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
        <Count theme={theme} count={count} night={night} whole={large} />
        <Words theme={theme} color={theme.muted} style={styles.centered}>
          {asking || mine ? words(count, !!mine, width < 365, night ? 'moon' : 'sun') : 'You’re just reading. That counts as being here.'}
        </Words>
        {!mine && !asking && <Link theme={theme} label="Check in anyway" onPress={() => setAsking(true)} />}
        {mine && <Link theme={theme} label="Take it back" icon="undo-2" onPress={() => { choose(undefined); change(undoCheckIn(room)); }} />}
      </View>
      {!mine && asking && <View style={[styles.near, { paddingHorizontal: padding }]}>
        <TogetherCheckIn theme={theme} room={room} change={next => { change(next); scroll.current?.scrollTo({ y: 0, animated: !reduced }); }} feeling={feeling} choose={choose} />
      </View>}
      {count > 0 && <View style={styles.section}>
        <View style={{ paddingHorizontal: padding }}><Words theme={theme} role="title">Today</Words></View>
        <TogetherToday theme={theme} room={room} change={change} padding={padding} fresh={mine && mine.id !== before ? mine.id : undefined} />
      </View>}
      <View style={[styles.section, { paddingHorizontal: padding }]}>
        <Words theme={theme} role="title">This week</Words>
        <TogetherWeek theme={theme} room={room} />
      </View>
      {room.news.length > 0 && <View style={[styles.section, { paddingHorizontal: padding }]}>
        <Words theme={theme} role="title">Crew news</Words>
        <TogetherNews theme={theme} news={room.news} />
      </View>}
      <Rise style={[styles.chat, { paddingHorizontal: padding }]}>
        <View style={styles.reading}>
          <Words theme={theme} role="note" color={theme.muted}>Talking happens in Chat.</Words>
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
