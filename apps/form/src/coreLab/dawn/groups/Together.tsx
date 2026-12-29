// How everyone is today, and what has changed here. Talking belongs in Chat.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import type { Desk } from './Chat';
import { look } from './look.tokens';
import { checkIn, feelings, myCheckIn, nameOf, undoCheckIn, visibleCheckIns, type CheckIn, type Feeling } from './model';
import { Beat, Grow, Spread, Unfold } from './motion';
import { Button, Choice, Field, Initial, Section, styles as p, T, TextLink, useReach, useRoomy, type RoomProps } from './parts';

const { s, r, size, color: c } = look;

/** The reader's own day. Blue, because it is theirs, and it opens out where the choice was made. */
function Mine({ theme, name, item, undo }: { theme: Theme; name: string; item: CheckIn; undo(): void }) {
  return (
    <View style={styles.mine}>
      <Spread color={c.own} radius={r.card} />
      <Initial theme={theme} name={name} me edge={c.ownSoft} />
      <View style={p.fill}>
        <T theme={theme} role="strong">{item.feeling}</T>
        {!!item.note && <T theme={theme}>{item.note}</T>}
      </View>
      <TextLink theme={theme} icon="undo-2" label="Undo your check-in" text="Undo" onPress={undo} />
    </View>
  );
}

/** Someone else's day, in their own words first. */
function Person({ theme, room, item, first, cheer }: Omit<RoomProps, 'change'> & { item: CheckIn; first: boolean; cheer(): void }) {
  const who = nameOf(room, item.author);
  return (
    <View style={[styles.person, !first && styles.ruled]}>
      <Initial theme={theme} name={who} />
      <View style={p.fill}>
        <View style={styles.byline}><T theme={theme} role="strong">{who}</T><T theme={theme} role="note" color={c.amber}>{item.feeling}</T></View>
        {!!item.note && <T theme={theme}>{item.note}</T>}
      </View>
      <PressFeedback accessibilityLabel={item.cheered ? `Take back your cheer for ${who}` : `Cheer ${who} on`} accessibilityState={{ selected: !!item.cheered }} onPress={cheer} style={[styles.cheer, item.cheered && styles.cheered]}>
        <Beat beat={item.cheered}><Icon name="heart" size={21} color={item.cheered ? c.heart : c.onDeep} /></Beat>
        {item.cheered && <T theme={theme} role="note" color={theme.ink}>Cheered</T>}
      </PressFeedback>
    </View>
  );
}

function Week({ theme, room, reach }: Omit<RoomProps, 'change'> & { reach(target: View): void }) {
  const days = [...room.week, { day: 'Today', long: 'Today', count: visibleCheckIns(room).length }];
  const [picked, pick] = useState(days.length - 1);
  const most = Math.max(...days.map(day => day.count), 1);
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const { long, count } = days[picked];
  const best = days.reduce((top, day) => day.count > top.count ? day : top);
  const [open, setOpen] = useState(false);
  // A new group has no week yet, and nobody needs to look at seven zeros.
  if (!total) return null;
  return (
    <Section theme={theme} title="This week" detail={`${total} ${total === 1 ? 'check-in' : 'check-ins'} between all of you${best.count > 1 ? `, most ${best.long === 'Today' ? 'today' : `on ${best.long}`}` : ''}`}>
      <TextLink theme={theme} label={open ? 'Hide the days' : 'Day by day'} trail={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(!open)} style={styles.days} />
      <Unfold open={open} after={reach} style={styles.block}>
        <View style={styles.week} accessibilityRole="radiogroup" accessibilityLabel="Days">
          {days.map((day, i) => (
            <PressFeedback key={i} accessibilityRole="radio" accessibilityLabel={`${day.long}, ${day.count} checked in`} accessibilityState={{ checked: picked === i }} onPress={() => pick(i)} style={styles.day}>
              <Grow index={i} share={day.count / most} height={size.week} width={size.weekColumn} color={picked === i ? c.amber : c.veilLine}>
                <T theme={theme} role="strong" style={p.center}>{day.count}</T>
              </Grow>
              <T theme={theme} role={picked === i ? 'strong' : 'small'} soft={picked !== i} style={styles.dayName}>{day.day}</T>
            </PressFeedback>
          ))}
        </View>
        <T theme={theme} soft>{count ? `${long}: ${count} ${count === 1 ? 'person' : 'people'} checked in.` : `${long}: a quiet day.`}</T>
      </Unfold>
    </Section>
  );
}

