import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View, useWindowDimensions, type ScrollView } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Link, s } from '../../groups/ui';
import { useStudioFontScale } from '../../typeScale';
import { usePressGuard } from '../../usePressGuard';
import { useOutOfSight } from './ChatScroll';
import { landed } from './HorizonGive';
import { HorizonScroll } from './HorizonScroll';
import { horizon, together } from './horizon.tokens';
import type { ChatStart } from './index';
import { Words } from './lettering';
import { checkedIn, checkIn, fullSun, myCheckIn, undoCheckIn, visibleCheckIns, type CheckIn, type Identity } from './model';
import { Rise } from './motion';
import type { RoomProps } from './shared';
import { arcSize, TogetherArc } from './TogetherArc';
import { question, TogetherCheckIn, TogetherDock, type Draft } from './TogetherCheckIn';
import { TogetherNews } from './TogetherNews';
import { TogetherToday } from './TogetherToday';
import { TogetherWeek } from './TogetherWeek';

export type TogetherProps = RoomProps & {
  /** Opens someone's own page. */
  person(who: Identity): void; start?: ChatStart;
  chat(): void; short: boolean;
  /** How far the slim header reaches over this page, and the value that gives the header its land back. */
  under: number; sky: SharedValue<number>;
};

/** What the light says. It never counts who is missing or asks for one more. */
function words(count: number, mine: boolean, reading: boolean, night: boolean) {
  if (count >= fullSun) return `A full, bright ${night ? 'evening' : 'morning'}.`;
  if (mine) return `Good to see you. The ${night ? 'moon' : 'sun'} is a little higher for it.`;
  return reading ? 'You’re just reading. That’s\u00a0welcome\u00a0here.' : `Every check-in lifts the ${night ? 'moon' : 'sun'} a little.`;
}

/** Today's check-ins and the crew's news. This is the only page where anyone checks in. */
export function Together({ theme, room, change, chat, short, under, sky, person, start }: TogetherProps) {
  const reduced = useReduceMotion();
  const scroll = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();
  const large = useStudioFontScale() > 1.3;
  const night = room.group.art === 'moon';
  const padding = width < 365 || large ? v3.space.s16 : v3.space.s24;
  const arrivals = visibleCheckIns(room);
  const mine = myCheckIn(room);
  // Picking only prepares an answer. It stands in the row for its writer alone until the dock's button sends it.
  const [draft, prepare] = useState<Draft | undefined>(mine ? undefined : start?.checking);
  const preparing = !mine && !!draft;
  const [writing, setWriting] = useState(false);
  const [tall, setTall] = useState<number>(horizon.cramped);
  const root = useRef<View>(null);
  const out = useOutOfSight(root);
  const guard = usePressGuard();
  const [asking, setAsking] = useState(!room.quiet);
  const [taken, setTaken] = useState<CheckIn>();
  const before = useRef(mine?.id).current;
  const count = arrivals.length;
  const { base, hills } = arcSize(short);
  // The header takes its own sky back as soon as the page moves, and its hills as this page's hills pass under it.
  const [soon, gone] = [v3.space.s20, base + hills];
  const follow = { value: sky, at: [0, soon, base + hills / 2, gone, gone + under - horizon.slim.bar], to: [0, 1, 1, 2, landed] };
  const top = () => scroll.current?.scrollTo({ y: 0, animated: !reduced });
  // A keyboard is up on a small phone.
  const brief = writing && tall < together.dock.tight;
  const send = () => {
    if (!draft || !draft.feeling.trim() || !guard.take()) return;
    haptic('success');
    setTaken(undefined);
    setWriting(false);
    prepare(undefined);
    change(checkIn(room, { mark: draft.mark, feeling: draft.feeling.trim() }, draft.own ? undefined : draft.note));
    top();
  };
  return (
    <View ref={root} collapsable={false} style={[s.fill, { paddingTop: out.top, paddingBottom: out.bottom }]}>
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={s.fill} onLayout={event => { if (event.nativeEvent.layout.height) setTall(event.nativeEvent.layout.height); }}>
    <HorizonScroll scroll={scroll} style={styles.page} testID="crew-together" follow={follow} behind={under}>
      <View>
        <TogetherArc theme={theme} room={room} arrivals={arrivals} short={short} under={under} open={!mine && asking} preparing={preparing} />
        <View style={styles.words} accessibilityLiveRegion="polite" aria-live="polite">
          <Words theme={theme} role="title" style={[styles.count, short && !large && styles.countShort]}>{checkedIn(count)}</Words>
          <Words theme={theme} color={theme.muted} style={styles.centered}>{words(count, !!mine, !asking, night)}</Words>
          {taken && !mine && <View style={styles.taken}>
            <Words theme={theme} role="note" color={theme.muted}>Check-in taken back.</Words>
            <Link theme={theme} label="Put it back" icon="undo-2" onPress={() => { change({ ...room, checkIns: [...room.checkIns, taken] }); setTaken(undefined); }} />
          </View>}
          {!mine && !asking && !taken && <Link theme={theme} label="Check in" onPress={() => setAsking(true)} />}
        </View>
      </View>
      {!mine && asking && <View style={{ paddingHorizontal: padding }}>
        <TogetherCheckIn theme={theme} draft={draft} prepare={prepare} />
      </View>}
      {(count > 0 || preparing) && <View style={styles.section}>
        <View style={{ paddingHorizontal: padding }}>
          <Words theme={theme} role="title">{night ? 'This evening’s answers' : 'This morning’s answers'}</Words>
          <Words theme={theme} color={theme.muted}>{`What people said to “${question}”`}</Words>
        </View>
        <TogetherToday theme={theme} room={room} change={change} padding={padding} fresh={mine && mine.id !== before ? mine.id : undefined} draft={preparing ? draft : undefined} brief={brief} seen={`${draft?.own} ${draft?.mark} ${writing} ${tall}`} person={person}
          takeBack={() => { prepare(undefined); setTaken(mine); change(undoCheckIn(room)); top(); }} />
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
    {preparing && <View style={[styles.dock, { paddingHorizontal: padding, backgroundColor: theme.paper, borderColor: theme.line }]}>
      <TogetherDock theme={theme} room={room} draft={draft} prepare={prepare} send={send} compact={brief} narrow={width < 365 || large} focus={setWriting} />
    </View>}
    </View>
    </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: v3.space.s44, gap: v3.space.s24 },
  words: { alignItems: 'center', gap: v3.space.s2, paddingHorizontal: v3.space.s16 },
  count: { fontSize: together.number.size, lineHeight: together.number.line, letterSpacing: together.number.track, textAlign: 'center' },
  countShort: { fontSize: together.number.sizeShort },
  centered: { textAlign: 'center' },
  taken: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: v3.space.s8 },
  section: { gap: v3.space.s14 },
  dock: { borderTopWidth: v3.stroke.line },
  reading: { alignItems: 'center' },
  chat: { alignItems: 'center' },
});
