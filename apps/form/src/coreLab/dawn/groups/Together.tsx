// How everyone is today, and what has changed here. Talking belongs in Chat.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { look } from './look.tokens';
import { checkIn, feelings, myCheckIn, nameOf, undoCheckIn, visibleCheckIns, visibleMessages, type CheckIn, type Feeling } from './model';
import { Beat, Grow, Settle } from './motion';
import { Button, Choice, Field, Initial, Opened, Section, styles as p, T, TextLink, toneOf, useRoomy, type RoomProps } from './parts';

const { s, r, size, color: c } = look;

function Person({ theme, room, item, index, cheer, children }: Omit<RoomProps, 'change'> & { item: CheckIn; index: number; cheer?(): void; children?: React.ReactNode }) {
  const own = item.author === 'me';
  const who = nameOf(room, item.author);
  return (
    <Settle index={index} from={14} side={own ? s.x16 : 0}>
      <View style={[styles.person, own && { backgroundColor: c.own }]}>
        <Initial theme={theme} name={who} me={own} edge={own ? c.ownSoft : undefined} />
        <View style={p.fill}>
          <T theme={theme} role="strong">{own ? 'You' : who}</T>
          <T theme={theme} color={own ? c.ownInk : c.amber}>{item.feeling}</T>
        </View>
        {children ?? (
          <PressFeedback accessibilityLabel={item.cheered ? `Take back your cheer for ${who}` : `Cheer ${who} on`} accessibilityState={{ selected: !!item.cheered }} onPress={cheer} style={[styles.cheer, item.cheered && styles.cheered]}>
            <Beat beat={item.cheered}><Icon name="heart" size={19} color={item.cheered ? c.heart : c.onDeep} /></Beat>
            <T theme={theme} role="strong" color={item.cheered ? theme.ink : c.onDeep}>{item.cheered ? 'Cheered' : 'Cheer'}</T>
          </PressFeedback>
        )}
        {!!item.note && <T theme={theme} soft style={styles.note}>{item.note}</T>}
      </View>
    </Settle>
  );
}

function Week({ theme, room }: Omit<RoomProps, 'change'>) {
  const days = [...room.week, { day: 'Today', long: 'Today', count: visibleCheckIns(room).length }];
  const [picked, pick] = useState(days.length - 1);
  const most = Math.max(...days.map(day => day.count), 1);
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const { long, count } = days[picked];
  return (
    <Section theme={theme} title="This week" detail={total ? `${total} check-ins between all of you` : 'It fills up as people check in'}>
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
    </Section>
  );
}

export function Together({ theme, room, change, openMessage }: RoomProps & { openMessage(id: string): void }) {
  const { inset } = useRoomy();
  const tone = toneOf(room);
  const mine = myCheckIn(room);
  const [feeling, feel] = useState<Feeling>();
  const [note, setNote] = useState('');
  const [undone, setUndone] = useState<CheckIn>();
  // Whoever asked for a kind word comes first. Nobody is counted as missing.
  const others = visibleCheckIns(room).filter(item => item.author !== 'me')
    .sort((a, b) => Number(b.feeling === feelings[3]) - Number(a.feeling === feelings[3]));
  const post = () => { if (!feeling) return; haptic('success'); change(checkIn(room, feeling, note)); feel(undefined); setNote(''); setUndone(undefined); };
  const cheer = (id: string) => { haptic('selection'); change({ ...room, checkIns: room.checkIns.map(item => item.id === id ? { ...item, cheered: !item.cheered } : item) }); };
  return (
    <ScrollView style={[p.fill, p.soft]} testID="together" keyboardShouldPersistTaps="handled">
      <View style={[styles.page, { paddingHorizontal: inset }]}>
        {mine ? (
          <View style={styles.block}>
            <T theme={theme} role="title">You’re checked in</T>
            <Person theme={theme} room={room} item={mine} index={0}>
              <TextLink theme={theme} icon="undo-2" label="Undo your check-in" text="Undo" onPress={() => { setUndone(mine); change(undoCheckIn(room)); }} />
            </Person>
          </View>
        ) : !room.quiet && (
          <View style={styles.block}>
            <T theme={theme} role="title">How is today going?</T>
            <View style={styles.feelings} accessibilityRole="radiogroup" accessibilityLabel="How is today going?">
              {feelings.map(word => <Choice key={word} theme={theme} wide label={word} selected={feeling === word} onPress={() => feel(feeling === word ? undefined : word)} />)}
            </View>
            {feeling ? (
              <Opened>
                <Settle from={10} style={styles.block}>
                  <Field theme={theme} label="Add a few words, if you like" value={note} change={setNote} placeholder="Add a few words, if you like" max={120} submit={post} />
                  <Button theme={theme} label="Check in" onPress={post} />
                </Settle>
              </Opened>
            ) : <T theme={theme} role="note" soft>{undone ? 'Your check-in is gone. Nobody was told.' : 'Only if you want to. Nobody is told when you skip a day.'}</T>}
          </View>
        )}
        {others.length > 0 && (
          <Section theme={theme} title="Everyone else today">
            <View style={styles.people}>{others.map((item, i) => <Person key={item.id} theme={theme} room={room} item={item} index={i} cheer={() => cheer(item.id)} />)}</View>
          </Section>
        )}
        <Week theme={theme} room={room} />
        <Section theme={theme} title="Updates">
          <View>
            {room.news.map(item => {
              const link = item.messageId !== undefined && visibleMessages(room).some(m => m.id === item.messageId) ? item.messageId : undefined;
              const words = <View style={p.fill}><T theme={theme}>{item.text}</T><T theme={theme} role="note" soft>{item.when}</T></View>;
              return link ? (
                <PressFeedback key={item.id} kind="row" accessibilityLabel={`${item.text} Open it in Chat`} onPress={() => openMessage(link)} style={styles.news}>{words}<Icon name="chevron-right" size={21} color={tone.soft} /></PressFeedback>
              ) : <View key={item.id} style={styles.news}>{words}</View>;
            })}
          </View>
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: s.x10, paddingBottom: s.x40, gap: s.x28 },
  block: { gap: s.x12 },
  feelings: { flexDirection: 'row', flexWrap: 'wrap', gap: s.x8 },
  people: { gap: s.x8 },
  person: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: s.x12, borderRadius: r.card, backgroundColor: c.veil, paddingLeft: s.x14, paddingRight: s.x10, paddingVertical: s.x12 },
  note: { width: '100%', paddingLeft: size.face + s.x12, marginTop: -s.x8 },
  cheer: { minHeight: size.touch, borderRadius: r.full, flexDirection: 'row', alignItems: 'center', gap: s.x6, paddingHorizontal: s.x14, backgroundColor: c.veil },
  cheered: { backgroundColor: c.onDeep },
  week: { flexDirection: 'row', alignItems: 'flex-end' },
  day: { flex: 1, alignItems: 'center', gap: s.x4 },
  dayName: { textAlign: 'center' },
  news: { flexDirection: 'row', alignItems: 'center', gap: s.x12, minHeight: s.x56, paddingVertical: s.x8 },
});