export function Together({ theme, room, change, desk }: RoomProps & { desk: Desk }) {
  const { inset } = useRoomy();
  const scroll = useRef<ScrollView>(null);
  const page = useRef<View>(null);
  const reach = useReach(scroll, page);
  const mine = myCheckIn(room);
  const [feeling, feel] = useState<Feeling | undefined>(desk.check?.feeling);
  const [note, setNote] = useState(desk.check?.note ?? '');
  useEffect(() => { desk.check = feeling && { feeling, note }; });
  const [undone, setUndone] = useState<CheckIn>();
  // Whoever asked for a kind word comes first. Nobody is counted as missing.
  const others = visibleCheckIns(room).filter(item => item.author !== 'me')
    .sort((a, b) => Number(b.feeling === feelings[3]) - Number(a.feeling === feelings[3]));
  const post = () => { if (!feeling) return; haptic('success'); change(checkIn(room, feeling, note)); feel(undefined); setNote(''); setUndone(undefined); };
  const cheer = (id: string) => { haptic('selection'); change({ ...room, checkIns: room.checkIns.map(item => item.id === id ? { ...item, cheered: !item.cheered } : item) }); };
  return (
    <ScrollView ref={scroll} style={[p.fill, p.soft]} testID="together" keyboardShouldPersistTaps="handled">
      <View ref={page} collapsable={false} style={[styles.page, { paddingHorizontal: inset }]}>
        {others.length > 0 && (
          <Section theme={theme} title="How everyone is today">
            <View>{others.map((item, i) => <Person key={item.id} theme={theme} room={room} item={item} first={i === 0} cheer={() => cheer(item.id)} />)}</View>
          </Section>
        )}
        {mine ? (
          <View style={styles.block}>
            <T theme={theme} role="title">You’re checked in</T>
            <Mine theme={theme} name={room.alias} item={mine} undo={() => { setUndone(mine); change(undoCheckIn(room)); }} />
          </View>
        ) : !room.quiet && (
          <View style={styles.block}>
            <T theme={theme} role="title">{others.length ? 'And you?' : 'How is today going?'}</T>
            <View style={styles.feelings} accessibilityRole="radiogroup" accessibilityLabel="How is today going?">
              {feelings.map(word => <Choice key={word} theme={theme} wide label={word} selected={feeling === word} onPress={() => feel(feeling === word ? undefined : word)} />)}
            </View>
            <View>
              <Unfold open={!!feeling} after={reach} style={styles.block}>
                <Field theme={theme} label="Add a few words, if you like" value={note} change={setNote} placeholder="Add a few words, if you like" max={120} submit={post} />
                <Button theme={theme} label="Check in" onPress={post} />
              </Unfold>
              {!feeling && <T theme={theme} role="note" soft>{undone ? 'Check-in removed.' : 'Only if you want to. It shows here, not in Chat.'}</T>}
            </View>
          </View>
        )}
        <Week theme={theme} room={room} reach={reach} />
        <Section theme={theme} title="Updates">
          <View>
            {room.news.map(item => <View key={item.id} style={styles.news}><T theme={theme} style={p.fill}>{item.text}</T><T theme={theme} role="note" soft>{item.when}</T></View>)}
          </View>
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: s.x10, paddingBottom: s.x40, gap: s.x20 },
  block: { gap: s.x12 },
  feelings: { flexDirection: 'row', flexWrap: 'wrap', gap: s.x8 },
  days: { marginTop: -s.x8 },
  mine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: s.x12, paddingLeft: s.x14, paddingRight: s.x10, paddingVertical: s.x14 },
  person: { flexDirection: 'row', alignItems: 'center', gap: s.x12, paddingVertical: s.x10, minHeight: size.still },
  ruled: { borderTopWidth: s.hair, borderTopColor: c.veil },
  byline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: s.x8 },
  cheer: { minHeight: size.touch, minWidth: size.touch, borderRadius: r.full, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: s.x6, paddingHorizontal: s.x10, backgroundColor: c.veil },
  cheered: { backgroundColor: c.onDeep },
  week: { flexDirection: 'row', alignItems: 'flex-end' },
  day: { flex: 1, alignItems: 'center', gap: s.x4 },
  dayName: { textAlign: 'center' },
  news: { flexDirection: 'row', alignItems: 'center', gap: s.x12, minHeight: size.touch },
});
