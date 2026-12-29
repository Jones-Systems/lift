import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { look, tones } from './look.tokens';
import { availableGroups, checkedIn, nameOf, together, visibleCheckIns, visibleMessages, visibleReplies, type Listing, type Room, type Time } from './model';
import { Settle } from './motion';
import { Backdrop, Button, Card, Choice, Deep, Initial, Initials, Page, Section, styles as p, T, TextLink, toneOf, Undo } from './parts';

const { s, r, size, color: c } = look;

function Yours({ theme, room, open, thread }: { theme: Theme; room: Room; open(tab: 'chat' | 'together'): void; thread(id: string): void }) {
  const tone = toneOf(room);
  const messages = visibleMessages(room);
  const last = messages.at(-1);
  const from = messages.findIndex(m => m.id === room.newFrom);
  const fresh = from < 0 ? 0 : messages.slice(from).filter(m => m.author !== 'me').length;
  const mine = messages.find(m => m.id === room.answered);
  const answered = mine ? [...new Set(visibleReplies(room, mine).filter(item => item.author !== 'me').map(item => nameOf(room, item.author)))] : [];
  return (
    <View style={[styles.panel, { backgroundColor: tone.deep }]}>
      <Backdrop theme={theme} tone={tone} deep />
      <Deep>
        <View>
          <T theme={theme} role="page" style={styles.name}>{room.group.title}</T>
          <T theme={theme} soft>{room.quiet ? 'Just reading' : checkedIn(visibleCheckIns(room).length)}{room.muted ? ' · off Today' : ''}</T>
        </View>
        {last ? (
          <PressFeedback kind="row" accessibilityLabel={`Latest from ${last.author === 'me' ? 'you' : last.author}: ${last.text ?? last.workout?.title}. Open the chat`} onPress={() => open('chat')} style={styles.last}>
            <Initial theme={theme} name={nameOf(room, last.author)} me={last.author === 'me'} />
            <View style={p.fill}>
              <T theme={theme} role="note" soft>{fresh ? `${fresh} new · ` : ''}{last.author === 'me' ? 'You' : last.author}, {last.when.toLowerCase()}</T>
              <T theme={theme} numberOfLines={2}>{last.text ?? last.workout?.title}</T>
            </View>
          </PressFeedback>
        ) : <T theme={theme}>Nothing here yet. Invite someone, or keep it to yourself for now.</T>}
        {answered.length > 0 && mine && (
          <PressFeedback kind="row" accessibilityLabel={`${together(answered)} replied to you. Open the replies`} onPress={() => thread(mine.id)} style={styles.answered}>
            <Initials theme={theme} names={answered} size={size.faceTiny} edge={tone.deep} />
            <T theme={theme} role="strong" style={p.fill}>{together(answered)} replied to you</T>
            <Icon name="chevron-right" size={21} color={c.onDeep} />
          </PressFeedback>
        )}
        <View style={styles.pair}>
          <Button theme={theme} fill label={`Open ${room.group.title}`} text="Open chat" onPress={() => open('chat')} />
          <Button theme={theme} fill kind="soft" label={`Together in ${room.group.title}`} text="Together" onPress={() => open('together')} />
        </View>
      </Deep>
    </View>
  );
}

export function GroupRow({ theme, group, onPress }: { theme: Theme; group: Listing; onPress(): void }) {
  const tone = tones[group.tone];
  return (
    <PressFeedback kind="card" accessibilityLabel={`${group.title}. ${group.about}`} accessibilityHint="Look inside before you join" onPress={onPress} style={[styles.row, { backgroundColor: tone.pale }]}>
      <View style={p.fill}>
        <T theme={theme} role="head" color={tone.deep}>{group.title}</T>
        <T theme={theme} color={tone.deep}>{group.about}</T>
        <T theme={theme} role="note" color={tone.deep} style={styles.facts}>{group.people} people{group.busy ? ` · ${group.busy.toLowerCase()}` : ''}</T>
      </View>
      <Icon name="chevron-right" size={22} color={tone.deep} />
    </PressFeedback>
  );
}

export function Directory({ theme, rooms, declined, decline, left, rejoin, back, backLabel, open, thread, create, preview }: {
  theme: Theme; rooms: Room[]; declined: boolean; decline(no: boolean): void; left?: Room; rejoin(): void; back(): void; backLabel: string;
  open(id: string, tab: 'chat' | 'together'): void; thread(id: string, messageId: string): void; create(): void; preview(group: Listing): void;
}) {
  const [time, pick] = useState<Time>();
  const { open: free, invite } = availableGroups(rooms);
  const times = (['Morning', 'Midday', 'Evening'] as const).filter(item => free.some(group => group.time === item));
  const shown = free.filter(group => !time || !times.includes(time) || group.time === time);
  return (
    <Page theme={theme} tone={rooms[0] ? toneOf(rooms[0]) : tones.evergreen} testID="groups" back={back} backLabel={backLabel} title={rooms.length ? 'Your groups' : 'Groups'}
      lead={rooms.length ? undefined : 'Company for your training, if you want it. Just reading is fine.'}
      trailing={<TextLink theme={theme} icon="plus" label="Start a group" onPress={create} style={styles.start} />}>
      {left && <Undo theme={theme} text={`You left ${left.group.title}.`} undo={rejoin} />}
      {rooms.map((room, i) => <Settle key={room.group.id} index={i}><Yours theme={theme} room={room} open={tab => open(room.group.id, tab)} thread={id => thread(room.group.id, id)} /></Settle>)}
      {invite && (declined ? <Undo theme={theme} text="No problem. The invitation is put away." undo={() => decline(false)} /> : (
        <Card>
          <View style={[p.row, styles.invite]}>
            <Initial theme={theme} name={invite.from ?? invite.title} />
            <View style={p.fill}><T theme={theme} role="strong">{invite.from} invited you to {invite.title}</T><T theme={theme} role="note" soft>Sample invitation. Take your time.</T></View>
          </View>
          <View style={styles.pair}>
            <Button theme={theme} fill kind="soft" label={`Look inside ${invite.title}`} text="Look inside" onPress={() => preview(invite)} />
            <Button theme={theme} kind="plain" label={`Not now, ${invite.title}`} text="Not now" onPress={() => decline(true)} />
          </View>
        </Card>
      ))}
      {free.length > 0 && (
        <Section theme={theme} title="Find a group" detail="Look inside before you join. Joining never shares your workouts.">
          {times.length > 1 && (
            <View style={p.wrap} accessibilityRole="radiogroup" accessibilityLabel="Time of day">
              <Choice theme={theme} label="All" selected={!time} onPress={() => pick(undefined)} />
              {times.map(item => <Choice key={item} theme={theme} label={item} selected={time === item} onPress={() => pick(item)} />)}
            </View>
          )}
          {shown.map((group, i) => <Settle key={group.id} index={i}><GroupRow theme={theme} group={group} onPress={() => preview(group)} /></Settle>)}
        </Section>
      )}
      <T theme={theme} role="note" soft>For adults, 18 and over. This demo stays on your device, and the people in it are fictional.</T>
    </Page>
  );
}

const styles = StyleSheet.create({
  start: { paddingHorizontal: s.x8 },
  panel: { borderRadius: r.sheet, overflow: 'hidden', padding: s.x20, gap: s.x14 },
  name: { fontSize: look.type.page.fontSize - s.x4, lineHeight: look.type.page.lineHeight - s.x4 },
  last: { flexDirection: 'row', alignItems: 'flex-start', gap: s.x12, minHeight: size.touch },
  answered: { flexDirection: 'row', alignItems: 'center', gap: s.x10, minHeight: size.step, borderRadius: r.bubble, backgroundColor: c.veil, paddingHorizontal: s.x12, paddingVertical: s.x8 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: s.x10 },
  invite: { gap: s.x12 },
  row: { borderRadius: r.card, padding: s.x16, flexDirection: 'row', alignItems: 'center', gap: s.x10 },
  facts: { paddingTop: s.x6 },
});
